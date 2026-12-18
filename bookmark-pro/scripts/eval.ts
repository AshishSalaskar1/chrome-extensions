// Run: EVAL_MODELS=evals.config.json npx vite-node scripts/eval.ts
// The config is a JSON array of { label, cfg: AiConfig, price: { input, output } } (USD per 1M tokens),
// so any provider/model works (Azure deployments, OpenAI-compatible endpoints, ...).
import { readFileSync } from 'node:fs';
import { evaluate, toMarkdown, type ModelReport, type ModelRun } from '../src/lib/ai/eval';

const file = process.env.EVAL_MODELS ?? 'evals.config.json';
const runs: ModelRun[] = JSON.parse(readFileSync(file, 'utf8'));

const reports: ModelReport[] = [];
for (const r of runs) reports.push(await evaluate(r));
console.log(toMarkdown(reports));
