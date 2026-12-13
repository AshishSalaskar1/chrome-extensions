// Extension smoke test: loads the built extension in Chromium and drives the palette + dashboard.
// Run: npm run build && npm run e2e
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

// Mock OpenAI-compatible server: first turn asks for a tool call, second turn answers from the tool result.
const llm = createServer((req, res) => {
  res.setHeader('access-control-allow-origin', '*');
  res.setHeader('access-control-allow-headers', '*');
  if (req.method === 'OPTIONS') return res.end();
  let raw = '';
  req.on('data', (c) => (raw += c));
  req.on('end', () => {
    const body = JSON.parse(raw || '{}');
    if (!body.stream) { res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify({ choices: [{ message: { content: 'ok' } }] })); }
    res.setHeader('content-type', 'text/event-stream');
    const send = (delta) => res.write(`data: ${JSON.stringify({ choices: [{ delta }] })}\n\n`);
    const toolMsg = body.messages.findLast((m) => m.role === 'tool');
    if (!toolMsg) {
      send({ tool_calls: [{ index: 0, id: 'c1', type: 'function', function: { name: 'search_bookmarks', arguments: '{"query":' } }] });
      send({ tool_calls: [{ index: 0, function: { arguments: '"hello"}' } }] });
    } else {
      const found = JSON.parse(toolMsg.content).items?.map((i) => i.title).join(', ');
      for (const part of ['You have pending: ', `**${found}**`]) send({ content: part });
    }
    res.write('data: [DONE]\n\n');
    res.end();
  });
}).listen(0);

const ext = path.resolve('dist/chrome-mv3');
const server = createServer((_, res) => { res.setHeader('content-type', 'text/html'); res.end('<title>Hello Page</title><h1>hi</h1>'); }).listen(0);
const site = `http://localhost:${server.address().port}/article?utm_source=x`;

const ctx = await chromium.launchPersistentContext(mkdtempSync(path.join(tmpdir(), 'bp-')), {
  headless: false,
  args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`, '--headless=new'],
});
const fail = (m) => { console.error('FAIL:', m); process.exitCode = 1; };
try {
  let [sw] = ctx.serviceWorkers();
  sw ??= await ctx.waitForEvent('serviceworker');
  const id = new URL(sw.url()).host;

  const page = await ctx.newPage();
  await page.goto(site);
  await page.waitForTimeout(500);
  await sw.evaluate(async () => {
    const [tab] = await chrome.tabs.query({ url: 'http://localhost/*' });
    await chrome.tabs.sendMessage(tab.id, { type: 'open-palette' });
  });
  const ui = page.locator('bookmark-pro-palette');
  const input = ui.locator('input.bp-input');
  await input.waitFor({ timeout: 5000 });
  await input.fill('Dev/React #learn');
  await ui.getByRole('radio', { name: 'Done' }).click();
  await page.screenshot({ path: '/tmp/pal.png' });
  await ui.locator('.bp-item.create').click();
  await ui.getByText('Saved to Dev / React').waitFor({ timeout: 5000 });

  const dash = await ctx.newPage();
  await dash.goto(`chrome-extension://${id}/dashboard.html#/all`);
  await dash.getByText('Hello Page').waitFor({ timeout: 5000 });
  await dash.getByText('#learn').first().waitFor();
  if (!(await dash.locator('article').first().getByText('Done').count())) fail('palette status not applied');

  await dash.goto(`chrome-extension://${id}/dashboard.html#/search/hello`);
  await dash.getByText('Hello Page').waitFor();
  const count = await dash.locator('article').count();
  if (count !== 1) fail(`expected 1 card, got ${count}`);

  await dash.goto(`chrome-extension://${id}/dashboard.html#/history`);
  await dash.getByText('Save bookmark').first().waitFor();
  await sw.evaluate((port) => chrome.storage.local.set({ 'ai-config': { provider: 'openai', endpoint: `http://localhost:${port}/v1`, model: 'mock', apiKey: '' } }), llm.address().port);
  dash.on('pageerror', (e) => fail(e.message));
  await dash.goto(`chrome-extension://${id}/dashboard.html#/chat`);
  await dash.getByLabel('Message').fill('What is pending?');
  await dash.getByLabel('Message').press('Enter');
  await 
  await dash.getByText('You have pending:').waitFor({ timeout: 8000 });
  await dash.locator('strong', { hasText: 'Hello Page' }).waitFor({ timeout: 3000 });
  await dash.getByText('Searched').first().waitFor({ timeout: 3000 });
  await dash.screenshot({ path: '/tmp/chat.png' });
  console.log('OK: palette save, dashboard render, search, history');
} catch (e) {
  fail(e.message);
} finally {
  await ctx.close();
  server.close();
  llm.close();
}
