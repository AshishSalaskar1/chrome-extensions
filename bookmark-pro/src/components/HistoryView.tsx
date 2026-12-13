import type { HistoryEntry } from '@/lib/types';
import { undoLast } from '@/lib/repo';
import { useToast } from '@/lib/toast';
import { Undo2 } from 'lucide-react';
import { Empty } from './RemindersView';

export function HistoryView({ entries }: { entries: HistoryEntry[] }) {
  const toast = useToast();
  if (!entries.length) return <Empty>Nothing to undo yet. Every change you make is recorded here.</Empty>;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted">Changes are undone newest-first (last 200 kept).</p>
        <button className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-medium text-brand-ink transition-opacity hover:opacity-90 active:scale-95" onClick={async () => { const l = await undoLast(); if (l) toast.show(`Undid: ${l}`, false); }}>
          <Undo2 size={17} /> Undo “{entries[0].label}”
        </button>
      </div>
      <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface shadow-card">
        {entries.map((e) => (
          <li key={e.id} className="flex justify-between px-4 py-3 text-sm">
            <span>{e.label}{e.ops.length > 1 ? ` · ${e.ops.length} changes` : ''}</span>
            <span className="font-mono text-xs text-muted">{new Date(e.ts).toLocaleString()}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
