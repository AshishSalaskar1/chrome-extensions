const SUPPORTED = /^https?:\/\//i;
const BLOCKED_HOSTS = ['chrome.google.com/webstore', 'chromewebstore.google.com'];

function isSupported(url: string | undefined): boolean {
  if (!url || !SUPPORTED.test(url)) return false;
  return !BLOCKED_HOSTS.some((h) => url.replace(/^https?:\/\//i, '').startsWith(h));
}

async function showUnsupported(tabId: number): Promise<void> {
  await chrome.action.setPopup({ tabId, popup: 'unsupported.html' });
  try {
    await chrome.action.openPopup();
  } catch {
    await chrome.action.setBadgeText({ tabId, text: '!' });
    await chrome.action.setBadgeBackgroundColor({ tabId, color: '#ff6b57' });
  }
}

async function toggle(tab: chrome.tabs.Tab): Promise<void> {
  if (tab.id === undefined) return;
  const tabId = tab.id;
  if (!isSupported(tab.url)) return showUnsupported(tabId);
  try {
    await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] });
    const [result] = await chrome.scripting.executeScript({
      target: { tabId },
      func: () => (window as unknown as { __pageDraw?: { toggle(): string } }).__pageDraw?.toggle(),
    });
    if (result?.result === 'unsupported' || result?.result === undefined) await showUnsupported(tabId);
  } catch {
    await showUnsupported(tabId);
  }
}

chrome.action.onClicked.addListener((tab) => {
  void toggle(tab);
});

// Tab-specific popups/badges reset on navigation; keep this explicit for same-tab reuse.
chrome.tabs.onUpdated.addListener((tabId, info) => {
  if (info.status === 'loading') {
    void chrome.action.setPopup({ tabId, popup: '' });
    void chrome.action.setBadgeText({ tabId, text: '' });
  }
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type === 'options') {
    void chrome.runtime.openOptionsPage();
    return;
  }
  if (msg?.type !== 'capture' || !sender.tab || sender.tab.id === undefined) return;
  const tabId = sender.tab.id;
  const windowId = sender.tab.windowId;

  const isActive = async () => {
    const [active] = await chrome.tabs.query({ active: true, windowId });
    return active?.id === tabId;
  };

  (async () => {
    if (!(await isActive())) throw new Error('This tab is no longer the active tab.');
    const dataUrl = await chrome.tabs.captureVisibleTab(windowId, { format: 'png' });
    if (!(await isActive())) throw new Error('The active tab changed during capture; export aborted.');
    sendResponse({ ok: true, dataUrl });
  })().catch((e: unknown) => {
    sendResponse({ ok: false, error: e instanceof Error ? e.message : String(e) });
  });
  return true;
});
