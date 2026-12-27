import { translate, type TextKeyOf } from '../../../i18n/texts.js';
import { followsTeams, playsInTeams, updateStage, type Stage } from '../../model.js';
import { playMode, type PlayMode } from '../fields/play-mode.js';
import { ChoiceRows, Chips, NumberChips } from './atoms.js';
import type { SettingContext, SettingMaker } from './context.js';
import { canChooseWhoPlays, gameSettings } from './games.js';
import { CARRYOVER, defaultForm, MadeRows, TeamSizes, type Form } from './team-form.js';

const t = (key: TextKeyOf<'scene-calm'>, values?: Record<string, string | number>) => translate('scene-calm', key, values);
const i = (key: TextKeyOf<'editor-inspector'>, values?: Record<string, string | number>) => translate('editor-inspector', key, values);

// ---------- time ----------
export const secondsName = (seconds: number) => seconds >= 60 && seconds % 60 === 0 ? t('min', { count: seconds / 60 }) : t('sec', { count: seconds });
export const timeName = (ms: number | null | undefined) => ms ? secondsName(ms / 1000) : t('noLimit');
/** The times most used for each kind of round. */
export const PRESETS: Record<string, readonly number[]> = { writing: [30, 60, 90], upload: [30, 60, 90], drawing: [30, 60, 90], challenge: [60, 120, 300], vote: [20, 45, 60] };
/** Nobody waits for an answer here: a pool match for teams has no bets, and one person or chance picks the route. */
export const hasTime = (stage: Stage) => !(stage.kind === 'duel' && stage['pick'] === 'teams') && !(stage.kind === 'route' && ['host', 'random'].includes(String((stage['decide'] as { method?: string }).method)));
export function TimeChips({ stage, edit, readOnly, kind, titled = false }: Pick<SettingContext, 'stage' | 'edit' | 'readOnly' | 'kind'> & { titled?: boolean }) {
  const label = t(kind === 'duel' ? 'betTime' : 'time');
  return <NumberChips label={label} titled={titled} presets={PRESETS[kind] ?? [10, 20, 30]} none={t('noLimit')} min={1} max={3600} unit={t('unit')} value={stage.durationMs ? stage.durationMs / 1000 : null} name={secondsName} lines={[3, 2]} readOnly={readOnly}
    onChange={value => edit(current => ({ ...current, durationMs: value === null ? null : value * 1000 }), 'timer')} />;
}
/** A challenge's clock can wait for the host. */
export function ClockStart({ stage, edit, readOnly, hostHint }: Pick<SettingContext, 'stage' | 'edit' | 'readOnly'> & { hostHint?: string }) {
  return <ChoiceRows titled label={t('clockStarts')} value={stage['clockStart'] === 'host' ? 'host' : 'opens'} readOnly={readOnly} choices={[{ value: 'opens', label: t('rightAway'), icon: 'play' }, { value: 'host', label: t('whenStart'), icon: 'hand', hint: hostHint }]}
    onChange={value => edit(current => { const next: Stage = { ...current }; if (value === 'host') next['clockStart'] = 'host'; else delete next['clockStart']; return next; }, 'clock-start')} />;
}
export const timeSetting: SettingMaker = context => {
  const { stage, kind } = context; if (!hasTime(stage)) return null;
  if (kind === 'minigame' || kind === 'map') { const { time } = gameSettings(context); return time ? { icon: 'timer', name: t('time'), value: time.value, body: <div className="calm-game">{time.body}</div> } : null; }
  return { icon: 'timer', name: t(kind === 'duel' ? 'betTime' : 'time'), value: stage.durationMs && stage['clockStart'] === 'host' ? t('youStart', { time: timeName(stage.durationMs) }) : timeName(stage.durationMs),
    body: <><TimeChips {...context} />{kind === 'challenge' && Boolean(stage.durationMs) && <ClockStart {...context} />}</> };
};
/** 3-2-1 before a round; without a choice of its own it is the game's. */
export const countdownSetting: SettingMaker = ({ definition, stage, edit, readOnly }) => {
  const own = typeof stage['countdownSeconds'] === 'number' ? stage['countdownSeconds'] : null; const game = Number(definition['getReadySeconds'] ?? 0); const now = own ?? game;
  return { icon: 'timer', name: t('countdown'), value: now ? t('sec', { count: now }) : t('no'), body: <NumberChips label={t('countdown')} presets={[0, 3, 5]} none={t('asGame')} min={0} max={15} unit={t('unit')} value={own} name={value => value ? t('sec', { count: value }) : t('no')} lines={[3, 2]} readOnly={readOnly}
    onChange={value => edit(current => { if (value !== null) return { ...current, countdownSeconds: value }; const { countdownSeconds: _gone, ...rest } = current; return rest as Stage; }, 'countdown')} /> };
};

// ---------- who plays ----------
type Play = { kind: string; lineup?: { kind: string; form?: Form; carryover?: string }; answers?: string; points?: string };
const MODES = { 'game-default': 'playGame', follow: 'playTeams', solo: 'playSolo', game: 'playTeams', round: 'playSpecial', reform: 'playReform' } as const satisfies Record<PlayMode, TextKeyOf<'scene-calm'>>;
const SHORT = { 'game-default': 'asGame', follow: 'shortTeams', solo: 'shortSolo', game: 'shortTeams', round: 'shortSpecial', reform: 'shortSpecial' } as const satisfies Record<PlayMode, TextKeyOf<'scene-calm'>>;
/** Everybody alone or in teams; with teams, who answers for them and who gets the points. */
export function WhoPlays({ definition, node, index, stage, change, readOnly, titled = false, hints }: Pick<SettingContext, 'definition' | 'node' | 'index' | 'stage' | 'change' | 'readOnly'> & { titled?: boolean; /** What a choice means, in a few words (the steps). */ hints?: Partial<Record<PlayMode, string>> }) {
  const { mode, modes, choose } = playMode(definition, node, index); const play = stage['play'] as Play | undefined;
  const set = (edit: (copy: Stage) => void, field: string) => change(updateStage(definition, node.key, index, current => { const copy: Stage = { ...current }; edit(copy); return copy; }), `${node.key}:${index}:${field}`);
  const teams = play?.kind === 'teams' ? play : null; const own = teams && (teams.lineup?.kind === 'round' || teams.lineup?.kind === 'reform') ? teams.lineup.form ?? defaultForm : null;
  const setForm = (form: Form) => set(copy => { copy['play'] = { ...teams, lineup: { ...teams!.lineup, form } }; }, 'play-form');
  const teamScenes = definition.nodes.some(other => other.stages.some(part => part.kind === 'teams'));
  const captains = definition.nodes.some(other => other.stages.some(part => followsTeams(part) && part['captains'] === true));
  const answers = (value: string, pick: (value: 'captain' | 'everyone') => void) => <ChoiceRows titled label={i('whoAnswers')} value={value === 'captain' ? 'captain' : 'everyone'} readOnly={readOnly}
    choices={[{ value: 'everyone', label: t('everybody'), icon: 'users' }, { value: 'captain', label: i('answersCaptain'), icon: 'crown' }]} onChange={pick} />;
  // Without its own setting a scene after a Pick teams scene plays in those teams: one row for both. The setting itself is only needed once the points go to one of the two.
  const order: PlayMode[] = ['game-default', 'solo', 'follow', 'game', 'round', 'reform'];
  const following = modes.includes('follow'); const shown = order.filter(value => modes.includes(value) && !(following && value === (mode === 'game' ? 'follow' : 'game')));
  const answersNow = captains && stage['teamAnswers'] !== 'everyone' ? 'captain' : 'everyone';
  const setPoints = (points: string) => { if (points === 'both' && following && mode === 'game' && (teams?.answers ?? 'everyone') === answersNow) change(choose('follow')); else set(copy => { copy['play'] = teams ? { ...teams, points } : { kind: 'teams', lineup: { kind: 'game' }, answers: answersNow, points }; }, 'play'); };
  return <><ChoiceRows titled={titled} label={t('whoPlays')} value={mode} readOnly={readOnly} choices={shown.map(value => ({ value, label: t(MODES[value]), icon: value === 'solo' ? 'user' as const : value === 'game-default' ? 'settings' as const : value === 'round' || value === 'reform' ? 'shuffle' as const : 'users' as const, hint: hints?.[value] }))} onChange={value => change(choose(value))} />
    {mode === 'game' && !teamScenes && <p className="calm-problem"><span>{i('noTeamScene')}</span></p>}
    {own && <><TeamSizes form={own} onChange={setForm} readOnly={readOnly} /><MadeRows titled form={own} onChange={setForm} readOnly={readOnly} /></>}
    {teams?.lineup?.kind === 'reform' && <ChoiceRows titled label={i('teamScores')} value={teams.lineup.carryover ?? 'fresh'} readOnly={readOnly} choices={CARRYOVER.map(([value, key]) => ({ value, label: i(key) }))} onChange={carryover => set(copy => { copy['play'] = { ...teams, lineup: { ...teams.lineup, carryover } }; }, 'play')} />}
    {teams && answers(teams.answers ?? 'everyone', value => set(copy => { copy['play'] = { ...teams, answers: value }; }, 'play'))}
    {own && teams?.answers === 'captain' && <CaptainPick form={own} onChange={setForm} readOnly={readOnly} />}
    {(teams || mode === 'follow') && <Chips titled label={t('whoGetsPoints')} value={teams?.points ?? 'both'} readOnly={readOnly} choices={[{ value: 'both', label: t('both') }, { value: 'team', label: t('team') }, { value: 'members', label: t('players') }]} onChange={setPoints} />}
    {!teams && !definition['play'] && captains && playsInTeams(definition, node.key, stage) && answers(stage['teamAnswers'] === 'everyone' ? 'everyone' : 'captain', value => set(copy => { if (value === 'everyone') copy['teamAnswers'] = 'everyone'; else delete copy['teamAnswers']; }, 'team-answers'))}
  </>;
}
export function CaptainPick({ form, onChange, readOnly }: { form: Form; onChange: (form: Form) => void; readOnly: boolean }) {
  return <ChoiceRows titled label={i('captainPick')} value={form.captainPick === 'elected' ? 'elected' : 'assigned'} readOnly={readOnly} choices={[{ value: 'assigned', label: t('youPickThem'), icon: 'hand' }, { value: 'elected', label: t('teamVotes'), icon: 'heart' }]}
    onChange={value => { const next = { ...form }; if (value === 'elected') next.captainPick = 'elected'; else delete next.captainPick; onChange(next); }} />;
}
export const playName = ({ definition, node, index }: Pick<SettingContext, 'definition' | 'node' | 'index'>) => t(SHORT[playMode(definition, node, index).mode]);
export const playSetting: SettingMaker = context => { const { stage } = context; if (stage.kind === 'minigame' && !canChooseWhoPlays(stage)) return null;
  return { icon: 'users', name: t('whoPlays'), value: playName(context), body: <WhoPlays {...context} /> }; };
