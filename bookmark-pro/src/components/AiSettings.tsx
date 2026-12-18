import { useState } from 'react';
import { Check, Loader2, ShieldCheck } from 'lucide-react';
import { Select } from './ui';
import { clearAiConfig, ensureHostAccess, PROVIDERS, saveAiConfig, type AiConfig, type Provider } from '@/lib/ai/config';
import { testConnection } from '@/lib/ai/llm';

const field = 'h-10 w-full rounded-lg border border-line bg-sunken px-3 text-sm outline-none transition-colors placeholder:text-muted focus:border-brand focus:bg-surface';

export function AiSettings({ initial, onSaved, onCancel }: { initial: AiConfig | null; onSaved: (cfg: AiConfig) => void; onCancel?: () => void }) {
  const [cfg, setCfg] = useState<AiConfig>(initial ?? { provider: 'azure', endpoint: '', model: '', apiKey: '' });
  const [state, setState] = useState<{ kind: 'idle' | 'busy' | 'ok' | 'error'; text?: string }>({ kind: 'idle' });
  const meta = PROVIDERS[cfg.provider];
  const set = (patch: Partial<AiConfig>) => setCfg((c) => ({ ...c, ...patch }));

  async function save() {
    setState({ kind: 'busy', text: 'Checking access…' });
    try {
      new URL(cfg.endpoint.trim());
    } catch {
      return setState({ kind: 'error', text: 'Enter the endpoint as a full URL, e.g. ' + meta.endpointHint });
    }
    if (!cfg.model.trim()) return setState({ kind: 'error', text: `Enter the ${meta.modelLabel.toLowerCase()}.` });
    if (meta.keyRequired && !cfg.apiKey.trim()) return setState({ kind: 'error', text: 'Enter the API key.' });
    // Must be the first await so the permission prompt still counts as a user gesture.
    if (!(await ensureHostAccess(cfg.endpoint))) {
      return setState({ kind: 'error', text: 'Access to that endpoint was not granted, so the extension cannot call it.' });
    }
    const clean = { ...cfg, endpoint: cfg.endpoint.trim(), model: cfg.model.trim(), apiKey: cfg.apiKey.trim() };
    await saveAiConfig(clean);
    setState({ kind: 'busy', text: 'Testing connection…' });
    try {
      await testConnection(clean);
      setState({ kind: 'ok', text: 'Connected' });
      onSaved(clean);
    } catch (e) {
      setState({ kind: 'error', text: (e as Error).message });
    }
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Provider
        <Select
          label="Provider"
          value={cfg.provider}
          options={(Object.keys(PROVIDERS) as Provider[]).map((p) => ({ value: p, label: PROVIDERS[p].label }))}
          onChange={(p) => set({ provider: p, endpoint: PROVIDERS[p].endpointHint.startsWith('https://my-') ? '' : PROVIDERS[p].endpointHint, model: p === 'gemini' || p === 'anthropic' ? PROVIDERS[p].modelHint : cfg.model })}
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Endpoint
        <input className={field} value={cfg.endpoint} placeholder={meta.endpointHint} onChange={(e) => set({ endpoint: e.target.value })} spellCheck={false} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        {meta.modelLabel}
        <input className={field} value={cfg.model} placeholder={meta.modelHint} onChange={(e) => set({ model: e.target.value })} spellCheck={false} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        API key {!meta.keyRequired && <span className="font-normal text-muted">(optional for local models)</span>}
        <input className={field} type="password" value={cfg.apiKey} autoComplete="off" onChange={(e) => set({ apiKey: e.target.value })} />
      </label>

      <p className="flex gap-2 rounded-lg bg-sunken p-3 text-xs leading-relaxed text-muted">
        <ShieldCheck size={16} className="mt-0.5 shrink-0 text-brand" />
        <span>Nothing is sent until you ask a question. Each answer shares only the bookmarks the assistant looks up (titles, URLs, folders, tags, notes) with this provider. The key stays on this device.</span>
      </p>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={state.kind === 'busy'} className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand px-4 text-sm font-medium text-brand-ink transition-opacity disabled:opacity-60">
          {state.kind === 'busy' && <Loader2 size={16} className="animate-spin" />}
          Save and test
        </button>
        {onCancel && <button type="button" className="h-10 rounded-lg px-3 text-sm font-medium text-muted hover:bg-sunken hover:text-ink" onClick={onCancel}>Cancel</button>}
        {initial && (
          <button type="button" className="ml-auto h-10 rounded-lg px-3 text-sm font-medium text-danger hover:bg-sunken" onClick={async () => { await clearAiConfig(); location.reload(); }}>
            Remove key
          </button>
        )}
      </div>
      {state.text && (
        <p role="status" className={`flex items-start gap-2 text-sm ${state.kind === 'error' ? 'text-danger' : state.kind === 'ok' ? 'text-[var(--c2)]' : 'text-muted'}`}>
          {state.kind === 'ok' && <Check size={16} className="mt-0.5 shrink-0" />}
          {state.text}
        </p>
      )}
    </form>
  );
}
