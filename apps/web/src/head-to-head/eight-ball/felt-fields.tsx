import { POOL_FELTS, type PoolFelt } from '@party/contracts';
import type { CSSProperties } from 'react';
import { useTexts } from '../../i18n/texts.js';
import { POOL_FELT_COLORS } from './table.js';

export function PoolFeltFields({ value, onChange }: { value: PoolFelt; onChange: (felt: PoolFelt) => void }) {
  const t = useTexts('pool-felt');
  return <fieldset className="pool-felt-fields">
    <legend>{t('felt')}</legend>
    <div className="pool-felt-swatches">
      {POOL_FELTS.map(felt => <button key={felt} type="button" className="pool-felt-swatch" aria-pressed={value === felt} title={t(felt)}
        aria-label={t(felt)} style={{ '--felt': POOL_FELT_COLORS[felt].base, '--felt-edge': POOL_FELT_COLORS[felt].edge } as CSSProperties}
        onClick={() => onChange(felt)} />)}
    </div>
  </fieldset>;
}
