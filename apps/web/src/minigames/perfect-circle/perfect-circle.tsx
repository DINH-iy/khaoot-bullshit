import { useRef, useState } from 'react';
import { circleScore, emptyDrawing, type MinigameSettings } from '@party/contracts';
import { DrawingPad } from '../../drawing/drawing-pad.js';
import { Countdown, type ControllerProps } from '../shared/countdown.js';
import { useText } from '../../presentation/look.js';
import { useTexts } from '../../i18n/texts.js';
import { useServerNow } from '../shared/clock.js';
import { PhoneTitle } from '../shared/frame/phone-title.js';
import './perfect-circle.css';

/** Keeps at most `max` points of a stroke, evenly spread (the server scores the shape, not every pixel). */
const thin = (points: readonly number[], max: number) => {
  const count = points.length / 2; if (count <= max) return [...points];
  return Array.from({ length: max }, (_, index) => { const at = Math.round(index * (count - 1) / (max - 1)); return [points[2 * at]!, points[2 * at + 1]!]; }).flat();
};
/** Draw one circle in one go; the server measures how round it is. */
export function PerfectCircle({ settings, startsAt, offset, disabled, onResult }: ControllerProps<MinigameSettings<'perfect-circle'>>) {
  const t = useText(); const c = useTexts('controls'); const k = useTexts('minigame-kit'); const [drawing, setDrawing] = useState(emptyDrawing()); const sent = useRef(false);
  // How round the stroke is so far (the same measure the server scores), shown under the pad.
  const [round, setRound] = useState<number | null>(null);
  const now = useServerNow(offset, true); const end = Date.parse(startsAt) + settings.seconds * 1000; const over = now >= end;
  // Page 68: the task as the title, the paper as large as it goes, and once there is a line how round it is so far.
  return <Countdown startsAt={startsAt} offset={offset}>
    <div className="mg-field circle-field">
      <PhoneTitle size={38} text={t('minigame.drawCircle')} />
      <div className="draw-place">
        <DrawingPad value={drawing} onChange={setDrawing} tools={false} fill oneStroke disabled={disabled || over} label={c('circle')} bringIntoView
          onStrokeProgress={stroke => setRound(circleScore(stroke.p))}
          onStrokeEnd={stroke => { setRound(circleScore(stroke.p)); if (sent.current) return; sent.current = true; onResult({ value: 0, stroke: thin(stroke.p, 400) }); }} />
      </div>
      <p className="circle-round" aria-live="off">{round !== null && <>{k('roundness')} <strong>{Math.round(round / 10)}%</strong></>}</p>
    </div>
  </Countdown>;
}
