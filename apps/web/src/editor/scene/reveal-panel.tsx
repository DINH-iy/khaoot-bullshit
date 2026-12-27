import { Dropdown } from '../../ui/dropdown.js';
import { useTexts } from '../../i18n/texts.js';
import type { Stage } from '../model.js';
import type { StopLook } from './steps/scene-stops.js';
import { OwnBoxes, StepFrame } from './steps/step-frame.js';
import { hasResultCards } from './moment-preview.js';
import { GeoRevealFields } from '../../minigames/where-in-the-world/editor-reveal.js';

type Edit = (change: (current: Stage) => Stage, field?: string) => void;

/**
 * How a round of drawings, uploads or votes shows its results (`resultCards`): all together, one card at a time while the
 * host clicks on, or one card at a time every few seconds.
 */
export function ResultCardsField({ stage, edit, label, readOnly = false }: { stage: Stage; edit: Edit; label?: string; readOnly?: boolean }) {
  const rounds = useTexts('roundControls');
  const cards = stage['resultCards'];
  const mode = typeof cards === 'number' ? 'timed' : cards === 'manual' ? 'manual' : 'together';
  return <>
    <label>{label ?? rounds('cards')}<Dropdown value={mode} disabled={readOnly} onChange={next => {
      edit(current => { const { resultCards: _old, ...rest } = current; return next === 'together' ? rest : { ...rest, resultCards: next === 'manual' ? 'manual' : 5 }; }, 'result-cards');
    }} options={(['together', 'manual', 'timed'] as const).map(value => ({ value, label: rounds(value) }))} /></label>
    {typeof cards === 'number' && <label>{rounds('interval')}<input type="number" min={1} max={60} value={cards} disabled={readOnly}
      onChange={event => { const value = Number(event.target.value); if (Number.isInteger(value) && value >= 1 && value <= 60) edit(current => ({ ...current, resultCards: value }), 'result-cards'); }} /></label>}
  </>;
}

/**
 * The panel while the canvas shows a round's result (the scene's second stop on the line under it), edited like a scene of
 * its own (owner, 16 Dec 2026): how it shows, the author's own text and pictures over it, and its look (shared with the
 * steps after).
 */
export function RevealPanel({ stage, look, edit, readOnly, addText, addPicture }: {
  stage: Stage; /** Its icon and name on the line. */ look: StopLook; edit: Edit; readOnly: boolean;
  /** Undefined: the screen is full (or a phone, which does not edit the canvas). */ addText?: (() => void) | undefined; addPicture?: (() => void) | undefined;
}) {
  const t = useTexts('scene-steps'); const map = stage['game'] === 'where-in-the-world';
  return <StepFrame icon={look.icon} name={t(look.name)} stage={stage} screen="results" readOnly={readOnly} edit={(update, field) => edit(update, field)}>
    {map && <div className="calm-game"><GeoRevealFields stage={stage} edit={edit} readOnly={readOnly} /></div>}
    {hasResultCards(stage) && <ResultCardsField stage={stage} edit={edit} label={t('resultsShow')} readOnly={readOnly} />}
    {!readOnly && (addText || addPicture) && <OwnBoxes addText={addText} addPicture={addPicture} />}
  </StepFrame>;
}
