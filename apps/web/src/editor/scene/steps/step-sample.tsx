import { useRef } from 'react';
import { afterSteps, beforeSteps, defaultLook, mergePresentationTexts, stepSettings, type RightStep, type CustomStep, type RoomSnapshot, type RoundGraphic, type SceneAfter, type SceneBefore, type TitleStep } from '@party/contracts';
import { SceneStepCard, StepChips } from '../../../room/scene-step.js';
import { ExplainPanel } from '../../../room/explain-panel.js';
import { RoundBackdropLayer } from '../../../room/round-card.js';
import { buildLook, LookContext, themeClass, useText, useThemeStyle } from '../../../presentation/look.js';
import { useLanguage } from '../../../i18n/language.js';
import { useTexts } from '../../../i18n/texts.js';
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
export function StepPreview({ definition, node, index, step, device, thumb = false, previewing = false }: { definition: Definition; node: Node; index: number; step: StepKey; device: 'sharedScreen' | 'phone'; thumb?: boolean;
  /** A step not added yet, under the pointer in the add menu: drawn with a dashed outline (board ST_editor). */ previewing?: boolean }) {
  const t = useTexts('editor-fields'); const language = useLanguage();
  const slide = useRef<HTMLDivElement>(null); useScreenUnits(slide);
  const stage = node.stages[index]!;
  // How it works is the scene's Intro screen, as the canvas draws it (with an explanation of its own while it is only previewed).
  if (step.name === 'explain' && !thumb) {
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
  const graphic = own?.graphic ? <RoundBackdropLayer preview graphic={own.graphic === 'beams' ? undefined : own.graphic as RoundGraphic} /> : null;
  const number = Math.max(1, definition.nodes.indexOf(node) + 1);
  if (device === 'phone' && !thumb) return <div className="preview step-preview"><PhoneFrame caption={t('phone')} pickerLabel={t('phoneModel')} picker={false}>
    <LookContext.Provider value={look}><div className={`phone-screen room room-player q-phone t-phone ${classes}`} style={style}>
      <div className="room-grid" inert><div className="room-main">{graphic}<StepSample stage={stage} step={step} screen={false} sceneNumber={number} /></div></div>
    </div></LookContext.Provider></PhoneFrame></div>;
  // `t-screen`: the room's class for a step on the shared screen (scene-step.css sizes everything from it).
  // How it works is the room's question screen (q-screen); the other steps its step screen (t-screen).
  const screen = <div ref={slide} className={`tv-screen room room-display ${step.name === 'explain' ? 'q-screen' : 't-screen'} step-screen ${classes}`} style={style} inert>
    <LookContext.Provider value={look}><div className="room-grid"><div className="room-main">{graphic}<StepSample stage={stage} step={step} screen sceneNumber={number} /></div></div></LookContext.Provider></div>;
  if (thumb) return <div className="step-thumb" aria-hidden="true">{screen}</div>;
  return <div className={`preview step-preview${previewing ? ' is-previewing' : ''}`}><figure className="tv"><figcaption>{t('sharedScreen')}</figcaption>{screen}</figure></div>;
}

/**
 * A step of the scene as the room draws it (room/scene-step.tsx), in a made-up room of six: the Scene editor's canvas
 * shows the step chosen in the strip under it (board ST_editor), with the scene's own settings for the step. A step not
 * added yet (hovered in the add menu) shows as it would once added.
 */
export function StepSample({ stage, step, screen, sceneNumber }: { stage: Stage; step: StepKey; screen: boolean; sceneNumber: number }) {
  const state = sampleState(screen);
  const shown = roomStage(stage, step, sceneNumber);
  if (step.name === 'explain') return <section className="stage-card kind-collect step-explain-sample"><ExplainHead />
    {screen && <div className="st st-chips-over is-screen"><StepChips stage={shown} screen fallback={state.view.title} sideOnly /></div>}
    <div><ExplainPanel state={state} stage={shown} disabled send={() => {}} board /></div></section>;
  return <SceneStepCard state={state} stage={shown} step={shown.step!} screen={screen} />;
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
function roomStage(stage: Stage, step: StepKey, sceneNumber: number): RoomStage {
  const before = stage['before'] as SceneBefore | undefined; const after = stage['after'] as SceneAfter | undefined;
  const explain = stage['explain'] as { text?: string; screenOnly?: boolean } | undefined;
  const timed = typeof stage['durationMs'] === 'number';
  const input = stage['input'] as { kind?: string; options?: { key: string; label: string }[] } | undefined;
  const sideBefore = beforeSteps(before) as string[]; const sideAfter = afterSteps(after) as string[];
  if (explain || step.name === 'explain') sideBefore.push('explain');
  // A step not added yet joins its side for the dots, in its place.
  const order = { before: ['title', 'scores', 'custom', 'explain'], after: ['right', 'points', 'scores', 'leader', 'custom'] };
  const side = step.side === 'before' ? sideBefore : sideAfter;
  if (!side.includes(step.name)) { side.push(step.name); side.sort((a, b) => order[step.side].indexOf(a) - order[step.side].indexOf(b)); }
  const title = step.name === 'title' ? stepSettings<TitleStep>(before?.title) : {};
  const right = step.name === 'right' ? stepSettings<RightStep>(after?.right) : {};
  const custom = step.name === 'custom' ? stepSettings<CustomStep>((step.side === 'before' ? before : after)?.custom) : {};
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
      side: step.side, name: step.name,
      ...(step.side === 'after' ? { awards: SAMPLE.map(([, , points, ms], index) => ({ playerId: id(index), amountMilli: milli(points), ...(ms !== null && timed ? { ms } : {}) })) } : {}),
      scene: { number: sceneNumber }, ...(timed ? { timed: true } : {}),
      ...(Object.keys(title).length ? { title } : {}), ...(Object.keys(right).length ? { right } : {}), ...(Object.keys(custom).length ? { custom } : {}),
    } }),
  } as unknown as RoomStage;
}
