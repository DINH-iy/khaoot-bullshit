import type { Places } from '@party/contracts';
import { useTexts } from '../../../i18n/texts.js';
import { Icon } from '../../controls/icons.js';
import { addScene, connect, updateStage, type Definition, type Stage } from '../../model.js';
import { AnswersSheetField } from '../fields/answers-fields.js';
import { GuessNumberFields } from '../fields/guess-number-fields.js';
import { ChoiceRows, Field, NumberBox, SwitchLine } from '../settings/atoms.js';
import type { SettingContext } from '../settings/context.js';
import { PointChips, toMilli, toPoints, withPlaces } from '../settings/points.js';
import { answersNames, Sources, Statements, usableRounds, VoteSource } from '../settings/rounds.js';
import { ExtraStep, s } from './bodies.js';

// The steps about answers of an earlier round (canvas page 71), and the points for guessing and voting.

/** A writing round right before a scene, on every way that led there; this scene then uses its answers. */
export function withWritingBefore(definition: Definition, nodeKey: string, index: number): { definition: Definition; key: string } {
  const added = addScene(definition, 'writing'); const source = { nodeKey: added.key, stageKey: 'main' };
  const next = connect({ ...added.definition, startNodeKey: definition.startNodeKey === nodeKey ? added.key : definition.startNodeKey, edges: added.definition.edges.map(edge => edge.to === nodeKey ? { ...edge, to: added.key } : edge) }, added.key, undefined, nodeKey);
  return { key: added.key, definition: updateStage(next, nodeKey, index, stage => stage.kind === 'vote' ? { ...stage, source } : { ...stage, sources: [...((stage['sources'] as object[] | undefined) ?? []), source] }) };
}
/** Which rounds the answers come from. When there is none yet: why, and a button that makes one. */
export function SourcesStep(context: SettingContext) {
  const { definition, node, index, stage, edit, change, readOnly } = context; const none = !usableRounds(definition, node.key, stage).length;
  return <>{stage.kind === 'vote' ? <VoteSource {...context} inStep /> : <Sources {...context} titled={false} inStep />}
    {stage['beforeGame'] === true && <Field group label={s('fromFile')}><AnswersSheetField id={stage['answersFile'] as string | undefined} change={next => edit(current => { const { answersFile: _old, ...rest } = current; return (next ? { ...rest, answersFile: next } : rest) as Stage; }, 'answersFile')} /></Field>}
    {none && <div className="walk-none"><p className="calm-note">{s('noRound')}</p>{!readOnly && <button type="button" className="walk-all ui-press" onClick={() => { const next = withWritingBefore(definition, node.key, index); change(next.definition, undefined, [next.key]); }}><Icon name="plus" size={20} />{s('addWriting')}</button>}</div>}</>;
}
export function VotesStep({ stage, edit, readOnly }: SettingContext) {
  const c = useTexts('scene-calm'); const r = useTexts('roundControls'); const mode = stage['voteMode'] === 'multi' || stage['voteMode'] === 'ranked' ? stage['voteMode'] : 'single'; const limit = Number(stage['voteLimit'] ?? 3);
  return <><ChoiceRows label={s('howManyVotes')} value={mode} readOnly={readOnly} choices={[{ value: 'single', label: c('voteOne'), icon: 'check' }, { value: 'multi', label: s('moreVotes'), icon: 'check-check', hint: s('moreVotesHint') }, { value: 'ranked', label: s('topVotes', { count: mode === 'ranked' ? limit : 3 }), icon: 'list-ordered' }]}
    onChange={voteMode => edit(current => ({ ...current, voteMode }), 'vote-mode')} />
    {mode !== 'single' && <NumberBox label={r('limit')} min={2} max={8} value={limit} readOnly={readOnly} onChange={value => edit(current => ({ ...current, voteLimit: value }), 'vote-limit')} />}</>;
}
export function VotePointsStep({ stage, edit, readOnly }: SettingContext) {
  return <><PointChips label={s('everyVote')} presets={[1, 2, 5]} value={toPoints(stage['awardPerVoteMilli'])} onChange={value => edit(current => ({ ...current, awardPerVoteMilli: toMilli(value) }), 'points')} />
    <ExtraStep label={s('extraTop')} value={stage['places'] as Places | undefined} readOnly={readOnly} onChange={places => edit(current => withPlaces(current, places), 'places')} /></>;
}
/** The points of a guess, and those of the other side: who fooled somebody, or who was known. */
export function GuessPointsStep({ stage, edit, label, other }: Pick<SettingContext, 'stage' | 'edit'> & { label: string; other?: { field: 'foolMilli' | 'knownMilli'; label: string } }) {
  return <><PointChips label={label} {...(stage.kind === 'mostlikely' ? { presets: [3, 5, 10] } : {})} value={toPoints(stage['awardMilli'])} onChange={value => edit(current => ({ ...current, awardMilli: toMilli(value) }), 'points')} />
    {other && <PointChips label={other.label} presets={[0, 2, 5]} value={toPoints(stage[other.field])} onChange={value => edit(current => ({ ...current, [other.field]: toMilli(value) }), other.field)} />}</>;
}
export function LikelyStep(context: SettingContext) {
  const { definition, node, index, stage, edit, change, readOnly } = context; const c = useTexts('scene-calm'); const rounds = usableRounds(definition, node.key, stage); const on = ((stage['sources'] as object[] | undefined) ?? []).length > 0;
  const toggle = (next: boolean) => { if (!next) { edit(current => ({ ...current, sources: [] }), 'sources'); return; } const last = rounds.at(-1);
    if (last) edit(current => ({ ...current, sources: [{ nodeKey: last.nodeKey, stageKey: last.stageKey }] }), 'sources'); else { const added = withWritingBefore(definition, node.key, index); change(added.definition, undefined, [added.key]); } };
  return <><Statements {...context} titled={false} />
    <div className="walk-switches"><SwitchLine label={c('mixThem')} on={stage['shuffle'] === true} readOnly={readOnly} onChange={mix => edit(current => { const { shuffle: _old, ...rest } = current; return (mix ? { ...rest, shuffle: true } : rest) as Stage; }, 'shuffle')} />
      <SwitchLine label={s('playersToo')} hint={rounds.length ? undefined : s('addWriting')} on={on} readOnly={readOnly} onChange={toggle} /></div>
    {on && <Sources {...context} titled={false} inStep />}</>;
}
export const NumberStep = ({ stage, edit, readOnly }: SettingContext) => <div className="walk-number"><GuessNumberFields calm="number" stage={stage} edit={edit} readOnly={readOnly} /><GuessNumberFields calm="slider" stage={stage} edit={edit} readOnly={readOnly} /></div>;
export function ShowStep(context: SettingContext) {
  const { stage, edit, readOnly } = context; const c = useTexts('scene-calm');
  return <><ChoiceRows label={s('howShow')} value={stage['layout'] === 'all' ? 'all' : 'one'} readOnly={readOnly} choices={[{ value: 'one', label: c('oneByOne'), icon: 'gallery-horizontal-end', hint: s('pressNext') }, { value: 'all', label: c('allTogether'), icon: 'layout-grid' }]} onChange={layout => edit(current => ({ ...current, layout }), 'layout')} />
    {answersNames(context)?.body}</>;
}
