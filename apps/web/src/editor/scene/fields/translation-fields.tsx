import { Dropdown } from '../../../ui/dropdown.js';
import { GAME_LANGUAGE_NAMES, isGameLanguage, type GameLanguage } from '../../../i18n/game-language.js';
import { useTexts } from '../../../i18n/texts.js';

export function TranslationLanguage({ value, onChange }: { value: GameLanguage | ''; onChange: (value: GameLanguage | '') => void }) {
  const t = useTexts('author-translations');
  return <label>{t('language')}<Dropdown value={value} onChange={next => { if (next === '' || isGameLanguage(next)) onChange(next); }}
    options={[{ value: '', label: t('original') }, ...Object.entries(GAME_LANGUAGE_NAMES).map(([code, name]) => ({ value: code, label: name, lang: code }))]} /></label>;
}
