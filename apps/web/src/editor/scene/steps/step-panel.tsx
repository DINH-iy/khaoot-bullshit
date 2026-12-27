import { ownOf, withOwn } from './custom-step.js';
import { translate } from '../../../i18n/texts.js';
import { useState } from 'react';
import { useTexts, type TextKeyOf } from '../../../i18n/texts.js';
import { Icon } from '../../controls/icons.js';
import { cardText, type Definition, type Node, type Stage } from '../../model.js';
import { ExplainFields } from '../fields/explain-fields.js';
import { screenLook, withScreen } from '../scene-screens.js';
import { PLAYED_KINDS, rightOf, stepIcon, titleOf, withSettings, type StepKey } from './step-model.js';
import { OwnBoxes, StepFrame } from './step-frame.js';
import { stepName } from './step-line.js';
import { stepSettings, TERRITORY_SECONDS, type LeaderStep, type SceneAfter, type TerritoryStep } from '@party/contracts';
import { ChoiceRows, Chips, Field, NumberBox, SwitchLine, TextBox } from '../settings/atoms.js';

type T = (key: TextKeyOf<'scene-steps'>, values?: Record<string, string | number>) => string;

/** What the title card says by default: the scene's kind (Quiz, Challenge…), as the room shows it. */
export const titleDefault = (definition: Definition, stage: Stage) => cardText(definition, { key: '\u0000step', stages: [stage] }).label;

/**
 * The panel while a step is chosen on the line under the scene: its own settings, the look it uses (the intro's before the
 * question, the Results look after), and at the end Use in other scenes and Remove.
 */
export function StepPanel({ definition, node, stage, step, edit, remove, useElsewhere, readOnly, addText, addPicture }: {
  definition: Definition; node: Node; stage: Stage; step: StepKey; edit: (next: Stage, field: string) => void; remove: () => void;
  /** The author's own text box, or a picture from the library, on this step (undefined: it is full, or cannot have any). */ addText?: (() => void) | undefined; addPicture?: (() => void) | undefined;
  useElsewhere: () => void; readOnly: boolean;
}) {
  const t = useTexts('scene-steps') as T;
  const title = titleOf(stage); const right = rightOf(stage); const own = ownOf(stage, step); const after = stage['after'] as SceneAfter | undefined;
  const others = definition.nodes.filter(other => other.key !== node.key && other.stages.some(part => PLAYED_KINDS.includes(part.kind))).length;
  const set = (change: Record<string, unknown>, field: string) => edit(withSettings(stage, step, change), `step-${step.name}-${field}`);
  const typed = (value: string) => value.trim() ? value : undefined;
  const text = (label: string, value: string | undefined, placeholder: string, max: number, change: (value: string | undefined) => void) =>
    <Field label={label}><TextBox value={value ?? ''} max={max} placeholder={placeholder} readOnly={readOnly} onChange={next => change(typed(next))} /></Field>;
  return <StepFrame icon={stepIcon(step)} name={stepName(t, step)} stage={stage} screen={step.side === 'before' ? 'intro' : 'results'} readOnly={readOnly} edit={(update, field) => edit(update(stage), field)}
    extraLook={step.side === 'after' && <ResultsTexts stage={stage} readOnly={readOnly} edit={edit} />}
    foot={!readOnly && <div className="calm-list step-foot">
      {others > 0 && <button type="button" className="calm-button ui-press" onClick={useElsewhere}><Icon name="copy" size={17} />{t('useElsewhere')}</button>}
      <button type="button" className="calm-button is-danger ui-press" onClick={remove}><Icon name="trash-2" size={17} />{t('removeStep')}</button></div>}>
    {step.name === 'title' && <>
      {text(t('bigText'), title.text, titleDefault(definition, stage), 40, value => set({ text: value }, 'text'))}
      {text(t('lineUnder'), title.line, t('lineUnderPlaceholder'), 120, value => set({ line: value }, 'line'))}</>}
    {/* Every step's own heading and small line (this scene only); the canvas types them in place too. */}
    {step.name === 'territory' && (() => { const own = stepSettings<TerritoryStep>(after?.territory);
      return <>
        {text(t('ownHeading'), own.heading, t('territoryHeading'), 60, value => set({ heading: value }, 'heading'))}
        <NumberBox label={t('territorySeconds')} value={own.seconds ?? TERRITORY_SECONDS.standard} min={TERRITORY_SECONDS.min} max={TERRITORY_SECONDS.max} unit="s" readOnly={readOnly} onChange={value => set({ seconds: value === TERRITORY_SECONDS.standard ? undefined : value }, 'seconds')} />
        <SwitchLine label={t('territoryBattles')} hint={t('territoryBattlesHint')} on={own.battles !== false} readOnly={readOnly} onChange={on => set({ battles: on ? undefined : false }, 'battles')} />
        <p className="calm-note">{definition['territory'] ? t('territoryGame') : t('territoryOff')}</p>
      </>; })()}
    {step.name !== 'title' && step.name !== 'custom' && step.name !== 'territory' && <>
      {text(t('ownHeading'), own.heading, standardHeading(step), 60, value => edit(withOwn(stage, step, { heading: value }), `step-${step.name}-heading`))}
      {step.name !== 'explain' && !(step.side === 'after' && step.name === 'scores') && text(t('ownLineOver'), own.line, t('lineUnderPlaceholder'), 120, value => edit(withOwn(stage, step, { line: value }), `step-${step.name}-line`))}</>}
    {step.name === 'right' && <>
      <Chips titled label={t('order')} value={right.order ?? 'fastest'} readOnly={readOnly} choices={[{ value: 'fastest', label: t('fastestFirst') }, { value: 'points', label: t('mostPoints') }]} onChange={order => set({ order: order === 'fastest' ? undefined : order }, 'order')} />
      <SwitchLine label={t('showAnswer')} hint={t('showAnswerHint')} on={right.answer !== false} readOnly={readOnly} onChange={on => set({ answer: on ? undefined : false }, 'answer')} />
      <SwitchLine label={t('showTimes')} hint={t('showTimesHint')} on={right.times !== false} readOnly={readOnly} onChange={on => set({ times: on ? undefined : false }, 'times')} /></>}
    {step.name === 'leader' && (() => { const always = stepSettings<LeaderStep>(after?.leader).when !== 'new';
      return <ChoiceRows titled label={t('leaderWhen')} value={always ? 'always' : 'new'} readOnly={readOnly} choices={[{ value: 'new', label: t('leaderNew'), hint: t('leaderNewHint') }, { value: 'always', label: t('leaderAlways'), hint: t('leaderAlwaysHint') }]}
        onChange={when => set({ when: when === 'always' ? undefined : 'new' }, 'when')} />; })()}
    {step.name === 'explain' && <ExplainFields definition={definition} stage={stage} readOnly={readOnly} onChange={edit} />}
    {!readOnly && (addText || addPicture) && <OwnBoxes addText={addText} addPicture={addPicture} titled={step.name !== 'custom'} />}
  </StepFrame>;
}

/** Use in other scenes…: the step, with its settings, added to the scenes chosen (the scenes people play). */
export function UseElsewhereDialog({ definition, node, step, apply, onClose }: {
  definition: Definition; node: Node; step: StepKey; apply: (keys: string[]) => void; onClose: () => void;
}) {
  const t = useTexts('scene-steps') as T;
  const scenes = definition.nodes.filter(other => other.key !== node.key && other.stages.some(part => PLAYED_KINDS.includes(part.kind)));
  const [chosen, setChosen] = useState<string[]>([]);
  return <div className="ed-dialog-backdrop" onPointerDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="ed-dialog step-elsewhere" role="dialog" aria-modal="true" aria-labelledby="step-elsewhere-title" onKeyDown={event => { if (event.key === 'Escape') onClose(); }}>
      <h2 id="step-elsewhere-title">{t('useElsewhereTitle', { step: stepName(t, step) })}</h2>
      <p className="hint">{t('useElsewhereHint')}</p>
      <div className="step-elsewhere-list">{scenes.map(other => { const text = cardText(definition, other);
        return <label key={other.key} className="choice"><input type="checkbox" checked={chosen.includes(other.key)}
          onChange={event => setChosen(event.target.checked ? [...chosen, other.key] : chosen.filter(key => key !== other.key))} />
          <span className="choice-words">{text.banner || text.title}<small>{text.label}</small></span></label>; })}</div>
      <div className="actions">
        <button type="button" className="small-button" onClick={() => setChosen(chosen.length === scenes.length ? [] : scenes.map(other => other.key))}>{t(chosen.length === scenes.length ? 'chooseNone' : 'chooseAll')}</button>
        <span className="spacer" />
        <button type="button" className="small-button" onClick={onClose}>{t('cancel')}</button>
        <button type="button" className="small-button primary" disabled={!chosen.length} onClick={() => apply(chosen)}>{t('useElsewhereApply', { count: chosen.length })}</button>
      </div>
    </div>
  </div>;
}

/**
 * Texts a scene's results screen had before the steps (14–15 Dec 2026): they still show over its results in the room, and
 * are changed or taken away here (the canvas no longer shows that screen).
 */
function ResultsTexts({ stage, readOnly, edit }: { stage: Stage; readOnly: boolean; edit: (next: Stage, field: string) => void }) {
  const t = useTexts('scene-steps') as T;
  const look = screenLook(stage, 'results'); const boxes = look?.textBoxes ?? [];
  if (!look || !boxes.length) return null;
  const set = (next: typeof boxes) => edit(withScreen(stage, 'results', { ...look, textBoxes: next.length ? next : undefined }), 'results-texts');
  return <div className="calm-field" role="group" aria-label={t('resultsTexts')}><b className="calm-label" aria-hidden="true">{t('resultsTexts')}</b>
    {boxes.map((box, index) => <div key={box.key} className="calm-line-row"><span className="calm-line-field"><TextBox label={t('resultsTextN', { number: index + 1 })} value={box.text} max={500} readOnly={readOnly}
      onChange={text => set(boxes.map((other, at) => at === index ? { ...other, text } : other))} /></span>
      {!readOnly && <button type="button" className="calm-line-remove" aria-label={t('removeResultsText', { number: index + 1 })} title={t('removeResultsText', { number: index + 1 })} onClick={() => set(boxes.filter((_, at) => at !== index))}><Icon name="x" size={16} /></button>}</div>)}</div>;
}

/** A step's standard heading, shown in its empty field (the room's own words, scene-step.tsx). */
function standardHeading(step: StepKey): string {
  if (step.name === 'explain') return translate('game-texts', 'explain.title');
  if (step.name === 'scores') return translate('scene-step', 'scoreboard');
  return step.name === 'points' ? translate('small-moments', 'points') : step.name === 'leader' ? translate('small-moments', 'leadNew', { name: '…' }) : translate('small-moments', 'knewFew');
}
