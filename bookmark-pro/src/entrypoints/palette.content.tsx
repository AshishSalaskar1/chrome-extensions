import { createRoot, type Root } from 'react-dom/client';
import { defineContentScript } from 'wxt/utils/define-content-script';
import { createShadowRootUi, type ShadowRootContentScriptUi } from 'wxt/utils/content-script-ui/shadow-root';
import { SavePicker } from '@/components/SavePicker';
import type { PageInfo } from '@/lib/messages';

function currentPage(): PageInfo {
  const icon = document.querySelector<HTMLLinkElement>('link[rel~="icon"]')?.href;
  return { url: location.href, title: document.title, favicon: icon || `${location.origin}/favicon.ico` };
}

export default defineContentScript({
  matches: ['http://*/*', 'https://*/*'],
  cssInjectionMode: 'ui',
  async main(ctx) {
    let ui: ShadowRootContentScriptUi<Root> | null = null;

    const close = () => {
      ui?.remove();
      ui = null;
    };

    async function open(override?: PageInfo) {
      if (ui) return close();
      ui = await createShadowRootUi<Root>(ctx, {
        name: 'bookmark-pro-palette',
        position: 'overlay',
        zIndex: 2147483647,
        anchor: 'body',
        onMount(container) {
          const backdrop = document.createElement('div');
          Object.assign(backdrop.style, {
            position: 'fixed', inset: '0', display: 'flex', justifyContent: 'center',
            alignItems: 'center', background: 'rgba(0,0,0,.35)',
          });
          const card = document.createElement('div');
          Object.assign(card.style, { width: 'min(560px, 92vw)', boxShadow: '0 20px 60px rgba(0,0,0,.35)', borderRadius: '12px' });
          backdrop.append(card);
          container.append(backdrop);
          backdrop.addEventListener('mousedown', (e) => e.target === backdrop && close());
          const root = createRoot(card);
          root.render(<SavePicker page={override ?? currentPage()} onClose={close} />);
          return root;
        },
        onRemove: (root) => root?.unmount(),
      });
      ui.mount();
    }

    chrome.runtime.onMessage.addListener((msg) => {
      if (msg?.type === 'open-palette') void open(msg.page);
    });
  },
});
