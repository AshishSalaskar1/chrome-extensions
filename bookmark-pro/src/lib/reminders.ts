export interface ReminderPreset {
  label: string;
  at: (now?: Date) => number;
}

const atHour = (d: Date, h: number) => {
  const x = new Date(d);
  x.setHours(h, 0, 0, 0);
  return x;
};

export const REMINDER_PRESETS: ReminderPreset[] = [
  {
    label: 'Later today',
    at: (now = new Date()) => (now.getHours() < 16 ? atHour(now, 18) : new Date(now.getTime() + 3 * 3600_000)).getTime(),
  },
  {
    label: 'Tomorrow',
    at: (now = new Date()) => atHour(new Date(now.getTime() + 86400_000), 9).getTime(),
  },
  {
    label: 'This weekend',
    at: (now = new Date()) => {
      const days = (6 - now.getDay() + 7) % 7 || 7;
      return atHour(new Date(now.getTime() + days * 86400_000), 10).getTime();
    },
  },
  {
    label: 'Next week',
    at: (now = new Date()) => {
      const days = (8 - now.getDay()) % 7 || 7;
      return atHour(new Date(now.getTime() + days * 86400_000), 9).getTime();
    },
  },
  {
    label: 'In a month',
    at: (now = new Date()) => {
      const d = new Date(now);
      d.setMonth(d.getMonth() + 1);
      return atHour(d, 9).getTime();
    },
  },
];

export const SNOOZE_MS = 3 * 3600_000;

export function describeReminder(ts: number, now = Date.now()): string {
  const diff = ts - now;
  const abs = Math.abs(diff);
  const mins = Math.round(abs / 60000);
  const hrs = Math.round(abs / 3600_000);
  const days = Math.round(abs / 86400_000);
  const span = mins < 60 ? `${Math.max(mins, 1)}m` : hrs < 48 ? `${hrs}h` : `${days}d`;
  return diff < 0 ? `overdue by ${span}` : `in ${span}`;
}
