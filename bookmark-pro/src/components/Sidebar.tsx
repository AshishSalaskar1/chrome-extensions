import { useState, type ReactNode } from 'react';
import { EmojiPicker } from './EmojiPicker';
import {
  Bookmark as BookmarkIcon, BellRing, Check, ChevronRight, Columns3, Folder as FolderIcon, LayoutGrid, List as ListIcon, FolderOpen, FolderPlus, Plus, History, Inbox, Layers, Monitor, Moon,
  MoreHorizontal, Palette, Pencil, Smile, Sparkles, Sun, Trash2,
  MessageSquare,
} from 'lucide-react';
import type { Bookmark, Folder, FolderNode } from '@/lib/types';
import { createFolder, deleteFolder, moveBookmarks, moveFolder, renameFolder, setFolderColor, setFolderEmoji } from '@/lib/repo';
import { routeHref, type Route } from '@/lib/route';
import { useToast } from '@/lib/toast';
import { COLOR_COUNT, STATUS_META, cvar, folderIndex, tagStyle } from '@/lib/colors';
import { useTheme, type ThemePref } from '@/lib/theme';
import { VIEWS, type View } from '@/lib/view';
import { IconButton, InlineInput, Menu, MenuItem } from './ui';

export const DRAG_TYPE = 'application/x-bookmark-ids';

interface NodeProps {
  node: FolderNode;
  depth: number;
  route: Route;
  counts: Map<string | null, number>;
  expanded: Set<string>;
  toggle: (id: string, force?: boolean) => void;
}

function Node({ node, depth, route, counts, expanded, toggle }: NodeProps) {
  const [over, setOver] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [mode, setMode] = useState<'idle' | 'rename' | 'add'>('idle');
  const toast = useToast();
  const open = expanded.has(node.id);
  const active = route.name === 'folder' && route.id === node.id;
  const color = cvar(folderIndex(node));
  const Glyph = open && node.children.length > 0 ? FolderOpen : FolderIcon;

  async function onDrop(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setOver(false);
    const ids = e.dataTransfer.getData(DRAG_TYPE);
    const folderId = e.dataTransfer.getData('application/x-folder-id');
    if (ids) {
      await moveBookmarks(JSON.parse(ids), node.id);
      toast.show(`Moved to ${node.name}`);
    } else if (folderId && folderId !== node.id) {
      if (!(await moveFolder(folderId, node.id))) toast.show("Can't move a folder into itself", false);
      else toast.show(`Moved folder into ${node.name}`);
    }
  }

  return (
    <div>
      <div
        draggable={mode === 'idle'}
        onDragStart={(e) => e.dataTransfer.setData('application/x-folder-id', node.id)}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
        className={`group flex items-center rounded-lg pr-1 transition-colors ${active ? 'bg-brand-soft font-medium text-brand' : 'hover:bg-sunken'} ${over ? 'ring-2 ring-brand' : ''}`}
      >
        <button className="flex h-9 w-7 shrink-0 items-center justify-center text-muted" onClick={() => toggle(node.id)} aria-label={open ? 'Collapse' : 'Expand'}>
          {node.children.length > 0 && <ChevronRight size={16} className={`transition-transform duration-150 ${open ? 'rotate-90' : ''}`} />}
        </button>
        {mode === 'rename' ? (
          <div className="min-w-0 flex-1 py-1">
            <InlineInput initial={node.name} placeholder="Folder name" onSubmit={async (v) => { await renameFolder(node.id, v); setMode('idle'); }} onCancel={() => setMode('idle')} />
          </div>
        ) : (
          <a href={routeHref({ name: 'folder', id: node.id })} className="flex min-w-0 flex-1 items-center gap-2.5 py-2">
            {node.emoji ? (
              <span className="flex h-5 w-5 shrink-0 items-center justify-center text-[17px] leading-none">{node.emoji}</span>
            ) : <Glyph size={20} className="shrink-0" style={{ color, fill: `color-mix(in srgb, ${color} 28%, transparent)` }} />}
            <span className={`truncate ${active ? '' : 'text-ink'}`}>{node.name}</span>
          </a>
        )}
        {mode === 'idle' && (
          <>
            <span className={`px-2 font-mono text-xs tabular-nums group-focus-within:hidden group-hover:hidden ${active ? 'text-brand' : 'text-muted'}`}>{counts.get(node.id) || ''}</span>
            <span className="hidden items-center group-focus-within:flex group-hover:flex">
              <IconButton label="New subfolder" tone="brand" onClick={() => { setMode('add'); toggle(node.id, true); }}>
                <FolderPlus size={19} />
              </IconButton>
              <Menu
                trigger={(o, t) => <IconButton label="Folder options" active={o} onClick={() => { setConfirming(false); t(); }}><MoreHorizontal size={19} /></IconButton>}
                width="w-72"
              >
                {(close) => (
                  <>
                    <MenuItem icon={<Pencil size={17} />} onClick={() => { close(); setMode('rename'); }}>Rename</MenuItem>
                    <div className="px-3 pb-2 pt-1">
                      <div className="mb-1.5 flex items-center gap-2 text-xs text-muted"><Palette size={14} /> Color</div>
                      <div className="grid grid-cols-8 gap-1.5">
                        {Array.from({ length: COLOR_COUNT }, (_, i) => (
                          <button
                            key={i}
                            aria-label={`Color ${i + 1}`}
                            onClick={() => { void setFolderColor(node.id, i); close(); }}
                            className="flex h-5 w-5 items-center justify-center rounded-full transition-transform hover:scale-125"
                            style={{ background: cvar(i) }}
                          >
                            {folderIndex(node) === i && <Check size={12} className="text-white" strokeWidth={3} />}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="px-3 pb-2">
                      <div className="mb-1.5 flex items-center gap-2 text-xs text-muted"><Smile size={14} /> Icon</div>
                      <EmojiPicker current={node.emoji} onPick={(e) => { void setFolderEmoji(node.id, e); close(); }} onClear={() => { void setFolderEmoji(node.id, null); close(); }} />
                    </div>
                    <MenuItem
                      danger
                      icon={<Trash2 size={17} />}
                      hint={confirming ? 'Click again to confirm' : 'Contents move up one level'}
                      onClick={async () => {
                        if (!confirming) return setConfirming(true);
                        close();
                        setConfirming(false);
                        await deleteFolder(node.id);
                        toast.show(`Deleted ${node.name}`);
                      }}
                    >
                      {confirming ? `Delete “${node.name}”?` : 'Delete folder'}
                    </MenuItem>
                  </>
                )}
              </Menu>
            </span>
          </>
        )}
      </div>
      {mode === 'add' && (
        <div className="ml-[13px] border-l border-line py-1 pl-4 pr-1">
          <InlineInput
            placeholder="Subfolder name"
            onSubmit={async (v) => { await createFolder(v, node.id); toast.show(`Created ${v}`); setMode('idle'); }}
            onCancel={() => setMode('idle')}
          />
        </div>
      )}
      {open && node.children.length > 0 && (
        <div className="ml-[13px] border-l border-line pl-2">
          {node.children.map((c) => <Node key={c.id} node={c} depth={depth + 1} route={route} counts={counts} expanded={expanded} toggle={toggle} />)}
        </div>
      )}
    </div>
  );
}

interface Props {
  route: Route;
  tree: FolderNode[];
  folders: Folder[];
  bookmarks: Bookmark[];
  tags: { tag: string; count: number }[];
  dueCount: number;
  defaultView: View;
  onDefaultView: (v: View) => void;
}

const THEMES: { id: ThemePref; label: string; icon: ReactNode }[] = [
  { id: 'system', label: 'System', icon: <Monitor size={17} /> },
  { id: 'light', label: 'Light', icon: <Sun size={17} /> },
  { id: 'dark', label: 'Dark', icon: <Moon size={17} /> },
];

export function Sidebar({ route, tree, bookmarks, tags, dueCount, defaultView, onDefaultView }: Props) {
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(JSON.parse(localStorage.getItem('expanded') ?? '[]')));
  const [adding, setAdding] = useState(false);
  const toast = useToast();
  const { pref, setPref } = useTheme();
  const toggle = (id: string, force?: boolean) => {
    const next = new Set(expanded);
    if (force ?? !next.has(id)) next.add(id);
    else next.delete(id);
    setExpanded(next);
    localStorage.setItem('expanded', JSON.stringify([...next]));
  };

  const counts = new Map<string | null, number>();
  for (const b of bookmarks) counts.set(b.folderId, (counts.get(b.folderId) ?? 0) + 1);
  const inbox = bookmarks.filter((b) => b.status === 'inbox').length;

  const link = (r: Route, label: string, icon: ReactNode, hue: number, badge?: number, alert?: boolean, dot?: boolean) => {
    const active = route.name === r.name && (r.name !== 'status' || (route.name === 'status' && route.status === r.status));
    return (
      <a key={label} href={routeHref(r)} className={`flex h-9 items-center gap-3 rounded-lg px-3 transition-colors ${active ? 'bg-sunken font-medium' : 'text-muted hover:bg-sunken/60 hover:text-ink'}`}>
        <span className="flex h-6 w-6 items-center justify-center" style={dot ? { color: cvar(hue) } : undefined}>{icon}</span>
        <span className="flex-1">{label}</span>
        {badge ? <span className={`font-mono text-xs tabular-nums ${alert ? 'font-medium text-danger' : 'text-muted'}`}>{badge}</span> : null}
      </a>
    );
  };

  return (
    <aside className="flex h-full w-72 shrink-0 flex-col gap-5 overflow-y-auto border-r border-line bg-surface p-3">
      <div className="flex items-center gap-2 px-3">
        <BookmarkIcon size={22} className="text-brand" fill="currentColor" />
        <span className="text-lg font-semibold">Bookmark Pro</span>
      </div>

      <nav className="flex flex-col gap-0.5">
        {link({ name: 'today' }, 'Today', <Sparkles size={18} />, 1)}
        {link({ name: 'inbox' }, 'Inbox', <Inbox size={18} />, 0, inbox)}
        {link({ name: 'all' }, 'All bookmarks', <Layers size={18} />, 3, bookmarks.length)}
        {link({ name: 'reminders' }, 'Reminders', <BellRing size={18} />, 5, dueCount, true)}
        {link({ name: 'chat' }, 'Ask', <MessageSquare size={18} />, 2)}
        {link({ name: 'history' }, 'History & undo', <History size={18} />, 4)}
      </nav>

      <section>
        <div className="mb-1 flex items-center justify-between pl-3">
          <h2 className="text-sm font-medium text-muted">Folders</h2>
          <button
            onClick={() => setAdding(true)}
            className="flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-brand transition-colors hover:bg-brand-soft active:scale-95"
          >
            <Plus size={18} /> New
          </button>
        </div>
        {adding && (
          <div className="mb-2 px-1">
            <InlineInput placeholder="Folder name" onSubmit={async (v) => { await createFolder(v); toast.show(`Created ${v}`); setAdding(false); }} onCancel={() => setAdding(false)} />
          </div>
        )}
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={async (e) => {
            e.preventDefault();
            const ids = e.dataTransfer.getData(DRAG_TYPE);
            const folderId = e.dataTransfer.getData('application/x-folder-id');
            if (ids) { await moveBookmarks(JSON.parse(ids), null); toast.show('Moved to Inbox'); }
            else if (folderId) await moveFolder(folderId, null);
          }}
        >
          {tree.map((n) => <Node key={n.id} node={n} depth={0} route={route} counts={counts} expanded={expanded} toggle={toggle} />)}
          {tree.length === 0 && !adding && <div className="rounded-lg border border-dashed border-line px-3 py-4 text-sm text-muted">No folders yet. Create one to start organizing.</div>}
        </div>
      </section>

      <section>
        <h2 className="mb-1 px-3 text-sm font-medium text-muted">Status</h2>
        {(['to-read', 'done', 'archived'] as const).map((s) =>
          link({ name: 'status', status: s }, STATUS_META[s].label, <span className="h-2 w-2 rounded-full" style={{ background: STATUS_META[s].color }} />, 0, bookmarks.filter((b) => b.status === s).length),
        )}
      </section>

      {tags.length > 0 && (
        <section>
          <h2 className="mb-2 px-3 text-sm font-medium text-muted">Tags</h2>
          <div className="flex flex-wrap gap-1.5 px-1">
            {tags.slice(0, 40).map((t) => {
              const on = route.name === 'tag' && route.tag === t.tag;
              return (
                <a
                  key={t.tag}
                  href={routeHref({ name: 'tag', tag: t.tag })}
                  className={`rounded-full px-2 py-1 text-xs transition-colors ${on ? 'ring-2 ring-brand' : 'hover:brightness-95'}`}
                  style={tagStyle(t.tag)}
                >
                  #{t.tag} <span className="font-mono opacity-60">{t.count}</span>
                </a>
              );
            })}
          </div>
        </section>
      )}

      <div className="mt-auto flex flex-col gap-2">
      <div>
        <div className="mb-1 pl-3 text-sm font-medium text-muted">Default view</div>
        <div className="flex gap-1 rounded-lg bg-sunken p-1" role="group" aria-label="Default view">
          {VIEWS.map((v) => (
            <button
              key={v}
              aria-pressed={defaultView === v}
              onClick={() => onDefaultView(v)}
              className={`flex flex-1 items-center justify-center gap-2 rounded-md py-2 text-xs font-medium capitalize transition-colors ${defaultView === v ? 'bg-surface text-ink shadow-card' : 'text-muted hover:text-ink'}`}
            >
              {v === 'grid' ? <LayoutGrid size={17} /> : v === 'board' ? <Columns3 size={17} /> : <ListIcon size={17} />}
              {v}
            </button>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-between gap-1 rounded-lg bg-sunken p-1" role="group" aria-label="Theme">
        {THEMES.map((t) => (
          <button
            key={t.id}
            title={t.label}
            aria-label={`${t.label} theme`}
            aria-pressed={pref === t.id}
            onClick={() => setPref(t.id)}
            className={`flex flex-1 items-center justify-center gap-2 rounded-md py-2 text-xs font-medium transition-colors ${pref === t.id ? 'bg-surface text-ink shadow-card' : 'text-muted hover:text-ink'}`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>
      </div>
    </aside>
  );
}
