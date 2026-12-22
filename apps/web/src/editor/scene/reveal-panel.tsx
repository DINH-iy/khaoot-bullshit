import { Dropdown } from '../../ui/dropdown.js';
import { Icon } from '../../presentation/icons.js';
import { useTexts } from '../../i18n/texts.js';
import type { Stage } from '../model.js';
import { SceneScreenFields } from './fields/screen-fields.js';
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
 * The panel while the canvas shows a round's reveal (Reveal in the scene bar), edited like a scene of its own (owner,
 * 16 Dec 2026): how its results show, the author's own text and pictures over it, and its look (shared with the steps after).
 */
export function RevealPanel({ stage, sceneName, edit, readOnly, phone = false, addText, addPicture }: {
  stage: Stage; sceneName: string; edit: Edit; readOnly: boolean; phone?: boolean;
  /** Undefined: the screen is full (or a phone, which does not edit the canvas). */ addText?: (() => void) | undefined; addPicture?: (() => void) | undefined;
}) {
  const t = useTexts('scene-steps');
  return <div className="step-panel reveal-panel">
    <div className="inspector-head props-head"><h2 id="scene-props-heading" className="panel-chip"><Icon name="eye" size={13} />{t('revealChip')}</h2></div>
    <div className="props-names"><p className="props-name">{t('reveal')} · {sceneName}</p><p className="props-where">{stage['game'] === 'where-in-the-world' ? t('revealAboutMap') : t('revealAbout')}</p></div>
    <div className="step-panel-fields">
      {stage['game'] === 'where-in-the-world' && <GeoRevealFields stage={stage} edit={edit} readOnly={readOnly} />}
      {hasResultCards(stage) && <><ResultCardsField stage={stage} edit={edit} label={t('resultsShow')} readOnly={readOnly} />
        <p className="hint">{t('resultsShowHint')}</p></>}
      {!readOnly && !phone && <div className="step-custom-add"><p className="field-title">{t('ownBoxes')}</p>
        <button type="button" className="small-button with-icon" disabled={!addText} onClick={addText}><Icon name="type" size={14} />{t('addText')}</button>
        <button type="button" className="small-button with-icon" disabled={!addPicture} onClick={addPicture}><Icon name="image" size={14} />{t('addPicture')}</button></div>}
      <details className="step-look-fields"><summary><span className="step-look-swatch" aria-hidden="true" />
        <span className="step-look-words"><span>{t('resultsLookRow')}</span>{!phone && <small>{t('revealLookHint')}</small>}</span>
        <Icon name="chevron-down" size={14} /></summary>
        <SceneScreenFields stage={stage} screen="results" fixed readOnly={readOnly} edit={(update, field) => edit(update, field)} />
      </details>
    </div>
  </div>;
}
