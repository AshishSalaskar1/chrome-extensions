import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../src/lib/db';
import { createFolder, saveBookmark } from '../src/lib/repo';
import { runTool } from '../src/lib/ai/tools';
import { parseSse } from '../src/lib/ai/llm';

beforeEach(async () => {
  await Promise.all([db.bookmarks.clear(), db.folders.clear(), db.history.clear()]);
});

const DAY = 86_400_000;

describe('chat tools', () => {
  it('filters pending items and includes subfolders', async () => {
    const dev = await createFolder('Dev', null);
    const react = await createFolder('React', dev.id);
    await saveBookmark({ url: 'https://a.dev/1', title: 'Hooks guide', folderId: react.id, status: 'to-read' });
    await saveBookmark({ url: 'https://a.dev/2', title: 'Old news', folderId: react.id, status: 'done' });
    await saveBookmark({ url: 'https://a.dev/3', title: 'Unsorted', status: 'inbox' });

    const pending = await runTool('search_bookmarks', JSON.stringify({ pending: true }));
    expect((pending.result as { items: { title: string }[] }).items.map((i) => i.title).sort()).toEqual(['Hooks guide', 'Unsorted']);

    const inFolder = await runTool('search_bookmarks', JSON.stringify({ folder: 'Dev' }));
    expect((inFolder.result as { items: unknown[] }).items).toHaveLength(2);
  });

  it('finds overdue reminders and old items', async () => {
    const now = Date.now();
    const a = await saveBookmark({ url: 'https://a.dev/late', title: 'Late' });
    await db.bookmarks.update(a.bookmark.id, { remindAt: now - DAY, createdAt: now - 30 * DAY });
    await saveBookmark({ url: 'https://a.dev/fresh', title: 'Fresh' });

    const overdue = await runTool('search_bookmarks', JSON.stringify({ overdue: true }), now);
    expect((overdue.result as { items: { title: string }[] }).items.map((i) => i.title)).toEqual(['Late']);
    const old = await runTool('search_bookmarks', JSON.stringify({ older_than_days: 14 }), now);
    expect((old.result as { items: { title: string }[] }).items.map((i) => i.title)).toEqual(['Late']);
  });

  it('survives bad arguments and unknown tools', async () => {
    await expect(runTool('search_bookmarks', 'not json')).resolves.toBeDefined();
    const r = await runTool('nope', '{}');
    expect(JSON.stringify(r.result)).toMatch(/unknown|error/i);
  });
});

describe('parseSse', () => {
  it('yields JSON events across chunk boundaries and stops at [DONE]', async () => {
    const enc = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      start(c) {
        c.enqueue(enc.encode('data: {"choices":[{"delta":{"content":"Hel'));
        c.enqueue(enc.encode('lo"}}]}\n\ndata: {"choices":[{"delta":{"content":"!"}}]}\n\ndata: [DONE]\n\n'));
        c.close();
      },
    });
    const out: string[] = [];
    for await (const ev of parseSse(body)) out.push(ev.choices?.[0]?.delta?.content ?? '');
    expect(out.join('')).toBe('Hello!');
  });
});
