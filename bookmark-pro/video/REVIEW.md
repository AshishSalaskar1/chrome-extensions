# Bookmark Pro — Video Review (`REVIEW.md`, v3 Kinetic-First Edition)

## 1. Creative Calls & Kinetic-First Architecture
- **Built:** Option B — **"Goodbye, Bookmark Graveyard — Kinetic-First Edition"** (`55.5 s`, `1920×1080 @ 30 fps`, 100% vector HTML/SVG + real `DM Sans` variable font + real `icon.png`, zero scaled raster screenshots).
- **Why v3 was restructured:**
  - In v2, each scene dropped full-frame UI immediately at `t = 0` with equal-weight rows, leaving viewers unsure what feature was being shown or where to look.
  - In v3, **kinetic typography is the main act (`Phase A`, ~3.5 s per feature)** and **spotlight UI is the finishing proof (`Phase B`, ~5.0–6.5 s per feature)**:
    1. **Phase A (Hero Poster):** Centered `100–106 px` `Outfit` headline, `40 px` plain-English subline, and a feature-specific animated visual motif (`Ctrl + Shift + S` keycap slam + `#d2dafc` highlighter sweep in `s2`; emoji slot-machine roll + word-by-word ink reveal in `s3`; `Inbox → To read → Done` pipeline in `s4`; live `bk async rust` Omnibox bar in `s5`; dark-mode local model stack pills in `s6`).
    2. **Phase B (Spotlight UI Demo):** Inactive sibling rows/columns dim (`0.38–0.45`), active targets carry a `3 px solid #2B3FB8` spotlight ring + soft indigo halo, and a live top callout pill (`1 · ...` → `2 · ...`) guides the viewer's eye step by step.

## 2. Measured vs. Visually Inspected vs. Unheard
- **Measured (`npx hyperframes check --json`):**
  - `lint`: **0 errors, 0 warnings, 0 infos** across `index.html` + 7 sub-compositions.
  - `runtime`: **0 errors, 0 warnings, 0 infos**.
  - `layout`: **0 errors, 0 warnings, 0 infos** (all text `>= 29 px` vs `28.08 px` 2.6% short-side floor).
  - `contrast`: **0 errors, 0 warnings** (`80/80` checks passed across light `#EAE7E1 / #F5F4F2` and dark `#141312` scenes).
  - `craft`: **0 errors, 0 warnings** across `444` samples (every readable line meets or exceeds its `0.5 s + 0.3 s * words` reading-time floor).
  - `audio`: **0 errors, 0 warnings**.
- **Visually inspected (`npx hyperframes snapshot --review` + targeted `--at` sheets):**
  - Inspected `review-beats-1.jpg`, `review-beats-2.jpg` (`19` beat frames), `review-phone-1.jpg`, `review-phone-2.jpg` (`360 px` phone legibility), `review-seam-01..07.jpg`, `snapshots-v3-demos/contact-sheet-1..2.jpg`, and `snapshots-v3-switch-verify/contact-sheet.jpg`.
  - Caught and fixed a 1-frame empty flash at `28.5 s` (`s4-views` Grid → Board switch) by using timeline-registered `autoAlpha` swaps with `immediateRender: false`.
- **Audio (measured, not heard):**
  - Bundled Foley SFX (`click.mp3`, `pop.mp3`, `whoosh.mp3`, `impact.mp3`) placed on Track 2 synced to Hero keycap/roll moments, Demo transitions, clicks, saves, and brand wipes; verified post-render with `npx hyperframes audio --json`.
  - **Not heard by a human ear**, and delivered without a background music bed because neither HeyGen catalog auth nor local `MusicGen` is configured on this machine (`sound.md` §3).

## 3. Weakest Shot & Next Improvement
- **Weakest shot:** Scene 6 (`s6-ai.html` Phase B, `46.0–51.5 s`) shows the AI tool calls (`get_overview`, `search_bookmarks`) and 3 reading-queue results cleanly, but adding a brief live token-streaming cursor on the lead sentence before the 3 structured cards slide in would make the local-LLM response feel even more alive.

## 4. Intentional Markers Used
- Decorative SVG cursors (`#s1-cursor`..`#s5-cursor`), `#stage-bg`, and `#s2-hl-bar` carry `data-layout-ignore`; `#s1-menu-shell` carries `data-layout-allow-overflow` for the overflowing Chrome `Other Bookmarks` list; `#s4-drag-card` carries `data-layout-allow-overlap` while crossing Column 2 during the Kanban drag from `Inbox` to `Done`.
