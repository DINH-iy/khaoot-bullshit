import { useEffect, useState } from 'react';
import { NUMBER_LIMIT } from '@party/contracts';
import { useTexts } from '../../../i18n/texts.js';
import type { Stage } from '../../model.js';

// Guess the number (redesign step 4.1). English only for now (OPEN_POINTS.md, language pass).

interface NumberRound { kind: 'number'; min: number; max: number; step?: number | undefined; unit?: string | undefined }
type Edit = (change: (current: Stage) => Stage, field: string) => void;

/** A number field that keeps what is being typed ("-", "1.") and only passes on whole numbers it can read. */
function NumberField({ label, value, onChange, step, disabled, calm }: { calm?: boolean | undefined; label: string; value: number | undefined; onChange: (value: number | undefined) => void; step?: number | undefined; disabled?: boolean }) {
  const [text, setText] = useState(value === undefined ? '' : String(value));
  useEffect(() => { if (Number(text) !== value) setText(value === undefined ? '' : String(value)); }, [value]);
  return <label className={calm ? 'calm-field' : undefined}>{calm ? <span className="calm-label">{label}</span> : label}<input className={calm ? 'calm-input' : undefined} type="number" inputMode="decimal" step={step ?? 'any'} min={-NUMBER_LIMIT} max={NUMBER_LIMIT} value={text} disabled={disabled} onChange={event => {
    const raw = event.currentTarget.value; setText(raw);
    const number = Number(raw); if (raw.trim() === '') onChange(undefined); else if (Number.isFinite(number) && Math.abs(number) <= NUMBER_LIMIT) onChange(number);
  }} /></label>;
}

/**
 * The right number and the slider's range of a Guess the number round. Used by the scene panel and the Simple editor;
 * `className` is the surrounding editor's own field style.
 */
export function GuessNumberFields({ stage, edit, readOnly = false, className = 'field-pair', calm }: { /** One part of it, as on the calm scene screen (page 73): the number and the ends of the slider, or its steps and unit. */ calm?: 'number' | 'slider'; stage: Stage; edit: Edit; readOnly?: boolean; className?: string }) {
  const t = useTexts('editor-guess-number');
  const input = stage['input'] as NumberRound; const scoring = stage['scoring'] as { kind?: string; answer?: number } | undefined;
  const setInput = (change: Partial<NumberRound>, field: string) => edit(current => {
    const next = { ...(current['input'] as NumberRound), ...change }; if (next.step === undefined) delete next.step; if (!next.unit) delete next.unit;
    return { ...current, input: next };
  }, field);
  const answer = scoring?.kind === 'closest-number' ? scoring.answer : undefined;
  const problem = input.min >= input.max ? t('order') : answer !== undefined && (answer < input.min || answer > input.max) ? t('outside') : null;
  const step = <NumberField calm={Boolean(calm)} label={t('step')} value={input.step ?? 1} disabled={readOnly} onChange={value => { if (value !== undefined && value > 0) setInput({ step: value === 1 ? undefined : value }, 'step'); }} />;
  const unit = <label className={calm ? 'calm-field' : undefined}>{calm ? <span className="calm-label">{t('unit')}</span> : t('unit')}<input className={calm ? 'calm-input' : undefined} value={input.unit ?? ''} maxLength={20} placeholder={t('unitHint')} disabled={readOnly} onChange={event => setInput({ unit: event.currentTarget.value }, 'unit')} /></label>;
  const ends = <><NumberField calm={Boolean(calm)} label={calm ? t('from') : t('lowest')} value={input.min} disabled={readOnly} onChange={value => { if (value !== undefined) setInput({ min: value }, 'min'); }} />
    <NumberField calm={Boolean(calm)} label={calm ? t('to') : t('highest')} value={input.max} disabled={readOnly} onChange={value => { if (value !== undefined) setInput({ max: value }, 'max'); }} /></>;
  if (calm === 'slider') return <div className="calm-pair">{step}{unit}</div>;
  return <>
    {scoring?.kind === 'closest-number' && <NumberField calm={Boolean(calm)} label={t('answer')} value={answer} disabled={readOnly} step={input.step}
      onChange={value => { if (value !== undefined) edit(current => ({ ...current, scoring: { ...(current['scoring'] as object), answer: value } }), 'answer'); }} />}
    {calm ? <><div className="calm-pair">{ends}</div>{problem && <p className="calm-problem" role="alert"><span>{problem}</span></p>}</> : <fieldset className="guess-number-range"><legend>{t('range')}</legend>
      <div className={className}>{ends}</div>
      <div className={className}>{step}{unit}</div>
      {problem ? <p className="hint field-problem" role="alert">{problem}</p> : <p className="hint">{t('rangeHint')}</p>}
    </fieldset>}
  </>;
}
