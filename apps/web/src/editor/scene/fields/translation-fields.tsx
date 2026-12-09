import { Dropdown } from '../../../ui/dropdown.js';
import { LANGUAGES, isLanguage, type Language } from '../../../i18n/language.js';
import { useTexts } from '../../../i18n/texts.js';
import { TRANSLATION_TEXTS } from './translation.text.js';

export function TranslationLanguage({ value, onChange }: { value: Language | ''; onChange: (value: Language | '') => void }) {
  const t = useTexts(TRANSLATION_TEXTS);
  return <label>{t('language')}<Dropdown value={value} onChange={next => { if (next === '' || isLanguage(next)) onChange(next); }}
    options={[{ value: '', label: t('original') }, ...Object.entries(LANGUAGES).map(([code, name]) => ({ value: code, label: name, lang: code }))]} /></label>;
}
