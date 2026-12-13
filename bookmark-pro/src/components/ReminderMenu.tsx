import { useState } from 'react';
import { REMINDER_PRESETS } from '@/lib/reminders';
import { Menu } from './ui';

interface Props {
  onPick: (ts: number | null) => void;
  hasReminder: boolean;
  children: React.ReactNode;
  /** Visible text label; omit for an icon-only trigger. */
  label?: string;
}

export function ReminderMenu({ onPick, hasReminder, children, label }: Props) {
  const [custom, setCustom] = useState('');
  return (
    <Menu
      width="w-60"
      trigger={(open, toggle) =>
        label ? (
          <button onClick={toggle} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-muted hover:bg-sunken hover:text-ink">{children}{label}</button>
        ) : (
          <button
            onClick={toggle}
            title={hasReminder ? 'Change reminder' : 'Set reminder'}
            aria-label="Reminder"
            className={`inline-flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${open ? 'bg-sunken' : 'hover:bg-sunken'} ${hasReminder ? 'text-brand' : 'text-muted hover:text-ink'}`}
          >
            {children}
          </button>
        )
      }
    >
      {(close) => {
        const pick = (ts: number | null) => { onPick(ts); close(); };
        return (
          <>
            {REMINDER_PRESETS.map((p) => (
              <button key={p.label} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-sunken" onClick={() => pick(p.at())}>{p.label}</button>
            ))}
            <div className="mt-1 flex gap-1.5 border-t border-line p-2">
              <input type="datetime-local" value={custom} onChange={(e) => setCustom(e.target.value)} className="min-w-0 flex-1 rounded-lg border border-line bg-sunken px-2 py-1 text-xs" />
              <button disabled={!custom} className="rounded-md bg-brand px-3 text-xs font-medium text-brand-ink disabled:opacity-40" onClick={() => pick(new Date(custom).getTime())}>Set</button>
            </div>
            {hasReminder && <button className="block w-full rounded-lg px-3 py-2 text-left text-danger hover:bg-sunken" onClick={() => pick(null)}>Clear reminder</button>}
          </>
        );
      }}
    </Menu>
  );
}
