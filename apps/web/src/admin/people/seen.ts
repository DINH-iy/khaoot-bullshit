import type { TextKeyOf } from '../../i18n/texts.js';

const MINUTE = 60_000; const DAY = 24 * 60 * MINUTE;
const startOfDay = (moment: Date) => new Date(moment.getFullYear(), moment.getMonth(), moment.getDate()).getTime();
const clock = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const full = new Intl.DateTimeFormat('en-GB', { dateStyle: 'full', timeStyle: 'short', hourCycle: 'h23' });

export type Seen = { key: TextKeyOf<'admin-people'>; vars?: Record<string, string | number>; online: boolean };
/**
 * When a person was last seen, in words (board Adm_people): online in the last 5 minutes, then “today 10:04”,
 * “yesterday”, “3 days ago”, “last week”, “2 weeks ago”, “last month”, “2 months ago”; never without a phone.
 */
export function seenWords(iso: string | null, now = new Date()): Seen {
  if (!iso) return { key: 'seenNever', online: false };
  const moment = new Date(iso); const ago = now.getTime() - moment.getTime();
  if (ago < 5 * MINUTE) return { key: 'seenOnline', online: true };
  const days = Math.round((startOfDay(now) - startOfDay(moment)) / DAY);
  if (days <= 0) return { key: 'seenToday', vars: { time: clock.format(moment) }, online: false };
  if (days === 1) return { key: 'seenYesterday', online: false };
  if (days < 7) return { key: 'seenDaysAgo', vars: { count: days }, online: false };
  if (days < 14) return { key: 'seenLastWeek', online: false };
  if (days < 30) return { key: 'seenWeeksAgo', vars: { count: Math.floor(days / 7) }, online: false };
  if (days < 60) return { key: 'seenLastMonth', online: false };
  return { key: 'seenMonthsAgo', vars: { count: Math.floor(days / 30) }, online: false };
}
/** When something happened, in the same words (a feedback report: “today 21:14”, “yesterday”…; never “online”). */
export function whenWords(iso: string, now = new Date()): Seen {
  const seen = seenWords(iso, now);
  return seen.online ? { key: 'seenToday', vars: { time: clock.format(new Date(iso)) }, online: false } : seen;
}
/** The whole moment, for a tooltip. */
export const fullMoment = (iso: string) => full.format(new Date(iso));
