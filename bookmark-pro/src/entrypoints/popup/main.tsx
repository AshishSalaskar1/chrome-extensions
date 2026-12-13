import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { SavePicker } from '@/components/SavePicker';
import { send, type PageInfo } from '@/lib/messages';
import { isSavableUrl } from '@/lib/url';
import { cachedTheme, resolveTheme, useTheme } from '@/lib/theme';

document.documentElement.dataset.theme = resolveTheme(cachedTheme());

function Popup() {
  const { resolved } = useTheme();
  useEffect(() => { document.documentElement.dataset.theme = resolved; document.body.style.background = resolved === 'dark' ? '#1d1c1a' : '#fff'; }, [resolved]);
  const [page, setPage] = useState<PageInfo | null | undefined>(undefined);

  useEffect(() => {
    void chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
      setPage(isSavableUrl(tab?.url) ? { url: tab.url, title: tab.title ?? '', favicon: tab.favIconUrl } : null);
    });
  }, []);

  const openDashboard = () => send({ type: 'open-dashboard' }).then(() => window.close());

  return (
    <div className="bp-popup" style={{ font: '14px system-ui', color: 'var(--fg, CanvasText)' }}>
      {page === undefined ? null : page ? (
        <SavePicker page={page} onClose={() => window.close()} />
      ) : (
        <div style={{ padding: 16 }}>This page can’t be bookmarked (only http/https pages).</div>
      )}
      <div style={{ padding: '8px 14px', borderTop: '1px solid #8884', background: resolved === 'dark' ? '#1d1c1a' : '#fff' }}>
        <button onClick={openDashboard} style={{ all: 'unset', cursor: 'pointer', color: resolved === 'dark' ? '#9aa8ff' : '#2b3fb8', fontWeight: 500, fontSize: 13 }}>
          Open dashboard →
        </button>
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Popup />
  </StrictMode>,
);
