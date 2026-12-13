import { StrictMode, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { useLiveQuery } from 'dexie-react-hooks';
import { Columns3, LayoutGrid, List as ListIcon, Menu as MenuIcon, Search, Trash2, X, Tag as TagIcon } from 'lucide-react';
import './style.css';
import { db } from '@/lib/db';
import {
  addTag, deleteBookmarks, listBookmarks, listHistory, listReminders, listTags, moveBookmarks, undoLast, updateBookmark,
} from '@/lib/repo';
import { buildFolderTree, folderPath } from '@/lib/folders';
import { pickResurface } from '@/lib/resurface';
import { routeHref, useRoute, type Route } from '@/lib/route';
import { useToast } from '@/lib/toast';
import { STATUS_META, STATUS_OPTIONS } from '@/lib/colors';
import { type Bookmark, type BookmarkFilter } from '@/lib/types';
import { Sidebar } from '@/components/Sidebar';
import { BookmarkCard } from '@/components/BookmarkCard';
import { EditDialog } from '@/components/EditDialog';
import { RemindersView, Empty } from '@/components/RemindersView';
import { HistoryView } from '@/components/HistoryView';
import { DataMenu } from '@/components/DataMenu';
import { Board } from '@/components/Board';
import { ListView } from '@/components/ListView';
import { loadDefaultView, loadPageViews, saveDefaultView, savePageViews, type View } from '@/lib/view';
import { IconButton, Menu, Select } from '@/components/ui';
import { cvar, folderIndex } from '@/lib/colors';
import { cachedTheme, resolveTheme, useTheme } from '@/lib/theme';

document.documentElement.dataset.theme = resolveTheme(cachedTheme());

import { ChatView } from '@/components/ChatView';

function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="rounded border border-line bg-surface px-1.5 font-mono text-xs text-ink">{children}</kbd>;
}

/** Routes that can switch views; each page remembers its own choice. */
const viewKeyOf = (r: Route): string | null => {
  switch (r.name) {
    case 'folder': return r.id;
    case 'today': case 'inbox': case 'all': case 'search': return r.name;
    case 'tag': return `tag:${r.tag}`;
    default: return null;
  }
};

function App() {
  const route = useRoute();
  const toast = useToast();
  const { resolved } = useTheme();
  const [navOpen, setNavOpen] = useState(false);
  useEffect(() => { document.documentElement.dataset.theme = resolved; }, [resolved]);
  useEffect(() => setNavOpen(false), [route]);
  const searchRef = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState<Bookmark | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [now, setNow] = useState(Date.now());
  const [defaultView, setDefaultView] = useState<View>(loadDefaultView);
  const [pageViews, setPageViews] = useState(loadPageViews);
  const viewKey = viewKeyOf(route);
  const view: View = viewKey ? pageViews[viewKey] ?? defaultView : 'grid';
  const pickDefault = (v: View) => { setDefaultView(v); saveDefaultView(v); };
  const pickView = (v: View) => {
    if (!viewKey) return;
    const next = { ...pageViews, [viewKey]: v };
    setPageViews(next);
    savePageViews(next);
  };

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  const allBookmarks = useLiveQuery(() => db.bookmarks.toArray(), [], [] as Bookmark[]);
  const folders = useLiveQuery(() => db.folders.toArray(), [], []);
  const tags = useLiveQuery(() => listTags(), [], []);
  const reminders = useLiveQuery(() => listReminders(), [], [] as Bookmark[]);
  const history = useLiveQuery(() => listHistory(), [], []);
  const tree = useMemo(() => buildFolderTree(folders), [folders]);
  const dueCount = reminders.filter((b) => b.remindAt! <= now).length;

  const filter = useMemo<BookmarkFilter | null>(() => {
    switch (route.name) {
      case 'all': return {};
      case 'inbox': return { status: 'inbox' };
      case 'folder': return { folderId: route.id };
      case 'status': return { status: route.status };
      case 'tag': return { tag: route.tag };
      case 'search': return { query: route.query };
      default: return null;
    }
  }, [route]);

  const items = useLiveQuery(() => (filter ? listBookmarks(filter) : Promise.resolve([] as Bookmark[])), [JSON.stringify(filter)], [] as Bookmark[]);

  useEffect(() => setSelected(new Set()), [route]);

  useEffect(() => {
    const onKey = async (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const typing = /INPUT|TEXTAREA|SELECT/.test(t.tagName);
      if (e.key === '/' && !typing) { e.preventDefault(); searchRef.current?.focus(); }
      else if (e.key === 'z' && (e.ctrlKey || e.metaKey) && !typing) {
        e.preventDefault();
        const label = await undoLast();
        if (label) useToast.getState().show(`Undid: ${label}`, false);
      } else if (e.key === 'Escape') { setSelected(new Set()); (document.activeElement as HTMLElement)?.blur(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const toggleSelect = (id: string) => setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const selectionIds = [...selected];

  const title = (() => {
    switch (route.name) {
      case 'today': return 'Today';
      case 'inbox': return 'Inbox';
      case 'all': return 'All bookmarks';
      case 'reminders': return 'Reminders';
      case 'history': return 'History / Undo';
      case 'chat': return 'Ask your bookmarks';
      case 'folder': return folderPath(folders, route.id) || 'Folder';
      case 'status': return route.status[0].toUpperCase() + route.status.slice(1);
      case 'tag': return `#${route.tag}`;
      case 'search': return `Search: ${route.query}`;
    }
  })();

  const grid = (list: Bookmark[], reasons?: Map<string, string>) =>
    list.length === 0 ? (
      <Empty>{route.name === 'inbox' ? 'Inbox is empty' : <>Nothing here yet. Press <Kbd>Ctrl</Kbd> <Kbd>Shift</Kbd> <Kbd>S</Kbd> on any page to save it</>}</Empty>
    ) : view === 'list' ? (
      <ListView items={list} folders={folders} selected={selected} onSelect={toggleSelect} onEdit={setEditing} reasons={reasons} />
    ) : (
      <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}>
        {list.map((b) => (
          <BookmarkCard key={b.id} bookmark={b} folders={folders} selected={selected.has(b.id)} onSelect={toggleSelect} onEdit={setEditing} selectionIds={selectionIds} reason={reasons?.get(b.id)} />
        ))}
      </div>
    );

  function body() {
    if (route.name === 'reminders') return <RemindersView items={reminders} folders={folders} />;
    if (route.name === 'history') return <HistoryView entries={history} />;
    if (route.name === 'chat') return <ChatView />;
    if (view === 'board' && route.name === 'today') return <div className="h-full"><Board items={allBookmarks} folders={folders} onEdit={setEditing} /></div>;
    if (view === 'board' && route.name === 'inbox') return <div className="h-full"><Board items={allBookmarks.filter((b) => b.folderId === null)} folders={folders} onEdit={setEditing} /></div>;
    if (route.name === 'today') {
      const picks = pickResurface(allBookmarks, now);
      const recent = [...allBookmarks].sort((a, b) => b.createdAt - a.createdAt).slice(0, 12);
      return (
        <div className="flex flex-col gap-6">
          <section>
            <h2 className="mb-3 text-base font-semibold">To revisit</h2>
            {picks.length ? grid(picks.map((p) => p.bookmark), new Map(picks.map((p) => [p.bookmark.id, p.reason]))) : <Empty>You’re all caught up.</Empty>}
          </section>
          {recent.length > 0 && <section><h2 className="mb-3 text-base font-semibold">Recently saved</h2>{grid(recent)}</section>}
        </div>
      );
    }
    const subfolders = route.name === 'folder' ? folders.filter((f) => f.parentId === route.id) : [];
    return (
      <div className={`flex flex-col gap-4 ${view === 'board' ? 'h-full' : ''}`}>
        {subfolders.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {subfolders.map((f) => <a key={f.id} href={routeHref({ name: 'folder', id: f.id })} className="inline-flex items-center gap-3 rounded-lg border border-line bg-surface px-3 py-2 text-sm font-medium transition-colors hover:bg-sunken"><span className="h-4 w-1 rounded-full" style={{ background: cvar(folderIndex(f)) }} /> {f.name}</a>)}
          </div>
        )}
        {view === 'board' ? <div className="min-h-0 flex-1"><Board items={items} folders={folders} onEdit={setEditing} /></div> : grid(items)}
      </div>
    );
  }

  const bar = 'h-9 rounded-lg border border-line bg-surface px-3 text-sm font-medium transition-colors hover:bg-sunken';
  const currentFolder = route.name === 'folder' ? folders.find((f) => f.id === route.id) : undefined;
  const sortedFolders = folders.map((f) => ({ id: f.id, path: folderPath(folders, f.id) })).sort((a, b) => a.path.localeCompare(b.path));

  return (
    <div className="flex h-screen">
      {navOpen && <div className="anim-fade fixed inset-0 z-30 bg-ink/40 lg:hidden" onClick={() => setNavOpen(false)} />}
      <div className={`fixed inset-y-0 left-0 z-40 transition-transform duration-200 lg:static lg:[translate:none] ${navOpen ? '[translate:none]' : '-translate-x-full'}`}>
        <Sidebar route={route} tree={tree} folders={folders} bookmarks={allBookmarks} tags={tags} dueCount={dueCount} defaultView={defaultView} onDefaultView={pickDefault} />
      </div>
      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center gap-3 border-b border-line bg-surface px-5 py-3">
          <IconButton label="Open menu" size="lg" className="lg:hidden" onClick={() => setNavOpen(true)}><MenuIcon size={22} /></IconButton>
          <h1 className="flex min-w-0 flex-1 items-center gap-3 truncate text-xl font-semibold">
            {currentFolder && <span className="h-6 w-1 shrink-0 rounded-full" style={{ background: cvar(folderIndex(currentFolder)) }} />}
            {route.name === 'tag' && <TagIcon size={22} className="shrink-0 text-brand" />}
            <span className="truncate">{title}</span>
          </h1>
          {viewKey && (
            <div className="flex rounded-lg bg-sunken p-1" role="group" aria-label="View">
              {([['grid', 'Grid', <LayoutGrid size={17} key="g" />], ['board', 'Board', <Columns3 size={17} key="b" />], ['list', 'List', <ListIcon size={17} key="l" />]] as const).map(([v, label, icon]) => (
                <button
                  key={label}
                  aria-pressed={view === v}
                  onClick={() => pickView(v)}
                  className={`flex items-center gap-2 rounded-md px-3 py-1 text-sm font-medium transition-colors ${view === v ? 'bg-surface text-ink shadow-card' : 'text-muted hover:text-ink'}`}
                >
                  {icon}{label}
                </button>
              ))}
            </div>
          )}
          <label className="relative">
            <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              ref={searchRef}
              value={route.name === 'search' ? route.query : ''}
              placeholder="Search bookmarks  ( / )"
              aria-label="Search"
              className="h-10 w-72 rounded-lg border border-line bg-sunken pl-10 pr-3 text-sm outline-none transition-colors placeholder:text-muted focus:border-brand focus:bg-surface max-md:w-full"
              onChange={(e) => {
                const q = e.target.value;
                history_replace(q ? routeHref({ name: 'search', query: q }) : '#/all');
              }}
            />
          </label>
          <DataMenu />
        </header>

        {selected.size > 0 && (
          <div className="anim-grow relative z-20 flex flex-wrap items-center gap-2 border-b border-line bg-sunken px-5 py-2 text-sm">
            <strong className="mr-2 font-medium">{selected.size} selected</strong>
            <Select
              variant="button"
              label="Move to"
              placeholder="Move to…"
              value={null}
              options={[{ value: '__inbox', label: 'Inbox (unsorted)' }, ...sortedFolders.map((f) => ({ value: f.id, label: f.path }))]}
              onChange={async (v) => { await moveBookmarks(selectionIds, v === '__inbox' ? null : v); toast.show(`Moved ${selected.size}`); setSelected(new Set()); }}
            />
            <Select
              variant="button"
              label="Set status"
              placeholder="Set status…"
              value={null}
              options={STATUS_OPTIONS}
              onChange={async (s) => { for (const id of selectionIds) await updateBookmark(id, { status: s }, 'Change status'); toast.show(`Set ${selected.size} to ${STATUS_META[s].label}`); setSelected(new Set()); }}
            />
            <Menu
              align="left"
              width="w-64"
              trigger={(open, toggle) => <button className={`${bar} inline-flex items-center gap-2 ${open ? 'border-brand' : ''}`} onClick={toggle}><TagIcon size={16} /> Add tag</button>}
            >
              {(close) => (
                <form
                  className="flex gap-1.5 p-1"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const t = String(new FormData(e.currentTarget).get('tag') ?? '').trim();
                    if (!t) return;
                    close();
                    for (const id of selectionIds) await addTag(id, t);
                    toast.show(`Tagged ${selected.size}`);
                    setSelected(new Set());
                  }}
                >
                  <input name="tag" autoFocus placeholder="Tag name" className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-sunken px-3 text-sm outline-none focus:border-brand" />
                  <button className="h-9 rounded-lg bg-brand px-3 text-sm font-medium text-brand-ink">Add</button>
                </form>
              )}
            </Menu>
            <button className={`${bar} inline-flex items-center gap-1.5 text-danger`} onClick={async () => { await deleteBookmarks(selectionIds); toast.show(`Deleted ${selected.size}`); setSelected(new Set()); }}><Trash2 size={16} /> Delete</button>
            <IconButton label="Clear selection (Esc)" className="ml-auto" onClick={() => setSelected(new Set())}><X size={19} /></IconButton>
          </div>
        )}

        <div className="anim-enter flex-1 overflow-y-auto p-4 lg:p-5">{body()}</div>
      </main>

      {editing && <EditDialog key={editing.id} bookmark={editing} folders={folders} onClose={() => setEditing(null)} />}
      <Toast />
    </div>
  );
}

function history_replace(hash: string) {
  history.replaceState(null, '', hash);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}

function Toast() {
  const { message, undoable, hide } = useToast();
  if (!message) return null;
  return (
    <div key={message} className="anim-toast fixed bottom-6 left-1/2 z-50 flex items-center gap-4 rounded-lg bg-ink px-4 py-3 text-sm font-medium text-canvas shadow-pop">
      <span>{message}</span>
      {undoable && <button className="rounded-md px-2 py-1 font-medium underline underline-offset-4 hover:bg-canvas/15" onClick={async () => { await undoLast(); hide(); }}>Undo</button>}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
