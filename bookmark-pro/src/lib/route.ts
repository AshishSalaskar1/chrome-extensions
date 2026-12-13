import { useEffect, useState } from 'react';
import type { Status } from './types';

export type Route =
  | { name: 'today' }
  | { name: 'all' }
  | { name: 'inbox' }
  | { name: 'reminders' }
  | { name: 'history' }
  | { name: 'chat' }
  | { name: 'folder'; id: string }
  | { name: 'status'; status: Status }
  | { name: 'tag'; tag: string }
  | { name: 'search'; query: string };

export function parseRoute(hash: string): Route {
  const [, kind, ...rest] = hash.replace(/^#/, '').split('/');
  const arg = decodeURIComponent(rest.join('/'));
  switch (kind) {
    case 'all': return { name: 'all' };
    case 'inbox': return { name: 'inbox' };
    case 'reminders': return { name: 'reminders' };
    case 'history': return { name: 'history' };
    case 'chat': return { name: 'chat' };
    case 'folder': return { name: 'folder', id: arg };
    case 'status': return { name: 'status', status: arg as Status };
    case 'tag': return { name: 'tag', tag: arg };
    case 'search': return { name: 'search', query: arg };
    default: return { name: 'today' };
  }
}

export function routeHref(r: Route): string {
  switch (r.name) {
    case 'folder': return `#/folder/${encodeURIComponent(r.id)}`;
    case 'status': return `#/status/${r.status}`;
    case 'tag': return `#/tag/${encodeURIComponent(r.tag)}`;
    case 'search': return `#/search/${encodeURIComponent(r.query)}`;
    case 'today': return '#/today';
    default: return `#/${r.name}`;
  }
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(location.hash));
  useEffect(() => {
    const on = () => setRoute(parseRoute(location.hash));
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}
