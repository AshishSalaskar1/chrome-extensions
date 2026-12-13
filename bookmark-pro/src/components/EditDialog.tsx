import { useState } from 'react';
import { X } from 'lucide-react';
import type { Bookmark, Folder, Status } from '@/lib/types';
import { updateBookmark } from '@/lib/repo';
import { folderPath } from '@/lib/folders';
import { STATUS_OPTIONS } from '@/lib/colors';
import { IconButton, Select } from './ui';

interface Props {
  bookmark: Bookmark;
  folders: Folder[];
  onClose: () => void;
}

const toLocalInput = (ts: number | null) => {
  if (!ts) return '';
  const d = new Date(ts - new Date(ts).getTimezoneOffset() * 60000);
  return d.toISOString().slice(0, 16);
};

export function EditDialog({ bookmark: b, folders, onClose }: Props) {
  const [title, setTitle] = useState(b.title);
  const [notes, setNotes] = useState(b.notes ?? '');
  const [tags, setTags] = useState(b.tags.join(', '));
  const [folderId, setFolderId] = useState(b.folderId ?? '');
  const [status, setStatus] = useState<Status>(b.status);
  const [remind, setRemind] = useState(toLocalInput(b.remindAt));

  const sorted = folders.map((f) => ({ id: f.id, path: folderPath(folders, f.id) })).sort((a, c) => a.path.localeCompare(c.path));

  async function save() {
    await updateBookmark(b.id, {
      title: title.trim() || b.url,
      notes: notes.trim() || undefined,
      tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
      folderId: folderId || null,
      status,
      remindAt: remind ? new Date(remind).getTime() : null,
    });
    onClose();
  }

  const field = 'mt-1 w-full rounded-lg border border-line bg-sunken px-3 py-2 text-sm outline-none transition-colors focus:border-brand focus:bg-surface';

  return (
    <div className="anim-fade fixed inset-0 z-30 flex items-center justify-center bg-ink/40 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="anim-pop flex max-h-full w-full max-w-lg flex-col gap-4 overflow-y-auto rounded-2xl border border-line bg-surface p-6 shadow-pop" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Edit bookmark</h2>
          <IconButton label="Close" onClick={onClose}><X size={20} /></IconButton>
        </div>
        <label className="text-sm font-medium">Title<input className={field} value={title} onChange={(e) => setTitle(e.target.value)} autoFocus /></label>
        <div className="truncate text-xs text-muted">{b.url}</div>
        <label className="text-sm font-medium">Notes<textarea className={field} rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
        <label className="text-sm font-medium">Tags (comma separated)<input className={field} value={tags} onChange={(e) => setTags(e.target.value)} placeholder="react, interview-prep" /></label>
        <div className="grid grid-cols-2 gap-3">
          <div className="text-sm font-medium">Folder
            <div className="mt-1"><Select label="Folder" value={folderId} options={[{ value: '', label: 'Inbox (unsorted)' }, ...sorted.map((f) => ({ value: f.id, label: f.path }))]} onChange={setFolderId} /></div>
          </div>
          <div className="text-sm font-medium">Status
            <div className="mt-1"><Select label="Status" value={status} options={STATUS_OPTIONS} onChange={setStatus} /></div>
          </div>
        </div>
        <label className="text-sm font-medium">Remind me
          <div className="flex gap-2">
            <input type="datetime-local" className={field} value={remind} onChange={(e) => setRemind(e.target.value)} />
            {remind && <button className="mt-1 rounded-lg border border-line px-3 text-sm hover:bg-sunken" onClick={() => setRemind('')}>Clear</button>}
          </div>
        </label>
        <div className="mt-2 flex justify-end gap-2">
          <button className="rounded-lg px-4 py-2 text-sm font-medium hover:bg-sunken" onClick={onClose}>Cancel</button>
          <button className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-brand-ink transition-opacity hover:opacity-90 active:scale-95" onClick={save}>Save changes</button>
        </div>
      </div>
    </div>
  );
}
