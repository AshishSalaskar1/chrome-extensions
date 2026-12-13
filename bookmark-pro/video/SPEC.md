# SPEC.md — Bookmark Pro ("Goodbye, Bookmark Graveyard" · Kinetic-First Edition)

GOAL:    Make every Bookmark Pro capability unmistakable by leading each chapter with bold full-screen kinetic typography + a plain-English explanation, then proving it with a tight spotlight-highlighted UI demo.
OUTPUT:  HyperFrames, 1920 x 1080, 30 fps
TIME:    55.5 s x 30 fps = 1665 frames; 7 modular scenes (`s1` 0–6s, `s2` 6–15s, `s3` 15–23.5s, `s4` 23.5–33.5s, `s5` 33.5–42.5s, `s6` 42.5–51.95s, `s7` 51.5–55.5s). Every feature scene (`s2`–`s6`) splits cleanly into Phase A (3.5–3.6 s full-stage Kinetic Hero Poster) -> Phase B (5.0–6.5 s Spotlight UI Proof).

LOOK:
  - Grounds:
    - Stage light stone: `#EAE7E1` (Hero posters & stage frame)
    - App light canvas: `#F5F4F2`, card `#FFFFFF`, sunken `#ECEBE8`, border `2px solid #E1DFDA`
    - Dark mode world (`s6`): `#141312` canvas, `#1D1C1A` surface, `#272624` sunken, `2px solid #302F2C` border
  - Ink & Accents:
    - Light ink `#1D1C1A`, secondary `#57544E`; Dark ink `#ECEBE7`, secondary `#B2AEA6`
    - Brand indigo `#2B3FB8` (light) / `#9AA8FF` (dark), spotlight halo `rgba(43, 63, 184, 0.16)`
    - Status & spine colors: Inbox `#E8523A`, Amber `#D9930B`, Done `#3F9A14`, To read `#1B84D6`, Teal `#0C857F`, Violet `#7455DC`
  - Typography:
    - Kinetic Hero Headlines: `Outfit` 700, 96–116 px, `-0.035em` tracking, line-height `1.04`, max 6–7 words
    - Hero Plain-English Subline: `DM Sans` 500, 38–40 px, max 8–9 words (strict >= 3.2 s hold)
    - Demo Top Callout Bar + UI Copy: `Outfit` 700 (42–46 px) & `DM Sans` 500–700 (28–34 px; strict 28 px floor everywhere at 1080p)
    - Keycaps, Omnibox & Counts: `JetBrains Mono` 600–700, 28–32 px
  - Spotlight Feature Highlighting:
    - Inactive UI rows/regions dim to `0.40–0.45` opacity so the viewer's eye locks immediately onto the active feature
    - Active feature control receives a `3px solid #2B3FB8` (or semantic green/teal) spotlight frame + high-contrast top step callout pill

MOTION:
  - 5 distinct kinetic title choreographies across `s2`–`s6`:
    1. `s2`: Tactile keycap slam + word-by-word blur-in + indigo highlighter band sweep
    2. `s3`: Emoji slot-machine roll (`📁 -> 🦀 -> 🧠 -> 🚀`) + grey-to-ink word reveal (zero translate)
    3. `s4`: Animated status pipeline (`Inbox -> To read -> Done`) + split-line kinetic reveal
    4. `s5`: Live address-bar keystroke pill (`bk async rust`) + crisp staggered word snap
    5. `s6`: Dark-mode luminous word reveal (`#ECEBE7` + `#9AA8FF`) + local model pill cascade
  - Stage swap (Hero -> Demo): `0.20 s` blur-out (`blur(8px)`, `scale 1.03`, `power3.in`) into `0.24 s` blur-in (`blur(8px) -> 0`, `scale 0.97 -> 1`, `power4.out`). Landed titles stay 100% dead still.

SHOTS:
  1. `s1-graveyard` (0.0–6.0 s):
     - `0.0–3.3 s`: Overflowing Chrome `Read Later (312)` graveyard + giant `"312 saved links / Zero finished"` + `"Browser bookmarks weren't built for reading"`.
     - `3.3–6.0 s`: 4 spine bands wipe across -> real `Bookmark Pro` icon + `"Bookmark Pro"` + `"Turn saved links into finished reading"`.
  2. `s2-save` (6.0–15.0 s):
     - Hero (`6.0–9.6 s`): `Ctrl + Shift + S · Right-Click Menu` -> `"Save & organize from any tab"` + `"Tag links, set status, and pick nested subfolders"`.
     - Demo (`9.6–15.0 s`): Zoomed Save Popup with spotlight on `#rust #async` + `To read`, then spotlight on Google-Drive subfolder drill-down (`‹ Folders / 🦀 Dev / Rust & Systems`) -> `"✓ Saved to Dev / Rust"`.
  3. `s3-folders` (15.0–23.5 s):
     - Hero (`15.0–18.5 s`): Emoji slot-roll (`📁 -> 🚀`) + 8 color spines -> `"Spot any folder at a glance"` + `"Give every folder a color spine and custom emoji"`.
     - Demo (`18.5–23.5 s`): Dimmed background folders, spotlight on `📁 DevOps` + `8 Spine Colors & 300+ Emojis` picker -> updates live to `🚀 DevOps` + `#0C857F` teal card spines.
  4. `s4-views` (23.5–33.5 s):
     - Hero (`23.5–27.0 s`): `Inbox -> To read -> Done` pipeline -> `"A reading workflow, three instant views"` + `"Flip anytime between Grid, Kanban Board, and List"`.
     - Demo (`27.0–33.5 s`): Step callout banner guides through `⊞ Grid` -> `⫿ Board` (live drag `Inbox -> Done` + toast) -> `☰ List` (Gmail-style compact rows).
  5. `s5-reminders` (33.5–42.5 s):
     - Hero (`33.5–37.0 s`): `bk async rust` + `⏰ Reminders` -> `"Find in milliseconds. Resurface on time"` + `"Search from Chrome's address bar and set reminders"`.
     - Demo (`37.0–42.5 s`): Spotlight 1 on `Chrome Omnibox · bk async rust`, then Spotlight 2 on `Overdue Reminder` (`✓ Done` + `200-step Undo`), ending with `☾ Dark` circle iris flood.
  6. `s6-ai` (42.5–51.95 s):
     - Hero (`42.5–46.0 s`): Dark `#141312` stage, `Ollama Local · OpenAI · Azure` -> `"Chat privately with your saved library"` + `"Ask what is pending using local or cloud models"`.
     - Demo (`46.0–51.95 s`): Prompt -> spotlight on read-only local DB tools (`✓ get_overview`, `✓ search_bookmarks`) -> 3 structured pending items.
  7. `s7-end` (51.5–55.5 s):
     - 4 colored spine columns drop over dark canvas -> warm stone end lockup (`Bookmark Pro` + `"Stop hoarding links. Start finishing them"` + 5 feature chips + `Ctrl + Shift + S`).

BANNED:
  - Dumping dense UI on frame 0 without a hero headline & explanation first
  - Equal-weight unhighlighted UI screens where the viewer has to hunt for what changed
  - Raster JPEG screenshots, dark navy `#0c0e1d` radial glows, <28 px text, click rings, creeping scale on landed titles, `01/02/03` all-caps eyebrows

QA:
  - Verify both Hero Poster frame and Spotlight Demo frame for every scene (`s1`–`s7`) via `snapshot --review`, plus `check --json` (`0 errors, 0 warnings`) and `360 px` phone legibility.
