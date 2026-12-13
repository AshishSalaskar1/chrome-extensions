import { useState } from 'react';
import type { Bookmark, Folder, Status } from '@/lib/types';
import { groupByStatus } from '@/lib/board';
import { updateBookmark } from '@/lib/repo';
import { STATUS_META } from '@/lib/colors';
import { useToast } from '@/lib/toast';
import { BookmarkCard } from './BookmarkCard';
import { DRAG_TYPE } from './Sidebar';

interface Props {
  items: Bookmark[];
  folders: Folder[];
  onEdit: (b: Bookmark) => void;
}

/** Kanban board: one column per status. Dragging a card changes its status. */
export function Board({ items, folders, onEdit }: Props) {
  const toast = useToast();
  const [over, setOver] = useState<Status | null>(null);

  async function drop(e: React.DragEvent, to: Status) {
    e.preventDefault();
    setOver(null);
    const ids: string[] = JSON.parse(e.dataTransfer.getData(DRAG_TYPE) || '[]');
    for (const id of ids) {
      const b = items.find((x) => x.id === id);
      if (b && b.status !== to) await updateBookmark(id, { status: to }, 'Move on board');
    }
    toast.show(`Moved to ${STATUS_META[to].label}`);
  }

  return (
    <div className="flex h-full items-start gap-3 overflow-x-auto pb-2">
      {groupByStatus(items).map(({ status, items: list }) => (
        <section
          key={status}
          onDragOver={(e) => { e.preventDefault(); setOver(status); }}
          onDragLeave={() => setOver((o) => (o === status ? null : o))}
          onDrop={(e) => void drop(e, status)}
          className={`flex max-h-full min-w-60 flex-1 flex-col rounded-xl bg-sunken p-2 transition-shadow ${over === status ? 'ring-2 ring-brand' : ''}`}
        >
          <h3 className="flex items-center gap-2 px-2 pb-2 pt-1 text-sm font-medium">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: STATUS_META[status].color }} />
            {STATUS_META[status].label}
            <span className="font-mono text-xs text-muted">{list.length}</span>
          </h3>
          <div className="flex min-h-12 flex-col gap-2 overflow-y-auto">
            {list.map((b) => (
              <BookmarkCard key={b.id} bookmark={b} folders={folders} selected={false} onSelect={() => {}} onEdit={onEdit} selectionIds={[b.id]} />
            ))}
            {list.length === 0 && <div className="rounded-lg border border-dashed border-line px-3 py-3 text-center text-sm text-muted">Drop here</div>}
          </div>
        </section>
      ))}
    </div>
  );
}
