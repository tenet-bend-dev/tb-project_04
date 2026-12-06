# SysDoc Hub — Interactive Technical Documentation & Developer Hub

> **Academic Project Alignment**: **Neway Challenge Academy — Project Proposal**
> **Platform Title**: *High-Performance Systems & Developer Documentation Web Platform*
> **Project Title**: *Design & Development of an Interactive Technical Documentation & Developer Hub*
> **Author**: Samuel Alamirew (Grade & Section: 12 D)
> **Submission Date**: October 15, 2026

---

## 1. Overview & Motivation

Low-level system utilities, CLI applications, and kernel telemetry tools are difficult to evaluate clearly when presented only as static landing pages or generic repository links. **SysDoc Hub** solves this problem by uniting structured command documentation, plain-language explanations, live parameter builders, multi-language code snippets, interactive sandbox simulation, and validated inquiry submission inside one zero-bloat web interface.

### Dual-Audience Design

Every documented tool supports two instant viewing modes in the documentation header:

- **Reviewer Overview**: Highlights plain-English summaries, three concise non-technical value takeaways, performance benchmarks, and a simplified command banner.
- **Engineer Deep-Dive**: Reveals the full technical architecture, 4-step execution lifecycle, **Live CLI Flag Builder**, parameter specification table, and syntax-highlighted code blocks across multiple languages.

---

## 2. Project Proposal Traceability Matrix

The table below maps every section and deliverable from the proposal PDF (`public/assets/aistudio/x_d1e616c8.pdf`) directly to its implementation in the application:

| Proposal Section | Requirement from Proposal PDF | Implemented Capability in SysDoc Hub |
| :--- | :--- | :--- |
| **1. Project Title** | *Design & Development of an Interactive Technical Documentation & Developer Hub* | Branded as **SysDoc Hub** across the header, hero overview, proposal brief, and SVG emblem. |
| **2. Executive Summary** | Showcase, document, and test low-level system utilities interactively | Interactive 9-utility documentation hub + live sandbox CLI simulator + 5-layer architecture inspector. |
| **3. Statement of the Problem** | Make low-level CLI tools readable for non-technical reviewers | Dedicated **Reviewer Overview** mode, **02–03** Proposal Brief cards, and performance comparison strips. |
| **4. Project Objectives** | Dark-mode UI/UX, instant search/tag architecture, responsive layout | Custom `#050505` / `#00ff88` / `#58a6ff` CSS variables, instant ES6 filtering, and 1440px / 960px / 375px layouts. |
| **5. Core Feature 1** | Command Reference & Documentation Hub | Per-utility command bars, parameter reference tables, lifecycle steps, and Live CLI Flag Builder. |
| **5. Core Feature 2** | Dynamic Search & Filter Bar | Instant search (`/` shortcut) + Language (`CLI`, `Rust`, `Python`, `C++`, `TypeScript`), Category, Type, Tags, and Saved Bookmarks. |
| **5. Core Feature 3** | Interactive Code Snippet Containers | Deterministic zero-dependency ES6 lexical syntax highlighter with line numbers, line count, language tabs, and clipboard copy. |
| **5. Core Feature 4** | Interactive Inquiry Portal | Client-side validated inquiry form with `localStorage` persistence and `.json` / `.md` export. |
| **6. Tech Stack** | HTML5, CSS3, Vanilla ES6 JS, Wireframing Tools | Pure semantic HTML5, custom CSS3 Grid/Flexbox, modular ES6 JS, and interactive SVG wireframe blueprints. |
| **7. Timeline** | 4-Week Implementation Plan (Requirements -> CSS -> JS -> Testing) | Documented inside Section **07** of the in-app **Proposal** view. |
| **8. Deliverable 1** | Complete front-end website source code | Clean modular codebase (`index.html`, `src/styles/main.css`, `src/main.js`, `src/js/*.js`) with zero external runtime frameworks. |
| **8. Deliverable 2** | UI wireframe design blueprints & page layout plans | Interactive SVG wireframe blueprints (**Desktop 1440px**, **Tablet 960px**, **Mobile 375px**) inside **Proposal** -> Section **08**. |
| **8. Deliverable 3** | Final project summary & implementation report | This root `README.md` walkthrough plus the in-app **Download Implementation Report (.md)** button. |

---

## 3. Documented System Utilities Suite (9 Modules)

| Utility | Category | Type | Languages | Primary Purpose |
| :--- | :--- | :--- | :--- | :--- |
| **`sysprobe`** | Kernel & Telemetry | CLI Utility | C++, Rust, CLI | Zero-overhead `/proc` and eBPF ring-buffer latency & I/O probe |
| **`streammux`** | Media & Streams | Media Pipeline | C++, Python, CLI | Frame-accurate DASH/HLS container remuxing via FFmpeg `libavformat` |
| **`tilescale`** | Media & Streams | Media Pipeline | Rust, C++, TypeScript | Overlapping tile-chunked 2x–16x raster scaling with cosine seam feathering |
| **`procwatch`** | Kernel & Telemetry | System Daemon | Rust, CLI, Python | Deterministic process supervisor with cgroups v2 memory limits & backoff |
| **`memtrace`** | Kernel & Telemetry | CLI Utility | C++, Rust, CLI | Cache-line aware heap allocation profiler for leaks and fragmentation |
| **`netbench`** | Networking & IPC | Benchmark Tool | C++, TypeScript, CLI | Paced TCP/UDP/QUIC throughput and tail-latency (`P99.9`) jitter analyzer |
| **`loopauth`** | Security & Crypto | Security Module | Python, TypeScript, CLI | Zero-proxy `127.0.0.1` PKCE `S256` OAuth 2.0 loopback handler |
| **`vaultseal`** | Security & Crypto | Security Module | Rust, Python, CLI | Streaming SHA-256 artifact verifier & OS DPAPI/Keychain secret sealer |
| **`logpipe`** | Networking & IPC | CLI Utility | Rust, TypeScript, CLI | SIMD-accelerated JSONL log filter with inline PII/token redaction |

---

## 4. Complete Feature Walkthrough

### A. Navigation & Views (`#overview`, `#docs`, `#snippets`, `#proposal`, `#inquiry`)
- **Overview (`#overview`)**: Displays the Hero overview, suite metrics (`9` utilities, `5` code languages, `0` external frameworks), and the searchable utility card grid.
- **Reference (`#docs/<tool-id>`)**: Deep-links directly to any documented utility (for example `#docs/sysprobe`), updating the sidebar highlight, inspector presets, and active documentation panel.
- **Snippets (`#snippets`)**: Scrolls directly to the interactive multi-language code block for the active utility.
- **Proposal (`#proposal`)**: Presents all 8 sections of the academic project proposal, quick jump buttons to every core feature, interactive Desktop/Tablet/Mobile SVG wireframe blueprints, and a one-click `.md` implementation report download.
- **Inquiry (`#inquiry`)**: Provides a client-side validated feedback and tool-request portal with live character counting (`0 / 600`), field-level validation messages, browser storage history, and JSON/Markdown record downloads.

### B. Dynamic Search, Multi-Facet Filtering & Bookmarks
1. **Instant Search**: Press `/` anywhere outside a form field (or click the sidebar search box) to filter by utility name, tagline, flags, descriptions, languages, or tags in real time.
2. **Segmented & Dropdown Filters**: Combine **Language** (`All`, `CLI`, `Rust`, `Python`, `C++`, `TypeScript`), **Category**, **Utility Type**, and **Tag** toggles simultaneously.
3. **Saved Bookmarks (`localStorage`)**: Star any utility via the `☆ Save` button in its header, then click `Saved (N)` in the sidebar to focus exclusively on bookmarked utilities.

### C. Live CLI Flag Builder & Sandbox Simulator
1. Open any utility in **Engineer Deep-Dive** mode.
2. Adjust dropdown enums, toggle boolean switches, or edit numeric/path inputs inside the **Live CLI Flag Builder**.
3. Watch the command bar (`#live-cli-command`) update live in real time, then click **Copy Command** or **Run in Simulator**.
4. Inside the **Workbench** drawer (`CLI Simulator` tab), commands execute stepped log pipelines with a live progress bar, optional Web Audio chime feedback, built-in `help` / `list` / `clear` commands, and `ArrowUp` / `ArrowDown` command history navigation.
5. Switch to the **Architecture Map** tab to inspect any of the 5 isolation layers (Client Interface, Command & IPC Dispatcher, Core Systems & Media Engines, Security Sandbox, Native OS & Hardware Layer).

---

## 5. Responsive Breakpoints & Architecture Layout

| Breakpoint | Shell Layout | Sidebar Behavior | Workbench Inspector |
| :--- | :--- | :--- | :--- |
| **Desktop (`> 1180px`)** | 3-column CSS Grid (`288px` \| `1fr` \| `380px`) | Fixed scrollable column | Fixed right column (collapsible via **Workbench** button) |
| **Tablet (`769px–1180px`)** | 2-column CSS Grid (`288px` \| `1fr`) | Fixed scrollable column (`mobile-drawer-nav` appears inside below `960px`) | Fixed right slide-over drawer (`min(380px, 92vw)`), closes on `Esc` |
| **Mobile (`<= 768px`)** | Single-column flow (`min-height: 100dvh`) | Fixed left slide-out drawer (`min(310px, 88vw)`) with backdrop | Fixed right slide-over drawer; interactive touch targets `>= 44px` |

---

## 6. Quick Start & Verification Commands

### Prerequisites
- **Node.js** 18+ and **npm**

### Local Development
```bash
# 1. Install Vite dev dependency
npm install

# 2. Start local development server on http://localhost:3000
npm run dev
```

### Production Build & Type/Syntax Checks
```bash
# Type-check / lint ES6 modules (tsc --noEmit with allowJs)
npm run lint

# Compile optimized production assets into dist/
npm run build
```

### Verification Summary
- **Zero-Framework Footprint**: Built exclusively with semantic HTML5, custom CSS3 variables/Grid/Flexbox, and modular Vanilla ES6 JavaScript (no React, Tailwind, or runtime UI libraries shipped in the bundle).
- **XSS-Safe Syntax Highlighter**: All code lines are HTML-escaped prior to regex token wrapping (`tok-kw`, `tok-str`, `tok-cmt`, `tok-num`, `tok-flag`).
- **Cross-Browser Compatibility**: Uses standard CSS `scrollbar-width` / `scrollbar-color` alongside WebKit scrollbars, `100dvh` mobile viewport fallback, and `prefers-reduced-motion` compliance.

---

## 7. Publish & Upload Studio & Authentication Setup

### Three Publishing Workflows (`#publish`)
1. **Live Cloud Publishing (Firestore `/tools/{toolId}`)**: Verified administrators can publish, edit, hide/show, and delete utilities live across all devices, promote Local Drafts to Cloud, and review submitted user requests in the **Admin Inquiries Inbox**.
2. **Local Browser Drafts (`localStorage`)**: Anyone can create, test, and edit utility drafts offline in their browser without signing in.
3. **Static `src/js/data.js` Export & JSON Backup**: Export or copy any tool as an ES6 object snippet for `src/js/data.js`, or export/import the full catalog as `.json`.

### Firebase Authentication Setup (Project: `healthy-catcher-p7jcg`)
- **Google Sign-In**: Enabled automatically. The bootstrapped admin email (`thedarkknight4564@gmail.com`) can sign in immediately via **Sign In -> Continue with Google** (or **Login as Admin -> Or authenticate admin account via Google**).
- **GitHub Sign-In** (optional for regular users): Enable in Firebase Console -> **Authentication -> Sign-in method -> GitHub** with a GitHub OAuth App Client ID & Secret.
- **Admin Email / Password** (required for password-based admin login on new devices): Enable in Firebase Console -> **Authentication -> Sign-in method -> Email/Password**, then create the user for `thedarkknight4564@gmail.com` in the **Users** tab. Admin sessions default to **session-only persistence** on new devices unless *"Keep admin signed in on this device"* is checked.
- **Security Rules**: Review and harden `firestore.rules` (audited via `npx eslint firestore.rules`) before launching publicly to broad external traffic.

