# Implementation Ledger

Source of truth for build progress. Update after every milestone. Ideas live in `idea.md`.

Status: `[ ]` todo · `[~]` in progress · `[x]` done (verified) · `[-]` deferred

## Scope: v1 (NO AI)
Principles: local-first, user in control, saving asks nothing extra, every mutation undoable.

## Stack
WXT (MV3) + TypeScript + React + Tailwind v4 + Zustand · Dexie (IndexedDB) · MiniSearch · Vitest + fake-indexeddb · Playwright (e2e smoke)

## Commands
- `npm run dev` – dev mode with HMR
- `npm run build` → chrome://extensions → Developer mode → Load unpacked → `dist/chrome-mv3`
- `npm test` (unit) · `npm run compile` (tsc) · `npm run build && npm run e2e` (Chromium smoke test)

## Milestones
| # | Milestone | Status | Evidence / notes |
|---|-----------|--------|------------------|
| M0 | Scaffold (WXT, TS, Tailwind, Vitest) | [x] | `wxt build` clean, tsc clean |
| M1 | Data layer: Dexie, repo, URL normalizer, dedupe, undo log | [x] | `tests/repo.test.ts` (11 passing) |
| M2 | Background: context menu (Inbox / last folder), shortcut `Ctrl+Shift+S`, omnibox `bk`, alarms + badge + notifications (snooze/done buttons) | [x] code · [ ] manual QA | omnibox / notifications / context menu not covered by e2e |
| M3 | Save palette: Shadow DOM overlay + popup fallback; fuzzy folder search, recents, `#tags`, `A/B` creates path, undo | [x] | e2e: palette save on a real page passes |
| M4 | Dashboard: folder tree (drag-drop, add/rename/delete), card grid, tags, status, search, multi-select bulk actions, edit dialog | [x] | e2e: render + search |
| M5 | Reminders view + presets + snooze + custom time | [x] | unit: ordering / due count |
| M6 | Chrome bookmarks import (plain copy) + JSON export/import | [x] code · [ ] manual QA of Chrome import button | unit: import tree, backup round-trip |
| M7 | History/Undo view, Today (resurface) | [x] | unit: resurface; e2e: history |
| M8 | Polish + QA | [~] | see Open items |
| M9 | Folder Kanban board: columns = tags (Untagged first), drag card between columns re-tags (Alt = copy), "+ Add column", Grid/Board toggle per folder | [x] | unit: `buildColumns`, `tagsAfterDrop`; build + e2e still pass; drag UI needs manual QA |
| M10 | UI redesign: System/Light/Dark theme (synced via chrome.storage), 8-hue palette, folder colors (`Folder.color`, undoable), lucide icons in 36–40px targets, labelled "New folder" + always-visible subfolder `+`/`⋯` menu with inline inputs (no `prompt()`), Bricolage Grotesque + DM Sans, motion with reduced-motion fallback, responsive off-canvas sidebar, themed palette/popup | [x] | tsc, 16 unit tests, build, e2e pass; screenshot-checked light + dark |
| M11 | Unslop pass: warm graphite neutrals, ink-blue accent (replaces teal), monochrome nav, folder colour as a 4px "spine" strip (folder rows, cards, board headers, page title), neutral surfaces, quiet status dots, weights 400-600 (Bricolage dropped, DM Sans only), 8–12px radii on a 4px grid, no hover lift/blur, single page entrance, keycaps in empty state | [x] | tsc, 16 unit tests, build, e2e pass; screenshot-checked |
| M12 | Board columns are now always the four statuses (Inbox / To read / Done / Archived), drag = change status; board toggle on Today, Inbox, All, folders and tag pages (Inbox board = all unfiled items); folder tree redesigned (tinted folder icons, indent guides, brand-soft active row, quiet "+ New") | [x] | tsc, 15 unit tests, build, e2e, screenshot-checked |
| M13 | List view (compact Gmail-style rows) + Grid/Board/List switch on every listing page; sidebar "Default view" setting, per-page overrides remembered (`default-view`, `page-views` in localStorage) | [x] | tsc, 15 unit tests, build, e2e, screenshot-checked |
| M14 | UI refinement pass: native `<select>`s replaced by a styled `Select` (status chip, folder/status in edit dialog, bulk Move/Set status); popovers now fixed-positioned (never clipped by scroll containers); custom checkboxes; bulk "Add tag" and folder delete use in-UI inputs/confirm (no more `prompt()`/`confirm()` there); animation fill-mode fixed so transforms don't linger | [x] | tsc, 15 unit tests, build, e2e, screenshot-checked |
| M15 | Density pass: tighter cards (no empty footer/spacer, notes clamped to 2 lines, hover actions overlay), board columns, page/header/sidebar padding; custom emoji folder icons (`Folder.emoji`, categorised emoji picker (8 tabs, ~300 emoji) + paste-any-emoji input in folder menu, reset to coloured folder icon) | [x] | tsc, 15 unit tests, build, e2e |
| M16 | Right-click "Save to folder…" opens the centred save popup (folder, #tags, status chips; default To read) for the page or the right-clicked link; palette/popup now share the status picker; folder list is a Drive-style browser (chevron opens subfolders, breadcrumb + "Save in this folder", ←/→ keys), list scrolls in short windows | [x] | tsc, unit tests, build, e2e (asserts status applied) |
| M17 | AI chat (`#/chat`, sidebar "Ask"): bring-your-own model (Azure AI Foundry or OpenAI-compatible incl. Ollama), streamed answers, read-only tool calls (`get_overview`, `search_bookmarks`) over the local DB, tool chips, suggestions, history in localStorage, settings with connection test | [x] | tsc, unit tests (tools, SSE), build, e2e against a mock SSE server (not a real provider) |

## Open items / known gaps
- [ ] Manual QA in real Chrome: right-click save, omnibox, notifications, shortcut (may conflict; rebind at chrome://extensions/shortcuts)
- [ ] Folder create/rename/delete use `prompt()`/`confirm()` – replace with inline UI
- [ ] Save all tabs in window as a folder – not built
- [ ] Highlight text → note capture – not built
- [ ] Non-AI "Tidy" report (dead links, duplicates, stale inbox) – not built
- [ ] Reorder folders (order field exists, no UI)
- [ ] Favicons rely on the tab's favIconUrl; no local cache
- [ ] README / LICENSE / store assets before publishing

## Deferred (post-v1)
- [-] More AI: save suggestions, embeddings / semantic search, chat actions (mark done, tag, move with confirmation)
- [-] Page snapshots, context nudges, site-specific metadata, reading-time mode, side panel, sync

## Decisions log
- Own IndexedDB store is source of truth; Chrome import is a one-time plain copy (status `done`, URL duplicates skipped).
- Status model: inbox | to-read | done | archived. Saving without a folder → Inbox; into a folder → to-read.
- Dashboard is a full extension tab page (`dashboard.html`), opened from the popup / omnibox.
- Duplicate detection via normalized URL (strip utm/fbclid/fragment/www/trailing slash). Re-saving an existing page from the palette *moves* it; right-click save never moves it.
- Deleting a folder never deletes content: children move up a level.
- Undo log stores before/after snapshots per mutation (cap 200). A palette save that creates folders = several entries (`undoSteps`).
- Content script can't touch the extension's IndexedDB → palette operations go through background messages (`lib/messages.ts`).
- Palette uses hand-written CSS (not Tailwind): Tailwind v4 `@property` is unreliable inside Shadow DOM.
- null isn't an IndexedDB key → folderId/parentId null filtering is done in memory.
- Board: a bookmark with several tags shows in each tag column; dragging removes the source-column tag and adds the target tag. Extra empty columns are stored per folder in localStorage (not synced / not in backups yet).
- Environment note: npm blocks esbuild's postinstall script; builds still work.

## Change log
- Ledger created; M0–M7 built in one pass. 14 unit tests + Chromium e2e smoke pass; `wxt build` ≈ 760 kB.
- M9 Kanban board added (16 unit tests pass).
- M10 UI redesign shipped (theme switcher, colors, bigger icons, animations). Remaining `prompt()`: bulk "Add tag" and board "Add column".
- M11 unslop pass applied. Tags keep their hashed colours by user choice; nav is monochrome.
- M12 board switched from tag columns to status columns (tag-column code and `board-columns:*` storage removed); folder tree redesigned.
- M13 list view and default-view setting added.
- M14 refinement pass; remaining `prompt()` calls removed (board columns no longer exist).
- M15 density pass and emoji folder icons.
- M16 context-menu save popup with status chips.
- M17 AI chat. Decisions: opt-in; key stored only in chrome.storage.local; LLM called from the dashboard page (no MV3 worker timeout); read-only; tool calling instead of sending the whole library; endpoint host access requested at save time (localhost is static).
