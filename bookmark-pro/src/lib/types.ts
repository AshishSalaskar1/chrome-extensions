export type Status = 'inbox' | 'to-read' | 'done' | 'archived';

export const STATUSES: Status[] = ['inbox', 'to-read', 'done', 'archived'];

export interface Bookmark {
  id: string;
  url: string;
  normalizedUrl: string;
  title: string;
  favicon?: string;
  /** null = unsorted (Inbox) */
  folderId: string | null;
  tags: string[];
  status: Status;
  notes?: string;
  remindAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface Folder {
  id: string;
  name: string;
  parentId: string | null;
  /** Color slot 0-7; falls back to a hash of the id */
  color?: number;
  /** Optional custom emoji shown instead of the folder icon */
  emoji?: string;
  order: number;
  createdAt: number;
}

export type TableName = 'bookmarks' | 'folders';

export interface HistoryOp {
  table: TableName;
  id: string;
  before: Bookmark | Folder | null;
  after: Bookmark | Folder | null;
}

export interface HistoryEntry {
  id?: number;
  ts: number;
  label: string;
  ops: HistoryOp[];
}

export interface FolderNode extends Folder {
  children: FolderNode[];
}

export interface BookmarkFilter {
  folderId?: string | null | 'all';
  status?: Status;
  tag?: string;
  query?: string;
}

export interface ExportFile {
  version: 1;
  exportedAt: number;
  bookmarks: Bookmark[];
  folders: Folder[];
}
