import { useState, type CSSProperties } from 'react';
import { Icon } from '../../presentation/icons.js';
import { useTexts } from '../../i18n/texts.js';
import type { Result } from '../shared/countdown.js';
import { tenths } from '../shared/result-label.js';
import './cut-the-line.css';

export function CutTarget({ target }: { target: number }) {
  const t = useTexts('controls');
  return <p className="mg-cut-target">{t('cutTarget', { target })}</p>;
}

/**
 * Cut the bar at the target (board Mg_cut): a plain bar without marks, the scissors on the cut, and *Lock in my cut*.
 * A range input lies over the bar, so dragging, tapping and the keyboard all move the cut.
 */
export function CutLine({ target, disabled, onResult }: { target: number; disabled: boolean; onResult: (result: Result) => void }) {
  const t = useTexts('controls'); const k = useTexts('minigame-kit');
  // Tenths of a percent: fine enough that the marker glides instead of stepping in countable whole percents.
  const [cut, setCut] = useState(500);
  return <div className="mg-field mg-cut-line">
    <div className="mg-field-area">
      <div className="mg-field-target"><p className="mg-field-label">{k('cutAt')}</p><p className="mg-field-value">{target}%</p></div>
      <div className="cut-bar" dir="ltr" style={{ '--cut': `${cut / 10}%` } as CSSProperties}>
        <span className="cut-fill" aria-hidden="true" />
        <span className="cut-scissors" aria-hidden="true"><span className="cut-chip"><Icon name="scissors" size={16} /></span></span>
        <input type="range" min={0} max={1000} step={1} value={cut} disabled={disabled} aria-label={t('cutPosition')} aria-valuetext={`${tenths(cut)}%`}
          onChange={event => setCut(event.currentTarget.valueAsNumber)} />
      </div>
      <p className="mg-field-note">{k('cutNote')}</p>
    </div>
    <button type="button" className="mg-field-action" disabled={disabled} onClick={() => onResult({ value: cut })}>{k('lockMyCut')}</button>
  </div>;
}
