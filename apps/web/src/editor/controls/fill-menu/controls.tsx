import { useEffect, useRef, useState } from 'react';
import { translate, type TextKeyOf } from '../../../i18n/texts.js';
import { Icon } from '../../../presentation/icons.js';
import { MAX_WORDS, cleanWord, type FillValues } from './rows.js';

const t = (key: TextKeyOf<'placeholders'>, values?: Record<string, string | number>) => translate('placeholders', key, values);

/** A button in a row that changes the row; the focus stays in the text. */
function Press({ icon, size, label, disabled, className, onPress }: { icon: 'plus' | 'minus' | 'x'; size: number; label: string; disabled?: boolean; className?: string; onPress: () => void }) {
  return <button type="button" tabIndex={-1} className={className} aria-label={label} title={label} disabled={disabled} onClick={onPress}><Icon name={icon} size={size} /></button>;
}

/** A field as wide as what is in it (`className` sets the smallest width). */
export function Fitted({ value, label, className, numeric, start, onChange, onBlur }: { value: string; label: string; className: string; numeric?: boolean; start?: boolean; onChange: (value: string) => void; onBlur?: () => void }) {
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => { if (start) field.current?.focus(); }, [start]);
  return <span className={`fill-fitted ${className}`}><span aria-hidden="true">{value || ' '}</span>
    <input ref={field} value={value} size={1} aria-label={label} inputMode={numeric ? 'numeric' : undefined} autoComplete="off" spellCheck={false}
      onFocus={event => { if (numeric) event.currentTarget.select(); }} onChange={event => onChange(event.target.value)} onBlur={onBlur} /></span>;
}

/** − 2 +: which place, or how many of a list. The number can be typed too. */
export function Stepper({ value, max, name, label, onChange }: { value: number; max: number; name: string; label: string; onChange: (value: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  return <span className="fill-stepper" role="group" aria-label={label}>
    <Press icon="minus" size={16} label={t('less', { name })} disabled={value <= 1} onPress={() => onChange(value - 1)} />
    <Fitted className="fill-stepper-value" numeric label={label} value={draft ?? String(value)} onBlur={() => setDraft(null)}
      onChange={text => { const digits = text.replace(/\D/g, '').slice(0, 2); setDraft(digits); if (Number(digits) >= 1) onChange(Math.min(max, Number(digits))); }} />
    <Press icon="plus" size={16} label={t('more', { name })} disabled={value >= max} onPress={() => onChange(value + 1)} />
  </span>;
}

/** The two ends of *A number*. */
export function NumberRange({ values, onChange }: { values: FillValues; onChange: (patch: Partial<FillValues>) => void }) {
  const clean = (text: string) => (text.trim().startsWith('-') ? '-' : '') + text.replace(/\D/g, '').slice(0, 6);
  return <span className="fill-range">
    <Fitted className="fill-number" numeric label={t('from')} value={values.from} onChange={text => onChange({ from: clean(text) })} />{t('numberTo')}
    <Fitted className="fill-number" numeric label={t('until')} value={values.to} onChange={text => onChange({ to: clean(text) })} /></span>;
}

/** The words of *One of these*, each a small tile to write in; two at least. */
export function WordTiles({ words, onChange }: { words: string[]; onChange: (words: string[]) => void }) {
  const [fresh, setFresh] = useState(-1);
  return <div className="fill-words">
    {words.map((word, index) => <span key={index} className="fill-word">
      <Fitted className="fill-word-text" label={t('wordNumber', { number: index + 1 })} value={word} start={index === fresh} onChange={text => onChange(words.map((entry, at) => at === index ? cleanWord(text) : entry))} />
      <Press icon="x" size={15} label={t('removeWord', { word: word || t('wordNumber', { number: index + 1 }) })} disabled={words.length <= 2} onPress={() => { setFresh(-1); onChange(words.filter((_, at) => at !== index)); }} />
    </span>)}
    {words.length < MAX_WORDS && <Press icon="plus" size={18} className="fill-add-word" label={t('addWord')} onPress={() => { setFresh(words.length); onChange([...words, '']); }} />}
  </div>;
}
