import { POOL_BALL_PRESETS, POOL_CUSTOM_RANGES, PoolBallBehaviorSchema, type PoolBallBehavior } from '@party/contracts';
import { useId } from 'react';
import { useTexts } from '../../i18n/texts.js';

/** `customOnly`: only the custom values (the minigame tryout picks the preset itself). */
export function PoolBehaviorFields({ value, onChange, customOnly = false }: { value: PoolBallBehavior; onChange: (next: PoolBallBehavior) => void; customOnly?: boolean }) {
  const t = useTexts('pool-ball-behavior');
  const id = useId();
  return <>
    {!customOnly && <label htmlFor={id}>{t('behavior')}<select id={id} value={value.preset} onChange={event => {
      const preset = event.currentTarget.value;
      if (preset === 'custom' && value.preset !== 'custom') onChange({ preset, ...POOL_BALL_PRESETS[value.preset] });
      if (preset === 'realistic' || preset === 'arcade' || preset === 'heavy') onChange({ preset });
    }}>
      {(['realistic', 'arcade', 'heavy', 'custom'] as const).map(preset => <option key={preset} value={preset}>{t(preset)}</option>)}
    </select></label>}
    {value.preset === 'custom' && (Object.keys(POOL_CUSTOM_RANGES) as (keyof typeof POOL_CUSTOM_RANGES)[]).map(field =>
      <label key={field}>{t(field)}<input type="number" {...POOL_CUSTOM_RANGES[field]} key={value[field]} defaultValue={value[field]}
        onBlur={event => {
          const input = event.currentTarget;
          const parsed = PoolBallBehaviorSchema.safeParse({ ...value, [field]: input.valueAsNumber });
          if (parsed.success && parsed.data.preset === 'custom' && parsed.data[field] !== value[field]) onChange(parsed.data);
          else input.value = String(value[field]);
        }} onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }} /></label>)}
  </>;
}
