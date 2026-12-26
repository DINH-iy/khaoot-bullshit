import { useRef } from 'react';
import type { MinigameSettings } from '@party/contracts';
import { Countdown, type ControllerProps } from '../shared/countdown.js';
import { useText } from '../../presentation/look.js';
import { useTexts } from '../../i18n/texts.js';
import { useServerNow } from '../shared/clock.js';
import { useLanguage } from '../../i18n/language.js';
import { PhoneTitle } from '../shared/frame/phone-title.js';
import './stop-clock.css';

/** The clock's sixty marks, every fifth one longer. */
const TICKS = Array.from({ length: 60 }, (_, index) => { const angle = index * Math.PI / 30; const from = index % 5 ? 128 : 118; const point = (at: number) => `${(150 + at * Math.sin(angle)).toFixed(1)} ${(150 - at * Math.cos(angle)).toFixed(1)}`; return `M${point(from)}L${point(143)}`; });
const marks = (long: boolean) => TICKS.filter((_, index) => (index % 5 === 0) === long).join('');

/** A clock counts up from the start and vanishes; stop it at the target (page 68). */
export function StopClock({ settings, startsAt, offset, disabled, onResult }: ControllerProps<MinigameSettings<'stop-clock'>>) {
  const t = useText(); const k = useTexts('minigame-kit'); const language = useLanguage(); const now = useServerNow(offset, true); const sent = useRef(false);
  const elapsed = Math.max(0, now - Date.parse(startsAt)); const visible = elapsed < settings.visibleMs;
  const stop = () => { if (sent.current || disabled) return; sent.current = true; onResult({ value: Math.round(Date.now() + offset - Date.parse(startsAt)) }); };
  return <Countdown startsAt={startsAt} offset={offset}>
    <div className="mg-field mg-stop-clock">
      <PhoneTitle size={42} text={k('stopAtTime', { time: (settings.targetMs / 1000).toLocaleString(language, { maximumFractionDigits: 2 }) })} />
      <div className="mg-field-area">
        <div className={`clock-face${visible ? '' : ' is-gone'}`}><svg viewBox="0 0 300 300" aria-hidden="true"><path d={marks(false)} strokeWidth="3.5" opacity=".45" /><path d={marks(true)} strokeWidth="7" /></svg><p className="clock-time play-word" aria-live="off">{visible ? (elapsed / 1000).toFixed(2) : '??.??'}</p>{!visible && <span className="visually-hidden" role="status">{k('clockGone')}</span>}</div>
      </div>
      <button type="button" className="mg-field-action stop play-word" disabled={disabled} onClick={stop}>{t('minigame.stop')}</button>
    </div>
  </Countdown>;
}
