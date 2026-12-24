<div align="center">

<img src="assets/logo.png" alt="Antigravity Background Logo" width="84" height="84" />

# Antigravity Background

**Full-Window Wallpaper & Frosted Glass Surface Customization Plugin for Antigravity on Windows**

[![Version](https://img.shields.io/badge/version-0.3.19-5b8def?style=flat-square)](plugin.json)
[![Platform](https://img.shields.io/badge/platform-Windows-0078d4?style=flat-square)](#installation--entry-points)
[![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A5%2022-3c873a?style=flat-square)](#installation--entry-points)
[![Runtime](https://img.shields.io/badge/runtime-Sidecar%20%2B%20CDP-7b61ff?style=flat-square)](docs/adr/0001-live-preview.md)
[![License: MITNC-1.0](https://img.shields.io/badge/license-MITNC--1.0-red?style=flat-square)](LICENSE)

[简体中文](README.md) · **English**

[Showcase](#showcase) · [Features](#features) · [Installation](#installation--entry-points) · [Persistence](#cross-restart-persistence--self-repair) · [Compatibility](#native-ui--compatibility-fixes) · [Repository Structure](#repository-structure)

</div>

---

**Antigravity Background** adds wallpaper, sidebar, conversation surface and icon controls to Antigravity’s right panel. Changes appear immediately in the main window. **Save Settings** writes them to disk. **Revert** restores the last saved look.

## Showcase

### Wide panels · Preview and adjust side by side

At 720 px and above, the preview stays on the left while settings scroll independently on the right. From 900 px, the columns split the available width 52/48. Click a sidebar, the composer or an overlay in the preview to jump to its controls.

![Dark two-column layout with wallpaper preview and all seven wallpaper controls](docs/images/settings-panel-dark.png)

- **Change wallpaper** by dropping a PNG, JPG or WebP on the preview or choosing a file. The panel shows the processed dimensions, format and size.
- **Fine-tune** a value in the field next to each slider. Use ↑ / ↓ to adjust, Enter to confirm or Esc to cancel an edit. Double-click a slider to reset that parameter.
- **Adjust framing** with the expand icon or Drag Adjust. Drag to pan and scroll to zoom in the enlarged view. The inline preview stays fixed for click-to-jump navigation.

### Narrow panels · Keep the preview in sight

Below 720 px the preview moves above the controls. Below 480 px the toolbar and controls become more compact. All four categories and the footer stay within reach.

<table>
  <tr>
    <td align="center" width="50%"><img src="docs/images/settings-panel-narrow.png" alt="Narrow wallpaper controls" width="356" /><br /><b>Wallpaper and framing</b></td>
    <td align="center" width="50%"><img src="docs/images/settings-panel-personalize.png" alt="Narrow icon and watermark settings" width="356" /><br /><b>Icons and watermark</b></td>
  </tr>
</table>

<details>
<summary>Light theme, independent colors and drag controls</summary>

![Conversation surfaces and selected row colors in light mode](docs/images/settings-panel-light.png)

![Drag and zoom at the host window aspect ratio](docs/images/drag-preview-modal.png)

</details>

<details>
<summary>Full-window wallpaper and frosted surfaces in an earlier workspace layout</summary>

![Full-window wallpaper](docs/images/workspace-showcase.png)

</details>

---

## Features

| Module | Description | Range / Default Behavior |
| --- | --- | --- |
| **4 Top-Level Categories & Preview Linkage** | Responsive live window preview paired with 4 evenly distributed top-level tabs (**Wallpaper / Sidebars / Conversation Surfaces / Personalize**); hovering/focusing a section highlights its region in the preview, and clicking a preview region jumps straight to that category and section | Zero overflow on narrow sidebars (with horizontal scroll fallback on ultra-narrow viewports); tracks embedded right-panel opacity seamlessly |
| **Wallpaper & Layout** | Supports local **PNG / JPG / WebP** images (auto-resized up to `2560px` on the longest edge with alpha preserved) and **Fill / Stretch / Fit / Tile** modes | Fill · Stretch · Fit (default) · Tile |
| **Fine-Grained Controls** | Horizontal position (`0–100%`), vertical position (`0–100%`), scale (`20–220%`), blur (`0–30 px`), opacity (`0–100%`), brightness (`30–140%`), left fade (`0–95%`) | Responsive container-query sizing (`cqw` / `cqh`) keeps framing consistent across monitors, DPI changes, and fullscreen/windowed resizing; live preview on every input |
| **Interactive Drag Modal & Full-Size Viewer** | Persistent preview renders a 1:1 miniature of the real Antigravity window (clickable to jump to sections without accidental drag); clicking the expand icon or Drag Adjust opens a modal canvas for drag panning and scroll-wheel zooming; clicking the **Current Image** thumbnail opens a crisp full-resolution lightbox viewer with **Fit Window / 1:1 Actual** toggle | Non-tile modes enforce a `100%` effective scale floor and clamp panning to available overflow so edges never expose blank gaps |
| **Left Sidebar Surface** | Independent toggle for surface fill, opacity (`0–100%`), and backdrop blur (`0–30 px`) | Single flat glass layer covering the docked/peek/drawer sidebar, clearing nested sticky `.bg-sidebar` blocks and top inner shadow seams |
| **Right Panel Surface** | Independent toggle for surface fill, opacity (`0–100%`), and backdrop blur (`0–30 px`) | Covers `[data-side-panel-body]` cleanly (including `[data-testid="tab-file-tree-sidebar"]`, subagent/terminal sidebars, and right-panel `[data-testid="more-actions-overflow"]` menus; compatible with `[data-has-browser-hole]`) and automatically adapts third-party cross-origin Sidecar UI & MCP App OOPIF panels inside the right sidebar |
| **Conversation Window / Selected Row** | Grouped under **Conversation Surfaces** with native layered depth, fill toggle, outer/inner hex colors, opacity, and blur; when synced (default), Selected Sidebar Row collapses into a compact bar with an **Adjust Independently** button, and when unsynced expands with a **Sync to Conversation Window** action | In layered mode, the outer color renders exclusively as a hollow `3–4px` outer ring + `1px` border (`mask-composite: exclude`) without tinting the inner card; tweak independently or keep synced |
| **Overview Panel** | Independent flat card with fill toggle, outer/inner hex colors, opacity, and backdrop blur | Targets all 4 Overview hosts plus the top-left application menu and top-right more-actions menu & Level-2/3+ submenus with instant frame-1 blur (zero transparent pop-in delay), independently from composer/bubble settings |
| **Brand Icons & Icon Library** | Monochrome icon upload, sync, and reset for the top-left app logo and home greeting mark, plus hide, size, watermark opacity, bottom-fade controls, and a persistent `data/icons/` icon library (preserved across updates; supports drop-in images, one-click apply, and delete) | Auto-converts images to transparent monochrome masks; top-left icon uses `48px` full-opacity encoding locked at 100% `var(--foreground)` brightness (non-configurable), while the home mark preserves native watermark fade |
| **Theme, Language & Multi-Window Sync** | Supports Follow App / Dark / Light panel themes and instant Chinese / English switching (both via the top-right `EN`/`中` header button and **Personalize → Panel Appearance**, persisted immediately without committing unsaved wallpaper drafts), multi-window auto-discovery, same-origin `BroadcastChannel` sync across open panels, and external `settings.json` reload | Live adjustments stay in Sidecar memory until **Save** writes atomically to disk; **Discard** reverts unsaved drafts |
| **Fast Cold Start & Low Memory** | Zero-`undici` loopback Keep-Alive `node:http` CDP client, separate wallpaper and icon LRU validation and digest caches, `compactResponse` & 3-media hash omission, lightweight host steady-state lease renewal (`FAST_TOUCH_PREFIX`), skipping redundant plugin OOPIF evals on non-sidebar drags, dirty-checked frontend rendering & async `toBlob` uploads | Strictly plugin-local with zero host intrusion and zero interference with other plugins; hidden `0×0` preloaded panel builds zero sliders and sends zero requests until opened |
| **In-App GitHub Updater** | Header displays current version, GitHub link, and **Check for Updates**; pushes updates strictly by GitHub Release SemVer version (ZIP + SHA-256 preferred, Tag tarball & public Release page fallback on API rate limits—never pushes ordinary `main` branch git commits) | Transactional staging with automatic rollback on failure and one-click hot reload; never initiates network requests passively on panel load |

The updater reclaims stale directory locks left by exited processes. If a legacy lock file persists after all Antigravity processes have exited, remove `.gemini/config/plugins/.antigravity-ui-update.lock` and restart the plugin.

---

## Installation & Entry Points

### Requirements

- **OS**: Windows
- **Runtime**: [Node.js](https://nodejs.org/) **22.2** or later
- **Host**: Antigravity Desktop

### Interactive Install / Uninstall / Status

1. Quit Antigravity completely (ensure the system tray icon is exited).
2. Double-click [`Antigravity-UI.cmd`](Antigravity-UI.cmd) in the repository root and choose:
   - `1`: Install / Update plugin (including dual-layer persistence setup)
   - `2`: Uninstall plugin (cleanly restores `app.asar` and shortcut arguments while preserving saved wallpaper settings and backups)
   - `3`: Check installation and persistence status

For custom Antigravity install directories or CLI automation, run [`manage.cjs`](manage.cjs) directly:

```powershell
# Install or update (optional custom Antigravity directory)
node manage.cjs install
node manage.cjs install "D:\Antigravity"

# Inspect plugin, app.asar boot switch, shortcuts, and active debug port
node manage.cjs status

# Uninstall and restore host files losslessly
node manage.cjs uninstall
```

### Opening in Antigravity

- Installed path: `~/.gemini/config/plugins/antigravity-ui`
- The installer automatically enables `plugins.antigravity-ui` and `sidecars["antigravity-ui/panel"]` in `~/.gemini/config/config.json` while backing up and preserving all other entries.
- After restarting Antigravity:
  - Inspect **Customizations → Installed** to verify **Antigravity Background**.
  - Open the right auxiliary sidebar and select **Extensions → Antigravity Background**.

---

## Cross-Restart Persistence & Self-Repair

Antigravity Desktop writes `DevToolsActivePort` only when launched with a local loopback debugging flag (`--remote-debugging-port=0 --remote-debugging-address=127.0.0.1`). Launches without that flag (bare shortcuts, `antigravity://` protocol links, or self-restarts) clear `DevToolsActivePort` and prevent automatic attachment.

This plugin includes reversible dual-layer persistence ([`plugin/persistence.cjs`](plugin/persistence.cjs)):

1. **Shortcut Argument Management**: Idempotently appends `--remote-debugging-port=0 --remote-debugging-address=127.0.0.1` to Antigravity shortcuts on Desktop, OneDrive Desktop, Start Menu, and Taskbar (including `AntigravityLauncher.exe` shortcuts) and backs up original arguments to `~/.gemini/config/antigravity-ui.shortcuts.bak.json`.
2. **Minimal `app.asar` Boot Switch**: Injects a loopback-only (`127.0.0.1`) `app.commandLine.appendSwitch` bootstrap into `resources/app.asar` (`dist/main.js`) with a `dist/antigravity-ui/persist.json` marker and a SHA-256 verified backup (`app.asar.antigravity-ui.persist.<sha256>.bak`), ensuring persistence even for protocol or bare executable launches. `uninstall` verifies hashes and restores `app.asar` and all shortcuts losslessly.
3. **One-Click Shortcut Repair**: If `MISSING_DEVTOOLS_PORT` is detected (for example after a host update overwrites `app.asar`), the panel footer surfaces a guided prompt and **Repair Shortcuts** button (`POST /api/repair-shortcuts`). Re-running `Antigravity-UI.cmd` option `1` after closing Antigravity restores full `app.asar` persistence.
4. **Legacy Patch Migration**: Automatically detects early-version patches (`dist/antigravity-ui/original.json`), restores original resources safely, and migrates legacy `antigravity-ui-wallpaper.json` settings on first run.

---

## Native UI & Compatibility Fixes

To prevent the full-window wallpaper layer (`z-index: 1000`) and translucent surfaces from interfering with native UI controls, the renderer (`version = 18 / revision = 48`) includes targeted adaptations:

- **Zero-Overlap Left-Sidebar Sticky Header & Bottom-Shelf Scroll Clipping**: Because nested `.bg-sidebar` wrappers stay transparent for uninterrupted wallpaper pass-through, `computeSidebarItemClip` incrementally applies `clip-path` only to items actively crossing beneath sticky section headers (such as `Projects`) or `[data-testid="bottom-sticky-shelves"]` in `[data-testid="conversation-list-sidebar"]` and `.sticky.bg-sidebar` containers—preserving zero Backdrop Root overhead on unclipped rows, smoothly clipping an outgoing sticky header as a higher-`z-index` section header pushes it out, preventing visual and pointer overlap, and restoring cleanly on dispose.

- **Top-Left Application Menu & Top-Right More-Actions Menu (Including Level-2/3+ Submenus) & Instant Frame-1 Overlay Blur**: Automatically tracks Base UI dropdown menus and arbitrarily nested / `aria-labelledby` / `aria-controls`-linked submenus opened from `[data-testid="app-logo-menu-trigger"]` (`File`, `Zoom`, etc.) and `[data-testid="titlebar-more-actions"]` (`Split`, `Copy`, `Fork`, `Plugins`, etc.) via `data-ag-ui-overview-surface="true"`, painting background & backdrop-filter on `::before` so parent menus never establish a CSS Filter Effects L2 Backdrop Root that blocks deeper submenus' blur, and disables `[data-starting-style]` entrance opacity/transform transitions on Overview, menus, and hover popups so backdrop blur renders immediately on frame 1 with zero delay, restoring losslessly on dispose.

- **Zero-Reflow Session Switching & Loading Optimizations**: Removes unbounded `:has()` hover-popup selectors in favor of O(1) attribute tagging (`data-ag-ui-conversation-popup[-host]`) in `syncOverviewMenus` and omits no-op `filter` when `blur === 0 && brightness === 100`; isolates pure floating-scrollbar track mutations in `trackObserver` so scrollbar toggles never re-run menu sync; uses lightweight `FAST_TOUCH_PREFIX` lease renewal, `ResizeObserver`-driven layout tracking, cached shell colors (`3500ms` fallback TTL + instant theme observer), and reflow-free plugin slot signature caching; filters unrelated conversation scroll/transition events in browser-hole mode; and guards cross-origin plugin OOPIF observers against non-theme `html[style]` noise while deferring hidden iframe scans.

- **Browser-Hole Wallpaper Cutout & Shadow DOM Top-Layer Overlay Bridge**: While built-in browser tabs (`[data-browser-hole="true"]`) are active, punches out visible browser holes from `#antigravity-ui-background` via `clip-path: path(evenodd, ...)` so wallpaper never bleeds over web pages when `wcvBrowser` drops to `zOrder = 0`, and mirrors open Top-Layer popovers/dialogs inside open Shadow DOMs (such as Antigrative Dashboard's `#usage-dashboard`, `#plugin-update-dialog`, and `.card`) to inert, click-through Light-DOM proxies so Antigravity demotes the native `WebContentsView` beneath them instead of clipping them.

- **Zero-Overlap Sidebar Conversation Actions**: After making `.agy-row-actions::before` transparent for wallpaper pass-through, hovered, keyboard-focused, or menu-expanded (`aria-expanded="true"`) sidebar rows with non-empty action buttons switch `.agy-row-actions` to in-flow layout and hide `.agy-row-status`, allowing `.truncate` titles to ellipsis cleanly to the left of action buttons with zero overlap and zero row-height shift.
- **Third-Party Right-Sidebar Plugin Panel Adaptation & Event-Driven Instant Attach**: Uses host CDP `Target.setAutoAttach` (multiplexed `flatten: true` sessions without extra WebSocket handshakes), `Runtime.addBinding` slot-visibility signals, and `Page.addScriptToEvaluateOnNewDocument` early transparency guards to adapt right-sidebar cross-origin plugin OOPIFs (`plugin://` Sidecar UI plugins and `mcp-app-frame-slot` MCP App panels, excluding itself, opt-out `data-ag-ui-panel-native="true"` panels, full-page views, and inline conversation iframes) within milliseconds of opening; keeps canvases and sticky headers seamlessly transparent (stripping `100vmax` spread shadows) while clipping scrolled content cleanly along active sticky header/footer edges via `clip-path` (zero text overlap while preserving `position: fixed` overlays), softens neutral cards, aligns cross-origin `color-scheme`, and restores native appearance cleanly when disabled or at `100%` opacity.
- **Hollow Outer Ring & Unified Conversation Window / Selected Row Sync**: Unifies composer (`.surface-composer`), user bubble (`.agy-user-bubble-frame`), conversation navigator preview cards, and sidebar hover cards under **Conversation Window** (`composer*`, retaining backward-compatible `bubble*` fields), with optional `syncDialogSurfaces` sync to the selected sidebar row (`.agy-sidebar-row[data-selected="true"]`, `selectedRow*`). Layered mode paints only the outer `3–4px` ring via `mask-composite: exclude` pseudo-elements so semi-transparent outer colors never bleed behind inner cards.
- **Titlebar Menu, Conversation Header, Right Tab Strip & Home View Elevation**: Elevates titlebar menu items, non-hole main header and right tab strip children, and `.agy-sheet .agy-home` above the wallpaper layer (`z-index: 1001`) while keeping outer wrappers at `z-index: auto` so dropdowns (`z-[8000]`) and top-bar wallpaper remain unobstructed.
- **Interactive Controls & Overlay Stacking**: Restores conversation navigator dots, overlay scrollbars, scroll-to-bottom button, find bar, selection/annotation popovers, terminal resize handle, split sashes (`[data-split-sash]` / `[data-testid="tiling-splitter"]`), and sidebar peek/drawer overlays.
- **Viewport Clipping for Body-Mounted Floating Scrollbars**: Tracks container geometry and ancestor overflow chains for `body > [data-overlay-scrollbar-track]` elements and clips overflow via `clip-path: inset(...)` so nested scrollable status cards never protrude over headers or the composer.
- **Titlebar Overlay & Browser-Hole Isolation**: Protects transparent `titleBarOverlay` across host theme recalculations with theme-signature filtering and `color(srgb ...)` normalization; preserves `[data-browser-hole]` transparency and restores docked left-sidebar `--shell-canvas` backing when native browser tabs are active.
- **Cross-DPI & Fullscreen/Windowed Consistency**: Uses CSS container queries (`container-type: size`, `cqw`/`cqh`) and natural aspect ratio (`--ag-ui-image-aspect`) for all wallpaper layouts and responsive blur scaling without `transform: scale()` distortion.

---

## FAQ

<details>
<summary><b>1. Why does the panel say "Local debugging port not detected" after restarting Antigravity?</b></summary>

1. Click **Repair Shortcuts** in the panel footer, then completely quit Antigravity and relaunch it from your Desktop or Start Menu shortcut.
2. To ensure persistence across all launch methods (including protocol links or bare executables), quit Antigravity and run `Antigravity-UI.cmd` option `1` to re-inject the `app.asar` boot switch (re-run once after an Antigravity client update overwrites `app.asar`).

</details>

<details>
<summary><b>2. Why didn't my adjustments persist after reopening Antigravity?</b></summary>

- Adjusting sliders, toggles, and colors enters **Live Preview** (stored in Sidecar memory; preserved across panel reloads).
- Click **Save** in the bottom-right corner to persist settings to disk; click **Discard** to revert unsaved preview changes.

</details>

<details>
<summary><b>3. Why is the minimum scale locked to 100% outside "Tile" mode?</b></summary>

Non-`tile` modes enforce a `100%` scale floor and clamped panning so shrinking an image never exposes solid host background edges. Switch layout mode to **Tile** (`20%–220%`) to scale below `100%` with automatic edge-color backdrop extension.

</details>

<details>
<summary><b>4. How do I run the built-in regression test suites?</b></summary>

The repository includes end-to-end headless Chrome + isolated Sidecar regression suites covering rendering, drag bounds, multi-window/multi-panel sync, native hit-testing, floating scrollbar clipping, dual persistence, updater archive security/rollback, and doc-to-source sync:

```powershell
node tests/background-rendering.mjs
node tests/updater.mjs
node tests/docs-sync.mjs
```

</details>

---

## Repository Structure

```text
antigravity-UI/
├── Antigravity-UI.cmd              # Windows interactive install / uninstall / status launcher
├── manage.cjs                      # CLI installation manager & legacy patch migration
├── plugin.json                     # Antigravity plugin manifest
├── LICENSE                         # MITNC-1.0 License
├── README.md                       # Chinese documentation (简体中文)
├── README.en.md                    # English documentation
├── AGENTS.md                       # Maintainer & agent routing guide
├── ARCHITECTURE.md                 # Current architecture, state machines & API index
├── GLOSSARY.md                     # Domain terminology
├── assets/
│   └── logo.png                    # Plugin icon
├── plugin/
│   ├── appearance.cjs              # Settings normalization, surface/icon defaults, monochrome mask & wallpaper CSS
│   └── persistence.cjs             # app.asar boot switch & shortcut backup/repair module
├── sidecars/panel/
│   ├── sidecar.json                # Sidecar panel registration manifest
│   ├── main.mjs                    # Sidecar HTTP server & settings/update/repair APIs
│   ├── runtime.mjs                 # CDP window discovery, connection reuse & health tracking
│   ├── renderer.mjs                # Host wallpaper injection, layering & scrollbar clipping
│   ├── store.mjs                   # Atomic persistence & external mtime reload store
│   ├── updater.mjs                 # GitHub Release SemVer updater, SHA-256 & hot reload
│   ├── archive.mjs                 # Safe ZIP / TAR.GZ extraction & runtime manifest check
│   ├── sdk.mjs                     # Sidecar SDK loader
│   ├── index.html                  # Responsive preview and four-category panel, drag preview & update modal markup
│   ├── styles.css                  # Light/dark theme & embedded panel styles
│   └── app.js                      # Live preview, BroadcastChannel sync & UI controllers
├── docs/
│   ├── adr/0001-live-preview.md    # Architecture decision & evolution log (§1 – §30)
│   └── images/                     # README showcase screenshots
└── tests/
    ├── background-rendering.mjs    # Isolated rendering, interaction & persistence E2E suite
    ├── updater.mjs                 # Updater archive security, proxy & E2E suite
    └── docs-sync.mjs               # Bidirectional docs-to-source verification suite
```

---

## Design Docs

- Architecture, state machines & API index (ZH): [ARCHITECTURE.md](ARCHITECTURE.md)
- Maintainer guide & verification loops (ZH): [AGENTS.md](AGENTS.md)
- Architecture decision & evolution log (ZH): [docs/adr/0001-live-preview.md](docs/adr/0001-live-preview.md)
- Glossary (ZH): [GLOSSARY.md](GLOSSARY.md)

---

## License

Released under [MITNC-1.0](LICENSE) (MIT + NO CLAUDE License — MIT-style permissive terms for everyone except Anthropic, PBC).
