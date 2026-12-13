import MiniSearch from 'minisearch';
import type { Bookmark } from './types';

/** Full-text search over title, URL, notes and tags. Index is built per call; fine for thousands of items. */
export function searchBookmarks(items: Bookmark[], query: string): Bookmark[] {
  const index = new MiniSearch<Bookmark>({
    fields: ['title', 'url', 'notes', 'tagText'],
    storeFields: [],
    extractField: (doc, field) => (field === 'tagText' ? doc.tags.join(' ') : ((doc as unknown as Record<string, string>)[field] ?? '')),
    searchOptions: { prefix: true, fuzzy: 0.2, boost: { title: 3, tagText: 2 }, combineWith: 'AND' },
  });
  index.addAll(items);
  const byId = new Map(items.map((b) => [b.id, b]));
  return index.search(query).map((r) => byId.get(r.id)!).filter(Boolean);
}
