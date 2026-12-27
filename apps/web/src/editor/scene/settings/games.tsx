import { useContext, useState, type ReactNode } from 'react';
import { answerSecondsOf, resolveTheme, HEAD_TO_HEAD_DEFAULTS, isMinigameKey, isSharedPrediction, MINIGAME_COUNTDOWN_MS, MINIGAMES, parseMinigameSettings, placePoints, TEAM_ONLY_MINIGAMES, wrongPoints, type MinigameKey, type QuizBoard } from '@party/contracts';
import { translate, useTexts, type TextKeyOf } from '../../../i18n/texts.js';
import { gameName } from '../../../presentation/game-names.js';
import { MAP_GAME, mapPresetOf, mapPresetSettings } from '../../controls/map-presets.js';
import { Icon, type IconName } from '../../controls/icons.js';
import { isStandardText, setUpButtons, type SetUpButton } from '../../minigame/buttons.js';
import { SetUpWindow } from '../../minigame/card.js';
import { chosenCard, MinigameSetUp, withCard } from '../../minigame/set-up.js';
import { GamePicture, MinigameWallDialog } from '../../minigame/wall.js';
import { wallCard, type WallCard } from '../../minigame/wall-cards.js';
import { addDrawGames, drawGameOf, minigamePrompt, minigameStage, optionsOf, setRouteOptions, uniqueKey, updateStage, withDrawGame, type Definition, type Stage } from '../../model.js';
import { AnsweringSwitch, LastSwitch } from '../../quiz-board/answering.js';
import { addCategory, boardNotes, lastIsOn, removeCategory, withName, withSeconds } from '../../quiz-board/board-edits.js';
import { BoardNotes } from '../../quiz-board/notes.js';
import { PowerFields, powersText } from '../../quiz-board/power-fields.js';
import { RowPoints, secondsText } from '../../quiz-board/points.js';
import { boardOf } from '../../quiz-board/preview.js';
import { BoardSpotContext } from '../../quiz-board/spot.js';
import { QuizBoardWindow } from '../../quiz-board/window.js';
import { wheelsOf, withWheels } from '../../shell/show-settings.js';
import { WheelTest } from '../../shell/wheel-test.js';
import { layerOf } from '../../look/layer.js';
import { Dropdown } from '../../../ui/dropdown.js';
import { moved } from './rounds.js';
import { DuelFields } from '../fields/duel-fields.js';
import { MinigameFields } from '../fields/minigame-fields.js';
import { PoolConfiguration } from '../pool-configuration.js';
import { ChoiceRows, Field, NumberChips, RowList, SwitchLine, TextBox } from './atoms.js';
import type { SettingContext, SettingMaker, SettingView } from './context.js';

const t = (key: TextKeyOf<'scene-calm'>, values?: Record<string, string | number>) => translate('scene-calm', key, values);
const q = (key: TextKeyOf<'quiz-board-editor'>, values?: Record<string, string | number>) => translate('quiz-board-editor', key, values);

// ---------- a minigame ----------
/** The chosen game with its picture; *Change* is the wall, *All settings* the window with the two screens (page 67). */
export function GameCard({ definition, node, index, change, readOnly }: SettingContext) {
  const s = useTexts('editor-bar'); const [open, setOpen] = useState<'wall' | 'set-up'>(); const chosen = chosenCard(node.stages[index]!); const card = chosen ? wallCard(chosen) : null;
  return <div className="calm-card">{card ? <GamePicture key={card.key} of={card.how} className="calm-card-picture" /> : <span className="calm-card-picture is-empty" aria-hidden="true"><Icon name="gamepad-2" size={22} /></span>}
    <span className="calm-card-text"><b>{card?.name ?? s('chooseGame')}</b>{card && !readOnly && <button type="button" className="calm-card-all" aria-haspopup="dialog" onClick={() => setOpen('set-up')}>{t('allSettings')}</button>}</span>
    {!readOnly && <button type="button" className="calm-card-change ui-press" aria-haspopup="dialog" onClick={() => setOpen('wall')}>{t(card ? 'change' : 'choose')}</button>}
    {open && <SetUpWindow definition={definition} nodeKey={node.key} index={index} onChange={change} start={open} onClose={() => setOpen(undefined)} />}</div>;
}
export const gameSetting: SettingMaker = context => ({ icon: 'gamepad-2', name: translate('editor-bar', 'tabGame'), value: '', body: <GameCard {...context} /> });

/** The one minigame a scene plays (a draw has several, see below). */
const minigameOf = (stage: Stage): MinigameKey | null => { const game = stage['game']; return typeof game === 'string' && isMinigameKey(game) ? game : null; };

/** The buttons of the set-up window (minigame/buttons.tsx), so a line always says what its button says. */
export function gameButtons({ definition, node, index, stage, edit }: Pick<SettingContext, 'definition' | 'node' | 'index' | 'stage' | 'edit'>): SetUpButton[] | null {
  const game = minigameOf(stage); const settings = game ? parseMinigameSettings(game, stage['settings']) : null;
  return settings && !Array.isArray(stage['draw']) ? setUpButtons({ definition, nodeKey: node.key, index, stage, settings, edit }) : null;
}
/** The same game as it is when one has just added it. */
function standardGame(context: SettingContext): Stage { const card = chosenCard(context.stage); const game = context.stage['game'] as MinigameKey; const fresh = minigameStage(game, context.definition);
  return { ...(game === MAP_GAME && card ? withCard(minigameStage('majority', context.definition), card, context.definition) : fresh), key: context.stage.key }; }
/** Where the buttons of a game stand: the first one open, a map game's main ones as lines, all others behind More. */
export function gameSettings(context: SettingContext): { open: SetUpButton[]; lines: SettingView[]; more: SettingView[]; time: SetUpButton | undefined; points: SetUpButton | undefined } {
  const buttons = gameButtons(context); if (!buttons) return { open: [], lines: [], more: [], time: undefined, points: undefined };
  const map = context.kind === 'map'; const time = buttons.find(button => button.key === 'time'); const points = buttons.find(button => button.key === 'points'); const own = buttons.filter(button => !['time', 'points', 'text', 'teams'].includes(button.key));
  const open = own.slice(0, 1); if (own[1]?.key === 'mix') open.push(own[1]);
  const standard = standardGame(context); const before = gameButtons({ ...context, stage: standard, definition: updateStage(context.definition, context.node.key, context.index, () => standard) });
  const view = (button: SetUpButton): SettingView => ({ key: `game-${button.key}`, icon: button.icon, name: button.key === 'clue' ? t('theySee') : button.key === 'map' && map ? t('theMap') : button.name, value: button.missing ?? button.value, missing: button.missing, body: button.body,
    own: before?.find(entry => entry.key === button.key)?.value !== button.value });
  const rest = own.filter(button => !open.includes(button)); const behind = (button: SetUpButton) => !map || button.key === 'looks' || button.key === 'look' || button.key === 'also';
  return { open, lines: rest.filter(button => !behind(button)).map(view), more: rest.filter(behind).map(view), time, points };
}
/** The setting that matters most in this game: the first button of its window. */
export function OpenGameSettings(context: SettingContext) {
  const { stage, edit } = context; const m = useTexts('minigame-set-up'); const game = minigameOf(stage); const { open } = gameSettings(context);
  if (game && !parseMinigameSettings(game, stage['settings'])) return <p className="calm-problem" role="alert"><Icon name="triangle-alert" size={16} /><span>{m('misfit')}</span>
    <button type="button" className="calm-button ui-press" onClick={() => edit(current => { const copy = { ...current }; delete copy['settings']; return copy; }, 'reset')}>{m('standardSettings')}</button></p>;
  return <>{open.map(button => <Field key={button.key} group label={button.key === 'mix' ? '' : button.name}><div className="calm-game" data-button={button.key}>{button.missing && <p className="calm-problem"><Icon name="triangle-alert" size={16} /><span>{button.missing}</span></p>}{button.body}</div></Field>)}</>;
}
export const gameSettingsSetting: SettingMaker = context => ({ icon: 'sliders-horizontal', name: '', value: '', body: <OpenGameSettings {...context} /> });
export const gamePoints: SettingMaker = context => {
  if (context.kind === 'draw') return { icon: 'star', name: t('points'), value: (() => { const places = context.stage['places'] as Parameters<typeof placePoints>[0] | undefined; return places ? placePoints(places).slice(0, 3).map(entry => Number(entry) / 1000).join(', ') : '10, 6, 3'; })(),
    body: <div className="calm-game"><MinigameFields part="points" definition={context.definition} node={context.node} index={context.index} onChange={context.change} /></div> };
  const { points } = gameSettings(context); return points ? { icon: 'star', name: t('points'), value: points.value, body: <div className="calm-game">{points.body}</div> } : null;
};
export const gameTitle: SettingMaker = ({ stage, edit, readOnly }) => { const game = minigameOf(stage); const standard = game && !Array.isArray(stage['draw']) ? isStandardText(stage, game) : false; const own = game ? minigamePrompt(game) : '';
  return { icon: 'type', name: t('title'), value: standard ? own : String(stage.prompt ?? ''), words: true, body: <Field label={t('title')}><TextBox value={standard ? '' : String(stage.prompt ?? '')} placeholder={own} max={2000} readOnly={readOnly} placeholders
    onChange={value => edit(current => ({ ...current, prompt: value.trim() || !own ? value : own }), 'prompt')} /></Field> }; };
export const decideSetting: SettingMaker = context => { const teams = gameButtons(context)?.find(button => button.key === 'teams'); return teams ? { icon: 'users', name: t('teamDecides'), value: teams.value, body: <div className="calm-game">{teams.body}</div> } : null; };
/** 3-2-1 before the game, and whether everybody first says they are ready. */
export const gameCountdown: SettingMaker = ({ stage, edit, readOnly }) => { const now = Number(stage['countdownSeconds'] ?? MINIGAME_COUNTDOWN_MS / 1000); const explained = Boolean(stage['explain']);
  return { icon: 'timer', name: t('countdown'), value: now ? t('sec', { count: now }) : t('no'), own: now !== MINIGAME_COUNTDOWN_MS / 1000 || (stage['ready'] === false && !explained), body: <><NumberChips label={t('countdown')} presets={[0, 3, 5]} min={0} max={15} value={now} unit={t('unit')} name={value => value ? t('sec', { count: value }) : t('no')} readOnly={readOnly}
    onChange={value => edit(current => ({ ...current, countdownSeconds: value ?? 0 }), 'countdown')} />
    <SwitchLine label={translate('minigame-set-up', 'ready')} hint={translate('minigame-configuration', explained ? 'readyExplained' : 'readyHint')} readOnly={readOnly || explained} on={!explained && stage['ready'] !== false} onChange={on => edit(current => { const { ready: _ready, ...rest } = current; return (on ? rest : { ...rest, ready: false }) as Stage; }, 'ready')} /></> }; };
export const canChooseWhoPlays = (stage: Stage) => !(stage.kind === 'minigame' && (stage['game'] === 'draw-the-graph' || isSharedPrediction(String(stage['game']))));

// ---------- a draw ----------
type DrawEntry = { game: string; settings?: Record<string, unknown>; durationMs?: number | null };
const gameOf = (key: string): MinigameKey => mapPresetOf(key) ? MAP_GAME : key as MinigameKey;
function DrawRow({ card, name, number, removable, readOnly, onEdit, onOpen, onChange, onRemove }: { /** To the game's own scene. */ onOpen?: (() => void) | undefined; card: WallCard | null; name: string; number: number; removable: boolean; readOnly: boolean; onEdit?: (() => void) | undefined; onChange: () => void; onRemove: () => void }) {
  const d = useTexts('minigame-draw-fields');
  return <div className="calm-game-row"><button type="button" className="calm-game-pick ui-press" aria-haspopup="dialog" aria-label={`${d('gameN', { number })}: ${name}`} title={t('change')} onClick={onChange}>{card ? <GamePicture key={card.key} of={card.how} className="calm-game-picture" /> : <span className="calm-game-picture" aria-hidden="true" />}<b>{name}</b></button>
    {!readOnly && onEdit && <button type="button" className="calm-icon ui-press" aria-haspopup="dialog" aria-label={d('edit', { game: name })} title={d('edit', { game: name })} onClick={onEdit}><Icon name="pencil" size={17} /></button>}
    {onOpen && <button type="button" className="calm-icon ui-press" aria-label={t('toItsScene', { game: name })} title={t('toItsScene', { game: name })} onClick={onOpen}><Icon name="chevron-right" size={17} /></button>}
    {!readOnly && <button type="button" className="calm-icon ui-press" disabled={!removable} aria-label={d('remove', { game: name })} title={d('remove', { game: name })} onClick={onRemove}><Icon name="x" size={17} /></button>}</div>;
}
/** What is in a draw now, and how to change that. In this one scene (`draw`) each keeps its own settings; with routes every game is a scene of its own, set up there. A game is in a draw once. */
export function drawOf({ definition, node, stage, kind, change, edit }: Pick<SettingContext, 'definition' | 'node' | 'stage' | 'kind' | 'change' | 'edit'>) {
  const routes = kind === 'draw-routes'; const teams = (stage['play'] as { kind?: string } | undefined)?.kind === 'teams' || (definition['play'] as { kind?: string } | undefined)?.kind === 'teams';
  const options = routes ? optionsOf(node) : []; const draw = routes ? [] : (stage['draw'] as DrawEntry[] | undefined) ?? [];
  const target = (at: number) => definition.edges.find(edge => edge.from === node.key && edge.option === options[at]?.key)?.to; const targetStage = (at: number) => definition.nodes.find(entry => entry.key === target(at))?.stages[0];
  const games: (string | null)[] = routes ? options.map(option => drawGameOf(definition, node.key, option)) : draw.map(entry => entry.game);
  const cardAt = (at: number) => (routes ? targetStage(at)?.kind === 'minigame' ? chosenCard(targetStage(at)!) : undefined : chosenCard({ ...stage, ...draw[at], draw: undefined } as Stage)) ?? games[at] ?? null;
  // Pass the pencil is only played in teams; a draw with routes gives each game its own scene, with its own teams.
  const taken = (but?: number) => (key: string) => games.some((game, at) => at !== but && game === gameOf(key)) || (!routes && !teams && TEAM_ONLY_MINIGAMES.includes(gameOf(key)));
  const setDraw = (next: DrawEntry[], field: string) => edit(current => ({ ...current, draw: next, game: next[0]!.game }), field);
  const entry = (key: string): DrawEntry => { const preset = mapPresetOf(key); return { game: gameOf(key), ...(preset ? { settings: mapPresetSettings(preset) as Record<string, unknown> } : {}), durationMs: MINIGAMES[gameOf(key)].defaultSeconds * 1000 }; };
  const setGame = (next: Definition, option: string, key: string) => { const changed = withDrawGame(next, node.key, option, gameOf(key)); const to = changed.edges.find(edge => edge.from === node.key && edge.option === option)?.to; const preset = mapPresetOf(key); return preset && to ? updateStage(changed, to, 0, current => current['game'] === MAP_GAME ? { ...current, settings: mapPresetSettings(preset) } : current) : changed; };
  const pick = (at: number | 'new', key: string) => { if (at !== 'new' && cardAt(at) === key) return;
    if (!routes) { setDraw(at === 'new' ? [...draw, entry(key)] : draw.map((other, position) => position === at ? entry(key) : other), 'draw'); return; }
    if (at !== 'new') { change(setGame(definition, options[at]!.key, key), `${node.key}:draw-${options[at]!.key}`); return; }
    const option = uniqueKey('game', options.map(other => other.key)); const added = addDrawGames(setRouteOptions(definition, node.key, [...options, { key: option, label: gameName(gameOf(key)) }]), node.key); change(setGame(added.definition, option, key), undefined, added.keys); };
  const remove = (at: number) => routes ? change(setRouteOptions(definition, node.key, options.filter((_, position) => position !== at))) : setDraw(draw.filter((_, position) => position !== at), 'draw');
  return { routes, options, draw, games, target, cardAt, taken, setDraw, pick, remove };
}
export function DrawnGames(context: Pick<SettingContext, 'toScene' | 'definition' | 'node' | 'index' | 'stage' | 'kind' | 'change' | 'edit' | 'readOnly'>) {
  const { definition, node, index, stage, readOnly, toScene } = context; const { routes, options, draw, games, target, cardAt, taken, setDraw, pick, remove } = drawOf(context);
  const d = useTexts('minigame-draw-fields'); const [picking, setPicking] = useState<number | 'new'>(); const [editing, setEditing] = useState<number>();
  // One game of this scene is set up as if it were the scene; what changes goes back into its entry.
  const standIn = editing === undefined || routes ? undefined : { ...stage, game: draw[editing]!.game, settings: draw[editing]!.settings, durationMs: draw[editing]!.durationMs === undefined ? stage.durationMs : draw[editing]!.durationMs, draw: undefined } as Stage;
  return <div className="calm-games">{games.map((game, at) => { const card = cardAt(at); return <DrawRow key={routes ? options[at]!.key : game} number={at + 1} readOnly={readOnly} removable={games.length > 2} card={card ? wallCard(card) : null} name={card ? wallCard(card).name : options[at]?.label ?? ''}
      {...(routes ? { onOpen: target(at) ? () => toScene(target(at)!) : undefined } : { onEdit: () => setEditing(at) })} onChange={() => setPicking(at)} onRemove={() => remove(at)} />; })}
    {!readOnly && <button type="button" className="calm-add ui-press" aria-haspopup="dialog" aria-label={d('add')} title={d('add')} disabled={games.length >= 8} onClick={() => setPicking('new')}><Icon name="plus" size={18} /></button>}
    {picking !== undefined && <MinigameWallDialog without={taken(picking === 'new' ? undefined : picking)} onPick={key => { setPicking(undefined); pick(picking, key); }} onClose={() => setPicking(undefined)} />}
    {editing !== undefined && standIn && <MinigameSetUp definition={updateStage(definition, node.key, index, () => standIn)} nodeKey={node.key} index={index} start="set-up" inDraw={taken(editing)} onClose={() => setEditing(undefined)}
      onApply={next => setDraw(draw.map((other, at) => at !== editing ? other : { game: String(next['game']), ...(next['settings'] ? { settings: next['settings'] as Record<string, unknown> } : {}), ...(next.durationMs !== stage.durationMs || other.durationMs !== undefined ? { durationMs: next.durationMs } : {}) } as DrawEntry), `draw-${editing}`)} />}</div>;
}
export const drawGamesSetting: SettingMaker = context => { const name = t(context.kind === 'draw' ? 'gamesInIt' : 'gameScenes'); return { icon: 'dices', name, value: '', body: <Field group label={name}><DrawnGames {...context} /></Field> }; };
export const drawsSetting: SettingMaker = ({ stage, edit, kind, readOnly }) => { const ms = kind === 'draw-routes' ? stage.durationMs : null;
  return { icon: 'dices', name: t('itDraws'), value: ms ? t('afterSeconds', { count: ms / 1000 }) : t('whenYouPress'), body: kind === 'draw' ? <p className="calm-note">{t('drawsSelf')}</p> : <GoesBy label={t('itDraws')} press={t('whenYouPress')} seconds={ms ? ms / 1000 : null} readOnly={readOnly} onChange={next => edit(current => ({ ...current, durationMs: next === null ? null : next * 1000 }), 'timer')} /> }; };
/** When the host presses it, or by itself after some seconds. */
export function GoesBy({ label, press, seconds, onChange, readOnly, titled = false, standard = 10, timed }: { /** What the second choice is called, when it does not go on by itself. */ timed?: string | undefined; label: string; press: string; seconds: number | null; onChange: (seconds: number | null) => void; readOnly: boolean; titled?: boolean; standard?: number }) {
  return <><ChoiceRows titled={titled} label={label} value={seconds === null ? 'host' : 'timer'} readOnly={readOnly} choices={[{ value: 'host', label: press, icon: 'hand' }, { value: 'timer', label: timed ?? t('byItself'), icon: 'timer' }]} onChange={value => onChange(value === 'timer' ? standard : null)} />
    {seconds !== null && <NumberChips titled label={t('after')} presets={[5, 10, 30]} min={1} max={3600} unit={t('unit')} value={seconds} name={value => t('sec', { count: value })} readOnly={readOnly} onChange={value => onChange(value ?? standard)} />}</>;
}

// ---------- a duel ----------
type Contest = { kind: string; game?: string; settings?: Record<string, unknown> };
const contestOf = (stage: Stage) => (stage['contest'] as Contest | undefined) ?? { kind: 'host' };
const isPool = (stage: Stage) => contestOf(stage).game === 'eight-ball';
export function DuelCard({ stage, edit }: Pick<SettingContext, 'stage' | 'edit'>) {
  const f = useTexts('editor-fields'); const contest = contestOf(stage); const game = contest.kind === 'game' ? contest.game! : null;
  return <div className="calm-card"><span className="calm-card-picture is-symbol" aria-hidden="true"><Icon name={game ? 'gamepad-2' : 'swords'} size={26} /></span><span className="calm-card-text"><b>{game ? gameName(game) : f('contestInRoom')}</b></span>
    <DuelFields part="contest" stage={stage} onChange={(next, field) => edit(() => next, field)} /></div>;
}
export const contestSetting: SettingMaker = context => ({ icon: 'swords', name: t('duel'), value: '', body: <DuelCard {...context} /> });
export function Battlers({ stage, edit, readOnly, addTeams, definition, node, index, titled = true }: SettingContext & { titled?: boolean }) {
  const pool = useTexts('hosted-pool'); const teams = isPool(stage); const chosen = String(stage['pick'] ?? 'random'); const incoming = definition.edges.filter(edge => edge.to === node.key); const makes = (key: string) => definition.nodes.find(entry => entry.key === key)?.stages.some(part => part.kind === 'teams');
  const ready = node.stages.slice(0, index).some(part => part.kind === 'teams') || (node.key !== definition.startNodeKey && incoming.length > 0 && incoming.every(edge => makes(edge.from)));
  return <><ChoiceRows titled={titled} label={t('whoBattles')} value={chosen} readOnly={readOnly} choices={[{ value: 'random', label: t('twoRandom'), icon: 'shuffle' }, { value: 'host', label: t('youPick'), icon: 'hand' }, ...(teams ? [{ value: 'teams', label: pool('teams'), icon: 'users' as const }] : [])]} onChange={pick => edit(current => ({ ...current, pick }), 'pick')} />
    {teams && chosen === 'teams' && (ready ? <p className="calm-note">{pool('teamsReady')}</p> : !readOnly && <button type="button" className="calm-button ui-press" onClick={() => addTeams(stage)}><Icon name="plus" size={16} />{pool('addTeams')}</button>)}</>;
}
export const battlersSetting: SettingMaker = context => ({ icon: 'users', name: t('whoBattles'), value: '', body: <Battlers {...context} /> });
export const contestRules: SettingMaker = ({ stage, edit }) => { const contest = contestOf(stage); if (contest.kind !== 'game') return null; const standard = HEAD_TO_HEAD_DEFAULTS[contest.game as keyof typeof HEAD_TO_HEAD_DEFAULTS] as object | undefined; const settings = { ...standard, ...contest.settings };
  const own = JSON.stringify(settings) !== JSON.stringify({ ...standard }) || stage['ready'] !== true || stage['matchSeconds'] !== undefined; const change = (next: Stage, field: string) => edit(() => next, field);
  return { icon: 'sliders-horizontal', name: t('rules'), value: t(own ? 'ownRules' : 'standard'), own, body: isPool(stage) ? <PoolConfiguration only stage={stage} onChange={change} /> : <DuelFields part="rules" stage={stage} onChange={change} /> }; };

// ---------- the wheel ----------
type WheelNote = 'host' | 'round' | 'once' | 'never';
const noteOf = (stage: Stage) => ((stage['spin'] as { note?: WheelNote } | undefined)?.note ?? 'host');
const NOTES = { host: 'noteHost', round: 'noteRound', once: 'noteOnce', never: 'noteNever' } as const;
export function AfterSpin({ stage, edit, readOnly, titled = false, label = t('afterSpin') }: Pick<SettingContext, 'stage' | 'edit' | 'readOnly'> & { titled?: boolean; label?: string }) {
  return <ChoiceRows titled={titled} label={label} value={noteOf(stage)} readOnly={readOnly} choices={([['host', 'hand'], ['round', 'flag'], ['once', 'arrow-right'], ['never', 'eye-off']] as const).map(([value, icon]) => ({ value, icon, label: t(NOTES[value]) }))}
    onChange={note => edit(current => { const { note: _old, ...rest } = current['spin'] as { wheel: string; note?: string }; return { ...current, spin: note === 'host' ? rest : { ...rest, note } }; }, 'spin')} />;
}
/** The slices of the wheel this scene spins. The wheel is the game's, so a change here is there too. */
export function WheelSlices({ definition, stage, change, edit, readOnly, titled = true }: Pick<SettingContext, 'definition' | 'stage' | 'change' | 'edit' | 'readOnly'> & { titled?: boolean }) {
  const s = useTexts('editor-settings'); const p = useTexts('scene-panel'); const wheels = wheelsOf(definition); const wheel = wheels.find(entry => entry.key === (stage['spin'] as { wheel?: string } | undefined)?.wheel);
  if (!wheel) return <p className="calm-problem"><Icon name="triangle-alert" size={16} /><span>{s('wheelMissing')}</span></p>;
  const set = (entries: typeof wheel.entries, field: string) => change(withWheels(definition, wheels.map(entry => entry.key === wheel.key ? { ...entry, entries } : entry)), `wheel:${wheel.key}:${field}`); const colours = wheel.colors ?? resolveTheme(layerOf(definition, { kind: 'game' }).theme).colors.answers;
  return <>{wheels.length > 1 && <Field label={p('whichWheel')}><Dropdown value={wheel.key} onChange={key => edit(current => ({ ...current, spin: { ...(current['spin'] as object), wheel: key } }), 'spin')} options={wheels.map(entry => ({ value: entry.key, label: p('wheelSlices', { wheel: entry.title || s('thisWheel'), count: entry.entries.length }) }))} /></Field>}
    <RowList titled={titled} label={t('onTheWheel')} max={40} min={2} maxLength={80} readOnly={readOnly} rows={wheel.entries.map((entry, at) => ({ key: entry.key, value: entry.label, tile: '', colour: colours[at % colours.length] }))}
      words={{ field: number => s('entryOf', { number, wheel: wheel.title }), remove: number => s('removeEntry', { number, wheel: wheel.title }), move: number => p('moveSlice', { number }), add: p('addSlice') }}
      onType={(key, label) => set(wheel.entries.map(entry => entry.key === key ? { ...entry, label } : entry), `entry-${key}`)} onRemove={key => set(wheel.entries.filter(entry => entry.key !== key), 'entries')} onMove={(key, to) => set(moved(wheel.entries, key, to), 'entries')}
      onAdd={() => set([...wheel.entries, { key: uniqueKey('entry', wheel.entries.map(entry => entry.key)), label: '' }], 'entries')} /></>;
}
export const slicesSetting: SettingMaker = context => ({ icon: 'ferris-wheel', name: t('onTheWheel'), value: '', body: <WheelSlices {...context} /> });
export const afterSpinSetting: SettingMaker = context => ({ icon: 'sparkles', name: t('afterSpin'), value: t(NOTES[noteOf(context.stage)]), body: <AfterSpin {...context} /> });
function WheelLook({ definition, stage }: SettingContext) { const p = useTexts('scene-panel'); const [testing, setTesting] = useState(false); const wheel = wheelsOf(definition).find(entry => entry.key === (stage['spin'] as { wheel?: string } | undefined)?.wheel);
  return <><p className="calm-note">{p('wheelsLive')}</p>{wheel && <button type="button" className="calm-button ui-press" onClick={() => setTesting(true)}><Icon name="play" size={16} />{p('testSpin')}</button>}{testing && wheel && <WheelTest definition={definition} wheel={wheel} onClose={() => setTesting(false)} />}</>; }
export const wheelLookSetting: SettingMaker = context => ({ icon: 'palette', name: t('wheelLook'), value: t('inSettings'), body: <WheelLook {...context} /> });
/** One of the game's wheels on any other scene, spun by the host. */
export const sceneWheel: SettingMaker = ({ definition, stage, edit, readOnly }) => { const wheels = wheelsOf(definition); if (!wheels.length) return null; const now = (stage['spin'] as { wheel?: string } | undefined)?.wheel; const s = (key: TextKeyOf<'editor-settings'>) => translate('editor-settings', key);
  return { icon: 'ferris-wheel', name: t('wheel'), value: wheels.find(wheel => wheel.key === now)?.title || t(now ? 'yes' : 'none'), body: <>
    <ChoiceRows label={t('wheel')} value={now ?? 'none'} readOnly={readOnly} choices={[{ value: 'none', label: t('none'), icon: 'ban' }, ...wheels.map(wheel => ({ value: wheel.key, label: wheel.title || s('thisWheel'), icon: 'ferris-wheel' as IconName }))]} onChange={key => edit(current => { const copy = { ...current }; if (key === 'none') delete copy['spin']; else copy['spin'] = { wheel: key }; return copy; }, 'spin')} />
    {now && <AfterSpin titled stage={stage} edit={edit} readOnly={readOnly} />}
    <SwitchLine label={s('wheelClear')} on={Boolean(stage['wheelClear'])} readOnly={readOnly} onChange={on => edit(current => { const copy = { ...current }; if (on) copy['wheelClear'] = true; else delete copy['wheelClear']; return copy; }, 'wheel-clear')} /></> }; };

// ---------- the quiz board ----------
export const setBoardOf = (edit: SettingContext['edit']) => (board: QuizBoard, field: string) => edit(current => ({ ...current, board }), `board-${field}`);
/** The big window of page 70, opened from a button; `play` is its own Who plays. */
export function BoardWindow({ context, startAt, onClose, play }: { context: SettingContext; startAt?: string | undefined; onClose: () => void; play: ReactNode }) {
  const board = boardOf(context.stage); return board && <QuizBoardWindow definition={context.definition} node={context.node} index={context.index} board={board} readOnly={context.readOnly} onBoard={setBoardOf(context.edit)} playFields={play} startAt={startAt} onClose={onClose} tryIt={context.tryIt} />;
}
export function Categories({ stage, edit, readOnly, titled = true }: Pick<SettingContext, 'stage' | 'edit' | 'readOnly'> & { titled?: boolean }) {
  const board = boardOf(stage)!; const set = setBoardOf(edit);
  return <RowList titled={titled} label={q('categories')} max={8} min={1} maxLength={40} readOnly={readOnly} rows={board.categories.map((category, at) => ({ key: String(at), value: category.name, placeholder: translate('editor-model', 'categoryN', { number: at + 1 }) }))}
    words={{ field: number => q('categoryName', { number }), remove: number => t('removeCategory', { number }), add: q('addCategory') }} onType={(key, name) => set(withName(board, Number(key), name), `category-${key}`)}
    onRemove={key => set(removeCategory(board, Number(key)), 'categories')} onAdd={() => set(addCategory(board, translate('editor-model', 'categoryN', { number: board.categories.length + 1 })), 'categories')} />;
}
function BoardFill({ context, play }: { context: SettingContext; play: ReactNode }) {
  const [at, setAt] = useState<string | null>(null); const spots = useContext(BoardSpotContext); const board = boardOf(context.stage);
  if (!board) return <p className="calm-problem" role="alert">{q('broken')}</p>;
  return <><button type="button" className="calm-main ui-press" aria-haspopup="dialog" onClick={() => setAt('')}><Icon name="pencil" size={18} />{q(context.readOnly ? 'seeBoard' : 'fillBoard')}</button><p className="calm-or">{q('orClick')}</p>
    <Categories {...context} /><BoardNotes board={board} onLast={() => setAt('last')} onPick={context.phone || !spots ? () => setAt('') : place => spots.pick({ place, answer: false, focus: true })} />{at !== null && <BoardWindow context={context} play={play} startAt={at || undefined} onClose={() => setAt(null)} />}</>;
}
export const fillSetting = (play: (context: SettingContext) => ReactNode): SettingMaker => context => ({ icon: 'layout-grid', name: q('fillBoard'), value: '', body: <BoardFill context={context} play={play(context)} /> });
export function BoardPoints({ stage, edit }: Pick<SettingContext, 'stage' | 'edit'>) { const board = boardOf(stage)!;
  return <div className="qbe-table" role="group" aria-label={q('points')}><b>{q('points')}</b><span>{q('right')}</span><span>{q('wrong')}</span>{board.rows.map((_, row) => <div key={row} className="qbe-table-row"><span>{q('rowN', { number: row + 1 })}</span><RowPoints board={board} row={row} onChange={setBoardOf(edit)} /></div>)}</div>; }
export const rowPointsSetting: SettingMaker = context => { const rows = boardOf(context.stage)?.rows; if (!rows) return null; const right = rows.map(row => row.right);
  return { icon: 'star', name: t('pointsPerRow'), value: right.length === 1 ? String(right[0]) : t('fromTo', { from: right[0]!, to: right.at(-1)! }), own: rows.some(row => wrongPoints(row) !== row.right), body: <BoardPoints {...context} /> }; };
export const answeringSetting: SettingMaker = ({ stage, edit }) => { const board = boardOf(stage); return board && { icon: 'bell-ring', name: t('answering'), value: t(board.answering === 'everybody' ? 'everybodyAnswers' : 'firstToBuzz'), body: <AnsweringSwitch board={board} onChange={setBoardOf(edit)} /> }; };
export const answerTimeSetting: SettingMaker = ({ stage, edit, readOnly }) => { const board = boardOf(stage); if (!board) return null; const now = answerSecondsOf(board); const standard = answerSecondsOf(withSeconds(board, null));
  return { icon: 'timer', name: q('answerTime'), value: secondsText(board, translate.bind(null, 'quiz-board-editor') as Parameters<typeof secondsText>[1]), body: <NumberChips label={q('answerTime')} presets={[5, 10, 20]} none={t('noLimit')} min={1} max={120} unit={t('unit')} value={now || null} name={value => t('sec', { count: value })} lines={[3, 2]} readOnly={readOnly}
    onChange={value => setBoardOf(edit)(withSeconds(board, (value ?? 0) === standard ? null : value ?? 0), 'answer-time')} /> }; };
export const powersSetting: SettingMaker = ({ stage, edit }) => { const board = boardOf(stage); return board && { icon: 'gift', name: q('powers'), value: powersText(board, translate.bind(null, 'quiz-board-editor') as Parameters<typeof powersText>[1]), body: <PowerFields board={board} onChange={setBoardOf(edit)} /> }; };
function LastQuestion({ context, play }: { context: SettingContext; play: ReactNode }) { const [open, setOpen] = useState(false); const board = boardOf(context.stage)!; const on = lastIsOn(board);
  return <><div className="calm-switch"><span className="calm-row-text"><span>{q('last')}</span></span><LastSwitch board={board} onChange={(next, field) => { setBoardOf(context.edit)(next, field); if (lastIsOn(next) && boardNotes(next).emptyLast) setOpen(true); }} /></div><p className="calm-note">{q('lastHint')}</p>
    {on && <button type="button" className="calm-button ui-press" aria-haspopup="dialog" onClick={() => setOpen(true)}><Icon name="pencil" size={16} />{t('fillLast')}</button>}{open && <BoardWindow context={context} play={play} startAt="last" onClose={() => setOpen(false)} />}</>; }
export const lastQuestionSetting = (play: (context: SettingContext) => ReactNode): SettingMaker => context => { const board = boardOf(context.stage); return board && { icon: 'flag', name: q('last'), value: t(lastIsOn(board) ? 'on' : 'off'), body: <LastQuestion context={context} play={play(context)} /> }; };
