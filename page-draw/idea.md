# page-draw

## Status

Brainstorming specification confirmed by the user after six decision rounds
and a final shared-understanding review. No implementation has been approved
or started. This document records the agreed scope, decisions, alternatives,
platform constraints, and future verification requirements.

## Product idea

A simple, local Chrome extension that lets the user draw over the current
webpage after clicking the extension, with familiar Excalidraw-like controls,
shapes, and keyboard shortcuts.

## Agreed v1 at a glance

- Click the extension or press Alt+Shift+D to annotate an ordinary webpage.
- Sleek dark right-side dock; properties open toward the left.
- Clean, editable SVG annotations: pen, highlighter, arrow, line, rectangle,
  ellipse, and text; object erasing and selection/transformation tools.
- Multi-select, grouping, stacking, duplicate, internal copy/paste, and
  100-action undo/redo with familiar keyboard shortcuts.
- Draw/Browse modes; native webpage scrolling and zoom, not an infinite canvas.
- Temporary, independent per-tab drawings. Close/reopen preserves the current
  session; navigation/refresh clears it. Only visual preferences persist.
- Explicit visible-area PNG download without editor controls.
- Fully local, unpacked desktop Chrome extension; no accounts, analytics,
  cloud sync, runtime network dependencies, or blanket website access.
- TypeScript/Vite, Manifest V3, custom SVG scene, isolated controls.

## Confirmed decisions

### Round 1: Product boundaries

- **Primary job:** annotate the current webpage for explanation, teaching,
  screenshots, or quick thinking.
- **Editor ambition:** familiar drawing tools, editable shapes, selection, and
  keyboard shortcuts; not a reproduction of the entire Excalidraw app.
- **Local boundary:** drawing and storage operate entirely on the user's
  machine. No account, cloud sync, analytics, or network-dependent extension
  features. The underlying webpage can still use the internet.

### Round 2: Drawing workflow and initial scope

- **Coordinates:** drawings stay at positions on the page and scroll with it.
  They do not automatically follow webpage elements when the layout changes.
- **Interaction:** separate Draw and Browse modes. Browse leaves annotations
  visible while letting the user interact with the underlying webpage.
- **Tools:** selection/move/resize, freehand pen, highlighter, arrow, line,
  rectangle, ellipse, text, and eraser.
- **Editing controls:** color, stroke width, undo/redo, delete, and clear all.
- **Excluded initially:** collaboration, image import, shape libraries, and
  advanced diagram connectors.
- **Lifecycle:** temporary drawings per tab. Closing the editor hides but
  retains them; refreshing or navigating clears them.
- **Export:** visible-area PNG showing the webpage and annotations. Full-page
  capture and editable drawing export are outside v1.
- **Controls direction:** a modern, sleek dock on the right side of the page.
  The user corrected "left" to "right" in Round 3.
  This replaces the proposed movable floating toolbar. Exact width, behavior,
  and whether it overlays or shifts page content were resolved in Round 4.
- **Delivery:** desktop Chrome, installed locally as an unpacked extension.
  Store publication, mobile, and other browsers are outside v1.

### Round 3: Appearance, editing, and boundaries

- **Drawing appearance:** clean strokes, preset and custom colors, three stroke
  widths, shape fill choices, text size, and translucent highlighting.
- **Object editing:** move, resize, rotate, multi-select, duplicate,
  group/ungroup, and text re-editing.
- **Eraser:** removes whole annotations or freehand strokes, not partial pixels.
- **Keyboard behavior:** familiar single-letter tools, standard editing
  shortcuts, bindings shown in tooltips, and no drawing shortcuts while typing
  into webpage fields or annotation text. Configurable open/close shortcut.
- **Movement:** native webpage scrolling and browser zoom; no separate
  infinite-canvas pan/zoom. No automatic tracking of reflowing elements or
  independently scrolling inner containers.
- **Safety:** clear all is undoable. Closing hides rather than clears.
- **Export cleanup:** exclude the dock, selection handles, and editor chrome;
  present operation failures explicitly.
- **Navigation:** path or query changes clear annotations, including
  single-page-app navigation; hash-only changes retain annotations.
- **Dock correction:** right side, not left. Other proposed dock details were
  not explicitly answered in Round 3; confirmed in Round 4.

### Round 4: Dock and detailed controls

- **Dock:** compact right-edge icon rail, vertically centered, overlaying
  rather than resizing the webpage. Properties flyout opens left. Dark
  surface, rounded corners, subtle border/shadow, one accent color.
- **Tool keys:** V/1 select; R/2 rectangle; O/3 ellipse; A/5 arrow; L/6 line;
  P or B/7 pen; T/8 text; E/0 eraser; Shift+H highlighter.
- **Browse toggle:** H enters Browse; H again restores the previous tool.
- **Editing keys:** Ctrl/Cmd+Z undo; Ctrl/Cmd+Shift+Z redo; Ctrl/Cmd+D duplicate;
  Ctrl/Cmd+G group; Ctrl/Cmd+Shift+G ungroup; Delete/Backspace delete.
- **Escape:** successive presses cancel the current operation, clear
  selection, then enter Browse. Shortcuts only apply while open and not typing.
- **Shape constraints:** Shift creates squares/circles and constrains
  lines/arrows to 45-degree increments.
- **Properties:** transparent/solid fills, solid strokes, single-headed arrows,
  plain multiline sans-serif text with three sizes.
- **Excluded text/diagram features:** rich text, shape-bound text, connector
  snapping, and embedded links.
- **Selection:** Shift-click toggles objects; dragging empty space in Select
  creates a selection box.
- **Stacking:** new objects appear above existing objects; provide
  bring-to-front/send-to-back.
- **Copy/paste:** internal annotation clipboard, without system clipboard
  access. Exact copy/paste bindings were resolved in Round 5.

### Round 5: Architecture, permissions, and delivery

- **Implementation:** Manifest V3, TypeScript, Vite, custom SVG annotation
  scene, isolated dock styling, and locally bundled code/assets.
- **Engine trade-off:** prefer a purpose-built editor over embedding the full
  Excalidraw app. This gives a tighter UI/scope fit but makes geometry,
  selection, grouping, and history our implementation/testing responsibility.
- **Activation and permissions:** click/shortcut initiated; activeTab and
  scripting, plus storage for local preferences. No blanket all-sites grant.
- **Supported pages:** ordinary HTTP(S) pages. Browser-internal pages, Chrome
  Web Store, PDF viewers, and file URLs are outside guaranteed v1 support.
  Unsupported pages receive an extension-owned notice.
- **Frames:** no separate injection into embedded frames. Their visible
  content is background to the page-positioned annotation layer.
- **Initial tool:** Pen on fresh activation. Reopening restores the previous
  tool and drawing.
- **Closed state:** hide both annotations and dock; do not clear them.
- **Preferences:** remember colors, stroke widths, text and fill preferences
  locally across sessions. Do not persist drawings or sync preferences.
- **History:** retain undo history for the current page session.
- **Export delivery:** explicit PNG download, no automatic clipboard writes.
  Temporarily hide editor chrome, restore it on success or failure, and abort
  if a tab switch would risk capturing another tab.
- **Toggle shortcut:** suggest Alt+Shift+D; allow user configuration through
  chrome://extensions/shortcuts and explain conflicts/unbound shortcuts.
- **Annotation clipboard keys:** Ctrl/Cmd+C/V only act on annotations in Draw
  mode when applicable. Browse and editable fields retain normal copy/paste.
- **Accessibility:** accessible labels, visible keyboard focus,
  keyboard-operable controls, and reduced-motion support. No essential motion.

### Round 6: Final session and history behavior

- **Full document navigation/refresh:** ends the editor session, including
  history, and requires another extension click/shortcut. No auto-reinjection.
- **Same-document SPA navigation:** a path/query change clears drawing and
  history but keeps an already-open dock open. Hash-only changes retain them.
- **Navigation warnings:** do not block navigation with a warning.
- **Tab independence:** no sharing of drawings/history between tabs.
- **Repeated drawing:** the chosen drawing tool remains active after creating
  an annotation until the user chooses another tool or mode.
- **Undo limit:** retain the latest 100 editing actions per page session. One
  completed gesture or text-edit session is one action; clear-all is included.
  New edits after undo discard the redo branch.

## Design tree

- Product: local webpage annotation.
  - Drawing behavior: page-positioned annotations; Draw/Browse modes.
    - Tool-level behavior and editing details: confirmed above.
    - Native scrolling/zoom, no reflow or inner-scroll tracking: confirmed.
  - Drawing lifecycle: temporary per-tab drawings.
    - Clear on path/query change; retain on hash-only change: confirmed.
    - Opening/closing state and preferences: confirmed.
    - Document-boundary behavior and 100-action undo history: confirmed.
  - Output: visible-area PNG.
    - Exclude editor chrome: confirmed.
    - Explicit PNG download and safe active-tab capture: confirmed.
  - Interaction design: right overlay dock and left-opening properties.
    - Tool/edit shortcuts and typing protection: confirmed.
    - Open/close shortcut, copy/paste, and accessibility: confirmed.
  - Delivery: desktop Chrome, unpacked local installation.
    - TypeScript/Vite, custom SVG, minimal permissions: confirmed.
    - Platform behavior must be validated during implementation.

## Open decisions

No remaining product decisions from the current design tree. The user
confirmed the shared understanding. Implementation behavior still requires
the checks below; documenting a design is not implementation proof.

## Implementation verification checklist

No code exists yet; these checks have not been run.

- Draw, select, transform, group, duplicate, stack, erase, and re-edit text.
  Verify undo/redo across combined operations and clear-all.
- Exercise all keyboard bindings, typed text, contenteditable fields, and
  Browse mode without unintended webpage shortcut interception.
- Verify independent tab sessions, close/reopen, full navigation, SPA
  pushState/replaceState, back/forward, query changes, and hash-only changes.
- Confirm page-coordinate behavior during scrolling and browser zoom, and
  document the accepted reflow/inner-scroller limitations.
- Confirm clean, correctly scaled PNGs without editor chrome, with controls
  restored after failure and no wrong-tab capture.
- Confirm restricted-page feedback, shortcut conflicts, minimal permissions,
  fully bundled assets, and no extension-originated runtime network requests.
- Exercise keyboard focus, accessible labels, reduced motion, dock/flyout
  placement on short viewports, and style isolation from the host page.

## Verified Chrome constraints

These are platform facts, not user decisions or guarantees of implementation.

- activeTab plus scripting allows click/command-initiated injection without
  blanket host access. Access is temporary; permission survival across
  same-origin navigation does not imply drawings should survive navigation.
- captureVisibleTab captures the active tab's visible viewport in a window,
  not any arbitrary background tab or a full scrolling page. activeTab is
  sufficient; the API is limited to two calls per second.
- Injection and screenshot permissions are different: some restricted pages
  can be captured but cannot host the annotation editor. File access requires
  the user's separate file-URL setting.
- Extension command shortcuts require Ctrl or Alt; Ctrl+Alt combinations are
  prohibited. Users can change bindings at chrome://extensions/shortcuts.
  Chrome/OS shortcuts take priority and conflicts can leave bindings unbound.
- Executable code and dependencies must be bundled, not loaded from a CDN.
  Fully local operation is a stricter product choice than this platform rule.
- Navigation API observation inside the content script is a candidate for
  detecting SPA navigation without webNavigation permission. Isolated-world
  behavior and pushState/replaceState/back/forward handling need runtime
  verification; polling alone can miss transient URL changes.

Sources checked during brainstorming:

- https://developer.chrome.com/docs/extensions/develop/concepts/activeTab
- https://developer.chrome.com/docs/extensions/reference/api/scripting
- https://developer.chrome.com/docs/extensions/reference/api/action
- https://developer.chrome.com/docs/extensions/reference/api/tabs#method-captureVisibleTab
- https://developer.chrome.com/docs/extensions/develop/concepts/declare-permissions#allow-access
- https://developer.chrome.com/docs/extensions/reference/api/commands
- https://developer.chrome.com/docs/extensions/develop/migrate/remote-hosted-code
- https://developer.chrome.com/docs/extensions/reference/manifest/content-security-policy
- https://developer.chrome.com/docs/web-platform/navigation-api
- https://developer.chrome.com/docs/extensions/reference/api/webNavigation

## Alternatives not selected

- A separate blank whiteboard as the primary product.
- Full Excalidraw feature parity.
- Cloud accounts, cloud sync, analytics, and network-dependent features.
- A movable floating toolbar as the primary controls; replaced by a left dock.
  The user subsequently corrected the dock's position to the right.
- Persistent restoration after refresh/navigation, full-page capture, and
  editable project export in v1.

## Vocabulary

See [GLOSSARY.md](./GLOSSARY.md) for confirmed domain terms.

## Discussion log

- **Round 1:** user accepted all three recommendations: webpage annotation
  first, familiar controls rather than a full clone, and fully local operation.
- **Round 2:** user accepted scrolling, modes, tools, temporary per-tab
  lifecycle, PNG export, and local desktop Chrome scope. User replaced the
  floating-toolbar recommendation with a modern, sleek left-side dock.
- **Round 3:** user accepted appearance, editing, keyboard philosophy, movement
  limits, safety/export cleanup, and navigation boundaries. Corrected dock
  position to the right; did not explicitly confirm its other layout details.
- **Round 4:** user accepted all four recommendations: right-dock details,
  exact key map, shape/text boundaries, and selection/stacking/internal copy.
- **Round 5:** technical facts checked; recommendations prepared and awaiting
  the user's decisions, then all five recommendations accepted.
- **Round 6:** user accepted explicit session boundaries, repeated drawing
  tools, and a 100-action undo/redo limit.
- **Final review:** user confirmed that the documented v1 matches their intent.
  This confirmation approves the brainstorming specification only, not
  implementation.
