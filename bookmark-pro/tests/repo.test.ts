import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../src/lib/db';
import { normalizeUrl } from '../src/lib/url';
import {
  buildFolderTree, createFolder, deleteBookmarks, deleteFolder, exportAll, folderPath, importBackup,
  importChromeTree, listBookmarks, listReminders, listTags, moveBookmarks, moveFolder, saveBookmark,
  setReminder, undoLast, updateBookmark, countDueReminders,
} from '../src/lib/repo';
import { REMINDER_PRESETS } from '../src/lib/reminders';

beforeEach(async () => {
  await Promise.all([db.bookmarks.clear(), db.folders.clear(), db.history.clear()]);
});

describe('normalizeUrl', () => {
  it('strips tracking params, fragments, www and trailing slash', () => {
    expect(normalizeUrl('https://www.Example.com/a/?utm_source=x&b=2&a=1#top')).toBe('https://example.com/a?a=1&b=2');
    expect(normalizeUrl('https://example.com/')).toBe('https://example.com');
  });
});

describe('saving', () => {
  it('lands in Inbox by default and detects duplicates', async () => {
    const a = await saveBookmark({ url: 'https://example.com/x?utm_campaign=1', title: 'X' });
    expect(a.bookmark.status).toBe('inbox');
    expect(a.bookmark.folderId).toBeNull();
    const b = await saveBookmark({ url: 'https://www.example.com/x#frag' });
    expect(b.duplicate).toBe(true);
    expect(await db.bookmarks.count()).toBe(1);
  });

  it('normalizes tags and sets to-read when saved into a folder', async () => {
    const f = await createFolder('AI');
    const { bookmark } = await saveBookmark({ url: 'https://a.com', folderId: f.id, tags: [' Interview Prep ', 'interview-prep'] });
    expect(bookmark.tags).toEqual(['interview-prep']);
    expect(bookmark.status).toBe('to-read');
  });
});

describe('undo', () => {
  it('reverts save, edit and delete in order', async () => {
    const { bookmark } = await saveBookmark({ url: 'https://a.com', title: 'A' });
    await updateBookmark(bookmark.id, { title: 'B' });
    await deleteBookmarks([bookmark.id]);
    expect(await db.bookmarks.count()).toBe(0);
    expect(await undoLast()).toBe('Delete 1 bookmark(s)');
    expect((await db.bookmarks.get(bookmark.id))?.title).toBe('B');
    await undoLast();
    expect((await db.bookmarks.get(bookmark.id))?.title).toBe('A');
    await undoLast();
    expect(await db.bookmarks.count()).toBe(0);
    expect(await undoLast()).toBeNull();
  });

  it('undoes a folder delete including moved children', async () => {
    const parent = await createFolder('P');
    const child = await createFolder('C', parent.id);
    const { bookmark } = await saveBookmark({ url: 'https://a.com', folderId: child.id });
    await deleteFolder(child.id);
    expect((await db.bookmarks.get(bookmark.id))?.folderId).toBe(parent.id);
    await undoLast();
    expect((await db.bookmarks.get(bookmark.id))?.folderId).toBe(child.id);
    expect(await db.folders.get(child.id)).toBeTruthy();
  });
});

describe('folders', () => {
  it('builds tree, paths and rejects cycles', async () => {
    const a = await createFolder('A');
    const b = await createFolder('B', a.id);
    const c = await createFolder('C', b.id);
    const folders = await db.folders.toArray();
    expect(buildFolderTree(folders)[0].children[0].children[0].id).toBe(c.id);
    expect(folderPath(folders, c.id)).toBe('A / B / C');
    expect(await moveFolder(a.id, c.id)).toBe(false);
    expect(await moveFolder(c.id, null)).toBe(true);
  });
});

describe('queries', () => {
  it('filters by folder, status, tag and searches text', async () => {
    const f = await createFolder('Dev');
    await saveBookmark({ url: 'https://a.com', title: 'React hooks guide', tags: ['react'], folderId: f.id });
    await saveBookmark({ url: 'https://b.com', title: 'Pasta recipe', tags: ['food'] });
    expect((await listBookmarks({ folderId: f.id })).length).toBe(1);
    expect((await listBookmarks({ folderId: null })).map((b) => b.title)).toEqual(['Pasta recipe']);
    expect((await listBookmarks({ status: 'inbox' })).length).toBe(1);
    expect((await listBookmarks({ tag: 'react' })).length).toBe(1);
    expect((await listBookmarks({ query: 'reac' }))[0].title).toBe('React hooks guide');
    expect((await listTags()).map((t) => t.tag).sort()).toEqual(['food', 'react']);
  });
});

describe('reminders', () => {
  it('lists soonest first and counts due', async () => {
    const now = Date.now();
    const a = (await saveBookmark({ url: 'https://a.com' })).bookmark;
    const b = (await saveBookmark({ url: 'https://b.com' })).bookmark;
    await setReminder(a.id, now + 86400_000);
    await setReminder(b.id, now - 1000);
    expect((await listReminders()).map((x) => x.id)).toEqual([b.id, a.id]);
    expect(await countDueReminders(now)).toBe(1);
  });

  it('presets are in the future', () => {
    const now = new Date('2026-12-13T20:00:00');
    for (const p of REMINDER_PRESETS) expect(p.at(now)).toBeGreaterThan(now.getTime());
  });
});

describe('import/export', () => {
  it('imports Chrome tree as-is, skipping duplicate URLs', async () => {
    const res = await importChromeTree([
      { title: '', children: [
        { title: 'Bookmarks bar', children: [
          { title: 'One', url: 'https://one.com/' },
          { title: 'Sub', children: [{ title: 'One again', url: 'https://one.com/#x' }, { title: 'Two', url: 'https://two.com' }] },
        ] },
        { title: 'Other bookmarks', children: [] },
      ] },
    ]);
    expect(res).toEqual({ bookmarks: 2, folders: 3, skipped: 1 });
    const folders = await db.folders.toArray();
    const two = (await db.bookmarks.toArray()).find((b) => b.title === 'Two')!;
    expect(folderPath(folders, two.folderId)).toBe('Bookmarks bar / Sub');
    await undoLast();
    expect(await db.bookmarks.count()).toBe(0);
  });

  it('round-trips a backup without duplicating', async () => {
    const f = await createFolder('F');
    await saveBookmark({ url: 'https://a.com', folderId: f.id });
    const file = await exportAll();
    const res = await importBackup(file);
    expect(res).toEqual({ bookmarks: 0, folders: 0, skipped: 1 });
    await moveBookmarks([(await db.bookmarks.toArray())[0].id], null);
    await expect(importBackup({ version: 2 } as never)).rejects.toThrow();
  });
});
