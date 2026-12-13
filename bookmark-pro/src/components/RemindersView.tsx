import type { Bookmark, Folder } from '@/lib/types';
import { describeReminder, SNOOZE_MS } from '@/lib/reminders';
import { setReminder, updateBookmark } from '@/lib/repo';
import { folderPath } from '@/lib/folders';
import { useToast } from '@/lib/toast';
import { Check, Clock, Inbox } from 'lucide-react';
import { ReminderMenu } from './ReminderMenu';

export function RemindersView({ items, folders }: { items: Bookmark[]; folders: Folder[] }) {
  const toast = useToast();
  const now = Date.now();
  const overdue = items.filter((b) => b.remindAt! <= now);
  const upcoming = items.filter((b) => b.remindAt! > now);

  const row = (b: Bookmark) => (
    <li key={b.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface p-4 shadow-card">
      <div className="min-w-0 flex-1">
        <a href={b.url} target="_blank" rel="noreferrer" className="block truncate font-medium hover:text-brand">{b.title}</a>
        <div className="truncate text-xs text-muted">{b.folderId ? folderPath(folders, b.folderId) : 'Inbox'} · {new Date(b.remindAt!).toLocaleString()}</div>
      </div>
      <span className={`shrink-0 text-sm ${b.remindAt! <= now ? 'font-medium text-danger' : 'text-muted'}`}>{describeReminder(b.remindAt!, now)}</span>
      <div className="flex shrink-0 items-center gap-1 text-sm">
        <button className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 font-medium text-muted hover:bg-sunken hover:text-ink" onClick={() => { void setReminder(b.id, Date.now() + SNOOZE_MS); toast.show('Snoozed 3 hours'); }}><Clock size={17} /> Snooze 3h</button>
        <ReminderMenu hasReminder label="Reschedule" onPick={(ts) => void setReminder(b.id, ts)}><Clock size={17} /></ReminderMenu>
        <button className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-2 font-medium text-brand-ink" onClick={() => { void updateBookmark(b.id, { remindAt: null, status: 'done' }, 'Mark done'); toast.show('Marked done'); }}><Check size={17} /> Done</button>
      </div>
    </li>
  );

  if (!items.length) return <Empty icon={<Clock size={24} />}>No reminders. Use the bell on any bookmark to add one.</Empty>;
  return (
    <div className="flex flex-col gap-6">
      {overdue.length > 0 && <section><h2 className="mb-2 text-sm font-medium text-danger">Overdue ({overdue.length})</h2><ul className="flex flex-col gap-2">{overdue.map(row)}</ul></section>}
      {upcoming.length > 0 && <section><h2 className="mb-2 text-sm font-medium text-muted">Upcoming ({upcoming.length})</h2><ul className="flex flex-col gap-2">{upcoming.map(row)}</ul></section>}
    </div>
  );
}

export function Empty({ children, icon }: { children: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div className="anim-fade flex flex-col items-center gap-2 rounded-xl border border-dashed border-line p-12 text-center text-muted">
      {icon ?? <Inbox size={24} />}
      {children}
    </div>
  );
}
