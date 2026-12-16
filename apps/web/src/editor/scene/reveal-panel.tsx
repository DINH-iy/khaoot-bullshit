import { Dropdown } from '../../ui/dropdown.js';
import { Icon } from '../../presentation/icons.js';
import { useTexts } from '../../i18n/texts.js';
import type { Stage } from '../model.js';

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

/** The panel while the canvas shows a round's reveal (Reveal in the scene bar): how its results show. */
export function RevealPanel({ stage, sceneName, edit, readOnly }: { stage: Stage; sceneName: string; edit: Edit; readOnly: boolean }) {
  const t = useTexts('scene-steps');
  return <div className="step-panel reveal-panel">
    <div className="inspector-head props-head"><h2 id="scene-props-heading" className="panel-chip"><Icon name="eye" size={13} />{t('revealChip')}</h2></div>
    <div className="props-names"><p className="props-name">{t('reveal')} · {sceneName}</p><p className="props-where">{t('revealAbout')}</p></div>
    <div className="step-panel-fields">
      <ResultCardsField stage={stage} edit={edit} label={t('resultsShow')} readOnly={readOnly} />
      <p className="hint">{t('resultsShowHint')}</p>
    </div>
  </div>;
}
