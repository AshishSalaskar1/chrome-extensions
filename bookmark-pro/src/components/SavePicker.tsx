import { useEffect, useMemo, useRef, useState } from 'react';
import { send, type PageInfo, type PickerState, type SavePageResult } from '@/lib/messages';
import { folderPath } from '@/lib/folders';
import { fuzzyFilter, parsePickerInput } from '@/lib/fuzzy';
import { cvar, folderIndex, STATUS_OPTIONS } from '@/lib/colors';
import type { Status } from '@/lib/types';
import { useTheme } from '@/lib/theme';
import './picker.css';

interface Item {
  key: string;
  label: string;
  folderId: string | null;
  create?: string;
  hint?: string;
  color?: number;
  /** Folder id to open when the row's chevron is clicked */
  enter?: string;
}

interface Props {
  page: PageInfo;
  onClose?: () => void;
}

export function SavePicker({ page, onClose }: Props) {
  const { resolved } = useTheme();
  const [state, setState] = useState<PickerState | null>(null);
  const [raw, setRaw] = useState('');
  const [active, setActive] = useState(0);
  const [result, setResult] = useState<SavePageResult | null>(null);
  const [undone, setUndone] = useState(false);
  const [browseId, setBrowseId] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>('to-read');
  const inputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    void send<PickerState>({ type: 'picker-state', url: page.url }).then(setState);
    inputRef.current?.focus();
    return () => clearTimeout(closeTimer.current);
  }, [page.url]);

  const { query, tags } = useMemo(() => parsePickerInput(raw), [raw]);

  const items = useMemo<Item[]>(() => {
    if (!state) return [];
    const withPath = state.folders.map((f) => ({ f, path: folderPath(state.folders, f.id) }));
    const hasKids = (id: string) => state.folders.some((f) => f.parentId === id);
    const out: Item[] = [];
    if (query) {
      if ('inbox'.startsWith(query.toLowerCase())) out.push({ key: 'inbox', label: 'Inbox', folderId: null, hint: 'unsorted' });
      for (const x of fuzzyFilter(withPath.sort((a, b) => a.path.localeCompare(b.path)), query, (v) => v.path)) {
        out.push({ key: x.f.id, label: x.path, folderId: x.f.id, color: folderIndex(x.f) });
      }
      if (!withPath.some((x) => x.path.toLowerCase() === query.toLowerCase())) {
        out.push({ key: 'create', label: `Create “${query}”`, folderId: null, create: query, hint: 'use / for subfolders' });
      }
      return out;
    }
    if (browseId) {
      const here = withPath.find((x) => x.f.id === browseId);
      if (here) out.push({ key: `here:${browseId}`, label: `Save in ${here.f.name}`, folderId: browseId, color: folderIndex(here.f), hint: 'this folder' });
    } else {
      out.push({ key: 'inbox', label: 'Inbox', folderId: null, hint: 'unsorted' });
      for (const id of state.recentFolderIds) {
        const hit = withPath.find((x) => x.f.id === id);
        if (hit) out.push({ key: `r:${id}`, label: hit.path, folderId: id, hint: 'recent', color: folderIndex(hit.f) });
      }
    }
    const kids = state.folders.filter((f) => (f.parentId ?? null) === browseId).sort((a, b) => a.name.localeCompare(b.name));
    for (const f of kids) out.push({ key: f.id, label: f.name, folderId: f.id, color: folderIndex(f), enter: hasKids(f.id) ? f.id : undefined });
    return out;
  }, [state, query, browseId]);

  const crumbs = useMemo(() => {
    const out: { id: string | null; name: string }[] = [];
    for (let cur = browseId; cur; ) {
      const f = state?.folders.find((x) => x.id === cur);
      if (!f) break;
      out.unshift({ id: f.id, name: f.name });
      cur = f.parentId;
    }
    return out;
  }, [state, browseId]);

  const enter = (id: string | null) => { setBrowseId(id); setActive(0); };

  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    rootRef.current?.querySelector('.bp-item.active')?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  async function pick(item: Item) {
    if (result) return;
    const res = await send<SavePageResult>({
      type: 'save-page',
      input: { ...page, folderId: item.folderId, newFolderPath: item.create, tags, status },
    });
    setResult(res);
    if (onClose) closeTimer.current = setTimeout(onClose, 4000);
  }

  async function undo() {
    if (!result) return;
    clearTimeout(closeTimer.current);
    await send({ type: 'undo', steps: result.undoSteps });
    setUndone(true);
    if (onClose) closeTimer.current = setTimeout(onClose, 1200);
  }

  function onKey(e: React.KeyboardEvent) {
    e.stopPropagation();
    if (e.key === 'Escape') onClose?.();
    else if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, items.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === 'Enter' && items[active]) void pick(items[active]);
    else if (e.key === 'ArrowRight' && !raw && items[active]?.enter) { e.preventDefault(); enter(items[active].enter!); }
    else if ((e.key === 'ArrowLeft' || e.key === 'Backspace') && !raw && browseId) { e.preventDefault(); enter(crumbs.length > 1 ? crumbs[crumbs.length - 2].id : null); }
    else if (e.key === 'z' && (e.ctrlKey || e.metaKey) && result && !undone) { e.preventDefault(); void undo(); }
  }

  const existingPath = state?.existing ? (state.existing.folderId ? folderPath(state.folders, state.existing.folderId) : 'Inbox') : null;

  return (
    <div className="bp-root" data-theme={resolved} ref={rootRef} onKeyDown={onKey} tabIndex={-1}>
      <div className="bp-head">
        {page.favicon && <img src={page.favicon} alt="" className="bp-fav" />}
        <div className="bp-title" title={page.title}>{page.title || page.url}</div>
      </div>
      {result ? (
        <div className="bp-result">
          <div className="bp-ok">
            {undone ? 'Undone' : result.duplicate ? (result.moved ? `Already saved — moved to ${result.folderName}` : `Already saved in ${result.folderName}`) : `Saved to ${result.folderName}`}
          </div>
          {!undone && <button className="bp-btn" onClick={undo}>Undo <kbd>Ctrl Z</kbd></button>}
        </div>
      ) : (
        <>
          <input
            ref={inputRef}
            className="bp-input"
            placeholder="Pick a folder…  add #tags  ·  Dev/React creates a path"
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            autoFocus
          />
          {existingPath && <div className="bp-note">Already saved in {existingPath}. Picking a folder moves it.</div>}
          {tags.length > 0 && <div className="bp-tags">{tags.map((t) => <span key={t} className="bp-tag">#{t}</span>)}</div>}
          <div className="bp-status" role="radiogroup" aria-label="Status">
            <span className="bp-status-label">Save as</span>
            {STATUS_OPTIONS.map((o) => (
              <button
                key={o.value}
                type="button"
                role="radio"
                aria-checked={status === o.value}
                className={`bp-chip${status === o.value ? ' on' : ''}`}
                onClick={() => { setStatus(o.value); inputRef.current?.focus(); }}
              >
                <span className="bp-chip-dot" style={{ background: o.dot }} />{o.label}
              </button>
            ))}
          </div>
          {!query && browseId && (
            <div className="bp-crumbs">
              <button className="bp-back" aria-label="Back" onClick={() => enter(crumbs.length > 1 ? crumbs[crumbs.length - 2].id : null)}>‹</button>
              <button className="bp-crumb" onClick={() => enter(null)}>All folders</button>
              {crumbs.map((c) => (
                <span key={c.id} className="bp-crumb-wrap">
                  <span className="bp-sep">/</span>
                  <button className="bp-crumb" onClick={() => enter(c.id)}>{c.name}</button>
                </span>
              ))}
            </div>
          )}
          <div className="bp-list" role="listbox">
            {items.map((it, i) => (
              <div
                key={it.key}
                role="option"
                aria-selected={i === active}
                className={`bp-item${i === active ? ' active' : ''}${it.create ? ' create' : ''}`}
                onMouseMove={() => setActive(i)}
                onClick={() => void pick(it)}
              >
                <span className="bp-dot" style={it.color === undefined ? undefined : { background: cvar(it.color) }} data-kind={it.create ? 'create' : it.color === undefined ? 'inbox' : 'folder'} />
                <span className="bp-label">{it.label}</span>
                {it.hint && <span className="bp-hint">{it.hint}</span>}
                {it.enter && (
                  <button className="bp-go" aria-label={`Open ${it.label}`} title="Open folder" onClick={(e) => { e.stopPropagation(); enter(it.enter!); inputRef.current?.focus(); }}>›</button>
                )}
              </div>
            ))}
            {state && items.length === 0 && <div className="bp-empty">No folders yet. Type a name to create one.</div>}
          </div>
          <div className="bp-foot"><kbd>↑↓</kbd> move <kbd>→</kbd> open <kbd>←</kbd> back <kbd>Enter</kbd> save <kbd>Esc</kbd> close</div>
        </>
      )}
    </div>
  );
}
