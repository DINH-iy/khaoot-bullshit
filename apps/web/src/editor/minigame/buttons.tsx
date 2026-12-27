import type { ReactNode } from 'react';
import { BRICK_MAX_SECONDS, brickMap, difficultiesOf, difficultyOf, DOT_COUNT_MAX, DOT_RANDOM_MAX, DOT_RANDOM_MIN, DOT_VIEW_MAX_SECONDS, DOT_VIEW_MIN_SECONDS, DRAW_IDEAS, GEO_ASKS, GEO_RULES, geoNoBorders, geoRounds, geoRule, isSharedPrediction, isStepMinigame, MINIGAME_COUNTDOWN_MS, MINIGAMES, minigameScoring, placePoints, PlacesSchema, ROULETTE_BET_FLOOR, TAP_PLAYS,
  type GeoCount, type GeoSettings, type MinigameKey, type MinigameSettings, type NumberChoice } from '@party/contracts';
import { translate, type TextKeyOf } from '../../i18n/texts.js';
import { LANGUAGES, type Language } from '../../i18n/language.js';
import { BrickMapFields } from '../../minigames/brick-rally/map-fields.js';
import { TogetherFields, TogetherIdeas } from '../../minigames/draw-together/editor-fields.js';
import { say as together } from '../../minigames/draw-together/words.js';
import { GeoEditorFields } from '../../minigames/where-in-the-world/editor-fields.js';
import { GeoMapFields } from '../../minigames/where-in-the-world/editor-map.js';
import { GeoPlayRules } from '../../minigames/where-in-the-world/editor-rules.js';
import { StepperRow } from '../../ui/stepper-row.js';
import { SwitchRow } from '../../ui/switch-row.js';
import { GameSymbol } from '../../presentation/game-symbol.js';
import { Icon, type IconName } from '../controls/icons.js';
import { mapPresetFor, mapPresetOf } from '../controls/map-presets.js';
import { DifficultyField } from '../scene/fields/difficulty-field.js';
import { GraphFields } from '../scene/fields/graph-fields.js';
import { HangmanFields, minigameInTeams, MinigameFields, RevealEasingField, TeamDecideFields, UndercoverFields } from '../scene/fields/minigame-fields.js';
import { NumberChoiceFields } from '../scene/fields/number-choice-fields.js';
import { SpeedRunCourseFields } from '../scene/fields/speed-run-course.js';
import { minigamePrompt, type Definition, type Stage } from '../model.js';
import { Doors, Hearts, Podium, RangeSlider, Tiles } from './controls.js';

// The buttons under the two screens (canvas page 67): one per setting, with what is chosen now, and the setting itself.
// The order and the names are the table in docs/design/redesign/prompts/choose-and-set-up.md. A setting that is not in that
// table is behind the button it belongs to, so nothing that can be set is ever missing.

const t = (key: TextKeyOf<'minigame-set-up'>, values?: Record<string, string | number>) => translate('minigame-set-up', key, values);
const f = (key: TextKeyOf<'editor-fields'>, values?: Record<string, string | number>) => translate('editor-fields', key, values);
const g = (key: TextKeyOf<'where-in-the-world'>, values?: Record<string, string | number>) => translate('where-in-the-world', key, values);
export interface SetUpButton { key: string; icon: IconName; name: string; value: string; /** What does not work yet, in words. */ missing?: string | undefined; body: ReactNode }
export interface SetUpContext {
  definition: Definition; nodeKey: string; index: number; stage: Stage; settings: MinigameSettings;
  edit: (change: (current: Stage) => Stage, field: string) => void;
  /** Draw the graph: importing data, and the graphs this game already has. */ graphSource?: ReactNode;
}
type Of<K extends MinigameKey> = MinigameSettings<K>;
const seconds = (value: number) => t('seconds', { count: value });
const onOff = (on: boolean) => t(on ? 'on' : 'off'); const yesNo = (on: boolean) => t(on ? 'yes' : 'no');
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const numberText = (value: NumberChoice | undefined, standard: string, unit = '') => !value ? standard : value.mode === 'exact' ? `${value.value}${unit}` : t('range', { from: value.min, to: `${value.max}${unit}` });
const language = (code: string | undefined) => f(({ nl: 'langNl', de: 'langDe', ro: 'langRo' } as const)[code as 'nl'] ?? 'langEn');

/** What the points button says. */
function pointsText(stage: Stage, game: MinigameKey, settings: MinigameSettings): string {
  if (game === 'red-or-black-roulette') return t('realOdds');
  if (game === 'draw-together') return t('pointsN', { count: (settings as Of<'draw-together'>).points.gotIt });
  if (game === 'where-in-the-world' || MINIGAMES[game].closeness) { const scoring = minigameScoring(game, stage['scoring'], stage['settings']); const kind = scoring?.kind ?? (game === 'where-in-the-world' ? 'halve' : null);
    if (kind) return t(kind === 'within' ? 'closeEnough' : kind === 'halve' ? 'closerIsMore' : 'furtherIsLess'); }
  const places = PlacesSchema.safeParse(stage['places'] ?? { kind: 'list', pointsMilli: stage['placementMilli'] ?? ['10000', '6000', '3000'] }); if (!places.success) return '';
  const list = placePoints(places.data).map(milli => String(Number(milli) / 1000));
  if (isSharedPrediction(game) || game === 'majority') return t('ifRight', { points: list[0] ?? '0' });
  return list.slice(0, 3).join(', ') + (list.length > 3 ? '…' : '');
}
/** The scene's text is the game's own, in whatever language it was made. */
export const isStandardText = (stage: Stage, game: MinigameKey) => !stage.prompt?.trim() || (Object.keys(LANGUAGES) as Language[]).some(code => stage.prompt === minigamePrompt(game, code));

const DIFFICULTY_AT: Partial<Record<MinigameKey, string>> = { 'clap-beat': 'beat', 'speed-run': 'course', 'brick-rally': 'lives', 'stop-clock': 'visible', 'count-the-dots': 'dots', hangman: 'words' };
/** Where the time, the text and the points go in a game without a button of their own for them. */
const TIME_AT: Partial<Record<MinigameKey, string>> = { reaction: 'wait', 'tap-race': 'race', 'clap-beat': 'beat', 'stop-clock': 'target', 'perfect-circle': 'circle', 'relay-drawing': 'turn', 'draw-together': 'drawing', undercover: 'turn' };
const POINTS_AT: Partial<Record<MinigameKey, string>> = { bus: 'sips', undercover: 'undercovers' };

/** What a button holds next to its own setting, closed until it is wanted. */
function Extra({ title, children }: { title: string; children: ReactNode }) {
  return <details className="setup-details"><summary>{title}<Icon name="chevron-down" size={16} /></summary><div className="setup-details-body">{children}</div></details>;
}

export function setUpButtons(context: SetUpContext): SetUpButton[] {
  const { definition, nodeKey, index, stage, edit } = context; const game = stage['game'] as MinigameKey; const node = definition.nodes.find(entry => entry.key === nodeKey)!;
  const set = (settings: MinigameSettings, field: string) => edit(current => ({ ...current, settings }), field);
  const standardSeconds = MINIGAMES[game].defaultSeconds; const own = typeof stage.durationMs === 'number' ? Math.round(stage.durationMs / 1000) : null;
  const difficulty = difficultiesOf(game, context.settings).length ? <div className="setup-level"><DifficultyField game={game} settings={context.settings} onSettings={set} /></div> : null; const level = difficultyOf(game, context.settings);
  const levelName = level ? translate('difficulty', level) : t('own');

  const time = <>
    {/* Draw together's steps have their own times. */}
    {game !== 'draw-together' && <StepperRow label={game === 'count-the-dots' ? translate('editor-inspector', 'dotGuessTime') : t('timeToPlay')} unit={f('sec')} min={1} max={game === 'brick-rally' ? BRICK_MAX_SECONDS : 3600} step={5} value={own ?? standardSeconds}
      onChange={value => edit(current => ({ ...current, durationMs: Math.round(clamp(value, 1, 3600)) * 1000 }), 'timer')} />}
    <StepperRow label={t('countdown')} unit={f('sec')} min={0} max={15} value={Number(stage['countdownSeconds'] ?? MINIGAME_COUNTDOWN_MS / 1000)} onChange={value => edit(current => ({ ...current, countdownSeconds: Math.round(clamp(value, 0, 15)) }), 'countdown')} />
    <SwitchRow label={t('ready')} hint={translate('minigame-configuration', stage['explain'] ? 'readyExplained' : 'readyHint')} disabled={Boolean(stage['explain'])} on={!stage['explain'] && stage['ready'] !== false}
      onChange={on => edit(current => { const { ready: _ready, ...rest } = current; return (on ? rest : { ...rest, ready: false }) as Stage; }, 'ready')} />
  </>;
  const standard = isStandardText(stage, game);
  const text = <label className="setup-text">{t('question')}<textarea rows={2} maxLength={2000} value={standard ? '' : stage.prompt} placeholder={minigamePrompt(game)}
    onChange={event => { const prompt = event.currentTarget.value; edit(current => ({ ...current, prompt: prompt.trim() ? prompt : minigamePrompt(game) }), 'prompt'); }} /><span className="setup-hint">{t('textHint')}</span></label>;
  const byPlace = !isSharedPrediction(game) && game !== 'draw-together' && !minigameScoring(game, stage['scoring']) && game !== 'where-in-the-world';
  const points = game === 'lucky-doors' ? null : <>{byPlace && <Podium places={stage['places'] ?? { kind: 'list', pointsMilli: stage['placementMilli'] ?? ['10000', '6000', '3000'] }} />}
    <MinigameFields part="points" definition={definition} node={node} index={index} onChange={next => { const changed = next.nodes.find(entry => entry.key === nodeKey)?.stages[index]; if (changed) edit(() => changed, 'points'); }} /></>;

  const button = (key: string, icon: IconName, value: string, body: ReactNode, missing?: string): SetUpButton => ({ key, icon, name: t(`b.${key}` as TextKeyOf<'minigame-set-up'>), value, body, ...(missing ? { missing } : {}) });
  const last = (keys: string): SetUpButton[] => [...keys].map(key => key === 't' ? button('time', 'timer', seconds(own ?? standardSeconds), time) : key === 'p' ? button('points', 'star', pointsText(stage, game, context.settings), points) : button('text', 'type', t(standard ? 'standard' : 'own'), text));
  const list = ((): SetUpButton[] => { switch (game) {
    case 'reaction': { const value = context.settings as Of<'reaction'>; return [button('wait', 'timer', t('fromTo', { from: value.minWaitMs / 1000, to: value.maxWaitMs / 1000 }), <RangeSlider label={t('howLongWait')} fromLabel={f('earliest')} toLabel={f('latest')} unit={f('sec')} from={value.minWaitMs / 1000} to={value.maxWaitMs / 1000} low={[1, 10]} high={[1, 15]} step={0.5}
      onChange={(from, to) => set({ ...value, minWaitMs: Math.round(from * 1000), maxWaitMs: Math.round(to * 1000) }, 'wait')} />), ...last('px')]; }
    case 'tap-race': { const value = context.settings as Of<'tap-race'>; return [button('race', 'timer', seconds(value.seconds), <StepperRow label={t('howLongTap')} unit={f('sec')} min={3} max={60} value={value.seconds} onChange={next => set({ seconds: Math.round(clamp(next, 3, 60)) }, 'seconds')} />), ...last('px')]; }
    case 'clap-beat': return [button('beat', 'drum', levelName, null), ...last('px')];
    case 'speed-run': { const value = context.settings as Of<'speed-run'>;
      // Only what is set is kept: the built-in course and straight arrows are the defaults.
      const next = (course: string[] | undefined, scrambled: boolean, maze: boolean) => ({ ...(course ? { course } : {}), ...(scrambled ? { scrambled: true } : {}), ...(maze ? { maze: true } : {}) });
      return [button('course', 'route', t(value.maze ? 'newMaze' : value.course ? 'own' : 'builtIn'), <>
        <SwitchRow label={translate('difficulty', 'maze')} hint={translate('difficulty', 'mazeHint')} on={value.maze === true} onChange={on => set(next(value.course, value.scrambled === true, on), 'maze')} />
        {!value.maze && <SpeedRunCourseFields course={value.course} onChange={course => set(next(course, value.scrambled === true, false), 'course')} />}</>),
      button('arrows', 'move', t(value.scrambled ? 'mixed' : 'normal'), <SwitchRow label={translate('scene-panel', 'scrambledArrows')} hint={translate('scene-panel', 'scrambledArrowsHint')} on={value.scrambled === true} onChange={on => set(next(value.course, on, value.maze === true), 'scrambled')} />), ...last('tpx')]; }
    case 'brick-rally': { const value = context.settings as Of<'brick-rally'>; const bricks = brickMap(value).join('').replace(/[. ]/g, '').length;
      return [button('lives', 'heart', value.lives === undefined ? t('noLimit') : String(value.lives), <Hearts value={value.lives} onChange={lives => { const { lives: _lives, ...rest } = value; set((lives === undefined ? rest : { ...rest, lives }) as MinigameSettings, 'brick-lives'); }} />),
        button('bricks', 'brick-wall', value.map ? t('bricksN', { count: bricks }) : translate('brick-rally', value.preset ?? 'steps'), <BrickMapFields card settings={value} onChange={next => set(next, 'brick-map')} />), ...last('tpx')]; }
    case 'stop-clock': { const value = context.settings as Of<'stop-clock'>; const half = (next: number, min: number) => Math.round(clamp(next, min, 60) * 1000);
      return [button('target', 'target', seconds(value.targetMs / 1000), <StepperRow label={t('b.target')} unit={f('sec')} min={2} max={60} step={0.5} value={value.targetMs / 1000} onChange={next => set({ ...value, targetMs: half(next, 2) }, 'target')} />),
        button('visible', 'eye-off', seconds(value.visibleMs / 1000), <StepperRow label={t('b.visible')} unit={f('sec')} min={0} max={60} step={0.5} value={value.visibleMs / 1000} onChange={next => set({ ...value, visibleMs: half(next, 0) }, 'visible')} />), ...last('px')]; }
    case 'cut-the-line': { const value = context.settings as Of<'cut-the-line'>; return [button('cut', 'scissors', numberText(value.target, t('surprise'), '%'), <NumberChoiceFields label={translate('minigame-number-settings', 'target')} value={value.target} min={0} max={100} initial={37} range={[25, 75]} onChange={target => set(target ? { target } : {}, 'cut-target')} />), ...last('tpx')]; }
    case 'match-the-angle': { const scoring = minigameScoring(game, stage['scoring'], stage['settings']); return [{ ...button('who', 'star', scoring ? pointsText(stage, game, context.settings) : t('theClosest'), points) }, ...last('tx')]; }
    case 'count-the-dots': { const value = context.settings as Of<'count-the-dots'>; return [
      button('dots', 'circle-dot', numberText(value.count, t('range', { from: DOT_RANDOM_MIN, to: DOT_RANDOM_MAX })), <NumberChoiceFields label={translate('minigame-number-settings', 'count')} value={value.count} min={1} max={DOT_COUNT_MAX} initial={20} range={[DOT_RANDOM_MIN, DOT_RANDOM_MAX]} onChange={count => set({ ...value, count }, 'dot-count')} />),
      button('view', 'eye', seconds(value.viewSeconds), <><StepperRow label={f('dotViewTime')} unit={f('sec')} min={DOT_VIEW_MIN_SECONDS} max={DOT_VIEW_MAX_SECONDS} value={value.viewSeconds} onChange={next => set({ ...value, viewSeconds: Math.round(clamp(next, DOT_VIEW_MIN_SECONDS, DOT_VIEW_MAX_SECONDS)) }, 'dot-view-time')} /><RevealEasingField settings={value} onChange={set} /></>),
      button('overlap', 'layers', yesNo(value.allowOverlap === true), <SwitchRow label={translate('minigame-number-settings', 'overlap')} on={value.allowOverlap === true} onChange={allowOverlap => set({ ...value, allowOverlap }, 'dot-overlap')} />), ...last('tpx')]; }
    case 'perfect-circle': { const value = context.settings as Of<'perfect-circle'>; return [button('circle', 'timer', seconds(value.seconds), <StepperRow label={t('howLongDraw')} unit={f('sec')} min={3} max={30} value={value.seconds} onChange={next => set({ seconds: Math.round(clamp(next, 3, 30)) }, 'seconds')} />), ...last('px')]; }
    case 'draw-the-graph': { const value = context.settings as Of<'draw-the-graph'>; const stored = stage['settings'] as Of<'draw-the-graph'> | undefined;
      return [button('graph', 'chart-line', stored?.graph ? stored.graph.yLabel || t('own') : t('example'), <>{context.graphSource}<GraphFields graph={stored?.graph} onChange={graph => edit(current => ({ ...current, settings: { ...(current['settings'] as Of<'draw-the-graph'> | undefined), graph } }), 'graph-data')} /></>),
        button('easing', 'sparkles', f(value.revealEasing ?? 'ease-in-out'), <RevealEasingField settings={value} onChange={set} />), ...last('tpx')]; }
    case 'relay-drawing': { const value = context.settings as Of<'relay-drawing'>; return [
      button('turn', 'timer', seconds(value.secondsPerTurn), <StepperRow label={f('perTurn')} unit={f('sec')} min={5} max={60} value={value.secondsPerTurn} onChange={next => set({ ...value, secondsPerTurn: Math.round(clamp(next, 5, 60)) }, 'turn')} />),
      button('voting', 'vote', seconds(value.voteSeconds), <StepperRow label={f('toVote')} unit={f('sec')} min={10} max={120} step={5} value={value.voteSeconds} onChange={next => set({ ...value, voteSeconds: Math.round(clamp(next, 10, 120)) }, 'vote')} />),
      button('animation', 'clapperboard', onOff(value.animation === true), <SwitchRow label={translate('animation-relay', 'settings')} hint={value.animation ? translate('animation-relay', 'settingsHint') : f('relayHint')} on={value.animation === true} onChange={animation => set({ ...value, animation }, 'animation')} />), ...last('px')]; }
    case 'draw-together': { const value = context.settings as Of<'draw-together'>; const paper = value.way === 'paper'; const ideas = value.ideas?.length ?? 0; const all = ideas + (value.fill !== false ? DRAW_IDEAS[value.wordLanguage ?? 'en'].length : 0);
      return [button('paper', 'grid-3x3', t(paper ? 'onePaper' : 'ownPaper'), <Tiles label={together('set.way')} value={value.way} tiles={[{ value: 'paper', label: t('onePaper'), picture: <span className="setup-paper"><i /><i /><i /><i /></span> }, { value: 'each', label: t('ownPaper'), picture: <span className="setup-papers"><i /><i /><i /></span> }]}
        onChange={way => set({ ...value, way, ...(way === 'each' ? { linesUp: false } : {}) }, 'together-way')} />),
      button('sees', 'eye', paper ? together(`set.${value.sees}`) : t('ownPaper'), <TogetherFields only="sees" settings={value} onChange={set} />), button('moves', 'clapperboard', yesNo(value.moving), <TogetherFields only="moving" settings={value} onChange={set} />),
      button('scenes', 'gallery-horizontal-end', String(paper ? value.scenes : 1), paper ? <TogetherFields only="scenes" settings={value} onChange={set} /> : <p className="setup-hint">{t('oneScene')}</p>),
      button('ideas', 'lightbulb', t('ideasN', { count: all }), <><TogetherFields only="choices" settings={value} onChange={set} /><TogetherIdeas settings={value} onChange={set} />{text}</>, all < value.choices ? t('needIdeas', { count: value.choices }) : undefined),
      button('drawing', 'timer', seconds(value.drawSeconds), <TogetherFields only="drawing" settings={value} onChange={set} />), ...last('p')]; }
    case 'lucky-doors': { const value = context.settings as Of<'lucky-doors'>; return [button('doors', 'door-open', String(value.doorsMilli.length), <Doors doors={value.doorsMilli} onChange={(doorsMilli, field) => set({ ...value, doorsMilli }, field)} />),
      button('mix', 'shuffle', t(value.order === 'fixed' ? 'asListed' : 'everyTime'), <SwitchRow label={t('mixDoors')} hint={t(value.order === 'fixed' ? 'mixOffHint' : 'mixHint')} on={value.order !== 'fixed'} onChange={on => { const { order: _order, ...rest } = value; set(on ? rest : { ...rest, order: 'fixed' }, 'order'); }} />), ...last('tx')]; }
    case 'majority': return last('ptx');
    case 'heads-or-tails': { const value = context.settings as Of<'heads-or-tails'>; return [button('coin', 'coins', t(value.flip === 'host' ? 'youFlip' : 'itself'), <Tiles label={f('coinFlip')} value={value.flip ?? 'auto'} tiles={[{ value: 'auto', label: t('itself'), icon: 'sparkles', hint: f('flipAuto') }, { value: 'host', label: t('youFlip'), icon: 'hand', hint: f('flipHost') }]} onChange={flip => set(flip === 'host' ? { flip } : {}, 'flip')} />), ...last('ptx')]; }
    case 'red-or-black-roulette': { const floor = (context.settings as Of<'red-or-black-roulette'>).betFloor ?? ROULETTE_BET_FLOOR; const [win, ...rest] = last('ptx'); return [{ ...win!, value: floor === ROULETTE_BET_FLOOR ? t('realOdds') : t('fromPoints', { count: floor }) }, ...rest]; }
    case 'hangman': { const value = context.settings as Of<'hangman'>; const words = value.words?.length ?? 0; const change = (next: Of<'hangman'>, field: string) => set(next, field); return [
      button('words', 'book-open', words ? t('ownN', { count: words }) : t('readyMade'), <HangmanFields only="words" settings={value} onChange={change} />),
      button('mistakes', 'heart', String(value.lives), <StepperRow label={f('livesLabel')} min={3} max={12} value={value.lives} onChange={next => set({ ...value, lives: Math.round(clamp(next, 3, 12)) }, 'lives')} />),
      button('language', 'globe', words ? t('ownWords') : language(value.wordLanguage), words ? <p className="setup-hint">{t('ownLanguage')}</p> : <HangmanFields only="language" settings={value} onChange={change} />), ...last('tpx')]; }
    case 'undercover': { const value = context.settings as Of<'undercover'>; const change = (next: Of<'undercover'>, field: string) => set(next, field); const pairs = value.pairs?.length ?? 0; const faces = (count: number) => <span className="setup-faces">{Array.from({ length: count }, (_, at) => <GameSymbol key={at} game="undercover" />)}</span>;
      return [button('undercovers', 'venetian-mask', t(value.undercovers === 1 ? 'playerOne' : 'playersN', { count: value.undercovers }), <Tiles label={f('ucUndercovers')} value={String(value.undercovers)} tiles={['1', '2', '3'].map(count => ({ value: count, label: t(count === '1' ? 'playerOne' : 'playersN', { count }), picture: faces(Number(count)) }))} onChange={count => set({ ...value, undercovers: Number(count) } as MinigameSettings, 'undercovers')} />),
        button('white', 'eye-off', onOff(value.mrWhite), <SwitchRow label={f('ucWhite')} on={value.mrWhite} onChange={mrWhite => set({ ...value, mrWhite }, 'mr-white')} />),
        button('words', 'book-open', pairs ? t('ownN', { count: pairs }) : t('readyMade'), <UndercoverFields only="words" settings={value} onChange={change} />),
        button('turn', 'timer', seconds(value.turnSeconds), <StepperRow label={f('ucTurn')} unit={f('sec')} min={10} max={120} step={5} value={value.turnSeconds} onChange={next => set({ ...value, turnSeconds: Math.round(clamp(next, 10, 120)) }, 'turn')} />),
        button('voting', 'vote', seconds(value.voteSeconds), <StepperRow label={f('ucVote')} unit={f('sec')} min={15} max={180} step={5} value={value.voteSeconds} onChange={next => set({ ...value, voteSeconds: Math.round(clamp(next, 15, 180)) }, 'vote')} />), ...last('x')]; }
    case 'bus': { const value = context.settings as Of<'bus'>; const rounds = [['diamond', 'redBlack'], ['arrow-up', 'higherLower'], ['arrow-left-right', 'insideOutside'], ['spade', 'whichSuit']] as const; return [
      button('cards', 'layers', t(value.oneBus ? 'oneBus' : 'ownCards'), <Tiles label={f('busCards')} value={value.oneBus ? 'one' : 'each'} tiles={[{ value: 'each', label: t('ownCards'), icon: 'users', hint: f('busEachHint') }, { value: 'one', label: t('oneBus'), icon: 'bus', hint: f('busOneHint') }]} onChange={cards => { const { oneBus: _one, ...rest } = value; set(cards === 'one' ? { ...rest, oneBus: true } : rest, 'one-bus'); }} />),
      button('sips', 'beer', value.sips.join(', '), <><div className="setup-rows">{rounds.map(([, name], at) => <StepperRow key={name} label={f(name)} min={0} max={20} value={value.sips[at]!} onChange={next => set({ ...value, sips: value.sips.map((entry, position) => position === at ? Math.round(clamp(next, 0, 20)) : entry) }, `sips-${at}`)} />)}</div><p className="setup-hint">{f('busHint')}</p></>),
      button('rainbow', 'sparkles', onOff(value.rainbow !== false), <SwitchRow label={f('rainbowRule')} hint={f('rainbow')} on={value.rainbow !== false} onChange={rainbow => set({ ...value, rainbow }, 'rainbow')} />), ...last('tx')]; }
    case 'where-in-the-world': return mapButtons(context.settings as GeoSettings, set, button, last, { difficulty, levelName, text, picture: Boolean(stage['media']) });
  } })();

  const add = (key: string | undefined, extra: ReactNode, first = false) => { const at = list.findIndex(entry => entry.key === key); if (at >= 0) list[at] = { ...list[at]!, body: first ? <>{extra}{list[at]!.body}</> : <>{list[at]!.body}{extra}</> }; };
  if (difficulty) add(DIFFICULTY_AT[game], difficulty, true);
  if (!list.some(entry => entry.key === 'time')) add(TIME_AT[game], <Extra title={t('b.time')}>{time}</Extra>);
  if (points && POINTS_AT[game]) add(POINTS_AT[game], <Extra title={t('b.points')}>{points}</Extra>);
  if (game === 'where-in-the-world' && (context.settings as GeoSettings).play === 'neighbours') add('each', <Extra title={t('b.points')}>{points}</Extra>);
  if (isStepMinigame(game) && minigameInTeams(definition, stage)) list.push(button('teams', 'users', f(stage['decide'] === 'vote' ? 'teamVotes' : stage['decide'] === 'captain' ? 'captainDecides' : 'anyoneTaps'), <TeamDecideFields stage={stage} edit={edit} />));
  return list;
}

/** The ten map games: one game with the same settings, shown by how it is played. */
function mapButtons(settings: GeoSettings, set: (settings: MinigameSettings, field: string) => void, button: (key: string, icon: IconName, value: string, body: ReactNode, missing?: string) => SetUpButton, last: (keys: string) => SetUpButton[], parts: { difficulty: ReactNode; levelName: string; text: ReactNode; /** The scene has a picture of its own. */ picture: boolean }): SetUpButton[] {
  const change = (next: GeoSettings, field: string) => set(next, field); const preset = mapPresetOf(mapPresetFor(settings)) ?? 'pin'; const { rules } = settings; const { difficulty } = parts;
  const rounds = settings.draw?.live ? [] : geoRounds(settings); const count = settings.draw?.live ? settings.draw.count : rounds.length; const clue = settings.clue ?? 'photo'; const kind = settings.answer.kind;
  const field = (only: Parameters<typeof GeoEditorFields>[0]['only']) => <GeoEditorFields only={only!} settings={settings} onSettings={change} />;
  const rule = (...only: NonNullable<Parameters<typeof GeoPlayRules>[0]['only']>) => <GeoPlayRules only={only} settings={settings} onSettings={change} />;
  const map = <GeoMapFields settings={settings} onSettings={change} />;
  const needsCode = ['flag', 'shape', 'neighbours', 'border'].includes(preset) && rounds.some(round => !round.country && round.answer.kind !== 'country');
  const missing = clue === 'street' && rounds.some(round => !round.street) ? t('needStreets') : clue === 'photo' && preset === 'pin' && !settings.players && (settings.draw?.live || rounds.some(round => !round.picture)) && !parts.picture ? t('needPictures') : settings.count?.ask === 'own' && rounds.some(round => round.number === undefined) ? t('needNumbers') : needsCode ? t('needCountries') : undefined;
  // What the places have next to the table's own buttons (the clue, what they look for, also ask, the text): under More.
  const more = (...inside: ReactNode[]) => <Extra title={t('more')}>{inside.map((part, at) => <div key={at}>{part}</div>)}{parts.text}</Extra>;
  const where = (key: string, icon: IconName, inside: ReactNode) => button(key, icon, settings.draw?.live ? t('drawnLive', { count }) : settings.players && !settings.places?.length ? g('plPlayersCard') : t(count === 1 ? 'placeOne' : 'placesN', { count }), <>{field(['places'])}{inside}</>, missing);
  const looks = button('look', 'target', g(({ spot: 'edSpotA', city: 'edCityA', region: 'edRegionA', country: 'edCountryA' } as const)[kind]), field(['answer']));
  const see = settings.play && TAP_PLAYS.includes(settings.play) ? geoNoBorders(settings.play, settings.map) ? 'coast' : 'full' : settings.map?.see ?? 'full';
  const mapButton = button('map', 'map', g(see === 'coast' && settings.play && TAP_PLAYS.includes(settings.play) ? 'mapNoBorders' : ({ full: 'mapFull', coast: 'mapCoast', fog: 'mapFog', blind: 'mapBlind' } as const)[see]), map); const withLevel = (entry: SetUpButton): SetUpButton => ({ ...entry, body: <>{difficulty}{entry.body}</> });
  const hard = (body?: ReactNode) => button('hard', 'trending-up', parts.levelName, <>{difficulty}{body}</>); const near = button('near', 'target', t('pointsN', { count: geoRule(rules, 'near') }), rule('near'));
  const clueText = g(({ name: 'clueName', photo: 'clueTilePicture', text: 'clueRiddle', street: 'clueStreet' } as const)[clue]); const ask = settings.count?.ask;
  const askText = (value: GeoCount['ask'] | undefined) => value ? t(`ask.${value}`) : t('nothing');
  const clueAndLook = [field(['clue']), field(['answer'])];
  switch (preset) {
    case 'street': return [where('places', 'map-pin', more(field(['clue']), rule('which', 'ask', 'step'))), button('around', 'eye', t(settings.street?.who === 'host' ? 'onlyYou' : 'everybody'), field(['street-who'])), button('walk', 'footprints', yesNo(settings.street?.walk !== false), field(['street-walk'])), looks, withLevel(mapButton), ...last('tp')];
    case 'flag': return [where('countries', 'flag', more(...clueAndLook)), hard(), near, mapButton, ...last('tp')];
    case 'shape': return [where('countries', 'map', more(...clueAndLook)), button('turned', 'rotate-cw', onOff(rules?.turn === true), rule('turn')), near, withLevel(mapButton), ...last('tp')];
    case 'compass': return [button('from', 'map-pin', settings.start?.name ?? t('nothing'), rule('start'), settings.start || (rounds.length > 0 && rounds.every(round => round.start)) ? undefined : t('needStart')), where('to', 'target', more(...clueAndLook)), hard(<>{rule('compassOnly')}{map}</>), ...last('tp')];
    case 'neighbours': return [where('countries', 'flag', more(...clueAndLook)), button('each', 'star', t('pointsN', { count: geoRule(rules, 'each') }), rule('each')), button('wrong', 'timer', t('waiting', { seconds: geoRule(rules, 'wrongMs') / 1000 }), rule('wrongMs')), withLevel(mapButton), ...last('t')];
    case 'hot-cold': return [where('places', 'map-pin', more(...clueAndLook)), button('within', 'target', g('mapKm', { km: geoRule(rules, 'within') }), <>{difficulty}{rule('within')}</>), button('distance', 'route', yesNo(rules?.showKm !== false), rule('showKm')), mapButton, ...last('tp')];
    case 'paint': return [where('areas', 'map', more(...clueAndLook)), button('brushes', 'brush', t(rules?.brushes === false ? 'oneSize' : 'allSizes'), rule('brushes')), button('outside', 'eraser', t('costs', { times: rules?.outside ?? GEO_RULES.outside.standard }), <>{difficulty}{rule('outside')}{map}</>), ...last('tp')];
    case 'border': return [where('borders', 'pencil', more(...clueAndLook)), hard(), mapButton, ...last('tp')];
    case 'count': return [where('countries', 'flag', more(...clueAndLook)), button('ask', 'users', askText(ask), <><AskTiles settings={settings} onSettings={change} />{rule('ask')}</>),
      button('steps', 'sliders-horizontal', ask === 'temperature' || ask === 'time' ? t('fineSteps') : `×${settings.count?.step ?? 10}`, ask === 'temperature' || ask === 'time' ? <p className="setup-hint">{t('fineStepsHint')}</p> : rule('step')), withLevel(mapButton), ...last('tp')];
    default: return [where('places', 'map-pin', null), button('clue', 'type', clueText, <>{field(['clue'])}{parts.text}</>), looks, button('also', 'users', askText(ask), rule('which', 'ask', 'step')), withLevel(mapButton), ...last('tp')];
  }
}

const ASK_ICONS: Record<GeoCount['ask'], IconName> = { people: 'users', km2: 'square', metres: 'triangle', seats: 'armchair', temperature: 'sun', time: 'clock', osm: 'coffee', bikes: 'route', own: 'pencil' };
/** What is asked about a country, as pictures (Country count). */
function AskTiles({ settings, onSettings }: { settings: GeoSettings; onSettings: (next: GeoSettings, field: string) => void }) {
  return <Tiles label={t('b.ask')} value={settings.count?.ask ?? 'people'} tiles={(Object.keys(ASK_ICONS) as GeoCount['ask'][]).filter(ask => GEO_ASKS.includes(ask)).map(ask => ({ value: ask, label: t(`ask.${ask}`), icon: ASK_ICONS[ask] }))}
    onChange={ask => { const { osm: _osm, ...rest } = settings.count ?? {}; onSettings({ ...settings, count: { ...rest, ask, ...(ask === 'osm' ? { osm: settings.count?.osm ?? 'cafes' } : {}) } }, 'count'); }} />;
}
