import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../src/lib/db';
import { createFolder, saveBookmark } from '../src/lib/repo';
import { runTool } from '../src/lib/ai/tools';
import { parseSse } from '../src/lib/ai/llm';
import { generateJson, parseJsonLoose, validate } from '../src/lib/ai/structured';
import { ORGANIZE_SCHEMA } from '../src/lib/ai/tasks';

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

describe('structured output', () => {
  const schema = ORGANIZE_SCHEMA;
  const good = { summary: 'A reference for React hooks.', tags: ['react'], status: 'to-read', priority: 3 };

  it('validates and reports precise errors', () => {
    expect(validate(good, schema)).toEqual([]);
    const errs = validate({ ...good, status: 'later', priority: 9, extra: 1, tags: [] }, schema);
    expect(errs.join('\n')).toMatch(/status: must be one of/);
    expect(errs.join('\n')).toMatch(/priority: must be <= 5/);
    expect(errs.join('\n')).toMatch(/unexpected property "extra"/);
    expect(errs.join('\n')).toMatch(/tags: needs at least 1/);
  });

  it('parses fenced JSON', () => {
    expect(parseJsonLoose('Sure!\n```json\n{"a":1}\n```')).toEqual({ a: 1 });
  });

  function mockStream(replies: string[]) {
    const bodies: { messages: { content: string }[] }[] = [];
    vi.stubGlobal('fetch', vi.fn(async (_u: string, init: RequestInit) => {
      bodies.push(JSON.parse(init.body as string));
      const text = replies.shift()!;
      const lines = [text.slice(0, 5), text.slice(5)].map((c) => `data: ${JSON.stringify({ choices: [{ delta: { content: c } }] })}\n`);
      lines.push(`data: ${JSON.stringify({ choices: [], usage: { prompt_tokens: 10, completion_tokens: 5 } })}\n`, 'data: [DONE]\n');
      return new Response(lines.join('\n'), { status: 200 });
    }));
    return bodies;
  }
  const cfg = { provider: 'openai', endpoint: 'http://localhost:1/v1', model: 'm', apiKey: '' } as const;

  it('retries once with the validation error, then succeeds', async () => {
    const bodies = mockStream([JSON.stringify({ ...good, priority: 9 }), JSON.stringify(good)]);
    const chunks: string[] = [];
    const r = await generateJson(cfg, [{ role: 'user', content: 'x' }], schema, (d) => chunks.push(d));
    expect(r).toMatchObject({ ok: true, attempts: 2, validFirstTry: false, usage: { promptTokens: 20, completionTokens: 10 } });
    expect(chunks.length).toBeGreaterThan(2);
    expect(bodies[1].messages.at(-1)!.content).toMatch(/priority: must be <= 5/);
  });

  it('gives up after a single retry', async () => {
    const bodies = mockStream(['nope', 'still nope']);
    const r = await generateJson(cfg, [{ role: 'user', content: 'x' }], schema);
    expect(r).toMatchObject({ ok: false, attempts: 2 });
    expect(bodies).toHaveLength(2);
  });
});
