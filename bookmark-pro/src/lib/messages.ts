import type { Folder, Status } from './types';
import type { SaveResult } from './repo';

export interface PageInfo {
  url: string;
  title: string;
  favicon?: string;
}

export interface PickerState {
  folders: Folder[];
  recentFolderIds: string[];
  existing: { id: string; folderId: string | null } | null;
}

export interface SavePageInput extends PageInfo {
  folderId: string | null;
  /** Folder path to create (e.g. "Dev/React"); takes precedence over folderId. */
  newFolderPath?: string;
  tags: string[];
  status?: Status;
}

export type Message =
  | { type: 'picker-state'; url: string }
  | { type: 'save-page'; input: SavePageInput }
  | { type: 'undo'; steps?: number }
  | { type: 'open-dashboard'; hash?: string };

export interface SavePageResult extends SaveResult {
  folderName: string;
  moved: boolean;
  /** History entries to undo to fully revert this save (save + any created folders). */
  undoSteps: number;
}

export function send<T>(message: Message): Promise<T> {
  return chrome.runtime.sendMessage(message);
}
