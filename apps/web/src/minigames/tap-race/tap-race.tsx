import { useEffect, useRef, useState } from 'react';
import type { MinigameSettings } from '@party/contracts';
import { Countdown, type ControllerProps } from '../shared/countdown.js';
import { useServerNow } from '../shared/clock.js';
import { useTexts } from '../../i18n/texts.js';
import { ordinal } from '../../i18n/ordinal.js';
import './tap-race.css';

/**
 * Tap as often as you can until the time is up. The running count goes to the
 * server a few times a second (it draws the race bars and is what the final
 * count is checked against); the final count is saved once, at the end.
 */
export interface TapRival { name: string; count: number; me: boolean }

/** Your place and the gap to the player just ahead (or, leading, to the one behind). */
function gapLine(rivals: readonly TapRival[], k: ReturnType<typeof useTexts<'minigame-kit'>>) {
  const at = rivals.findIndex(row => row.me); const mine = rivals[at]!;
  const ahead = rivals.slice(0, at).at(-1); const behind = rivals[at + 1];
  if (ahead) return k('tapBehind', { gap: ahead.count - mine.count, name: ahead.name });
  return behind ? k('tapAhead', { gap: mine.count - behind.count, name: behind.name }) : k('tapLead');
}

export function TapRace({ settings, startsAt, offset, disabled, onResult, onTaps, place, rivals }: ControllerProps<MinigameSettings<'tap-race'>> & { onTaps: (count: number) => void; place?: number | undefined; rivals?: readonly TapRival[] | undefined }) {
  const k = useTexts('minigame-kit');
  const [taps, setTaps] = useState(0); const count = useRef(0); const sent = useRef(false); const reported = useRef(0);
  const end = Date.parse(startsAt) + settings.seconds * 1000; const now = useServerNow(offset, true);
  const over = now >= end; const started = now >= Date.parse(startsAt);
  useEffect(() => {
    if (!started || over) return;
    const timer = setInterval(() => { if (count.current !== reported.current) { reported.current = count.current; onTaps(count.current); } }, 250);
    return () => clearInterval(timer);
  }, [started, over, onTaps]);
  useEffect(() => { if (over && !sent.current) { sent.current = true; onTaps(count.current); onResult({ value: count.current }); } }, [over, onResult, onTaps]);
  const tap = () => { if (over || disabled) return; count.current += 1; setTaps(count.current); };
  return <Countdown startsAt={startsAt} offset={offset}>
    {/* Page 68: the count as big as it goes, your place and the gap in one line, and the pad fills the rest. */}
    <div className="mg-field tap-board">
      <div className="tap-head">
        <p className="tap-total"><span className="tap-count play-word" aria-live="off">{taps}</span><span className="visually-hidden">{k('tapsOnly')}</span></p>
        <p className="mg-field-note tap-place">{place && rivals ? <><strong>{ordinal(place)}</strong> · {gapLine(rivals, k)}</> : null}</p>
      </div>
      {rivals && rivals.length > 1 && <ol className="visually-hidden" aria-label={k('tapRivals')}>{rivals.map((row, index) => <li key={index}>{row.me ? k('you') : row.name}: {k('tapsN', { count: row.count })}</li>)}</ol>}
      <button type="button" className="mg-pad play-pad tap-pad" disabled={over} onPointerDown={tap} onKeyDown={event => { if (!event.repeat && (event.key === ' ' || event.key === 'Enter')) { event.preventDefault(); tap(); } }}><span className="tap-word play-word">{k('tapWord')}</span></button>
    </div>
  </Countdown>;
}

