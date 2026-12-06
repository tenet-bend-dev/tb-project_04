import { UTILITIES_DATA } from './js/data.js';
import { renderCodeLinesHTML } from './js/highlighter.js';
import { initInspector, playChime } from './js/simulator.js';
import { initInquiryPortal } from './js/inquiry.js';
import { initProposalView } from './js/proposal.js';
import { initAuthUI } from './js/auth-ui.js';
import {
  initPublishStudio,
  loadLocalDraftTools,
  saveLocalDraftTools
} from './js/publisher.js';
import {
  testConnection,
  subscribeAuth,
  checkIsAdmin,
  fetchCloudTools,
  loadOrCreateUserProfile,
  syncUserBookmarks
} from './js/firebase.js';

const ALL_LANGUAGES = ['all', 'CLI', 'Rust', 'Python', 'C++', 'TypeScript'];
const BOOKMARKS_KEY = 'sysdoc_bookmarks_v1';
const VALID_ROUTES = ['overview', 'docs', 'snippets', 'publish', 'proposal', 'inquiry'];

const BUILTIN_TOOLS = UTILITIES_DATA.map((tool) => ({
  ...tool,
  version: tool.version || 'v1.0.0',
  platforms: Array.isArray(tool.platforms) && tool.platforms.length > 0 ? tool.platforms : ['Linux', 'Windows'],
  _source: 'builtin'
}));

function loadBookmarks() {
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string' && id.trim()) : []);
  } catch {
    return new Set();
  }
}

function saveBookmarks(set) {
  try {
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify([...set]));
  } catch {
    // Ignore storage quota errors
  }
}

function sourceLabel(source, published = true) {
  if (source === 'cloud') return published === false ? 'Cloud Draft' : 'Cloud Live';
  if (source === 'local') return 'Local Draft';
  return 'Built-In';
}

function sourceRank(source) {
  if (source === 'cloud') return 0;
  if (source === 'local') return 1;
  return 2;
}

const state = {
  searchQuery: '',
  language: 'all',
  category: 'all',
  utilityType: 'all',
  selectedTags: new Set(),
  savedOnly: false,
  sortBy: 'featured',
  bookmarks: loadBookmarks(),
  audienceMode: 'engineer',
  flagValues: new Map(),
  cloudTools: [],
  localTools: loadLocalDraftTools(),
  activeToolId: BUILTIN_TOOLS[0].id,
  activeSnippetLang: null,
  activeRoute: 'overview',
  inspectorOpen: window.innerWidth > 1180,
  mobileSidebarOpen: false,
  currentUser: null,
  isAdmin: false
};

/**
 * Merged catalog with precedence: Cloud Live > Local Draft > Built-In data.js
 */
function getAllTools() {
  const byId = new Map();
  state.cloudTools.forEach((t) => byId.set(t.id, { ...t, _source: 'cloud' }));
  state.localTools.forEach((t) => {
    if (!byId.has(t.id)) byId.set(t.id, { ...t, _source: 'local' });
  });
  BUILTIN_TOOLS.forEach((t) => {
    if (!byId.has(t.id)) byId.set(t.id, t);
  });
  return [...byId.values()];
}

function getToolFlagMap(tool) {
  if (!state.flagValues.has(tool.id)) {
    const defaults = new Map();
    (tool.flags || []).forEach((f) => {
      defaults.set(f.flag, f.default);
    });
    state.flagValues.set(tool.id, defaults);
  }
  return state.flagValues.get(tool.id);
}

function assembleCliCommand(tool) {
  const flags = Array.isArray(tool.flags) ? tool.flags : [];
  if (flags.length === 0) return tool.cliCommand || tool.baseCommand || tool.id;

  const values = getToolFlagMap(tool);
  const parts = [tool.baseCommand || tool.id];

  flags.forEach((flagDef) => {
    const current = values.get(flagDef.flag);
    if (flagDef.controlType === 'boolean') {
      if (current === 'true' || current === true) {
        parts.push(flagDef.flag);
      }
      return;
    }

    const strVal = String(current ?? flagDef.default ?? '').trim();
    if (!strVal) return;
    const formatted = /\s/.test(strVal) ? `"${strVal}"` : strVal;
    parts.push(`${flagDef.flag} ${formatted}`);
  });

  return parts.join(' ');
}

function showToast(message, isError = false) {
  const region = document.getElementById('toast-region');
  if (!region) return;
  const item = document.createElement('div');
  item.className = `toast-item${isError ? ' is-error' : ''}`;
  item.textContent = message;
  region.appendChild(item);

  setTimeout(() => {
    item.remove();
  }, 3400);
}

async function copyTextToClipboard(text, label = 'Copied to clipboard') {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
    }
    playChime(780);
    showToast(label);
  } catch {
    showToast('Clipboard permission unavailable in this context.', true);
  }
}

function getFilteredUtilities() {
  const q = state.searchQuery.trim().toLowerCase();
  const all = getAllTools();

  const matches = all.filter((tool) => {
    if (state.savedOnly && !state.bookmarks.has(tool.id)) return false;
    const langs = Array.isArray(tool.languages) ? tool.languages : [];
    const tags = Array.isArray(tool.tags) ? tool.tags : [];
    const flags = Array.isArray(tool.flags) ? tool.flags : [];

    if (state.language !== 'all' && !langs.includes(state.language)) return false;
    if (state.category !== 'all' && tool.category !== state.category) return false;
    if (state.utilityType !== 'all' && tool.utilityType !== state.utilityType) return false;

    for (const tag of state.selectedTags) {
      if (!tags.includes(tag)) return false;
    }

    if (!q) return true;

    const haystack = [
      tool.title,
      tool.id,
      tool.version,
      tool.tagline,
      tool.category,
      tool.utilityType,
      tool.plainSummary,
      tool.technicalSummary,
      tool.cliCommand,
      ...langs,
      ...tags,
      ...(tool.platforms || []),
      ...flags.map((f) => `${f.flag} ${f.desc}`)
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    return haystack.includes(q);
  });

  if (state.sortBy === 'alpha') {
    return [...matches].sort((a, b) => a.title.localeCompare(b.title));
  }
  if (state.sortBy === 'source') {
    return [...matches].sort((a, b) => {
      const diff = sourceRank(a._source) - sourceRank(b._source);
      return diff !== 0 ? diff : a.title.localeCompare(b.title);
    });
  }
  return matches;
}

function hasActiveFilters() {
  return (
    state.searchQuery.trim() !== '' ||
    state.language !== 'all' ||
    state.category !== 'all' ||
    state.utilityType !== 'all' ||
    state.selectedTags.size > 0 ||
    state.savedOnly
  );
}

function createEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

function isSafeExternalUrl(url) {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  return trimmed.startsWith('https://') || /^\/[a-zA-Z0-9_./\-]+$/.test(trimmed);
}

document.addEventListener('DOMContentLoaded', () => {
  const appShell = document.querySelector('.app-shell');
  const sidebar = document.getElementById('sidebar-nav');
  const backdrop = document.getElementById('drawer-backdrop');
  const searchInput = document.getElementById('search-input');
  const langFiltersWrap = document.getElementById('language-filters');
  const categorySelect = document.getElementById('category-select');
  const typeSelect = document.getElementById('type-select');
  const tagFiltersWrap = document.getElementById('tag-filters');
  const quickCategoryBar = document.getElementById('quick-category-bar');
  const catalogSortSelect = document.getElementById('catalog-sort-select');
  const savedOnlyBtn = document.getElementById('saved-only-btn');
  const resetFiltersBtn = document.getElementById('reset-filters-btn');
  const matchCountEl = document.getElementById('sidebar-match-count');
  const utilityNavList = document.getElementById('utility-nav-list');
  const cardsGrid = document.getElementById('utility-cards-grid');
  const filterSummaryEl = document.getElementById('catalog-filter-summary');
  const docArticle = document.getElementById('doc-article');
  const overviewSection = document.getElementById('overview-section');
  const docSection = document.getElementById('doc-section');
  const publishSection = document.getElementById('publish-section');
  const proposalSection = document.getElementById('proposal-section');
  const inquirySection = document.getElementById('inquiry-section');
  const mainViewport = document.getElementById('main-viewport');
  const toggleInspectorBtn = document.getElementById('toggle-inspector-btn');
  const closeInspectorBtn = document.getElementById('close-inspector-btn');
  const mobileSidebarBtn = document.getElementById('mobile-sidebar-btn');
  const closeSidebarBtn = document.getElementById('close-sidebar-btn');
  const metricToolsCount = document.getElementById('metric-tools-count');
  const metricCloudCount = document.getElementById('metric-cloud-count');

  const inspector = initInspector({
    onToast: showToast,
    getTools: getAllTools
  });

  const inquiryPortal = initInquiryPortal({ onToast: showToast });

  let authUI = null;
  let publishStudio = null;

  function syncHeroMetrics() {
    const all = getAllTools();
    if (metricToolsCount) metricToolsCount.textContent = String(all.length);
    if (metricCloudCount) metricCloudCount.textContent = String(state.cloudTools.length);
  }

  function rebuildDynamicFacetSelects() {
    const all = getAllTools();
    const categories = [...new Set(all.map((u) => u.category).filter(Boolean))];
    const types = [...new Set(all.map((u) => u.utilityType).filter(Boolean))];

    if (state.category !== 'all' && !categories.includes(state.category)) {
      state.category = 'all';
    }
    if (state.utilityType !== 'all' && !types.includes(state.utilityType)) {
      state.utilityType = 'all';
    }

    categorySelect.innerHTML = '<option value="all">All Categories</option>';
    categories.forEach((cat) => {
      const opt = createEl('option', '', cat);
      opt.value = cat;
      categorySelect.appendChild(opt);
    });
    categorySelect.value = state.category;

    typeSelect.innerHTML = '<option value="all">All Types</option>';
    types.forEach((type) => {
      const opt = createEl('option', '', type);
      opt.value = type;
      typeSelect.appendChild(opt);
    });
    typeSelect.value = state.utilityType;

    // Quick category bar in catalog toolbar
    if (quickCategoryBar) {
      quickCategoryBar.innerHTML = '';
      const allBtn = createEl(
        'button',
        `filter-btn${state.category === 'all' ? ' is-active' : ''}`,
        `All (${all.length})`
      );
      allBtn.type = 'button';
      allBtn.setAttribute('aria-pressed', String(state.category === 'all'));
      allBtn.addEventListener('click', () => {
        state.category = 'all';
        categorySelect.value = 'all';
        playChime(520);
        renderAll();
      });
      quickCategoryBar.appendChild(allBtn);

      categories.forEach((cat) => {
        const count = all.filter((u) => u.category === cat).length;
        const isActive = state.category === cat;
        const btn = createEl('button', `filter-btn${isActive ? ' is-active' : ''}`, `${cat} (${count})`);
        btn.type = 'button';
        btn.setAttribute('aria-pressed', String(isActive));
        btn.addEventListener('click', () => {
          state.category = cat;
          categorySelect.value = cat;
          playChime(540);
          renderAll();
        });
        quickCategoryBar.appendChild(btn);
      });
    }

    inquiryPortal.syncUtilityOptions(all);
  }

  function syncInspectorLayout() {
    appShell.classList.toggle('inspector-collapsed', !state.inspectorOpen);
    toggleInspectorBtn.setAttribute('aria-expanded', String(state.inspectorOpen));
  }

  function setMobileSidebar(open) {
    state.mobileSidebarOpen = open;
    sidebar.classList.toggle('is-open', open);
    mobileSidebarBtn.setAttribute('aria-expanded', String(open));
    backdrop.hidden = !open;
  }

  async function toggleBookmark(toolId) {
    if (state.bookmarks.has(toolId)) {
      state.bookmarks.delete(toolId);
      showToast(`Removed ${toolId} from saved utilities.`);
    } else {
      state.bookmarks.add(toolId);
      showToast(`Saved ${toolId} to bookmarks.`);
    }
    saveBookmarks(state.bookmarks);
    playChime(680);
    renderAll();

    if (state.currentUser) {
      try {
        await syncUserBookmarks(state.currentUser, [...state.bookmarks]);
      } catch {
        // Local bookmark already persisted; avoid blocking UI
      }
    }
  }

  function renderFilterControls() {
    const all = getAllTools();
    const allTags = [...new Set(all.flatMap((u) => (Array.isArray(u.tags) ? u.tags : [])))];

    for (const selected of [...state.selectedTags]) {
      if (!allTags.includes(selected)) state.selectedTags.delete(selected);
    }

    langFiltersWrap.innerHTML = '';
    ALL_LANGUAGES.forEach((lang) => {
      const btn = createEl(
        'button',
        `filter-btn${state.language === lang ? ' is-active' : ''}`,
        lang === 'all' ? 'All' : lang
      );
      btn.type = 'button';
      btn.setAttribute('aria-pressed', String(state.language === lang));
      btn.addEventListener('click', () => {
        state.language = lang;
        playChime(540);
        renderAll();
      });
      langFiltersWrap.appendChild(btn);
    });

    tagFiltersWrap.innerHTML = '';
    allTags.forEach((tag) => {
      const isSelected = state.selectedTags.has(tag);
      const btn = createEl('button', `tag-btn${isSelected ? ' is-active' : ''}`, tag);
      btn.type = 'button';
      btn.setAttribute('aria-pressed', String(isSelected));
      btn.addEventListener('click', () => {
        if (state.selectedTags.has(tag)) {
          state.selectedTags.delete(tag);
        } else {
          state.selectedTags.add(tag);
        }
        playChime(580);
        renderAll();
      });
      tagFiltersWrap.appendChild(btn);
    });

    const validIds = new Set(all.map((u) => u.id));
    const savedCount = [...state.bookmarks].filter((id) => validIds.has(id)).length;
    savedOnlyBtn.textContent = `Saved (${savedCount})`;
    savedOnlyBtn.setAttribute('aria-pressed', String(state.savedOnly));
    resetFiltersBtn.hidden = !hasActiveFilters();
  }

  function resetAllFilters() {
    state.searchQuery = '';
    state.language = 'all';
    state.category = 'all';
    state.utilityType = 'all';
    state.selectedTags.clear();
    state.savedOnly = false;
    searchInput.value = '';
    categorySelect.value = 'all';
    typeSelect.value = 'all';
    playChime(460);
    renderAll();
    showToast('All documentation filters cleared.');
  }

  function selectTool(toolId, scrollTarget = 'doc') {
    const all = getAllTools();
    const exists = all.some((u) => u.id === toolId);
    if (!exists) return;
    state.activeToolId = toolId;
    state.activeSnippetLang = null;

    if (state.activeRoute !== 'docs' && state.activeRoute !== 'snippets') {
      switchRoute('docs', false);
    } else {
      syncHash();
    }

    playChime(600);
    renderAll();
    setMobileSidebar(false);

    if (scrollTarget === 'snippets') {
      const codeEl = document.getElementById('active-code-section');
      if (codeEl) codeEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (scrollTarget === 'doc') {
      mainViewport.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function renderSidebarIndex(filtered) {
    const total = getAllTools().length;
    matchCountEl.textContent = `${filtered.length} of ${total} utilities`;
    utilityNavList.innerHTML = '';

    if (filtered.length === 0) {
      const empty = createEl('p', 'sidebar-count', 'No utilities match your active filters.');
      utilityNavList.appendChild(empty);
      return;
    }

    const grouped = new Map();
    filtered.forEach((tool) => {
      const cat = tool.category || 'Utilities';
      if (!grouped.has(cat)) grouped.set(cat, []);
      grouped.get(cat).push(tool);
    });

    grouped.forEach((tools, categoryName) => {
      const groupWrap = createEl('div');
      const heading = createEl('h3', 'nav-category-heading', categoryName);
      const list = createEl('div', 'nav-category-items');

      tools.forEach((tool) => {
        const isActive = tool.id === state.activeToolId && (state.activeRoute === 'docs' || state.activeRoute === 'snippets');
        const btn = createEl('button', `sidebar-item-btn${isActive ? ' is-active' : ''}`);
        btn.type = 'button';

        const isSaved = state.bookmarks.has(tool.id);
        const titleSpan = createEl('span', '', isSaved ? `★ ${tool.title}` : tool.title);
        const primaryLang = (tool.languages && tool.languages[0]) || 'CLI';
        const langSpan = createEl(
          'span',
          'sidebar-item-lang',
          tool._source === 'cloud' ? 'Cloud' : tool._source === 'local' ? 'Draft' : primaryLang
        );
        btn.append(titleSpan, langSpan);

        btn.addEventListener('click', () => selectTool(tool.id, 'doc'));
        list.appendChild(btn);
      });

      groupWrap.append(heading, list);
      utilityNavList.appendChild(groupWrap);
    });
  }

  function renderCardsGrid(filtered) {
    cardsGrid.innerHTML = '';
    const total = getAllTools().length;
    filterSummaryEl.textContent = hasActiveFilters()
      ? `Showing ${filtered.length} matching utility module${filtered.length === 1 ? '' : 's'}.`
      : `Showing all ${total} documented utilities and CLI tools.`;

    if (filtered.length === 0) {
      const emptyBox = createEl('div', 'empty-state-box');
      const h3 = createEl('h3', '', 'No utilities matched your active filters');
      const p = createEl(
        'p',
        '',
        state.savedOnly && state.bookmarks.size === 0
          ? 'Bookmark any utility doc page to view your saved tools here.'
          : 'Clear one or more active filters to restore the full system utilities catalog.'
      );
      const resetBtn = createEl('button', 'btn-primary', 'Reset All Filters');
      resetBtn.type = 'button';
      resetBtn.addEventListener('click', resetAllFilters);
      emptyBox.append(h3, p, resetBtn);
      cardsGrid.appendChild(emptyBox);
      return;
    }

    filtered.forEach((tool) => {
      const isSelected = tool.id === state.activeToolId;
      const isSaved = state.bookmarks.has(tool.id);
      const card = createEl('button', `utility-card${isSelected ? ' is-selected' : ''}`);
      card.type = 'button';

      const srcText = sourceLabel(tool._source, tool.published);
      const kickerParts = [tool.category, tool.utilityType, srcText];
      if (isSaved) kickerParts.push('Saved');

      const top = createEl('div');
      const kicker = createEl('p', 'card-kicker', kickerParts.join(' · '));
      const title = createEl('h3', 'card-title', tool.title);
      const desc = createEl('p', 'card-desc', tool.tagline);
      top.append(kicker, title, desc);

      const footer = createEl('div', 'card-meta-footer');
      const langsText = (tool.languages || ['CLI']).join(' / ');
      const versionSuffix = tool.version ? ` · ${tool.version}` : '';
      const langs = createEl('span', '', `${langsText}${versionSuffix}`);
      const openText = createEl('span', 'card-open-label', 'Open Docs →');
      footer.append(langs, openText);

      card.append(top, footer);
      card.addEventListener('click', () => selectTool(tool.id, 'doc'));
      cardsGrid.appendChild(card);
    });
  }

  function buildBenchmarksBlock(tool) {
    const block = createEl('div', 'doc-block');
    block.id = 'doc-sec-benchmarks';
    block.appendChild(createEl('h3', '', 'Performance & Resource Benchmarks'));

    const list = createEl('div', 'benchmark-list');
    tool.benchmarks.forEach((bm) => {
      const card = createEl('div', 'benchmark-card');

      const head = createEl('div', 'benchmark-head');
      head.append(
        createEl('span', 'benchmark-metric', bm.metric),
        createEl('span', 'benchmark-delta tabular-nums', bm.delta)
      );

      const toolRow = createEl('div', 'benchmark-bar-row');
      const toolLabelRow = createEl('div', 'benchmark-bar-label');
      toolLabelRow.append(
        createEl('span', '', bm.toolLabel || tool.title),
        createEl('strong', 'tabular-nums', bm.toolValue)
      );
      const toolTrack = createEl('div', 'benchmark-track');
      const toolFill = createEl('div', 'benchmark-fill-tool');
      toolFill.style.width = `${Math.max(4, Math.min(100, Number(bm.toolPct) || 20))}%`;
      toolTrack.appendChild(toolFill);
      toolRow.append(toolLabelRow, toolTrack);

      const baseRow = createEl('div', 'benchmark-bar-row');
      const baseLabelRow = createEl('div', 'benchmark-bar-label');
      baseLabelRow.append(
        createEl('span', '', bm.baseLabel || 'Baseline'),
        createEl('span', 'tabular-nums', bm.baseValue)
      );
      const baseTrack = createEl('div', 'benchmark-track');
      const baseFill = createEl('div', 'benchmark-fill-base');
      baseFill.style.width = `${Math.max(4, Math.min(100, Number(bm.basePct) || 85))}%`;
      baseTrack.appendChild(baseFill);
      baseRow.append(baseLabelRow, baseTrack);

      card.append(head, toolRow, baseRow);
      list.appendChild(card);
    });

    block.appendChild(list);
    return block;
  }

  function renderActiveDoc(filtered) {
    const all = getAllTools();
    const activeTool =
      all.find((u) => u.id === state.activeToolId) ||
      filtered[0] ||
      all[0];

    if (!activeTool) return;

    state.activeToolId = activeTool.id;
    inspector.renderPresets(activeTool);

    const snippets =
      activeTool.snippets && Object.keys(activeTool.snippets).length > 0
        ? activeTool.snippets
        : { CLI: `# Run ${activeTool.title}\n${activeTool.cliCommand || activeTool.baseCommand || activeTool.id}` };

    const availableLangs = Object.keys(snippets);
    const chosenLang =
      state.activeSnippetLang && availableLangs.includes(state.activeSnippetLang)
        ? state.activeSnippetLang
        : state.language !== 'all' && availableLangs.includes(state.language)
          ? state.language
          : availableLangs[0];
    state.activeSnippetLang = chosenLang;

    const currentIdx = all.findIndex((u) => u.id === activeTool.id);
    const prevTool = currentIdx > 0 ? all[currentIdx - 1] : null;
    const nextTool = currentIdx < all.length - 1 ? all[currentIdx + 1] : null;
    const isReviewer = state.audienceMode === 'reviewer';
    const isSaved = state.bookmarks.has(activeTool.id);
    const hasBenchmarks = Array.isArray(activeTool.benchmarks) && activeTool.benchmarks.length > 0;
    const canEdit =
      activeTool._source === 'local' || (activeTool._source === 'cloud' && state.isAdmin);

    docArticle.innerHTML = '';

    // 1. Document Header with Clickable Breadcrumbs, Dual-Audience Toggle, Bookmark & Edit
    const header = createEl('header', 'doc-header');
    const breadcrumb = createEl('nav', 'doc-breadcrumb');
    breadcrumb.setAttribute('aria-label', 'Breadcrumb');

    const homeCrumb = createEl('button', 'breadcrumb-btn', 'Catalog');
    homeCrumb.type = 'button';
    homeCrumb.addEventListener('click', () => switchRoute('overview'));

    const catCrumb = createEl('button', 'breadcrumb-btn', activeTool.category || 'Utilities');
    catCrumb.type = 'button';
    catCrumb.addEventListener('click', () => {
      state.category = activeTool.category;
      categorySelect.value = activeTool.category;
      switchRoute('overview');
      renderAll();
    });

    breadcrumb.append(
      homeCrumb,
      createEl('span', '', '/'),
      catCrumb,
      createEl('span', '', '/'),
      createEl('strong', '', activeTool.title)
    );

    const titleRow = createEl('div', 'doc-title-row');
    const titleEl = createEl('h2', 'doc-title', activeTool.title);

    const headerActions = createEl('div', 'doc-header-actions');

    const audienceSwitch = createEl('div', 'audience-switch');
    audienceSwitch.setAttribute('role', 'group');
    audienceSwitch.setAttribute('aria-label', 'Documentation audience mode');

    const engBtn = createEl('button', `audience-btn${!isReviewer ? ' is-active' : ''}`, 'Engineer Deep-Dive');
    engBtn.type = 'button';
    engBtn.setAttribute('aria-pressed', String(!isReviewer));
    engBtn.addEventListener('click', () => {
      state.audienceMode = 'engineer';
      playChime(560);
      renderActiveDoc(getFilteredUtilities());
    });

    const revBtn = createEl('button', `audience-btn${isReviewer ? ' is-active' : ''}`, 'Reviewer Overview');
    revBtn.type = 'button';
    revBtn.setAttribute('aria-pressed', String(isReviewer));
    revBtn.addEventListener('click', () => {
      state.audienceMode = 'reviewer';
      playChime(520);
      renderActiveDoc(getFilteredUtilities());
    });

    audienceSwitch.append(engBtn, revBtn);

    const bookmarkBtn = createEl(
      'button',
      `bookmark-btn${isSaved ? ' is-saved' : ''}`,
      isSaved ? '★ Saved' : '☆ Save'
    );
    bookmarkBtn.type = 'button';
    bookmarkBtn.setAttribute('aria-pressed', String(isSaved));
    bookmarkBtn.addEventListener('click', () => toggleBookmark(activeTool.id));

    if (canEdit && publishStudio) {
      const editBtn = createEl('button', 'btn-secondary', 'Edit Tool');
      editBtn.type = 'button';
      editBtn.addEventListener('click', () => {
        switchRoute('publish', false);
        publishStudio.editTool(activeTool, false);
      });
      headerActions.append(audienceSwitch, bookmarkBtn, editBtn);
    } else {
      const requestBtn = createEl('button', 'btn-secondary', 'Ask About Tool');
      requestBtn.type = 'button';
      requestBtn.addEventListener('click', () => {
        inquiryPortal.prefillUtility(activeTool.title);
        switchRoute('inquiry');
      });
      headerActions.append(audienceSwitch, bookmarkBtn, requestBtn);
    }

    titleRow.append(titleEl, headerActions);

    const tagline = createEl('p', 'doc-tagline', activeTool.tagline);
    const metaParts = [
      sourceLabel(activeTool._source, activeTool.published),
      activeTool.utilityType,
      `Runtime: ${activeTool.runtime || 'Cross-Platform'}`,
      `Languages: ${(activeTool.languages || ['CLI']).join(', ')}`
    ];
    if (Array.isArray(activeTool.tags) && activeTool.tags.length > 0) {
      metaParts.push(`Tags: ${activeTool.tags.join(' / ')}`);
    }
    const metaLine = createEl('div', 'doc-meta-line', metaParts.join('  ·  '));

    // On This Page TOC jump strip
    const toc = createEl('nav', 'doc-toc');
    toc.setAttribute('aria-label', 'On this page');
    toc.appendChild(createEl('span', 'doc-toc-label', 'On this page:'));
    const tocItems = [
      { id: 'doc-sec-release', label: 'Release' },
      { id: 'doc-sec-overview', label: 'Overview' },
      { id: 'doc-sec-cli', label: 'CLI Builder' },
      ...(hasBenchmarks ? [{ id: 'doc-sec-benchmarks', label: 'Benchmarks' }] : []),
      { id: 'active-code-section', label: 'Code Snippets' }
    ];
    tocItems.forEach((item) => {
      const jumpBtn = createEl('button', 'doc-toc-link', item.label);
      jumpBtn.type = 'button';
      jumpBtn.addEventListener('click', () => {
        const target = document.getElementById(item.id);
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      toc.appendChild(jumpBtn);
    });

    header.append(breadcrumb, titleRow, tagline, metaLine, toc);

    // 1b. Release & Download Bar
    const releaseBar = createEl('div', 'release-bar');
    releaseBar.id = 'doc-sec-release';
    const releaseMeta = createEl('div', 'release-meta');
    const relItems = [
      `Version ${activeTool.version || 'v1.0.0'}`,
      `OS: ${(activeTool.platforms || ['Linux', 'Windows']).join(', ')}`
    ];
    if (activeTool.fileSize) relItems.push(`Size: ${activeTool.fileSize}`);
    releaseMeta.textContent = relItems.join('  ·  ');

    const releaseActions = createEl('div', 'release-actions');
    if (activeTool.sha256) {
      const shaBtn = createEl('button', 'code-copy-btn', 'Copy SHA-256');
      shaBtn.type = 'button';
      shaBtn.title = activeTool.sha256;
      shaBtn.addEventListener('click', () =>
        copyTextToClipboard(activeTool.sha256, 'SHA-256 checksum copied.')
      );
      releaseActions.appendChild(shaBtn);
    }

    if (isSafeExternalUrl(activeTool.repoUrl)) {
      const repoLink = createEl('a', 'btn-secondary', 'Source Repo');
      repoLink.href = activeTool.repoUrl;
      repoLink.target = '_blank';
      repoLink.rel = 'noopener noreferrer';
      releaseActions.appendChild(repoLink);
    }

    if (isSafeExternalUrl(activeTool.downloadUrl)) {
      const dlLink = createEl('a', 'btn-primary', 'Download Release');
      dlLink.href = activeTool.downloadUrl;
      dlLink.target = '_blank';
      dlLink.rel = 'noopener noreferrer';
      releaseActions.appendChild(dlLink);
    } else if (activeTool._source === 'builtin') {
      const cloneBtn = createEl('button', 'text-action-btn', 'Clone & Add Download Link →');
      cloneBtn.type = 'button';
      cloneBtn.addEventListener('click', () => {
        if (!publishStudio) return;
        switchRoute('publish', false);
        publishStudio.editTool(activeTool, true);
      });
      releaseActions.appendChild(cloneBtn);
    } else {
      releaseActions.appendChild(createEl('span', 'release-hint', 'No package URL attached yet'));
    }

    releaseBar.append(releaseMeta, releaseActions);

    // 2. Dual-Audience Overview + Architecture / Key Takeaways
    const twoCol = createEl('div', 'doc-two-col');
    twoCol.id = 'doc-sec-overview';
    const summaryBlock = createEl('div', 'doc-block');
    if (isReviewer) {
      summaryBlock.append(
        createEl('h3', '', 'Non-Technical Summary'),
        createEl('p', '', activeTool.plainSummary || '')
      );
    } else {
      summaryBlock.append(
        createEl('h3', '', 'Architecture & Design'),
        createEl('p', '', activeTool.plainSummary || ''),
        createEl('p', '', activeTool.technicalSummary || '')
      );
    }

    const rightBlock = createEl('div', 'doc-block');
    if (isReviewer) {
      rightBlock.appendChild(createEl('h3', '', 'Key Value for Reviewers'));
      const takeawaysList = createEl('ul', 'doc-step-list');
      (activeTool.reviewerTakeaways || []).forEach((point) => {
        takeawaysList.appendChild(createEl('li', '', point));
      });
      rightBlock.appendChild(takeawaysList);
    } else {
      rightBlock.appendChild(createEl('h3', '', 'Execution Lifecycle'));
      const stepList = createEl('ol', 'doc-step-list');
      (activeTool.architectureSteps || []).forEach((step) => {
        stepList.appendChild(createEl('li', '', step));
      });
      rightBlock.appendChild(stepList);
    }
    twoCol.append(summaryBlock, rightBlock);

    // 3. Command Reference + Live CLI Flag Builder
    const cmdBlock = createEl('div', 'doc-block');
    cmdBlock.id = 'doc-sec-cli';
    cmdBlock.appendChild(createEl('h3', '', 'Interactive Command Reference'));

    const cmdBar = createEl('div', 'cli-command-bar');
    const cmdCode = createEl('code', 'cli-command-code', assembleCliCommand(activeTool));
    cmdCode.id = 'live-cli-command';

    const cmdActions = createEl('div', 'cli-command-actions');
    const copyCmdBtn = createEl('button', 'code-copy-btn', 'Copy Command');
    copyCmdBtn.type = 'button';
    copyCmdBtn.addEventListener('click', () =>
      copyTextToClipboard(assembleCliCommand(activeTool), 'Custom CLI command copied.')
    );

    const runSimBtn = createEl('button', 'btn-primary', 'Run in Simulator');
    runSimBtn.type = 'button';
    runSimBtn.addEventListener('click', () => {
      state.inspectorOpen = true;
      syncInspectorLayout();
      inspector.runCommand(assembleCliCommand(activeTool));
    });

    cmdActions.append(copyCmdBtn, runSimBtn);
    cmdBar.append(cmdCode, cmdActions);
    cmdBlock.appendChild(cmdBar);

    const flags = Array.isArray(activeTool.flags) ? activeTool.flags : [];
    if (!isReviewer && flags.length > 0) {
      const builder = createEl('div', 'flag-builder');
      const builderHeader = createEl('div', 'flag-builder-header');
      builderHeader.appendChild(createEl('h4', 'flag-builder-title', 'Live CLI Flag Builder'));

      const resetFlagsBtn = createEl('button', 'text-action-btn', 'Reset Flags');
      resetFlagsBtn.type = 'button';
      resetFlagsBtn.addEventListener('click', () => {
        state.flagValues.delete(activeTool.id);
        playChime(480);
        renderActiveDoc(getFilteredUtilities());
        showToast(`Reset flags for ${activeTool.title}.`);
      });
      builderHeader.appendChild(resetFlagsBtn);

      const builderGrid = createEl('div', 'flag-builder-grid');
      const flagMap = getToolFlagMap(activeTool);

      flags.forEach((flagDef) => {
        const card = createEl('div', 'flag-control-card');
        const labelId = `flag-ctrl-${activeTool.id}-${flagDef.flag.replace(/[^a-z0-9]/gi, '')}`;

        if (flagDef.controlType === 'boolean') {
          const label = createEl('label', 'flag-control-label', flagDef.flag);
          label.setAttribute('for', labelId);
          const toggleLabel = createEl('label', 'flag-toggle-label');
          const checkbox = document.createElement('input');
          checkbox.type = 'checkbox';
          checkbox.id = labelId;
          checkbox.checked = flagMap.get(flagDef.flag) === 'true' || flagMap.get(flagDef.flag) === true;
          const statusSpan = createEl('span', '', checkbox.checked ? 'Enabled' : 'Disabled');
          checkbox.addEventListener('change', () => {
            flagMap.set(flagDef.flag, checkbox.checked ? 'true' : 'false');
            statusSpan.textContent = checkbox.checked ? 'Enabled' : 'Disabled';
            cmdCode.textContent = assembleCliCommand(activeTool);
            playChime(560);
          });
          toggleLabel.append(checkbox, statusSpan);
          card.append(label, toggleLabel);
        } else if (flagDef.controlType === 'select' && Array.isArray(flagDef.options)) {
          const label = createEl('label', 'flag-control-label', flagDef.flag);
          label.setAttribute('for', labelId);
          const select = createEl('select', 'flag-control-input');
          select.id = labelId;
          flagDef.options.forEach((optVal) => {
            const opt = createEl('option', '', optVal);
            opt.value = optVal;
            if (String(flagMap.get(flagDef.flag)) === optVal) opt.selected = true;
            select.appendChild(opt);
          });
          select.addEventListener('change', () => {
            flagMap.set(flagDef.flag, select.value);
            cmdCode.textContent = assembleCliCommand(activeTool);
            playChime(540);
          });
          card.append(label, select);
        } else {
          const label = createEl('label', 'flag-control-label', flagDef.flag);
          label.setAttribute('for', labelId);
          const input = createEl('input', 'flag-control-input');
          input.id = labelId;
          input.type = flagDef.controlType === 'number' ? 'number' : 'text';
          if (flagDef.controlType === 'number') input.min = '0';
          input.value = String(flagMap.get(flagDef.flag) ?? flagDef.default ?? '');
          input.addEventListener('input', () => {
            flagMap.set(flagDef.flag, input.value);
            cmdCode.textContent = assembleCliCommand(activeTool);
          });
          card.append(label, input);
        }

        builderGrid.appendChild(card);
      });

      builder.append(builderHeader, builderGrid);
      cmdBlock.appendChild(builder);

      // Parameter Reference Table
      const tableWrap = createEl('div', 'table-scroll');
      const table = createEl('table', 'flags-table');
      const thead = document.createElement('thead');
      thead.innerHTML = `
        <tr>
          <th scope="col">Flag / Subcommand</th>
          <th scope="col">Type</th>
          <th scope="col">Default</th>
          <th scope="col">Behavior</th>
        </tr>
      `;
      const tbody = document.createElement('tbody');
      flags.forEach((f) => {
        const tr = document.createElement('tr');
        tr.append(
          createEl('td', 'flag-name', f.flag),
          createEl('td', 'flag-type', f.type || 'string'),
          createEl('td', 'flag-default', String(f.default ?? '')),
          createEl('td', '', f.desc || '')
        );
        tbody.appendChild(tr);
      });
      table.append(thead, tbody);
      tableWrap.appendChild(table);
      cmdBlock.appendChild(tableWrap);
    }

    // 4. Interactive Syntax-Highlighted Code Container
    const codeSection = createEl('div', 'doc-block');
    codeSection.id = 'active-code-section';
    codeSection.appendChild(createEl('h3', '', 'Interactive Code Snippets'));

    const codeContainer = createEl('div', 'code-container');
    const toolbar = createEl('div', 'code-toolbar');
    const langTabs = createEl('div', 'code-lang-tabs');
    langTabs.setAttribute('role', 'tablist');

    availableLangs.forEach((lang) => {
      const tabBtn = createEl('button', `code-lang-tab${lang === chosenLang ? ' is-active' : ''}`, lang);
      tabBtn.type = 'button';
      tabBtn.setAttribute('role', 'tab');
      tabBtn.setAttribute('aria-selected', String(lang === chosenLang));
      tabBtn.addEventListener('click', () => {
        state.activeSnippetLang = lang;
        playChime(500);
        renderActiveDoc(getFilteredUtilities());
      });
      langTabs.appendChild(tabBtn);
    });

    const snippetText = snippets[chosenLang] || '';
    const lineCount = snippetText.split('\n').length;

    const toolbarRight = createEl('div', 'code-toolbar-right');
    const lineCountEl = createEl('span', 'code-line-count tabular-nums', `${lineCount} lines`);
    const copySnippetBtn = createEl('button', 'code-copy-btn', `Copy ${chosenLang}`);
    copySnippetBtn.type = 'button';
    copySnippetBtn.addEventListener('click', () => {
      copyTextToClipboard(snippetText, `${chosenLang} snippet copied.`);
      copySnippetBtn.textContent = 'Copied!';
      setTimeout(() => {
        copySnippetBtn.textContent = `Copy ${chosenLang}`;
      }, 1400);
    });
    toolbarRight.append(lineCountEl, copySnippetBtn);
    toolbar.append(langTabs, toolbarRight);

    const pre = createEl('pre', 'code-pre');
    const codeEl = createEl('code');
    codeEl.innerHTML = renderCodeLinesHTML(snippetText, chosenLang);
    pre.appendChild(codeEl);

    codeContainer.append(toolbar, pre);
    codeSection.appendChild(codeContainer);

    // 5. Previous / Next Navigation
    const pager = createEl('div', 'doc-pager');
    if (prevTool) {
      const prevBtn = createEl('button', 'btn-secondary', `← ${prevTool.title}`);
      prevBtn.type = 'button';
      prevBtn.addEventListener('click', () => selectTool(prevTool.id, 'doc'));
      pager.appendChild(prevBtn);
    } else {
      const backBtn = createEl('button', 'btn-secondary', '← Back to Catalog');
      backBtn.type = 'button';
      backBtn.addEventListener('click', () => switchRoute('overview'));
      pager.appendChild(backBtn);
    }

    if (nextTool) {
      const nextBtn = createEl('button', 'btn-secondary', `${nextTool.title} →`);
      nextBtn.type = 'button';
      nextBtn.addEventListener('click', () => selectTool(nextTool.id, 'doc'));
      pager.appendChild(nextBtn);
    }

    const blocks = [header, releaseBar, twoCol, cmdBlock];
    if (hasBenchmarks) blocks.push(buildBenchmarksBlock(activeTool));
    blocks.push(codeSection, pager);
    docArticle.append(...blocks);
  }

  function syncHash() {
    const targetHash =
      state.activeRoute === 'docs' ? `#docs/${state.activeToolId}` : `#${state.activeRoute}`;
    if (window.location.hash !== targetHash) {
      history.replaceState(null, '', targetHash);
    }
  }

  function switchRoute(route, shouldScroll = true) {
    const safeRoute = VALID_ROUTES.includes(route) ? route : 'overview';
    state.activeRoute = safeRoute;

    overviewSection.hidden = safeRoute !== 'overview';
    docSection.hidden = safeRoute !== 'docs' && safeRoute !== 'snippets';
    if (publishSection) publishSection.hidden = safeRoute !== 'publish';
    proposalSection.hidden = safeRoute !== 'proposal';
    inquirySection.hidden = safeRoute !== 'inquiry';

    const navMatch = safeRoute === 'snippets' ? 'docs' : safeRoute;

    document.querySelectorAll('[data-nav]').forEach((link) => {
      const active = link.getAttribute('data-nav') === navMatch;
      link.classList.toggle('is-active', active);
      if (active) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    });

    document.querySelectorAll('[data-mobile-nav]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.getAttribute('data-mobile-nav') === navMatch);
    });

    document.querySelectorAll('[data-footer-nav]').forEach((link) => {
      link.classList.toggle('is-active', link.getAttribute('data-footer-nav') === navMatch);
    });

    syncHash();
    setMobileSidebar(false);
    renderSidebarIndex(getFilteredUtilities());

    if (shouldScroll) {
      if (safeRoute === 'snippets') {
        const snippetEl = document.getElementById('active-code-section');
        if (snippetEl) snippetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        mainViewport.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  }

  function renderAll() {
    syncHeroMetrics();
    rebuildDynamicFacetSelects();
    const filtered = getFilteredUtilities();
    renderFilterControls();
    renderSidebarIndex(filtered);
    renderCardsGrid(filtered);
    renderActiveDoc(filtered);
  }

  async function refreshCloudTools() {
    try {
      state.cloudTools = await fetchCloudTools(state.isAdmin);
    } catch {
      // Keep previously loaded tools if offline or blocked
    }
  }

  // Initialize Auth Modal & Topbar Account Menu
  authUI = initAuthUI({
    onToast: showToast,
    onNavigate: (route) => {
      playChime(520);
      switchRoute(route);
    },
    onOpenSaved: () => {
      state.savedOnly = true;
      switchRoute('overview');
      renderAll();
      showToast('Showing your saved utilities.');
    }
  });

  // Initialize Publish & Upload Studio (all 3 workflows)
  publishStudio = initPublishStudio({
    getAllTools,
    getBuiltinTools: () => BUILTIN_TOOLS,
    getCloudTools: () => state.cloudTools,
    getLocalTools: () => state.localTools,
    setLocalTools: (nextList) => {
      state.localTools = nextList;
      saveLocalDraftTools(nextList);
    },
    refreshCloudTools,
    onCatalogChanged: (focusToolId) => {
      if (focusToolId) state.activeToolId = focusToolId;
      renderAll();
    },
    onInspectTool: (toolId) => selectTool(toolId, 'doc'),
    onOpenAdminLogin: () => authUI.openModal('admin'),
    onCopyText: copyTextToClipboard,
    onToast: showToast
  });

  // Wire Search, Sort & Filter Inputs
  searchInput.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    renderAll();
  });

  categorySelect.addEventListener('change', (e) => {
    state.category = e.target.value;
    playChime(520);
    renderAll();
  });

  typeSelect.addEventListener('change', (e) => {
    state.utilityType = e.target.value;
    playChime(520);
    renderAll();
  });

  catalogSortSelect?.addEventListener('change', (e) => {
    state.sortBy = e.target.value;
    playChime(520);
    renderAll();
  });

  savedOnlyBtn.addEventListener('click', () => {
    state.savedOnly = !state.savedOnly;
    playChime(580);
    renderAll();
  });

  resetFiltersBtn.addEventListener('click', resetAllFilters);

  // Wire Topbar, Mobile Drawer & Footer Navigation
  document.querySelectorAll('[data-nav]').forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      playChime(520);
      switchRoute(link.getAttribute('data-nav'));
    });
  });

  document.querySelectorAll('[data-mobile-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      playChime(520);
      switchRoute(btn.getAttribute('data-mobile-nav'));
    });
  });

  document.querySelectorAll('[data-footer-nav]').forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      playChime(520);
      switchRoute(link.getAttribute('data-footer-nav'));
    });
  });

  document.querySelector('.brand-link')?.addEventListener('click', (e) => {
    e.preventDefault();
    switchRoute('overview');
  });

  document.getElementById('quick-inquiry-link')?.addEventListener('click', () => {
    switchRoute('inquiry');
  });

  document.getElementById('hero-explore-btn')?.addEventListener('click', () => {
    playChime(540);
    switchRoute('docs');
  });

  document.getElementById('hero-publish-btn')?.addEventListener('click', () => {
    playChime(540);
    switchRoute('publish');
  });

  document.getElementById('proposal-to-docs-btn')?.addEventListener('click', () => {
    playChime(540);
    switchRoute('docs');
  });

  document.getElementById('hero-simulator-btn')?.addEventListener('click', () => {
    state.inspectorOpen = true;
    syncInspectorLayout();
    inspector.switchToSimulator();
  });

  document.getElementById('back-to-top-btn')?.addEventListener('click', () => {
    mainViewport.scrollTo({ top: 0, behavior: 'smooth' });
  });

  toggleInspectorBtn.addEventListener('click', () => {
    state.inspectorOpen = !state.inspectorOpen;
    playChime(500);
    syncInspectorLayout();
  });

  closeInspectorBtn.addEventListener('click', () => {
    state.inspectorOpen = false;
    syncInspectorLayout();
  });

  mobileSidebarBtn.addEventListener('click', () => {
    setMobileSidebar(!state.mobileSidebarOpen);
  });

  closeSidebarBtn.addEventListener('click', () => setMobileSidebar(false));
  backdrop.addEventListener('click', () => setMobileSidebar(false));

  // Keyboard shortcuts: "/" focuses search, "Esc" closes drawers
  document.addEventListener('keydown', (e) => {
    if (authUI.isModalOpen()) return;
    const tag = document.activeElement ? document.activeElement.tagName.toLowerCase() : '';
    const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select';

    if (e.key === '/' && !isTyping) {
      e.preventDefault();
      if (window.innerWidth <= 768) setMobileSidebar(true);
      searchInput.focus();
    } else if (e.key === 'Escape') {
      if (state.mobileSidebarOpen) {
        setMobileSidebar(false);
      } else if (window.innerWidth <= 1180 && state.inspectorOpen) {
        state.inspectorOpen = false;
        syncInspectorLayout();
      }
    }
  });

  // Hash navigation support (back/forward buttons)
  function applyHashRoute(showUnknownNotice = false) {
    const rawHash = window.location.hash.replace('#', '').trim();
    if (!rawHash) {
      state.activeRoute = 'overview';
      return;
    }
    const [hashRoute, hashTool] = rawHash.split('/');
    if (!VALID_ROUTES.includes(hashRoute)) {
      state.activeRoute = 'overview';
      if (showUnknownNotice) showToast('Page not found — returned to Catalog.');
      return;
    }
    state.activeRoute = hashRoute;
    if (hashTool) {
      const exists = getAllTools().some((u) => u.id === hashTool);
      if (exists) {
        state.activeToolId = hashTool;
      } else {
        // Save pending tool ID in case it loads asynchronously from Firestore
        pendingHashToolId = hashTool;
      }
    }
  }

  let pendingHashToolId = null;
  applyHashRoute(true);

  window.addEventListener('hashchange', () => {
    applyHashRoute(false);
    switchRoute(state.activeRoute, true);
    renderAll();
  });

  initProposalView({
    onNavigate: (route) => {
      playChime(540);
      switchRoute(route);
    },
    onFocusSearch: () => {
      if (window.innerWidth <= 768) setMobileSidebar(true);
      searchInput.focus();
    },
    onToast: showToast
  });

  syncInspectorLayout();
  renderAll();
  switchRoute(state.activeRoute, false);

  // Firebase connectivity, initial public cloud catalog load, and Auth subscription
  testConnection();

  refreshCloudTools().then(() => {
    if (pendingHashToolId && getAllTools().some((u) => u.id === pendingHashToolId)) {
      state.activeToolId = pendingHashToolId;
      pendingHashToolId = null;
    }
    renderAll();
    publishStudio.renderManageList();
  });

  subscribeAuth(async (user) => {
    state.currentUser = user;
    state.isAdmin = user ? await checkIsAdmin(user) : false;

    authUI.updateAuthState(user, state.isAdmin);
    publishStudio.updateAuth(user, state.isAdmin);
    inquiryPortal.updateAuth(user);

    if (user) {
      try {
        const profile = await loadOrCreateUserProfile(user, [...state.bookmarks]);
        if (profile && Array.isArray(profile.bookmarks)) {
          state.bookmarks = new Set(profile.bookmarks);
          saveBookmarks(state.bookmarks);
        }
      } catch {
        // Non-blocking profile sync fallback
      }
    }

    await refreshCloudTools();
    if (pendingHashToolId && getAllTools().some((u) => u.id === pendingHashToolId)) {
      state.activeToolId = pendingHashToolId;
      pendingHashToolId = null;
    }
    renderAll();
    publishStudio.renderManageList();
  });
});
