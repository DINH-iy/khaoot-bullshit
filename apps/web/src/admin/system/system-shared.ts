import type { TextKeyOf, Translate } from '../../i18n/texts.js';

// What the System pages (step 9.4) share: their texts' type, the error words, sizes and durations.
export type SystemT = Translate<TextKeyOf<'admin-system'>>;

export const explain = (t: SystemT, cause: unknown) => cause instanceof Error && cause.message === 'UNAUTHORIZED' ? t('signedOut') : t('unreachable');

/** Bytes as the boards write them: “1.9 GB”, “640 MB”, “12 KB”. */
export const bytes = (value: number) => value < 1024 ? `${value} B` : value < 1024 ** 2 ? `${Math.round(value / 1024)} KB`
  : value < 1024 ** 3 ? `${Math.round(value / 1024 ** 2)} MB` : `${(value / 1024 ** 3).toFixed(1)} GB`;

/** A length of time in a few words: “42 min”, “5 h”, “12 days”. */
export function duration(t: SystemT, seconds: number) {
  if (seconds < 3600) return t('durationMinutes', { count: Math.max(1, Math.round(seconds / 60)) });
  if (seconds < 172_800) return t('durationHours', { count: Math.round(seconds / 3600) });
  return t('durationDays', { count: Math.round(seconds / 86_400) });
}
