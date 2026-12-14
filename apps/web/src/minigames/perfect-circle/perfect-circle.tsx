import { useRef, useState } from 'react';
import { circleScore, emptyDrawing, type MinigameSettings } from '@party/contracts';
import { DrawingPad } from '../../drawing/drawing-pad.js';
import { Countdown, type ControllerProps } from '../shared/countdown.js';
import { useText } from '../../presentation/look.js';
import { useTexts } from '../../i18n/texts.js';
import { useServerNow } from '../shared/clock.js';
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
  // Board Mg_circle: the task as a heading, the pad in the middle, the roundness so far under it (the frame's head shows the time).
  return <Countdown startsAt={startsAt} offset={offset}>
    <div className="mg-field circle-field">
      <p className="mg-field-title circle-title">{t('minigame.drawCircle')}</p>
      <div className="mg-field-area">
        <DrawingPad value={drawing} onChange={setDrawing} tools={false} oneStroke disabled={disabled || over} label={c('circle')} bringIntoView
          onStrokeProgress={stroke => setRound(circleScore(stroke.p))}
          onStrokeEnd={stroke => { setRound(circleScore(stroke.p)); if (sent.current) return; sent.current = true; onResult({ value: 0, stroke: thin(stroke.p, 400) }); }} />
      </div>
      <p className="circle-round" aria-live="off">{k('roundness')} <strong>{round === null ? '–' : `${Math.round(round / 10)}%`}</strong></p>
    </div>
  </Countdown>;
}
