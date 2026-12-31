import { editorPlaces, placeView, placeWrite } from '../../minigames/where-in-the-world/place-view.js';
import { exampleFill, loneExamples } from './placeholder-example.js';
import { exampleTexts, unknownGames, usesPlaceholders } from './placeholder-check.js';
import { fieldsOf } from '../shell/field-settings.js';
import { LonePlaceholderContext, PlaceholderExampleContext, PlaceholderFillContext } from '../../presentation/scene-text.js';
import { PlaceholderCheck } from './placeholder-check.js';
import { measureAnswerPlacement } from './fields/answer-option-handles.js';
import { measureTextPlacement } from './fields/text-box-handles.js';
import { hasItemPanel, SelectionPanel } from './selection-panel.js';
import { PlacementMenu, placeableItems } from './placement-menu.js';
import { useSmallTexts } from './small-texts.js';
import { answerSteps, suggestFit, type FitTarget } from './suggest-fit.js';
import { useTextSettle } from './fields/text-settle.js';
import { useEffect, useMemo, useRef, useState, useCallback, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { MAX_CUSTOM_SLIDES, MAX_SCENE_TEXT_BOXES, MAX_SLIDE_IMAGES, type DefinitionIssue, type EditorPeer, type TextKey } from '@party/contracts';
import { LookTextEdit } from '../../presentation/look-text.js';
import { layerOf, withLayer } from '../look/layer.js';
import { peersOn, PeerTags } from '../live/presence.js';
import { Icon, sceneIcon } from '../controls/icons.js';
import { sceneTextBoxes, setSceneTextBoxes, type SceneContentTarget } from './text-edits.js';
import { defaultSlideImagePlace, sceneSlideImages, setSlideImages } from './slide-image-edits.js';
import { MediaLibraryDialog } from './fields/media-library.js';
import { hasResultsPreview } from './moment-preview.js';
import { RevealPanel } from './reveal-panel.js';
import { hasSetUp, type TeamPhase, type TeamRules } from './teams-preview.js';
import { CanvasActionsContext, canvasItemName, type CanvasActions } from './canvas-actions.js';
import { hasOwnLayout, resetItemLayout, resetSceneLayout, type CanvasItem } from './layout-reset.js';
import { useToasts } from '../../ui/toasts.js';
import type { Command } from '../shell/bar-model.js';
import { CalmPanel, type CalmPage } from './settings/calm-panel.js';
import { settingChanges } from './settings/setting-changes.js';
import { hasSetup } from './setup/steps.js';
import { practiceOnly } from './try-alone.js';
import type { SettingContext } from './settings/context.js';
import type { SceneAction } from './settings/scene-actions.js';
import { Dropdown } from '../../ui/dropdown.js';
import { withEarlierRound } from './settings/rounds.js';
import { settingKind } from './settings/setting-list.js';
import { ContextMenu } from '../controls/action-menu.js';
import { ReplaceSceneDialog } from './replace-scene.js';
import { ConfirmDialog } from '../controls/confirm-dialog.js';
import { ScenePalette, type SceneChoice } from '../controls/scene-palette.js';
import { ScenePicker } from '../controls/scene-picker.js';
import { followingScenes, playsInTeams, addDrawGames, addScene, COLUMN_STEP, cardText, connect, deleteScene, duplicateScenes, freeSpot, insertOnEdge, insertTeamsBefore, isRoute, newStage, optionsOf, pasteScenes, prefabFrom, snap, uniqueKey, updateStage, type Definition, type Node, type SceneType } from '../model.js';
import { sceneMenuActions } from '../flow/scene-menu.js';
import { copyScenesToClipboard, readSceneClipboard } from '../flow/scene-clipboard.js';
import { SavePrefab } from '../flow/save-prefab.js';
import { grouped, ungrouped } from '../flow/groups.js';
import { translate, useTexts, type TextKeyOf } from '../../i18n/texts.js';
import { ScenePreview, ScenePreviewDialog } from './scene-preview.js';
import { GamePreview } from './game-preview.js';
import { musicSummary, ownMusicStage } from './fields/music-fields.js';
import { isPlayable, type QuizBoard } from '@party/contracts';
import { withSquare } from '../quiz-board/board-edits.js';
import { boardOf, useBoardLook } from '../quiz-board/preview.js';
import { BoardSpotContext, type BoardSpot, type BoardSpots } from '../quiz-board/spot.js';
import { SquarePanel } from '../quiz-board/square-fields.js';
import { screenLook, screenView, screenWrite, withScreen, type ScreenChoice } from './scene-screens.js';
import { PhoneDevicePicker } from '../../ui/phone-devices.js';
import { StepLine, stepName, type ScenePhase } from './steps/step-line.js';
import { sceneStops } from './steps/scene-stops.js';
import { StepPanel, UseElsewhereDialog } from './steps/step-panel.js';
import { StepPreview } from './steps/step-sample.js';
import { addedValue, customCount, hasStep, stepFits, PLAYED_KINDS, sameStep, stepIcon, stepId, stepsOn, stepValue, withoutStep, withStep, type StepKey } from './steps/step-model.js';
import { stepView, stepWrite, withOwn, ownOf } from './steps/custom-step.js';
import { StepWords } from './steps/step-words.js';
import { CANVAS_GRIDS, setCanvasGrid, useCanvasGrid } from './fields/canvas-snap.js';
const t = (key: TextKeyOf<'editor-fields'>, values?: Record<string, string | number>) => translate('editor-fields', key, values);
import type { DraftState } from '../shell/use-draft.js';
import { gameName } from '../../presentation/game-names.js';
import { EndScreenEditor } from '../end-screen/end-screen.js';
import { finaleOf } from '../end-screen/edits.js';
import { PHONE, useMatches } from '../shell/bar-model.js';
import { Sheet } from '../shell/popover.js';

// What a part is, without the scene's own route or rejoin label.
const partLabel = (definition: Definition, stage: Node['stages'][number]) => cardText(definition, { key: '\u0000part', stages: [stage] }).label;
const PART_TYPES: SceneType[] = ['info', 'quiz', 'writing', 'upload', 'drawing', 'order', 'number', 'challenge', 'vote', 'scoreboard', 'minigame', 'duel'];
const TIMELINE_LAYOUT = '(max-width: 1000px)';
const RAIL_KEY = 'party.editor.sceneRail';
const ROUTE_DOTS = ['#F59E0B', '#22C55E', '#3B82F6', '#EC4899', '#8B5CF6', '#14B8A6'];
/**
 * A scene in the list. `via`: the route this scene starts (its first scene); `branch`: the routes
 * it is on, outermost first, as "<party choice>:<option>", so a route can be folded away.
 */
interface Row { node: Node; depth: number; via: string | null; branch: string[] }

/** The scenes in play order: depth-first along the routes, each branch indented under its route, rejoins listed once after them. */
export function sceneOrder(definition: Definition): { rows: Row[]; loose: Node[] } {
  const byKey = new Map(definition.nodes.map(node => [node.key, node]));
  const incoming = (key: string) => definition.edges.filter(edge => edge.to === key).length;
  const placed = new Set<string>(); const rows: Row[] = [];
  const visit = (key: string, depth: number, via: string | null, branch: string[]) => {
    const node = byKey.get(key); if (!node || placed.has(key)) return;
    placed.add(key); rows.push({ node, depth, via, branch });
    const out = definition.edges.filter(edge => edge.from === key);
    if (isRoute(node)) {
      for (const option of optionsOf(node)) { const edge = out.find(candidate => candidate.option === option.key); if (edge && incoming(edge.to) === 1) visit(edge.to, depth + 1, option.label, [...branch, `${key}:${option.key}`]); }
      for (const edge of out) if (incoming(edge.to) > 1) continue; else visit(edge.to, depth + 1, null, branch);
      // After the branches: where they come back together.
      const rejoins = new Set<string>();
      const walk = (from: string, seen: Set<string>) => { for (const edge of definition.edges.filter(candidate => candidate.from === from)) { if (seen.has(edge.to)) continue; seen.add(edge.to); if (incoming(edge.to) > 1) rejoins.add(edge.to); else walk(edge.to, seen); } };
      walk(key, new Set());
      for (const rejoin of rejoins) visit(rejoin, depth, null, branch);
      return;
    }
    // A scene where routes rejoin is listed by its party choice, after all of its branches.
    for (const edge of out) if (incoming(edge.to) === 1) visit(edge.to, depth, null, branch);
  };
  visit(definition.startNodeKey, 0, null, []);
  return { rows, loose: definition.nodes.filter(node => !placed.has(node.key)) };
}

export function SceneView({ d, selected, setSelected, peers, onOpenFlow, commands, onAdded, onSteps, end, onEnd, endProblems, onSounds }: { /** The end screen is open instead of a scene (end-screen/end-screen.tsx). */ end: boolean; onEnd: () => void; endProblems: readonly string[]; /** Opens the moment sounds in Music & sounds. */ onSounds: () => void; d: DraftState; selected: string[]; setSelected: (keys: string[]) => void; peers: EditorPeer[]; onOpenFlow: (key: string) => void;
  /** A scene, or a part of one, was just added: its steps open. */ onAdded: (next: Definition, nodeKey: string, index?: number) => void; /** Goes through the steps of a scene again. */ onSteps: (nodeKey: string, stageKey: string) => void;
  /** The Scene editor's own entries for the command menu (Reset position, Reset layout), read when it opens. */
  commands?: { current: Command[] } }) {
  const b = useTexts('editor-bar'); const phone = useMatches(PHONE); const [listOpen, setListOpen] = useState(false); const compact = useMatches(TIMELINE_LAYOUT);
  const definition = d.definition!; const { change, positions } = d; const readOnly = d.readOnly;
  const labels = useTexts('scene-presentation');
  const { rows, loose } = useMemo(() => sceneOrder(definition), [definition]);
  const current = definition.nodes.find(node => node.key === selected[0]) ?? rows[0]?.node ?? definition.nodes[0]!;
  const [part, setPart] = useState(0); const [adding, setAdding] = useState<'scene' | 'part' | null>(null); const [confirming, setConfirming] = useState(false);
  const addButton = useRef<HTMLButtonElement>(null); const partButton = useRef<HTMLButtonElement>(null); /* What *Add a part* was opened from: the line in More or the + of the parts. */ const [partFrom, setPartFrom] = useState<HTMLElement | null>(null);
  const index = Math.min(part, current.stages.length - 1);
  const issues = d.issues.filter(issue => issue.nodeKey === current.key);
  const [rowMenu, setRowMenu] = useState<{ node: Node; at: { x: number; y: number }; button: HTMLButtonElement }>();
  const closeRowMenu = useCallback(() => setRowMenu(undefined), []);
  const [prefabRequest, setPrefabRequest] = useState(0);
  // The Game preview's room moved to another scene's part: the editor opens that part (game-preview.tsx follow).
  const followPart = useRef<number | undefined>(undefined);
  useEffect(() => { setPart(followPart.current ?? 0); followPart.current = undefined; setConfirming(false); setPrefabRequest(0); }, [current.key]);
  const openRowMenu = (node: Node, button: HTMLButtonElement, clientX = 0, clientY = 0) => {
    const box = button.getBoundingClientRect();
    setAdding(null); setHoveredScene(undefined); setFocusedScene(undefined); setSelected([node.key]);
    setRowMenu({ node, button, at: clientX || clientY ? { x: clientX, y: clientY } : { x: box.left + 16, y: box.bottom } });
  };
  const actionsFor = (node: Node) => {
    const clip = readSceneClipboard();
    return sceneMenuActions({ count: 1, isStart: definition.startNodeKey === node.key, readOnly, canPaste: Boolean(clip),
      oneGroup: false, anyGrouped: false, openInFlow: t('changeLeads') }, {
      open: () => onOpenFlow(node.key),
      startHere: () => change({ ...definition, startNodeKey: node.key }),
      duplicate: () => {
        const result = duplicateScenes(definition, positions, [node.key]);
        change(result.definition, result.positions);
        setSelected(result.keys);
      },
      copy: () => {
        const copied = copyScenesToClipboard(definition, positions, [node.key], d.draft?.gameId ?? null);
        d.setNotice(translate('editor-flow', copied ? 'sceneCopiedFromMenu' : 'noCopy'));
      },
      paste: () => {
        if (!clip) return;
        const source = clip.positions[clip.keys[0]!] ?? { x: 0, y: 0 };
        const target = positions[node.key] ?? { x: 0, y: 0 };
        const result = pasteScenes(definition, positions, clip.from, clip.positions, clip.keys,
          { x: target.x + COLUMN_STEP - source.x, y: target.y - source.y });
        change(result.definition, result.positions);
        setSelected(result.keys);
      },
      replace: () => setReplacing(true),
      savePrefab: () => setPrefabRequest(request => request + 1),
      remove: () => setConfirming(true),
    });
  };
  const panel = useTexts('scene-panel'); const screenTexts = useTexts('scene-screens'); const endTexts = useTexts('end-screen');  const [replacing, setReplacing] = useState(false);
  const [canvasDevice, setCanvasDevice] = useState<'sharedScreen' | 'phone'>('sharedScreen');
  const [previewDevice, setPreviewDevice] = useState<'sharedScreen' | 'phone'>();
  const tryScene = () => {
    if (end) return;
    const stage = current.stages[index];
    if (!practiceOnly(stage) && d.can('game.rehearse')) { if (!d.busy && stage) d.tryOnBench(current.key, stage.key); return; }
    setPreviewDevice(stage?.kind === 'minigame' ? (stage['game'] === 'count-the-dots' ? 'sharedScreen' : 'phone') : canvasDevice);
  };
  const tryRef = useRef(tryScene); tryRef.current = tryScene;
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 't' || event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable], dialog, [role=dialog], [role=menu]') || document.querySelector('dialog[open]')) return;
      event.preventDefault(); tryRef.current();
    };
    document.addEventListener('keydown', key); return () => document.removeEventListener('keydown', key);
  }, []);
  // Named after what it tries (boards: “Try Tap race alone”), still “Try this scene” for assistive technology.
  const tryStage = current.stages[index]; const tryName = practiceOnly(tryStage) && typeof tryStage?.['game'] === 'string' ? b('tryGame', { game: gameName(tryStage['game']) })
    // A question is named as one (board SceneDesktop: “Try question 4”).
    : tryStage?.kind === 'collect' ? panel('tryQuestion') : t('tryScene');
  const [mediaDialog, setMediaDialog] = useState<{ part: string; editCurrent: boolean }>();
  const scenePart = `${current.key}:${index}`;
  const preview = useRef<HTMLElement>(null);
  // The panel always edits one text (the question when nothing was picked); the canvas marks it only while it is selected.
  const [textSelection, setTextSelection] = useState<{ part: string; target: SceneContentTarget; on: boolean }>();
  const selectedText = textSelection?.part === scenePart ? textSelection.target : 'promptStyle';
  const canvasText = textSelection?.part === scenePart && textSelection.on ? textSelection.target : undefined;
  const [pictureSelection, setPictureSelection] = useState<{ part: string; key: string }>();
  // `group`: the answers selected together (Alt-click, owner 16 Dec 2026), moved as one; `key` is the one the panel shows.
  const [answerSelection, setAnswerSelection] = useState<{ part: string; key: string; group: string[] }>();
  const selectedAnswer = answerSelection?.part === scenePart ? answerSelection.key : undefined;
  const selectedAnswers = answerSelection?.part === scenePart ? answerSelection.group : [];
  const selectAnswer = (key: string, add = false) => {
    selectImage(); setMediaSelection(undefined);
    setAnswerSelection(current => {
      const group = current?.part === scenePart ? current.group : [];
      if (!add) return { part: scenePart, key, group: group.includes(key) ? group : [key] };
      const next = group.includes(key) ? group.filter(other => other !== key) : [...group, key];
      return next.length ? { part: scenePart, key: next.includes(key) ? key : next[next.length - 1]!, group: next } : undefined;
    });
  };
  const selectedImage = pictureSelection?.part === scenePart ? pictureSelection.key : undefined;
  // The scene's own picture (its media): selected like the other items, with its own panel.
  const [mediaSelection, setMediaSelection] = useState<string>();
  // The open page of the scene's panel. It stays open on the next scene that has it (owner, 15 Dec 2026: Points stays Points while you go through scenes).
  const [calmPage, setCalmPage] = useState<CalmPage | null>(null);
  const selectedMedia = mediaSelection === scenePart;
  const selectMedia = () => {
    setTextSelection(current => current && { ...current, on: false });
    setAnswerSelection(undefined); setPictureSelection(undefined);
    setMediaSelection(scenePart);
  };
  // Without a key: no picture selected (a click anywhere else on the slide); the scene's own picture stays as it is.
  const selectImage = (key?: string) => {
    if (key) { setAnswerSelection(undefined); setMediaSelection(undefined); }
    setPictureSelection(current => key ? { part: scenePart, key } : current?.part === scenePart ? undefined : current);
  };
  const selectText = (target: SceneContentTarget) => {
    selectImage(); setMediaSelection(undefined);
    setAnswerSelection(undefined);
    setTextSelection({ part: scenePart, target, on: true });
  };
  /** Nothing selected on the canvas: no outline, no handles (a click on an empty spot, or Escape). */
  const deselect = () => {
    setTextSelection(current => current && { ...current, on: false });
    setAnswerSelection(undefined);
    setPictureSelection(undefined);
    setMediaSelection(undefined);
  };
  const canvasPointer = (event: ReactPointerEvent<HTMLElement>) => {
    const target = event.target as HTMLElement;
    // The toolbars and their lists are portals: their events still reach this section, and must not deselect.
    if (event.button !== 0 || target.closest('.canvas-box-frame, .scene-canvas [data-chip], .canvas-object-toolbar, .canvas-selection-tools, button, a, input, textarea, select, label, [role=menu], [role=dialog], [role=listbox], .part-strip, .scene-canvas-tools')) return;
    deselect();
  };
  // Reset position / Reset layout (board SceneCanvas): one undo step each, with Undo in a toast and Ctrl/⌘ + Z.
  const toasts = useToasts(); const tools = useTexts('scene-canvas-tools'); const grid = useCanvasGrid();
  // Example: the scene filled in with a made-up room (the canvas is a preview meanwhile).
  const [example, setExample] = useState(false); const roomText = useTexts('room');
  // Game preview: the real game (a practice room of the draft) in place of the canvas's drawing (game-preview.tsx).
  const [live, setLive] = useState(false);
  const canvasItem: CanvasItem | undefined = selectedMedia ? 'media' : selectedImage ? `image:${selectedImage}` : selectedAnswer ? `answer:${selectedAnswer}` : canvasText;
  // The canvas always shows play (owner, 15 Dec 2026: the Intro and Results screens went with the steps before and after;
  // their look, background and graphic, is set in a step's panel).
  const rawPart = current.stages[index];
  /** An edit of this part, made on the screen shown: on the intro or the results it goes to that screen's look. */
  // Steps before and after the scene (board ST_editor): the strip under the canvas picks one; the canvas shows it and the
  // panel its settings.
  const stepTexts = useTexts('scene-steps');
  const [stepChoice, setStepChoice] = useState<{ part: string; step: StepKey }>();
  const [elsewhere, setElsewhere] = useState(false);
  // The scene bar's Reveal (board SceneBarBoard): the canvas shows the scene as the room reveals it, as a preview.
  const [revealChoice, setRevealChoice] = useState<string>();
  // Pick teams in the scene bar (owner, 16 Dec 2026): Make teams › Set up › Final teams, each its own screen and settings.
  const [teamChoice, setTeamChoice] = useState<{ part: string; phase: TeamPhase }>();
  const hasSteps = Boolean(rawPart && PLAYED_KINDS.includes(rawPart.kind) && !isRoute(current));
  const chosenStep = hasSteps && rawPart && stepChoice?.part === scenePart && hasStep(rawPart, stepChoice.step) ? stepChoice.step : undefined;
  const shownStep = chosenStep;
  const selectStep = (step?: StepKey) => { setStepChoice(step ? { part: scenePart, step } : undefined); if (step) { deselect(); setPlacing(false); } };
  const editStep = (next: Node['stages'][number], field: string) => onChange(updateStage(definition, current.key, index, () => next), `${current.key}:${index}:${field}`);
  const addStep = (step: StepKey) => { if (!rawPart) return; editStep(withStep(rawPart, step, addedValue(step)), `step-${step.side}-${step.name}`); if (step.name === 'custom') selectStep(step); };
  const removeStep = (step: StepKey) => {
    if (!rawPart) return; editStep(withoutStep(rawPart, step), `step-${step.side}-${step.name}`); selectStep(undefined);
    toasts.show({ id: 'canvas', tone: 'ok', undo: d.undo, text: stepTexts('removedToast', { step: stepName(stepTexts, step) }) });
  };
  const useStepElsewhere = (step: StepKey, keys: string[]) => {
    if (!rawPart) return; const value = stepValue(rawPart, step);
    const fits = (stage: Node['stages'][number]) => stepFits(stage, step);
    onChange({ ...definition, nodes: definition.nodes.map(node => !keys.includes(node.key) ? node : { ...node, stages: node.stages.map(stage => !fits(stage) ? stage : step.name !== 'custom' ? withStep(stage, step, value)
      : customCount(stage, step.side) < MAX_CUSTOM_SLIDES ? withStep(stage, { ...step, slide: customCount(stage, step.side) }, value) : stage) }) }, 'steps-elsewhere');
    setElsewhere(false);
    toasts.show({ id: 'canvas', tone: 'ok', undo: d.undo, text: stepTexts('usedToast', { step: stepName(stepTexts, step), count: keys.length }) });
  };
  const teamsScene = rawPart?.kind === 'teams';
  const teamRules = { ...(rawPart?.['form'] as object | undefined), captains: rawPart?.['captains'] === true } as TeamRules;
  const teamPhase: TeamPhase | undefined = teamsScene && !shownStep && !live ? (teamChoice?.part === scenePart ? teamChoice.phase : 'make') : undefined;
  const teamPhases: ScenePhase[] | undefined = teamsScene ? (['make', 'setup', 'final'] as const).map(phase => ({ key: phase, on: teamPhase === phase,
    label: stepTexts(phase === 'make' ? 'makeTeams' : phase === 'setup' ? 'setUp' : 'finalTeams'), icon: phase === 'make' ? 'users' : phase === 'setup' ? 'shield' : 'check', small: phase === 'setup',
    ...(phase === 'setup' && !hasSetUp(teamRules) ? { title: stepTexts('nothingToSetUp'), skipped: true } : {}),
    pick: () => setTeamChoice({ part: scenePart, phase }) })) : undefined;
  // A quiz board: the whole board, or one square's question or answer, picked on the canvas, in the scene bar or with the panel's arrows.
  const quizBoard = rawPart?.kind === 'quizboard' && !shownStep && !live ? boardOf(rawPart) : null; const [spotChoice, setSpotChoice] = useState<{ part: string; spot: BoardSpot }>();
  const chosenSpot = quizBoard && spotChoice?.part === scenePart ? spotChoice.spot : null; const boardSpot = chosenSpot && chosenSpot.place.category < quizBoard!.categories.length && chosenSpot.place.row < quizBoard!.rows.length ? chosenSpot : null;
  const pickSpot = (spot: BoardSpot | null) => setSpotChoice(spot ? { part: scenePart, spot } : undefined); const setBoard = (board: QuizBoard, field: string) => { if (rawPart) editStep({ ...rawPart, board }, `board-${field}`); };
  const boardSpots: BoardSpots | null = quizBoard ? { spot: boardSpot, pick: pickSpot, readOnly: Boolean(readOnly), tryIt: () => tryRef.current(),
    type: readOnly || !boardSpot ? undefined : text => setBoard(withSquare(quizBoard, boardSpot.place, { question: text }), `square-${boardSpot.place.category}-${boardSpot.place.row}-question`) } : null;
  const firstSquare = () => { const category = quizBoard?.categories.findIndex(entry => entry.squares.some(square => isPlayable(quizBoard, square))) ?? -1; return category < 0 ? { category: 0, row: 0 } : { category, row: quizBoard!.categories[category]!.squares.findIndex(square => isPlayable(quizBoard!, square)) }; };
  const boardPhases: ScenePhase[] | undefined = rawPart?.kind === 'quizboard' ? ([['board', 'layout-grid'], ['question', 'circle-help'], ['answer', 'check']] as const).map(([key, icon]) => ({ key, icon, label: stepTexts(key), on: Boolean(quizBoard) && key === (!boardSpot ? 'board' : boardSpot.answer ? 'answer' : 'question'),
    pick: () => pickSpot(key === 'board' ? null : { place: boardSpot?.place ?? firstSquare(), answer: key === 'answer' }) })) : undefined;
  // The small pictures on the line under the canvas: the real screen of each part of this scene.
  const scenePicture = (part: string) => <BoardSpotContext.Provider value={boardSpots && { ...boardSpots, picture: true, readOnly: true, spot: part === 'question' || part === 'answer' ? { place: boardSpot?.place ?? firstSquare(), answer: part === 'answer' } : null }}>
    <ScenePreview definition={viewDefinition} node={viewNode} index={index} device="sharedScreen" phonePicker={false} {...(part === 'reveal' ? { screen: { name: 'results' as const, graphic: screenLook(rawPart, 'results')?.graphic } } : {})} {...(teamsScene ? { teamPhase: part as TeamPhase } : {})} /></BoardSpotContext.Provider>;
  // A step's own, as it is or as it would be once added. How it works is the intro of the round itself.
  const stepPicture = (step: StepKey) => { if (step.name !== 'explain' || !rawPart) return <StepPreview definition={definition} node={current} index={index} step={step} device="sharedScreen" thumb />;
    const node = hasStep(rawPart, step) ? current : { ...current, stages: current.stages.map((stage, at) => at === index ? withStep(stage, step, addedValue(step)) : stage) };
    return <ScenePreview definition={definition} node={node} index={index} device="sharedScreen" phonePicker={false} screen={{ name: 'intro', graphic: screenLook(rawPart, 'intro')?.graphic }} />; };
  const boardLook = useBoardLook(definition, current, index);
  const canReveal = Boolean(rawPart && hasResultsPreview(rawPart));
  const revealing = canReveal && canvasDevice === 'sharedScreen' && !shownStep && !live && revealChoice === scenePart;
  // The Reveal is edited like a scene of its own (owner, 16 Dec 2026): the canvas shows the results screen, and its own
  // text boxes, pictures and look go to that screen (`screens.results`), which the room draws over the reveal.
  const screen: ScreenChoice = revealing && !phone ? 'results' : 'play';
  const onScreen = screen !== 'play';
  const lookOn = (stage: Node['stages'][number]) => screen === 'play' || screenLook(stage, screen) ? stage : withScreen(stage, screen, {});
  // The author's own step (owner, 16 Dec 2026): chosen on the shared screen, the canvas edits it as an empty slide of its own.
  // A chosen step on the shared screen is edited on the canvas (owner, 16 Dec 2026: "Texts + own boxes", "On the canvas"):
  // its own boxes and pictures over the step as the room draws it, its heading and line typed in place.
  // Territory's step has its own map and parts: no text boxes or pictures of the author's own on it.
  const ownStep = !live && chosenStep && chosenStep.name !== 'territory' && canvasDevice === 'sharedScreen' && !phone ? chosenStep : undefined;
  // A map scene with several places (page 46, board 02): Place 1 of 8 under the canvas picks the place it shows.
  const [placeChoice, setPlaceChoice] = useState<{ part: string; index: number }>();
  const placeCount = editorPlaces(rawPart);
  const placeIndex = placeCount && placeChoice?.part === scenePart ? Math.min(placeChoice.index, placeCount - 1) : 0;
  const placed = (stage: Node['stages'][number]) => placeCount ? placeView(stage, placeIndex) as Node['stages'][number] : stage;
  const shownView = (stage: Node['stages'][number]) => ownStep ? stepView(placed(stage), ownStep) : onScreen ? screenView(lookOn(placed(stage)), screen) : placed(stage);
  const writeView = (original: Node['stages'][number], edited: Node['stages'][number]) => placeWrite(original, ownStep ? stepWrite(original, edited, ownStep) : onScreen ? screenWrite(lookOn(original), edited, screen) : edited, placeIndex) as Node['stages'][number];
  const viewDefinition = (onScreen || ownStep || placeIndex > 0 || placed(rawPart ?? {} as Node['stages'][number]) !== rawPart) && rawPart ? { ...definition, nodes: definition.nodes.map(node => node.key !== current.key ? node : { ...node, stages: node.stages.map((stage, position) => position === index ? shownView(stage) : stage) }) } : definition;
  const viewNode = viewDefinition.nodes.find(node => node.key === current.key) ?? current;
  const partStage = viewNode.stages[index];
  // A text's box follows its words, font and size (fields/text-settle.ts).
  const editPart = useTextSettle(preview, partStage, (update, field) =>
    onChange(updateStage(definition, current.key, index, stage => writeView(stage, update(shownView(stage)))), `${current.key}:${index}:${field}`));
  // The author's own step: Add text and Add a picture in its panel put them in the middle of its slide, selected.
  // The chosen step's heading and line, typed on the canvas (How it works has a heading only).
  // A game text typed on the canvas (look-text.tsx) becomes the game's own words; emptied, the standard one again.
  const typeGameText = readOnly ? null : (key: TextKey, value: string | undefined) => {
    const layer = layerOf(definition, { kind: 'game' }); const texts = { ...layer.texts };
    if (value) texts[key] = value; else delete texts[key];
    onChange(withLayer(definition, { kind: 'game' }, { ...layer, texts }), `game-text:${key}`);
  };
  const stepText = ownStep && rawPart && !readOnly ? (part: 'heading' | 'line', shown: string) => ownStep.name === 'explain' && part === 'line' ? shown
    : <StepWords key={`${stepId(ownStep)}:${part}`} shown={shown} own={ownOf(rawPart, ownStep)[part]} readOnly={Boolean(readOnly)}
      label={translate('scene-steps', part === 'heading' ? 'ownHeading' : 'ownLine')} max={part === 'line' ? 120 : ownStep.name === 'title' ? 40 : 60}
      onChange={value => editStep(withOwn(rawPart, ownStep, { [part]: value }), `step-${ownStep.side}-${ownStep.name}-${part}`)} /> : undefined;
  const [customPicture, setCustomPicture] = useState(false);
  const customBoxes = partStage && (ownStep || onScreen) ? sceneTextBoxes(partStage) : [];
  const customImages = partStage && (ownStep || onScreen) ? sceneSlideImages(partStage) : [];
  const addCustomText = () => {
    const key = uniqueKey('text', customBoxes.map(box => box.key));
    editPart(stage => setSceneTextBoxes(stage, [...sceneTextBoxes(stage), { key, text: stepTexts('customEmpty'), size: 'heading',
      placement: { x: 50, y: Math.min(85, 30 + customBoxes.length * 14), width: 60 } }]), 'custom-text');
    selectText(`box:${key}`);
  };
  const addCustomPicture = (id: string) => {
    const key = uniqueKey('picture', customImages.map(image => image.key));
    editPart(stage => setSlideImages(stage, [...sceneSlideImages(stage), { key, id, ...defaultSlideImagePlace(customImages.length) }]), 'custom-picture');
    selectImage(key); setCustomPicture(false);
  };
  // The Position menu: the item selected on the canvas, else the one last picked in the menu, else the first one.
  const [placing, setPlacing] = useState(false); const viewButton = useRef<HTMLButtonElement>(null); const [viewing, setViewing] = useState(false);
  const [menuItem, setMenuItem] = useState<{ part: string; item: CanvasItem }>();
  const placeables = partStage ? placeableItems(partStage) : [];
  const placeItem = [canvasItem, menuItem?.part === scenePart ? menuItem.item : undefined, placeables[0]].find(item => item && placeables.includes(item));
  const canArrange = !readOnly && !phone && (!shownStep || Boolean(ownStep)) && canvasDevice === 'sharedScreen' && !live;
  const canPlace = canArrange && !example && placeables.length > 0; const canLive = d.can('game.rehearse') && !phone && !shownStep;
  const pickPlaceItem = (item: CanvasItem) => {
    setMenuItem({ part: scenePart, item });
    if (item.startsWith('answer:')) selectAnswer(item.slice(7));
    else if (item.startsWith('image:')) selectImage(item.slice(6));
    else if (item === 'media') selectMedia();
    else selectText(item as SceneContentTarget);
  };
  // A text, answer or picture picked on the shared screen has the panel to itself (boards SceneCanvas…); the tabs come back after.
  const itemPanel = !readOnly && !phone && canvasDevice === 'sharedScreen' && hasItemPanel(canvasItem);
  // A text the canvas had to shrink a lot is a problem of the scene too (owner, 11 Dec 2026), and so is one with letters
  // past the slide's edge (27 Dec 2026): an amber mark and a line here.
  const { small, off } = useSmallTexts(preview, canvasDevice === 'sharedScreen', scenePart);
  const offIssues = partStage ? off.map(item => ({ item, issue: { code: 'text.off', path: '', nodeKey: current.key, stageIndex: index,
    message: item === 'answers' ? tools('answersOff') : tools('runsOff', { item: canvasItemName(partStage, item, tools) }) } as DefinitionIssue })) : [];
  const smallIssues = partStage ? small.map(item => ({ item, issue: { code: 'text.small', path: '', nodeKey: current.key, stageIndex: index,
    message: item === 'answers' ? tools('answersSmall') : tools('getsSmall', { item: canvasItemName(partStage, item, tools) }) } as DefinitionIssue })) : [];
  const problems: DefinitionIssue[] = [...issues, ...[...offIssues, ...smallIssues].map(entry => entry.issue)];
  const shownProblem = problems.find(issue => issue.stageIndex === index) ?? problems[0];
  // Suggest a fit for a text, and for the answers where they have more room to take.
  const fittable = partStage ? [...off.filter(item => item !== 'answers'), ...small].filter(item => item !== 'answers' || answerSteps(partStage).length > 0) : [];
  const shownSmall = [...offIssues, ...smallIssues].find(entry => entry.issue === shownProblem && fittable.includes(entry.item))?.item;
  // Suggest a fit: the free room around a text, or more room for the answers, as one undo step.
  const fitting = useRef(false);
  const fitText = async (item: FitTarget) => {
    const stage = current.stages[index];
    if (!stage || readOnly || fitting.current) return;
    fitting.current = true;
    const start = definition; const group = `${current.key}:${index}:suggest-fit:${Date.now()}`;
    try {
      const result = await suggestFit(preview.current, stage, item, next => onChange(updateStage(start, current.key, index, () => next), group));
      const changes = result.steps.map(step => tools(step)).join(', ');
      toasts.show({ id: 'canvas', tone: result.fits ? 'ok' : 'info', ...(result.steps.length ? { undo: d.undo } : {}),
        text: !result.steps.length ? tools('fitNothing') : tools(result.fits ? 'fitDone' : 'fitStill', { changes }) });
    } finally { fitting.current = false; }
  };
  const canvasActions: CanvasActions = {
    reset: item => {
      const stage = current.stages[index];
      if (!stage || readOnly) return;
      const next = item ? resetItemLayout(stage, item) : resetSceneLayout(stage);
      if (next === stage) { toasts.show({ id: 'canvas', tone: 'info', text: tools('nothingToReset') }); return; }
      change(updateStage(definition, current.key, index, () => next));
      toasts.show({ id: 'canvas', tone: 'ok', undo: d.undo, text: item ? tools('positionReset', { item: canvasItemName(stage, item, tools) }) : tools('layoutReset') });
    },
    notify: text => toasts.show({ id: 'canvas', tone: 'ok', text, undo: d.undo }),
    deselect,
    small: fittable,
    fit: item => { void fitText(item); },
  };
  if (commands) commands.current = end || readOnly || !partStage || isRoute(current) ? [] : [
    { key: 'reset-position', group: 'game', icon: 'rotate-ccw', label: tools('resetPosition'), hint: canvasItem ? canvasItemName(partStage, canvasItem, tools) : tools('resetPositionHint'),
      disabled: !canvasItem || !hasOwnLayout(partStage, canvasItem), run: () => canvasItem && canvasActions.reset(canvasItem) },
    { key: 'reset-layout', group: 'game', icon: 'rotate-ccw', label: tools('resetLayout'), hint: tools('resetLayoutHint'),
      disabled: resetSceneLayout(partStage) === partStage, run: () => canvasActions.reset() },
  ];
  const [canvasMenu, setCanvasMenu] = useState<{ at: { x: number; y: number }; item?: CanvasItem }>();
  const itemAt = (target: HTMLElement): CanvasItem | undefined => {
    const frame = target.closest<HTMLElement>('.canvas-box-frame');
    if (!frame) return undefined;
    if (frame.dataset['canvasAnswerKey']) return `answer:${frame.dataset['canvasAnswerKey']}`;
    if (frame.dataset['slideImageKey']) return `image:${frame.dataset['slideImageKey']}`;
    if (frame.classList.contains('canvas-image-frame')) return 'media';
    return frame.dataset['textBoxKey'] as CanvasItem | undefined;
  };
  // The canvas's right-click menu; inside a text the browser's own menu stays (spelling, paste).
  const canvasContext = (event: ReactMouseEvent<HTMLElement>) => {
    const target = event.target as HTMLElement;
    if (readOnly || !target.closest('.scene-canvas .tv-screen') || target.closest('textarea, input, .canvas-selection-tools')) return;
    event.preventDefault();
    const item = itemAt(target);
    if (item?.startsWith('answer:')) selectAnswer(item.slice(7));
    else if (item?.startsWith('image:')) selectImage(item.slice(6));
    else if (item === 'media') selectMedia();
    else if (item) selectText(item as SceneContentTarget);
    setCanvasMenu({ at: { x: event.clientX, y: event.clientY }, ...(item ? { item } : {}) });
  };
  const canvasKey = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    const target = event.target as HTMLElement;
    const frame = target.closest<HTMLElement>('.canvas-box-frame');
    if (!frame || !target.closest('.scene-canvas')) return;
    event.preventDefault();
    // Out of the text first (the box stays selected, its arrow keys nudge it), then nothing selected.
    if (target.matches('textarea')) { frame.querySelector<HTMLElement>(':scope > .canvas-box-handle.move')?.focus(); return; }
    deselect(); target.blur();
  };
  // The scene's own panel is open, not that of something picked on the canvas or on the line under it.
  const calm = !itemPanel && !revealing && !boardSpot && !chosenStep && Boolean(rawPart);
  const settingContext: SettingContext | null = rawPart ? { definition, node: current, index, stage: rawPart, kind: settingKind(rawPart, definition.startNodeKey === current.key && index === 0), readOnly: Boolean(readOnly), phone,
    ...settingChanges(d, current.key, index, setPart),
    open: key => setCalmPage({ key }), media: { open: !readOnly && mediaDialog?.part === scenePart, editCurrent: mediaDialog?.editCurrent ?? false, show: (editCurrent = false) => editMedia(editCurrent), close: () => setMediaDialog(undefined), selected: selectedImage, select: selectImage,
      onCanvas: !readOnly && !phone && canvasDevice === 'sharedScreen' ? selectMedia : undefined },
    texts: { target: selectedText, select: selectText }, addTeams: configured => addTeamSetup(configured), toScene: key => setSelected([key]), toFlow: () => onOpenFlow(current.key), addPart: readOnly || isRoute(current) ? undefined : () => togglePart(document.querySelector<HTMLElement>('.scene-props [data-setting="part"]')), tryIt: () => tryRef.current() } : null;
  // What is picked on the canvas opens the page it belongs to: a picture its picture, the timer the time, a text box the extra texts; the question and an answer the scene itself.
  const pickedOnCanvas = `${canvasText ?? ''}|${selectedImage ?? ''}|${selectedAnswer ?? ''}|${selectedMedia}`; const lastPicked = useRef(pickedOnCanvas);
  useEffect(() => { if (lastPicked.current === pickedOnCanvas) return; lastPicked.current = pickedOnCanvas; if (selectedImage || selectedMedia) setCalmPage({ key: 'picture' }); else if (canvasText === 'timer') setCalmPage({ key: 'time' }); else if (canvasText?.startsWith('box:')) setCalmPage(page => page?.key === 'texts' ? page : { key: 'texts', fromMore: true }); else if ((canvasText || selectedAnswer) && calmPage?.key !== 'texts') setCalmPage(null); }, [pickedOnCanvas]); // eslint-disable-line react-hooks/exhaustive-deps
  const editMedia = (editCurrent: boolean) => { if (!readOnly) setMediaDialog({ part: scenePart, editCurrent }); };
  const problemsFor = (key: string) => d.issues.filter(issue => issue.nodeKey === key).length;
  const onChange = (next: Definition, group?: string) => change(next, undefined, group);

  /** A new scene right after the current one: the current scene now leads to it, and it leads where the current one did. */
  const insertAfter = ({ type, variant }: SceneChoice) => {
    const old = isRoute(current) ? undefined : definition.edges.find(edge => edge.from === current.key);
    const insertion = old && type === 'draw-routes' ? insertOnEdge(definition, old.key, type, variant) : null;
    const added = insertion ?? addScene(definition, type, variant);
    let next = added.definition;
    let games = insertion?.games ?? [];
    if (!insertion && !isRoute(current)) {
      next = connect(next, current.key, undefined, added.key);
      if (old) next = connect(next, added.key, optionsOf(next.nodes.find(node => node.key === added.key))[0]?.key, old.to);
    }
    if (!insertion && type === 'draw-routes') {
      const generated = addDrawGames(next, added.key);
      next = generated.definition; games = generated.keys;
    }
    next = withEarlierRound(next, added.key); const base = positions[current.key] ?? { x: 0, y: 0 };
    const point = freeSpot(next, positions, added.key, { x: snap(base.x + 360), y: snap(base.y) });
    const placed = { ...positions, [added.key]: point };
    for (const key of games) placed[key] = freeSpot(next, placed, key, { x: point.x + COLUMN_STEP, y: point.y });
    change(next, games.length ? grouped(placed, [added.key, ...games]) : placed);
    setSelected([added.key]); setAdding(null); onAdded(next, added.key);
  };
  // The keyboard goes into the menu, so Escape there closes only the menu and returns to what opened it.
  useEffect(() => { if (adding === 'part') document.querySelector<HTMLElement>('.floating-menu [role=menuitem]')?.focus({ preventScroll: true }); }, [adding]);
  const togglePart = (from: HTMLElement | null) => { setPartFrom(from); setAdding(open => open === 'part' ? null : 'part'); };
  const addPart = ({ type, variant }: SceneChoice) => {
    const stage = { ...newStage(type, definition, variant), key: uniqueKey('part', current.stages.map(entry => entry.key)) };
    const next = withEarlierRound({ ...definition, nodes: definition.nodes.map(node => node.key === current.key ? { ...node, stages: [...node.stages, stage] } : node) }, current.key, current.stages.length);
    change(next); setPart(current.stages.length); setAdding(null); onAdded(next, current.key, current.stages.length);
  };
  const addTeamSetup = (configured: Node['stages'][number]) => {
    const added = insertTeamsBefore(updateStage(definition, current.key, index, () => configured), current.key);
    const before = positions[current.key] ?? { x: 0, y: 0 };
    const point = freeSpot(added.definition, positions, added.key, { x: before.x - COLUMN_STEP, y: before.y });
    change(added.definition, { ...positions, [added.key]: point });
    setSelected([added.key]);
    setPart(0);
  };
  const movePart = (from: number, to: number) => {
    const stages = [...current.stages]; const [moved] = stages.splice(from, 1); stages.splice(to, 0, moved!);
    change({ ...definition, nodes: definition.nodes.map(node => node.key === current.key ? { ...node, stages } : node) }); setPart(to);
  };
  const removePart = (at: number) => { change({ ...definition, nodes: definition.nodes.map(node => node.key === current.key ? { ...node, stages: node.stages.filter((_, position) => position !== at) } : node) }); setPart(0); };
  // A party choice's routes fold open and closed in the list; the route of the selected scene always opens.
  const [folded, setFolded] = useState<Set<string>>(() => new Set());
  // The list folded to a rail of icons (board SceneDesktopNotes): more room for the canvas; remembered in this browser.
  const [rail, setRailState] = useState(() => { try { return localStorage.getItem(RAIL_KEY) === '1'; } catch { return false; } });
  const setRail = (next: boolean) => { setRailState(next); try { localStorage.setItem(RAIL_KEY, next ? '1' : '0'); } catch { /* remembered for this visit only */ } };
  const [hoveredScene, setHoveredScene] = useState<string>();
  const [focusedScene, setFocusedScene] = useState<string>();
  const selectedMarker = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const compact = matchMedia(TIMELINE_LAYOUT);
    const reveal = () => {
      const button = selectedMarker.current;
      const track = button?.closest('ol');
      if (!compact.matches || !button || !track) return;
      const marker = button.getBoundingClientRect();
      const strip = track.getBoundingClientRect();
      if (marker.left < strip.left) track.scrollLeft += marker.left - strip.left - 6;
      else if (marker.right > strip.right) track.scrollLeft += marker.right - strip.right + 6;
    };
    reveal();
    compact.addEventListener('change', reveal);
    return () => compact.removeEventListener('change', reveal);
  }, [current.key, folded, end]);
  // The list keeps the selected scene in view, with its open roadmap (board SceneRoadmap).
  useEffect(() => {
    if (matchMedia(TIMELINE_LAYOUT).matches) return;
    const row = selectedMarker.current?.closest('li');
    if (!row) return;
    const first = row.previousElementSibling?.classList.contains('scene-road-item') ? row.parentElement?.querySelector('.scene-road-item') : null;
    (first ?? row).scrollIntoView({ block: 'nearest' });
  }, [current.key, end]);
  const currentBranch = rows.find(entry => entry.node.key === current.key)?.branch;
  // Only when another scene is selected (folding the selected scene's own route by hand stays folded).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (currentBranch?.some(id => folded.has(id))) setFolded(now => new Set([...now].filter(id => !currentBranch.includes(id)))); }, [current.key]);
  const toggleRoute = (id: string) => setFolded(now => { const next = new Set(now); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const routeIds = [...new Set(rows.flatMap(entry => entry.branch))];
  const routeHead = (entry: Row) => {
    const id = entry.branch.at(-1)!; const open = !folded.has(id); const count = rows.filter(other => other.branch.includes(id)).length;
    const problemsIn = rows.filter(other => other.branch.includes(id)).reduce((sum, other) => sum + problemsFor(other.node.key), 0);
    return <li key={`route-${id}`} className="route-group-item"><button type="button" className="route-group" aria-expanded={open} style={{ paddingLeft: 12 + (entry.depth - 1) * 18 }} onClick={() => toggleRoute(id)}>
      <svg className="ed-chevron" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
      <span className="route-dot" aria-hidden="true" style={{ background: ROUTE_DOTS[routeIds.indexOf(id) % ROUTE_DOTS.length] }} /><span className="route-group-name">{b('routeNamed', { name: entry.via ?? '' })}</span>
      <small>{count === 1 ? '1 scene' : `${count} scenes`}</small>
      {!open && problemsIn > 0 && <span className="row-problems" aria-label={t('problemsN', { count: problemsIn })}>{problemsIn}</span>}
    </button></li>;
  };
  const numbers = new Map(rows.map((entry, position) => [entry.node.key, position + 1]));
  // Scenes that follow a Pick teams scene's teams (for the team badge on rows and the panel).
  const following = useMemo(() => followingScenes(definition), [definition]);
  // The scene list's small roadmap (board SceneRoadmap, owner 16 Dec 2026): a scene with steps has a dot per step, purple
  // above its icon for the steps before and pink below for the steps after; hovering them lists the steps. The selected
  // scene opens into its roadmap (its steps as rows above and below it, on one line through its icon); the chevron folds it.
  const [roadFolded, setRoadFolded] = useState<string>();
  const [roadTip, setRoadTip] = useState<{ key: string; x: number; y: number }>();
  const roadSteps = (node: Node): StepKey[] => {
    const stage = node.key === current.key && rawPart && PLAYED_KINDS.includes(rawPart.kind) ? rawPart : node.stages.find(part => PLAYED_KINDS.includes(part.kind));
    return stage && !isRoute(node) ? [...stepsOn(stage, 'before'), ...stepsOn(stage, 'after')] : [];
  };
  const roadRow = (step: StepKey, index: number, steps: StepKey[], depth: number) => { const on = sameStep(step, chosenStep);
    const first = index === 0; const last = index === steps.length - 1;
    return <li key={`road-${stepId(step)}`} className={`scene-road-item is-${step.side}`}>
      <button type="button" className="scene-road-step" style={{ paddingLeft: 12 + depth * 18 }} aria-pressed={on} data-first={(step.side === 'before' && first) || undefined} data-last={(step.side === 'after' && last) || undefined}
        onClick={() => selectStep(on ? undefined : step)}>
        <span className="row-number" aria-hidden="true" /><span className="scene-road-rail" aria-hidden="true"><span className="scene-road-node" /></span>
        <span className="scene-road-icon" aria-hidden="true"><Icon name={stepIcon(step)} size={14} /></span>
        <span className="scene-road-name">{stepName(stepTexts, step)}</span>
        <span className="scene-road-tag">{stepTexts(step.side === 'before' ? 'legendBefore' : 'legendAfter')}</span>
      </button></li>; };
  const sceneRun: Partial<Record<SceneAction, () => void>> = { start: () => change({ ...definition, startNodeKey: current.key }), duplicate: () => { const result = duplicateScenes(definition, positions, [current.key]); change(result.definition, result.positions); setSelected(result.keys); },
    save: () => setPrefabRequest(request => request + 1), replace: () => setReplacing(true), delete: () => setConfirming(true) };
  const row = (node: Node, depth: number, unconnected = false) => {
    const text = cardText(definition, node); const count = problemsFor(node.key);
    const inTeams = node.stages.some(stage => playsInTeams(definition, node.key, stage, following));
    const music = ownMusicStage(node.stages);
    const selected = node.key === current.key && !end;
    const steps = roadSteps(node); const before = steps.filter(step => step.side === 'before'); const after = steps.filter(step => step.side === 'after');
    const open = selected && steps.length > 0 && roadFolded !== node.key && !rail;
    const stepsLabel = steps.length ? stepTexts(steps.length === 1 ? 'roadStep' : 'roadSteps', { count: steps.length }) : '';
    const sceneRow = <li key={node.key} className={`${unconnected ? 'scene-unconnected ' : ''}scene-road-scene${open ? ' is-open' : ''}`}><button type="button" ref={selected ? selectedMarker : null}
      className={`scene-row${selected ? ' current' : ''}${count ? ' has-problems' : ''}${steps.length ? ' has-steps' : ''}`} style={{ paddingLeft: 12 + depth * 18 }} aria-current={selected ? 'true' : undefined}
      onPointerEnter={event => { if (event.pointerType === 'mouse' && matchMedia(TIMELINE_LAYOUT).matches) setHoveredScene(node.key); }}
      onFocus={event => { if (event.currentTarget.matches(':focus-visible')) { setHoveredScene(undefined); setFocusedScene(node.key); } }} onBlur={() => setFocusedScene(undefined)}
      onContextMenu={event => { event.preventDefault(); openRowMenu(node, event.currentTarget, event.clientX, event.clientY); }}
      onKeyDown={event => {
        if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return;
        event.preventDefault(); openRowMenu(node, event.currentTarget);
      }}
      title={rail ? `${numbers.get(node.key) ?? ''} · ${text.banner || text.title}` : undefined} onClick={() => { if (selected && steps.length && roadFolded === node.key) setRoadFolded(undefined); setSelected([node.key]); setListOpen(false); }}>
      <span className="row-number" aria-hidden="true">{numbers.get(node.key) ?? ''}</span>
      {/* The station: a dot per step before above the icon, a dot per step after below it (none while its roadmap is open). */}
      <span className="row-station" data-up={(open && before.length > 0) || undefined} data-down={(open && after.length > 0) || undefined}
        onPointerEnter={event => { if (!steps.length || open) return; const box = event.currentTarget.getBoundingClientRect(); const end = event.currentTarget.closest('.scene-row')?.getBoundingClientRect().right ?? box.right; setRoadTip({ key: node.key, x: rail ? box.right + 10 : end - 12, y: box.top + box.height / 2 }); }}
        onPointerLeave={() => setRoadTip(undefined)}>
        {!open && before.map(step => <i key={`b-${stepId(step)}`} className="row-dot is-before" aria-hidden="true" />)}
        <span className={`row-icon thumb-${text.kind}${text.input ? ` thumb-${text.input}` : ''}`}><Icon name={sceneIcon(text.kind, text.input)} size={15} /></span>
        {!open && after.map(step => <i key={`a-${stepId(step)}`} className="row-dot is-after" aria-hidden="true" />)}
      </span>
      <span className="row-text"><small><span className="row-kind">{definition.startNodeKey === node.key ? t('start') : ''}{text.kind === 'quizboard' ? text.line : text.label}</span>
        {steps.length > 0 && <span className="row-step-count" title={stepsLabel}><Icon name="route" size={11} /><span aria-hidden="true">{steps.length}</span><span className="visually-hidden">{stepsLabel}</span></span>}</small>
        <span>{text.banner || text.title}</span></span>
      {music && <span className="row-team row-music" title={musicSummary(music)}><Icon name="music" size={12} /><span className="visually-hidden">{musicSummary(music)}</span></span>}
      {inTeams && <span className="row-team" title={translate('editor-flow', 'inTeams')}><Icon name="teams" size={13} /><span className="visually-hidden">{translate('editor-flow', 'inTeamsLabel')}</span></span>}
      <PeerTags peers={peersOn(peers, node.key)} className="row-peers" />
      {count > 0 && <span className="row-problems" aria-label={`${count} problems`}>{count}</span>}
      {steps.length > 0 && !rail && <span className="row-road-chevron" aria-hidden="true" data-open={open || undefined}><Icon name="chevron-right" size={15} /></span>}
    </button>
    {/* Folds the selected scene's roadmap, or opens it again (the chevron at the end of its row). */}
    {selected && steps.length > 0 && !rail && <button type="button" className="row-road-toggle" aria-expanded={open} aria-label={stepTexts(open ? 'roadFold' : 'roadOpen')} title={stepTexts(open ? 'roadFold' : 'roadOpen')}
      onClick={() => setRoadFolded(open ? node.key : undefined)} />}
    </li>;
    if (!open) return sceneRow;
    return [...before.map(step => roadRow(step, before.indexOf(step), before, depth)), sceneRow, ...after.map(step => roadRow(step, after.indexOf(step), after, depth))];
  };
  const listed = rows.flatMap(entry => {
    const hidden = entry.branch.some(id => folded.has(id));
    // A route's heading shows when the routes around it are open, even while its own scenes are folded away.
    const head = entry.via && !entry.branch.slice(0, -1).some(id => folded.has(id)) ? [routeHead(entry)] : [];
    return [...head, ...(hidden ? [] : [row(entry.node, entry.depth)])];
  });
  const currentTitle = (() => { const text = cardText(definition, current); return text.banner || text.title; })();
  const timelineDetail = cardText(definition, definition.nodes.find(node => node.key === (hoveredScene ?? focusedScene)) ?? current);
  const allFolded = routeIds.length > 0 && routeIds.every(id => folded.has(id));
  const currentText = cardText(definition, current);
  const orderKeys = [...rows.map(entry => entry.node.key), ...loose.map(node => node.key)]; const at = orderKeys.indexOf(current.key);
  const endTitle = finaleOf(definition)?.title ?? endTexts('titlePlaceholder', { title: definition.title });
  const addAfter = <button ref={addButton} type="button" className="scene-add-after with-icon small-button ui-press" title={t('addAfter')} aria-label={`${t('addAScene')}: ${t('addAfter')}`}
    disabled={readOnly} aria-expanded={adding === 'scene'} onClick={() => { setListOpen(false); setAdding(adding === 'scene' ? null : 'scene'); }}><Icon name="plus" size={17} /><span>{t('addAScene')}</span></button>;
  const listNav = <nav className="scene-list" aria-label={t('playOrder')} onPointerLeave={() => setHoveredScene(undefined)}>
      <div className="scene-list-head"><h2>{phone ? b('goToSceneTitle') : <>{t('scenes')} <span>{definition.nodes.length}</span></>}</h2>
        <button type="button" className="small-button icon-only scene-rail-toggle" aria-pressed={rail} aria-label={b(rail ? 'showList' : 'foldList')} title={b(rail ? 'showList' : 'foldList')} onClick={() => setRail(!rail)}><Icon name="panel-left" size={16} /></button>
        {routeIds.length > 0 && <button type="button" className="small-button icon-only" aria-label={t(allFolded ? 'unfoldAll' : 'foldAll')} title={t(allFolded ? 'unfoldAll' : 'foldAll')}
          onClick={() => setFolded(allFolded ? new Set() : new Set(routeIds))}><Icon name={allFolded ? 'chevrons-up-down' : 'chevrons-down-up'} size={16} /></button>}
        {compact && !phone && addAfter}</div>
      <ol className="scene-track">{listed}
        {loose.length > 0 && <li className="scene-unconnected-label"><h3>{t('notConnected')}</h3></li>}
        {loose.map(node => row(node, 0, true))}
        {/* Every game ends on it: always the last row, never moved or removed. */}
        <li className="scene-row-end"><button type="button" ref={end ? selectedMarker : null} className={`scene-row${end ? ' current' : ''}${endProblems.length ? ' has-problems' : ''}`} style={{ paddingLeft: 12 }} aria-current={end ? 'true' : undefined} title={rail ? endTexts('heading') : undefined} onClick={() => { setListOpen(false); onEnd(); }}>
          <span className="row-number" aria-hidden="true" /><span className="row-station"><span className="row-icon thumb-scoreboard"><Icon name="trophy" size={15} /></span></span>
          <span className="row-text"><small><span className="row-kind">{endTexts('heading')}</span></small><span>{endTitle}</span></span>
          {endProblems.length > 0 && <span className="row-problems" aria-label={t('problemsN', { count: endProblems.length })}>{endProblems.length}</span>}</button></li>
      </ol>
      {(!compact || phone) && addAfter}
      {roadTip && (() => { const node = definition.nodes.find(entry => entry.key === roadTip.key); const steps = node ? roadSteps(node) : []; if (!node || !steps.length) return null;
        const text = cardText(definition, node);
        return <div className="scene-road-tip" role="tooltip" style={{ left: roadTip.x, top: roadTip.y }}>
          <strong>{stepTexts('roadTip', { scene: text.banner || text.title, count: steps.length })}</strong>
          {steps.map(step => <span key={stepId(step)} className={`is-${step.side}`}><i aria-hidden="true" />{stepName(stepTexts, step)}<small>{stepTexts(step.side === 'before' ? 'legendBefore' : 'legendAfter')}</small></span>)}
        </div>; })()}
      {!rail && definition.nodes.some(node => roadSteps(node).length > 0) && <p className="scene-road-legend" aria-hidden="true"><span className="is-before"><i />{stepTexts('legendBefore')}</span><span className="is-after"><i />{stepTexts('legendAfter')}</span></p>}
      <p className="scene-timeline-detail" aria-hidden="true" title={timelineDetail.banner || timelineDetail.title}>
        <strong>{timelineDetail.label}</strong><span>{timelineDetail.banner || timelineDetail.title}</span>
      </p>
    </nav>;
  const adder = adding === 'scene' && <FloatingMenu anchor={addButton.current} onClose={() => setAdding(null)}><ScenePicker label={t('addAfterLabel')} where={b('goesAfterScene', { name: currentTitle })} onPick={insertAfter} onCancel={() => setAdding(null)} /></FloatingMenu>;
  // Which scene is open: the list beside the canvas, or a switch over it on a phone.
  const picker = <>
    {phone ? <div className="scene-switch">
      <button type="button" className="ui-press" aria-label={b('previousScene')} title={b('previousScene')} disabled={!end && at <= 0} onClick={() => setSelected([end ? current.key : orderKeys[at - 1]!])}><Icon name="chevron-left" size={18} /></button>
      <button type="button" className="scene-switch-name ui-press" aria-haspopup="dialog" aria-expanded={listOpen} aria-label={b('goToScene', { name: end ? endTitle : currentTitle })} onClick={() => setListOpen(true)}>
        <span className={end ? 'row-icon thumb-scoreboard' : `row-icon thumb-${currentText.kind}${currentText.input ? ` thumb-${currentText.input}` : ''}`} aria-hidden="true"><Icon name={end ? 'trophy' : sceneIcon(currentText.kind, currentText.input)} size={14} /></span>
        <span className="scene-switch-title" aria-hidden="true">{end ? endTitle : `${at + 1} · ${currentTitle}`}</span><Icon name="chevron-down" size={15} />{(end ? endProblems : problems).length > 0 && <span className="part-problem" role="img" aria-label={b('hasProblem')} />}</button>
      <button type="button" className="ui-press" aria-label={b('nextScene')} title={b('nextScene')} disabled={end} onClick={() => { const next = orderKeys[at + 1]; if (next) setSelected([next]); else onEnd(); }}><Icon name="chevron-right" size={18} /></button>
    </div> : listNav}
    {phone && listOpen && <Sheet label={t('playOrder')} className="scene-sheet" onClose={() => setListOpen(false)}>{listNav}</Sheet>}
  </>;
  if (end) return <div className={`scene-editor${rail && !phone ? ' rail' : ''}${phone ? ' on-phone' : ''}`}>
    {picker}{adder}
    <EndScreenEditor definition={definition} readOnly={Boolean(readOnly)} problems={endProblems} onSounds={onSounds} onChange={onChange} />
    {d.notice && <p role="status" className="flow-notice">{d.notice}</p>}
  </div>;
  return <BoardSpotContext.Provider value={boardSpots}><CanvasActionsContext.Provider value={canvasActions}><div className={`scene-editor${rail && !phone ? ' rail' : ''}${phone ? ' on-phone' : ''}`}>
    {picker}
    {rowMenu && <ContextMenu label={t('sceneActions')} actions={actionsFor(rowMenu.node)} at={rowMenu.at}
      returnFocus={rowMenu.button} onClose={closeRowMenu} />}
    {/* Floating over the preview, next to the list (on top of everything, so nothing covers it). */}
    {adder}
    <section ref={preview} className="scene-stage" data-grid={grid || undefined} style={grid ? { '--canvas-grid': grid } as CSSProperties : undefined} aria-label={t('preview')} onPointerDown={canvasPointer} onKeyDown={canvasKey} onContextMenu={canvasContext}>
      {!isRoute(current) && current.stages.length > 1 && <div className="part-strip">
        <div className="part-tabs" role="tablist" aria-label={t('partsOf')}>{current.stages.map((stage, position) => { const text = cardText(definition, { key: '\u0000part', stages: [stage] }); const wrong = problems.some(issue => issue.stageIndex === position);
          return <button key={stage.key} role="tab" aria-selected={position === index} aria-label={`Part ${position + 1} · ${partLabel(definition, stage)}`} onClick={() => setPart(position)}>
            <span className="part-top"><span className="part-number" aria-hidden="true">{position + 1}</span>{wrong && <span className="part-problem" role="img" aria-label={b('hasProblem')} />}</span>
            <span className="part-title" aria-hidden="true">{text.title || text.label}</span><span className="part-kind" aria-hidden="true"><Icon name={sceneIcon(text.kind, text.input)} size={11} />{text.label}</span></button>; })}</div>
        {!readOnly && current.stages.length > 1 && <div className="part-tools" role="group" aria-label={t('partN', { number: index + 1, label: partLabel(definition, current.stages[index]!) })}>
          <button type="button" className="ui-press" aria-label={t('movePartUp', { number: index + 1 })} title={b('partEarlier', { number: index + 1 })} disabled={index === 0} onClick={() => movePart(index, index - 1)}><Icon name="chevron-left" size={15} /></button>
          <button type="button" className="ui-press part-remove" aria-label={t('removePart', { number: index + 1 })} title={b('partRemove', { number: index + 1 })} onClick={() => removePart(index)}><Icon name="trash-2" size={14} /></button></div>}
        <button ref={partButton} type="button" className="part-add ui-press" disabled={readOnly} aria-expanded={adding === 'part'} aria-label={t('addPart')} title={b('addPartTitle')} onClick={() => togglePart(partButton.current)}><Icon name="plus" size={16} /><span aria-hidden="true">{b('addPart')}</span></button>
      </div>}
      {adding === 'part' && <FloatingMenu anchor={partFrom} above={(partFrom?.getBoundingClientRect().top ?? 0) > window.innerHeight / 2} onClose={() => setAdding(null)}><ScenePalette label={t('addPart')} only={PART_TYPES} onPick={addPart} onCancel={() => setAdding(null)} /></FloatingMenu>}
      <div className="scene-canvas-tools">
        <div className="segmented" role="group" aria-label={labels('devices')}>
          {(['sharedScreen', 'phone'] as const).map(device => <button key={device} type="button" aria-pressed={canvasDevice === device}
            onClick={() => setCanvasDevice(device)}><Icon name={device === 'phone' ? 'smartphone' : 'monitor'} size={15} />{t(device)}</button>)}
        </div>
        {/* Which phone the preview shows, next to the toggle: only while the phone is shown. */}
        {canvasDevice === 'phone' && <PhoneDevicePicker className="canvas-device-picker" label={t('phoneModel')} />}
        {/* View (page 73): the grid, Position and the Game preview, together behind one button. */}
        {!phone && (canArrange || canLive) && <button ref={viewButton} type="button" className="canvas-view ui-press" aria-haspopup="dialog" aria-expanded={viewing} data-on={live || (canArrange && grid !== 0) || undefined} onClick={() => setViewing(!viewing)}><Icon name="grid-3x3" size={16} />{tools('view')}<Icon name="chevron-down" size={14} /></button>}
        {viewing && <FloatingMenu anchor={viewButton.current} onClose={() => setViewing(false)}><div className="canvas-view-menu" role="dialog" aria-label={tools('view')}>
          {canArrange && <div className="canvas-grid" role="group" aria-label={tools('snapToGrid')} title={tools('snapToGridHint')}><b>{tools('snapToGrid')}</b><div className="segmented">
            {CANVAS_GRIDS.map(size => <button key={size} type="button" aria-pressed={grid === size} onClick={() => setCanvasGrid(size)}>
              {tools(size === 0 ? 'gridOff' : size === 12 ? 'gridCoarse' : size === 24 ? 'gridMedium' : 'gridFine')}</button>)}</div></div>}
          {/* Position (owner, 13 Dec 2026): where each item sits, for every scene type; it stays open while items are picked on the canvas. */}
          {canPlace && <button type="button" className="canvas-position ui-press" aria-haspopup="dialog" onClick={() => { if (placeItem && placeItem !== canvasItem) pickPlaceItem(placeItem); setViewing(false); setPlacing(true); }}><Icon name="move" size={17} />{tools('position')}</button>}
          {canLive && <button type="button" className="canvas-live ui-press" aria-pressed={live} title={tools('gamePreviewHint')}
            onClick={() => { setLive(!live); setViewing(false); if (!live) { setExample(false); setPlacing(false); } }}><Icon name="tv" size={17} />{tools('gamePreview')}{live && <Icon name="check" size={16} />}</button>}
        </div></FloatingMenu>}
        {/* Beside the canvas (over the panel), so nothing on the slide is under it while items are dragged. */}
        {placing && partStage && placeItem && <FloatingMenu anchor={viewButton.current} keepOpenIn={preview.current} beside={(preview.current?.getBoundingClientRect().right ?? 0) + 8} onClose={() => setPlacing(false)}>
          <PlacementMenu stage={partStage} item={placeItem} select={pickPlaceItem}
            edit={editPart}
            measureText={key => measureTextPlacement(preview.current, key)} measureAnswer={key => measureAnswerPlacement(preview.current, key)} /></FloatingMenu>}
        {!phone && !live && placeCount > 1 && !shownStep && <span className="canvas-place"><Dropdown label={stepTexts('placeShown')} value={String(placeIndex)} onChange={value => setPlaceChoice({ part: scenePart, index: Number(value) })}
          options={Array.from({ length: placeCount }, (_, at) => ({ value: String(at), label: stepTexts('placeOf', { n: at + 1, count: placeCount }) }))} /></span>}
        {/* Example: what the placeholders turn into, in a made-up room. Only when the scene has any. */}
        {!live && !shownStep && (example || usesPlaceholders(definition, current.stages[index])) && <button type="button" className="canvas-example ui-press" aria-pressed={example} title={tools('exampleHint')}
          onClick={() => setExample(!example)}><Icon name="braces" size={15} />{tools('example')}</button>}
        {!(phone && calm) && <button type="button" className="try-scene ui-press" aria-haspopup={practiceOnly(tryStage) || !d.can('game.rehearse') ? 'dialog' : undefined} disabled={d.busy} aria-label={`${b('tryIt')}: ${!phone && tryStage?.kind === 'collect' ? panel('tryQuestion') : t('tryScene')}`} title={`${tryName} · ${tools('tryHint')}`} onClick={tryScene}><Icon name="play" size={12} className="bar-filled" />{b('tryIt')}<kbd aria-hidden="true" data-key="T" /></button>}
      </div>
      {/* One quiet line under the tools: how to move what is selected, the Example's room, a won:/lost: name that matches no scene. */}
      <div className="canvas-notes">
        {example ? <span className="canvas-note accent" role="status"><Icon name="braces" size={13} /><strong>{tools('exampleTitle')}</strong>{tools('exampleRoom')}{canvasDevice === 'phone' && ` · ${tools('examplePhone')}`}</span>
          : !live && !readOnly && !phone && canvasDevice === 'sharedScreen' && canvasItem && <span className="canvas-note-hints" aria-hidden="true">{tools('hints')}</span>}
        {!live && screen !== 'play' && <span className="canvas-note accent" role="status"><Icon name="layers" size={13} /><strong>{screenTexts('canvasResults')}</strong>{screenTexts('canvasNoteResults')}</span>}
        {!live && shownStep && !phone && <span className="canvas-note accent" role="status"><Icon name="eye" size={13} />{stepTexts(shownStep.side === 'before' ? 'noteBefore' : 'noteAfter', { step: stepName(stepTexts, shownStep) })}</span>}
        {current.stages[index] && <PlaceholderCheck definition={definition} stage={current.stages[index]!} />}
      </div>
      <PlaceholderFillContext.Provider value={example && current.stages[index] ? exampleFill(exampleTexts(definition, current.stages[index]!), fieldsOf(definition),
        canvasDevice === 'phone' ? { me: 'Bo', myTeam: 'Red' } : { me: roomText('placeholderEveryone'), myTeam: roomText('placeholderEveryTeam') },
        unknownGames(definition, exampleTexts(definition, current.stages[index]!))) : null}>
      <PlaceholderExampleContext.Provider value={example}><LonePlaceholderContext.Provider value={loneExamples(definition, current.key)}><LookTextEdit.Provider value={canvasDevice === 'sharedScreen' && !example ? typeGameText : null}>
      {!live && shownStep && !ownStep ? <FitWidth on={phone && canvasDevice === 'sharedScreen'}><StepPreview key={`${scenePart}:${stepId(shownStep)}:${canvasDevice}`} definition={definition} node={current} index={index} step={shownStep} device={canvasDevice} /></FitWidth>
      : live && current.stages[index] ? <GamePreview nodeKey={current.key} stageKey={current.stages[index]!.key} device={canvasDevice} definition={definition}
        start={d.previewRoom} openBench={() => { if (!d.busy) d.tryOnBench(current.key, current.stages[index]!.key); }}
        follow={(nodeKey, stageKey) => { const node = definition.nodes.find(entry => entry.key === nodeKey); if (!node) return;
          const at = Math.max(0, node.stages.findIndex(stage => stage.key === stageKey));
          if (nodeKey === current.key) setPart(at); else { followPart.current = at; setSelected([nodeKey]); } }} />
      : revealing && phone ? <FitWidth on><ScenePreview key={`${scenePart}:reveal:${placeIndex}`} definition={viewDefinition} node={viewNode} index={index} screen={{ name: 'results' }} device="sharedScreen" phonePicker={false} /></FitWidth>
      : <FitWidth on={phone && canvasDevice === 'sharedScreen'}><ScenePreview key={`${scenePart}:${canvasDevice}:${example}:${screen}:${ownStep ? stepId(ownStep) : ''}:${placeIndex}`} definition={viewDefinition} node={viewNode} index={index}
        screen={ownStep?.name === 'explain' ? { name: 'intro', graphic: screenLook(rawPart, 'intro')?.graphic } : screen === 'play' || ownStep ? undefined : { name: screen, graphic: screenLook(rawPart, screen)?.graphic }}
        under={ownStep && ownStep.name !== 'custom' && ownStep.name !== 'explain' ? <StepPreview layer definition={definition} node={current} index={index} step={ownStep} device="sharedScreen" editText={stepText} /> : undefined}
        stepText={ownStep?.name === 'explain' ? stepText : undefined} device={canvasDevice} phonePicker={false} {...(teamPhase ? { teamPhase } : {})}
        backdrop={ownStep && ownStep.name !== 'explain' ? screenLook(rawPart, ownStep.side === 'before' ? 'intro' : 'results')?.graphic : undefined}
        canvas={canvasDevice === 'sharedScreen' && !phone && !example ? {
          readOnly, selectedText: canvasText, selectText, selectedImage, selectImage, selectedAnswer, selectedAnswers, selectAnswer, selectedMedia, selectMedia, editMedia: () => editMedia(true), edit: editPart,
        } : undefined} /></FitWidth>}
      </LookTextEdit.Provider></LonePlaceholderContext.Provider></PlaceholderExampleContext.Provider></PlaceholderFillContext.Provider>
      {hasSteps && !live && rawPart && <StepLine key={scenePart} stage={rawPart} kind={settingKind(rawPart)} selected={chosenStep} select={selectStep} add={addStep} phone={phone} readOnly={Boolean(readOnly)}
        picture={stepPicture} scenePicture={scenePicture}
        reveal={canReveal} revealing={revealing} setRevealing={on => { if (on) setCanvasDevice('sharedScreen'); setRevealChoice(on ? scenePart : undefined); }} phases={teamPhases ?? boardPhases} territory={Boolean(definition['territory'])} />}
      {problems.some(issue => issue.stageIndex === null || issue.stageIndex === index) && <p className="canvas-problem"><Icon name="triangle-alert" size={15} />{shownProblem!.message}
        {!readOnly && shownSmall && <button type="button" className="canvas-problem-fit" onClick={() => void fitText(shownSmall as FitTarget)}>
          <Icon name="sparkles" size={14} />{tools('suggestFit')}</button>}</p>}
      {customPicture && <MediaLibraryDialog only="image" context={definition.title} onPick={item => addCustomPicture(item.id)} onClose={() => setCustomPicture(false)} />}
      {previewDevice && <ScenePreviewDialog definition={definition} node={current} index={index} initialDevice={previewDevice} returnToEditor onClose={() => setPreviewDevice(undefined)} />}
      {d.notice && <p role="status" className="flow-notice">{d.notice}</p>}
    </section>
    <aside className="scene-props" aria-labelledby="scene-props-heading" data-item={itemPanel || undefined}>
      {itemPanel && partStage && canvasItem ? <SelectionPanel key={`${scenePart}:${canvasItem}`} stage={partStage} item={canvasItem} scene={currentText.banner || currentText.label} deselect={deselect}
        edit={editPart}
        context={`${translate('editor-media', 'forGame', { game: definition.title })}`} />
      : revealing && rawPart ? <RevealPanel key={`${scenePart}:reveal`} stage={rawPart} look={sceneStops(settingKind(rawPart))[1]} readOnly={Boolean(readOnly)}
        addText={onScreen && customBoxes.length < MAX_SCENE_TEXT_BOXES ? addCustomText : undefined} addPicture={onScreen && customImages.length < MAX_SLIDE_IMAGES ? () => setCustomPicture(true) : undefined}
        edit={(update, field = '') => onChange(updateStage(definition, current.key, index, update), `${current.key}:${index}:${field}`)} />
      : boardSpot && quizBoard && boardSpots ? <SquarePanel board={quizBoard} spots={boardSpots} colors={boardLook.colors} onChange={setBoard} />
      : chosenStep && rawPart ? <StepPanel key={`${scenePart}:${stepId(chosenStep)}`} definition={definition} node={current} stage={rawPart} step={chosenStep} edit={editStep} readOnly={Boolean(readOnly)}
        remove={() => removeStep(chosenStep)} useElsewhere={() => setElsewhere(true)}
        {...(ownStep ? { addText: customBoxes.length < MAX_SCENE_TEXT_BOXES ? addCustomText : undefined, addPicture: customImages.length < MAX_SLIDE_IMAGES ? () => setCustomPicture(true) : undefined } : {})} />
      : settingContext && <CalmPanel key={scenePart} context={settingContext} page={calmPage} setPage={setCalmPage} problems={problems.filter(issue => issue.stageIndex === null || issue.stageIndex === index)}
        general={list => list.map((issue, at) => <p key={at} className="calm-problem" role="alert"><Icon name="triangle-alert" size={16} /><span>{issue.message}</span></p>)}
        actions={readOnly || !rawPart ? {} : { ...sceneRun, ...(hasSetup(settingContext.kind) ? { steps: () => onSteps(current.key, rawPart.key) } : {}) }} disabled={{ start: definition.startNodeKey === current.key }} />}
      {replacing && !readOnly && <ReplaceSceneDialog key={current.key} definition={definition} node={current} onChange={next => { change(next); setPart(0); setCalmPage(null); }} onClose={() => setReplacing(false)} />}
      {prefabRequest > 0 && !readOnly && <SavePrefab key={prefabRequest} startOpen
        content={() => prefabFrom(definition, positions, [current.key])} defaultName={cardText(definition, current).title}
        onClose={() => setPrefabRequest(0)} />}
      {confirming && <ConfirmDialog title={t('deleteAsk', { title: cardText(definition, current).title })} text={t('deleteText')} confirm={t('deleteConfirm')}
        onConfirm={() => { const kept = ungrouped(positions, [current.key]); delete kept[current.key]; setConfirming(false); change(deleteScene(definition, current.key), kept); setSelected([]); }} onCancel={() => setConfirming(false)} />}
    </aside>
    {elsewhere && chosenStep && <UseElsewhereDialog definition={definition} node={current} step={chosenStep} apply={keys => useStepElsewhere(chosenStep, keys)} onClose={() => setElsewhere(false)} />}
    {canvasMenu && <ContextMenu label={tools('canvasMenu')} at={canvasMenu.at} onClose={() => setCanvasMenu(undefined)} actions={[
      ...(canvasMenu.item ? [{ label: tools('resetPosition'), icon: 'rotate-ccw' as const, disabled: !partStage || !hasOwnLayout(partStage, canvasMenu.item), onSelect: () => canvasActions.reset(canvasMenu.item) }] : []),
      { label: tools('resetLayout'), icon: 'rotate-ccw' as const, disabled: !partStage || resetSceneLayout(partStage) === partStage, onSelect: () => canvasActions.reset() },
    ]} />}
  </div></CanvasActionsContext.Provider></BoardSpotContext.Provider>;
}

/** On a phone the shared screen is drawn at a laptop's width and scaled down to fit, so it is the whole scene, not a cut-off corner. */
function FitWidth({ on, children }: { on: boolean; children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null); const inner = useRef<HTMLDivElement>(null); const [fit, setFit] = useState({ scale: 1, height: 0 });
  useEffect(() => {
    if (!on || !outer.current || !inner.current) return;
    const measure = () => { const scale = outer.current!.clientWidth / FIT_WIDTH; setFit({ scale, height: inner.current!.offsetHeight * scale }); };
    measure(); const watch = new ResizeObserver(measure); watch.observe(outer.current); watch.observe(inner.current); return () => watch.disconnect();
  }, [on]);
  if (!on) return <>{children}</>;
  return <div ref={outer} className="scene-fit" style={{ height: fit.height || undefined }}><div ref={inner} style={{ width: FIT_WIDTH, transform: `scale(${fit.scale})`, transformOrigin: '0 0' }}>{children}</div></div>;
}
const FIT_WIDTH = 960;

/** A menu floating next to a button, drawn over the page (a fixed layer, so no panel cuts it off). Escape or a click elsewhere closes it. */
function FloatingMenu({ anchor, onClose, children, above = false, keepOpenIn, beside }: { anchor: HTMLElement | null; onClose: () => void; children: ReactNode; above?: boolean; keepOpenIn?: HTMLElement | null; beside?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const rect = anchor?.getBoundingClientRect();
  useEffect(() => {
    const outside = (event: PointerEvent) => { const target = event.target as globalThis.Node; if (!box.current?.contains(target) && !anchor?.contains(target) && !keepOpenIn?.contains(target) && !(target as Element).closest?.('[role=listbox]')) onClose(); };
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') { onClose(); anchor?.focus(); } };
    document.addEventListener('pointerdown', outside, true); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', outside, true); document.removeEventListener('keydown', key); };
  }, [anchor, onClose, keepOpenIn]);
  const top = rect ? Math.min(rect.bottom + 6, window.innerHeight - 200) : 120;
  const maxLeft = window.innerWidth - Math.min(beside === undefined ? 420 : 320, window.innerWidth - 24) - 12;
  const left = Math.max(8, Math.min(beside ?? rect?.left ?? 8, maxLeft));
  if (above && rect) return createPortal(<div ref={box} className="floating-menu" style={{ bottom: window.innerHeight - rect.top + 6, left, maxHeight: `${Math.max(200, rect.top - 18)}px` }}>{children}</div>, anchor?.closest('.editor') ?? document.body);
  return createPortal(<div ref={box} className="floating-menu" style={{ top, left, maxHeight: `calc(100dvh - ${top + 12}px)` }}>{children}</div>, anchor?.closest('.editor') ?? document.body);
}

/** How many steps a scene shows before its question (title card, scores, How it works) and after its reveal. */
export function sceneStepCounts(stages: readonly { [key: string]: unknown }[]) {
  let before = 0; let after = 0;
  for (const stage of stages) {
    before += Object.values((stage['before'] ?? {}) as object).filter(Boolean).length + (stage['explain'] ? 1 : 0);
    after += Object.values((stage['after'] ?? {}) as object).filter(Boolean).length;
  }
  return { before, after };
}
