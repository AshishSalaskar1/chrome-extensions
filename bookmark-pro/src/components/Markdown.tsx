import type { ReactNode } from 'react';

const INLINE = /(\*\*[^*\n]+\*\*|`[^`\n]+`|\[[^\]\n]+\]\(https?:\/\/[^)\s]+\))/g;

function inline(text: string): ReactNode[] {
  return text.split(INLINE).map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) return <code key={i} className="rounded bg-sunken px-1 py-0.5 font-mono text-[0.85em]">{part.slice(1, -1)}</code>;
    const link = /^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/.exec(part);
    if (link) return <a key={i} href={link[2]} target="_blank" rel="noreferrer" className="font-medium text-brand underline-offset-2 hover:underline">{link[1]}</a>;
    return part;
  });
}

type Block = { kind: 'p'; text: string } | { kind: 'h'; text: string } | { kind: 'ul' | 'ol'; items: string[] };

function parse(src: string): Block[] {
  const blocks: Block[] = [];
  for (const line of src.replace(/\r/g, '').split('\n')) {
    const ul = /^\s*[-*•]\s+(.*)$/.exec(line);
    const ol = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    const h = /^#{1,4}\s+(.*)$/.exec(line);
    const prev = blocks[blocks.length - 1];
    if (ul || ol) {
      const kind = ul ? 'ul' : 'ol';
      const text = (ul ?? ol)![1];
      if (prev && prev.kind === kind) (prev as { items: string[] }).items.push(text);
      else blocks.push({ kind, items: [text] });
    } else if (h) blocks.push({ kind: 'h', text: h[1] });
    else if (!line.trim()) blocks.push({ kind: 'p', text: '' });
    else if (prev && prev.kind === 'p' && prev.text) prev.text += '\n' + line;
    else blocks.push({ kind: 'p', text: line });
  }
  return blocks.filter((b) => b.kind !== 'p' || b.text);
}

/** Small, safe Markdown subset for assistant replies: paragraphs, lists, headings, **bold**, `code` and http(s) links. */
export function Markdown({ text }: { text: string }) {
  return (
    <div className="flex flex-col gap-2.5 leading-relaxed">
      {parse(text).map((b, i) => {
        if (b.kind === 'h') return <h3 key={i} className="mt-1 font-semibold">{inline(b.text)}</h3>;
        if (b.kind === 'p') return <p key={i} className="whitespace-pre-line">{inline(b.text)}</p>;
        const Tag: 'ul' | 'ol' = b.kind;
        return (
          <Tag key={i} className={`flex flex-col gap-1.5 pl-5 ${b.kind === 'ul' ? 'list-disc' : 'list-decimal'} marker:text-muted`}>
            {b.items.map((it, j) => <li key={j}>{inline(it)}</li>)}
          </Tag>
        );
      })}
    </div>
  );
}
