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
  bookmark: Bookmark;
  folders: Folder[];
  selected: boolean;
  onSelect: (id: string, additive: boolean) => void;
  onEdit: (b: Bookmark) => void;
  selectionIds: string[];
  reason?: string;
}

const host = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; } };

export function BookmarkCard({ bookmark: b, folders, selected, onSelect, onEdit, selectionIds, reason }: Props) {
  const toast = useToast();
  const overdue = b.remindAt && b.remindAt <= Date.now();
  const ids = selected ? selectionIds : [b.id];
  const folder = b.folderId ? folders.find((f) => f.id === b.folderId) : undefined;
  const accent = folder ? cvar(folderIndex(folder)) : null;

  return (
    <article
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData(DRAG_TYPE, JSON.stringify(ids));
      }}
      onClick={(e) => (e.metaKey || e.ctrlKey || e.shiftKey) && onSelect(b.id, true)}
      className={`group relative flex flex-col gap-2 rounded-xl border bg-surface py-3 pl-4 pr-3 shadow-card transition-colors hover:border-muted/50 ${selected ? 'border-brand ring-2 ring-brand/30' : 'border-line'}`}
    >
      {accent && <span className="absolute inset-y-3 left-0 w-1 rounded-r-full" style={{ background: accent }} />}
      <div className="flex items-start gap-2.5">
        <input type="checkbox" checked={selected} onChange={() => onSelect(b.id, true)} className="cb mt-0.5" aria-label="Select" />
        {b.favicon ? <img src={b.favicon} alt="" className="mt-0.5 h-[18px] w-[18px] shrink-0 rounded" onError={(e) => (e.currentTarget.style.display = 'none')} /> : <span className="mt-0.5 h-[18px] w-[18px] shrink-0 rounded bg-sunken" />}
        <div className="min-w-0 flex-1">
          <a href={b.url} target="_blank" rel="noreferrer" className="line-clamp-2 font-medium leading-snug hover:text-brand">{b.title}</a>
          <div className="truncate text-xs text-muted">{host(b.url)}{folder ? ` · ${folderPath(folders, folder.id)}` : ''}</div>
        </div>
      </div>

      {reason && <div className="text-xs font-medium text-muted">{reason}</div>}
      {b.notes && <p className="line-clamp-2 text-sm text-muted">{b.notes}</p>}

      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
        <Select variant="chip" label="Status" value={b.status} options={STATUS_OPTIONS} onChange={(v) => setStatus(b.id, v)} />
        {b.remindAt && (
          <span className={`inline-flex items-center gap-1 text-xs ${overdue ? 'font-medium text-danger' : 'text-muted'}`}>
            <Clock size={13} /> {describeReminder(b.remindAt)}
          </span>
        )}
        {b.tags.map((t) => <a key={t} href={routeHref({ name: 'tag', tag: t })} className="rounded-full px-2 py-0.5 text-xs" style={tagStyle(t)}>#{t}</a>)}
      </div>

      <span className="absolute right-2 top-2 flex items-center rounded-lg border border-line bg-surface opacity-0 shadow-card transition-opacity focus-within:opacity-100 group-hover:opacity-100">
        <ReminderMenu hasReminder={!!b.remindAt} onPick={(ts) => { void setReminder(b.id, ts); toast.show(ts ? 'Reminder set' : 'Reminder cleared'); }}>
          <BellRing size={18} />
        </ReminderMenu>
        <IconButton label="Edit" onClick={() => onEdit(b)}><Pencil size={18} /></IconButton>
        <IconButton label="Delete" tone="danger" onClick={async () => { await deleteBookmarks([b.id]); toast.show('Deleted 1 bookmark'); }}><Trash2 size={18} /></IconButton>
      </span>
    </article>
  );
}
