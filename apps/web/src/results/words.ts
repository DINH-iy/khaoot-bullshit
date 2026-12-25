import { translate, useTexts, type TextKeyOf } from '../i18n/texts.js';
import { currentLanguage } from '../i18n/language.js';
import { formatPoints } from '../room/results.js';

export type ResultText = TextKeyOf<'result-screen'>;
export const useResultTexts = () => useTexts('result-screen');
const text = (key: ResultText, values?: Record<string, string | number>) => translate('result-screen', key, values);
/** Two to nine in words, larger numbers as digits. */
export const inWords = (count: number) => count >= 2 && count <= 9 ? text(`number${count}` as ResultText) : String(count);
/** A sentence that may open with a number in words: “Four of you never missed”. */
export function counted(key: ResultText, values: Record<string, number | string>): string {
  const sentence = text(key, Object.fromEntries(Object.entries(values).map(([name, value]) => [name, typeof value === 'number' ? inWords(value) : value])));
  return sentence.charAt(0).toLocaleUpperCase(currentLanguage()) + sentence.slice(1);
}
export const decimal = (value: number, least = 0, most = least) => value.toLocaleString(currentLanguage(), { minimumFractionDigits: least, maximumFractionDigits: most });
/** “+10” or “−3”. */
export const signed = (milli: string) => milli.startsWith('-') ? formatPoints(milli) : `+${formatPoints(milli)}`;
export { text as resultText };
