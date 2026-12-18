<p align="center">
  <img src="docs/hero.jpg" alt="Bookmark Pro: stop hoarding links, start finishing them" width="800">
</p>

<h1 align="center">Bookmark Pro</h1>

<p align="center">
  Local-first bookmark manager Chrome (MV3) extension that turns saved links into a reading workflow,<br>
  with an AI assistant that answers questions about your library.<br>
  Built with <a href="https://wxt.dev">WXT</a>, React, TypeScript and Dexie.
</p>

<p align="center">
  <a href="./bookmark-pro-demo.mp4">Watch the 57s demo</a> ·
  <a href="./idea.md">Idea</a> ·
  <a href="./implementation.md">Implementation</a> ·
  <a href="#assignment-llm-integration">Assignment: LLM integration</a>
</p>

## Features

**Save from any tab.** `Ctrl+Shift+S` or the right-click menu. Add tags, set a status and pick a nested folder; undo with `Ctrl+Z`.

<img src="docs/save.jpg" alt="Quick save popup confirming a bookmark filed under Dev / Rust" width="720">

**Color-coded folders with custom emoji.** Eight spine colors and 300+ emoji make any folder easy to spot.

<img src="docs/folders.jpg" alt="Folder sidebar with color spines and the emoji picker" width="720">

**A reading workflow with three views.** Move links through Inbox, To read and Done, in Grid, Kanban Board or List view.

<img src="docs/views.jpg" alt="Kanban board with a bookmark dragged from Inbox to Done" width="720">

**Find fast, resurface on time.** Search from Chrome's address bar with `bk`, set reminders, snooze or mark done, with a 200-step undo and dark mode.

<img src="docs/reminders.jpg" alt="Omnibox search and the reminders list" width="720">

**Chat with your library.** A streaming assistant looks things up in your local database and answers with links to your saved bookmarks. It works with Azure AI Foundry, OpenAI-compatible endpoints (including local models such as Ollama) and Gemini or Claude presets.

<img src="docs/ai.jpg" alt="AI chat answering which coding bookmarks the user has" width="720">

<sub>Screenshots are frames from the demo video.</sub>

## Install locally

```
npm install
npm run local-install   # build + copy output to local-install/
```

Open `chrome://extensions`, enable Developer mode, **Load unpacked**, pick `local-install/`.
After rebuilding, click **Reload** on the extension's card.

## Scripts

- `npm run dev` – WXT dev mode
- `npm run build` – build to `dist/chrome-mv3`
- `npm test` – unit tests
- `npm run compile` – type-check

## Assignment: LLM integration

Task: connect the Session 1 extension to an LLM, stream replies, return schema-validated JSON with one retry, and compare two models on a baseline task set.

| Requirement | Implementation |
|---|---|
| Connect to a hosted model | `src/lib/ai/config.ts`, `llm.ts`. Providers: Azure AI Foundry (used here), OpenAI-compatible, plus Gemini and Claude presets. Configured in the dashboard's AI settings. |
| Streaming | `streamChat()` in `src/lib/ai/llm.ts` parses server-sent events and calls `onText` per token. The chat view (`ChatView.tsx`) renders the reply as it arrives. |
| JSON that follows a schema | `generateJson()` in `src/lib/ai/structured.ts`. The schema is appended as an instruction; a small dependency-free validator (`validate()`) checks type, required and extra properties, enums, ranges and lengths. Code fences around the JSON are tolerated. |
| Validate every reply, retry once with the error | On failure the model sees its rejected reply plus the exact validation errors (for example `$.priority: must be <= 5`) and gets one retry. After that the result is returned with `ok: false` and the errors. |
| Baseline task set on two models | `src/lib/ai/tasks.ts` (6 "organize this bookmark" cases returning summary, tags, status, priority, each with a correctness check) and `src/lib/ai/eval.ts`. |

Tests for validation, streaming usage and the retry logic are in `tests/ai.test.ts` (`npm test`).

### Running the evaluation

```
cp evals.config.example.json evals.config.json   # endpoints, deployment names, keys, prices (gitignored)
npx vite-node scripts/eval.ts
```

Any models can be listed in the config; the script prints the markdown table below.

### Results

One run of the 6 baseline tasks on Azure AI Foundry. Cost uses assumed list prices ($0.75/$4.50 per 1M tokens for gpt-5.4-mini, $0.25/$2.00 for gpt-5-mini), so it is approximate.

| Model | Task success | Valid JSON (1st try) | Valid JSON (after retry) | Avg latency | Cost (run) |
|---|---|---|---|---|---|
| gpt-5.4-mini (Azure) | 83% (5/6) | 100% | 100% | 1.04s | $0.00183 |
| gpt-5-mini (Azure) | 83% (5/6) | 100% | 100% | 4.03s | $0.00471 |

Observations:
- Both models returned schema-valid JSON on the first try every time, so the retry path never triggered in this run (it is covered by unit tests with mocked replies).
- Task success is equal. gpt-5.4-mini was about 4x faster and cheaper per run, likely because gpt-5-mini spends more tokens on hidden reasoning.
- Six tasks is a small sample, so the success rate should be read loosely.
