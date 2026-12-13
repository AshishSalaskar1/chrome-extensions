const TRACKING = /^(utm_|fbclid$|gclid$|mc_eid$|mc_cid$|igshid$|ref$|ref_src$|_hsenc$|_hsmi$)/i;

/** Canonical form used for duplicate detection. Falls back to the trimmed input if unparsable. */
export function normalizeUrl(raw: string): string {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return raw.trim();
  }
  u.hash = '';
  u.hostname = u.hostname.toLowerCase().replace(/^www\./, '');
  const params = [...u.searchParams.entries()].filter(([k]) => !TRACKING.test(k));
  params.sort(([a], [b]) => a.localeCompare(b));
  u.search = '';
  for (const [k, v] of params) u.searchParams.append(k, v);
  let out = u.toString();
  if (u.pathname !== '/' || u.search) out = out.replace(/\/(?=(\?|$))/, '');
  else out = out.replace(/\/$/, '');
  return out;
}

export function isSavableUrl(url: string | undefined): url is string {
  return !!url && /^https?:\/\//i.test(url);
}
