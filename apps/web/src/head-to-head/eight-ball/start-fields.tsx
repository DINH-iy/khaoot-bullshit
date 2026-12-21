import { POOL_START_MAX_PERCENT, POOL_START_MIN_PERCENT, PoolStartSchema, type PoolStart } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';

/** `lineOnly`: only the starting line (the minigame tryout has the side in its strip). */
export function PoolStartFields({ value, onChange, lineLabel, lineOnly = false }: { value: PoolStart; lineLabel?: string; onChange: (start: PoolStart) => void; lineOnly?: boolean }) {
  const t = useTexts('pool-start');
  return <>
    {!lineOnly && <label>{t('side')}<select value={value.side} onChange={event => {
      const parsed = PoolStartSchema.safeParse({ ...value, side: event.currentTarget.value });
      if (parsed.success) onChange(parsed.data);
    }}>
      {(['left', 'right', 'random'] as const).map(side => <option key={side} value={side}>{t(side)}</option>)}
    </select></label>}
    <label>{lineLabel ?? t('line')}<input aria-label={lineLabel ? t('line') : undefined} key={value.percent} type="number" inputMode="numeric" min={POOL_START_MIN_PERCENT} max={POOL_START_MAX_PERCENT}
      defaultValue={value.percent} onBlur={event => {
        const entry = event.currentTarget;
        const parsed = PoolStartSchema.safeParse({ ...value, percent: entry.valueAsNumber });
        if (parsed.success && parsed.data.percent !== value.percent) onChange(parsed.data);
        else entry.value = String(value.percent);
      }} onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }} /></label>
  </>;
}
