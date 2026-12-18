export type Provider = 'azure' | 'openai' | 'gemini' | 'anthropic';

export interface AiConfig {
  provider: Provider;
  endpoint: string;
  /** Azure: deployment name. OpenAI-compatible: model id. */
  model: string;
  apiKey: string;
}

export const PROVIDERS: Record<Provider, { label: string; endpointHint: string; modelLabel: string; modelHint: string; keyRequired: boolean }> = {
  azure: {
    label: 'Azure AI Foundry (Azure OpenAI)',
    endpointHint: 'https://my-resource.openai.azure.com',
    modelLabel: 'Deployment name',
    modelHint: 'gpt-5.4-mini',
    keyRequired: true,
  },
  gemini: {
    label: 'Google Gemini (Flash)',
    endpointHint: 'https://generativelanguage.googleapis.com/v1beta/openai',
    modelLabel: 'Model',
    modelHint: 'gemini-2.5-flash',
    keyRequired: true,
  },
  anthropic: {
    label: 'Anthropic Claude (Haiku)',
    endpointHint: 'https://api.anthropic.com/v1',
    modelLabel: 'Model',
    modelHint: 'claude-haiku-4-5',
    keyRequired: true,
  },
  openai: {
    label: 'OpenAI-compatible (OpenAI, Ollama, LM Studio…)',
    endpointHint: 'https://api.openai.com/v1',
    modelLabel: 'Model',
    modelHint: 'gpt-4o-mini',
    keyRequired: false,
  },
};

const KEY = 'ai-config';

export async function loadAiConfig(): Promise<AiConfig | null> {
  const r = await chrome.storage.local.get(KEY);
  return (r[KEY] as AiConfig | undefined) ?? null;
}

export const saveAiConfig = (cfg: AiConfig) => chrome.storage.local.set({ [KEY]: cfg });
export const clearAiConfig = () => chrome.storage.local.remove(KEY);

export function isConfigured(cfg: AiConfig | null): cfg is AiConfig {
  if (!cfg) return false;
  return !!cfg.endpoint.trim() && !!cfg.model.trim() && (!PROVIDERS[cfg.provider].keyRequired || !!cfg.apiKey.trim());
}

/** Chat-completions URL and auth headers for a config. */
export function requestTarget(cfg: AiConfig): { url: string; headers: Record<string, string> } {
  const raw = cfg.endpoint.trim().replace(/\/+$/, '');
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (cfg.provider === 'azure') {
    headers['api-key'] = cfg.apiKey.trim();
    const base = /\/openai\/v1$/.test(raw) ? raw : `${new URL(raw).origin}/openai/v1`;
    return { url: `${base}/chat/completions`, headers };
  }
  if (cfg.apiKey.trim()) headers.Authorization = `Bearer ${cfg.apiKey.trim()}`;
  return { url: `${raw}/chat/completions`, headers };
}

/** Asks the browser for access to the endpoint's origin (must run inside a click handler). */
export async function ensureHostAccess(endpoint: string): Promise<boolean> {
  const origins = [`${new URL(endpoint.trim()).origin}/*`];
  if (await chrome.permissions.contains({ origins })) return true;
  return chrome.permissions.request({ origins });
}
