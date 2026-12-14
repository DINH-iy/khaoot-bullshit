import { useRef } from 'react';
import type { MinigameSettings } from '@party/contracts';
import { Countdown, type ControllerProps } from '../shared/countdown.js';
import { useText } from '../../presentation/look.js';
import { useTexts } from '../../i18n/texts.js';
import { useServerNow } from '../shared/clock.js';
import './stop-clock.css';

/** A clock counts up from the start and vanishes; stop it at the target (board Mg_clock). */
export function StopClock({ settings, startsAt, offset, disabled, onResult }: ControllerProps<MinigameSettings<'stop-clock'>>) {
  const t = useText(); const k = useTexts('minigame-kit'); const now = useServerNow(offset, true); const sent = useRef(false);
  const elapsed = Math.max(0, now - Date.parse(startsAt)); const visible = elapsed < settings.visibleMs;
  const stop = () => { if (sent.current || disabled) return; sent.current = true; onResult({ value: Math.round(Date.now() + offset - Date.parse(startsAt)) }); };
  return <Countdown startsAt={startsAt} offset={offset}>
    <div className="mg-field mg-stop-clock">
      <div className="mg-field-area">
        <div className="mg-field-target"><p className="mg-field-label">{k('stopAt')}</p><p className="mg-field-value is-small">{(settings.targetMs / 1000).toFixed(2)} s</p></div>
        <div className={`clock-face${visible ? '' : ' is-gone'}`}><p className="clock-time" aria-live="off">{visible ? (elapsed / 1000).toFixed(2) : '??.??'}</p>
          <p className="clock-note">{k(visible ? 'clockFades' : 'clockGone')}</p></div>
      </div>
      <button type="button" className="mg-field-action stop" disabled={disabled} onClick={stop}>{t('minigame.stop')}</button>
    </div>
  </Countdown>;
}
