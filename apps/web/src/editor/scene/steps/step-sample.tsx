import { useContext, useRef, type ReactNode } from 'react';
import { afterSteps, beforeSteps, customSlides, defaultLook, mergePresentationTexts, stepSettings, type RightStep, type CustomStep, type RoomSnapshot, type RoundGraphic, type SceneAfter, type SceneBefore, type StepOwn, type TitleStep } from '@party/contracts';
import { SceneStepCard, StepChips, StepTextEdit } from '../../../room/scene-step.js';
import { TerritoryCard } from '../../../territory/territory-card.js';
import { territoryCandidates, territoryMap, TERRITORY_MAPS, type TerritoryStep, type TerritoryView } from '@party/contracts';
import { ExplainPanel } from '../../../room/explain-panel.js';
import { Scoreboard } from '../../../room/results.js';
import { RoundBackdropLayer } from '../../../room/round-card.js';
import { buildLook, LookContext, themeClass, useText, useThemeStyle } from '../../../presentation/look.js';
import { useLanguage } from '../../../i18n/language.js';
import { translate, useTexts } from '../../../i18n/texts.js';
import { PhoneFrame } from '../../../ui/phone-devices.js';
import { sampleRoom } from '../../look/sample-room.js';
import { layerOf } from '../../look/layer.js';
import type { Definition, Node, Stage } from '../../model.js';
import { useScreenUnits } from '../screen-units.js';
import { backgroundTheme, screenLook } from '../scene-screens.js';
import { type StepKey } from './step-model.js';
import { ScenePreview } from '../scene-preview.js';

type RoomStage = NonNullable<RoomSnapshot['view']['stage']>;

/** Six players as the boards show them (ST_right, ST_points): totals, this scene's points and answer times. */
const SAMPLE = [
  ['Sam', 3400, 850, 1800], ['Mila', 3080, 600, 2400], ['Joris', 2760, 450, 3000],
  ['Noor', 2530, 300, 3600], ['Eva', 2210, 150, 4200], ['Tom', 1890, 0, null],
] as const;
const id = (index: number) => `5a1f0c1e-0000-4000-8000-0000000001${String(index).padStart(2, '0')}`;
const milli = (points: number) => points === 0 ? '0' : `${points}000`;

/**
 * The canvas while a step is chosen (board ST_editor): the shared screen or a phone in the scene's look, with the intro's
 * look and graphic before the question and the Results look after the reveal, as the room shows them. `thumb`: the add
 * menu's small picture of a step (no caption, no phone).
 */
export function StepPreview({ definition, node, index, step, device, thumb = false, previewing = false, layer = false, editText }: { definition: Definition; node: Node; index: number; step: StepKey; device: 'sharedScreen' | 'phone'; thumb?: boolean;
  /** A step not added yet, under the pointer in the add menu: drawn with a dashed outline (board ST_editor). */ previewing?: boolean;
  /** Only the screen, under the canvas that edits the step's own boxes; `editText` types its heading and line in place. */ layer?: boolean;
  editText?: ((part: 'heading' | 'line', shown: string) => ReactNode) | undefined }) {
  const t = useTexts('editor-fields'); const language = useLanguage();
  const slide = useRef<HTMLDivElement>(null); useScreenUnits(slide);
  const stage = node.stages[index]!;
  // How it works on the shared screen is the scene's Intro screen, as the canvas draws it (with an explanation of its own while
  // it is only previewed); on a phone it is the room's How it works with Got it! (below), not the scene's own phone.
  if (step.name === 'explain' && !thumb && device === 'sharedScreen') {
    const explained = stage['explain'] ? node : { ...node, stages: node.stages.map((part, at) => at === index ? { ...part, explain: {} } : part) };
    const shown = explained === node ? definition : { ...definition, nodes: definition.nodes.map(other => other.key === node.key ? explained : other) };
    return <div className={`step-preview step-preview-intro${previewing ? ' is-previewing' : ''}`}>
      <ScenePreview definition={shown} node={explained} index={index} device={device} screen={{ name: 'intro', graphic: screenLook(stage, 'intro')?.graphic }} /></div>;
  }
  const own = screenLook(stage, step.side === 'before' ? 'intro' : 'results');
  const gameLook = layerOf(definition, { kind: 'game' });
  const sceneLook = layerOf(definition, { kind: 'scene', nodeKey: node.key, stageIndex: index });
  // The screen's own background over the scene's, as screenView does for the canvas (scene-screens.ts).
  const background = own ? backgroundTheme(own) : undefined;
  const sceneTheme = background ? { ...sceneLook.theme, ...background, colors: { ...(sceneLook.theme?.['colors'] as object | undefined), ...background.colors } } as typeof sceneLook.theme : sceneLook.theme;
  const look = buildLook({ ...mergePresentationTexts(gameLook, sceneLook), themes: [gameLook.theme, sceneTheme] }, language);
  const classes = themeClass(look.theme); const style = useThemeStyle(look.theme);
  // Under the editing canvas the canvas draws the graphic itself (over this layer's background).
  const graphic = own?.graphic && !layer ? <RoundBackdropLayer preview graphic={own.graphic === 'beams' ? undefined : own.graphic as RoundGraphic} /> : null;
  const number = Math.max(1, definition.nodes.indexOf(node) + 1);
  if (device === 'phone' && !thumb) return <div className="preview step-preview"><PhoneFrame caption={t('phone')} pickerLabel={t('phoneModel')} picker={false}>
    <LookContext.Provider value={look}><div className={`phone-screen room room-player q-phone t-phone ${classes}`} style={style}>
      <div className="room-grid" inert><div className="room-main">{graphic}<StepSample stage={stage} step={step} screen={false} sceneNumber={number} gameTerritory={definition['territory'] as { map?: string } | undefined} /></div></div>
    </div></LookContext.Provider></PhoneFrame></div>;
  // `t-screen`: the room's class for a step on the shared screen (scene-step.css sizes everything from it).
  // How it works is the room's question screen (q-screen); the other steps its step screen (t-screen).
  const screen = <div ref={slide} className={`tv-screen room room-display ${step.name === 'explain' ? 'q-screen' : step.side === 'after' && step.name === 'scores' ? 's-screen' : 't-screen'} step-screen ${classes}`} style={style} inert={!layer}>
    <LookContext.Provider value={look}><div className="room-grid"><div className="room-main">{graphic}<StepTextEdit.Provider value={editText ?? null}><StepSample stage={stage} step={step} screen sceneNumber={number} bare={layer} gameTitle={String(definition.title ?? '')} gameTerritory={definition['territory'] as { map?: string } | undefined} /></StepTextEdit.Provider></div></div></LookContext.Provider></div>;
  if (layer) return screen;
  if (thumb) return <div className="step-thumb" aria-hidden="true">{screen}</div>;
  return <div className={`preview step-preview${previewing ? ' is-previewing' : ''}`}><figure className="tv"><figcaption>{t('sharedScreen')}</figcaption>{screen}</figure></div>;
}

/**
 * A step of the scene as the room draws it (room/scene-step.tsx), in a made-up room of six: the Scene editor's canvas
 * shows the step chosen in the strip under it (board ST_editor), with the scene's own settings for the step. A step not
 * added yet (hovered in the add menu) shows as it would once added.
 */
export function StepSample({ stage, step, screen, sceneNumber, bare = false, gameTitle = '', gameTerritory }: { stage: Stage; step: StepKey; screen: boolean; sceneNumber: number; gameTitle?: string;
  /** The game's Territory settings (its map), for Territory's step. */ gameTerritory?: { map?: string } | undefined;
  /** Without the step's own boxes and pictures: the canvas edits them over it. */ bare?: boolean }) {
  const state = sampleState(screen);
  const shown = roomStage(stage, step, sceneNumber, bare);
  if (step.name === 'explain') return <section className="stage-card kind-collect step-explain-sample"><ExplainHead />
    {screen && <div className="st st-chips-over is-screen"><StepChips stage={shown} screen fallback={state.view.title} sideOnly /></div>}
    <div><ExplainPanel state={state} stage={shown} disabled send={() => {}} board /></div></section>;
  // Territory's step (board 46/12): the game's map with sample teams, Red picking Hungary.
  if (step.name === 'territory') { const own = stepSettings<TerritoryStep>((stage['after'] as SceneAfter | undefined)?.territory);
    return <TerritoryCard state={state} stage={shown} view={territorySample(own, territoryMapOf(gameTerritory))} screen={screen} remaining={own.seconds ? own.seconds * 1000 : 20_000} disabled send={() => {}} />; }
  // Scoreboard after the reveal is the room's own scoreboard (board RTv_scores), as the room shows it.
  if (screen && step.side === 'after' && step.name === 'scores') return <ScoreboardSample state={state} shown={shown} gameTitle={gameTitle} />;
  return <SceneStepCard state={state} stage={shown} step={shown.step!} screen={screen} />;
}

function ScoreboardSample({ state, shown, gameTitle }: { state: RoomSnapshot; shown: RoomStage; gameTitle: string }) {
  const editText = useContext(StepTextEdit); const t = useText();
  const heading = shown.step?.own?.heading ?? t('scores.title');
  const running = { ...state, view: { ...state.view, status: 'RUNNING' as const } };
  return <><div className="q-screen-head"><p className="q-screen-chip">{gameTitle}</p><p className="s-count">{translate('room', 'playersN', { count: state.players.length })}</p></div>
    <div className="st st-chips-over is-screen"><StepChips stage={shown} screen fallback={state.view.title} sideOnly /></div>
    <Scoreboard state={running} disabled send={() => {}} onScreen correct={false} heading={editText ? editText('heading', heading) : heading} /></>;
}

function ExplainHead() {
  const t = useText();
  return <h2 id="stage-heading" className="visually-hidden">{t('explain.title')}</h2>;
}

function sampleState(screen: boolean): RoomSnapshot {
  const base = sampleRoom({ title: '', prompt: '', options: [], role: screen ? 'display' : 'player', moment: 'results' });
  return {
    ...base, selfPlayerId: screen ? null : id(2),
    players: SAMPLE.map(([displayName], index) => ({ id: id(index), displayName, connected: true, look: defaultLook(displayName) })),
    view: { ...base.view, standings: SAMPLE.map(([, total], index) => ({ playerId: id(index), amountMilli: milli(total) })) },
  };
}

/** The scene as the room's view has it while the step shows (the server's sceneStepView). */
function roomStage(stage: Stage, step: StepKey, sceneNumber: number, bare = false): RoomStage {
  const before = stage['before'] as SceneBefore | undefined; const after = stage['after'] as SceneAfter | undefined;
  const explain = stage['explain'] as { text?: string; screenOnly?: boolean } | undefined;
  const timed = typeof stage['durationMs'] === 'number';
  const input = stage['input'] as { kind?: string; options?: { key: string; label: string }[] } | undefined;
  const sideBefore = beforeSteps(before) as string[]; const sideAfter = afterSteps(after) as string[];
  if (explain || step.name === 'explain') sideBefore.push('explain');
  // A step not added yet joins its side for the dots, in its place.
  const order = { before: ['title', 'scores', 'custom', 'explain'], after: ['right', 'points', 'scores', 'leader', 'custom'] };
  const side = step.side === 'before' ? sideBefore : sideAfter;
  // The author's own slides can be there more than once: a new one (previewed in the add menu) joins after the others.
  const slide = step.name === 'custom' ? step.slide ?? 0 : 0;
  const has = step.name === 'custom' ? side.filter(name => name === 'custom').length > slide : side.includes(step.name);
  if (!has) { side.push(step.name); side.sort((a, b) => order[step.side].indexOf(a) - order[step.side].indexOf(b)); }
  const at = side.indexOf(step.name) + slide;
  const title = step.name === 'title' ? stepSettings<TitleStep>(before?.title) : {};
  const right = step.name === 'right' ? stepSettings<RightStep>(after?.right) : {};
  const custom = step.name === 'custom' ? stepSettings<CustomStep>(customSlides((step.side === 'before' ? before : after)?.custom)[slide]) : {};
  // Scoreboard, points and leader: their own heading, line, boxes and pictures (StepOwnSchema), as the server sends them.
  const own = ['scores', 'points', 'leader'].includes(step.name) ? stepSettings<StepOwn>((step.side === 'before' ? before : after)?.[step.name as 'scores'] as true | StepOwn | undefined) : {};
  // On the editing canvas the boxes and pictures are drawn over the step by the canvas itself.
  const strip = <T extends object>(value: T): T => { if (!bare) return value; const { textBoxes: _boxes, slideImages: _images, ...rest } = value as T & StepOwn; return rest as T; };
  const minigame = stage.kind === 'minigame' && typeof stage['game'] === 'string' ? { game: stage['game'], settings: {}, startsAt: null, goAt: null } : null;
  return {
    id: `preview-${String(stage.key)}`, nodeKey: 'sample', stageKey: String(stage.key), kind: stage.kind, prompt: String(stage.prompt ?? ''),
    input: input?.kind === 'choice' ? { kind: 'choice', options: input.options ?? [] } : input?.kind ? { kind: input.kind } : null,
    status: step.side === 'after' ? 'CLOSED' : 'ACTIVE', deadlineAt: null, pausedRemainingMs: null, timerMs: timed ? stage['durationMs'] : null,
    submittedCount: 0, eligibleCount: SAMPLE.length, challenge: null, teams: null, route: null, info: null, scoreboard: null, ballot: null, minigame, duel: null,
    revealAfterVote: false, revealed: step.side === 'after', reveal: null,
    explain: step.name === 'explain' ? { readyIds: [id(0), id(1), id(3)], ...(explain?.text ? { text: explain.text } : {}), ...(explain?.screenOnly ? { screenOnly: true } : {}) } : null,
    sceneSteps: { before: sideBefore, after: sideAfter },
    ...(step.name === 'explain' ? {} : { step: {
      side: step.side, name: step.name, index: at,
      ...(step.side === 'after' ? { awards: SAMPLE.map(([, , points, ms], index) => ({ playerId: id(index), amountMilli: milli(points), ...(ms !== null && timed ? { ms } : {}) })) } : {}),
      scene: { number: sceneNumber }, ...(timed ? { timed: true } : {}),
      ...(Object.keys(strip(title)).length ? { title: strip(title) } : {}), ...(Object.keys(strip(right)).length ? { right: strip(right) } : {}), ...(Object.keys(strip(custom)).length ? { custom: strip(custom) } : {}),
      ...(Object.keys(strip(own)).length ? { own: strip(own) } : {}),
    } }),
  } as unknown as RoomStage;
}

/** Sample teams on the game's map for Territory's step: Red, Blue and Green with a few countries each, Red picking. */
const TEAM_IDS = ['00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-0000000000a3'];
const territoryMapOf = (settings: { map?: string } | undefined): TerritoryView['map'] => (TERRITORY_MAPS as readonly string[]).includes(settings?.map ?? '') ? settings!.map as TerritoryView['map'] : 'europe';
export function territorySample(own: Partial<TerritoryStep>, key: TerritoryView['map']): TerritoryView {
  const map = territoryMap(key);
  // Three starts far apart, then each team grows by its nearest neighbours.
  const owners: Record<string, string> = key === 'europe'
    ? { DEU: TEAM_IDS[0]!, POL: TEAM_IDS[0]!, CZE: TEAM_IDS[0]!, AUT: TEAM_IDS[0]!, DNK: TEAM_IDS[0]!, FRA: TEAM_IDS[1]!, ITA: TEAM_IDS[1]!, ESP: TEAM_IDS[1]!, CHE: TEAM_IDS[1]!, NOR: TEAM_IDS[2]!, SWE: TEAM_IDS[2]!, FIN: TEAM_IDS[2]!, EST: TEAM_IDS[2]! }
    : Object.fromEntries(map.codes.slice(0, 9).map((code, index) => [code, TEAM_IDS[index % 3]!]));
  const red = TEAM_IDS[0]!; const candidates = territoryCandidates(map, owners, red, own.battles !== false);
  const teams = [['Red', '#e8505b'], ['Blue', '#36a2eb'], ['Green', '#5fb84a']].map(([name, color], index) => ({ teamId: TEAM_IDS[index]!, name: name!, color: color!,
    countries: Object.values(owners).filter(owner => owner === TEAM_IDS[index]).length, members: [], captainId: null }));
  return { map: key, round: 4, owners, teams, phase: 'pick', mover: red, why: 'best', candidates, battles: own.battles !== false, seconds: own.seconds ?? 20,
    ...(own.heading ? { heading: own.heading } : {}), target: candidates.includes('HUN') ? 'HUN' : candidates[0] ?? null };
}
