import { useState } from 'react';
import { emptyDrawing, type Drawing } from '@party/contracts';
import { DrawingPad } from '../../../drawing/drawing-pad.js';
import { DrawingView } from '../../../drawing/drawing-view.js';
import { translate, type TextKeyOf } from '../../../i18n/texts.js';
const t = (key: TextKeyOf<'editor-fields'>, values?: Record<string, string | number>) => translate('editor-fields', key, values);
import type { Stage } from '../../model.js';
import { Icon } from '../../../presentation/icons.js';
import { useTexts } from '../../../i18n/texts.js';

/**
 * A drawing round's options: drawing blind, how much may be drawn, and an
 * optional doodle every player gets to finish (drawn here, in the editor).
 */
export function DrawingFields({ stage, onChange, only }: { /** Without the number of strokes, which has a line of its own. */ only?: 'how'; stage: Stage; onChange: (next: Stage, field: string) => void }) {
  const p = useTexts('scene-panel');
  const input = stage['input'] as { kind: 'drawing'; maxStrokes: number; blind?: boolean; start?: Drawing };
  const [editing, setEditing] = useState(false); const [doodle, setDoodle] = useState<Drawing>(input.start ?? emptyDrawing());
  const setInput = (next: typeof input, field: string) => onChange({ ...stage, input: next }, field);
  // Board SceneTypeDrawing: the strokes, Draw blind as a switch with its hint, and the doodle as a card.
  return <div className="drawing-fields">
    {!only && <label className="ed-inline">{t('mostStrokes')}<input type="number" min={1} max={600} value={input.maxStrokes} onChange={event => setInput({ ...input, maxStrokes: Math.max(1, Math.min(600, Math.round(Number(event.target.value) || 1))) }, 'strokes')} /></label>}
    <label className="choice"><input type="checkbox" checked={Boolean(input.blind)} onChange={event => { const { blind: _blind, ...rest } = input; setInput(event.target.checked ? { ...rest, blind: true } : rest, 'blind'); }} />
      <span className="choice-words">{p('drawBlind')}<small>{p('drawBlindHint')}</small></span></label>
    <section className="doodle-card" aria-label={p('doodleTitle')}>
      <p className="doodle-card-head"><span className="doodle-card-icon" aria-hidden="true"><Icon name="brush" size={16} /></span><strong>{p('doodleTitle')}</strong></p>
      <p className="doodle-card-text">{p('doodleText')}</p>
      {editing ? <div className="doodle-editor"><DrawingPad value={doodle} onChange={setDoodle} maxStrokes={60} label={t('doodleLabel')} />
        <div className="actions"><button type="button" className="small-button primary" onClick={() => { const { start: _start, ...rest } = input; setInput(doodle.strokes.length ? { ...rest, start: doodle } : rest, 'start'); setEditing(false); }}>{t('useDoodle')}</button>
          <button type="button" className="small-button" onClick={() => { setDoodle(input.start ?? emptyDrawing()); setEditing(false); }}>{t('cancel')}</button></div></div>
        : <>{input.start && <div className="doodle-preview"><DrawingView drawings={[input.start]} label={t('doodleLabel')} /></div>}
          <div className="actions"><button type="button" className="small-button doodle-card-action" onClick={() => setEditing(true)}>{t(input.start ? 'changeDoodle' : 'drawDoodle')}</button>
            {input.start && <button type="button" className="small-button danger-outline" onClick={() => { const { start: _start, ...rest } = input; setInput(rest, 'start'); setDoodle(emptyDrawing()); }}>{t('removeDoodle')}</button>}</div></>}
    </section>
  </div>;
}
