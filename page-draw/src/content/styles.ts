export const STYLES = `
:host { all: initial; }
* { box-sizing: border-box; }
.root { position: absolute; left: 0; top: 0; width: 0; height: 0; font: 13px/1.4 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: #e8eaed; }
svg.scene { position: absolute; left: 0; top: 0; overflow: visible; pointer-events: none; }
.root.draw svg.scene { pointer-events: auto; }
.root.tool-pen svg.scene, .root.tool-highlighter svg.scene, .root.tool-line svg.scene,
.root.tool-arrow svg.scene, .root.tool-rect svg.scene, .root.tool-ellipse svg.scene { cursor: crosshair; }
.root.tool-text svg.scene { cursor: text; }
.root.tool-select svg.scene { cursor: default; }
.root.tool-eraser svg.scene { cursor: cell; }
svg.scene .hit { pointer-events: none; }
.root.draw svg.scene .hit { pointer-events: auto; }
.root:not(.draw) svg.scene, .root:not(.draw) svg.scene * { pointer-events: none !important; }
.erasing { opacity: .3; }
.sel-box { fill: none; stroke: #ff6b57; stroke-width: 1.5; stroke-dasharray: 5 4; vector-effect: non-scaling-stroke; pointer-events: none; }
.sel-obj { fill: none; stroke: rgba(255,107,87,.55); stroke-width: 1; pointer-events: none; }
.marquee { fill: rgba(255,107,87,.1); stroke: #ff6b57; stroke-width: 1; pointer-events: none; }
.handle { fill: #fff; stroke: #ff6b57; stroke-width: 1.5; pointer-events: all; }
.rot { cursor: grab; }
.exporting .chrome { display: none !important; }
textarea.editor { position: absolute; margin: 0; padding: 0; border: 1px dashed #ff6b57; outline: none; background: rgba(255,255,255,.04);
  resize: none; overflow: hidden; white-space: pre; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; min-width: 24px; z-index: 2; }

.dock { position: fixed; display: flex; gap: 8px; pointer-events: none; z-index: 3; align-items: center; }
.dock.pl-right { right: 12px; top: 0; bottom: 0; height: fit-content; margin-block: auto; max-height: calc(100vh - 16px); flex-direction: row-reverse; }
.dock.pl-left { left: 12px; top: 0; bottom: 0; height: fit-content; margin-block: auto; max-height: calc(100vh - 16px); flex-direction: row; }
.dock.pl-top, .dock.pl-bottom { left: 0; right: 0; width: fit-content; margin-inline: auto; max-width: calc(100vw - 16px); }
.dock.pl-top { top: 12px; flex-direction: column; }
.dock.pl-bottom { bottom: 12px; flex-direction: column-reverse; }
.dock.pl-floating { align-items: flex-start; max-height: calc(100vh - 8px); flex-direction: row-reverse; }
.dock.pl-floating.fly-right { flex-direction: row; }
.rail, .flyout { pointer-events: auto; background: #16181d; border: 1px solid rgba(255,255,255,.1); border-radius: 14px;
  box-shadow: 0 8px 28px rgba(0,0,0,.45); }
.rail { display: flex; flex-direction: column; gap: 1px; padding: 5px; max-height: calc(100vh - 16px); overflow-y: auto; scrollbar-width: none; }
.pl-top .rail, .pl-bottom .rail { flex-direction: row; align-items: center; max-width: calc(100vw - 16px); max-height: none; overflow-x: auto; overflow-y: hidden; }
.pl-top .sep, .pl-bottom .sep { width: 1px; height: 24px; margin: 0 4px; }
.flyout { width: 212px; padding: 10px 12px 12px; max-height: calc(100vh - 16px); overflow-y: auto; display: flex; flex-direction: column; gap: 12px; }
.flyout.free { position: fixed; z-index: 5; }
.flyout[hidden] { display: none; }
.fly-head { display: flex; align-items: center; gap: 6px; margin: -2px -4px 0; color: #8d94a0; font-size: 11px; cursor: grab; user-select: none; touch-action: none; }
.fly-head svg { width: 14px; height: 14px; }
.grip { display: none; place-items: center; height: 18px; color: #6f7681; cursor: grab; touch-action: none; flex: none; }
.grip svg { width: 16px; height: 16px; }
.pl-floating .grip { display: grid; }
.dock.collapsed .rail > :not(.keep) { display: none; }
.dock.collapsed .flyout { display: none; }
button.tool { position: relative; }
button.tool svg { transition: transform .15s; }
button.opt.eye { flex: none; width: 24px; height: 24px; }
.swatches button.opt.eye svg { width: 16px; height: 16px; }
.root.tool-laser svg.scene { cursor: crosshair; }
.sep { height: 1px; background: rgba(255,255,255,.1); margin: 4px 4px; flex: none; }
button { all: unset; box-sizing: border-box; cursor: pointer; }
button.tool { width: 30px; height: 30px; border-radius: 8px; display: grid; place-items: center; color: #c5c9d1; flex: none; transition: background .12s, color .12s; }
button.tool:hover:not(:disabled) { background: rgba(255,255,255,.08); color: #fff; }
button.tool[aria-pressed="true"] { background: #ff6b57; color: #1a0b08; }
button.tool:disabled { opacity: .35; cursor: default; }
button:focus-visible { outline: 2px solid #8ab4ff; outline-offset: 1px; }
input:focus-visible { outline: 2px solid #8ab4ff; outline-offset: 1px; }
.cprev { float: right; display: inline-flex; align-items: center; gap: 5px; font-variant-numeric: tabular-nums; }
.cprev .chip { width: 11px; height: 11px; border-radius: 3px; border: 1px solid rgba(255,255,255,.3); display: inline-block; }
.cprev .chip.none { background: repeating-conic-gradient(#555 0 25%, #2a2d34 0 50%) 0 0 / 6px 6px; }
.row-label { font-size: 11px; color: #8d94a0; margin-bottom: 6px; }
.swatches { display: flex; flex-wrap: wrap; gap: 6px; }
button.sw { width: 24px; height: 24px; border-radius: 7px; border: 1px solid rgba(255,255,255,.18); position: relative; }
button.sw[aria-pressed="true"] { outline: 2px solid #fff; outline-offset: 1px; }
button.sw.none { background: repeating-conic-gradient(#555 0 25%, #2a2d34 0 50%) 0 0 / 8px 8px; }
input.custom { width: 24px; height: 24px; padding: 0; border: 1px solid rgba(255,255,255,.18); border-radius: 7px; background: none; cursor: pointer; }
.seg { display: flex; gap: 4px; }
button.opt { flex: 1; height: 30px; border-radius: 8px; background: rgba(255,255,255,.06); color: #c5c9d1; display: grid; place-items: center; }
button.opt:hover { background: rgba(255,255,255,.12); }
button.opt[aria-pressed="true"] { background: rgba(255,107,87,.2); color: #ff9a8b; box-shadow: inset 0 0 0 1px #ff6b57; }
.actions { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; }
.actions button.opt { height: 32px; }
.actions button.opt:disabled { opacity: .35; cursor: default; }
.toast { position: fixed; right: 72px; bottom: 16px; z-index: 4; background: #16181d; border: 1px solid rgba(255,255,255,.12); color: #e8eaed;
  padding: 8px 12px; border-radius: 10px; font-size: 12.5px; max-width: 280px; box-shadow: 0 8px 28px rgba(0,0,0,.45); pointer-events: none; }
.toast.err { border-color: #ff6b57; }
.toast[hidden] { display: none; }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
@media (prefers-reduced-motion: reduce) { * { transition: none !important; animation: none !important; } }
`;
