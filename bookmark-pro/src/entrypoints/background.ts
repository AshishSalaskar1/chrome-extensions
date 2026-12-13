import { defineBackground } from 'wxt/utils/define-background';
import { db } from '@/lib/db';
import { dueReminders, listBookmarks, saveBookmark, setReminder, undoLast, updateBookmark } from '@/lib/repo';
import { flashBadge, refreshBadge } from '@/lib/badge';
import { getPickerState, savePage } from '@/lib/save';
import { getRecentFolders, pushRecentFolder } from '@/lib/recent';
import { isSavableUrl } from '@/lib/url';
import { SNOOZE_MS } from '@/lib/reminders';
import type { Message, PageInfo } from '@/lib/messages';

const MENU_PICK = 'save-pick';
const MENU_INBOX = 'save-inbox';
const MENU_LAST = 'save-last';
const ALARM = 'reminders-tick';

const dashboardUrl = (hash = '') => chrome.runtime.getURL('/dashboard.html') + hash;

async function openDashboard(hash = '') {
  const [existing] = await chrome.tabs.query({ url: chrome.runtime.getURL('/dashboard.html*') });
  if (existing?.id) {
    await chrome.tabs.update(existing.id, { active: true, url: dashboardUrl(hash) });
    if (existing.windowId) await chrome.windows.update(existing.windowId, { focused: true });
  } else {
    await chrome.tabs.create({ url: dashboardUrl(hash) });
  }
}

async function quickSaveToFolder(url: string | undefined, title: string | undefined, favicon: string | undefined, folderId: string | null) {
  if (!isSavableUrl(url)) return flashBadge('✗', '#dc2626');
  const res = await saveBookmark({ url, title, favicon, folderId });
  await pushRecentFolder(folderId);
  await flashBadge(res.duplicate ? '=' : '✓', res.duplicate ? '#d97706' : '#16a34a');
}

async function checkReminders() {
  const due = await dueReminders();
  const { notified = [] } = (await chrome.storage.session.get('notified')) as { notified?: string[] };
  const fresh = due.filter((b) => !notified.includes(b.id));
  for (const b of fresh) {
    await chrome.notifications.create(`rem:${b.id}`, {
      type: 'basic',
      iconUrl: chrome.runtime.getURL('/icon/128.png'),
      title: 'Bookmark reminder',
      message: b.title,
      buttons: [{ title: 'Snooze 3h' }, { title: 'Mark done' }],
      requireInteraction: true,
    });
  }
  await chrome.storage.session.set({ notified: due.map((b) => b.id) });
  await refreshBadge();
}

async function openPalette(tab: chrome.tabs.Tab | undefined, page?: PageInfo) {
  if (tab?.id && isSavableUrl(tab.url)) {
    try {
      await chrome.tabs.sendMessage(tab.id, { type: 'open-palette', page });
      return;
    } catch {
      // content script not present (e.g. tab opened before install): fall through to popup
    }
  }
  try {
    await chrome.action.openPopup();
  } catch {
    await flashBadge('✗', '#dc2626');
  }
}

export default defineBackground(() => {
  chrome.runtime.onInstalled.addListener(async () => {
    await chrome.contextMenus.removeAll();
    chrome.contextMenus.create({ id: MENU_PICK, title: 'Save to folder…', contexts: ['page', 'link'] });
    chrome.contextMenus.create({ id: MENU_INBOX, title: 'Save to Bookmark Pro Inbox', contexts: ['page', 'link'] });
    chrome.contextMenus.create({ id: MENU_LAST, title: 'Save to last used folder', contexts: ['page', 'link'] });
    await chrome.alarms.create(ALARM, { periodInMinutes: 1 });
    await refreshBadge();
  });

  chrome.runtime.onStartup.addListener(() => void chrome.alarms.create(ALARM, { periodInMinutes: 1 }).then(refreshBadge));

  chrome.alarms.onAlarm.addListener((a) => {
    if (a.name === ALARM) void checkReminders();
  });

  chrome.contextMenus.onClicked.addListener(async (info, tab) => {
    // Right-clicking a link saves the link; otherwise the page.
    const url = info.linkUrl ?? info.pageUrl ?? tab?.url;
    const title = info.linkUrl ? info.selectionText || info.linkUrl : tab?.title;
    const favicon = info.linkUrl ? undefined : tab?.favIconUrl;
    if (info.menuItemId === MENU_PICK) {
      if (!isSavableUrl(url)) return flashBadge('✗', '#dc2626');
      return openPalette(tab, info.linkUrl ? { url, title: title ?? url } : undefined);
    }
    let folderId: string | null = null;
    if (info.menuItemId === MENU_LAST) {
      const [last] = await getRecentFolders();
      folderId = last && (await db.folders.get(last)) ? last : null;
    }
    await quickSaveToFolder(url, title, favicon, folderId);
  });

  chrome.commands.onCommand.addListener(async (command, tab) => {
    if (command !== 'quick-save') return;
    const active = tab ?? (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
    await openPalette(active);
  });

  chrome.omnibox.setDefaultSuggestion({ description: 'Search Bookmark Pro: type to find a bookmark' });
  chrome.omnibox.onInputChanged.addListener(async (text, suggest) => {
    const q = text.trim();
    if (!q) return;
    const results = (await listBookmarks({ query: q })).slice(0, 6);
    const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    suggest(results.map((b) => ({ content: b.url, description: `${esc(b.title)} <url>${esc(b.url)}</url>` })));
  });
  chrome.omnibox.onInputEntered.addListener(async (text, disposition) => {
    if (isSavableUrl(text)) {
      if (disposition === 'currentTab') await chrome.tabs.update({ url: text });
      else await chrome.tabs.create({ url: text, active: disposition === 'newForegroundTab' });
    } else {
      await openDashboard(`#/search/${encodeURIComponent(text)}`);
    }
  });

  chrome.notifications.onClicked.addListener(async (id) => {
    if (!id.startsWith('rem:')) return;
    const b = await db.bookmarks.get(id.slice(4));
    if (b) await chrome.tabs.create({ url: b.url });
    await chrome.notifications.clear(id);
  });
  chrome.notifications.onButtonClicked.addListener(async (id, index) => {
    if (!id.startsWith('rem:')) return;
    const bid = id.slice(4);
    if (index === 0) await setReminder(bid, Date.now() + SNOOZE_MS);
    else await updateBookmark(bid, { remindAt: null, status: 'done' }, 'Mark done');
    await chrome.notifications.clear(id);
    await refreshBadge();
  });

  chrome.runtime.onMessage.addListener((msg: Message, _sender, sendResponse) => {
    (async () => {
      switch (msg.type) {
        case 'picker-state':
          return getPickerState(msg.url);
        case 'save-page':
          return savePage(msg.input);
        case 'undo': {
          let label: string | null = null;
          for (let i = 0; i < (msg.steps ?? 1); i++) label = (await undoLast()) ?? label;
          return label;
        }
        case 'open-dashboard':
          return openDashboard(msg.hash);
      }
    })().then(sendResponse);
    return true;
  });
});
