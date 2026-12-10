import { useEffect, useState } from 'react';
import { NUMBER_LIMIT } from '@party/contracts';
import { defineTexts, useTexts } from '../../../i18n/texts.js';
import type { Stage } from '../../model.js';

// Guess the number (redesign step 4.1). English only for now (OPEN_POINTS.md, language pass).
const EN = {
  answer: 'Right number', lowest: 'Lowest', highest: 'Highest', step: 'Steps of', unit: 'Unit', unitHint: 'm, years, km…',
  range: 'The slider', rangeHint: 'Players slide between the lowest and the highest number. The right number is never sent to the phones before the reveal.',
  outside: 'The right number must be between the lowest and the highest.', order: 'The lowest number must be below the highest.',
} as const;
export const GUESS_NUMBER_TEXTS = defineTexts('editor-guess-number', EN, { nl: EN, de: EN, ro: EN });

interface NumberRound { kind: 'number'; min: number; max: number; step?: number | undefined; unit?: string | undefined }
type Edit = (change: (current: Stage) => Stage, field: string) => void;

/** A number field that keeps what is being typed ("-", "1.") and only passes on whole numbers it can read. */
function NumberField({ label, value, onChange, step, disabled }: { label: string; value: number | undefined; onChange: (value: number | undefined) => void; step?: number | undefined; disabled?: boolean }) {
  const [text, setText] = useState(value === undefined ? '' : String(value));
  useEffect(() => { if (Number(text) !== value) setText(value === undefined ? '' : String(value)); }, [value]);
  return <label>{label}<input type="number" inputMode="decimal" step={step ?? 'any'} min={-NUMBER_LIMIT} max={NUMBER_LIMIT} value={text} disabled={disabled} onChange={event => {
    const raw = event.currentTarget.value; setText(raw);
    const number = Number(raw); if (raw.trim() === '') onChange(undefined); else if (Number.isFinite(number) && Math.abs(number) <= NUMBER_LIMIT) onChange(number);
  }} /></label>;
}

/**
 * The right number and the slider's range of a Guess the number round. Used by the scene panel and the Simple editor;
 * `className` is the surrounding editor's own field style.
 */
export function GuessNumberFields({ stage, edit, readOnly = false, className = 'field-pair' }: { stage: Stage; edit: Edit; readOnly?: boolean; className?: string }) {
  const t = useTexts(GUESS_NUMBER_TEXTS);
  const input = stage['input'] as NumberRound; const scoring = stage['scoring'] as { kind?: string; answer?: number } | undefined;
  const setInput = (change: Partial<NumberRound>, field: string) => edit(current => {
    const next = { ...(current['input'] as NumberRound), ...change }; if (next.step === undefined) delete next.step; if (!next.unit) delete next.unit;
    return { ...current, input: next };
  }, field);
  const answer = scoring?.kind === 'closest-number' ? scoring.answer : undefined;
  const problem = input.min >= input.max ? t('order') : answer !== undefined && (answer < input.min || answer > input.max) ? t('outside') : null;
  return <>
    {scoring?.kind === 'closest-number' && <NumberField label={t('answer')} value={answer} disabled={readOnly} step={input.step}
      onChange={value => { if (value !== undefined) edit(current => ({ ...current, scoring: { ...(current['scoring'] as object), answer: value } }), 'answer'); }} />}
    <fieldset className="guess-number-range"><legend>{t('range')}</legend>
      <div className={className}>
        <NumberField label={t('lowest')} value={input.min} disabled={readOnly} onChange={value => { if (value !== undefined) setInput({ min: value }, 'min'); }} />
        <NumberField label={t('highest')} value={input.max} disabled={readOnly} onChange={value => { if (value !== undefined) setInput({ max: value }, 'max'); }} />
      </div>
      <div className={className}>
        <NumberField label={t('step')} value={input.step ?? 1} disabled={readOnly} onChange={value => { if (value !== undefined && value > 0) setInput({ step: value === 1 ? undefined : value }, 'step'); }} />
        <label>{t('unit')}<input value={input.unit ?? ''} maxLength={20} placeholder={t('unitHint')} disabled={readOnly} onChange={event => setInput({ unit: event.currentTarget.value }, 'unit')} /></label>
      </div>
      {problem ? <p className="hint field-problem" role="alert">{problem}</p> : <p className="hint">{t('rangeHint')}</p>}
    </fieldset>
  </>;
}
