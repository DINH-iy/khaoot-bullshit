import type { NumberChoice } from '@party/contracts';
import { useTexts } from '../../../i18n/texts.js';
import { Segmented } from '../../controls/segmented.js';

export function NumberChoiceFields({ label, value, min, max, initial, range, onChange }: {
  label: string; value?: NumberChoice | undefined; min: number; max: number; initial: number;
  range: readonly [number, number]; onChange: (value: NumberChoice | undefined) => void;
}) {
  const t = useTexts('minigame-number-settings');
  const input = (label: string, number: number, update: (next: number) => void) =>
    <label>{label}<input type="number" min={min} max={max} step={1} value={number} onChange={event => {
      const next = event.currentTarget.valueAsNumber;
      if (Number.isInteger(next) && next >= min && next <= max) update(next);
    }} /></label>;
  return <>
    <Segmented label={label} value={value?.mode ?? 'random'}
      choices={(['random', 'exact', 'range'] as const).map(mode => ({ value: mode, label: t(mode) }))}
      onChange={mode => onChange(mode === 'random' ? undefined : mode === 'exact' ? { mode, value: initial } : { mode, min: range[0], max: range[1] })} />
    {value?.mode === 'exact' && input(label, value.value, next => onChange({ mode: 'exact', value: next }))}
    {value?.mode === 'range' && <div className="field-pair">
      {input(t('minimum'), value.min, next => onChange({ mode: 'range', min: next, max: Math.max(next, value.max) }))}
      {input(t('maximum'), value.max, next => onChange({ mode: 'range', min: Math.min(value.min, next), max: next }))}
    </div>}
  </>;
}
