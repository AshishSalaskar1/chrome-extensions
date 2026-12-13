import type { CSSProperties } from 'react';
import type { Status } from './types';

export const COLOR_COUNT = 8;
export const cvar = (i: number) => `var(--c${i})`;

export function hashIndex(s: string): number {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % COLOR_COUNT;
}

export const folderIndex = (f: { id: string; color?: number }): number => f.color ?? hashIndex(f.id);

/** Soft tinted chip colors derived from a color slot, readable in both themes. */
export function tint(color: string, strength = 16): CSSProperties {
  return {
    background: `color-mix(in oklab, ${color} ${strength}%, transparent)`,
    color: `color-mix(in oklab, ${color} 72%, var(--ink))`,
  };
}

export const tagStyle = (tag: string) => tint(cvar(hashIndex(tag)));

export const STATUS_META: Record<Status, { label: string; color: string }> = {
  inbox: { label: 'Inbox', color: 'var(--c0)' },
  'to-read': { label: 'To read', color: 'var(--c3)' },
  done: { label: 'Done', color: 'var(--c2)' },
  archived: { label: 'Archived', color: 'var(--muted)' },
};

export const STATUS_OPTIONS = (['inbox', 'to-read', 'done', 'archived'] as Status[]).map((value) => ({ value, label: STATUS_META[value].label, dot: STATUS_META[value].color }));
