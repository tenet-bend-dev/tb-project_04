import {
  saveCloudTool,
  deleteCloudTool,
  fetchCloudInquiries,
  updateCloudInquiryStatus,
  deleteCloudInquiry
} from './firebase.js';

const LOCAL_TOOLS_KEY = 'sysdoc_local_tools_v1';

export function loadLocalDraftTools() {
  try {
    const raw = localStorage.getItem(LOCAL_TOOLS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.map((t) => ({ ...t, _source: 'local' }));
  } catch {
    return [];
  }
}

export function saveLocalDraftTools(list) {
  try {
    const clean = list.map(({ _source, ...rest }) => rest);
    localStorage.setItem(LOCAL_TOOLS_KEY, JSON.stringify(clean));
  } catch {
    // Ignore quota errors
  }
}

function slugify(input) {
  return String(input || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

function downloadFile(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function formatDataJsEntry(tool) {
  const clean = {
    id: tool.id,
    title: tool.title,
    version: tool.version || 'v1.0.0',
    tagline: tool.tagline,
    category: tool.category,
    utilityType: tool.utilityType,
    languages: tool.languages,
    tags: tool.tags,
    platforms: tool.platforms || ['Windows', 'Linux'],
    runtime: tool.runtime,
    downloadUrl: tool.downloadUrl || '',
    repoUrl: tool.repoUrl || '',
    fileSize: tool.fileSize || '',
    sha256: tool.sha256 || '',
    plainSummary: tool.plainSummary,
    technicalSummary: tool.technicalSummary,
    reviewerTakeaways: tool.reviewerTakeaways,
    architectureSteps: tool.architectureSteps,
    baseCommand: tool.baseCommand,
    cliCommand: tool.cliCommand,
    flags: tool.flags,
    benchmarks: tool.benchmarks,
    snippets: tool.snippets,
    simPresetLabel: tool.simPresetLabel,
    simCommand: tool.simCommand,
    simLogs: tool.simLogs
  };
  return `// Paste this object into UTILITIES_DATA inside src/js/data.js\n${JSON.stringify(clean, null, 2)},\n`;
}

export function initPublishStudio({
  getAllTools,
  getBuiltinTools,
  getCloudTools,
  getLocalTools,
  setLocalTools,
  refreshCloudTools,
  onCatalogChanged,
  onInspectTool,
  onOpenAdminLogin,
  onCopyText,
  onToast
}) {
  const studioBannerStatus = document.getElementById('pub-auth-status');
  const studioLoginBtn = document.getElementById('pub-admin-login-btn');
  const tabCreate = document.getElementById('pub-tab-create');
  const tabManage = document.getElementById('pub-tab-manage');
  const tabInbox = document.getElementById('pub-tab-inbox');
  const panelCreate = document.getElementById('pub-panel-create');
  const panelManage = document.getElementById('pub-panel-manage');
  const panelInbox = document.getElementById('pub-panel-inbox');

  const form = document.getElementById('publish-tool-form');
  const titleInput = document.getElementById('pub-title');
  const slugInput = document.getElementById('pub-slug');
  const versionInput = document.getElementById('pub-version');
  const categoryInput = document.getElementById('pub-category');
  const typeInput = document.getElementById('pub-type');
  const runtimeInput = document.getElementById('pub-runtime');
  const taglineInput = document.getElementById('pub-tagline');
  const tagsInput = document.getElementById('pub-tags');
  const downloadUrlInput = document.getElementById('pub-download-url');
  const repoUrlInput = document.getElementById('pub-repo-url');
  const fileSizeInput = document.getElementById('pub-file-size');
  const sha256Input = document.getElementById('pub-sha256');
  const plainSummaryInput = document.getElementById('pub-plain-summary');
  const techSummaryInput = document.getElementById('pub-tech-summary');
  const takeawaysInput = document.getElementById('pub-takeaways');
  const stepsInput = document.getElementById('pub-steps');
  const baseCmdInput = document.getElementById('pub-base-cmd');
  const cliCmdInput = document.getElementById('pub-cli-cmd');
  const simLabelInput = document.getElementById('pub-sim-label');
  const simLogsInput = document.getElementById('pub-sim-logs');
  const snippetCliInput = document.getElementById('pub-snip-cli');
  const snippetPyInput = document.getElementById('pub-snip-python');
  const snippetRsInput = document.getElementById('pub-snip-rust');
  const snippetCppInput = document.getElementById('pub-snip-cpp');
  const snippetTsInput = document.getElementById('pub-snip-ts');
  const publishedCheck = document.getElementById('pub-is-published');

  const flagsRowsWrap = document.getElementById('pub-flags-rows');
  const addFlagRowBtn = document.getElementById('pub-add-flag-btn');
  const benchRowsWrap = document.getElementById('pub-bench-rows');
  const addBenchRowBtn = document.getElementById('pub-add-bench-btn');

  const publishCloudBtn = document.getElementById('pub-save-cloud-btn');
  const saveLocalBtn = document.getElementById('pub-save-local-btn');
  const exportJsBtn = document.getElementById('pub-export-js-btn');
  const copyJsBtn = document.getElementById('pub-copy-js-btn');
  const resetFormBtn = document.getElementById('pub-reset-btn');
  const formHeading = document.getElementById('pub-form-heading');

  const manageListWrap = document.getElementById('pub-manage-list');
  const exportAllJsonBtn = document.getElementById('pub-export-all-json-btn');
  const importJsonInput = document.getElementById('pub-import-json-input');
  const inboxListWrap = document.getElementById('pub-inbox-list');
  const refreshInboxBtn = document.getElementById('pub-refresh-inbox-btn');

  if (!form) return { updateAuth() {}, editTool() {}, renderManageList() {} };

  let currentUser = null;
  let isAdmin = false;
  let slugEditedManually = false;
  let editingId = null;

  function createFlagRow(initial = {}) {
    const row = document.createElement('div');
    row.className = 'pub-dynamic-row pub-flag-row';
    row.innerHTML = `
      <input type="text" class="form-control pub-f-name" placeholder="--repair-all" value="${(initial.flag || '').replace(/"/g, '&quot;')}" aria-label="Flag name" />
      <select class="form-control pub-f-control" aria-label="Control type">
        <option value="text" ${initial.controlType === 'text' ? 'selected' : ''}>Text</option>
        <option value="select" ${initial.controlType === 'select' ? 'selected' : ''}>Dropdown</option>
        <option value="boolean" ${initial.controlType === 'boolean' ? 'selected' : ''}>Toggle</option>
        <option value="number" ${initial.controlType === 'number' ? 'selected' : ''}>Number</option>
      </select>
      <input type="text" class="form-control pub-f-default" placeholder="Default (e.g. true)" value="${String(initial.default ?? '').replace(/"/g, '&quot;')}" aria-label="Default value" />
      <input type="text" class="form-control pub-f-options" placeholder="Options: a,b,c" value="${Array.isArray(initial.options) ? initial.options.join(', ').replace(/"/g, '&quot;') : ''}" aria-label="Dropdown options" />
      <input type="text" class="form-control pub-f-desc" placeholder="What does this flag do?" value="${(initial.desc || '').replace(/"/g, '&quot;')}" aria-label="Flag description" />
      <button type="button" class="icon-btn pub-remove-row-btn" title="Remove flag" aria-label="Remove flag">&times;</button>
    `;
    row.querySelector('.pub-remove-row-btn').addEventListener('click', () => row.remove());
    flagsRowsWrap.appendChild(row);
  }

  function createBenchRow(initial = {}) {
    const row = document.createElement('div');
    row.className = 'pub-dynamic-row pub-bench-row';
    row.innerHTML = `
      <input type="text" class="form-control pub-b-metric" placeholder="Metric (e.g. Patch Speed)" value="${(initial.metric || '').replace(/"/g, '&quot;')}" aria-label="Benchmark metric" />
      <input type="text" class="form-control pub-b-tval" placeholder="Tool (e.g. 1.2s)" value="${(initial.toolValue || '').replace(/"/g, '&quot;')}" aria-label="Tool value" />
      <input type="text" class="form-control pub-b-bval" placeholder="Baseline (e.g. 18s)" value="${(initial.baseValue || '').replace(/"/g, '&quot;')}" aria-label="Baseline value" />
      <input type="text" class="form-control pub-b-delta" placeholder="Delta (e.g. 15x faster)" value="${(initial.delta || '').replace(/"/g, '&quot;')}" aria-label="Delta comparison" />
      <button type="button" class="icon-btn pub-remove-row-btn" title="Remove benchmark" aria-label="Remove benchmark">&times;</button>
    `;
    row.querySelector('.pub-remove-row-btn').addEventListener('click', () => row.remove());
    benchRowsWrap.appendChild(row);
  }

  function switchStudioTab(name) {
    const map = [
      { key: 'create', tab: tabCreate, panel: panelCreate },
      { key: 'manage', tab: tabManage, panel: panelManage },
      { key: 'inbox', tab: tabInbox, panel: panelInbox }
    ];
    map.forEach(({ key, tab, panel }) => {
      const active = key === name;
      tab?.classList.toggle('is-active', active);
      tab?.setAttribute('aria-selected', String(active));
      if (panel) panel.hidden = !active;
    });
    if (name === 'manage') renderManageList();
    if (name === 'inbox') loadInbox();
  }

  function readCheckedValues(name) {
    return [...form.querySelectorAll(`input[name="${name}"]:checked`)].map((el) => el.value);
  }

  function setCheckedValues(name, values = []) {
    const set = new Set(values);
    form.querySelectorAll(`input[name="${name}"]`).forEach((el) => {
      el.checked = set.has(el.value);
    });
  }

  function collectFormTool() {
    const title = titleInput.value.trim();
    const id = slugify(slugInput.value || title);
    const version = versionInput.value.trim() || 'v1.0.0';
    const category = categoryInput.value.trim() || 'Fixing & Repair';
    const utilityType = typeInput.value.trim() || 'CLI Utility';
    const runtime = runtimeInput.value.trim() || 'Standalone Binary';
    const tagline = taglineInput.value.trim();
    const languages = readCheckedValues('pub-lang');
    const platforms = readCheckedValues('pub-platform');
    const tags = tagsInput.value
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 10);

    const downloadUrl = downloadUrlInput.value.trim();
    const repoUrl = repoUrlInput.value.trim();
    const fileSize = fileSizeInput.value.trim();
    const sha256 = sha256Input.value.trim();

    const plainSummary = plainSummaryInput.value.trim();
    const technicalSummary = techSummaryInput.value.trim() || plainSummary;

    const reviewerTakeaways = takeawaysInput.value
      .split('\n')
      .map((s) => s.replace(/^[-*•\d.)\s]+/, '').trim())
      .filter(Boolean)
      .slice(0, 6);

    const architectureSteps = stepsInput.value
      .split('\n')
      .map((s) => s.replace(/^[-*•\d.)\s]+/, '').trim())
      .filter(Boolean)
      .slice(0, 8);

    const baseCommand = baseCmdInput.value.trim() || `${id} run`;
    const cliCommand = cliCmdInput.value.trim() || baseCommand;

    const flags = [...flagsRowsWrap.querySelectorAll('.pub-flag-row')]
      .map((row) => {
        const flag = row.querySelector('.pub-f-name').value.trim();
        if (!flag) return null;
        const controlType = row.querySelector('.pub-f-control').value;
        const defVal = row.querySelector('.pub-f-default').value.trim();
        const optsRaw = row.querySelector('.pub-f-options').value;
        const options = optsRaw
          .split(',')
          .map((o) => o.trim())
          .filter(Boolean);
        const desc = row.querySelector('.pub-f-desc').value.trim() || 'Custom utility parameter.';
        return {
          flag,
          type: controlType === 'select' ? 'enum' : controlType === 'text' ? 'string' : controlType,
          default: defVal || (controlType === 'boolean' ? 'false' : ''),
          controlType,
          ...(controlType === 'select' && options.length > 0 ? { options } : {}),
          desc
        };
      })
      .filter(Boolean);

    const benchmarks = [...benchRowsWrap.querySelectorAll('.pub-bench-row')]
      .map((row) => {
        const metric = row.querySelector('.pub-b-metric').value.trim();
        if (!metric) return null;
        return {
          metric,
          toolLabel: title || id,
          toolValue: row.querySelector('.pub-b-tval').value.trim() || 'Fast',
          baseLabel: 'Baseline',
          baseValue: row.querySelector('.pub-b-bval').value.trim() || 'Standard',
          delta: row.querySelector('.pub-b-delta').value.trim() || 'Improved',
          toolPct: 18,
          basePct: 86
        };
      })
      .filter(Boolean);

    const snippets = {};
    if (snippetCliInput.value.trim()) snippets.CLI = snippetCliInput.value.trim();
    if (snippetPyInput.value.trim()) snippets.Python = snippetPyInput.value.trim();
    if (snippetRsInput.value.trim()) snippets.Rust = snippetRsInput.value.trim();
    if (snippetCppInput.value.trim()) snippets['C++'] = snippetCppInput.value.trim();
    if (snippetTsInput.value.trim()) snippets.TypeScript = snippetTsInput.value.trim();
    if (Object.keys(snippets).length === 0) {
      snippets.CLI = `# Example invocation for ${title || id}\n${cliCommand}`;
    }

    const simLogs = simLogsInput.value
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, 12)
      .map((line, i, arr) => ({
        level: i === arr.length - 1 ? 'success' : line.toLowerCase().includes('warn') ? 'warn' : 'info',
        text: line
      }));

    return {
      id,
      title,
      version,
      tagline,
      category,
      utilityType,
      languages: languages.length > 0 ? languages : ['CLI'],
      tags: tags.length > 0 ? tags : [category.split(' ')[0]],
      platforms: platforms.length > 0 ? platforms : ['Windows', 'Linux'],
      runtime,
      downloadUrl,
      repoUrl,
      fileSize,
      sha256,
      plainSummary,
      technicalSummary,
      reviewerTakeaways:
        reviewerTakeaways.length > 0
          ? reviewerTakeaways
          : ['Designed for safe, repeatable execution with clear console feedback.'],
      architectureSteps:
        architectureSteps.length > 0
          ? architectureSteps
          : ['Validates user arguments and target files.', 'Executes core processing routine and outputs summary report.'],
      baseCommand,
      cliCommand,
      flags,
      benchmarks,
      snippets,
      simPresetLabel: simLabelInput.value.trim() || `${title || id} Run`,
      simCommand: cliCommand,
      simLogs:
        simLogs.length > 0
          ? simLogs
          : [
              { level: 'info', text: `[INIT] Launching ${title || id} (${version})...` },
              { level: 'success', text: `[DONE] Operation completed cleanly (EXIT 0).` }
            ],
      published: publishedCheck ? publishedCheck.checked : true
    };
  }

  function validateTool(tool) {
    if (tool.title.length < 2) return 'Tool title must be at least 2 characters.';
    if (tool.id.length < 2 || !/^[a-z0-9][a-z0-9-]*$/.test(tool.id)) {
      return 'Slug ID must be at least 2 lowercase letters, numbers, or hyphens.';
    }
    if (tool.tagline.length < 5) return 'Tagline must be at least 5 characters.';
    if (tool.plainSummary.length < 10) return 'Plain-language summary must be at least 10 characters.';
    const checkUrl = (u, label) => {
      if (!u) return '';
      if (!u.startsWith('https://') && !/^\/[a-zA-Z0-9_./\-]+$/.test(u)) {
        return `${label} must start with https:// or be a local path like /downloads/tool.zip.`;
      }
      return '';
    };
    return checkUrl(tool.downloadUrl, 'Download URL') || checkUrl(tool.repoUrl, 'Source Repo URL') || '';
  }

  function resetEditor() {
    form.reset();
    editingId = null;
    slugEditedManually = false;
    slugInput.readOnly = false;
    if (formHeading) formHeading.textContent = 'Publish a New Utility';
    flagsRowsWrap.innerHTML = '';
    benchRowsWrap.innerHTML = '';
    createFlagRow({ flag: '--dry-run', controlType: 'boolean', default: 'true', desc: 'Preview changes without modifying target files.' });
    createBenchRow({ metric: 'Execution Time', toolValue: '0.8 s', baseValue: '12.4 s', delta: '15x faster' });
    setCheckedValues('pub-lang', ['CLI']);
    setCheckedValues('pub-platform', ['Windows', 'Linux']);
    if (publishedCheck) publishedCheck.checked = true;
  }

  function editTool(tool, asClone = false) {
    switchStudioTab('create');
    editingId = asClone ? null : tool.id;
    slugEditedManually = !asClone;
    titleInput.value = asClone ? `${tool.title} Copy` : tool.title;
    slugInput.value = asClone ? `${tool.id}-copy` : tool.id;
    slugInput.readOnly = !asClone && tool._source === 'cloud';
    versionInput.value = tool.version || 'v1.0.0';
    categoryInput.value = tool.category || 'Fixing & Repair';
    typeInput.value = tool.utilityType || 'CLI Utility';
    runtimeInput.value = tool.runtime || '';
    taglineInput.value = tool.tagline || '';
    tagsInput.value = Array.isArray(tool.tags) ? tool.tags.join(', ') : '';
    downloadUrlInput.value = tool.downloadUrl || '';
    repoUrlInput.value = tool.repoUrl || '';
    fileSizeInput.value = tool.fileSize || '';
    sha256Input.value = tool.sha256 || '';
    plainSummaryInput.value = tool.plainSummary || '';
    techSummaryInput.value = tool.technicalSummary || '';
    takeawaysInput.value = Array.isArray(tool.reviewerTakeaways) ? tool.reviewerTakeaways.join('\n') : '';
    stepsInput.value = Array.isArray(tool.architectureSteps) ? tool.architectureSteps.join('\n') : '';
    baseCmdInput.value = tool.baseCommand || '';
    cliCmdInput.value = tool.cliCommand || '';
    simLabelInput.value = tool.simPresetLabel || '';
    simLogsInput.value = Array.isArray(tool.simLogs) ? tool.simLogs.map((l) => l.text).join('\n') : '';

    snippetCliInput.value = tool.snippets?.CLI || '';
    snippetPyInput.value = tool.snippets?.Python || '';
    snippetRsInput.value = tool.snippets?.Rust || '';
    snippetCppInput.value = tool.snippets?.['C++'] || '';
    snippetTsInput.value = tool.snippets?.TypeScript || '';

    setCheckedValues('pub-lang', tool.languages || ['CLI']);
    setCheckedValues('pub-platform', tool.platforms || ['Windows', 'Linux']);
    if (publishedCheck) publishedCheck.checked = tool.published !== false;

    flagsRowsWrap.innerHTML = '';
    if (Array.isArray(tool.flags) && tool.flags.length > 0) {
      tool.flags.forEach((f) => createFlagRow(f));
    } else {
      createFlagRow();
    }

    benchRowsWrap.innerHTML = '';
    if (Array.isArray(tool.benchmarks) && tool.benchmarks.length > 0) {
      tool.benchmarks.forEach((b) => createBenchRow(b));
    }

    if (formHeading) {
      formHeading.textContent = asClone
        ? `Clone Utility: ${tool.title}`
        : `Editing: ${tool.title} (${tool._source === 'cloud' ? 'Cloud Live' : 'Local Draft'})`;
    }
    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function renderManageList() {
    if (!manageListWrap) return;
    manageListWrap.innerHTML = '';

    const cloudTools = getCloudTools();
    const localTools = getLocalTools();
    const builtinTools = getBuiltinTools();

    const sections = [
      { title: `Live Cloud Tools (${cloudTools.length})`, items: cloudTools, source: 'cloud', empty: 'No cloud-published tools yet. Sign in as Admin and click "Publish Live to Cloud".' },
      { title: `Local Browser Drafts (${localTools.length})`, items: localTools, source: 'local', empty: 'No local drafts saved in this browser.' },
      { title: `Built-In Reference Suite (${builtinTools.length})`, items: builtinTools, source: 'builtin', empty: '' }
    ];

    sections.forEach((sec) => {
      const group = document.createElement('div');
      group.className = 'pub-manage-group';
      const h4 = document.createElement('h4');
      h4.className = 'pub-manage-heading';
      h4.textContent = sec.title;
      group.appendChild(h4);

      if (sec.items.length === 0) {
        const p = document.createElement('p');
        p.className = 'log-panel-desc';
        p.textContent = sec.empty;
        group.appendChild(p);
        manageListWrap.appendChild(group);
        return;
      }

      sec.items.forEach((tool) => {
        const row = document.createElement('div');
        row.className = 'pub-manage-row';

        const info = document.createElement('div');
        info.className = 'pub-manage-info';
        const titleEl = document.createElement('strong');
        titleEl.textContent = `${tool.title} ${tool.version || ''}`.trim();
        const metaEl = document.createElement('span');
        metaEl.className = 'pub-manage-meta';
        const statusText = sec.source === 'cloud' ? (tool.published === false ? 'Hidden Draft' : 'Live') : sec.source === 'local' ? 'Local Only' : 'Static data.js';
        metaEl.textContent = `${tool.id} · ${tool.category} · ${statusText}`;
        info.append(titleEl, metaEl);

        const actions = document.createElement('div');
        actions.className = 'pub-manage-actions';

        const viewBtn = document.createElement('button');
        viewBtn.type = 'button';
        viewBtn.className = 'text-action-btn';
        viewBtn.textContent = 'View';
        viewBtn.addEventListener('click', () => onInspectTool(tool.id));
        actions.appendChild(viewBtn);

        if (sec.source === 'builtin') {
          const cloneBtn = document.createElement('button');
          cloneBtn.type = 'button';
          cloneBtn.className = 'text-action-btn';
          cloneBtn.textContent = 'Clone & Edit';
          cloneBtn.addEventListener('click', () => editTool(tool, true));
          actions.appendChild(cloneBtn);
        } else {
          const editBtn = document.createElement('button');
          editBtn.type = 'button';
          editBtn.className = 'text-action-btn';
          editBtn.textContent = 'Edit';
          editBtn.addEventListener('click', () => editTool(tool, false));
          actions.appendChild(editBtn);
        }

        if (sec.source === 'local' && isAdmin) {
          const promoteBtn = document.createElement('button');
          promoteBtn.type = 'button';
          promoteBtn.className = 'text-action-btn';
          promoteBtn.textContent = 'Publish Live';
          promoteBtn.addEventListener('click', async () => {
            try {
              await saveCloudTool(tool);
              const nextLocal = getLocalTools().filter((t) => t.id !== tool.id);
              setLocalTools(nextLocal);
              await refreshCloudTools();
              onCatalogChanged();
              renderManageList();
              onToast(`Promoted "${tool.title}" to live cloud catalog!`);
            } catch (err) {
              onToast('Failed to publish to cloud. Check admin permissions.', true);
            }
          });
          actions.appendChild(promoteBtn);
        }

        const jsBtn = document.createElement('button');
        jsBtn.type = 'button';
        jsBtn.className = 'text-action-btn';
        jsBtn.textContent = 'Export .js';
        jsBtn.addEventListener('click', () => {
          downloadFile(`${tool.id}.data.js`, formatDataJsEntry(tool), 'text/javascript');
          onToast(`Exported ${tool.id}.data.js`);
        });
        actions.appendChild(jsBtn);

        if (sec.source === 'local') {
          const delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'text-action-btn is-danger';
          delBtn.textContent = 'Delete';
          delBtn.addEventListener('click', () => {
            const next = getLocalTools().filter((t) => t.id !== tool.id);
            setLocalTools(next);
            onCatalogChanged();
            renderManageList();
            onToast(`Deleted local draft "${tool.title}".`);
          });
          actions.appendChild(delBtn);
        }

        if (sec.source === 'cloud' && isAdmin) {
          const delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'text-action-btn is-danger';
          delBtn.textContent = 'Delete';
          delBtn.addEventListener('click', async () => {
            try {
              await deleteCloudTool(tool.id);
              await refreshCloudTools();
              onCatalogChanged();
              renderManageList();
              onToast(`Deleted cloud tool "${tool.title}".`);
            } catch {
              onToast('Failed to delete cloud tool.', true);
            }
          });
          actions.appendChild(delBtn);
        }

        row.append(info, actions);
        group.appendChild(row);
      });

      manageListWrap.appendChild(group);
    });
  }

  async function loadInbox() {
    if (!inboxListWrap) return;
    if (!currentUser || !isAdmin) {
      inboxListWrap.innerHTML =
        '<p class="log-panel-desc">Sign in as Administrator to review and manage user-submitted cloud inquiries.</p>';
      return;
    }
    inboxListWrap.innerHTML = '<p class="log-panel-desc">Loading cloud inquiries...</p>';
    try {
      const items = await fetchCloudInquiries(currentUser, true);
      inboxListWrap.innerHTML = '';
      if (items.length === 0) {
        inboxListWrap.innerHTML = '<p class="log-panel-desc">No cloud inquiries submitted yet.</p>';
        return;
      }
      items.forEach((inq) => {
        const card = document.createElement('div');
        card.className = 'inquiry-record';

        const meta = document.createElement('div');
        meta.className = 'inquiry-record-meta';
        meta.textContent = `[${(inq.status || 'open').toUpperCase()}] ${inq.inquiryType} · ${inq.utility} · ${inq.language}`;

        const who = document.createElement('div');
        who.className = 'pub-manage-meta';
        who.textContent = `From: ${inq.name} (${inq.email})`;

        const msg = document.createElement('p');
        msg.className = 'inquiry-record-msg';
        msg.textContent = inq.message;

        const actions = document.createElement('div');
        actions.className = 'inquiry-record-actions';
        ['open', 'reviewed', 'resolved'].forEach((st) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `text-action-btn${inq.status === st ? ' is-current' : ''}`;
          btn.textContent = st === 'open' ? 'Open' : st === 'reviewed' ? 'Mark Reviewed' : 'Resolve';
          btn.disabled = inq.status === st;
          btn.addEventListener('click', async () => {
            try {
              await updateCloudInquiryStatus(inq.id, st);
              onToast(`Marked inquiry as ${st}.`);
              loadInbox();
            } catch {
              onToast('Failed to update status.', true);
            }
          });
          actions.appendChild(btn);
        });

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'text-action-btn is-danger';
        delBtn.textContent = 'Delete';
        delBtn.addEventListener('click', async () => {
          try {
            await deleteCloudInquiry(inq.id);
            onToast('Inquiry deleted.');
            loadInbox();
          } catch {
            onToast('Could not delete inquiry.', true);
          }
        });
        actions.appendChild(delBtn);

        card.append(meta, who, msg, actions);
        inboxListWrap.appendChild(card);
      });
    } catch {
      inboxListWrap.innerHTML = '<p class="log-panel-desc">Could not load cloud inquiries right now.</p>';
    }
  }

  function updateAuth(user, adminFlag) {
    currentUser = user;
    isAdmin = adminFlag;
    if (studioBannerStatus) {
      if (isAdmin) {
        studioBannerStatus.textContent = `Admin verified (${user.email}) · Live cloud publishing, edits, deletions, and inquiry inbox unlocked.`;
      } else if (user) {
        studioBannerStatus.textContent = `Signed in as ${user.displayName || user.email} · You can save Local Drafts & export data.js snippets. Admin login is required to publish live for everyone.`;
      } else {
        studioBannerStatus.textContent = `Guest Mode · You can save Local Drafts or export data.js snippets right now. Sign in as Admin to publish tools live across all devices.`;
      }
    }
    if (studioLoginBtn) {
      studioLoginBtn.hidden = isAdmin;
    }
    if (publishCloudBtn) {
      publishCloudBtn.textContent = isAdmin ? 'Publish Live to Cloud' : 'Login as Admin to Publish Live';
    }
    if (tabInbox) {
      tabInbox.hidden = !isAdmin;
    }
    renderManageList();
  }

  // Event bindings
  titleInput?.addEventListener('input', () => {
    if (!slugEditedManually && !editingId) {
      slugInput.value = slugify(titleInput.value);
    }
  });
  slugInput?.addEventListener('input', () => {
    slugEditedManually = true;
  });

  addFlagRowBtn?.addEventListener('click', () => createFlagRow());
  addBenchRowBtn?.addEventListener('click', () => createBenchRow());
  resetFormBtn?.addEventListener('click', () => {
    resetEditor();
    onToast('Editor cleared.');
  });

  tabCreate?.addEventListener('click', () => switchStudioTab('create'));
  tabManage?.addEventListener('click', () => switchStudioTab('manage'));
  tabInbox?.addEventListener('click', () => switchStudioTab('inbox'));
  studioLoginBtn?.addEventListener('click', () => onOpenAdminLogin());
  refreshInboxBtn?.addEventListener('click', loadInbox);

  // Workflow 1: Live Cloud Publish (Firestore)
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!isAdmin) {
      onOpenAdminLogin();
      return;
    }
    const tool = collectFormTool();
    const err = validateTool(tool);
    if (err) {
      onToast(err, true);
      return;
    }
    publishCloudBtn.disabled = true;
    publishCloudBtn.textContent = 'Publishing...';
    try {
      const saved = await saveCloudTool(tool);
      // If a local draft with the same ID existed, clean it up cleanly
      const remainingLocal = getLocalTools().filter((t) => t.id !== saved.id);
      setLocalTools(remainingLocal);
      await refreshCloudTools();
      onCatalogChanged(saved.id);
      renderManageList();
      onToast(saved._updated ? `Updated "${saved.title}" live in cloud!` : `Published "${saved.title}" live to cloud!`);
      resetEditor();
      onInspectTool(saved.id);
    } catch {
      onToast('Cloud publish failed. Verify your admin email is verified and check console details.', true);
    } finally {
      publishCloudBtn.disabled = false;
      publishCloudBtn.textContent = isAdmin ? 'Publish Live to Cloud' : 'Login as Admin to Publish Live';
    }
  });

  // Workflow 2: Save Local Draft (localStorage)
  saveLocalBtn?.addEventListener('click', () => {
    const tool = collectFormTool();
    const err = validateTool(tool);
    if (err) {
      onToast(err, true);
      return;
    }
    const existing = getLocalTools().filter((t) => t.id !== tool.id);
    setLocalTools([{ ...tool, _source: 'local' }, ...existing]);
    onCatalogChanged(tool.id);
    renderManageList();
    onToast(`Saved "${tool.title}" as a local browser draft.`);
    onInspectTool(tool.id);
  });

  // Workflow 3: Static data.js Export & Copy
  exportJsBtn?.addEventListener('click', () => {
    const tool = collectFormTool();
    const err = validateTool(tool);
    if (err) {
      onToast(err, true);
      return;
    }
    downloadFile(`${tool.id}.data.js`, formatDataJsEntry(tool), 'text/javascript');
    onToast(`Downloaded ${tool.id}.data.js — paste into src/js/data.js`);
  });

  copyJsBtn?.addEventListener('click', () => {
    const tool = collectFormTool();
    const err = validateTool(tool);
    if (err) {
      onToast(err, true);
      return;
    }
    onCopyText(formatDataJsEntry(tool), 'Copied data.js object snippet to clipboard.');
  });

  exportAllJsonBtn?.addEventListener('click', () => {
    const all = getAllTools().map(({ _source, createdAt, updatedAt, ...rest }) => rest);
    downloadFile('sysdoc-catalog-backup.json', JSON.stringify(all, null, 2), 'application/json');
    onToast(`Exported ${all.length} tools to sysdoc-catalog-backup.json`);
  });

  importJsonInput?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const arr = Array.isArray(parsed) ? parsed : [parsed];
      const valid = arr.filter((item) => item && item.id && item.title && item.tagline);
      if (valid.length === 0) {
        onToast('No valid tool objects found in JSON file.', true);
        return;
      }
      const existing = getLocalTools();
      const map = new Map(existing.map((t) => [t.id, t]));
      valid.forEach((t) => {
        const cleanId = slugify(t.id);
        if (cleanId.length >= 2) {
          map.set(cleanId, { ...t, id: cleanId, _source: 'local' });
        }
      });
      setLocalTools([...map.values()]);
      onCatalogChanged();
      renderManageList();
      onToast(`Imported ${valid.length} tool(s) into Local Drafts.`);
    } catch {
      onToast('Could not parse JSON file.', true);
    } finally {
      importJsonInput.value = '';
    }
  });

  resetEditor();

  return {
    updateAuth,
    editTool,
    renderManageList,
    switchStudioTab
  };
}
