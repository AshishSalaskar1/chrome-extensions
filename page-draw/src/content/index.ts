import { Editor, loadAll, watchPlacement } from './editor';

interface PageDraw {
  toggle(): 'opened' | 'closed' | 'unsupported';
}

declare global {
  interface Window {
    __pageDraw?: PageDraw;
  }
}

// The service worker injects this file on each activation; the first run installs the
// editor and later runs only re-use it (via the toggle call that follows injection).
if (!window.__pageDraw) {
  let editor: Editor | null = null;
  let lastKey = pageKey();
  const ready = loadAll().then(({ prefs, placement }) => {
    editor = new Editor(prefs, placement);
    watchPlacement((p) => editor?.setPlacement(p));
  });

  function pageKey(): string {
    return location.pathname + location.search;
  }

  // Path/query changes clear the drawing; hash-only changes keep it.
  const checkNavigation = () => {
    const key = pageKey();
    if (key === lastKey) return;
    lastKey = key;
    editor?.resetSession();
  };
  window.addEventListener('popstate', checkNavigation);
  window.addEventListener('hashchange', checkNavigation);
  (window as unknown as { navigation?: EventTarget }).navigation?.addEventListener('currententrychange', checkNavigation);
  window.setInterval(checkNavigation, 300);

  window.__pageDraw = {
    toggle() {
      if (!/^text\/html|application\/xhtml/.test(document.contentType)) return 'unsupported';
      if (!editor) {
        // Preferences are still loading; open as soon as they are.
        void ready.then(() => editor!.show());
        return 'opened';
      }
      if (editor.isOpen) {
        editor.hide();
        return 'closed';
      }
      editor.show();
      return 'opened';
    },
  };
}
