import { ownOf, withOwn } from './custom-step.js';
import { translate } from '../../../i18n/texts.js';
import { useState } from 'react';
import { useTexts, type TextKeyOf } from '../../../i18n/texts.js';
import { Icon } from '../../controls/icons.js';
import { cardText, type Definition, type Node, type Stage } from '../../model.js';
import { ExplainFields } from '../fields/explain-fields.js';
import { SceneScreenFields } from '../fields/screen-fields.js';
import { screenLook, withScreen } from '../scene-screens.js';
import { PLAYED_KINDS, rightOf, stepIcon, stepValue, titleOf, withSettings, withStep, type StepKey } from './step-model.js';
import { stepName } from './step-strip.js';
import { stepSettings, TERRITORY_SECONDS, type LeaderStep, type SceneAfter, type TerritoryStep } from '@party/contracts';
import { StepperRow } from '../../../ui/stepper-row.js';

type T = (key: TextKeyOf<'scene-steps'>, values?: Record<string, string | number>) => string;

/** A step's line in the panel (board ST_editor). */
const about = (t: T, step: StepKey) => t(step.name === 'title' ? 'aboutTitle' : step.name === 'explain' ? 'aboutExplain' : step.name === 'scores' ? (step.side === 'before' ? 'aboutFirst' : 'aboutScores')
  : step.name === 'right' ? 'aboutRight' : step.name === 'points' ? 'aboutPoints' : step.name === 'custom' ? 'aboutCustom' : step.name === 'territory' ? 'aboutTerritory' : 'aboutLeader');

/** What the title card says by default: the scene's kind (Quiz, Challenge…), as the room shows it. */
export const titleDefault = (definition: Definition, stage: Stage) => cardText(definition, { key: '\u0000step', stages: [stage] }).label;

/**
 * The right panel while a step is chosen in the strip (board ST_editor): what the step is, its own settings, the look it
 * uses (the intro's before the question, the Results look after the reveal) and, at the bottom, Use in other scenes… and
 * the red Remove step.
 */
export function StepPanel({ definition, node, stage, step, edit, remove, useElsewhere, readOnly, phone = false, addText, addPicture }: {
  definition: Definition; node: Node; stage: Stage; step: StepKey; edit: (next: Stage, field: string) => void; remove: () => void;
  /** The author's own step: a text box, or a picture from the library, on its slide (undefined: it is full). */ addText?: (() => void) | undefined; addPicture?: (() => void) | undefined;
  useElsewhere: () => void; readOnly: boolean;
  /** On a phone (board ST_editor, Phone · step selected): the step's name with a red trash button, then its settings only. */ phone?: boolean;
}) {
  const t = useTexts('scene-steps') as T;
  const title = titleOf(stage); const right = rightOf(stage); const own = ownOf(stage, step);
  const explain = stage['explain'] as { wait?: true } | undefined;
  const switchRow = (label: string, hint: string, on: boolean, change: (on: boolean) => void, field: string) =>
    <div key={field} className="step-switch"><span className="step-switch-words" id={`step-switch-${field}`}><span>{label}</span>{hint && <small>{hint}</small>}</span>
      <button type="button" role="switch" className="ui-switch ui-press" aria-checked={on} aria-labelledby={`step-switch-${field}`} disabled={readOnly} onClick={() => change(!on)} /></div>;
  const shownHint = (hint: string) => phone ? '' : hint;
  const others = definition.nodes.filter(other => other.key !== node.key && other.stages.some(part => PLAYED_KINDS.includes(part.kind))).length;
  return <div className={`step-panel${phone ? ' is-phone' : ''}`}>
    {phone ? <div className="step-phone-head"><div className="step-phone-words"><h2 id="scene-props-heading">{stepName(t, step)}</h2><p>{t(step.side === 'before' ? 'chipBefore' : 'chipAfter')}</p></div>
      {!readOnly && <button type="button" className="step-phone-remove ui-press" aria-label={t('removeStep')} title={t('removeStep')} onClick={remove}><Icon name="trash-2" size={16} /></button>}</div>
    : <><div className="inspector-head props-head"><h2 id="scene-props-heading" className={`panel-chip step-chip is-${step.side}`}>
      <Icon name={stepIcon(step)} size={13} />{t(step.side === 'before' ? 'chipBefore' : 'chipAfter')}</h2></div>
    <div className="props-names"><p className="props-name">{stepName(t, step)}</p><p className="props-where">{about(t, step)}</p></div></>}
    <div className="step-panel-fields">
      {step.name === 'title' && <>
        <label>{t('bigText')}<span className="step-input-hint"><input type="text" maxLength={40} disabled={readOnly} value={title.text ?? ''} placeholder={titleDefault(definition, stage)} aria-describedby="step-big-hint"
          onChange={event => edit(withSettings(stage, step, { text: event.target.value.trim() ? event.target.value : undefined }), 'step-title-text')} />
          {!title.text && <small id="step-big-hint">{t('bigTextHint')}</small>}</span></label>
        <label>{t('lineUnder')}<input type="text" maxLength={120} disabled={readOnly} value={title.line ?? ''} placeholder={t('lineUnderPlaceholder')}
          onChange={event => edit(withSettings(stage, step, { line: event.target.value.trim() ? event.target.value : undefined }), 'step-title-line')} /></label>
      </>}
      {/* Every step's own heading and small line (this scene only); the canvas types them in place too. */}
      {step.name === 'territory' && (() => { const own = stepSettings<TerritoryStep>((stage['after'] as SceneAfter | undefined)?.territory);
        return <>
          <label>{t('ownHeading')}<input type="text" maxLength={60} disabled={readOnly} value={own.heading ?? ''} placeholder={t('territoryHeading')}
            onChange={event => edit(withSettings(stage, step, { heading: event.target.value.trim() ? event.target.value : undefined }), 'step-territory-heading')} /></label>
          <StepperRow label={t('territorySeconds')} value={own.seconds ?? TERRITORY_SECONDS.standard} min={TERRITORY_SECONDS.min} max={TERRITORY_SECONDS.max} unit="s" disabled={readOnly}
            onChange={value => edit(withSettings(stage, step, { seconds: value === TERRITORY_SECONDS.standard ? undefined : value }), 'step-territory-seconds')} />
          {switchRow(t('territoryBattles'), shownHint(t('territoryBattlesHint')), own.battles !== false, on => edit(withSettings(stage, step, { battles: on ? undefined : false }), 'step-territory-battles'), 'battles')}
          <p className="hint">{definition['territory'] ? t('territoryGame') : t('territoryOff')}</p>
        </>; })()}
      {step.name !== 'title' && step.name !== 'custom' && step.name !== 'territory' && <>
        <label>{t('ownHeading')}<input type="text" maxLength={60} disabled={readOnly} value={own.heading ?? ''} placeholder={standardHeading(step)}
          onChange={event => edit(withOwn(stage, step, { heading: event.target.value.trim() ? event.target.value : undefined }), `step-${step.name}-heading`)} /></label>
        {step.name !== 'explain' && !(step.side === 'after' && step.name === 'scores') && <label>{t('ownLineOver')}<input type="text" maxLength={120} disabled={readOnly} value={own.line ?? ''} placeholder={t('lineUnderPlaceholder')}
          onChange={event => edit(withOwn(stage, step, { line: event.target.value.trim() ? event.target.value : undefined }), `step-${step.name}-line`)} /></label>}
        {!phone && <p className="hint">{t('ownHint')}</p>}
      </>}
      {!readOnly && (addText || addPicture) && <div className="step-custom-add">{step.name !== 'custom' && <p className="field-title">{t('ownBoxes')}</p>}
        <button type="button" className="small-button with-icon" disabled={!addText} onClick={addText}><Icon name="type" size={14} />{t('addText')}</button>
        <button type="button" className="small-button with-icon" disabled={!addPicture} onClick={addPicture}><Icon name="image" size={14} />{t('addPicture')}</button>
      </div>}
      {step.name === 'right' && <>
        <div className="step-field"><span className="step-field-label" id="step-order">{t('order')}</span>
          <div className="segmented step-order" role="group" aria-labelledby="step-order">
            {(['fastest', 'points'] as const).map(order => <button key={order} type="button" disabled={readOnly} aria-pressed={(right.order ?? 'fastest') === order}
              onClick={() => edit(withSettings(stage, step, { order: order === 'fastest' ? undefined : order }), 'step-right-order')}>{t(order === 'fastest' ? 'fastestFirst' : 'mostPoints')}</button>)}</div></div>
        {switchRow(t('showAnswer'), shownHint(t('showAnswerHint')), right.answer !== false, on => edit(withSettings(stage, step, { answer: on ? undefined : false }), 'step-right-answer'), 'answer')}
        {switchRow(t('showTimes'), shownHint(t('showTimesHint')), right.times !== false, on => edit(withSettings(stage, step, { times: on ? undefined : false }), 'step-right-times'), 'times')}
      </>}
      {step.name === 'leader' && (() => { const always = stepSettings<LeaderStep>((stage['after'] as SceneAfter | undefined)?.leader).when !== 'new';
        return <div className="step-field"><span className="step-field-label" id="step-when">{t('leaderWhen')}</span>
          <div className="segmented step-order" role="group" aria-labelledby="step-when">
            {[false, true].map(every => <button key={String(every)} type="button" disabled={readOnly} aria-pressed={always === every}
              onClick={() => edit(withSettings(stage, step, { when: every ? undefined : 'new' }), 'step-leader-when')}>{t(every ? 'leaderAlways' : 'leaderNew')}</button>)}</div>
          {!phone && <p className="hint">{t(always ? 'leaderAlwaysHint' : 'leaderNewHint')}</p>}</div>; })()}
      {step.name === 'explain' && <>
        {switchRow(t('wait'), shownHint(t('waitHint')), Boolean(explain?.wait), on => { const value = { ...(stepValue(stage, step) as object | undefined) } as Record<string, unknown>;
          if (on) value['wait'] = true; else delete value['wait']; edit(withStep(stage, step, value), 'step-explain-wait'); }, 'wait')}
        <ExplainFields definition={definition} stage={stage} onChange={edit} noToggle />
      </>}
      {/* The look of this side's steps (background, colours, a graphic), set here since the Intro and Results screens went
          (owner, 15 Dec 2026). The same for every step on this side of the scene. */}
      <details className="step-look-fields"><summary><span className="step-look-swatch" aria-hidden="true" />
        <span className="step-look-words"><span>{t(step.side === 'before' ? 'introLookRow' : 'resultsLookRow')}</span>{!phone && <small>{t(step.side === 'before' ? 'introLookHint' : 'resultsLookHint')}</small>}</span>
        <Icon name="chevron-down" size={14} /></summary>
        <SceneScreenFields stage={stage} screen={step.side === 'before' ? 'intro' : 'results'} fixed readOnly={readOnly} edit={(update, field) => edit(update(stage), field)} />
        {step.side === 'after' && <ResultsTexts stage={stage} readOnly={readOnly} edit={edit} />}
      </details>
    </div>
    {!readOnly && !phone && <div className="step-panel-foot">
      {others > 0 && <button type="button" className="small-button with-icon" onClick={useElsewhere}><Icon name="copy" size={14} />{t('useElsewhere')}</button>}
      <button type="button" className="small-button with-icon danger-outline" onClick={remove}><Icon name="trash-2" size={14} />{t('removeStep')}</button>
    </div>}
  </div>;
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
  return <div className="step-results-texts"><p className="field-title">{t('resultsTexts')}</p>
    {boxes.map((box, index) => <div key={box.key} className="step-results-text">
      <textarea rows={2} value={box.text} disabled={readOnly} aria-label={t('resultsTextN', { number: index + 1 })}
        onChange={event => set(boxes.map((other, at) => at === index ? { ...other, text: event.target.value } : other))} />
      {!readOnly && <button type="button" className="icon-button ui-press danger" aria-label={t('removeResultsText', { number: index + 1 })} title={t('removeResultsText', { number: index + 1 })}
        onClick={() => set(boxes.filter((_, at) => at !== index))}><Icon name="trash-2" size={14} /></button>}
    </div>)}</div>;
}

/** A step's standard heading, shown in its empty field (the room's own words, scene-step.tsx). */
function standardHeading(step: StepKey): string {
  if (step.name === 'explain') return translate('game-texts', 'explain.title');
  if (step.name === 'scores') return translate('scene-step', 'scoreboard');
  return step.name === 'points' ? translate('small-moments', 'points') : step.name === 'leader' ? translate('small-moments', 'leadNew', { name: '…' }) : translate('small-moments', 'knewFew');
}
