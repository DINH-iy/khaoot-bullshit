import { Dropdown } from '../ui/dropdown.js';
import { Icon } from '../presentation/icons.js';
import { chooseLanguage, isLanguage, LANGUAGES, useLanguage } from './language.js';

/** Names stay in their own language so visitors can recognize them. `compact`: a globe and the code (EN) on the button; the list keeps the names. */
export function LanguagePicker({ label, className = '', compact = false }: { label: string; className?: string; compact?: boolean }) {
  const language = useLanguage();
  return <span className={`language-picker${compact ? ' compact' : ''} ${className}`}>
    {compact && <Icon name="globe" className="language-picker-globe" />}
    <Dropdown label={label} title={label} value={language}
      options={Object.entries(LANGUAGES).map(([code, name]) => ({ value: code, label: name, lang: code, ...(compact ? { short: code.toUpperCase() } : {}) }))}
      onChange={value => { if (isLanguage(value)) chooseLanguage(value); }} />
  </span>;
}
