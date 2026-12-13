import { countDueReminders } from './repo';

let flashTimer: ReturnType<typeof setTimeout> | undefined;

/** Shows the number of due reminders on the toolbar icon. */
export async function refreshBadge() {
  const n = await countDueReminders();
  await chrome.action.setBadgeBackgroundColor({ color: '#dc2626' });
  await chrome.action.setBadgeText({ text: n ? String(n) : '' });
}

/** Short confirmation on the icon (e.g. after a right-click save), then back to the reminder count. */
export async function flashBadge(text: string, color = '#16a34a') {
  clearTimeout(flashTimer);
  await chrome.action.setBadgeBackgroundColor({ color });
  await chrome.action.setBadgeText({ text });
  flashTimer = setTimeout(() => void refreshBadge(), 1800);
}
