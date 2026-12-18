# bookmark-pro

Local-first bookmark manager Chrome (MV3) extension, built with [WXT](https://wxt.dev). See [idea.md](./idea.md) and [implementation.md](./implementation.md).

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
