export type ShapeType = 'pen' | 'highlighter' | 'line' | 'arrow' | 'rect' | 'ellipse' | 'text';
export type ToolId = 'select' | ShapeType | 'eraser' | 'laser';
export type Pt = [number, number];

export interface Obj {
  id: string;
  type: ShapeType;
  // Unrotated bounding box in page coordinates; rotation is about its centre.
  x: number;
  y: number;
  w: number;
  h: number;
  angle: number;
  group?: string;
  stroke: string;
  fill: string; // 'none' or a colour
  width: number;
  pts?: Pt[]; // pen/highlighter/line/arrow, in the same (unrotated) page frame
  text?: string;
  fontSize?: number;
}

export const STROKE_WIDTHS = [2, 4, 7] as const;
export const FONT_SIZES = [18, 28, 44] as const;
export const HIGHLIGHTER_FACTOR = 4;
export const LINE_HEIGHT = 1.25;
export const MAX_HISTORY = 100;

let counter = 0;
export function newId(): string {
  counter += 1;
  return `${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

export function ptsBounds(pts: Pt[]): { x: number; y: number; w: number; h: number } {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [px, py] of pts) {
    if (px < minX) minX = px;
    if (py < minY) minY = py;
    if (px > maxX) maxX = px;
    if (py > maxY) maxY = py;
  }
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

export function rotatePoint(p: Pt, c: Pt, angle: number): Pt {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const dx = p[0] - c[0], dy = p[1] - c[1];
  return [c[0] + dx * cos - dy * sin, c[1] + dx * sin + dy * cos];
}

export function center(o: { x: number; y: number; w: number; h: number }): Pt {
  return [o.x + o.w / 2, o.y + o.h / 2];
}

export function moveObj(o: Obj, dx: number, dy: number): void {
  o.x += dx;
  o.y += dy;
  if (o.pts) o.pts = o.pts.map(([px, py]) => [px + dx, py + dy] as Pt);
}

/** Resize an object to a new unrotated box, remapping points and font size. */
export function setBox(o: Obj, box: { x: number; y: number; w: number; h: number }): void {
  const sx = o.w > 0 ? box.w / o.w : 1;
  const sy = o.h > 0 ? box.h / o.h : 1;
  if (o.pts) {
    const ox = o.x, oy = o.y;
    o.pts = o.pts.map(([px, py]) => [
      box.x + (o.w > 0 ? (px - ox) * sx : px - ox),
      box.y + (o.h > 0 ? (py - oy) * sy : py - oy),
    ] as Pt);
  }
  if (o.type === 'text' && o.fontSize && o.h > 0) o.fontSize = Math.max(6, o.fontSize * sy);
  o.x = box.x;
  o.y = box.y;
  o.w = box.w;
  o.h = box.h;
}

export type HandleId = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';
const HANDLE_UNIT: Record<HandleId, Pt> = {
  nw: [0, 0], n: [0.5, 0], ne: [1, 0], e: [1, 0.5],
  se: [1, 1], s: [0.5, 1], sw: [0, 1], w: [0, 0.5],
};
export const HANDLES = Object.keys(HANDLE_UNIT) as HandleId[];

export function handleUnit(h: HandleId): Pt {
  return HANDLE_UNIT[h];
}

/**
 * Resize `box` (rotated by `angle` about its centre) by dragging `handle` to world
 * point `p`. The opposite handle stays fixed in world space.
 */
export function resizeBox(
  box: { x: number; y: number; w: number; h: number },
  angle: number,
  handle: HandleId,
  p: Pt,
  minSize = 4,
  keepAspect = false,
): { x: number; y: number; w: number; h: number } {
  const [ux, uy] = HANDLE_UNIT[handle];
  const c = center(box);
  const anchor = rotatePoint([box.x + (1 - ux) * box.w, box.y + (1 - uy) * box.h], c, angle);
  // Pointer relative to the fixed anchor, expressed in the object's own frame.
  const d = rotatePoint(p, anchor, -angle);
  const dx = d[0] - anchor[0];
  const dy = d[1] - anchor[1];
  let w = ux === 0.5 ? box.w : Math.max(minSize, ux === 1 ? dx : -dx);
  let h = uy === 0.5 ? box.h : Math.max(minSize, uy === 1 ? dy : -dy);
  if (keepAspect && box.w > 0 && box.h > 0) {
    const ratio = box.w / box.h;
    if (ux === 0.5) w = h * ratio;
    else if (uy === 0.5) h = w / ratio;
    else if (w / h > ratio) h = w / ratio;
    else w = h * ratio;
  }
  // Box centre relative to the anchor, in the object's frame.
  const ox = ux === 0.5 ? 0 : ux === 1 ? w / 2 : -w / 2;
  const oy = uy === 0.5 ? 0 : uy === 1 ? h / 2 : -h / 2;
  const nc = rotatePoint([anchor[0] + ox, anchor[1] + oy], anchor, angle);
  return { x: nc[0] - w / 2, y: nc[1] - h / 2, w, h };
}

export function unionBounds(items: Obj[]): { x: number; y: number; w: number; h: number } | null {
  if (!items.length) return null;
  const corners: Pt[] = [];
  for (const o of items) {
    const c = center(o);
    for (const p of [[o.x, o.y], [o.x + o.w, o.y], [o.x + o.w, o.y + o.h], [o.x, o.y + o.h]] as Pt[]) {
      corners.push(o.angle ? rotatePoint(p, c, o.angle) : p);
    }
  }
  return ptsBounds(corners);
}

/** Snap the vector from `from` to `to` to the nearest 45° increment. */
export function snap45(from: Pt, to: Pt): Pt {
  const dx = to[0] - from[0], dy = to[1] - from[1];
  const len = Math.hypot(dx, dy);
  const a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
  return [from[0] + Math.cos(a) * len, from[1] + Math.sin(a) * len];
}

/** Force a square/circle from drag start to current point. */
export function squarePoint(from: Pt, to: Pt): Pt {
  const dx = to[0] - from[0], dy = to[1] - from[1];
  const m = Math.max(Math.abs(dx), Math.abs(dy));
  return [from[0] + Math.sign(dx || 1) * m, from[1] + Math.sign(dy || 1) * m];
}

/** Does a page point fall within a (possibly rotated) object's box inflated by `pad`? */
export function boxHit(o: Obj, p: Pt, pad = 0): boolean {
  const q = o.angle ? rotatePoint(p, center(o), -o.angle) : p;
  return q[0] >= o.x - pad && q[0] <= o.x + o.w + pad && q[1] >= o.y - pad && q[1] <= o.y + o.h + pad;
}

/** Whether the object's rotated bounds intersect an axis-aligned marquee. */
export function intersectsRect(o: Obj, r: { x: number; y: number; w: number; h: number }): boolean {
  const b = unionBounds([o])!;
  return b.x <= r.x + r.w && b.x + b.w >= r.x && b.y <= r.y + r.h && b.y + b.h >= r.y;
}

export class History {
  private undoStack: Obj[][] = [];
  private redoStack: Obj[][] = [];

  /** Record the scene as it was before an action. */
  push(before: Obj[]): void {
    this.undoStack.push(clone(before));
    if (this.undoStack.length > MAX_HISTORY) this.undoStack.shift();
    this.redoStack = [];
  }

  undo(current: Obj[]): Obj[] | null {
    const prev = this.undoStack.pop();
    if (!prev) return null;
    this.redoStack.push(clone(current));
    return prev;
  }

  redo(current: Obj[]): Obj[] | null {
    const next = this.redoStack.pop();
    if (!next) return null;
    this.undoStack.push(clone(current));
    return next;
  }

  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }
  get canRedo(): boolean {
    return this.redoStack.length > 0;
  }
  clear(): void {
    this.undoStack = [];
    this.redoStack = [];
  }
}
