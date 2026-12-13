import {
  FONT_SIZES, HANDLES, History, HandleId, LINE_HEIGHT, Obj, Pt, STROKE_WIDTHS, ShapeType, ToolId,
  center, clone, handleUnit, intersectsRect, moveObj, newId, ptsBounds, resizeBox,
  rotatePoint, setBox, snap45, squarePoint, unionBounds,
} from './model';
import { measureText, renderObj, renderScene, FONT_FAMILY } from './render';
import { ICONS } from './icons';
import { STYLES } from './styles';

export interface ToolPrefs {
  stroke: string;
  fill: string;
  widthIdx: number;
  sizeIdx: number;
}
export type Placement = 'right' | 'left' | 'top' | 'bottom' | 'floating';
export interface DockPrefs {
  collapsed: boolean;
  pos: { x: number; y: number } | null;
  flyout: { x: number; y: number } | null;
}
export interface Prefs {
  tools: Record<string, ToolPrefs>;
  dock: DockPrefs;
}

const base = (stroke: string, over: Partial<ToolPrefs> = {}): ToolPrefs => ({ stroke, fill: 'none', widthIdx: 1, sizeIdx: 1, ...over });
const defaultPrefs = (): Prefs => ({
  tools: {
    pen: base('#e03131'),
    highlighter: base('#fcc419'),
    line: base('#1971c2'),
    arrow: base('#e03131'),
    rect: base('#1971c2'),
    ellipse: base('#2f9e44'),
    text: base('#1e1e1e'),
    laser: base('#e03131'),
  },
  dock: { collapsed: false, pos: null, flyout: null },
});
const DEFAULT_PLACEMENT: Placement = 'right';
const PALETTE = ['#e03131', '#f08c00', '#fcc419', '#2f9e44', '#1971c2', '#9c36b5', '#1e1e1e', '#ffffff'];
const SVG_NS = 'http://www.w3.org/2000/svg';
const MIN_DRAG = 3;

interface ToolDef { id: ToolId; label: string; keys: string; icon: string }
const TOOLS: ToolDef[] = [
  { id: 'select', label: 'Select', keys: 'V / 1 / Space', icon: 'select' },
  { id: 'rect', label: 'Rectangle', keys: 'R / 2', icon: 'rect' },
  { id: 'ellipse', label: 'Ellipse', keys: 'O / 3', icon: 'ellipse' },
  { id: 'arrow', label: 'Arrow', keys: 'A / 5', icon: 'arrow' },
  { id: 'line', label: 'Line', keys: 'L / 6', icon: 'line' },
  { id: 'pen', label: 'Pen', keys: 'P / B / 7', icon: 'pen' },
  { id: 'highlighter', label: 'Highlighter', keys: 'Shift+H', icon: 'highlighter' },
  { id: 'text', label: 'Text', keys: 'T / 8', icon: 'text' },
  { id: 'eraser', label: 'Eraser', keys: 'E / 0', icon: 'eraser' },
  { id: 'laser', label: 'Laser pointer (not saved)', keys: 'K', icon: 'laser' },
];
const KEY_TO_TOOL: Record<string, ToolId> = {
  v: 'select', '1': 'select', r: 'rect', '2': 'rect', o: 'ellipse', '3': 'ellipse', a: 'arrow', '5': 'arrow',
  l: 'line', '6': 'line', p: 'pen', b: 'pen', '7': 'pen', t: 'text', '8': 'text', e: 'eraser', '0': 'eraser', k: 'laser',
};
const HANDLE_CURSOR: Record<HandleId, string> = {
  nw: 'nwse-resize', se: 'nwse-resize', ne: 'nesw-resize', sw: 'nesw-resize', n: 'ns-resize', s: 'ns-resize',
  e: 'ew-resize', w: 'ew-resize',
};

type Interaction =
  | { k: 'draw'; start: Pt; draft: Obj | null; before: Obj[] }
  | { k: 'move'; start: Pt; origs: Map<string, Obj>; before: Obj[]; moved: boolean }
  | { k: 'resize'; handle: HandleId; origs: Obj[]; box: { x: number; y: number; w: number; h: number }; angle: number; before: Obj[] }
  | { k: 'rotate'; origs: Obj[]; c: Pt; a0: number; before: Obj[] }
  | { k: 'marquee'; start: Pt; cur: Pt; base: Set<string> }
  | { k: 'erase'; hits: Set<string>; before: Obj[] };

interface TextSession { obj: Obj | null; at: Pt; ta: HTMLTextAreaElement; before: Obj[] }

export class Editor {
  private objs: Obj[] = [];
  private selection = new Set<string>();
  private history = new History();
  private clipboard: Obj[] = [];
  private pasteCount = 0;
  private tool: ToolId = 'pen';
  private prevTool: ToolId = 'pen';
  private mode: 'draw' | 'browse' = 'draw';
  private open = false;
  private ix: Interaction | null = null;
  private text: TextSession | null = null;

  private host = document.createElement('div');
  private shadow = this.host.attachShadow({ mode: 'open' });
  private root = document.createElement('div');
  private svg = document.createElementNS(SVG_NS, 'svg') as SVGSVGElement;
  private sceneG = document.createElementNS(SVG_NS, 'g');
  private draftG = document.createElementNS(SVG_NS, 'g');
  private overlayG = document.createElementNS(SVG_NS, 'g');
  private toast = document.createElement('div');
  private live = document.createElement('div');
  private flyout = document.createElement('div');
  private toolBtns = new Map<string, HTMLButtonElement>();
  private actionBtns = new Map<string, HTMLButtonElement>();
  private sections = new Map<string, HTMLElement>();
  private fitQueued = false;
  private toastTimer = 0;
  private ro: ResizeObserver;
  private placement: Placement = DEFAULT_PLACEMENT;
  private dock = document.createElement('div');
  private rail = document.createElement('div');
  private collapseBtn!: HTMLButtonElement;
  private customInputs = new Map<string, HTMLInputElement>();
  private laserG = document.createElementNS(SVG_NS, 'g');
  private laserPts: { x: number; y: number; t: number; s?: boolean }[] = [];
  private laserRaf = 0;
  private laserDown = false;
  private previews = new Map<string, { cur: string; show(c: string | null): void }>();

  constructor(private prefs: Prefs, placement: Placement = DEFAULT_PLACEMENT) {
    this.placement = placement;
    this.host.setAttribute('data-page-draw', '');
    this.host.style.cssText =
      'all:initial;position:absolute;left:0;top:0;width:0;height:0;z-index:2147483647;pointer-events:none;display:none;';
    this.root.className = 'root';
    const style = document.createElement('style');
    style.textContent = STYLES;
    this.svg.setAttribute('class', 'scene');
    this.svg.append(this.sceneG, this.draftG, this.laserG, this.overlayG);
    this.laserG.setAttribute('class', 'chrome');
    this.laserG.setAttribute('pointer-events', 'none');
    this.draftG.setAttribute('pointer-events', 'none');
    this.overlayG.setAttribute('class', 'chrome');
    this.toast.className = 'toast chrome';
    this.toast.hidden = true;
    this.live.className = 'sr';
    this.live.setAttribute('role', 'status');
    this.live.setAttribute('aria-live', 'polite');
    this.root.append(this.svg, this.buildDock(), this.toast, this.live);
    this.shadow.append(style, this.root);

    this.svg.addEventListener('pointerdown', (e) => this.onPointerDown(e));
    this.svg.addEventListener('pointermove', (e) => this.onPointerMove(e));
    this.svg.addEventListener('pointerup', (e) => this.onPointerUp(e));
    this.svg.addEventListener('pointercancel', () => {
      this.laserDown = false;
      this.cancelInteraction();
    });
    this.svg.addEventListener('dblclick', (e) => this.onDoubleClick(e));
    window.addEventListener('keydown', (e) => this.onKeyDown(e), true);
    window.addEventListener('resize', () => this.queueFit());
    this.ro = new ResizeObserver(() => this.queueFit());
    this.ro.observe(document.documentElement);
    if (document.body) this.ro.observe(document.body);
  }

  // ---------- lifecycle ----------

  get isOpen(): boolean {
    return this.open;
  }

  show(): void {
    if (!this.host.isConnected) document.documentElement.appendChild(this.host);
    this.host.style.display = '';
    this.open = true;
    this.fit();
    this.render();
    this.syncUI();
    this.announce('Annotation editor opened');
  }

  hide(): void {
    this.commitText();
    this.cancelInteraction();
    this.host.style.display = 'none';
    this.open = false;
  }

  /** Clear drawing and history (same-document path/query navigation). */
  resetSession(): void {
    this.commitText();
    this.cancelInteraction();
    this.objs = [];
    this.selection.clear();
    this.history.clear();
    this.clipboard = [];
    this.render();
    this.syncUI();
  }

  // ---------- geometry/surface ----------

  private queueFit(): void {
    if (this.fitQueued) return;
    this.fitQueued = true;
    requestAnimationFrame(() => {
      this.fitQueued = false;
      if (this.open) this.fit();
      this.applyLayout();
    });
  }

  private fit(): void {
    this.svg.setAttribute('width', '0');
    this.svg.setAttribute('height', '0');
    const de = document.documentElement;
    const w = Math.max(de.scrollWidth, de.clientWidth, document.body?.scrollWidth ?? 0);
    const h = Math.max(de.scrollHeight, de.clientHeight, document.body?.scrollHeight ?? 0);
    this.svg.setAttribute('width', String(w));
    this.svg.setAttribute('height', String(h));
  }

  private pagePoint(e: PointerEvent | MouseEvent): Pt {
    return [e.pageX, e.pageY];
  }

  // ---------- state helpers ----------

  private selected(): Obj[] {
    return this.objs.filter((o) => this.selection.has(o.id));
  }

  private mutate(fn: () => void): void {
    const before = clone(this.objs);
    fn();
    this.history.push(before);
    this.render();
    this.syncUI();
  }

  private expandGroups(ids: Set<string>): Set<string> {
    const groups = new Set(this.objs.filter((o) => ids.has(o.id) && o.group).map((o) => o.group));
    if (!groups.size) return ids;
    const out = new Set(ids);
    for (const o of this.objs) if (o.group && groups.has(o.group)) out.add(o.id);
    return out;
  }

  private setSelection(ids: Iterable<string>): void {
    this.selection = this.expandGroups(new Set(ids));
    this.renderOverlay();
    this.syncUI();
  }

  setTool(t: ToolId): void {
    this.laserPts = [];
    this.laserDown = false;
    this.laserG.innerHTML = '';
    this.commitText();
    this.cancelInteraction();
    if (this.mode === 'browse') this.mode = 'draw';
    this.tool = t;
    if (t !== 'select') this.selection.clear();
    this.render();
    this.syncUI();
    this.announce(`${TOOLS.find((x) => x.id === t)?.label} tool`);
  }

  private toggleBrowse(): void {
    this.commitText();
    this.cancelInteraction();
    if (this.mode === 'browse') {
      this.mode = 'draw';
      this.tool = this.prevTool;
    } else {
      this.prevTool = this.tool;
      this.mode = 'browse';
      this.selection.clear();
    }
    this.render();
    this.syncUI();
    this.announce(this.mode === 'browse' ? 'Browse mode' : `Draw mode, ${this.tool} tool`);
  }

  // ---------- rendering ----------

  private render(): void {
    const hidden = this.text?.obj?.id;
    this.sceneG.innerHTML = renderScene(hidden ? this.objs.filter((o) => o.id !== hidden) : this.objs);
    this.renderOverlay();
  }

  private selectionFrame(): { box: { x: number; y: number; w: number; h: number }; angle: number } | null {
    const sel = this.selected();
    if (!sel.length) return null;
    if (sel.length === 1) return { box: { x: sel[0].x, y: sel[0].y, w: sel[0].w, h: sel[0].h }, angle: sel[0].angle };
    return { box: unionBounds(sel)!, angle: 0 };
  }

  private renderOverlay(): void {
    let html = '';
    const frame = this.mode === 'draw' && this.tool === 'select' ? this.selectionFrame() : null;
    if (this.ix?.k === 'marquee') {
      const r = this.marqueeRect(this.ix);
      html += `<rect class="marquee" x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}"/>`;
    }
    if (frame) {
      const sel = this.selected();
      if (sel.length > 1) {
        for (const o of sel) {
          const c = center(o);
          html += `<rect class="sel-obj" x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}" transform="rotate(${(o.angle * 180) / Math.PI} ${c[0]} ${c[1]})"/>`;
        }
      }
      const { box, angle } = frame;
      const c = center(box);
      const rp = (p: Pt) => rotatePoint(p, c, angle);
      const corners = [rp([box.x, box.y]), rp([box.x + box.w, box.y]), rp([box.x + box.w, box.y + box.h]), rp([box.x, box.y + box.h])];
      html += `<polygon class="sel-box" points="${corners.map((p) => p.join(',')).join(' ')}"/>`;
      const textOnly = sel.length === 1 && sel[0].type === 'text';
      const small = Math.min(box.w, box.h) < 24;
      for (const h of this.handlesFor(textOnly, small)) {
        const [ux, uy] = handleUnit(h);
        const p = rp([box.x + ux * box.w, box.y + uy * box.h]);
        html += `<rect class="handle" data-handle="${h}" x="${p[0] - 5}" y="${p[1] - 5}" width="10" height="10" rx="2" style="cursor:${HANDLE_CURSOR[h]}"/>`;
      }
      const top = rp([box.x + box.w / 2, box.y - 26]);
      const topEdge = rp([box.x + box.w / 2, box.y]);
      html += `<line class="sel-obj" x1="${topEdge[0]}" y1="${topEdge[1]}" x2="${top[0]}" y2="${top[1]}"/>`;
      html += `<circle class="handle rot" data-handle="rotate" cx="${top[0]}" cy="${top[1]}" r="6"/>`;
    }
    this.overlayG.innerHTML = html;
  }

  private handlesFor(cornersOnly: boolean, small: boolean): HandleId[] {
    const corners: HandleId[] = ['nw', 'ne', 'se', 'sw'];
    return cornersOnly || small ? corners : HANDLES;
  }

  private marqueeRect(m: { start: Pt; cur: Pt }) {
    return {
      x: Math.min(m.start[0], m.cur[0]),
      y: Math.min(m.start[1], m.cur[1]),
      w: Math.abs(m.cur[0] - m.start[0]),
      h: Math.abs(m.cur[1] - m.start[1]),
    };
  }

  private renderDraft(o: Obj | null): void {
    this.draftG.innerHTML = o ? renderObj(o) : '';
  }

  // ---------- hit testing ----------

  private hitId(e: PointerEvent | MouseEvent): string | null {
    for (const el of this.shadow.elementsFromPoint(e.clientX, e.clientY)) {
      if (!this.sceneG.contains(el)) continue;
      const g = (el as Element).closest('g[data-id]') as SVGGElement | null;
      if (g) return g.getAttribute('data-id');
    }
    return null;
  }

  // ---------- pointer handling ----------

  private onPointerDown(e: PointerEvent): void {
    if (this.mode !== 'draw' || e.button !== 0) return;
    e.preventDefault();
    this.commitText();
    this.fit();
    this.svg.setPointerCapture(e.pointerId);
    const p = this.pagePoint(e);
    const target = e.target as Element;

    switch (this.tool) {
      case 'laser':
        this.laserDown = true;
        this.laserAdd(e, true);
        return;
      case 'select': return this.selectDown(e, p, target);
      case 'eraser': {
        this.ix = { k: 'erase', hits: new Set(), before: clone(this.objs) };
        return this.eraseAt(e);
      }
      case 'text': {
        const id = this.hitId(e);
        const existing = id ? this.objs.find((o) => o.id === id && o.type === 'text') : undefined;
        this.startText(existing ?? null, p);
        return;
      }
      default:
        this.ix = { k: 'draw', start: p, draft: null, before: clone(this.objs) };
    }
  }

  private selectDown(e: PointerEvent, p: Pt, target: Element): void {
    const handle = target.getAttribute?.('data-handle');
    const frame = this.selectionFrame();
    if (handle && frame) {
      const origs = clone(this.selected());
      if (handle === 'rotate') {
        const c = center(frame.box);
        this.ix = { k: 'rotate', origs, c, a0: Math.atan2(p[1] - c[1], p[0] - c[0]), before: clone(this.objs) };
      } else {
        this.ix = { k: 'resize', handle: handle as HandleId, origs, box: frame.box, angle: frame.angle, before: clone(this.objs) };
      }
      return;
    }
    const id = this.hitId(e);
    if (!id) {
      const base = e.shiftKey ? new Set(this.selection) : new Set<string>();
      if (!e.shiftKey) this.setSelection([]);
      this.ix = { k: 'marquee', start: p, cur: p, base };
      return;
    }
    const group = this.expandGroups(new Set([id]));
    if (e.shiftKey) {
      const next = new Set(this.selection);
      const allIn = [...group].every((g) => next.has(g));
      for (const g of group) allIn ? next.delete(g) : next.add(g);
      this.setSelection(next);
      if (allIn) return;
    } else if (!this.selection.has(id)) {
      this.setSelection(group);
    }
    this.ix = {
      k: 'move', start: p, before: clone(this.objs), moved: false,
      origs: new Map(clone(this.selected()).map((o) => [o.id, o])),
    };
  }

  private onPointerMove(e: PointerEvent): void {
    if (this.mode === 'draw' && this.tool === 'laser' && this.laserDown) this.laserAdd(e);
    const ix = this.ix;
    if (!ix) return;
    const p = this.pagePoint(e);
    switch (ix.k) {
      case 'draw': return this.drawMove(ix, p, e.shiftKey);
      case 'erase': return this.eraseAt(e);
      case 'marquee': {
        ix.cur = p;
        const r = this.marqueeRect(ix);
        const hit = this.objs.filter((o) => intersectsRect(o, r)).map((o) => o.id);
        this.selection = this.expandGroups(new Set([...ix.base, ...hit]));
        this.renderOverlay();
        return;
      }
      case 'move': {
        const dx = p[0] - ix.start[0], dy = p[1] - ix.start[1];
        if (!ix.moved && Math.hypot(dx, dy) < MIN_DRAG) return;
        ix.moved = true;
        this.objs = this.objs.map((o) => {
          const orig = ix.origs.get(o.id);
          if (!orig) return o;
          const n = clone(orig);
          moveObj(n, dx, dy);
          return n;
        });
        this.render();
        return;
      }
      case 'resize': return this.resizeMove(ix, p, e.shiftKey);
      case 'rotate': return this.rotateMove(ix, p, e.shiftKey);
    }
  }

  private onPointerUp(e: PointerEvent): void {
    if (this.laserDown) {
      this.laserDown = false;
      if (this.svg.hasPointerCapture(e.pointerId)) this.svg.releasePointerCapture(e.pointerId);
    }
    const ix = this.ix;
    if (!ix) return;
    this.ix = null;
    if (this.svg.hasPointerCapture(e.pointerId)) this.svg.releasePointerCapture(e.pointerId);
    switch (ix.k) {
      case 'draw': {
        this.renderDraft(null);
        const d = ix.draft;
        if (d && this.isMeaningful(d)) {
          this.finalizeBox(d);
          this.history.push(ix.before);
          this.objs.push(d);
          this.render();
          this.syncUI();
        }
        return;
      }
      case 'erase': {
        if (ix.hits.size) {
          this.history.push(ix.before);
          this.objs = this.objs.filter((o) => !ix.hits.has(o.id));
          for (const id of ix.hits) this.selection.delete(id);
        }
        this.render();
        this.syncUI();
        return;
      }
      case 'marquee':
        this.renderOverlay();
        this.syncUI();
        return;
      case 'move':
        if (ix.moved) this.history.push(ix.before);
        break;
      default:
        this.history.push(ix.before);
    }
    this.render();
    this.syncUI();
  }

  private cancelInteraction(): void {
    const ix = this.ix;
    this.ix = null;
    this.renderDraft(null);
    if (!ix) return;
    if ('before' in ix && ix.k !== 'draw' && ix.k !== 'erase') this.objs = ix.before;
    this.render();
    this.syncUI();
  }

  private onDoubleClick(e: MouseEvent): void {
    if (this.mode !== 'draw' || this.tool !== 'select') return;
    const id = this.hitId(e);
    const o = id ? this.objs.find((x) => x.id === id && x.type === 'text') : undefined;
    if (o) this.startText(o, [o.x, o.y]);
  }

  // ---------- drawing ----------

  private newObj(type: ShapeType): Obj {
    const tp = this.prefs.tools[type] ?? this.prefs.tools.pen;
    const filled = type === 'rect' || type === 'ellipse';
    return {
      id: newId(), type, x: 0, y: 0, w: 0, h: 0, angle: 0,
      stroke: tp.stroke,
      fill: filled ? tp.fill : 'none',
      width: STROKE_WIDTHS[tp.widthIdx],
    };
  }

  private drawMove(ix: Extract<Interaction, { k: 'draw' }>, p: Pt, shift: boolean): void {
    const type = this.tool as ShapeType;
    if (!ix.draft) {
      if (Math.hypot(p[0] - ix.start[0], p[1] - ix.start[1]) < 1.5) return;
      ix.draft = this.newObj(type);
      if (type === 'pen' || type === 'highlighter') ix.draft.pts = [ix.start];
    }
    const d = ix.draft;
    if (type === 'pen' || type === 'highlighter') {
      const last = d.pts![d.pts!.length - 1];
      if (Math.hypot(p[0] - last[0], p[1] - last[1]) >= 1.5) d.pts!.push(p);
      Object.assign(d, ptsBounds(d.pts!));
    } else if (type === 'line' || type === 'arrow') {
      const end = shift ? snap45(ix.start, p) : p;
      d.pts = [ix.start, end];
      Object.assign(d, ptsBounds(d.pts));
    } else {
      const end = shift ? squarePoint(ix.start, p) : p;
      d.x = Math.min(ix.start[0], end[0]);
      d.y = Math.min(ix.start[1], end[1]);
      d.w = Math.abs(end[0] - ix.start[0]);
      d.h = Math.abs(end[1] - ix.start[1]);
    }
    this.renderDraft(d);
  }

  private isMeaningful(o: Obj): boolean {
    if (o.type === 'pen' || o.type === 'highlighter') return true;
    return Math.hypot(o.w, o.h) >= MIN_DRAG;
  }

  private finalizeBox(o: Obj): void {
    if (o.type === 'pen' || o.type === 'highlighter') {
      if (!o.pts || o.pts.length === 0) return;
      Object.assign(o, ptsBounds(o.pts));
    }
  }

  private eraseAt(e: PointerEvent): void {
    const ix = this.ix;
    if (ix?.k !== 'erase') return;
    const id = this.hitId(e);
    if (!id || ix.hits.has(id)) return;
    ix.hits.add(id);
    this.sceneG.querySelector(`g[data-id="${id}"]`)?.classList.add('erasing');
  }

  private resizeMove(ix: Extract<Interaction, { k: 'resize' }>, p: Pt, shift: boolean): void {
    const single = ix.origs.length === 1;
    const textOnly = single && ix.origs[0].type === 'text';
    const nb = resizeBox(ix.box, ix.angle, ix.handle, p, 4, shift || textOnly);
    const map = new Map<string, Obj>();
    for (const orig of ix.origs) {
      const o = clone(orig);
      if (single) {
        setBox(o, nb);
      } else {
        const sx = ix.box.w > 0 ? nb.w / ix.box.w : 1;
        const sy = ix.box.h > 0 ? nb.h / ix.box.h : 1;
        const fx = nb.x + (o.x - ix.box.x) * sx;
        const fy = nb.y + (o.y - ix.box.y) * sy;
        setBox(o, { x: fx, y: fy, w: o.w * sx, h: o.h * sy });
      }
      if (o.type === 'text') {
        const m = measureText(o.text ?? '', o.fontSize ?? 28);
        o.w = m.w;
        o.h = m.h;
      }
      map.set(o.id, o);
    }
    this.objs = this.objs.map((o) => map.get(o.id) ?? o);
    this.render();
  }

  private rotateMove(ix: Extract<Interaction, { k: 'rotate' }>, p: Pt, shift: boolean): void {
    let delta = Math.atan2(p[1] - ix.c[1], p[0] - ix.c[0]) - ix.a0;
    if (shift) {
      const base = ix.origs.length === 1 ? ix.origs[0].angle : 0;
      const step = Math.PI / 12;
      delta = Math.round((base + delta) / step) * step - base;
    }
    const map = new Map<string, Obj>();
    for (const orig of ix.origs) {
      const o = clone(orig);
      if (ix.origs.length > 1) {
        const nc = rotatePoint(center(o), ix.c, delta);
        const oc = center(o);
        moveObj(o, nc[0] - oc[0], nc[1] - oc[1]);
      }
      o.angle = orig.angle + delta;
      map.set(o.id, o);
    }
    this.objs = this.objs.map((o) => map.get(o.id) ?? o);
    this.render();
  }

  // ---------- text ----------

  private startText(existing: Obj | null, at: Pt): void {
    this.commitText();
    const ta = document.createElement('textarea');
    ta.className = 'editor chrome';
    ta.setAttribute('aria-label', 'Annotation text');
    ta.rows = 1;
    ta.spellcheck = false;
    const fs = existing?.fontSize ?? FONT_SIZES[this.prefs.tools.text.sizeIdx];
    ta.value = existing?.text ?? '';
    ta.style.cssText = `left:${at[0]}px;top:${at[1]}px;font-size:${fs}px;line-height:${LINE_HEIGHT};color:${existing?.stroke ?? this.prefs.tools.text.stroke};font-family:${FONT_FAMILY};`;
    const size = () => {
      const m = measureText(ta.value || ' ', fs);
      ta.style.width = `${m.w + fs}px`;
      ta.style.height = `${m.h}px`;
    };
    ta.addEventListener('input', size);
    for (const t of ['keydown', 'keyup', 'keypress'] as const) {
      ta.addEventListener(t, (ev) => {
        ev.stopPropagation();
        if (t === 'keydown') {
          const k = ev as KeyboardEvent;
          if (k.key === 'Escape' || (k.key === 'Enter' && (k.ctrlKey || k.metaKey))) {
            k.preventDefault();
            this.commitText();
          }
        }
      });
    }
    ta.addEventListener('blur', () => this.commitText());
    this.text = { obj: existing, at, ta, before: clone(this.objs) };
    this.selection.clear();
    this.root.appendChild(ta);
    this.render();
    size();
    setTimeout(() => {
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
    }, 0);
  }

  private commitText(): void {
    const s = this.text;
    if (!s) return;
    this.text = null;
    const value = s.ta.value.replace(/\s+$/, '');
    s.ta.remove();
    const fs = s.obj?.fontSize ?? FONT_SIZES[this.prefs.tools.text.sizeIdx];
    if (s.obj) {
      const target = this.objs.find((o) => o.id === s.obj!.id);
      if (target) {
        if (!value.trim()) {
          this.history.push(s.before);
          this.objs = this.objs.filter((o) => o.id !== target.id);
        } else if (value !== target.text) {
          this.history.push(s.before);
          target.text = value;
          Object.assign(target, measureText(value, fs));
        }
      }
    } else if (value.trim()) {
      const o = this.newObj('text');
      o.fill = 'none';
      o.fontSize = fs;
      o.text = value;
      o.x = s.at[0];
      o.y = s.at[1];
      Object.assign(o, measureText(value, fs));
      this.history.push(s.before);
      this.objs.push(o);
    }
    this.render();
    this.syncUI();
  }

  // ---------- commands ----------

  private undo(): void {
    this.commitText();
    const prev = this.history.undo(this.objs);
    if (prev) this.restore(prev);
  }

  private redo(): void {
    this.commitText();
    const next = this.history.redo(this.objs);
    if (next) this.restore(next);
  }

  private restore(objs: Obj[]): void {
    this.objs = objs;
    const ids = new Set(objs.map((o) => o.id));
    for (const id of [...this.selection]) if (!ids.has(id)) this.selection.delete(id);
    this.render();
    this.syncUI();
  }

  private deleteSelection(): void {
    if (!this.selection.size) return;
    this.mutate(() => {
      this.objs = this.objs.filter((o) => !this.selection.has(o.id));
      this.selection.clear();
    });
  }

  private clearAll(): void {
    if (!this.objs.length) return;
    this.mutate(() => {
      this.objs = [];
      this.selection.clear();
    });
    this.announce('Cleared all annotations. Undo to restore.');
  }

  private copy(): void {
    this.clipboard = clone(this.selected());
    this.pasteCount = 0;
  }

  private cloneWithNewIds(src: Obj[], offset: number): Obj[] {
    const groupMap = new Map<string, string>();
    return clone(src).map((o) => {
      o.id = newId();
      if (o.group) {
        if (!groupMap.has(o.group)) groupMap.set(o.group, newId());
        o.group = groupMap.get(o.group);
      }
      moveObj(o, offset, offset);
      return o;
    });
  }

  private paste(): void {
    if (!this.clipboard.length) return;
    this.pasteCount += 1;
    const copies = this.cloneWithNewIds(this.clipboard, 20 * this.pasteCount);
    this.addAndSelect(copies);
  }

  private duplicate(): void {
    const sel = this.selected();
    if (sel.length) this.addAndSelect(this.cloneWithNewIds(sel, 20));
  }

  private addAndSelect(copies: Obj[]): void {
    this.tool = 'select';
    this.mutate(() => {
      this.objs.push(...copies);
      this.selection = new Set(copies.map((c) => c.id));
    });
  }

  private group(): void {
    const sel = this.selected();
    if (sel.length < 2) return;
    const g = newId();
    this.mutate(() => sel.forEach((o) => (o.group = g)));
  }

  private ungroup(): void {
    const sel = this.selected().filter((o) => o.group);
    if (!sel.length) return;
    this.mutate(() => sel.forEach((o) => delete o.group));
  }

  private reorder(front: boolean): void {
    const sel = this.objs.filter((o) => this.selection.has(o.id));
    if (!sel.length) return;
    this.mutate(() => {
      const rest = this.objs.filter((o) => !this.selection.has(o.id));
      this.objs = front ? [...rest, ...sel] : [...sel, ...rest];
    });
  }

  private selectAll(): void {
    this.tool = 'select';
    this.setSelection(this.objs.map((o) => o.id));
    this.render();
  }

  private applyProp(kind: 'stroke' | 'fill' | 'width' | 'size', value: string | number): void {
    const sel = this.selected();
    const keys = new Set<string>(sel.length ? sel.map((o) => o.type) : [this.tool]);
    for (const k of keys) {
      const t = this.prefs.tools[k];
      if (!t) continue;
      if (kind === 'stroke') t.stroke = value as string;
      if (kind === 'fill') t.fill = value as string;
      if (kind === 'width') t.widthIdx = value as number;
      if (kind === 'size') t.sizeIdx = value as number;
    }
    this.savePrefs();
    if (sel.length) {
      this.mutate(() => {
        for (const o of sel) {
          if (kind === 'stroke') o.stroke = value as string;
          else if (kind === 'fill' && (o.type === 'rect' || o.type === 'ellipse')) o.fill = value as string;
          else if (kind === 'width' && o.type !== 'text') o.width = STROKE_WIDTHS[value as number];
          else if (kind === 'size' && o.type === 'text') {
            o.fontSize = FONT_SIZES[value as number];
            Object.assign(o, measureText(o.text ?? '', o.fontSize));
          }
        }
      });
    } else {
      this.syncUI();
    }
  }

  // ---------- export ----------

  private async exportPng(): Promise<void> {
    this.commitText();
    if (document.visibilityState !== 'visible') return this.notify('Export failed: this tab is not visible.', true);
    const hadSelection = new Set(this.selection);
    this.selection.clear();
    this.renderOverlay();
    this.root.classList.add('exporting');
    try {
      await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
      await new Promise((r) => setTimeout(r, 60));
      const res = (await chrome.runtime.sendMessage({ type: 'capture' })) as { ok: boolean; dataUrl?: string; error?: string } | undefined;
      if (!res?.ok || !res.dataUrl) throw new Error(res?.error ?? 'Capture failed.');
      this.root.classList.remove('exporting');
      const blob = await (await fetch(res.dataUrl)).blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `page-draw-${new Date().toISOString().replace(/[:.]/g, '-')}.png`;
      this.shadow.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      this.notify('PNG downloaded.');
    } catch (err) {
      this.notify(`Export failed: ${err instanceof Error ? err.message : String(err)}`, true);
    } finally {
      this.root.classList.remove('exporting');
      this.selection = hadSelection;
      this.renderOverlay();
      this.syncUI();
    }
  }

  private notify(msg: string, isErr = false): void {
    this.toast.textContent = msg;
    this.live.textContent = msg;
    this.toast.classList.toggle('err', isErr);
    this.toast.hidden = false;
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => (this.toast.hidden = true), 3500);
  }

  private announce(msg: string): void {
    this.live.textContent = msg;
  }

  // ---------- laser pointer (never saved) ----------

  private laserAdd(e: PointerEvent, start = false): void {
    this.laserPts.push({ x: e.pageX, y: e.pageY, t: performance.now(), s: start });
    if (!this.laserRaf) this.laserRaf = requestAnimationFrame(() => this.laserTick());
  }

  private laserTick(): void {
    this.laserRaf = 0;
    const now = performance.now();
    const life = 1200;
    this.laserPts = this.laserPts.filter((p) => now - p.t < life);
    const pts = this.laserPts;
    if (!pts.length) {
      this.laserG.innerHTML = '';
      return;
    }
    const color = this.prefs.tools.laser.stroke;
    let html = '';
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      if (b.s) continue;
      const k = 1 - (now - b.t) / life;
      html += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${color}" stroke-width="${1 + 8 * k * k}" stroke-linecap="round" opacity="${k.toFixed(2)}"/>`;
    }
    const h = pts[pts.length - 1];
    if (this.laserDown) html += `<circle cx="${h.x}" cy="${h.y}" r="7" fill="${color}" opacity=".9"/><circle cx="${h.x}" cy="${h.y}" r="13" fill="${color}" opacity=".25"/>`;
    this.laserG.innerHTML = html;
    this.laserRaf = requestAnimationFrame(() => this.laserTick());
  }

  // ---------- keyboard ----------

  private isTyping(e: KeyboardEvent): boolean {
    const el = e.composedPath()[0] as HTMLElement | undefined;
    if (!el || !el.tagName) return false;
    return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable;
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (!this.open || e.isComposing || this.isTyping(e)) return;
    const mod = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();
    const handled = () => {
      e.preventDefault();
      e.stopPropagation();
    };

    if (e.key === 'Escape') {
      if (this.ix || this.text) {
        handled();
        this.cancelInteraction();
      } else if (this.selection.size) {
        handled();
        this.selection.clear();
        this.renderOverlay();
        this.syncUI();
      } else if (this.mode === 'draw') {
        handled();
        this.toggleBrowse();
      }
      return;
    }
    if (e.altKey) return;

    if (!mod) {
      if (e.key === ' ' && this.mode === 'draw' && !e.shiftKey) {
        if ((e.composedPath()[0] as HTMLElement).tagName === 'BUTTON') return;
        handled();
        this.setTool('select');
        return;
      }
      if (key === 'h') {
        handled();
        if (e.shiftKey) this.setTool('highlighter');
        else this.toggleBrowse();
        return;
      }
      if (e.shiftKey && !/^[0-9]$/.test(key)) return;
      const t = KEY_TO_TOOL[key];
      if (t) {
        handled();
        this.setTool(t);
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && this.mode === 'draw' && this.selection.size) {
        handled();
        this.deleteSelection();
      }
      return;
    }

    if (this.mode !== 'draw') return;
    switch (true) {
      case key === 'z' && !e.shiftKey: handled(); this.undo(); break;
      case (key === 'z' && e.shiftKey) || key === 'y': handled(); this.redo(); break;
      case key === 'd': handled(); this.duplicate(); break;
      case key === 'g' && !e.shiftKey: handled(); this.group(); break;
      case key === 'g' && e.shiftKey: handled(); this.ungroup(); break;
      case key === 'a': handled(); this.selectAll(); break;
      case key === 'c' && this.selection.size > 0: handled(); this.copy(); break;
      case key === 'v' && this.clipboard.length > 0: handled(); this.paste(); break;
      case e.code === 'BracketRight' && e.shiftKey: handled(); this.reorder(true); break;
      case e.code === 'BracketLeft' && e.shiftKey: handled(); this.reorder(false); break;
    }
  }

  // ---------- dock ----------

  private btn(icon: string, label: string, onClick: () => void, cls = 'tool', pressed = false): HTMLButtonElement {
    const b = document.createElement('button');
    b.className = cls;
    b.type = 'button';
    b.setAttribute('aria-label', label);
    b.title = label;
    if (pressed || cls === 'tool') b.setAttribute('aria-pressed', 'false');
    b.innerHTML = ICONS[icon] ?? '';
    b.addEventListener('click', () => {
      onClick();
    });
    return b;
  }

  private action(id: string, icon: string, label: string, fn: () => void, cls = 'tool'): HTMLButtonElement {
    const b = this.btn(icon, label, fn, cls);
    b.removeAttribute('aria-pressed');
    this.actionBtns.set(id, b);
    return b;
  }

  private buildDock(): HTMLElement {
    const dock = this.dock;
    const rail = this.rail;
    rail.className = 'rail';
    rail.setAttribute('role', 'toolbar');
    rail.setAttribute('aria-label', 'Annotation tools');

    const grip = document.createElement('div');
    grip.className = 'grip keep';
    grip.title = 'Drag to move';
    grip.innerHTML = ICONS.grip;
    grip.addEventListener('pointerdown', (e) => {
      if (this.placement !== 'floating') return;
      const r = this.dock.getBoundingClientRect();
      this.startDrag(e, { x: r.left, y: r.top }, (x, y) => {
        this.prefs.dock.pos = { x, y };
        this.applyLayout();
      });
    });
    this.collapseBtn = this.btn('collapse', 'Collapse toolbar', () => {
      this.prefs.dock.collapsed = !this.prefs.dock.collapsed;
      this.applyLayout();
      this.savePrefs();
    }, 'tool keep');
    this.collapseBtn.removeAttribute('aria-pressed');
    rail.append(grip, this.collapseBtn);

    for (const t of TOOLS) {
      const b = this.btn(t.icon, `${t.label} (${t.keys})`, () => this.setTool(t.id), 'tool');
      this.toolBtns.set(t.id, b);
      rail.appendChild(b);
    }
    const sep = () => {
      const s = document.createElement('div');
      s.className = 'sep';
      return s;
    };
    const browse = this.btn('browse', 'Browse mode: use the page (H)', () => this.toggleBrowse(), 'tool');
    this.toolBtns.set('browse', browse);
    rail.append(sep(), browse, sep());
    const gear = this.btn('gear', 'Toolbar settings', () => void chrome.runtime.sendMessage({ type: 'options' }));
    gear.removeAttribute('aria-pressed');
    rail.append(
      this.action('undo', 'undo', 'Undo (Ctrl+Z)', () => this.undo()),
      this.action('redo', 'redo', 'Redo (Ctrl+Shift+Z)', () => this.redo()),
      this.action('delete', 'trash', 'Delete selection (Delete)', () => this.deleteSelection()),
      this.action('clear', 'clear', 'Clear all (undoable)', () => this.clearAll()),
      sep(),
      this.action('export', 'download', 'Download visible area as PNG', () => void this.exportPng()),
      gear,
      this.action('close', 'close', 'Close editor (Alt+Shift+D)', () => this.hide()),
    );
    this.flyout.className = 'flyout';
    this.flyout.setAttribute('role', 'group');
    this.flyout.setAttribute('aria-label', 'Properties');
    const head = document.createElement('div');
    head.className = 'fly-head';
    head.title = 'Drag to move · double-click to reset';
    head.innerHTML = `${ICONS.grip}<span>Style</span>`;
    head.addEventListener('pointerdown', (e) => {
      const r = this.flyout.getBoundingClientRect();
      this.startDrag(e, { x: r.left, y: r.top }, (x, y) => {
        this.prefs.dock.flyout = { x, y };
        this.applyLayout();
      });
    });
    head.addEventListener('dblclick', () => {
      this.prefs.dock.flyout = null;
      this.applyLayout();
      this.savePrefs();
    });
    this.flyout.appendChild(head);
    this.buildFlyout();
    dock.append(rail, this.flyout);
    this.applyLayout();
    return dock;
  }

  private startDrag(e: PointerEvent, origin: { x: number; y: number }, onMove: (x: number, y: number) => void): void {
    if (e.button !== 0) return;
    e.preventDefault();
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    const sx = e.clientX, sy = e.clientY;
    const move = (ev: PointerEvent) => onMove(origin.x + ev.clientX - sx, origin.y + ev.clientY - sy);
    const end = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', end);
      el.removeEventListener('pointercancel', end);
      this.savePrefs();
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }

  private applyLayout(): void {
    const d = this.prefs.dock;
    const p = this.placement;
    const vw = window.innerWidth, vh = window.innerHeight;
    const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi));
    this.dock.className = `dock chrome pl-${p}${d.collapsed ? ' collapsed' : ''}`;
    this.rail.setAttribute('aria-orientation', p === 'top' || p === 'bottom' ? 'horizontal' : 'vertical');
    const st = this.dock.style;
    if (p === 'floating') {
      const dw = this.dock.offsetWidth || 62;
      const dh = this.dock.offsetHeight || 200;
      const pos = d.pos ?? { x: vw - dw - 12, y: Math.max(8, (vh - dh) / 2) };
      const x = clamp(pos.x, 4, vw - dw - 4);
      const y = clamp(pos.y, 4, vh - dh - 4);
      st.left = `${x}px`;
      st.top = `${y}px`;
      this.dock.classList.toggle('fly-right', x < 240);
      this.rail.style.maxHeight = `${vh - y - 8}px`;
    } else {
      st.left = st.top = '';
      this.rail.style.maxHeight = '';
    }
    const f = this.flyout.style;
    this.flyout.classList.toggle('free', !!d.flyout);
    if (d.flyout) {
      f.left = `${clamp(d.flyout.x, 0, vw - 212)}px`;
      f.top = `${clamp(d.flyout.y, 0, vh - 60)}px`;
    } else {
      f.left = f.top = '';
    }
    const rot: Record<Placement, [number, number]> = {
      right: [0, 180], left: [180, 0], top: [-90, 90], bottom: [90, -90], floating: [-90, 90],
    };
    const svg = this.collapseBtn.querySelector('svg');
    if (svg) svg.style.transform = `rotate(${rot[p][d.collapsed ? 1 : 0]}deg)`;
    this.collapseBtn.setAttribute('aria-expanded', String(!d.collapsed));
    const label = d.collapsed ? 'Expand toolbar' : 'Collapse toolbar';
    this.collapseBtn.title = label;
    this.collapseBtn.setAttribute('aria-label', label);
  }

  private savePrefs(): void {
    try {
      void chrome.storage.local.set({ prefs: this.prefs });
    } catch {
      // Preferences are best-effort.
    }
  }

  setPlacement(p: Placement): void {
    this.placement = p;
    this.applyLayout();
  }

  private section(id: string, label: string): HTMLElement {
    const s = document.createElement('div');
    s.dataset.section = id;
    const l = document.createElement('div');
    l.className = 'row-label';
    l.textContent = label;
    s.appendChild(l);
    this.sections.set(id, s);
    this.flyout.appendChild(s);
    return s;
  }

  private swatchRow(sec: HTMLElement, kind: 'stroke' | 'fill'): void {
    const row = document.createElement('div');
    row.className = 'swatches';
    row.dataset.kind = kind;
    const prev = document.createElement('span');
    prev.className = 'cprev';
    prev.innerHTML = '<i class="chip"></i><span class="hex"></span>';
    sec.firstElementChild!.appendChild(prev);
    const chip = prev.querySelector('.chip') as HTMLElement;
    const hex = prev.querySelector('.hex') as HTMLElement;
    const pv = { cur: 'none', show: (_c: string | null) => undefined as void };
    const showPreview = (c: string | null) => {
      const v = c ?? pv.cur;
      chip.className = v === 'none' ? 'chip none' : 'chip';
      chip.style.background = v === 'none' ? '' : v;
      hex.textContent = v === 'none' ? 'none' : v.toUpperCase();
    };
    pv.show = showPreview;
    this.previews.set(kind, pv);
    const colors = kind === 'fill' ? ['none', ...PALETTE] : PALETTE;
    for (const c of colors) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = c === 'none' ? 'sw none' : 'sw';
      b.dataset.value = c;
      if (c !== 'none') b.style.background = c;
      b.setAttribute('aria-label', `${kind === 'fill' ? 'Fill' : 'Stroke'} ${c === 'none' ? 'transparent' : c}`);
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', () => this.applyProp(kind, c));
      for (const ev of ['mouseenter', 'focus'] as const) b.addEventListener(ev, () => showPreview(c));
      for (const ev of ['mouseleave', 'blur'] as const) b.addEventListener(ev, () => showPreview(null));
      row.appendChild(b);
    }
    const custom = document.createElement('input');
    custom.type = 'color';
    custom.className = 'custom';
    custom.setAttribute('aria-label', `Custom ${kind} color`);
    custom.value = '#e03131';
    this.customInputs.set(kind, custom);
    custom.addEventListener('input', () => showPreview(custom.value));
    custom.addEventListener('change', () => {
      this.applyProp(kind, custom.value);
      custom.blur();
    });
    row.appendChild(custom);
    if ('EyeDropper' in window) {
      const eye = this.btn('eyedropper', `Pick ${kind} color from the screen`, () => {
        const Dropper = (window as unknown as { EyeDropper: new () => { open(): Promise<{ sRGBHex: string }> } }).EyeDropper;
        new Dropper().open().then((r) => this.applyProp(kind, r.sRGBHex)).catch(() => undefined);
      }, 'opt');
      eye.removeAttribute('aria-pressed');
      eye.classList.add('eye');
      row.appendChild(eye);
    }
    sec.appendChild(row);
  }

  private segRow(sec: HTMLElement, kind: 'width' | 'size', labels: string[]): void {
    const row = document.createElement('div');
    row.className = 'seg';
    row.dataset.kind = kind;
    labels.forEach((l, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'opt';
      b.dataset.value = String(i);
      b.setAttribute('aria-label', `${kind === 'width' ? 'Stroke width' : 'Text size'} ${['small', 'medium', 'large'][i]}`);
      b.setAttribute('aria-pressed', 'false');
      b.innerHTML = l;
      b.addEventListener('click', () => this.applyProp(kind, i));
      row.appendChild(b);
    });
    sec.appendChild(row);
  }

  private buildFlyout(): void {
    this.swatchRow(this.section('stroke', 'Color'), 'stroke');
    this.swatchRow(this.section('fill', 'Fill'), 'fill');
    const line = (px: number) => `<svg width="22" height="14" viewBox="0 0 22 14"><path d="M3 7h16" stroke="currentColor" stroke-width="${px}" stroke-linecap="round"/></svg>`;
    this.segRow(this.section('width', 'Stroke width'), 'width', STROKE_WIDTHS.map(line));
    this.segRow(this.section('size', 'Text size'), 'size', ['S', 'M', 'L'].map((t, i) => `<span style="font:600 ${12 + i * 3}px system-ui">${t}</span>`));
    const arrange = this.section('arrange', 'Arrange');
    const grid = document.createElement('div');
    grid.className = 'actions';
    const mk = (id: string, icon: string, label: string, fn: () => void) => {
      const b = this.btn(icon, label, fn, 'opt');
      b.removeAttribute('aria-pressed');
      this.actionBtns.set(id, b);
      grid.appendChild(b);
    };
    mk('front', 'front', 'Bring to front (Ctrl+Shift+])', () => this.reorder(true));
    mk('back', 'back', 'Send to back (Ctrl+Shift+[)', () => this.reorder(false));
    mk('duplicate', 'duplicate', 'Duplicate (Ctrl+D)', () => this.duplicate());
    mk('group', 'group', 'Group (Ctrl+G)', () => this.group());
    mk('ungroup', 'ungroup', 'Ungroup (Ctrl+Shift+G)', () => this.ungroup());
    arrange.appendChild(grid);
  }

  private syncUI(): void {
    const draw = this.mode === 'draw';
    this.root.classList.toggle('draw', draw);
    for (const t of TOOLS) this.root.classList.remove(`tool-${t.id}`);
    this.root.classList.add(`tool-${this.tool}`);
    for (const [id, b] of this.toolBtns) {
      b.setAttribute('aria-pressed', String(id === 'browse' ? !draw : draw && id === this.tool));
    }
    const sel = this.selected();
    const kinds = new Set<string>(sel.length ? sel.map((o) => o.type) : draw && this.tool !== 'select' && this.tool !== 'eraser' ? [this.tool] : []);
    const tp = this.prefs.tools[sel.length ? sel[0].type : this.tool] ?? this.prefs.tools.pen;
    const has = (...t: string[]) => t.some((x) => kinds.has(x));
    const show = (id: string, v: boolean) => (this.sections.get(id)!.hidden = !v);
    show('stroke', kinds.size > 0);
    show('fill', has('rect', 'ellipse'));
    show('width', [...kinds].some((k) => k !== 'text' && k !== 'laser'));
    show('size', has('text'));
    show('arrange', sel.length > 0 && draw);
    this.flyout.hidden = kinds.size === 0 || !draw;

    const mark = (kind: string, test: (v: string) => boolean) => {
      this.flyout.querySelectorAll(`[data-kind="${kind}"] [data-value]`).forEach((el) => {
        el.setAttribute('aria-pressed', String(test((el as HTMLElement).dataset.value!)));
      });
    };
    const first = sel[0];
    const stroke = first ? first.stroke : tp.stroke;
    const fillSrc = sel.find((o) => o.type === 'rect' || o.type === 'ellipse');
    const fill = fillSrc ? fillSrc.fill : tp.fill;
    const hex = /^#[0-9a-f]{6}$/i;
    if (hex.test(stroke)) this.customInputs.get('stroke')!.value = stroke;
    if (hex.test(fill)) this.customInputs.get('fill')!.value = fill;
    for (const [k, c] of [['stroke', stroke], ['fill', fill]] as const) {
      const pv = this.previews.get(k)!;
      pv.cur = c;
      pv.show(null);
    }
    mark('stroke', (v) => v.toLowerCase() === stroke.toLowerCase());
    mark('fill', (v) => v.toLowerCase() === fill.toLowerCase());
    const w = first && first.type !== 'text' ? STROKE_WIDTHS.indexOf(first.width as 2 | 4 | 7) : tp.widthIdx;
    mark('width', (v) => Number(v) === w);
    const textSel = sel.find((o) => o.type === 'text');
    const sz = textSel ? FONT_SIZES.findIndex((f) => Math.abs(f - (textSel.fontSize ?? 0)) < 0.5) : tp.sizeIdx;
    mark('size', (v) => Number(v) === sz);

    const dis = (id: string, v: boolean) => (this.actionBtns.get(id)!.disabled = v);
    dis('undo', !this.history.canUndo);
    dis('redo', !this.history.canRedo);
    dis('delete', sel.length === 0);
    dis('clear', this.objs.length === 0);
    dis('duplicate', sel.length === 0);
    dis('front', sel.length === 0);
    dis('back', sel.length === 0);
    dis('group', sel.length < 2);
    dis('ungroup', !sel.some((o) => o.group));
  }
}

export async function loadAll(): Promise<{ prefs: Prefs; placement: Placement }> {
  const prefs = defaultPrefs();
  let placement = DEFAULT_PLACEMENT;
  try {
    const got = (await chrome.storage.local.get(['prefs', 'settings'])) as {
      prefs?: Partial<Prefs>;
      settings?: { placement?: Placement };
    };
    for (const [k, v] of Object.entries(got.prefs?.tools ?? {})) if (prefs.tools[k]) Object.assign(prefs.tools[k], v);
    Object.assign(prefs.dock, got.prefs?.dock);
    if (got.settings?.placement) placement = got.settings.placement;
  } catch {
    // Fall back to defaults.
  }
  return { prefs, placement };
}

export function watchPlacement(cb: (p: Placement) => void): void {
  try {
    chrome.storage.onChanged.addListener((changes, area) => {
      const p = (changes.settings?.newValue as { placement?: Placement } | undefined)?.placement;
      if (area === 'local' && p) cb(p);
    });
  } catch {
    // Not available outside an extension context.
  }
}
