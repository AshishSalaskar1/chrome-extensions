import type { Bookmark } from './types';

export interface Pick {
  bookmark: Bookmark;
  reason: string;
  score: number;
}

const DAY = 86400_000;

/** "Look at these today": overdue reminders first, then items sitting longest in Inbox / To-read. */
export function pickResurface(items: Bookmark[], now = Date.now(), limit = 3): Pick[] {
  const picks: Pick[] = [];
  for (const b of items) {
    if (b.status === 'done' || b.status === 'archived') continue;
    const age = Math.floor((now - b.createdAt) / DAY);
    if (b.remindAt && b.remindAt <= now) picks.push({ bookmark: b, reason: 'Reminder is due', score: 1000 - (b.remindAt - 0) / 1e12 });
    else if (b.status === 'inbox' && age >= 1) picks.push({ bookmark: b, reason: `In Inbox for ${age} day${age === 1 ? '' : 's'}`, score: Math.min(age * 2, 60) });
    else if (b.status === 'to-read' && age >= 3) picks.push({ bookmark: b, reason: `To-read for ${age} days`, score: Math.min(age, 40) });
  }
  return picks.sort((a, b) => b.score - a.score || a.bookmark.createdAt - b.bookmark.createdAt).slice(0, limit);
}
