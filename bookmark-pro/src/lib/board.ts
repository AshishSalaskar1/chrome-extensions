import { STATUSES, type Bookmark, type Status } from './types';

export interface Column {
  status: Status;
  items: Bookmark[];
}

/** Board columns are always the four statuses, in workflow order, even when empty. */
export function groupByStatus(items: Bookmark[]): Column[] {
  return STATUSES.map((status) => ({ status, items: items.filter((b) => b.status === status) }));
}
