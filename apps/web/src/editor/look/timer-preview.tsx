import { useEffect, useState } from 'react';
import { contrast, type FullTheme } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { defaultTimerColors, useText, useThemeStyle } from '../../presentation/look.js';
import { TimerReadout } from '../../room/stage-timer.js';
import { LOOK_TEXTS } from './look.text.js';

const PREVIEW_DURATION_MS = 10_000;

export function TimerPreview({ theme }: { theme: FullTheme }) {
  const t = useTexts(LOOK_TEXTS);
  const text = useText();
  const style = useThemeStyle(theme);
  const foreground = defaultTimerColors(theme.colors).time;
  const background = contrast(foreground, '#292a2e') > contrast(foreground, '#ebebed') ? '#292a2e' : '#ebebed';
  const [startedAt, setStartedAt] = useState<number>();
  const [remaining, setRemaining] = useState(PREVIEW_DURATION_MS);
  useEffect(() => {
    if (startedAt === undefined) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame: number;
    const tick = (now: number) => {
      const next = Math.max(0, PREVIEW_DURATION_MS - Math.max(0, now - startedAt));
      setRemaining(reducedMotion.matches ? Math.ceil(next / 1000) * 1000 : next);
      if (next > 0) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [startedAt]);

  return <div className="timer-preview-box" role="group" aria-label={t('timerPreview')}>
    <div className="timer-preview-face room" style={{ ...style, background }}>
      <TimerReadout style={theme.timerStyle} remaining={remaining} total={PREVIEW_DURATION_MS} showNumbers={theme.timerShowNumbers}
        clockwise={theme.timerTurn !== 'counterclockwise'} text={text} rehearsal reserveLabelSpace />
    </div>
    <button type="button" className="small-button" onClick={() => {
      setRemaining(PREVIEW_DURATION_MS);
      setStartedAt(performance.now());
    }}>{t(startedAt === undefined ? 'timerPlay' : 'timerReplay')}</button>
  </div>;
}
