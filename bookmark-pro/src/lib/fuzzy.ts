/** Returns a score (higher = better) or -1 when `query` does not match `text`. Empty query matches everything. */
export function fuzzyScore(text: string, query: string): number {
  const t = text.toLowerCase();
  const q = query.toLowerCase().trim();
  if (!q) return 0;
  const at = t.indexOf(q);
  if (at >= 0) return 1000 - at - (t.length - q.length) * 0.1 + (at === 0 || t[at - 1] === '/' || t[at - 1] === ' ' ? 100 : 0);
  let ti = 0;
  let gaps = 0;
  for (const ch of q) {
    const next = t.indexOf(ch, ti);
    if (next < 0) return -1;
    gaps += next - ti;
    ti = next + 1;
  }
  return 500 - gaps;
}

export function fuzzyFilter<T>(items: T[], query: string, text: (item: T) => string): T[] {
  if (!query.trim()) return items;
  return items
    .map((item) => ({ item, s: fuzzyScore(text(item), query) }))
    .filter((x) => x.s >= 0)
    .sort((a, b) => b.s - a.s)
    .map((x) => x.item);
}

/** Splits "react hooks #ai #to-read" into the folder query and its tags. */
export function parsePickerInput(raw: string): { query: string; tags: string[] } {
  const tags: string[] = [];
  const rest: string[] = [];
  for (const tok of raw.split(/\s+/)) {
    if (tok.startsWith('#') && tok.length > 1) tags.push(tok.slice(1));
    else if (tok) rest.push(tok);
  }
  return { query: rest.join(' '), tags };
}
