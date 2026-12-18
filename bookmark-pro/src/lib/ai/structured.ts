import { streamChat, type ChatMessage, type Usage } from './llm';
import type { AiConfig } from './config';

/** The JSON Schema subset the validator understands. */
export interface Schema {
  type: 'object' | 'array' | 'string' | 'number' | 'integer' | 'boolean';
  properties?: Record<string, Schema>;
  required?: string[];
  additionalProperties?: boolean;
  items?: Schema;
  enum?: readonly (string | number)[];
  minLength?: number;
  maxLength?: number;
  minimum?: number;
  maximum?: number;
  minItems?: number;
  maxItems?: number;
  description?: string;
}

/** Returns a list of human-readable violations; empty means the value conforms. */
export function validate(value: unknown, schema: Schema, path = '$'): string[] {
  const errs: string[] = [];
  const bad = (m: string) => errs.push(`${path}: ${m}`);
  const kind = Array.isArray(value) ? 'array' : value === null ? 'null' : typeof value;
  switch (schema.type) {
    case 'object': {
      if (kind !== 'object') return [`${path}: expected object, got ${kind}`];
      const obj = value as Record<string, unknown>;
      for (const k of schema.required ?? []) if (!(k in obj)) bad(`missing required property "${k}"`);
      for (const [k, v] of Object.entries(obj)) {
        const sub = schema.properties?.[k];
        if (sub) errs.push(...validate(v, sub, `${path}.${k}`));
        else if (schema.additionalProperties === false) bad(`unexpected property "${k}"`);
      }
      break;
    }
    case 'array': {
      if (kind !== 'array') return [`${path}: expected array, got ${kind}`];
      const arr = value as unknown[];
      if (schema.minItems !== undefined && arr.length < schema.minItems) bad(`needs at least ${schema.minItems} items`);
      if (schema.maxItems !== undefined && arr.length > schema.maxItems) bad(`allows at most ${schema.maxItems} items`);
      if (schema.items) arr.forEach((v, i) => errs.push(...validate(v, schema.items!, `${path}[${i}]`)));
      break;
    }
    case 'string': {
      if (kind !== 'string') return [`${path}: expected string, got ${kind}`];
      const s = value as string;
      if (schema.minLength !== undefined && s.length < schema.minLength) bad(`shorter than ${schema.minLength} characters`);
      if (schema.maxLength !== undefined && s.length > schema.maxLength) bad(`longer than ${schema.maxLength} characters`);
      break;
    }
    case 'number':
    case 'integer': {
      if (kind !== 'number' || !Number.isFinite(value)) return [`${path}: expected ${schema.type}, got ${kind}`];
      const n = value as number;
      if (schema.type === 'integer' && !Number.isInteger(n)) bad('expected an integer');
      if (schema.minimum !== undefined && n < schema.minimum) bad(`must be >= ${schema.minimum}`);
      if (schema.maximum !== undefined && n > schema.maximum) bad(`must be <= ${schema.maximum}`);
      break;
    }
    case 'boolean':
      if (kind !== 'boolean') return [`${path}: expected boolean, got ${kind}`];
  }
  if (schema.enum && !schema.enum.includes(value as string | number)) bad(`must be one of ${schema.enum.map((e) => JSON.stringify(e)).join(', ')}`);
  return errs;
}

/** Parses model output as JSON, tolerating a markdown code fence or prose around a single JSON value. */
export function parseJsonLoose(text: string): unknown {
  const t = text.trim();
  try {
    return JSON.parse(t);
  } catch {
    const fenced = t.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1];
    if (fenced) return JSON.parse(fenced.trim());
    const start = t.search(/[{[]/);
    const end = Math.max(t.lastIndexOf('}'), t.lastIndexOf(']'));
    if (start >= 0 && end > start) return JSON.parse(t.slice(start, end + 1));
    throw new Error('No JSON found in the reply');
  }
}

export interface JsonResult<T> {
  ok: boolean;
  data?: T;
  /** Validation or parse errors from the last attempt (empty when ok). */
  errors: string[];
  /** 1 when the first reply was valid, 2 when the retry was needed. */
  attempts: number;
  /** True when the first reply already conformed to the schema. */
  validFirstTry: boolean;
  raw: string;
  latencyMs: number;
  usage: Usage;
}

export const schemaInstruction = (schema: Schema) =>
  `Reply with a single JSON value and nothing else (no prose, no code fences). It must conform to this JSON Schema:\n${JSON.stringify(schema)}`;

function check<T>(raw: string, schema: Schema): { data?: T; errors: string[] } {
  let parsed: unknown;
  try {
    parsed = parseJsonLoose(raw);
  } catch (e) {
    return { errors: [`Invalid JSON: ${(e as Error).message}`] };
  }
  const errors = validate(parsed, schema);
  return errors.length ? { errors } : { data: parsed as T, errors };
}

/**
 * Streams a reply that must follow `schema`. Every reply is validated; on failure the model gets
 * exactly one retry that includes the validation errors.
 */
export async function generateJson<T>(
  cfg: AiConfig,
  messages: ChatMessage[],
  schema: Schema,
  onText: (delta: string) => void = () => {},
  signal?: AbortSignal,
): Promise<JsonResult<T>> {
  const started = performance.now();
  const convo: ChatMessage[] = [...messages, { role: 'system', content: schemaInstruction(schema) }];
  const usage: Usage = { promptTokens: 0, completionTokens: 0 };
  let raw = '';
  let result: { data?: T; errors: string[] } = { errors: [] };
  let validFirstTry = false;
  let attempts = 0;
  for (; attempts < 2; ) {
    attempts++;
    const out = await streamChat(cfg, convo, undefined, onText, signal, { includeUsage: true });
    raw = out.content;
    usage.promptTokens += out.usage?.promptTokens ?? 0;
    usage.completionTokens += out.usage?.completionTokens ?? 0;
    result = check<T>(raw, schema);
    if (attempts === 1) validFirstTry = !result.errors.length;
    if (!result.errors.length) break;
    convo.push(
      { role: 'assistant', content: raw },
      { role: 'user', content: `Your reply was rejected:\n- ${result.errors.join('\n- ')}\nReturn corrected JSON only, following the schema exactly.` },
    );
  }
  return { ok: !result.errors.length, data: result.data, errors: result.errors, attempts, validFirstTry, raw, latencyMs: performance.now() - started, usage };
}
