import { HIGHLIGHTER_FACTOR, LINE_HEIGHT, Obj, Pt, center } from './model';

export const FONT_FAMILY = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

export function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const n = (v: number) => Math.round(v * 100) / 100;

export function penPath(pts: Pt[]): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M${n(pts[0][0])} ${n(pts[0][1])}l0.01 0`;
  if (pts.length === 2) return `M${n(pts[0][0])} ${n(pts[0][1])}L${n(pts[1][0])} ${n(pts[1][1])}`;
  let d = `M${n(pts[0][0])} ${n(pts[0][1])}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2;
    const my = (pts[i][1] + pts[i + 1][1]) / 2;
    d += `Q${n(pts[i][0])} ${n(pts[i][1])} ${n(mx)} ${n(my)}`;
  }
  const last = pts[pts.length - 1];
  return d + `L${n(last[0])} ${n(last[1])}`;
}

export function arrowPath(a: Pt, b: Pt, width: number): string {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const head = Math.min(Math.max(12, width * 4.5), Math.max(len * 0.6, 4));
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const spread = Math.PI / 7;
  const h1: Pt = [b[0] - head * Math.cos(ang - spread), b[1] - head * Math.sin(ang - spread)];
  const h2: Pt = [b[0] - head * Math.cos(ang + spread), b[1] - head * Math.sin(ang + spread)];
  return `M${n(a[0])} ${n(a[1])}L${n(b[0])} ${n(b[1])}M${n(h1[0])} ${n(h1[1])}L${n(b[0])} ${n(b[1])}L${n(h2[0])} ${n(h2[1])}`;
}

export function textLines(o: Obj): string[] {
  return (o.text ?? '').split('\n');
}

function geometry(o: Obj, attrs: string): string {
  switch (o.type) {
    case 'pen':
    case 'highlighter':
      return `<path d="${penPath(o.pts ?? [])}" ${attrs}/>`;
    case 'line': {
      const [a, b] = o.pts!;
      return `<path d="M${n(a[0])} ${n(a[1])}L${n(b[0])} ${n(b[1])}" ${attrs}/>`;
    }
    case 'arrow': {
      const [a, b] = o.pts!;
      return `<path d="${arrowPath(a, b, o.width)}" ${attrs}/>`;
    }
    case 'rect':
      return `<rect x="${n(o.x)}" y="${n(o.y)}" width="${n(o.w)}" height="${n(o.h)}" rx="2" ${attrs}/>`;
    case 'ellipse':
      return `<ellipse cx="${n(o.x + o.w / 2)}" cy="${n(o.y + o.h / 2)}" rx="${n(o.w / 2)}" ry="${n(o.h / 2)}" ${attrs}/>`;
    case 'text':
      return '';
  }
}

export function renderObj(o: Obj): string {
  const c = center(o);
  const rot = o.angle ? ` transform="rotate(${n((o.angle * 180) / Math.PI)} ${n(c[0])} ${n(c[1])})"` : '';
  const filled = o.fill !== 'none' && (o.type === 'rect' || o.type === 'ellipse');
  let visible = '';
  let hit = '';
  if (o.type === 'text') {
    const fs = o.fontSize ?? 28;
    const lh = fs * LINE_HEIGHT;
    const tspans = textLines(o)
      .map((line, i) => `<tspan x="${n(o.x)}" y="${n(o.y + i * lh + fs * 0.95)}">${esc(line)}</tspan>`)
      .join('');
    visible = `<text font-family='${FONT_FAMILY}' font-size="${n(fs)}" fill="${esc(o.stroke)}" style="white-space:pre">${tspans}</text>`;
    hit = `<rect x="${n(o.x)}" y="${n(o.y)}" width="${n(o.w)}" height="${n(o.h)}" fill="transparent" pointer-events="all"/>`;
  } else {
    const isHl = o.type === 'highlighter';
    const sw = isHl ? o.width * HIGHLIGHTER_FACTOR : o.width;
    const fill = filled ? esc(o.fill) : 'none';
    const cap = isHl ? 'butt' : 'round';
    visible = geometry(
      o,
      `fill="${fill}" stroke="${esc(o.stroke)}" stroke-width="${n(sw)}" stroke-linecap="${cap}" stroke-linejoin="round"${isHl ? ' stroke-opacity="0.4"' : ''}`,
    );
    hit = geometry(
      o,
      `fill="${filled ? 'transparent' : 'none'}" stroke="transparent" stroke-width="${n(Math.max(sw + 8, 12))}" stroke-linecap="round" stroke-linejoin="round" pointer-events="${filled ? 'all' : 'stroke'}"`,
    );
  }
  return `<g data-id="${esc(o.id)}"${rot}>${visible}<g class="hit">${hit}</g></g>`;
}

export function renderScene(objs: Obj[]): string {
  return objs.map(renderObj).join('');
}

let measureCtx: CanvasRenderingContext2D | null = null;

/** Compute a text object's box from its content and font size. */
export function measureText(text: string, fontSize: number): { w: number; h: number } {
  measureCtx ??= document.createElement('canvas').getContext('2d');
  const lines = text.split('\n');
  let w = 0;
  if (measureCtx) {
    measureCtx.font = `${fontSize}px ${FONT_FAMILY}`;
    for (const l of lines) w = Math.max(w, measureCtx.measureText(l).width);
  } else {
    for (const l of lines) w = Math.max(w, l.length * fontSize * 0.55);
  }
  return { w: Math.max(w, 4), h: lines.length * fontSize * LINE_HEIGHT };
}
