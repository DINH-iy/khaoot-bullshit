import type { RoundGraphic, TeamScreen } from '@party/contracts';
import { standardHeading, stepName } from '../../../room/team-board.js';
import { translate, type TextKeyOf } from '../../../i18n/texts.js';
import { Dropdown } from '../../../ui/dropdown.js';
import { Icon } from '../../controls/icons.js';
import { Segmented } from '../../controls/segmented.js';
import { connect, connectProblem, disconnect, optionsOf, setRouteOptions, uniqueKey, type Stage } from '../../model.js';
import { ROUND_GRAPHIC_CHOICES, sceneName } from '../inspector.js';
import { ChoiceRows, Chips, Field, RowList, SwitchLine, TextBox } from './atoms.js';
import type { SettingContext, SettingMaker } from './context.js';
import { GoesBy } from './games.js';
import { SceneText } from './rounds.js';
import { CARRYOVER, MadeRows, sizesName, TeamRows, TeamSizes, withNames, type Form } from './team-form.js';

const t = (key: TextKeyOf<'scene-calm'>, values?: Record<string, string | number>) => translate('scene-calm', key, values);
const i = (key: TextKeyOf<'editor-inspector'>, values?: Record<string, string | number>) => translate('editor-inspector', key, values);
const p = (key: TextKeyOf<'scene-panel'>, values?: Record<string, string | number>) => translate('scene-panel', key, values);
type Part = Pick<SettingContext, 'stage' | 'edit' | 'readOnly'>;
export const flag = (edit: SettingContext['edit'], field: string) => (on: boolean) => edit(current => { const next: Stage = { ...current }; if (on) next[field] = true; else delete next[field]; return next; }, field);

// ---------- party choice ----------
type Decide = { method: string; tie?: string; noVotes?: string; counts?: string };
const decideOf = (stage: Stage) => stage['decide'] as Decide;
export const voted = (stage: Stage) => !['host', 'random', 'draw'].includes(decideOf(stage).method);
/** Changes who decides. You or chance: nobody votes, so no clock, no tie and no default route; a vote gets its clock back. */
export function withDecide(stage: Stage, change: Partial<Decide>): Stage {
  const before = decideOf(stage); const merged = { ...before, ...change }; const alone = merged.method === 'host' || merged.method === 'random';
  const next: Stage = { ...stage, decide: alone ? { method: merged.method } : { method: merged.method, tie: merged.tie ?? 'random', noVotes: merged.noVotes ?? 'random', counts: merged.counts ?? 'reveal' } };
  if (alone) { next.durationMs = null; delete next['defaultOptionKey']; } else if (before.method === 'host' || before.method === 'random') next.durationMs = 20_000;
  return next;
}
const DECIDES = [['players', 'everybodyVotes', 'heart'], ['captains', 'captainsVote', 'crown'], ['host', 'youPick', 'hand'], ['random', 'chance', 'dices']] as const;
export function RouteDecides({ stage, edit, readOnly, titled = false }: Part & { titled?: boolean }) {
  return <ChoiceRows titled={titled} label={i('whoDecides')} value={decideOf(stage).method} readOnly={readOnly} choices={DECIDES.map(([value, key, icon]) => ({ value: value as string, label: t(key), icon }))} onChange={method => edit(current => withDecide(current, { method }), 'decide')} />;
}
const twoWays = (label: string, value: string | undefined, field: 'tie' | 'noVotes', { edit, readOnly }: Part, titled = false) => <ChoiceRows titled={titled} label={label} value={value ?? 'random'} readOnly={readOnly} choices={[{ value: 'random', label: t('chance'), icon: 'dices' }, { value: 'host', label: t('youPick'), icon: 'hand' }]} onChange={next => edit(current => withDecide(current, { [field]: next }), field)} />;
export const RouteTie = (props: Part & { titled?: boolean }) => twoWays(t('tie'), decideOf(props.stage).tie, 'tie', props, props.titled);
export const decidesSetting: SettingMaker = context => ({ icon: 'heart', name: i('whoDecides'), value: t(DECIDES.find(entry => entry[0] === decideOf(context.stage).method)?.[1] ?? 'everybodyVotes'), body: <RouteDecides {...context} /> });
export const tieSetting: SettingMaker = context => voted(context.stage) ? { icon: 'dices', name: t('tie'), value: t(decideOf(context.stage).tie === 'host' ? 'youPick' : 'chance'), body: <RouteTie {...context} /> } : null;
export const noVotesSetting: SettingMaker = context => voted(context.stage) ? { icon: 'circle-help', name: i('noVotes'), value: t(decideOf(context.stage).noVotes === 'host' ? 'youPick' : 'chance'), body: twoWays(i('noVotes'), decideOf(context.stage).noVotes, 'noVotes', context) } : null;
const COUNTS = [['reveal', 'announced', 'eye'], ['live', 'live', 'chart-column'], ['never', 'never', 'eye-off']] as const;
export const countsSetting: SettingMaker = ({ stage, edit, readOnly }) => { if (!voted(stage)) return null; const now = decideOf(stage).counts ?? 'reveal';
  return { icon: 'chart-column', name: i('counts'), value: i(COUNTS.find(entry => entry[0] === now)?.[1] ?? 'announced'), body: <ChoiceRows label={i('counts')} value={now} readOnly={readOnly} choices={COUNTS.map(([value, key, icon]) => ({ value: value as string, label: i(key), icon }))} onChange={counts => edit(current => withDecide(current, { counts }), 'counts')} /> }; };
/** What can be chosen, and where each choice leads. */
const NEW = '\u0000new';
export function RouteOptions({ definition, node, change, readOnly, titled = true, onNew }: Pick<SettingContext, 'definition' | 'node' | 'change' | 'readOnly'> & { titled?: boolean; /** Makes a new scene for this choice (the steps). */ onNew?: ((option: string) => void) | undefined }) {
  const options = optionsOf(node); const numbers = new Map(definition.nodes.map((entry, at) => [entry.key, at + 1])); const others = definition.nodes.filter(entry => entry.key !== node.key);
  const edgeOf = (option: string) => definition.edges.find(edge => edge.from === node.key && edge.option === option);
  const lead = (option: string, to: string) => { const edge = edgeOf(option); change(to ? connect(definition, node.key, option, to) : edge ? disconnect(definition, edge.key) : definition); };
  return <RowList label={t('theyCanChoose')} titled={titled} inside max={8} min={2} maxLength={240} readOnly={readOnly}
    rows={options.map(option => { const to = edgeOf(option.key)?.to ?? ''; return { key: option.key, value: option.label, after: <span className="calm-target" data-empty={!to || undefined}><Dropdown label={i('leadsTo', { option: option.label })} value={to} disabled={readOnly} onChange={value => value === NEW ? onNew?.(option.key) : lead(option.key, value)}
      options={[{ value: '', label: t('notYet') }, ...(onNew ? [{ value: NEW, label: translate('scene-setup', 'newScene') }] : []), ...others.map(other => { const problem = connectProblem(definition, node.key, option.key, other.key); return { value: other.key, disabled: Boolean(problem) && to !== other.key, label: t('sceneN', { number: numbers.get(other.key)! }),
        sub: `${sceneName(definition, other.key)}${problem === 'circle' ? i('circle') : problem === 'same-scene' ? i('sameScene') : ''}` }; })]} /></span> }; })}
    words={{ field: number => i('routeName', { number }), remove: number => i('removeRoute', { number }), add: translate('editor-bar', 'addOption') }}
    onType={(key, label) => change(setRouteOptions(definition, node.key, options.map(option => option.key === key ? { ...option, label } : option)), `${node.key}:route-${key}`)}
    onRemove={key => change(setRouteOptions(definition, node.key, options.filter(option => option.key !== key)))}
    onAdd={() => change(setRouteOptions(definition, node.key, [...options, { key: uniqueKey('route', options.map(option => option.key)), label: i('routeN', { number: options.length + 1 }) }]))} />;
}
export const optionsSetting: SettingMaker = context => ({ icon: 'route', name: t('theyCanChoose'), value: '', body: <RouteOptions {...context} /> });

// ---------- pick teams ----------
export const formOf = (stage: Stage) => stage['form'] as Form;
export const setFormOf = (edit: SettingContext['edit']) => (form: Form) => edit(current => ({ ...current, form }), 'form');
export const teamsSetting: SettingMaker = ({ stage, edit, readOnly }) => ({ icon: 'users', name: t('teams'), value: '', body: <TeamRows form={formOf(stage)} onChange={setFormOf(edit)} readOnly={readOnly} /> });
export const sizesSetting: SettingMaker = ({ stage, edit, readOnly }) => ({ icon: 'user-plus', name: t('teamSizes'), value: sizesName(formOf(stage)), body: <TeamSizes many={false} form={formOf(stage)} onChange={form => setFormOf(edit)(withNames(form))} readOnly={readOnly} /> });
export const madeSetting: SettingMaker = ({ stage, edit, readOnly }) => ({ icon: 'dices', name: t('made'), value: '', body: <MadeRows titled form={formOf(stage)} onChange={setFormOf(edit)} readOnly={readOnly} /> });
export const followSetting: SettingMaker = ({ stage, edit, readOnly }) => ({ icon: 'route', name: t('nextInTeams'), value: '', body: <SwitchLine label={t('nextInTeams')} on={stage['follow'] === true} readOnly={readOnly} onChange={flag(edit, 'follow')} /> });
export function Captains({ stage, edit, readOnly, titled = false }: Part & { titled?: boolean }) {
  const form = formOf(stage); const now = stage['captains'] !== true ? 'none' : form.captainPick === 'elected' ? 'elected' : 'assigned';
  return <ChoiceRows titled={titled} label={t('captains')} value={now} readOnly={readOnly} choices={[{ value: 'none', label: t('noCaptains'), icon: 'ban' }, { value: 'assigned', label: t('youPickThem'), icon: 'hand' }, { value: 'elected', label: t('teamVotes'), icon: 'heart' }]}
    onChange={value => edit(current => { const next: Stage = { ...current }; const own = { ...formOf(current) }; if (value === 'none') delete next['captains']; else next['captains'] = true; if (value === 'elected') own.captainPick = 'elected'; else delete own.captainPick; return { ...next, form: own }; }, 'captains')} />;
}
export const captainsSetting: SettingMaker = context => ({ icon: 'crown', name: t('captains'), value: t(context.stage['captains'] !== true ? 'none' : formOf(context.stage).captainPick === 'elected' ? 'teamVotes' : 'youPickThem'), body: <Captains {...context} /> });
/** What the teams may choose themselves on their phones. */
export const teamsChooseSetting: SettingMaker = ({ stage, edit, readOnly }) => { const form = formOf(stage); const colors = form.colors === 'teams'; const naming = form.naming === 'teams';
  const set = (key: 'colors' | 'naming') => (on: boolean) => setFormOf(edit)((({ [key]: _old, ...rest }) => on ? { ...rest, [key]: 'teams' as const } : rest)(form) as Form);
  return { icon: 'palette', name: t('teamsChoose'), value: [colors && t('theirColour'), naming && t('theirName')].filter(Boolean).join(', ') || t('nothing'), body: <><SwitchLine label={t('theirColour')} hint={i('colorsHint')} on={colors} readOnly={readOnly} onChange={set('colors')} /><SwitchLine label={t('theirName')} on={naming} readOnly={readOnly} onChange={set('naming')} /></> }; };
/** What the teams start with. The game's only Pick teams scene has no old team scores to keep or share out: those choices are left out, unless one is set. */
export const carryoverSetting: SettingMaker = ({ definition, node, stage, edit, readOnly }) => { const now = String(stage['carryover'] ?? 'fresh');
  const again = definition.nodes.some(other => other.key !== node.key && other.stages.some(part => part.kind === 'teams')); const choices = CARRYOVER.filter(([value]) => again || value === now || (value !== 'keep' && value !== 'redistribute')); const name = i(again ? 'scoresAgain' : 'teamScores');
  return { icon: 'star', name, value: i(CARRYOVER.find(entry => entry[0] === now)?.[1] ?? 'cFresh'), body: <ChoiceRows label={name} value={now} readOnly={readOnly} choices={choices.map(([value, key]) => ({ value: value as string, label: i(key) }))}
    onChange={value => edit(current => { const next: Stage = { ...current }; if (value === 'fresh') delete next['carryover']; else next['carryover'] = value; return next; }, 'carryover')} /> }; };
/** The words of the three steps on the shared screen; an empty field keeps the standard ones, shown in grey. */
export const teamWordsSetting: SettingMaker = ({ stage, edit, readOnly }) => {
  const own = (stage['teamScreen'] ?? {}) as TeamScreen; const form = formOf(stage); const rules = { answers: stage['captains'] === true ? 'captain' : 'everyone', captainPick: form.captainPick, formation: form.formation ?? 'random' } as Parameters<typeof standardHeading>[0];
  const save = (next: TeamScreen) => edit(current => { const clean = JSON.parse(JSON.stringify(next)) as TeamScreen; for (const key of ['make', 'setup', 'final'] as const) if (clean[key] && !Object.keys(clean[key]!).length) delete clean[key]; if (clean.steps && !clean.steps.some(Boolean)) delete clean.steps;
    const copy: Stage = { ...current }; if (Object.keys(clean).length) copy['teamScreen'] = clean; else delete copy['teamScreen']; return copy; }, 'teamScreen');
  const text = (value: string) => value.trim() ? value : undefined; const steps = [0, 1, 2].map(at => own.steps?.[at] ?? '');
  return { icon: 'type', name: t('wordsOnScreen'), value: t(stage['teamScreen'] ? 'own' : 'standard'), words: true, body: <>
    {(['make', 'setup', 'final'] as const).map(step => { const [kick, title] = standardHeading(rules, step); const mine = own[step] as { kick?: string; title?: string } | undefined; const name = translate('scene-steps', step === 'make' ? 'makeTeams' : step === 'setup' ? 'setUp' : 'finalTeams');
      return <Field key={step} group label={name}><TextBox label={`${name}: ${i('teamScreenKick')}`} value={mine?.kick ?? ''} placeholder={step === 'final' ? translate('play', 'tpKickFinal') : kick} max={40} readOnly={readOnly} onChange={value => save({ ...own, [step]: { ...mine, kick: text(value) } } as TeamScreen)} />
        {step !== 'final' && <TextBox label={`${name}: ${i('teamScreenTitle')}`} value={mine?.title ?? ''} placeholder={title} max={120} readOnly={readOnly} onChange={value => save({ ...own, [step]: { ...mine, title: text(value) } } as TeamScreen)} />}</Field>; })}
    <SwitchLine label={i('teamStepsShow')} on={!own.hideSteps} readOnly={readOnly} onChange={on => save({ ...own, hideSteps: on ? undefined : true } as TeamScreen)} />
    {!own.hideSteps && <Field group label={i('teamSteps')}>{steps.map((name, at) => <TextBox key={at} label={i('teamStepName', { number: at + 1 })} value={name} placeholder={stepName(at)} max={24} readOnly={readOnly} onChange={value => save({ ...own, steps: steps.map((other, position) => position === at ? value : other) } as TeamScreen)} />)}</Field>}</> };
};

// ---------- a round ----------
type Round = { name?: string; style?: 'own'; graphic?: RoundGraphic; number?: false; final?: true; auto?: true; chip?: false; backdrop?: true };
export const roundOf = (stage: Stage) => (stage['newRound'] ?? {}) as Round;
export const setRound = (edit: SettingContext['edit']) => (change: Partial<Record<keyof Round, unknown>>, field: string) => edit(current => { const next = { ...(current['newRound'] as object), ...change } as Record<string, unknown>; for (const key of Object.keys(next)) if (next[key] === undefined) delete next[key]; return { ...current, newRound: next }; }, field);
export function RoundName({ stage, edit, readOnly, autoFocus = false }: Part & { autoFocus?: boolean }) {
  return <Field label={t('name')}><TextBox value={roundOf(stage).name ?? ''} max={40} placeholder={p('roundNamePlaceholder')} readOnly={readOnly} autoFocus={autoFocus} onChange={value => setRound(edit)({ name: value.trim() ? value : undefined }, 'round-name')} /></Field>;
}
export const roundName: SettingMaker = context => ({ icon: 'flag', name: t('name'), value: '', body: <RoundName {...context} /> });
/** The number this round gets, counted along the scenes in the order they are listed. */
const numberOf = ({ definition, node }: Pick<SettingContext, 'definition' | 'node'>) => { const rounds = definition.nodes.filter(entry => entry.stages.some(part => part['newRound'])); return Math.max(1, rounds.findIndex(entry => entry.key === node.key) + 1); };
export function RoundShows(context: Part & Pick<SettingContext, 'definition' | 'node'>) {
  const round = roundOf(context.stage); return <ChoiceRows titled label={t('itShows')} value={round.final ? 'final' : round.number === false ? 'name' : 'number'} readOnly={context.readOnly}
    choices={[{ value: 'number', label: t('roundNumber', { number: numberOf(context) }), icon: 'hash' }, { value: 'final', label: t('lastRound'), icon: 'trophy' }, { value: 'name', label: t('onlyName'), icon: 'type' }]}
    onChange={value => setRound(context.edit)({ number: value === 'name' ? false : undefined, final: value === 'final' ? true : undefined }, 'round-shows')} />;
}
export const roundShows: SettingMaker = context => roundOf(context.stage).style === 'own' ? null : { icon: 'hash', name: t('itShows'), value: '', body: <RoundShows {...context} /> };
const graphicTiles = (label: string, value: RoundGraphic | 'beams' | undefined, onChange: (value: RoundGraphic | 'beams') => void) => <Segmented tiles label={label} value={value ?? 'beams'} choices={ROUND_GRAPHIC_CHOICES.map(([key, icon]) => ({ value: key, icon, label: p(`roundGraphic_${key}`), hint: p(`roundGraphic_${key}Hint`) }))} onChange={onChange} />;
export const RoundEntrance = ({ stage, edit }: Pick<SettingContext, 'stage' | 'edit'>) => graphicTiles(t('entrance'), roundOf(stage).graphic, value => setRound(edit)({ graphic: value === 'beams' ? undefined : value }, 'round-graphic'));
export const entranceSetting: SettingMaker = ({ stage, edit }) => { const round = roundOf(stage); return round.style === 'own' && !round.backdrop ? null : { icon: 'sparkles', name: t('entrance'), value: p(`roundGraphic_${round.graphic ?? 'beams'}`), body: <RoundEntrance stage={stage} edit={edit} /> }; };
export const ownDesignSetting: SettingMaker = ({ stage, edit, readOnly }) => { const round = roundOf(stage); const own = round.style === 'own'; const set = setRound(edit);
  return { icon: 'palette', name: t('design'), value: p(own ? 'roundOwn' : 'roundGraphic'), body: <><ChoiceRows label={t('design')} value={own ? 'own' : 'graphic'} readOnly={readOnly} choices={[{ value: 'graphic', label: p('roundGraphic'), icon: 'sparkles', hint: p('roundGraphicHint') }, { value: 'own', label: p('roundOwn'), icon: 'pencil', hint: p('roundOwnHint') }]} onChange={value => set({ style: value === 'own' ? 'own' : undefined }, 'round-style')} />
    {own && <SwitchLine label={p('roundBackdrop')} hint={p(round.backdrop ? 'roundBackdropHint' : 'roundBackdropOffHint')} on={round.backdrop === true} readOnly={readOnly} onChange={on => set({ backdrop: on ? true : undefined }, 'round-backdrop')} />}</> }; };
export const roundChipSetting: SettingMaker = ({ stage, edit, readOnly }) => { const on = roundOf(stage).chip !== false; return { icon: 'bookmark', name: p('roundChip'), value: t(on ? 'on' : 'off'), body: <SwitchLine label={p('roundChip')} hint={p(on ? 'roundChipHint' : 'roundChipOffHint')} on={on} readOnly={readOnly} onChange={next => setRound(edit)({ chip: next ? undefined : false }, 'round-chip')} /> }; };

// ---------- texts with nothing to answer ----------
/** A Round scene goes on by itself after its time; every other one shows a clock and waits for the host. */
export function GoesOn({ stage, edit, readOnly, titled = true }: Part & { titled?: boolean }) {
  const round = stage['newRound'] as object | undefined; const seconds = stage.durationMs ? stage.durationMs / 1000 : null;
  const set = (value: number | null) => edit(current => { const next: Stage = { ...current, durationMs: value === null ? null : value * 1000 }; const own = current['newRound'] as Record<string, unknown> | undefined; if (own) { const { auto: _auto, ...rest } = own; next['newRound'] = value === null ? rest : { ...rest, auto: true }; } return next; }, 'timer');
  return <><GoesBy titled={titled} label={t('itGoesOn')} press={t('whenYouNext')} timed={round ? undefined : t('withClock')} seconds={seconds} standard={round ? 5 : 30} readOnly={readOnly} onChange={set} />{!round && seconds !== null && <p className="calm-note">{t('clockWaits')}</p>}</>;
}
export const goesOnSetting: SettingMaker = context => { const { stage } = context; const seconds = stage.durationMs ? stage.durationMs / 1000 : null; const alone = Boolean((stage['newRound'] as { auto?: boolean } | undefined)?.auto);
  return { icon: seconds ? 'timer' : 'hand', name: t(context.kind === 'round' ? 'goesOn' : 'itGoesOn'), value: seconds ? alone ? t('afterSeconds', { count: seconds }) : t('clockOf', { count: seconds }) : t('whenYouNext'), body: <GoesOn {...context} titled={context.kind === 'info'} /> }; };
export const titleSetting: SettingMaker = context => { const field = context.stage.kind === 'info' ? 'title' : 'prompt'; return { icon: 'type', name: t('title'), value: String(context.stage[field] ?? ''), words: true, body: <SceneText {...context} field={field} label={t('title')} /> }; };
export const textSetting: SettingMaker = context => ({ icon: 'align-left', name: t('text'), value: String(context.stage.prompt ?? ''), words: true, body: <SceneText {...context} field="prompt" label={t('text')} tall={context.kind !== 'info' && context.kind !== 'intro'} /> });
export const nothingSetting: SettingMaker = ({ kind }) => ({ icon: 'info', name: '', value: '', body: <p className="calm-nothing"><Icon name="check" size={20} /><span>{t(kind === 'points' ? 'nothingPoints' : 'nothingEnd')}</span></p> });

// ---------- scores ----------
export function Scores({ stage, edit, readOnly, titled = true }: Part & { titled?: boolean }) {
  return <ChoiceRows titled={titled} label={t('whoseScores')} value={String(stage['show'] ?? 'players')} readOnly={readOnly} choices={[{ value: 'players', label: t('players'), icon: 'user' }, { value: 'teams', label: t('teams'), icon: 'users' }, { value: 'both', label: t('both'), icon: 'layers' }]} onChange={show => edit(current => ({ ...current, show }), 'show')} />;
}
export const scoresSetting: SettingMaker = context => ({ icon: 'star', name: t('whoseScores'), value: '', body: <Scores {...context} /> });
export const scorePoints: SettingMaker = ({ stage, edit, readOnly }) => { const round = stage['round'] === true; return { icon: 'star', name: i('scorePoints'), value: i(round ? 'scoreRound' : 'scoreTotals'), body: <Chips label={i('scorePoints')} value={round ? 'round' : 'total'} readOnly={readOnly} choices={[{ value: 'total', label: i('scoreTotals') }, { value: 'round', label: i('scoreRound') }]}
  onChange={value => edit(current => { const next: Stage = { ...current }; if (value === 'round') { next['round'] = true; next['show'] = 'players'; } else delete next['round']; return next; }, 'round')} /> }; };
