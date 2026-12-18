import { requestTarget, type AiConfig } from './config';

export interface ToolCall {
  id: string;
  type: 'function';
  function: { name: string; arguments: string };
}

export type ChatMessage =
  | { role: 'system' | 'user'; content: string }
  | { role: 'assistant'; content: string | null; tool_calls?: ToolCall[] }
  | { role: 'tool'; tool_call_id: string; content: string };

export interface ToolDef {
  type: 'function';
  function: { name: string; description: string; parameters: Record<string, unknown> };
}

export interface Usage {
  promptTokens: number;
  completionTokens: number;
}

export interface Completion {
  content: string;
  toolCalls: ToolCall[];
  usage?: Usage;
}

interface Delta {
  content?: string | null;
  tool_calls?: { index: number; id?: string; function?: { name?: string; arguments?: string } }[];
}

/** Yields the JSON payload of each `data:` line of a server-sent-events body. */
export async function* parseSse(body: ReadableStream<Uint8Array>): AsyncGenerator<{ choices?: { delta?: Delta }[]; usage?: { prompt_tokens?: number; completion_tokens?: number } | null }> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  for (;;) {
    const { done, value } = await reader.read();
    buf += decoder.decode(value, { stream: !done });
    let nl: number;
    while ((nl = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (data === '[DONE]') return;
      try {
        yield JSON.parse(data);
      } catch {
        // ignore keep-alives and partial garbage
      }
    }
    if (done) return;
  }
}

function friendlyError(status: number, text: string): Error {
  const detail = text.replace(/\s+/g, ' ').slice(0, 240);
  if (status === 401 || status === 403) return new Error(`The provider rejected the API key (${status}). Check the key and that it belongs to this endpoint.`);
  if (status === 404) return new Error(`Endpoint or model not found (404). Check the endpoint URL and the deployment/model name. ${detail}`);
  if (status === 429) return new Error('The provider is rate limiting requests (429). Try again in a moment.');
  return new Error(`Request failed (${status}). ${detail}`);
}

async function post(cfg: AiConfig, body: unknown, signal?: AbortSignal): Promise<Response> {
  const { url, headers } = requestTarget(cfg);
  let last: Error | undefined;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, attempt * 1200));
    let res: Response;
    try {
      res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body), signal });
    } catch (e) {
      if ((e as Error).name === 'AbortError') throw e;
      throw new Error(`Could not reach ${new URL(url).host}. Check the endpoint URL and your connection.`);
    }
    if (res.ok) return res;
    const err = friendlyError(res.status, await res.text());
    if (res.status !== 429 && res.status < 500) throw err;
    last = err;
  }
  throw last!;
}

/** One streamed chat-completions round. Text arrives through onText; tool calls are assembled and returned. */
export async function streamChat(
  cfg: AiConfig,
  messages: ChatMessage[],
  tools: ToolDef[] | undefined,
  onText: (delta: string) => void,
  signal?: AbortSignal,
  opts: { includeUsage?: boolean } = {},
): Promise<Completion> {
  const body = {
    model: cfg.model,
    messages,
    ...(tools ? { tools } : {}),
    stream: true,
    ...(opts.includeUsage ? { stream_options: { include_usage: true } } : {}),
    max_completion_tokens: 2048,
  };
  const res = await post(cfg, body, signal);
  if (!res.body) throw new Error('The provider returned an empty response.');
  let content = '';
  const calls: ToolCall[] = [];
  let usage: Usage | undefined;
  for await (const chunk of parseSse(res.body)) {
    if (chunk.usage) usage = { promptTokens: chunk.usage.prompt_tokens ?? 0, completionTokens: chunk.usage.completion_tokens ?? 0 };
    const delta = chunk.choices?.[0]?.delta;
    if (!delta) continue;
    if (delta.content) {
      content += delta.content;
      onText(delta.content);
    }
    for (const t of delta.tool_calls ?? []) {
      const c = (calls[t.index] ??= { id: '', type: 'function', function: { name: '', arguments: '' } });
      if (t.id) c.id = t.id;
      if (t.function?.name) c.function.name += t.function.name;
      if (t.function?.arguments) c.function.arguments += t.function.arguments;
    }
  }
  return { content, toolCalls: calls.filter(Boolean), usage };
}

/** Cheap connectivity check used by the settings form. */
export async function testConnection(cfg: AiConfig): Promise<void> {
  const out = await streamChat(cfg, [{ role: 'user', content: 'Reply with the single word: ok' }], undefined, () => {});
  if (!out.content.trim()) throw new Error('Connected, but the model returned no text.');
}
