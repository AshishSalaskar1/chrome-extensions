import { describe, expect, it } from 'vitest';
import { History, MAX_HISTORY, Obj, resizeBox, rotatePoint, setBox, snap45, center } from '../src/content/model';

const obj = (id: string): Obj => ({ id, type: 'rect', x: 0, y: 0, w: 10, h: 10, angle: 0, stroke: '#000', fill: 'none', width: 2 });

describe('History', () => {
  it('undoes, redoes, and discards the redo branch on new edits', () => {
    const h = new History();
    h.push([]);
    const prev = h.undo([obj('a')]);
    expect(prev).toEqual([]);
    expect(h.canRedo).toBe(true);
    h.push([]);
    expect(h.canRedo).toBe(false);
  });

  it('keeps only the latest 100 actions', () => {
    const h = new History();
    for (let i = 0; i < MAX_HISTORY + 20; i++) h.push([obj(String(i))]);
    let n = 0;
    let cur: Obj[] = [];
    for (;;) {
      const p = h.undo(cur);
      if (!p) break;
      cur = p;
      n++;
    }
    expect(n).toBe(MAX_HISTORY);
  });
});

describe('resizeBox', () => {
  it('keeps the opposite corner fixed for unrotated boxes', () => {
    const b = resizeBox({ x: 10, y: 10, w: 20, h: 20 }, 0, 'se', [50, 40]);
    expect(b).toEqual({ x: 10, y: 10, w: 40, h: 30 });
  });

  it('keeps the opposite corner fixed in world space when rotated', () => {
    const box = { x: 0, y: 0, w: 20, h: 10 };
    const angle = Math.PI / 3;
    const anchorBefore = rotatePoint([0, 0], center(box), angle);
    const nb = resizeBox(box, angle, 'se', rotatePoint([30, 25], center(box), angle));
    const anchorAfter = rotatePoint([nb.x, nb.y], center(nb), angle);
    expect(anchorAfter[0]).toBeCloseTo(anchorBefore[0]);
    expect(anchorAfter[1]).toBeCloseTo(anchorBefore[1]);
    expect(nb.w).toBeCloseTo(30);
    expect(nb.h).toBeCloseTo(25);
  });

  it('only changes one axis for edge handles', () => {
    const b = resizeBox({ x: 0, y: 0, w: 20, h: 10 }, 0, 'e', [50, 99]);
    expect(b).toEqual({ x: 0, y: 0, w: 50, h: 10 });
  });
});

describe('geometry helpers', () => {
  it('scales points with the box', () => {
    const o: Obj = { ...obj('p'), type: 'line', w: 10, h: 10, pts: [[0, 0], [10, 10]] };
    setBox(o, { x: 5, y: 5, w: 20, h: 40 });
    expect(o.pts).toEqual([[5, 5], [25, 45]]);
  });

  it('snaps to 45 degrees', () => {
    const p = snap45([0, 0], [10, 3]);
    expect(p[0]).toBeCloseTo(Math.hypot(10, 3));
    expect(p[1]).toBeCloseTo(0);
  });
});
