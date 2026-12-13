# page-draw

Local Chrome (MV3) extension for annotating the current webpage. See [idea.md](./idea.md) for the spec.

## Build & install

```
npm install
npm run build          # outputs dist/
npm run local-install  # build + copy to local-install/
npm test
```

Open `chrome://extensions`, enable Developer mode, **Load unpacked**, pick `local-install/`.
Click the toolbar icon or press **Alt+Shift+D** (rebind at `chrome://extensions/shortcuts`).

## Keys

V/1 select · R/2 rectangle · O/3 ellipse · A/5 arrow · L/6 line · P/B/7 pen · Shift+H highlighter ·
T/8 text · E/0 eraser · H browse toggle · Esc cancel → deselect → browse ·
Ctrl/Cmd+Z/Shift+Z undo/redo · +D duplicate · +G/Shift+G group/ungroup · +C/V copy/paste ·
+Shift+]/[ bring to front/send to back · Shift constrains shapes and lines.

Icons are generated with `npm run icons` (needs Python + Pillow); generated PNGs live in `public/icons`.
