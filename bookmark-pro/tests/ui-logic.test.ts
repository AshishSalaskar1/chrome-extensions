import { describe, expect, it } from 'vitest';
import { fuzzyFilter, parsePickerInput } from '../src/lib/fuzzy';
import { groupByStatus } from '../src/lib/board';
import { pickResurface } from '../src/lib/resurface';
import type { Bookmark } from '../src/lib/types';

describe('fuzzy', () => {
  it('ranks substring and subsequence matches, drops non-matches', () => {
    const paths = ['Work / Reading', 'Dev / React', 'Recipes'];
    expect(fuzzyFilter(paths, 'react', (p) => p)[0]).toBe('Dev / React');
    expect(fuzzyFilter(paths, 'dvr', (p) => p)).toEqual(['Dev / React']);
    expect(fuzzyFilter(paths, 'zzz', (p) => p)).toEqual([]);
  });

  it('splits #tags from the folder query', () => {
    expect(parsePickerInput('dev react #ai #to-read')).toEqual({ query: 'dev react', tags: ['ai', 'to-read'] });
  });
});

describe('resurface', () => {
  const DAY = 86400_000;
  const now = Date.now();
  const mk = (id: string, over: Partial<Bookmark>): Bookmark => ({
    id, url: `https://${id}.com`, normalizedUrl: id, title: id, folderId: null, tags: [], status: 'inbox',
    remindAt: null, createdAt: now - DAY, updatedAt: now, ...over,
  });

  it('puts due reminders first and skips done/archived', () => {
    const picks = pickResurface([
      mk('old-inbox', { createdAt: now - 20 * DAY }),
      mk('due', { remindAt: now - 1000 }),
      mk('done', { status: 'done', createdAt: now - 50 * DAY }),
      mk('fresh', { createdAt: now - 1000 }),
    ], now);
    expect(picks.map((p) => p.bookmark.id)).toEqual(['due', 'old-inbox']);
  });
});

describe('board', () => {
  const b = (id: string, status: string) => ({ id, status } as Bookmark);
  it('always yields every status column, even when empty', () => {
    const cols = groupByStatus([b('1', 'done'), b('2', 'to-read'), b('3', 'done')]);
    expect(cols.map((c) => [c.status, c.items.length])).toEqual([['inbox', 0], ['to-read', 1], ['done', 2], ['archived', 0]]);
  });
});
