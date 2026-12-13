export type View = 'grid' | 'board' | 'list';
export const VIEWS: View[] = ['grid', 'board', 'list'];

const DEFAULT_KEY = 'default-view';
const PAGES_KEY = 'page-views';

const isView = (v: unknown): v is View => VIEWS.includes(v as View);

export function loadDefaultView(): View {
  const v = localStorage.getItem(DEFAULT_KEY);
  return isView(v) ? v : 'grid';
}
export const saveDefaultView = (v: View) => localStorage.setItem(DEFAULT_KEY, v);

/** Per-page overrides; pages not listed use the default view. */
export function loadPageViews(): Record<string, View> {
  try {
    const raw = JSON.parse(localStorage.getItem(PAGES_KEY) ?? '{}') as Record<string, unknown>;
    return Object.fromEntries(Object.entries(raw).filter(([, v]) => isView(v))) as Record<string, View>;
  } catch {
    return {};
  }
}
export const savePageViews = (m: Record<string, View>) => localStorage.setItem(PAGES_KEY, JSON.stringify(m));
