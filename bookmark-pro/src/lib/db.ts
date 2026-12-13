import Dexie, { type EntityTable } from 'dexie';
import type { Bookmark, Folder, HistoryEntry } from './types';

export class BookmarkDB extends Dexie {
  bookmarks!: EntityTable<Bookmark, 'id'>;
  folders!: EntityTable<Folder, 'id'>;
  history!: EntityTable<HistoryEntry, 'id'>;

  constructor(name = 'bookmark-pro') {
    super(name);
    this.version(1).stores({
      bookmarks: 'id, normalizedUrl, folderId, status, remindAt, createdAt, *tags',
      folders: 'id, parentId',
      history: '++id, ts',
    });
  }
}

export const db = new BookmarkDB();
