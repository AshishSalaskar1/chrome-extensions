import { db } from './db';
import { ensureFolderPath, findByUrl, moveBookmarks, saveBookmark } from './repo';
import { folderPath } from './folders';
import { getRecentFolders, pushRecentFolder } from './recent';
import type { PickerState, SavePageInput, SavePageResult } from './messages';

export async function getPickerState(url: string): Promise<PickerState> {
  const existing = await findByUrl(url);
  return {
    folders: await db.folders.toArray(),
    recentFolderIds: await getRecentFolders(),
    existing: existing ? { id: existing.id, folderId: existing.folderId } : null,
  };
}

/** Save (or move, if already saved) a page into a folder, creating the folder path if asked. */
export async function savePage(input: SavePageInput): Promise<SavePageResult> {
  let folderId = input.folderId;
  let undoSteps = 0;
  if (input.newFolderPath) {
    const { folder, created } = await ensureFolderPath(input.newFolderPath);
    folderId = folder?.id ?? folderId;
    undoSteps += created;
  }
  const res = await saveBookmark({
    url: input.url, title: input.title, favicon: input.favicon, folderId, tags: input.tags, status: input.status,
  });
  let moved = false;
  if (res.duplicate) {
    if (res.bookmark.folderId !== folderId) {
      await moveBookmarks([res.bookmark.id], folderId);
      moved = true;
      undoSteps += 1;
    }
  } else {
    undoSteps += 1;
  }
  await pushRecentFolder(folderId);
  const folders = await db.folders.toArray();
  return { ...res, moved, undoSteps, folderName: folderId ? folderPath(folders, folderId) : 'Inbox' };
}
