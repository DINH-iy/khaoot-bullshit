import { useTexts } from '../../i18n/texts.js';

/**
 * How long a text is against the length that still reads well on the shared screen (owner, 11 Dec 2026: 120 for a
 * question, 75 for an answer). Past it the count turns amber with a short warning; the text is still accepted.
 * `from`: shown only from this length on (an answer row stays quiet until it gets close).
 */
export function LengthCounter({ value, soft, from = 0, id }: { value: string; soft: number; from?: number; id?: string }) {
  const t = useTexts('editor-length');
  const length = value.trim().length;
  if (length < from) return null;
  const over = length > soft;
  return <p className="length-counter" id={id} data-over={over || undefined} aria-live={over ? 'polite' : undefined}>
    {over && <span>{t('getsSmall')}</span>}<span>{t('count', { length, soft })}</span>
  </p>;
}
