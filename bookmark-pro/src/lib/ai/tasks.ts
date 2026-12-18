import type { Schema } from './structured';

/** Schema for the "organize this bookmark" task: summary, tags, status and a priority. */
export const ORGANIZE_SCHEMA: Schema = {
  type: 'object',
  properties: {
    summary: { type: 'string', minLength: 10, maxLength: 200 },
    tags: { type: 'array', items: { type: 'string', minLength: 1 }, minItems: 1, maxItems: 5 },
    status: { type: 'string', enum: ['inbox', 'to-read', 'done', 'archived'] },
    priority: { type: 'integer', minimum: 1, maximum: 5 },
  },
  required: ['summary', 'tags', 'status', 'priority'],
  additionalProperties: false,
};

export interface OrganizeResult {
  summary: string;
  tags: string[];
  status: 'inbox' | 'to-read' | 'done' | 'archived';
  priority: number;
}

export interface EvalTask {
  id: string;
  prompt: string;
  /** Task-level correctness check on a schema-valid answer. */
  expect: (r: OrganizeResult) => boolean;
}

const ask = (title: string, url: string, notes: string) =>
  `Organize this saved bookmark.\nTitle: ${title}\nURL: ${url}\nNotes: ${notes || '(none)'}`;

export const SYSTEM = 'You organize bookmarks for a personal bookmark manager. Be concise and concrete.';

/** Baseline task set: each reply must be schema-valid and also sensible for the input. */
export const BASELINE_TASKS: EvalTask[] = [
  { id: 'react-docs', prompt: ask('React Hooks reference', 'https://react.dev/reference/react/hooks', 'need for work project'), expect: (r) => r.tags.some((t) => /react|hook|frontend|javascript/i.test(t)) },
  { id: 'recipe-done', prompt: ask('Easy weeknight pasta', 'https://cooking.example.com/pasta', 'already cooked this, loved it'), expect: (r) => r.status === 'done' || r.status === 'archived' },
  { id: 'unread-article', prompt: ask('The history of the compiler', 'https://blog.example.com/compilers', 'read this weekend'), expect: (r) => r.status === 'to-read' },
  { id: 'urgent', prompt: ask('Visa application form', 'https://gov.example.com/visa', 'deadline is tomorrow!'), expect: (r) => r.priority >= 4 },
  { id: 'low-prio', prompt: ask('Funny cat compilation', 'https://video.example.com/cats', 'whenever I am bored'), expect: (r) => r.priority <= 2 },
  { id: 'fresh-save', prompt: ask('Interesting tweet thread', 'https://x.example.com/thread/1', ''), expect: (r) => r.status === 'inbox' || r.status === 'to-read' },
];
