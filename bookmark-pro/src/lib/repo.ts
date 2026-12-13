import { db } from './db';
import { normalizeUrl } from './url';
import { searchBookmarks } from './search';
export { buildFolderTree, folderPath } from './folders';
import type {
  Bookmark,
  BookmarkFilter,
  ExportFile,
  Folder,
  FolderNode,
  HistoryEntry,
  HistoryOp,
  Status,
} from './types';

const HISTORY_LIMIT = 200;

const uid = () => crypto.randomUUID();

export function normalizeTags(tags: string[] = []): string[] {
  return [...new Set(tags.map((t) => t.trim().toLowerCase().replace(/\s+/g, '-')).filter(Boolean))];
}

/** Runs `fn` in one transaction and records before/after snapshots so the whole change can be undone. */
async function mutate<T>(label: string, fn: (ops: Ops) => Promise<T>): Promise<T> {
  return db.transaction('rw', db.bookmarks, db.folders, db.history, async () => {
    const ops: HistoryOp[] = [];
    const result = await fn(new Ops(ops));
    if (ops.length) {
      await db.history.add({ ts: Date.now(), label, ops });
      const extra = (await db.history.count()) - HISTORY_LIMIT;
      if (extra > 0) {
        const old = await db.history.orderBy('id').limit(extra).primaryKeys();
        await db.history.bulkDelete(old);
      }
    }
    return result;
  });
}

class Ops {
  constructor(private log: HistoryOp[]) {}

  async putBookmark(next: Bookmark) {
    const before = (await db.bookmarks.get(next.id)) ?? null;
    await db.bookmarks.put(next);
    this.log.push({ table: 'bookmarks', id: next.id, before, after: next });
  }
  async delBookmark(id: string) {
    const before = (await db.bookmarks.get(id)) ?? null;
    if (!before) return;
    await db.bookmarks.delete(id);
    this.log.push({ table: 'bookmarks', id, before, after: null });
  }
  async putFolder(next: Folder) {
    const before = (await db.folders.get(next.id)) ?? null;
    await db.folders.put(next);
    this.log.push({ table: 'folders', id: next.id, before, after: next });
  }
  async delFolder(id: string) {
    const before = (await db.folders.get(id)) ?? null;
    if (!before) return;
    await db.folders.delete(id);
    this.log.push({ table: 'folders', id, before, after: null });
  }
}

/* ---------- Bookmarks ---------- */

export interface SaveInput {
  url: string;
  title?: string;
  favicon?: string;
  folderId?: string | null;
  tags?: string[];
  status?: Status;
  notes?: string;
  remindAt?: number | null;
}

export interface SaveResult {
  bookmark: Bookmark;
  duplicate: boolean;
}

export async function findByUrl(url: string): Promise<Bookmark | undefined> {
  return db.bookmarks.where('normalizedUrl').equals(normalizeUrl(url)).first();
}

/** Saves a page. If the normalized URL already exists nothing is created and the existing one is returned. */
export async function saveBookmark(input: SaveInput): Promise<SaveResult> {
  const existing = await findByUrl(input.url);
  if (existing) return { bookmark: existing, duplicate: true };
  const now = Date.now();
  const folderId = input.folderId ?? null;
  const bookmark: Bookmark = {
    id: uid(),
    url: input.url,
    normalizedUrl: normalizeUrl(input.url),
    title: input.title?.trim() || input.url,
    favicon: input.favicon,
    folderId,
    tags: normalizeTags(input.tags),
    status: input.status ?? (folderId ? 'to-read' : 'inbox'),
    notes: input.notes,
    remindAt: input.remindAt ?? null,
    createdAt: now,
    updatedAt: now,
  };
  await mutate('Save bookmark', (o) => o.putBookmark(bookmark));
  return { bookmark, duplicate: false };
}

export type BookmarkPatch = Partial<Pick<Bookmark, 'title' | 'notes' | 'folderId' | 'status' | 'remindAt' | 'tags' | 'favicon'>>;

export async function updateBookmark(id: string, patch: BookmarkPatch, label = 'Edit bookmark'): Promise<Bookmark | undefined> {
  return mutate(label, async (o) => {
    const cur = await db.bookmarks.get(id);
    if (!cur) return undefined;
    const next: Bookmark = { ...cur, ...patch, updatedAt: Date.now() };
    if (patch.tags) next.tags = normalizeTags(patch.tags);
    await o.putBookmark(next);
    return next;
  });
}

export const moveBookmarks = (ids: string[], folderId: string | null) =>
  mutate(`Move ${ids.length} bookmark(s)`, async (o) => {
    for (const id of ids) {
      const cur = await db.bookmarks.get(id);
      if (!cur || cur.folderId === folderId) continue;
      const status = folderId ? (cur.status === 'inbox' ? 'to-read' : cur.status) : cur.status === 'to-read' ? 'inbox' : cur.status;
      await o.putBookmark({ ...cur, folderId, status, updatedAt: Date.now() });
    }
  });

export const deleteBookmarks = (ids: string[]) =>
  mutate(`Delete ${ids.length} bookmark(s)`, async (o) => {
    for (const id of ids) await o.delBookmark(id);
  });

export const setStatus = (id: string, status: Status) => updateBookmark(id, { status }, 'Change status');

export const setReminder = (id: string, remindAt: number | null) =>
  updateBookmark(id, { remindAt }, remindAt ? 'Set reminder' : 'Clear reminder');

export const addTag = async (id: string, tag: string) => {
  const cur = await db.bookmarks.get(id);
  if (cur) await updateBookmark(id, { tags: [...cur.tags, tag] }, 'Add tag');
};

export const removeTag = async (id: string, tag: string) => {
  const cur = await db.bookmarks.get(id);
  if (cur) await updateBookmark(id, { tags: cur.tags.filter((t) => t !== tag) }, 'Remove tag');
};

export async function listBookmarks(filter: BookmarkFilter = {}): Promise<Bookmark[]> {
  let items = await db.bookmarks.toArray();
  const { folderId = 'all', status, tag, query } = filter;
  if (folderId !== 'all') items = items.filter((b) => b.folderId === folderId);
  if (status) items = items.filter((b) => b.status === status);
  if (tag) items = items.filter((b) => b.tags.includes(tag));
  if (query?.trim()) return searchBookmarks(items, query);
  return items.sort((a, b) => b.createdAt - a.createdAt);
}

export async function listTags(): Promise<{ tag: string; count: number }[]> {
  const counts = new Map<string, number>();
  for (const b of await db.bookmarks.toArray()) for (const t of b.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts].map(([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

/* ---------- Reminders ---------- */

/** Bookmarks with a reminder, soonest first (overdue ones come first). */
export async function listReminders(): Promise<Bookmark[]> {
  const items = await db.bookmarks.where('remindAt').above(0).toArray();
  return items.filter((b) => b.remindAt).sort((a, b) => a.remindAt! - b.remindAt!);
}

export async function countDueReminders(now = Date.now()): Promise<number> {
  return db.bookmarks.where('remindAt').between(1, now, true, true).count();
}

export async function dueReminders(now = Date.now()): Promise<Bookmark[]> {
  return db.bookmarks.where('remindAt').between(1, now, true, true).toArray();
}

/* ---------- Folders ---------- */

export async function createFolder(name: string, parentId: string | null = null): Promise<Folder> {
  const siblings = (await db.folders.toArray()).filter((f) => f.parentId === parentId).length;
  const folder: Folder = { id: uid(), name: name.trim() || 'Untitled', parentId, order: siblings, createdAt: Date.now() };
  await mutate('Create folder', (o) => o.putFolder(folder));
  return folder;
}

/** Finds or creates a nested folder from a path like "Dev/React". Returns the leaf and how many folders were created. */
export async function ensureFolderPath(path: string): Promise<{ folder: Folder | null; created: number }> {
  const parts = path.split('/').map((s) => s.trim()).filter(Boolean);
  const all = await db.folders.toArray();
  let parent: string | null = null;
  let folder: Folder | null = null;
  let created = 0;
  for (const name of parts) {
    let next: Folder | undefined = all.find((f) => f.parentId === parent && f.name.toLowerCase() === name.toLowerCase());
    if (!next) {
      next = await createFolder(name, parent);
      all.push(next);
      created++;
    }
    folder = next;
    parent = next.id;
  }
  return { folder, created };
}

export async function renameFolder(id: string, name: string) {
  await mutate('Rename folder', async (o) => {
    const cur = await db.folders.get(id);
    if (cur && name.trim()) await o.putFolder({ ...cur, name: name.trim() });
  });
}

export async function setFolderColor(id: string, color: number) {
  await mutate('Change folder color', async (o) => {
    const cur = await db.folders.get(id);
    if (cur) await o.putFolder({ ...cur, color });
  });
}

export async function setFolderEmoji(id: string, emoji: string | null) {
  await mutate('Change folder icon', async (o) => {
    const cur = await db.folders.get(id);
    if (!cur) return;
    const { emoji: _old, ...rest } = cur;
    await o.putFolder(emoji ? { ...rest, emoji } : rest);
  });
}

async function isDescendant(candidateId: string | null, ancestorId: string): Promise<boolean> {
  let cur = candidateId;
  while (cur) {
    if (cur === ancestorId) return true;
    cur = (await db.folders.get(cur))?.parentId ?? null;
  }
  return false;
}

/** Returns false when the move would put a folder inside itself or its own descendant. */
export async function moveFolder(id: string, parentId: string | null): Promise<boolean> {
  if (await isDescendant(parentId, id)) return false;
  await mutate('Move folder', async (o) => {
    const cur = await db.folders.get(id);
    if (cur && cur.parentId !== parentId) await o.putFolder({ ...cur, parentId });
  });
  return true;
}

/** Deleting a folder never deletes content: subfolders and bookmarks move up to its parent. */
export async function deleteFolder(id: string) {
  await mutate('Delete folder', async (o) => {
    const cur = await db.folders.get(id);
    if (!cur) return;
    for (const f of await db.folders.where('parentId').equals(id).toArray()) await o.putFolder({ ...f, parentId: cur.parentId });
    for (const b of await db.bookmarks.where('folderId').equals(id).toArray()) {
      await o.putBookmark({ ...b, folderId: cur.parentId, updatedAt: Date.now() });
    }
    await o.delFolder(id);
  });
}

/* ---------- Undo ---------- */

export const listHistory = (limit = 50): Promise<HistoryEntry[]> => db.history.orderBy('id').reverse().limit(limit).toArray();

/** Reverts the most recent change. Returns its label, or null if there is nothing to undo. */
export async function undoLast(): Promise<string | null> {
  return db.transaction('rw', db.bookmarks, db.folders, db.history, async () => {
    const last = await db.history.orderBy('id').last();
    if (!last) return null;
    for (const op of [...last.ops].reverse()) {
      const table = op.table === 'bookmarks' ? db.bookmarks : db.folders;
      if (op.before) await (table as typeof db.bookmarks).put(op.before as Bookmark);
      else await table.delete(op.id);
    }
    await db.history.delete(last.id!);
    return last.label;
  });
}

/* ---------- Import / Export ---------- */

export async function exportAll(): Promise<ExportFile> {
  return { version: 1, exportedAt: Date.now(), bookmarks: await db.bookmarks.toArray(), folders: await db.folders.toArray() };
}

/** Merges a backup file into the store. Existing ids/URLs are kept as-is. Undoable. */
export async function importBackup(file: ExportFile): Promise<{ bookmarks: number; folders: number; skipped: number }> {
  if (file?.version !== 1 || !Array.isArray(file.bookmarks) || !Array.isArray(file.folders)) throw new Error('Not a Bookmark Pro backup file');
  return mutate('Import backup', async (o) => {
    let bookmarks = 0, folders = 0, skipped = 0;
    for (const f of file.folders) {
      if (await db.folders.get(f.id)) continue;
      await o.putFolder(f);
      folders++;
    }
    for (const b of file.bookmarks) {
      if ((await db.bookmarks.get(b.id)) || (await findByUrl(b.url))) { skipped++; continue; }
      await o.putBookmark({ ...b, normalizedUrl: normalizeUrl(b.url), tags: normalizeTags(b.tags) });
      bookmarks++;
    }
    return { bookmarks, folders, skipped };
  });
}

export interface ChromeNode {
  id?: string;
  title: string;
  url?: string;
  dateAdded?: number;
  children?: ChromeNode[];
}

/** Plain, as-is copy of the Chrome bookmark tree (no AI, no reorganizing). URL duplicates are skipped. */
export async function importChromeTree(roots: ChromeNode[]): Promise<{ bookmarks: number; folders: number; skipped: number }> {
  return mutate('Import Chrome bookmarks', async (o) => {
    let bookmarks = 0, folders = 0, skipped = 0;
    const seen = new Set((await db.bookmarks.toArray()).map((b) => b.normalizedUrl));
    const walk = async (nodes: ChromeNode[], parentId: string | null) => {
      for (const [i, n] of nodes.entries()) {
        if (n.children) {
          if (!n.children.length && !n.title) continue;
          const folder: Folder = { id: uid(), name: n.title || 'Untitled', parentId, order: i, createdAt: n.dateAdded ?? Date.now() };
          await o.putFolder(folder);
          folders++;
          await walk(n.children, folder.id);
        } else if (n.url && /^https?:/i.test(n.url)) {
          const normalizedUrl = normalizeUrl(n.url);
          if (seen.has(normalizedUrl)) { skipped++; continue; }
          seen.add(normalizedUrl);
          const t = n.dateAdded ?? Date.now();
          await o.putBookmark({
            id: uid(), url: n.url, normalizedUrl, title: n.title || n.url, folderId: parentId, tags: [],
            status: 'done', remindAt: null, createdAt: t, updatedAt: t,
          });
          bookmarks++;
        }
      }
    };
    // The synthetic Chrome root has no title; walk its children (Bookmarks bar, Other bookmarks, ...).
    await walk(roots.length === 1 && !roots[0].title && roots[0].children ? roots[0].children : roots, null);
    return { bookmarks, folders, skipped };
  });
}
