IDEA:
- Current bookmarks in chrome are just add and forget, no matter how much you try to organize it always gets messed up
- I want to build a local first bookmark manager extension that helps me make things better organized - it will alos have an AI component to it via connctors - for now azure foundry models



FEATURES I CAN THINK OF
- You can quickly add the current webpage into relevant folder or subfolder. How can you do that
    1. Right click anywhere on page -> click on save bookmark -> small popup shows up with all folders -> they expand as you select and done
    2. You open teh extension -> navigate to the needed folder and then click on "Add current Page"
- Full fledged dashboard when you open the extension, this will have multiple features
    + Basic tree based view showing all the fodlers -> subfolders on left panel
    + When you open a fodler -> right side ( most part of the screen ) shows the pages are cards
    + You have option to tag cars
    + Each page added has a "remind me in" option which is like a reminder to remind the user. There is a remidners tab where you show all the to-remind items descending based on teh appraoching date
- AI components:
    - AI setup in extension otions -> set your provider n needed creds
    - Have a chatbot which allows me ask about general querties in my bookmarks like
        + What are my pending items? how long have they been pending
        + What are the items i have added recently related to AI Interview prep?
        + Etc
    + Main idea is that this AI agent uses the bookmarks as a database to anwer question but uses the tags, titles etc smartly to make better decisions and help the user

---
# BRAINSTORM LOG (updated as we discuss)

## Validation notes
- Core pain ("add and forget", folders decay) is real. Current features help *retrieve* (chat, reminders) but nothing *prevents the mess at save time* -> biggest gap.
- Right-click flow: Chrome context menus are flat; an expanding folder tree needs an injected on-page overlay (doesn't work on chrome:// pages / Web Store).
- Chat "pending items" needs a bookmark **status** (Inbox / To-read / Done); reminders alone can't express "pending".
- Native `chrome.bookmarks` has no tags/notes/status/reminders -> need own store.

## Open decisions (proposed answer in brackets, NOT yet confirmed)
- Q1 Source of truth: own IndexedDB store + import/optional mirror to Chrome bookmarks [yes]
- Q2 AI suggests folder+tags at save; Inbox for unsorted; periodic "tidy" (dupes, dead links, stale) [yes]
- Q3 Status field (Inbox -> To-read -> Done/Archived), reminder is optional extra [yes]
- Q4 Quick-save via keyboard-shortcut command palette overlay (fuzzy folder search, recents, AI suggestion); right-click = "Save to Inbox / last folder" [yes]
- Q5 Send only title/URL/tags/notes to Azure Foundry; page text only on per-bookmark opt-in; key in chrome.storage.local [yes]
- Q6 v1 single-device, local-only; JSON export/import for backup [yes]

## Better ideas (round 2, proposed)
**Prevent the mess at save time**
- AI auto-suggest: folder + tags + 1-line summary on save, one-key accept. Learns from your past choices (few-shot with similar saved items).
- Everything lands in Inbox by default; the save step never blocks you with a folder decision.
- Duplicate detection on save (normalized URL: strip utm/fragments) -> "already saved in X".

**Fight decay**
- Weekly digest / "Tidy" tab: stale Inbox items, dead links (HEAD check), duplicates, folders with >50 items -> AI proposes a split.
- Auto-expiry: Inbox items untouched for N days -> prompt "Keep / Archive / Delete".
- Smart reminders: "remind me" presets (tonight, weekend, 1 week) + snooze; badge count on the icon; chrome.alarms + notifications.

**Retrieval**
- Tags + folders + full-text search over title/URL/notes, instant (local index, e.g. MiniSearch). Works without AI.
- Semantic search via embeddings (Azure Foundry embedding model), stored locally in IndexedDB.
- Chat answers cite bookmarks as clickable cards; chat can *act* (move, tag, set reminder) with confirm.
- Saved views: "Pending > 2 weeks", "AI interview prep", pinned to the dashboard.

**Capture**
- Highlight text -> save snippet with the bookmark (notes).
- Save all open tabs in a window as a session/folder; "close & save".
- Reading status auto-set to Done when you revisit and scroll to end (optional).

**Safety/Local-first**
- Optional Chrome bookmarks two-way sync, JSON/HTML export, optional encrypted backup file.
- AI provider interface (Azure Foundry first, later OpenAI/Ollama local) so connectors are pluggable.

## Suggested MVP order
1. Store + save (popup + shortcut palette) + Inbox + tags + status
2. Dashboard (tree + cards) + search + reminders
3. AI: suggest folder/tags at save -> chat -> tidy/digest

## Decisions so far
- Differentiator: ALL of it (AI save, decay-fighting, chat, reminders). Semantic search (embeddings) IS in v1.
- Q1–Q6: CONFIRMED by user as proposed.

## Next topics to brainstorm
- Tech stack (Manifest V3, React/Vite/TS, IndexedDB via Dexie, MiniSearch, side panel vs. new-tab dashboard)
- Data model (bookmark, folder, tag, status, reminder, embedding) + migration from Chrome bookmarks
- Embedding cost/perf: when to embed, batch size, local vector search approach
- AI chat design: tool-calling over the local DB (search, filter by status/date, act with confirm)
- Name/branding and UX for the save palette

- Risk: scope is large -> keep MVP order; ship save+dashboard first, AI layers after.

## Tech stack (DECIDED, user delegated: "take the best tech decisions")
- Build: WXT (MV3, TypeScript, HMR, auto-manifest) 
- UI: React + Tailwind + shadcn/ui; Zustand for UI state
- Dashboard: full new tab page for v1; side panel (chat + quick browse) added later
- Save palette: content-script overlay in Shadow DOM (keyboard shortcut); toolbar popup is fallback on chrome:// and Web Store pages
- Storage: Dexie (IndexedDB) for bookmarks/folders/tags/embeddings; chrome.storage.local only for settings + API key
- Search: MiniSearch (in-memory index rebuilt from Dexie) + brute-force cosine over Float32Array embeddings (fine to ~10k items)
- Scheduling: chrome.alarms + chrome.notifications + action badge
- AI: plain fetch to Azure Foundry behind a `Provider` interface (chat + embeddings + tool-calling); no heavy SDK
- Tests: Vitest + fake-indexeddb (data layer), Playwright (extension e2e)

## Round 3 ideas (proposed, need your reaction)
**Make saving effortless / smarter**
- Auto-capture on save: title, favicon, OG image/description, canonical URL, reading time -> richer cards, no typing.
- ~~"Why did I save this?" note prompt~~ REJECTED (user hates it; saving must never ask extra questions).
- Intent field instead of just tags: project ("Interview prep Q1"), e.g. link bookmarks to a *Project/Goal* that has a deadline.
- ~~AI bulk import triage~~ REJECTED (user wants full control). Import = plain, as-is copy of Chrome bookmarks/folders; any AI sorting is manual, opt-in, per selection.
- Archive snapshot of the page (text or single-file HTML) locally so dead links never lose the content; also lets chat answer from content.
- Auto-detect saveable sources: YouTube/GitHub/X/Reddit/Arxiv get type-specific metadata (channel, stars, authors).

**Make resurfacing proactive (the real anti-forget)**
- "Resurface" on new tab/dashboard home: 3 items to look at today (spaced-repetition style, based on age, status, reminder).
- Context nudge: when you open a page related to a saved item (similar embedding/same domain), a small "you saved something related" chip.
- Daily/weekly digest notification with 1-click Done/Snooze/Archive per item.
- Reading queue mode: "I have 10 minutes" -> picks items by estimated reading time.
- Streak/inbox-zero stat (light gamification, optional).

**Organization that doesn't rot**
- ~~Optional folders / AI-maintained smart collections~~ REJECTED. Folders stay the user's primary, manually-controlled structure.
- ~~AI folder merge/split auto-proposals~~ REJECTED as automatic behaviour (Tidy tab may still *list* issues; user decides).
- Full undo/history log for every move/tag/delete (safety net that makes AI actions trustworthy).
- Duplicate/near-duplicate clustering (same article on different URLs) via embeddings.

**Chat / AI**
- Natural-language filters that become saved views ("unread AI papers older than 2 weeks").
- Summarize a folder / compare 2-3 bookmarks / "build me a reading plan for X from my saves".
- "Ask about this page" using the opt-in page content.
- Local-only mode toggle (Ollama) to answer the privacy-minded.

**Power-user / quality**
- Keyboard-first dashboard (j/k, e to archive, t to tag, / to search, cmd+K).
- Omnibox keyword (`bk <query>`) to search bookmarks from the address bar - very cheap, very high value.
- Multi-select + bulk actions; drag-drop between folders; list/compact/card view toggle.
- Share/export a folder as Markdown or public link-free HTML page.
- Later: encrypted sync via file/Drive, mobile capture (share-to-inbox), browser-agnostic (Firefox via WXT).

## Round 3 reactions
- 1 Why-did-I-save note: NO. 2 Resurfacing: YES. 3 AI import triage: NO (user control). 4 Optional folders/AI collections: NO.
- 5 Undo log: YES. 6 Omnibox: YES. 7 Smaller ideas (snapshots, context nudge, reading-time mode, Ollama): OK, later.
- Principle: **user stays in control** - AI suggests, never reorganizes on its own; every AI action needs confirm + is undoable. Save flow asks nothing extra.

## Agreed v1 cut
Must: store, save palette (zero-friction), Inbox+status, tags, dashboard, search, reminders, plain Chrome import, omnibox, undo log.
Then AI: save suggestions -> semantic search -> chat -> tidy (report only) + resurfacing (home picks, digest).
Defer: page snapshots, context nudges, site-specific metadata, reading-time mode, Ollama mode, side panel, sync.

## Round 4 (user idea): Kanban board per folder
- Open a folder -> toggle Grid / Board. Columns = tags used in that folder (+ Untagged). Drag a card between columns to re-tag. (IMPLEMENTED, see implementation.md M9)
- Follow-ups to consider: use status (Inbox/To-read/Done) as an alternate column set; persist custom columns + order in the DB/backup; column WIP hints.
