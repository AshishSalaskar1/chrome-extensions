import { useRef } from 'react';
import { Database, Download, FileUp, Upload } from 'lucide-react';
import { exportAll, importBackup, importChromeTree, type ChromeNode } from '@/lib/repo';
import { useToast } from '@/lib/toast';
import { Menu, MenuItem } from './ui';

export function DataMenu() {
  const fileRef = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const summary = (r: { bookmarks: number; folders: number; skipped: number }) =>
    `Imported ${r.bookmarks} bookmarks, ${r.folders} folders` + (r.skipped ? ` (${r.skipped} duplicates skipped)` : '');

  async function importChrome() {
    const tree = await chrome.bookmarks.getTree();
    toast.show(summary(await importChromeTree(tree as ChromeNode[])));
  }

  async function exportJson() {
    const blob = new Blob([JSON.stringify(await exportAll(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `bookmark-pro-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function importJson(file: File) {
    try {
      toast.show(summary(await importBackup(JSON.parse(await file.text()))));
    } catch (e) {
      toast.show(`Import failed: ${(e as Error).message}`, false);
    }
  }

  return (
    <>
      <Menu
        width="w-72"
        trigger={(open, toggle) => (
          <button onClick={toggle} aria-expanded={open} className={`inline-flex h-10 items-center gap-2 rounded-lg border border-line px-4 text-sm font-medium transition-colors hover:bg-sunken ${open ? 'bg-sunken' : 'bg-surface'}`}>
            <Database size={18} /> Data
          </button>
        )}
      >
        {(close) => (
          <>
            <MenuItem icon={<Download size={18} />} hint="Plain copy, nothing is reorganized" onClick={() => { close(); void importChrome(); }}>Import Chrome bookmarks</MenuItem>
            <MenuItem icon={<Upload size={18} />} onClick={() => { close(); void exportJson(); }}>Export backup (JSON)</MenuItem>
            <MenuItem icon={<FileUp size={18} />} onClick={() => { close(); fileRef.current?.click(); }}>Import backup (JSON)</MenuItem>
          </>
        )}
      </Menu>
      <input ref={fileRef} type="file" accept="application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void importJson(f); e.target.value = ''; }} />
    </>
  );
}
