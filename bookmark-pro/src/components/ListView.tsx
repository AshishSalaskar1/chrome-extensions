import { BellRing, Clock, Pencil, Trash2 } from 'lucide-react';
import type { Bookmark, Folder } from '@/lib/types';
import { deleteBookmarks, setReminder, setStatus } from '@/lib/repo';
import { describeReminder } from '@/lib/reminders';
import { routeHref } from '@/lib/route';
import { folderPath } from '@/lib/folders';
import { useToast } from '@/lib/toast';
import { STATUS_OPTIONS, cvar, folderIndex, tagStyle } from '@/lib/colors';
import { ReminderMenu } from './ReminderMenu';
import { IconButton, Select } from './ui';
import { DRAG_TYPE } from './Sidebar';

interface Props {
  items: Bookmark[];
  folders: Folder[];
  selected: Set<string>;
  onSelect: (id: string) => void;
  onEdit: (b: Bookmark) => void;
  reasons?: Map<string, string>;
}

const host = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; } };
const when = (ts: number) => new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

/** Compact single-line rows, one per bookmark. */
export function ListView({ items, folders, selected, onSelect, onEdit, reasons }: Props) {
  const toast = useToast();
  return (
    <ul className="rounded-xl border border-line bg-surface">
      {items.map((b) => {
        const folder = b.folderId ? folders.find((f) => f.id === b.folderId) : undefined;
        const on = selected.has(b.id);
        const overdue = b.remindAt && b.remindAt <= Date.now();
        return (
          <li
            key={b.id}
            draggable
            onDragStart={(e) => e.dataTransfer.setData(DRAG_TYPE, JSON.stringify(on ? [...selected] : [b.id]))}
            className={`group relative flex h-12 items-center gap-3 border-b border-line pl-4 pr-2 text-sm last:border-b-0 transition-colors ${on ? 'bg-brand-soft' : 'hover:bg-sunken'}`}
          >
            {folder && <span className="absolute inset-y-2 left-0 w-1 rounded-r-full" style={{ background: cvar(folderIndex(folder)) }} />}
            <input type="checkbox" checked={on} onChange={() => onSelect(b.id)} className="cb shrink-0" aria-label="Select" />
            <span className="shrink-0"><Select variant="chip" label="Status" value={b.status} options={STATUS_OPTIONS} onChange={(v) => setStatus(b.id, v)} /></span>
            {b.favicon ? <img src={b.favicon} alt="" className="h-5 w-5 shrink-0 rounded" onError={(e) => (e.currentTarget.style.display = 'none')} /> : <span className="h-5 w-5 shrink-0 rounded bg-sunken" />}
            <a href={b.url} target="_blank" rel="noreferrer" className="flex min-w-0 flex-1 items-baseline gap-3 hover:text-brand">
              <span className="max-w-[45%] shrink-0 truncate font-medium">{b.title}</span>
              <span className="truncate text-muted">{reasons?.get(b.id) ?? `${host(b.url)}${folder ? ` · ${folderPath(folders, folder.id)}` : ''}`}</span>
            </a>
            <span className="hidden shrink-0 items-center gap-1.5 lg:flex">
              {b.tags.slice(0, 3).map((t) => <a key={t} href={routeHref({ name: 'tag', tag: t })} className="rounded-full px-2 py-0.5 text-xs" style={tagStyle(t)}>#{t}</a>)}
              {b.tags.length > 3 && <span className="text-xs text-muted">+{b.tags.length - 3}</span>}
            </span>
            {b.remindAt && (
              <span className={`inline-flex shrink-0 items-center gap-1 text-xs ${overdue ? 'font-medium text-danger' : 'text-muted'}`}><Clock size={13} /> {describeReminder(b.remindAt)}</span>
            )}
            <span className="w-14 shrink-0 text-right font-mono text-xs text-muted group-focus-within:hidden group-hover:hidden">{when(b.createdAt)}</span>
            <span className="hidden shrink-0 items-center justify-end group-focus-within:flex group-hover:flex">
              <ReminderMenu hasReminder={!!b.remindAt} onPick={(ts) => { void setReminder(b.id, ts); toast.show(ts ? 'Reminder set' : 'Reminder cleared'); }}>
                <BellRing size={18} />
              </ReminderMenu>
              <IconButton label="Edit" onClick={() => onEdit(b)}><Pencil size={18} /></IconButton>
              <IconButton label="Delete" tone="danger" onClick={async () => { await deleteBookmarks([b.id]); toast.show('Deleted 1 bookmark'); }}><Trash2 size={18} /></IconButton>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
