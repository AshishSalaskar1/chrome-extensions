const KEY = 'recentFolders';
const MAX = 8;

export async function getRecentFolders(): Promise<string[]> {
  const r = await chrome.storage.local.get(KEY);
  return (r[KEY] as string[] | undefined) ?? [];
}

export async function pushRecentFolder(id: string | null) {
  if (!id) return;
  const next = [id, ...(await getRecentFolders()).filter((x) => x !== id)].slice(0, MAX);
  await chrome.storage.local.set({ [KEY]: next });
}
