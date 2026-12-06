import { UTILITIES_DATA } from './data.js';

const WIREFRAME_BLUEPRINTS = {
  desktop: {
    label: 'Desktop Blueprint · 1440px Grid',
    defaultZone: 'viewport',
    zones: {
      topbar: {
        title: 'Sticky Top Navigation Bar (64px)',
        spec: 'Single-row three-zone header with brand emblem, 5 single-line navigation routes, Workbench drawer toggle, and Request Tool CTA.',
        grid: 'display: flex · height: 64px · gap: 32px',
        a11y: 'role="banner", single-line nowrap links, high-contrast active underline'
      },
      sidebar: {
        title: 'Left Facet Filter & Utility Index (288px)',
        spec: 'Houses instant keyboard search ("/"), 5-language segmented filter, Category and Utility Type dropdowns, tag filters, Saved bookmarks filter, and grouped utility index.',
        grid: 'grid column 1: 288px fixed track · overflow-y: auto',
        a11y: 'aria-label="Utility index and filters", keyboard "/" search shortcut'
      },
      viewport: {
        title: 'Main Documentation & Proposal Viewport (1fr)',
        spec: 'Switches cleanly between Hero Overview + Utility Cards Grid, active Utility Documentation (Dual-Audience Switch, Flag Builder, Benchmarks, Code Snippets), Proposal Brief, and Inquiry Portal.',
        grid: 'grid column 2: minmax(0, 1fr) · max-width: 1080px content',
        a11y: 'Skip-link target (#main-viewport), aria-live updates, 65ch prose measure'
      },
      inspector: {
        title: 'Right Workbench Drawer (380px)',
        spec: 'Dual-tab interactive workbench offering the CLI Simulator (preset buttons, progress bar, terminal history) and clickable 5-Layer Architecture Map.',
        grid: 'grid column 3: 380px fixed track · collapsible toggle',
        a11y: 'role="tablist", ArrowUp/ArrowDown command history, Escape collapse on narrow screens'
      }
    },
    svg: `
      <svg viewBox="0 0 520 300" class="wireframe-svg" role="img" aria-label="Desktop 1440px 3-column workbench wireframe blueprint">
        <g class="wf-region" data-wf-zone="topbar" tabindex="0" role="button" aria-label="Inspect Top Navigation Bar">
          <rect x="10" y="10" width="500" height="34" rx="5" class="wf-box"></rect>
          <rect x="22" y="19" width="76" height="16" rx="3" class="wf-subbox"></rect>
          <text x="60" y="30" text-anchor="middle" class="wf-label">SysDoc Hub</text>
          <text x="245" y="31" text-anchor="middle" class="wf-meta">Overview · Reference · Snippets · Proposal · Inquiry</text>
          <rect x="424" y="18" width="74" height="18" rx="3" class="wf-accent-box"></rect>
          <text x="461" y="30" text-anchor="middle" class="wf-accent-text">CTA / Tools</text>
        </g>

        <g class="wf-region" data-wf-zone="sidebar" tabindex="0" role="button" aria-label="Inspect Left Filter Sidebar">
          <rect x="10" y="52" width="118" height="238" rx="5" class="wf-box"></rect>
          <text x="69" y="72" text-anchor="middle" class="wf-title">Sidebar (288px)</text>
          <rect x="20" y="84" width="98" height="22" rx="3" class="wf-subbox"></rect>
          <text x="69" y="99" text-anchor="middle" class="wf-meta">Search (/)</text>
          <rect x="20" y="114" width="98" height="58" rx="3" class="wf-subbox"></rect>
          <text x="69" y="136" text-anchor="middle" class="wf-meta">Lang · Cat · Type</text>
          <text x="69" y="152" text-anchor="middle" class="wf-meta">Tags &amp; Saved</text>
          <rect x="20" y="180" width="98" height="98" rx="3" class="wf-subbox"></rect>
          <text x="69" y="218" text-anchor="middle" class="wf-meta">Grouped</text>
          <text x="69" y="234" text-anchor="middle" class="wf-meta">Utility Index (9)</text>
        </g>

        <g class="wf-region is-selected" data-wf-zone="viewport" tabindex="0" role="button" aria-label="Inspect Main Documentation Viewport">
          <rect x="136" y="52" width="236" height="238" rx="5" class="wf-box"></rect>
          <text x="254" y="72" text-anchor="middle" class="wf-title">Main Viewport (1fr)</text>
          <rect x="148" y="84" width="212" height="56" rx="3" class="wf-subbox"></rect>
          <text x="254" y="106" text-anchor="middle" class="wf-meta">Hero / Doc Header + Audience Switch</text>
          <text x="254" y="122" text-anchor="middle" class="wf-meta">Overview · Benchmarks · Takeaways</text>
          <rect x="148" y="148" width="212" height="60" rx="3" class="wf-subbox"></rect>
          <text x="254" y="172" text-anchor="middle" class="wf-meta">Live CLI Flag Builder &amp; Table</text>
          <text x="254" y="188" text-anchor="middle" class="wf-meta">Dynamic Command Bar + Simulator Trigger</text>
          <rect x="148" y="216" width="212" height="62" rx="3" class="wf-subbox"></rect>
          <text x="254" y="242" text-anchor="middle" class="wf-meta">Syntax-Highlighted Code Snippets</text>
          <text x="254" y="258" text-anchor="middle" class="wf-meta">CLI · Rust · Python · C++ · TypeScript</text>
        </g>

        <g class="wf-region" data-wf-zone="inspector" tabindex="0" role="button" aria-label="Inspect Right Workbench Drawer">
          <rect x="380" y="52" width="130" height="238" rx="5" class="wf-box"></rect>
          <text x="445" y="72" text-anchor="middle" class="wf-title">Workbench (380px)</text>
          <rect x="390" y="84" width="110" height="24" rx="3" class="wf-subbox"></rect>
          <text x="445" y="100" text-anchor="middle" class="wf-meta">CLI Sim | Arch Map</text>
          <rect x="390" y="116" width="110" height="34" rx="3" class="wf-subbox"></rect>
          <text x="445" y="137" text-anchor="middle" class="wf-meta">Presets &amp; Progress</text>
          <rect x="390" y="158" width="110" height="86" rx="3" class="wf-subbox"></rect>
          <text x="445" y="198" text-anchor="middle" class="wf-meta">Interactive Terminal</text>
          <text x="445" y="214" text-anchor="middle" class="wf-meta">&amp; 5-Layer SVG</text>
          <rect x="390" y="252" width="110" height="26" rx="3" class="wf-accent-box"></rect>
          <text x="445" y="269" text-anchor="middle" class="wf-accent-text">sys-sim&gt; prompt</text>
        </g>
      </svg>
    `
  },
  tablet: {
    label: 'Tablet Blueprint · <= 1180px / 960px',
    defaultZone: 'viewport',
    zones: {
      topbar: {
        title: 'Compact Top Bar + Drawer Trigger',
        spec: 'Top navigation collapses into the drawer below 960px while keeping Brand Wordmark, Workbench Drawer toggle, and primary CTA aligned in one row.',
        grid: 'display: flex · justify-content: space-between',
        a11y: 'aria-expanded state synced with slide-over drawers'
      },
      sidebar: {
        title: 'Docked Left Sidebar (288px)',
        spec: 'Remains pinned beside the main documentation column down to 768px so filters and utility switching stay one click away.',
        grid: 'grid-template-columns: 288px minmax(0, 1fr)',
        a11y: 'Independent vertical scroll region'
      },
      viewport: {
        title: 'Single-Column Stacked Documentation Flow',
        spec: 'Two-column hero metrics, proposal grids, and inquiry panels stack cleanly to 1fr below 960px to preserve generous reading width.',
        grid: 'grid-template-columns: 1fr (< 960px)',
        a11y: 'No horizontal overflow; full-width responsive code & flag tables'
      },
      inspector: {
        title: 'Slide-Over Workbench Overlay Drawer',
        spec: 'Transitions to a fixed right slide-over overlay (`width: min(380px, 92vw)`) toggled via the topbar Workbench button or Run in Simulator.',
        grid: 'position: fixed · transform: translateX(0 / 100%)',
        a11y: 'Closes immediately on Escape key or close button'
      }
    },
    svg: `
      <svg viewBox="0 0 520 300" class="wireframe-svg" role="img" aria-label="Tablet 960px 2-column plus overlay inspector wireframe blueprint">
        <g class="wf-region" data-wf-zone="topbar" tabindex="0" role="button" aria-label="Inspect Tablet Top Bar">
          <rect x="30" y="10" width="460" height="34" rx="5" class="wf-box"></rect>
          <text x="95" y="31" text-anchor="middle" class="wf-label">SysDoc Hub</text>
          <text x="285" y="31" text-anchor="middle" class="wf-meta">Single-Row Bar + Workbench Trigger</text>
          <rect x="404" y="18" width="76" height="18" rx="3" class="wf-accent-box"></rect>
          <text x="442" y="30" text-anchor="middle" class="wf-accent-text">Workbench</text>
        </g>

        <g class="wf-region" data-wf-zone="sidebar" tabindex="0" role="button" aria-label="Inspect Tablet Sidebar">
          <rect x="30" y="52" width="122" height="238" rx="5" class="wf-box"></rect>
          <text x="91" y="72" text-anchor="middle" class="wf-title">Sidebar (288px)</text>
          <rect x="40" y="84" width="102" height="30" rx="3" class="wf-subbox"></rect>
          <text x="91" y="103" text-anchor="middle" class="wf-meta">Drawer Nav + Search</text>
          <rect x="40" y="122" width="102" height="156" rx="3" class="wf-subbox"></rect>
          <text x="91" y="196" text-anchor="middle" class="wf-meta">Filters &amp; Index</text>
        </g>

        <g class="wf-region is-selected" data-wf-zone="viewport" tabindex="0" role="button" aria-label="Inspect Tablet Main Column">
          <rect x="160" y="52" width="234" height="238" rx="5" class="wf-box"></rect>
          <text x="277" y="72" text-anchor="middle" class="wf-title">Stacked Viewport (1fr)</text>
          <rect x="172" y="84" width="210" height="60" rx="3" class="wf-subbox"></rect>
          <text x="277" y="118" text-anchor="middle" class="wf-meta">Stacked Hero / Proposal Grid</text>
          <rect x="172" y="152" width="210" height="62" rx="3" class="wf-subbox"></rect>
          <text x="277" y="187" text-anchor="middle" class="wf-meta">Flag Builder &amp; Benchmarks</text>
          <rect x="172" y="222" width="210" height="56" rx="3" class="wf-subbox"></rect>
          <text x="277" y="254" text-anchor="middle" class="wf-meta">Code Snippets + Pager</text>
        </g>

        <g class="wf-region" data-wf-zone="inspector" tabindex="0" role="button" aria-label="Inspect Tablet Slide-Over Drawer">
          <rect x="348" y="60" width="142" height="222" rx="5" class="wf-box wf-overlay-box"></rect>
          <text x="419" y="82" text-anchor="middle" class="wf-accent-text">Slide-Over Overlay</text>
          <text x="419" y="102" text-anchor="middle" class="wf-meta">Workbench Drawer</text>
          <text x="419" y="120" text-anchor="middle" class="wf-meta">(380px / 92vw)</text>
          <rect x="360" y="138" width="118" height="128" rx="3" class="wf-subbox"></rect>
          <text x="419" y="205" text-anchor="middle" class="wf-meta">Simulator / Arch Map</text>
        </g>
      </svg>
    `
  },
  mobile: {
    label: 'Mobile Blueprint · <= 768px (375px)',
    defaultZone: 'viewport',
    zones: {
      topbar: {
        title: 'Mobile Header with Menu Button (64px)',
        spec: 'Displays the hamburger navigation button, compact SysDoc Hub emblem, icon-only Workbench button, and Request Tool action under 15% viewport height.',
        grid: 'height: 64px (< 15% mobile height cap)',
        a11y: 'aria-controls="sidebar-nav", 44px touch-friendly action targets'
      },
      drawer: {
        title: 'Slide-Out Navigation & Filter Drawer',
        spec: 'Combines route buttons (Overview, Reference, Snippets, Proposal, Inquiry) with the search bar, language/tag filters, and utility index behind a blurred backdrop.',
        grid: 'position: fixed · width: min(310px, 88vw)',
        a11y: 'Backdrop click, close button, or Escape key closes drawer'
      },
      viewport: {
        title: 'Touch-Ready Full-Width Content Stack',
        spec: 'All cards, dual-column command bars, interactive flag controls, benchmark bars, and inquiry inputs stack cleanly into one vertical stream with 44px minimum button heights.',
        grid: 'display: block · padding: 20px 16px',
        a11y: 'Minimum 44px touch targets, smooth horizontal scroll on code blocks'
      }
    },
    svg: `
      <svg viewBox="0 0 520 300" class="wireframe-svg" role="img" aria-label="Mobile 375px single-column and slide-out drawer wireframe blueprint">
        <g class="wf-region" data-wf-zone="drawer" tabindex="0" role="button" aria-label="Inspect Mobile Slide-Out Drawer">
          <rect x="36" y="18" width="176" height="264" rx="8" class="wf-box"></rect>
          <text x="124" y="40" text-anchor="middle" class="wf-title">Slide-Out Drawer (88vw)</text>
          <rect x="48" y="52" width="152" height="44" rx="4" class="wf-subbox"></rect>
          <text x="124" y="72" text-anchor="middle" class="wf-meta">Route Buttons:</text>
          <text x="124" y="86" text-anchor="middle" class="wf-meta">Overview · Docs · Proposal</text>
          <rect x="48" y="104" width="152" height="32" rx="4" class="wf-subbox"></rect>
          <text x="124" y="124" text-anchor="middle" class="wf-meta">Search + Saved Filter</text>
          <rect x="48" y="144" width="152" height="126" rx="4" class="wf-subbox"></rect>
          <text x="124" y="206" text-anchor="middle" class="wf-meta">Language / Tag Filters</text>
          <text x="124" y="222" text-anchor="middle" class="wf-meta">&amp; 44px Utility List</text>
        </g>

        <g class="wf-region" data-wf-zone="topbar" tabindex="0" role="button" aria-label="Inspect Mobile Top Bar">
          <rect x="254" y="18" width="220" height="34" rx="6" class="wf-box"></rect>
          <text x="274" y="39" text-anchor="middle" class="wf-accent-text">☰</text>
          <text x="342" y="39" text-anchor="middle" class="wf-label">SysDoc Hub</text>
          <rect x="412" y="25" width="52" height="20" rx="3" class="wf-accent-box"></rect>
          <text x="438" y="38" text-anchor="middle" class="wf-accent-text">CTA</text>
        </g>

        <g class="wf-region is-selected" data-wf-zone="viewport" tabindex="0" role="button" aria-label="Inspect Mobile Vertical Stack">
          <rect x="254" y="58" width="220" height="224" rx="8" class="wf-box"></rect>
          <text x="364" y="78" text-anchor="middle" class="wf-title">Mobile Stack (375px)</text>
          <rect x="266" y="88" width="196" height="44" rx="4" class="wf-subbox"></rect>
          <text x="364" y="114" text-anchor="middle" class="wf-meta">Hero + 44px Action Buttons</text>
          <rect x="266" y="140" width="196" height="58" rx="4" class="wf-subbox"></rect>
          <text x="364" y="166" text-anchor="middle" class="wf-meta">Stacked Utility Card /</text>
          <text x="364" y="182" text-anchor="middle" class="wf-meta">Flag Builder Controls</text>
          <rect x="266" y="206" width="196" height="64" rx="4" class="wf-subbox"></rect>
          <text x="364" y="236" text-anchor="middle" class="wf-meta">Scrollable Code Block &amp;</text>
          <text x="364" y="252" text-anchor="middle" class="wf-meta">Single-Col Inquiry Form</text>
        </g>
      </svg>
    `
  }
};

function buildImplementationReportMarkdown() {
  const utilityLines = UTILITIES_DATA.map(
    (tool) =>
      `- **${tool.title}** (\`${tool.category}\` · \`${tool.utilityType}\`) — ${tool.tagline} Languages: ${tool.languages.join(', ')}.`
  ).join('\n');

  return [
    '# SysDoc Hub — Final Project Summary & Implementation Report',
    '',
    '- **Academic Proposal**: High-Performance Systems & Developer Documentation Web Platform',
    '- **Project Title**: Design & Development of an Interactive Technical Documentation & Developer Hub',
    '- **Institution**: Neway Challenge Academy',
    '- **Author**: Samuel Alamirew (Grade 12 D)',
    '- **Submission Date**: October 15, 2026',
    '',
    '## 1. Executive Summary & Problem Alignment',
    '',
    'Low-level system tools, CLI applications, and performance utilities are difficult to present clearly to both technical engineers and non-technical reviewers. **SysDoc Hub** solves this by combining structured dual-audience documentation, instant multi-facet client-side filtering, an interactive CLI flag builder, zero-dependency syntax highlighting, a sandbox CLI simulator, and a validated inquiry portal inside one high-contrast dark-mode platform.',
    '',
    '## 2. Proposal Scope & Deliverables Verification',
    '',
    '| Proposal Requirement | Implemented Feature |',
    '| :--- | :--- |',
    '| 1. Command Reference & Documentation Hub | Dual-audience switch (`Engineer Deep-Dive` vs. `Reviewer Overview`), live CLI flag builder, execution lifecycle, benchmarks, and parameter tables |',
    '| 2. Dynamic Search & Filter Bar | Instant client-side search (`/` shortcut), Language (`CLI`, `Rust`, `Python`, `C++`, `TypeScript`), Category, Utility Type, Tags, and Saved Bookmarks |',
    '| 3. Interactive Code Snippet Containers | Deterministic zero-dependency ES6 lexical syntax highlighter with line numbers, line count badge, language tabs, and clipboard copy |',
    '| 4. Interactive Inquiry Portal | Client-side validation (name, email, inquiry type, 15+ char message), localStorage persistence, and `.json` / `.md` export |',
    '| Deliverable 1: Source Code | Modular Semantic HTML5, Custom CSS3 (Grid, Flexbox, variables, media queries), and Vanilla ES6 JavaScript |',
    '| Deliverable 2: UI Wireframe Blueprints | Interactive SVG layout blueprints for Desktop (1440px), Tablet (960px), and Mobile (375px) viewports inside the Proposal section |',
    '| Deliverable 3: Summary & Implementation Report | Root `README.md` walkthrough and browser-downloadable `.md` report |',
    '',
    '## 3. Documented Utilities Suite (9 Tools)',
    '',
    utilityLines,
    '',
    '## 4. Responsive & Accessibility Verification',
    '',
    '- High-contrast dark-mode palette (`#050505` canvas, `#0e0e10` surfaces, `#00ff88` primary accent, `#58a6ff` secondary blue accent).',
    '- Keyboard navigation support (`/` search focus, `Esc` drawer close, `ArrowUp`/`ArrowDown` simulator command history, `Enter`/`Space` on SVG architecture & wireframe regions).',
    '- Responsive layouts verified at `1440px` (3-column workbench), `960px` (slide-over workbench drawer), and `375px` (slide-out mobile navigation drawer with >= 44px touch targets).',
    ''
  ].join('\n');
}

export function initProposalView({ onNavigate, onFocusSearch, onToast }) {
  const wfMount = document.getElementById('wireframe-svg-mount');
  const wfViewportEl = document.getElementById('wireframe-zone-viewport');
  const wfTitleEl = document.getElementById('wireframe-zone-title');
  const wfSpecEl = document.getElementById('wireframe-zone-spec');
  const wfGridEl = document.getElementById('wireframe-zone-grid');
  const wfA11yEl = document.getElementById('wireframe-zone-a11y');
  const wfTabs = document.querySelectorAll('[data-wf-viewport]');
  const jumpButtons = document.querySelectorAll('.proposal-jump-btn');
  const downloadReportBtn = document.getElementById('download-report-btn');

  if (!wfMount) return;

  let activeViewport = 'desktop';

  function selectZone(zoneId) {
    const bp = WIREFRAME_BLUEPRINTS[activeViewport];
    const zone = bp.zones[zoneId] || bp.zones[bp.defaultZone];
    const resolvedId = bp.zones[zoneId] ? zoneId : bp.defaultZone;

    wfMount.querySelectorAll('.wf-region').forEach((node) => {
      node.classList.toggle('is-selected', node.getAttribute('data-wf-zone') === resolvedId);
    });

    wfViewportEl.textContent = bp.label;
    wfTitleEl.textContent = zone.title;
    wfSpecEl.textContent = zone.spec;
    wfGridEl.textContent = zone.grid;
    wfA11yEl.textContent = zone.a11y;
  }

  function renderBlueprint(viewportKey) {
    activeViewport = WIREFRAME_BLUEPRINTS[viewportKey] ? viewportKey : 'desktop';
    const bp = WIREFRAME_BLUEPRINTS[activeViewport];

    wfTabs.forEach((tab) => {
      const isSelected = tab.getAttribute('data-wf-viewport') === activeViewport;
      tab.classList.toggle('is-active', isSelected);
      tab.setAttribute('aria-selected', String(isSelected));
    });

    wfMount.innerHTML = bp.svg;

    wfMount.querySelectorAll('.wf-region').forEach((region) => {
      const zoneId = region.getAttribute('data-wf-zone');
      region.addEventListener('click', () => selectZone(zoneId));
      region.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          selectZone(zoneId);
        }
      });
    });

    selectZone(bp.defaultZone);
  }

  wfTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      renderBlueprint(tab.getAttribute('data-wf-viewport'));
    });
  });

  jumpButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-jump');
      if (target === 'search') {
        onNavigate('overview');
        onFocusSearch();
      } else {
        onNavigate(target);
      }
    });
  });

  if (downloadReportBtn) {
    downloadReportBtn.addEventListener('click', () => {
      const reportMd = buildImplementationReportMarkdown();
      const blob = new Blob([reportMd], { type: 'text/markdown' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'sysdoc-hub-implementation-report.md';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      onToast('Downloaded sysdoc-hub-implementation-report.md');
    });
  }

  renderBlueprint('desktop');
}
