import type { AiConfig } from './config';
import { generateJson } from './structured';
import { BASELINE_TASKS, ORGANIZE_SCHEMA, SYSTEM, type OrganizeResult } from './tasks';

export interface ModelRun {
  label: string;
  cfg: AiConfig;
  /** USD per 1M tokens. */
  price: { input: number; output: number };
}

export interface ModelReport {
  label: string;
  tasks: number;
  success: number;
  validJsonFirst: number;
  validJsonAfterRetry: number;
  avgLatencyMs: number;
  costUsd: number;
}

export async function evaluate(run: ModelRun): Promise<ModelReport> {
  let success = 0, first = 0, after = 0, latency = 0, cost = 0;
  for (const t of BASELINE_TASKS) {
    try {
      const r = await generateJson<OrganizeResult>(run.cfg, [{ role: 'system', content: SYSTEM }, { role: 'user', content: t.prompt }], ORGANIZE_SCHEMA);
      latency += r.latencyMs;
      cost += (r.usage.promptTokens * run.price.input + r.usage.completionTokens * run.price.output) / 1e6;
      if (r.validFirstTry) first++;
      if (r.ok) {
        after++;
        if (t.expect(r.data!)) success++;
      }
    } catch (e) {
      console.error(`[${run.label}] ${t.id}: ${(e as Error).message}`);
    }
  }
  const n = BASELINE_TASKS.length;
  return { label: run.label, tasks: n, success, validJsonFirst: first, validJsonAfterRetry: after, avgLatencyMs: latency / n, costUsd: cost };
}

export function toMarkdown(reports: ModelReport[]): string {
  const pct = (a: number, n: number) => `${Math.round((a / n) * 100)}%`;
  const rows = reports.map((r) => `| ${r.label} | ${pct(r.success, r.tasks)} (${r.success}/${r.tasks}) | ${pct(r.validJsonFirst, r.tasks)} | ${pct(r.validJsonAfterRetry, r.tasks)} | ${(r.avgLatencyMs / 1000).toFixed(2)}s | $${r.costUsd.toFixed(5)} |`);
  return ['| Model | Task success | Valid JSON (1st try) | Valid JSON (after retry) | Avg latency | Cost (run) |', '|---|---|---|---|---|---|', ...rows].join('\n');
}
