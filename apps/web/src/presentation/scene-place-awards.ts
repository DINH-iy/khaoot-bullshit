import type { ScenePlaceAwards } from '@party/contracts';
import { useLanguage } from '../i18n/language.js';
import { useTexts } from '../i18n/texts.js';

export function useScenePlaceAwards(awards: ScenePlaceAwards | undefined, editing = false): string {
  const language = useLanguage();
  const t = useTexts('scene-place-awards');
  if (!awards) return editing ? t('unconfigured') : '';
  const number = new Intl.NumberFormat(language, { maximumFractionDigits: 3 });
  const ordinal = new Intl.PluralRules('en', { type: 'ordinal' });
  return awards.amounts.map((amount, index) => {
    const position = index + 1;
    const suffix = ordinal.select(position);
    const bonus = awards.bonus ? '+' : '';
    const place = t('place', { position, ordinal: suffix === 'one' ? 'st' : suffix === 'two' ? 'nd' : suffix === 'few' ? 'rd' : 'th' });
    return t(amount === '1000' ? 'point' : 'points', { place, bonus, amount: number.format(Number(amount) / 1000) });
  }).join(' · ');
}
