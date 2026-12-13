import { useEffect, useRef, useState } from 'react';
import { ArrowUp, Check, Loader2, RotateCcw, Settings2, Square } from 'lucide-react';
import { Markdown } from './Markdown';
import { AiSettings } from './AiSettings';
import { IconButton } from './ui';
import { isConfigured, loadAiConfig, type AiConfig } from '@/lib/ai/config';
import { runChat, type ChatEvent } from '@/lib/ai/chat';

interface Step {
  id: string;
  state: 'running' | 'done';
  label: string;
  detail?: string;
}

interface Msg {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  steps?: Step[];
  error?: string;
}

const STORE = 'chat-history';
const SUGGESTIONS = [
  'What should I read first?',
  'What reminders are overdue or coming up?',
  'Summarize what is sitting in my inbox',
  'What has been waiting the longest?',
  'Which folders have the most unread items?',
];

const loadHistory = (): Msg[] => {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? '[]');
  } catch {
    return [];
  }
};

const uid = () => crypto.randomUUID();

function StepChip({ s }: { s: Step }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-sunken px-2.5 py-1 text-xs text-muted">
      {s.state === 'running' ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} className="text-[var(--c2)]" />}
      {s.label}
      {s.detail && <span className="text-ink/70">· {s.detail}</span>}
    </span>
  );
}

export function ChatView() {
  const [cfg, setCfg] = useState<AiConfig | null | undefined>(undefined);
  const [editing, setEditing] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>(loadHistory);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { void loadAiConfig().then(setCfg); }, []);
  useEffect(() => {
    if (!busy) localStorage.setItem(STORE, JSON.stringify(msgs.slice(-40)));
  }, [msgs, busy]);
  useEffect(() => { bottom.current?.scrollIntoView({ block: 'end' }); }, [msgs]);
  useEffect(() => {
    const el = input.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [draft]);
  useEffect(() => () => { abort.current?.abort(); }, []);

  if (cfg === undefined) return null;

  if (!isConfigured(cfg) || editing) {
    return (
      <div className="mx-auto flex max-w-xl flex-col gap-5 py-6">
        <div>
          <h2 className="text-lg font-semibold">{editing ? 'AI settings' : 'Connect a model to chat with your bookmarks'}</h2>
          <p className="mt-1 text-sm text-muted">Ask what is pending, what is overdue or what you saved about a topic. Bring your own model: Azure AI Foundry, OpenAI, or a local one such as Ollama.</p>
        </div>
        <AiSettings initial={cfg} onSaved={(c) => { setCfg(c); setEditing(false); }} onCancel={editing ? () => setEditing(false) : undefined} />
      </div>
    );
  }

  const patchLast = (fn: (m: Msg) => Msg) => setMsgs((all) => all.map((m, i) => (i === all.length - 1 ? fn(m) : m)));

  function onEvent(e: ChatEvent) {
    if (e.type === 'text') patchLast((m) => ({ ...m, content: m.content + e.delta }));
    else if (e.type === 'reset') patchLast((m) => ({ ...m, content: '' }));
    else {
      patchLast((m) => {
        const steps = m.steps ?? [];
        const next = steps.some((s) => s.id === e.id) ? steps.map((s) => (s.id === e.id ? { ...s, ...e } : s)) : [...steps, { id: e.id, state: e.state, label: e.label, detail: e.detail }];
        return { ...m, steps: next };
      });
    }
  }

  async function send(text: string) {
    const q = text.trim();
    if (!q || busy || !cfg) return;
    const history = [...msgs, { id: uid(), role: 'user' as const, content: q }];
    setMsgs([...history, { id: uid(), role: 'assistant', content: '' }]);
    setDraft('');
    setBusy(true);
    const ctl = new AbortController();
    abort.current = ctl;
    try {
      const turns = history.filter((m) => m.content && !m.error).map((m) => ({ role: m.role, content: m.content }));
      const final = await runChat(cfg, turns, onEvent, ctl.signal);
      patchLast((m) => (final ? { ...m, content: final } : m.content ? m : { ...m, error: 'The model did not produce an answer. Try rephrasing.' }));
    } catch (e) {
      if ((e as Error).name !== 'AbortError') patchLast((m) => ({ ...m, error: (e as Error).message }));
    } finally {
      setBusy(false);
      abort.current = null;
      input.current?.focus();
    }
  }

  const reset = () => { abort.current?.abort(); setMsgs([]); localStorage.removeItem(STORE); };

  return (
    <div className="mx-auto flex h-full max-w-3xl flex-col">
      <div className="flex items-center gap-2 pb-2">
        <span className="min-w-0 flex-1 truncate text-xs text-muted">{cfg.model} · {cfg.provider === 'azure' ? 'Azure AI Foundry' : new URL(cfg.endpoint).host}</span>
        <IconButton label="New chat" onClick={reset} disabled={msgs.length === 0}><RotateCcw size={18} /></IconButton>
        <IconButton label="AI settings" onClick={() => setEditing(true)}><Settings2 size={18} /></IconButton>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pr-1" aria-live="polite">
        {msgs.length === 0 ? (
          <div className="flex h-full flex-col items-start justify-center gap-5 pb-10">
            <div>
              <h2 className="text-2xl font-semibold">What do you want to know?</h2>
              <p className="mt-1 text-sm text-muted">I look through your saved pages, folders, tags and reminders to answer.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => (
                <button key={s} onClick={() => void send(s)} className="rounded-full border border-line bg-surface px-3.5 py-2 text-sm transition-colors hover:border-brand hover:bg-brand-soft">{s}</button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-5 pb-4">
            {msgs.map((m, i) =>
              m.role === 'user' ? (
                <div key={m.id} className="ml-auto max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-brand-soft px-4 py-2.5">{m.content}</div>
              ) : (
                <div key={m.id} className="flex max-w-[95%] flex-col gap-2.5">
                  {m.steps && m.steps.length > 0 && <div className="flex flex-wrap gap-1.5">{m.steps.map((s) => <StepChip key={s.id} s={s} />)}</div>}
                  {m.content ? <Markdown text={m.content} /> : busy && i === msgs.length - 1 && !m.error ? (
                    <span className="inline-flex items-center gap-2 text-sm text-muted"><Loader2 size={15} className="animate-spin" /> Thinking…</span>
                  ) : null}
                  {m.error && <p role="alert" className="rounded-lg border border-danger/40 bg-sunken px-3 py-2 text-sm text-danger">{m.error}</p>}
                </div>
              ),
            )}
            <div ref={bottom} />
          </div>
        )}
      </div>

      <form
        className="flex items-end gap-2 rounded-2xl border border-line bg-surface p-2 shadow-card transition-colors focus-within:border-brand"
        onSubmit={(e) => { e.preventDefault(); void send(draft); }}
      >
        <textarea
          ref={input}
          rows={1}
          value={draft}
          autoFocus
          placeholder="Ask about your bookmarks"
          aria-label="Message"
          className="max-h-40 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-sm outline-none focus:outline-none focus-visible:outline-none placeholder:text-muted"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(draft); }
            e.stopPropagation();
          }}
        />
        {busy ? (
          <IconButton label="Stop" type="button" size="lg" tone="brand" onClick={() => abort.current?.abort()}><Square size={18} fill="currentColor" /></IconButton>
        ) : (
          <button aria-label="Send" title="Send" disabled={!draft.trim()} className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand text-brand-ink transition-[opacity,transform] active:scale-95 disabled:opacity-40">
            <ArrowUp size={20} />
          </button>
        )}
      </form>
      <p className="px-2 pt-1.5 text-center text-xs text-muted">Read-only: the assistant can look things up but never changes your bookmarks. Answers can be wrong; open the links to check.</p>
    </div>
  );
}
