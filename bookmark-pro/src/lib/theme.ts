import { useEffect, useState } from 'react';

export type ThemePref = 'system' | 'light' | 'dark';

const KEY = 'theme';
const isExtPage = () => location.protocol === 'chrome-extension:';

export const resolveTheme = (p: ThemePref): 'light' | 'dark' =>
  p === 'system' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : p;

/** Cached copy so extension pages can paint the right theme before storage answers. */
export const cachedTheme = (): ThemePref => (isExtPage() ? ((localStorage.getItem(KEY) as ThemePref) ?? 'system') : 'system');

export async function saveTheme(pref: ThemePref) {
  if (isExtPage()) localStorage.setItem(KEY, pref);
  await chrome.storage.local.set({ [KEY]: pref });
}

/** Current preference (synced through chrome.storage so dashboard, popup and on-page palette agree) and its resolved light/dark value. */
export function useTheme() {
  const [pref, setPref] = useState<ThemePref>(cachedTheme);
  const [resolved, setResolved] = useState(() => resolveTheme(pref));

  useEffect(() => {
    void chrome.storage.local.get(KEY).then((r) => r[KEY] && setPref(r[KEY] as ThemePref));
    const onChange = (c: Record<string, chrome.storage.StorageChange>) => c[KEY] && setPref(c[KEY].newValue as ThemePref);
    chrome.storage.onChanged.addListener(onChange);
    return () => chrome.storage.onChanged.removeListener(onChange);
  }, []);

  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const apply = () => setResolved(resolveTheme(pref));
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [pref]);

  return { pref, resolved, setPref: (p: ThemePref) => { setPref(p); void saveTheme(p); } };
}
