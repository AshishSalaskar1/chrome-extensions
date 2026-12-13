import { db } from '../db';
import { folderPath } from '../folders';
import { searchBookmarks } from '../search';
import type { Bookmark, Folder, Status } from '../types';
import { STATUSES } from '../types';
import type { ToolDef } from './llm';

const DAY = 86_400_000;
const MAX_ITEMS = 40;

export const TOOLS: ToolDef[] = [
  {
    type: 'function',
    function: {
      name: 'get_overview',
      description:
        "Snapshot of the user's whole library: totals per status, folders with counts, top tags, reminder counts and the longest-waiting unread items. Call this first for broad questions (what's pending, what needs attention, summarize my library).",
      parameters: { type: 'object', properties: {}, additionalProperties: false },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_bookmarks',
      description:
        'Find bookmarks. All filters are optional and combine with AND. Returns the total match count plus up to `limit` compact items.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Full-text search over title, URL, notes and tags.' },
          status: { type: 'string', enum: STATUSES, description: 'inbox = unsorted, to-read = queue, done, archived.' },
          pending: { type: 'boolean', description: "true = only status inbox or to-read (things the user hasn't dealt with)." },
          folder: { type: 'string', description: 'Folder name or path such as "Dev/React". Includes subfolders.' },
          tag: { type: 'string' },
          has_reminder: { type: 'boolean' },
          overdue: { type: 'boolean', description: 'true = reminder time already passed.' },
          older_than_days: { type: 'integer', description: 'Only items saved more than this many days ago.' },
          newer_than_days: { type: 'integer', description: 'Only items saved within this many days.' },
          sort: { type: 'string', enum: ['newest', 'oldest', 'reminder'], description: 'Default newest (or relevance when query is set).' },
          limit: { type: 'integer', description: `Max items to return, default 15, max ${MAX_ITEMS}.` },
        },
        additionalProperties: false,
      },
    },
  },
];

const ago = (ts: number, now: number) => {
  const d = Math.floor((now - ts) / DAY);
  return d <= 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`;
};

const reminderText = (ts: number | null, now: number) => {
  if (!ts) return null;
  const d = Math.round((ts - now) / DAY);
  const when = new Date(ts).toISOString().slice(0, 10);
  return ts <= now ? `overdue since ${when}` : d <= 0 ? `due today (${when})` : `due in ${d} days (${when})`;
};

const host = (url: string) => {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; }
};

function compact(b: Bookmark, folders: Folder[], now: number) {
  return {
    title: b.title,
    url: b.url,
    site: host(b.url),
    folder: b.folderId ? folderPath(folders, b.folderId) : 'Inbox (unfiled)',
    status: b.status,
    tags: b.tags,
    saved: ago(b.createdAt, now),
    reminder: reminderText(b.remindAt, now),
    notes: b.notes ? b.notes.slice(0, 200) : undefined,
  };
}

function folderIdsMatching(folders: Folder[], needle: string): Set<string> {
  const n = needle.trim().toLowerCase().replace(/\s*\/\s*/g, ' / ');
  const roots = folders.filter((f) => {
    const path = folderPath(folders, f.id).toLowerCase();
    return path === n || f.name.toLowerCase() === n || path.endsWith(` / ${n}`) || path.includes(n);
  });
  const out = new Set(roots.map((f) => f.id));
  for (let grew = true; grew; ) {
    grew = false;
    for (const f of folders) if (f.parentId && out.has(f.parentId) && !out.has(f.id)) { out.add(f.id); grew = true; }
  }
  return out;
}

async function overview(now: number) {
  const [items, folders] = await Promise.all([db.bookmarks.toArray(), db.folders.toArray()]);
  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, items.filter((b) => b.status === s).length]));
  const folderCounts = new Map<string | null, number>();
  const tagCounts = new Map<string, number>();
  for (const b of items) {
    folderCounts.set(b.folderId, (folderCounts.get(b.folderId) ?? 0) + 1);
    for (const t of b.tags) tagCounts.set(t, (tagCounts.get(t) ?? 0) + 1);
  }
  const withReminder = items.filter((b) => b.remindAt);
  const waiting = items.filter((b) => b.status === 'inbox' || b.status === 'to-read').sort((a, b) => a.createdAt - b.createdAt);
  return {
    today: new Date(now).toISOString().slice(0, 10),
    total: items.length,
    by_status: byStatus,
    unfiled: folderCounts.get(null) ?? 0,
    folders: folders
      .map((f) => ({ path: folderPath(folders, f.id), count: folderCounts.get(f.id) ?? 0 }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 40),
    top_tags: [...tagCounts].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([tag, count]) => ({ tag, count })),
    reminders: {
      overdue: withReminder.filter((b) => b.remindAt! <= now).length,
      upcoming: withReminder.filter((b) => b.remindAt! > now).length,
    },
    pending_older_than_30_days: waiting.filter((b) => now - b.createdAt > 30 * DAY).length,
    longest_waiting_pending: waiting.slice(0, 5).map((b) => compact(b, folders, now)),
  };
}

interface SearchArgs {
  query?: string;
  status?: Status;
  pending?: boolean;
  folder?: string;
  tag?: string;
  has_reminder?: boolean;
  overdue?: boolean;
  older_than_days?: number;
  newer_than_days?: number;
  sort?: 'newest' | 'oldest' | 'reminder';
  limit?: number;
}

async function search(a: SearchArgs, now: number) {
  const [all, folders] = await Promise.all([db.bookmarks.toArray(), db.folders.toArray()]);
  let items = all;
  if (a.status) items = items.filter((b) => b.status === a.status);
  if (a.pending) items = items.filter((b) => b.status === 'inbox' || b.status === 'to-read');
  if (a.folder) {
    const ids = folderIdsMatching(folders, a.folder);
    items = items.filter((b) => b.folderId && ids.has(b.folderId));
  }
  if (a.tag) {
    const t = a.tag.replace(/^#/, '').toLowerCase();
    items = items.filter((b) => b.tags.some((x) => x.toLowerCase() === t));
  }
  if (a.has_reminder) items = items.filter((b) => b.remindAt);
  if (a.overdue) items = items.filter((b) => b.remindAt && b.remindAt <= now);
  if (a.older_than_days != null) items = items.filter((b) => now - b.createdAt > a.older_than_days! * DAY);
  if (a.newer_than_days != null) items = items.filter((b) => now - b.createdAt <= a.newer_than_days! * DAY);
  if (a.query?.trim()) items = searchBookmarks(items, a.query);
  else if (a.sort === 'oldest') items = [...items].sort((x, y) => x.createdAt - y.createdAt);
  else if (a.sort === 'reminder') items = [...items].filter((b) => b.remindAt).sort((x, y) => x.remindAt! - y.remindAt!);
  else items = [...items].sort((x, y) => y.createdAt - x.createdAt);
  const limit = Math.min(Math.max(a.limit ?? 15, 1), MAX_ITEMS);
  return { total_matches: items.length, shown: Math.min(items.length, limit), items: items.slice(0, limit).map((b) => compact(b, folders, now)) };
}

/** Short human label for the tool-call chip in the UI. */
export function describeCall(name: string, args: Record<string, unknown>): string {
  if (name === 'get_overview') return 'Looked at your library';
  const bits: string[] = [];
  if (args.query) bits.push(`“${args.query}”`);
  if (args.pending) bits.push('pending');
  if (args.status) bits.push(String(args.status));
  if (args.folder) bits.push(`in ${args.folder}`);
  if (args.tag) bits.push(`#${String(args.tag).replace(/^#/, '')}`);
  if (args.overdue) bits.push('overdue');
  else if (args.has_reminder) bits.push('with reminders');
  if (args.older_than_days != null) bits.push(`older than ${args.older_than_days}d`);
  if (args.newer_than_days != null) bits.push(`last ${args.newer_than_days}d`);
  return `Searched ${bits.join(' ') || 'all bookmarks'}`;
}

export async function runTool(name: string, rawArgs: string, now = Date.now()): Promise<{ result: unknown; label: string; detail: string }> {
  let args: Record<string, unknown> = {};
  try {
    args = rawArgs.trim() ? JSON.parse(rawArgs) : {};
  } catch {
    return { result: { error: 'Arguments were not valid JSON.' }, label: `Tried ${name}`, detail: 'bad arguments' };
  }
  if (name === 'get_overview') {
    const r = await overview(now);
    return { result: r, label: describeCall(name, args), detail: `${r.total} bookmarks` };
  }
  if (name === 'search_bookmarks') {
    const r = await search(args as SearchArgs, now);
    return { result: r, label: describeCall(name, args), detail: `${r.total_matches} found` };
  }
  return { result: { error: `Unknown tool ${name}` }, label: `Unknown tool ${name}`, detail: '' };
}
