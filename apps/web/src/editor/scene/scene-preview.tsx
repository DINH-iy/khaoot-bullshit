import { type DrawTogetherSettings, DEFAULT_TEAM_NAMES, MAX_SCENE_TEXT_SCALE, parseMinigameSettings, MIN_SCENE_TEXT_SCALE, defaultTeamColor, type RoundGraphic, type RoundPart, type ScenePhone, type SceneTextStyle } from '@party/contracts';
import { phoneTextStyle } from '../../presentation/phone-look.js';
import { unlockSound } from '../../room-extras/celebrate.js';
import { WheelDisc } from '../../room-extras/show-extras.js';
import { Icon } from '../controls/icons.js';
import { SlideAnswers, answerAccent } from '../../presentation/slide-answers.js';
import { AnswerOptionHandles, measureAnswerPlacement } from './fields/answer-option-handles.js';
import { slidePercent } from '../../presentation/slide-object.js';
import { setAnswerLabel, setAnswerPlacement, setAnswerMarks } from './answer-edits.js';
import { choiceLayout, NumberInputSchema, scenePlaceAwards, scoreChip, type SceneChip, screenTileColumns, type SceneTextBox, type AnswerOption } from '@party/contracts';
import { NumberGuess, NumberScreen, startGuess } from '../../room/number-input.js';
import type { CanvasItem } from './layout-reset.js';
import { useScenePlaceAwards } from '../../presentation/scene-place-awards.js';
import { BrickMapPreview } from '../../minigames/brick-rally/board.js';
import { GraphChart } from '../../minigames/draw-the-graph/graph-chart.js';
import { isDefaultGraphQuestion } from '../../minigames/draw-the-graph/graph-question.js';
import { DotGuessForm } from '../../minigames/count-the-dots/count-dots.js';
import { SpeedRunBoard } from '../../minigames/speed-run/speed-run.js';
import { Fragment, useEffect, useLayoutEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { brickMap, BrickSettingsSchema, GraphSettingsSchema, SAMPLE_GRAPH, MINIGAMES, howToPlayKey, isMinigameKey, answerMark, DEFAULT_MEDIA_LAYOUT, MediaLayoutSchema, SceneMediaSchema, YouTubeClipSchema, mergePresentationTexts, sceneMediaUrl, type SceneTranslations } from '@party/contracts';
import { useLanguage } from '../../i18n/language.js';
import { translate, useTexts } from '../../i18n/texts.js';
import { asGameLanguage } from '../../i18n/game-language.js';
import { DrawBoard } from '../../room/minigame-draw.js';
import { formatRemaining, TimerReadout } from '../../room/stage-timer.js';
import '../../room/question-stage.css';
import { RoundBackdropLayer, RoundIntro, type RoundIntroEditing } from '../../room/round-card.js';
import { placeRoundPart, resizedRoundPart, roundParts, shownRoundParts } from './round-parts.js';
import { RoundPartText } from './fields/round-part-text.js';
import { ChallengeStrip, progressText, questionLabel, ScoreChips } from '../../room/question-stage.js';
import { StepTextEdit } from '../../room/scene-step.js';
import { CardsScreenPreview, hasResultCards, hasResultsPreview, IntroScreenPreview, samplePicture } from './moment-preview.js';
import { ResultPreview, ScoresPreview } from './result-preview.js';
import { buildLook, LookContext, themeClass, useThemeStyle } from '../../presentation/look.js';
import { GameSymbol } from '../../presentation/game-symbol.js';
import { gameDescription, gameName } from '../../presentation/game-names.js';
import { Mark } from '../../presentation/mark-icons.js';
import { AnswerOptionLabel, withAnswerTranslation, PositionedSlideText, SceneTextBoxes, SlideTextLayer, SceneTextContent, sceneTextProps, usesSlideTypography, withoutMarks } from '../../presentation/scene-text.js';
import { DEFAULT_CHIP_PLACEMENT, SlideChip, SlideTimer } from '../../presentation/slide-timer.js';
import { SlideImages } from '../../presentation/slide-images.js';
import { SlideImageHandles } from './fields/slide-image-handles.js';
import { sceneSlideImages, updateSlideImage } from './slide-image-edits.js';
import { SceneComposition } from '../../presentation/scene-composition.js';
import { EyesOnScreen, StageMedia, StageYouTube } from '../../room/stage-media.js';
import { answerFit } from '../../room/answer-fit.js';
import { layerOf } from '../look/layer.js';
import { PhoneQuestion, roomInput } from './phone-question.js';
import { PhoneVote, VoteScreenBallot } from './vote-preview.js';
import { PhoneScores, SampleScoreRows, ScoresScreenHead } from './scores-preview.js';
import { ScreenHead } from '../../room/question-stage.js';
import { playsInTeams } from '../model.js';
import type { RoomSnapshot, TeamScreen } from '@party/contracts';
type RoomStage = NonNullable<RoomSnapshot['view']['stage']>;
import { FormingScreen, hasSetUp, PhoneForming, PhoneTeams, TeamsScreen, type TeamPhase } from './teams-preview.js';
import { MinigameReadyScreen, PhoneMinigameReady, showsMinigameReady } from './minigame-ready.js';
import { cardText, isRoundScene, isWheelScene, isDrawScene, isSharedDraw, withRemappedText, optionsOf, quizKind, uniqueKey, type Definition, type Node, type Stage } from '../model.js';
import { MinigamePractice } from './minigame-practice.js';
import { TogetherPreview, type TogetherMoment } from '../../minigames/draw-together/preview.js';
import { GAME_COVERS } from '../../presentation/game-covers.js';
import { MINIGAME_GROUPS } from '../controls/minigame-groups.js';
import { ScenePractice } from './scene-practice.js';
import { PhoneFrame } from '../../ui/phone-devices.js';
import { ImageHandles } from './fields/image-handles.js';
import { measureTextPlacement, TextBoxHandles } from './fields/text-box-handles.js';
import { LookText } from '../../presentation/look-text.js';
import { CanvasText } from './fields/text-boxes.js';
import { hasSlideTimer, placeSceneCaptains, placeSceneChip, placeSceneTimer, sceneCaptainsPlacement, sceneChipPlacement, sceneTimerPlacement, sceneTimerStyle, placePrimaryText, primaryTextPlacement, placeSlideTextBox, updateBoxLayout, sceneTextBoxes, sceneTextStyle, updateBoxText, updateTextFormat, type HeadChip, type PrimaryTextTarget, type SceneContentTarget, type SceneTextTarget } from './text-edits.js';
import { CanvasToolbar } from './fields/canvas-toolbar.js';
import { QuizBoardPreview } from '../quiz-board/preview.js';
import { useScreenUnits } from './screen-units.js';

// `both`: the shared screen and the phone side by side (Look & feel's “This scene”).
type Device = 'sharedScreen' | 'phone' | 'both';
interface PreviewProps { definition: Definition; node: Node; index: number }
interface CanvasControls {
  readOnly: boolean;
  edit: (change: (stage: Stage) => Stage, field: string) => void;
  selectText: (target: SceneContentTarget) => void;
  /** Nothing when no text is selected on the canvas. */
  selectedText: SceneContentTarget | undefined;
  selectedImage: string | undefined;
  selectImage: (key?: string) => void;
  selectedAnswer: string | undefined;
  /** The answers selected together (Alt-click): they move as one. */
  selectedAnswers?: readonly string[];
  selectAnswer: (key: string, add?: boolean) => void;
  /** The scene's own picture, selected on the canvas. */
  selectedMedia: boolean;
  selectMedia: () => void;
  editMedia: () => void;
}

/** A text the canvas showed shrunk, placed by hand for the first time: its own size becomes what it showed (a placed box
 * of free height grows with its text instead of shrinking it). */
function keepShownSize(stage: Stage, target: SceneTextTarget, scale: number | undefined, fit: number | undefined): Stage {
  if (!fit) return stage;
  return updateTextFormat(stage, target, { scale: Math.max(MIN_SCENE_TEXT_SCALE, Math.min(MAX_SCENE_TEXT_SCALE, Math.round((scale ?? 100) * fit))) });
}

/** Any scene as the room draws it. A quiz board has a preview of its own, except under a step the canvas edits. */
export function ScenePreview(props: Parameters<typeof PlainScenePreview>[0]) {
  const stage = props.node.stages[props.index];
  if (stage?.kind === 'quizboard' && stage['customStep'] !== true && !props.under && !props.screen)
    return <QuizBoardPreview definition={props.definition} node={props.node} index={props.index} device={props.device} editable={Boolean(props.canvas)} phonePicker={props.phonePicker ?? true} />;
  return <PlainScenePreview {...props} />;
}

function PlainScenePreview({ definition, node, index, device, canvas, interactive, compactIntro, phonePicker = true, autoStart = false, togetherMoment = 'draw', screen, under, stepText, backdrop, teamPhase = 'final' }: PreviewProps & {
  /** A step before or after the scene, drawn as the room does under the canvas that edits its own boxes. */ under?: ReactNode;
  /** A step's graphic: the one its side's look puts behind it in the room. */ backdrop?: RoundGraphic | 'beams' | undefined;
  /** Pick teams: which of its three steps is shown (the scene bar's Make teams › Set up › Final teams). */ teamPhase?: TeamPhase;
  /** The chosen step's heading typed in place (How it works' heading on the intro). */ stepText?: ((part: 'heading' | 'line', shown: string) => ReactNode) | undefined;
  /** The intro or the results is shown (scene-screens.ts): its graphic sits behind the canvas. */
  screen?: { name: 'intro' | 'results'; graphic?: RoundGraphic | 'beams' | undefined } | undefined;
  /** Practice starts at once (the Try dialog with both devices), without a Start practice button first. */
  autoStart?: boolean;
  /** Draw together's preview: picking an idea (its Drawing ideas tab) or drawing. */
  togetherMoment?: TogetherMoment;
  device: Device; canvas?: CanvasControls | undefined; interactive?: boolean; compactIntro?: boolean;
  /** false: the phone model is chosen somewhere else on the page (the Scene editor's toolbar). */
  phonePicker?: boolean;
}) {
  const t = useTexts('editor-fields');
  const fields = useTexts('editor-inspector');
  const labels = useTexts('scene-presentation');
  const boxText = useTexts('scene-text-boxes');
  const graphText = useTexts('draw-the-graph');
  const radioGroup = useId();
  const slideRef = useRef<HTMLDivElement>(null);
  useScreenUnits(slideRef);
  // The chips in the top line and under a challenge (owner, 17 Dec 2026): a click selects one, outlined, with a toolbar
  // whose red bin removes it from this scene (its Chips tab adds it back). The room marks them with data-chip.
  const chipsEditable = Boolean(canvas && !canvas.readOnly && device === 'sharedScreen');
  const selectedHeadChip = chipsEditable && canvas!.selectedText?.startsWith('head:') ? canvas!.selectedText.slice(5) : chipsEditable && canvas!.selectedText === 'chip' ? 'points' : null;
  useLayoutEffect(() => {
    const root = slideRef.current; if (!root) return;
    root.querySelectorAll('[data-chip-selected]').forEach(element => element.removeAttribute('data-chip-selected'));
    if (selectedHeadChip) root.querySelector(`[data-chip="${selectedHeadChip}"]`)?.setAttribute('data-chip-selected', '');
  });
  const pickChip = (event: React.MouseEvent<HTMLElement>) => {
    if (!chipsEditable) return;
    const chip = (event.target as HTMLElement).closest<HTMLElement>('[data-chip]')?.dataset['chip'];
    if (!chip) return;
    event.stopPropagation();
    canvas!.selectText(chip === 'points' ? 'chip' : `head:${chip as HeadChip}`);
  };
  const language = useLanguage();
  // The phone shows the scene's own phone title, size and colour, as in the room (presentation/phone-look.ts).
  const phone = node.stages[index]!['phone'] as ScenePhone | undefined;
  const stage = device === 'phone' ? editorPhoneStage(node.stages[index]!, phone) : node.stages[index]!;
  const phoneText = phone?.text && stage['phoneShows'] !== 'nothing' ? <p {...sceneTextProps(phoneTextStyle(undefined, phone, true))} data-phone-text="">{phone.text}</p> : null;
  const boxes = sceneTextBoxes(stage);
  const awards = scenePlaceAwards(stage);
  const editorPlaceText = useScenePlaceAwards(awards, Boolean(canvas && !canvas.readOnly));
  const placeText = useScenePlaceAwards(awards);
  const images = sceneSlideImages(stage);
  const promptStyle = sceneTextStyle(stage, 'promptStyle');
  const titleStyle = sceneTextStyle(stage, 'titleStyle');
  const promptPlacement = primaryTextPlacement(stage, 'promptStyle');
  const titlePlacement = stage.kind === 'info' ? primaryTextPlacement(stage, 'titleStyle') : undefined;
  const editMainText = (field: 'prompt' | 'title', value: string, caret: number) => canvas?.edit(current =>
    withRemappedText(current, { ...current, [field]: value }, field, caret), field);
  const teamForm = stage.kind === 'teams' ? stage['form'] as { split?: { kind: 'count'; teams: number } | { kind: 'sizes'; sizes: unknown[] }; names?: string[]; formation?: 'random' | 'skill' | 'host' | 'players' } | undefined : undefined;
  const teamRules = { ...(teamForm as object), captains: stage['captains'] === true, ...(stage['teamScreen'] ? { screen: stage['teamScreen'] as TeamScreen } : {}) };
  // The game's teams, as a later scene played in them sees them (the first Pick teams scene, its names, colours and captains).
  const gameTeams = useMemo(() => {
    if (stage.kind === 'teams' || !playsInTeams(definition, node.key, stage)) return null;
    const pick = (definition.nodes ?? []).flatMap(entry => entry.stages).find(entry => entry.kind === 'teams');
    const form = pick?.['form'] as { split?: { kind: 'count'; teams: number } | { kind: 'sizes'; sizes: unknown[] }; names?: string[] } | undefined;
    const count = form?.split ? Math.min(8, form.split.kind === 'count' ? form.split.teams : form.split.sizes.length) : 2;
    const ownPlay = stage['play'] as { answers?: string } | undefined;
    const captains = ownPlay?.answers ? ownPlay.answers === 'captain' : pick?.['captains'] === true;
    return { forming: false, formation: 'random', scope: 'game', answers: captains ? 'captain' : 'everyone', points: 'team',
      teams: Array.from({ length: count }, (_, position) => { const name = form?.names?.[position] ?? DEFAULT_TEAM_NAMES[position] ?? String(position + 1);
        return { index: position, name, color: defaultTeamColor(name, position), teamId: `5c0a1e00-0000-4000-8000-00000000077${position}`, targetSize: null, memberIds: [], captainId: null }; }) } as const;
  }, [definition, node.key, stage]);
  // Nothing to set up: the room skips Set up and goes straight to the final teams, so the preview shows those too.
  // Set up while the teams pick nothing themselves (owner, 16 Dec 2026): its screen anyway, marked as skipped in the room.
  const stepTexts = useTexts('scene-steps');
  const setUpSkipped = teamPhase === 'setup' && !hasSetUp(teamRules) ? <p className="canvas-skipped"><Icon name="info" size={13} />{stepTexts('setUpSkipped')}</p> : null;
  const teamCount = teamForm?.split ? Math.min(8, teamForm.split.kind === 'count' ? teamForm.split.teams : teamForm.split.sizes.length) : 0;
  const teamNames = teamCount ? Array.from({ length: teamCount }, (_, position) => teamForm?.names?.[position] ?? DEFAULT_TEAM_NAMES[position] ?? String(position + 1)) : undefined;
  // A Round scene in the standard graphic: numbered by its place among the game's Round scenes (the room counts as played).
  // A show scene drawn in a round graphic without being a round (owner, 15 Dec 2026): its title big, no number or name; its texts are edited in place, not moved.
  const plainGraphic = stage.kind === 'info' && !isRoundScene(stage) && typeof stage['graphic'] === 'string' ? stage['graphic'] as RoundGraphic | 'beams' : undefined;
  const roundIntro = isRoundScene(stage) ? stage['newRound'] as { name?: string; style?: 'own'; graphic?: RoundGraphic; number?: false; final?: true; backdrop?: true }
    : plainGraphic ? { ...(plainGraphic !== 'beams' ? { graphic: plainGraphic } : {}), number: false as const } as { name?: string; style?: 'own'; graphic?: RoundGraphic; number?: false; final?: true; backdrop?: true } : undefined;
  const panelText = useTexts('scene-panel'); const canvasTools = useTexts('scene-canvas-tools');
  const usesGraphic = Boolean(roundIntro && roundIntro.style !== 'own');
  const spunWheel = isWheelScene(stage) ? (definition['wheels'] as { key: string; entries: { label: string }[]; spinSeconds: number; colors?: string[] }[] | undefined)
    ?.find(wheel => wheel.key === (stage['spin'] as { wheel?: string }).wheel) : undefined;
  const gameLook = layerOf(definition, { kind: 'game' });
  const sceneLook = layerOf(definition, { kind: 'scene', nodeKey: node.key, stageIndex: index });
  const look = buildLook({ ...mergePresentationTexts(gameLook, sceneLook), themes: [gameLook.theme, sceneLook.theme] }, language);
  const { theme } = look;
  const gameLanguage = asGameLanguage(language);
  const translations = canvas || !gameLanguage ? undefined : (stage['translations'] as SceneTranslations | undefined)?.[gameLanguage];
  const prompt = translations?.prompt ?? stage.prompt ?? '';
  const title = translations?.title ?? String(stage.title ?? '');
  const visiblePromptStyle = prompt === stage.prompt ? promptStyle : withoutMarks(promptStyle);
  const visibleTitleStyle = title === stage.title ? titleStyle : withoutMarks(titleStyle);
  const slideTypography = Boolean(promptStyle || promptPlacement) || usesSlideTypography(stage.kind);
  const label = stage.kind === 'info' ? title : prompt;
  // A question round's phone is drawn with the room's own parts (head, card, answers), exactly as in the game.
  const phoneRound = !interactive ? roomInput(stage) : null;
  const promptLabel = fields(stage.kind === 'info' ? 'lInfo' : 'lQuestion');
  const timerMs = hasSlideTimer(stage) ? stage.durationMs ?? null : null;
  const timerPlacement = timerMs === null ? undefined : sceneTimerPlacement(stage);
  const sharedTimerStyle = sceneTimerStyle(stage) ?? theme.timerStyle;
  // A question on the shared screen is drawn as the room draws it (canvas page 17, room/question-stage.tsx): the part's
  // number as a chip and the kind of round in the corner, the clock as a ring in the other corner when the style has a ring.
  // A slide laid out by hand too: its placed parts float over the same layout, as in the room (room-screen.tsx).
  // The author's own step before or after a scene (steps/custom-step.ts): an empty slide, its boxes and pictures only.
  const customStep = stage['customStep'] === true;
  const questionStage = device === 'sharedScreen' && !interactive && (stage.kind === 'collect' || stage.kind === 'vote');
  // A challenge on the shared screen as the room draws it (owner, 13 Dec 2026): the head chip, the author's text at its
  // own size, the slim chips (points, The host judges) at the bottom.
  const challengeStage = device === 'sharedScreen' && !interactive && stage.kind === 'challenge';
  // A scoreboard on the shared screen as the room draws it (board RTv_scores): the head line, the title, the rows.
  const scoresStage = device === 'sharedScreen' && !interactive && stage.kind === 'scoreboard';
  // As long as the author laid nothing out by hand: the totals as lanes (results/rounds/scores.tsx, page 60).
  const scoresLanes = scoresStage && stage['round'] !== true && !stage['promptPlacement'] && !(stage['slideImages'] as unknown[] | undefined)?.length && !(stage['textBoxes'] as unknown[] | undefined)?.length && !stage['media'] && !stage['youtube'] ? (stage['show'] as 'players' | 'teams' | 'both' | undefined) ?? 'players' : null;
  // Pick teams on the shared screen as the room draws it once the teams are set (board STv_teams), its title the heading.
  const teamsStage = device === 'sharedScreen' && !interactive && Boolean(teamNames);
  const sampleTeamList = teamNames?.map((name, position) => ({ name, color: defaultTeamColor(name, position) })) ?? [];
  // The chips the scene hides (its Chips tab) and how it scores, as the room's chip (owner, 15 Dec 2026).
  const hiddenChips = (Array.isArray(stage['hideChips']) ? stage['hideChips'] : []) as SceneChip[];
  const sceneScoreChip = hiddenChips.includes('points') ? undefined : scoreChip(stage);
  // A question's text and answers fit their boxes on the canvas as in the room (presentation/fit-text.ts).
  const fitQuestion = device === 'sharedScreen' && !interactive && (stage.kind === 'collect' || stage.kind === 'vote');
  // Writing, drawing and upload rounds: the room's seats that fill as answers come in (board QTv_text), three sample players, empty.
  const seatsHint = questionStage ? ({ text: 'writeHint', drawing: 'drawHint', media: 'uploadHint' } as const)[String((stage['input'] as { kind?: string } | undefined)?.kind) as 'text'] : undefined;
  const previewTimer = (style: typeof sharedTimerStyle) => timerMs === null ? null
    : questionStage && style === 'ring' && !timerPlacement ? <p className="timer q-ring is-running" style={{ '--q-share': '70%' } as CSSProperties}>
      <span className="q-ring-face" aria-hidden="true">{theme.timerShowNumbers === false ? '' : Math.ceil(timerMs / 1000)}</span>
      <span className="visually-hidden">{look.text('timer.left', { time: formatRemaining(timerMs) })}</span></p>
    : <TimerReadout style={style} remaining={timerMs}
    total={timerMs} showNumbers={theme.timerShowNumbers} clockwise={theme.timerTurn !== 'counterclockwise'} text={look.text} />;
  const timer = previewTimer(sharedTimerStyle);

  const input = stage['input'] as { kind?: string; options?: AnswerOption[]; items?: { key: string; label: string }[]; layout?: string } | undefined;
  // The author's layout, else by the number of answers (as the room does).
  const shownLayout = input?.kind === 'choice' ? choiceLayout({ layout: input.layout as 'list' | 'tiles' | undefined, options: input.options ?? [] }) : undefined;
  const options = (stage.kind === 'route' ? optionsOf(node) : input?.options ?? input?.items ?? []).map(option =>
    withAnswerTranslation(option, translations?.labels?.[option.key] ?? option.label));
  const media = SceneMediaSchema.safeParse(stage['media']).data;
  const clip = YouTubeClipSchema.safeParse(stage['youtube']).data;
  const layout = MediaLayoutSchema.safeParse(stage['mediaLayout']).data ?? DEFAULT_MEDIA_LAYOUT;
  const contentMedia = (role: 'display' | 'player') => clip
    ? <StageYouTube key={clip.videoId} clip={clip} label={label} role={role} displayConnected preview />
    : media && <StageMedia key={media.id} media={{ ...media, url: sceneMediaUrl(media.id) }} label={label} role={role} displayConnected preview
      renderPicture={role === 'display' && canvas && !canvas.readOnly ? picture =>
        <ImageHandles layout={layout} selected={canvas.selectedMedia} select={canvas.selectMedia} onChange={patch => canvas.edit(current => ({
          ...current, mediaLayout: { ...(MediaLayoutSchema.safeParse(current['mediaLayout']).data ?? DEFAULT_MEDIA_LAYOUT), ...patch },
        }), 'media-layout')}>{picture}</ImageHandles> : undefined} />;
  const classes = themeClass(theme);
  const style = useThemeStyle(theme);
  const phoneHint = t(stage.kind === 'info' || stage.kind === 'scoreboard' || stage.kind === 'answers' ? 'pWatch'
    : stage.kind === 'challenge' ? 'pHost' : stage.kind === 'minigame' ? 'pMinigame'
    : stage.kind === 'vote' || stage.kind === 'whowrote' || stage.kind === 'aboutplayer' || stage.kind === 'mostlikely' ? 'pVote' : input?.kind === 'text' ? 'pType' : input?.kind === 'media' ? 'pUpload' : input?.kind === 'drawing' ? 'pDraw' : input?.kind === 'order' ? 'pOrder' : 'pChoose');
  const ordered = input?.kind === 'order';
  const numberRound = input?.kind === 'number' ? NumberInputSchema.safeParse(input).data : undefined;
  // A minigame draw shows its cards, as in the room.
  const sharedDraw = isSharedDraw(stage);
  const draw = isDrawScene(stage) || sharedDraw;
  const drawOptions = sharedDraw ? (stage['draw'] as { game: string }[]).flatMap(({ game }) =>
    isMinigameKey(game) ? [{ key: game, label: gameName(game) }] : []) : options;
  const drawHint = translate('play', 'drawWho');
  const scoring = stage['scoring'] as { kind?: string; correctChoiceKey?: string } | undefined;
  const choices = input?.kind === 'choice' ? input.options : undefined;
  const canPlaceAnswers = Boolean(canvas && !canvas.readOnly && choices?.length);
  const placedAnswerCount = choices?.filter(choice => choice.placement).length ?? 0;
  const sharedMedia = contentMedia('display');
  const game = stage['game'];
  const minigame = !sharedDraw && stage.kind === 'minigame' && typeof game === 'string' && isMinigameKey(game) ? game : undefined;
  const compactPhone = interactive && device === 'phone' && Boolean(minigame);
  // A minigame as the room shows it before play (owner, 14 Dec 2026): the game kit's Ready moment, not the scene's title,
  // which the panel edits and the room shows while playing.
  const minigameReady = !interactive && minigame && showsMinigameReady(stage) ? minigame : undefined;
  const together = interactive && minigame === 'draw-together' ? <TogetherPreview settings={(parseMinigameSettings('draw-together', stage['settings']) ?? MINIGAMES['draw-together'].defaults) as DrawTogetherSettings} moment={togetherMoment} screen={device === 'sharedScreen'} /> : null;
  const phoneLabel = compactPhone && minigame === 'draw-the-graph' && isDefaultGraphQuestion(label)
    ? graphText(GraphSettingsSchema.safeParse(stage['settings']).data?.graph ? 'trendQuestion' : 'sampleQuestion')
    : compactPhone && !label && minigame ? gameName(minigame) : label;
  // The scene's On phones (as in the room): only its title, or nothing but “Look at the screen”.
  const phoneShows = stage['phoneShows'] === 'title' || stage['phoneShows'] === 'nothing' ? stage['phoneShows'] : undefined;
  // Only a phone with nothing to do shows the eyes, in the middle; a phone that answers just answers (owner, 16 Dec 2026).
  const lookAtScreen = phoneShows === 'nothing' && (stage.kind === 'info' || stage.kind === 'challenge') ? <EyesOnScreen text={translate('room', 'eyesText')} /> : null;
  const minigameIntro = minigame ? <MinigamePreview stage={stage} game={minigame} text={look.text} compact={Boolean(compactIntro)} /> : null;
  const practice = together && device === 'sharedScreen' ? <LookContext.Provider value={look}>{together}</LookContext.Provider> : interactive ? <LookContext.Provider value={look}>
    {minigame === 'count-the-dots' && device === 'phone' ? <DotGuessForm disabled onResult={() => {}} />
      : minigame ? <MinigamePractice autoStart={autoStart} stage={stage} game={minigame} shared={device === 'sharedScreen'} intro={compactPhone &&
        (minigame === 'cut-the-line' || (minigame === 'draw-the-graph' && !compactIntro)) ? null : minigameIntro} /> : <ScenePractice autoStart={autoStart} definition={definition} stage={stage} options={draw ? drawOptions : options} timerPlacement={device === 'sharedScreen' ? timerPlacement : undefined} timerStyle={device === 'sharedScreen' ? sharedTimerStyle : theme.timerStyle} />}
  </LookContext.Provider> : null;
  // The intro and the results screens (scene-screens.ts) as the room shows them: its intro board, or its revealed answers.
  const part = node.stages.length > 1 ? { index: index + 1, count: node.stages.length } : undefined;
  const introMoment = device === 'sharedScreen' && !interactive && screen?.name === 'intro' && Boolean(stage['explain']);
  const resultsMoment = device === 'sharedScreen' && !interactive && screen?.name === 'results' && hasResultsPreview(stage);
  const moment = introMoment || resultsMoment;
  const minigameCard = minigame && !interactive ? <>
    {minigameIntro}
  </> : null;
  const renderBox = canvas && !canvas.readOnly ? (box: SceneTextBox, index: number) => {
    const target = `box:${box.key}` as const;
    const label = boxText('box', { number: index + 1 });
    const select = () => canvas.selectText(target);
    return <TextBoxHandles key={box.key} boxKey={target} label={label} placement={box.placement} lines={box.lines} rotation={box.layout?.rotation}
      selected={canvas.selectedText === target && !canvas.selectedImage && !canvas.selectedAnswer} onSelect={select}
      onRotate={rotation => canvas.edit(current => updateBoxLayout(current, box.key, { rotation }), `layout-${box.key}`)}
      onPlace={(next, lines, fit) => canvas.edit(current => keepShownSize(placeSlideTextBox(current, box.key, next, lines), target, box.scale, fit), `layout-${box.key}`)}>
      <CanvasText value={box.text} label={label} format={box} readOnly={box.source === 'places'} onFocus={select}
        fit={box.lines !== undefined && (box.overflow ?? 'visible') === 'visible' ? 'wrap' : undefined}
        onMarks={box.source === 'places' ? undefined : marks => canvas.edit(current => updateTextFormat(current, target, { marks: marks.length ? marks : undefined }), `textBox-${box.key}-marks`)}
        onLines={lines => canvas.edit(current => updateTextFormat(current, target, { lines }), `format-${target}`)}
        onChange={(value, caret) => canvas.edit(current => updateBoxText(current, box.key, value, caret), `textBox-${box.key}-text`)} />
    </TextBoxHandles>;
  } : undefined;
  const primaryCanvasText = (target: PrimaryTextTarget) => {
    if (!canvas) return null;
    const isTitle = target === 'titleStyle';
    const field = isTitle ? 'title' : 'prompt';
    const placement = isTitle ? titlePlacement : promptPlacement;
    const format = isTitle ? titleStyle : promptStyle;
    const name = isTitle ? fields('title') : promptLabel;
    const select = () => canvas.selectText(target);
    const content = <CanvasText title={isTitle} main={!isTitle} value={isTitle ? title : prompt} label={name} readOnly={canvas.readOnly}
      fit={!isTitle && fitQuestion && !placement ? 'line' : format?.lines !== undefined && (format.overflow ?? 'visible') === 'visible' ? 'wrap' : undefined}
      format={format} onFocus={select} onChange={(value, caret) => editMainText(field, value, caret)}
      onLines={canvas.readOnly ? undefined : lines => canvas.edit(current => updateTextFormat(current, target, { lines }), `format-${target}`)}
      onMarks={canvas.readOnly ? undefined : marks => canvas.edit(current =>
        updateTextFormat(current, target, { marks: marks.length ? marks : undefined }), `${field}-marks`)} />;
    if (canvas.readOnly) return content;
    return <TextBoxHandles boxKey={target} label={name} placement={placement} lines={format?.lines} rotation={placement?.rotation}
      selected={canvas.selectedText === target && !canvas.selectedImage && !canvas.selectedAnswer} onSelect={select}
      onPlace={(next, lines, fit) => canvas.edit(current => keepShownSize(placePrimaryText(current, target, { ...placement, ...next }, lines), target, format?.scale, fit), `${field}-placement`)}
      onRotate={rotation => {
        const measured = placement ?? measureTextPlacement(slideRef.current, target);
        if (measured) canvas.edit(current => placePrimaryText(current, target, { ...measured, rotation }), `${field}-placement`);
      }}>{content}</TextBoxHandles>;
  };
  const chipPlacement = sceneChipPlacement(stage);
  const editableChip = sceneScoreChip && canvas && !canvas.readOnly && <TextBoxHandles boxKey="chip" label={fields('scoreChip')} className="canvas-score-chip"
    placement={chipPlacement ?? DEFAULT_CHIP_PLACEMENT} lines={undefined} resizeLines={false} resizable={false} rotation={chipPlacement?.rotation}
    selected={canvas.selectedText === 'chip' && !canvas.selectedImage && !canvas.selectedAnswer} onSelect={() => canvas.selectText('chip')}
    onPlace={next => canvas.edit(current => placeSceneChip(current, { ...(chipPlacement ?? DEFAULT_CHIP_PLACEMENT), ...next }), 'chip-placement')}
    onRotate={rotation => canvas.edit(current => placeSceneChip(current, { ...(chipPlacement ?? DEFAULT_CHIP_PLACEMENT), rotation }), 'chip-placement')}>
    <ScoreChips chip={sceneScoreChip} /></TextBoxHandles>;
  // The captains line (a captains' round): its words are the game's own text; dragged, it gets its own place (owner, 16 Dec 2026).
  const captainsPlacement = sceneCaptainsPlacement(stage);
  const captainsShown = questionStage && !moment && gameTeams?.answers === 'captain' && !hiddenChips.includes('captains');
  const captainsHint = <p className="q-captains-hint canvas-captains-hint"><Icon name="crown" size={16} /><LookContext.Provider value={look}><LookText k="answer.captainsOnly" /></LookContext.Provider></p>;
  const editableCaptains = canvas && !canvas.readOnly && <TextBoxHandles boxKey="captains" label={fields('captainsLine')} className="canvas-captains-box"
    placement={captainsPlacement} lines={undefined} resizeLines={false} resizable={false} rotation={captainsPlacement?.rotation}
    selected={canvas.selectedText === 'captains' && !canvas.selectedImage && !canvas.selectedAnswer} onSelect={() => canvas.selectText('captains')}
    onPlace={next => canvas.edit(current => placeSceneCaptains(current, { ...captainsPlacement, ...next }), 'captains-placement')}
    onRotate={rotation => { const at = captainsPlacement ?? measureTextPlacement(slideRef.current, 'captains'); if (at) canvas.edit(current => placeSceneCaptains(current, { ...at, rotation }), 'captains-placement'); }}>
    {captainsHint}</TextBoxHandles>;
  const editableTimer = timer && canvas && !canvas.readOnly && <TextBoxHandles boxKey="timer" label={fields('timer')} className="canvas-countdown"
    placement={timerPlacement} lines={undefined} resizeLines={false} rotation={timerPlacement?.rotation}
    selected={canvas.selectedText === 'timer' && !canvas.selectedImage && !canvas.selectedAnswer} onSelect={() => canvas.selectText('timer')}
    onPlace={next => canvas.edit(current => placeSceneTimer(current, { ...timerPlacement, ...next }), 'timer-placement')}
    onRotate={rotation => {
      const measured = timerPlacement ?? measureTextPlacement(slideRef.current, 'timer');
      if (measured) canvas.edit(current => placeSceneTimer(current, { ...measured, rotation }), 'timer-placement');
    }}>{timer}</TextBoxHandles>;
  // The round graphic, edited in place: its texts are fields in its own lettering, its parts move, size and turn.
  // A measured part gets a little more room than its text needs, so it never wraps once it has a box of its own.
  const measurePart = (part: RoundPart) => { const at = measureTextPlacement(slideRef.current, `round:${part}`); return at && { ...at, width: Math.min(100, Math.round((at.width + 2) * 10) / 10) }; };
  const measureParts = () => Object.fromEntries(shownRoundParts(stage).flatMap(part => { const at = measurePart(part); return at ? [[part, at]] : []; }));
  const roundEditing: RoundIntroEditing | undefined = usesGraphic && roundIntro && canvas && !canvas.readOnly && device === 'sharedScreen' ? {
    content: part => {
      const named = part === 'number' && !plainGraphic && roundIntro.number === false && !roundIntro.final && roundIntro.name?.trim();
      const field = part === 'name' || named ? 'name' : part === 'text' ? 'prompt' : part === 'title' || (roundIntro.number === false && !roundIntro.final) ? 'title' : null;
      if (!field) return undefined;
      // A round without a name shows no name on the graphic (owner, 16 Dec 2026: the empty name's sample word stood
      // behind the number); the Round tab's *Round name* adds one.
      if (field === 'name' && !roundIntro.name?.trim()) return undefined;
      const select = () => canvas.selectText(`round:${part}`);
      if (field === 'name') return <RoundPartText value={roundIntro.name ?? ''} label={panelText('roundName')} placeholder={panelText('roundNamePlaceholder')} onFocus={select}
        onChange={value => canvas.edit(current => { const setup = { ...(current['newRound'] as object) } as Record<string, unknown>;
          if (value.trim()) setup['name'] = value.slice(0, 40); else delete setup['name']; return { ...current, newRound: setup }; }, 'round-name')} />;
      return <RoundPartText value={field === 'title' ? title : prompt} label={field === 'title' ? fields('title') : promptLabel} onFocus={select}
        onChange={(value, caret) => editMainText(field, value, caret)} />;
    },
    frame: (part, node, placement) => plainGraphic ? <Fragment key={part}>{node}</Fragment> : <TextBoxHandles key={part} boxKey={`round:${part}`} label={canvasTools(`roundPart_${part}`)} placement={placement} lines={undefined} resizeLines={false}
      rotation={placement?.rotation} selected={canvas.selectedText === `round:${part}` && !canvas.selectedImage && !canvas.selectedAnswer} onSelect={() => canvas.selectText(`round:${part}`)}
      onPlace={next => { const before = placement ?? measurePart(part); const others = measureParts();
        canvas.edit(current => placeRoundPart(current, part, before ? resizedRoundPart(before, next) : next, others), `round-${part}`); }}
      onRotate={rotation => { const at = placement ?? measurePart(part); const others = measureParts();
        if (at) canvas.edit(current => placeRoundPart(current, part, { ...at, rotation }, others), `round-${part}`); }}>{node}</TextBoxHandles>,
  } : undefined;
  // ▶ Play (owner, 16 Dec 2026): the canvas shows the graphic still; this plays its entrance once over it, as the room does.
  const [replaying, setReplaying] = useState(0);
  // Picking another graphic plays its entrance once from the start (owner, 16 Dec 2026), on this scene only: opening
  // another scene, or another device, plays nothing.
  const pickedGraphic = canvas && device === 'sharedScreen' && usesGraphic && roundIntro ? `${node.key}:${index}:${roundIntro.graphic ?? 'beams'}` : null;
  const lastGraphic = useRef(pickedGraphic);
  // Mount the replay before paint so the finished editing layer never flashes first.
  useLayoutEffect(() => {
    const before = lastGraphic.current; lastGraphic.current = pickedGraphic;
    if (!before || !pickedGraphic || before === pickedGraphic || before.split(':').slice(0, 2).join(':') !== pickedGraphic.split(':').slice(0, 2).join(':')) return;
    unlockSound(); setReplaying(Date.now());
  }, [pickedGraphic]);
  const roundGraphicFor = (replay: boolean) => usesGraphic && roundIntro ? <RoundIntro preview replay={replay} title={title} text={prompt}
    round={{ number: Math.max(1, definition.nodes.filter(entry => isRoundScene(entry.stages[0])).indexOf(node) + 1), ...(roundIntro.name?.trim() && !plainGraphic ? { name: roundIntro.name.trim() } : {}) }}
    intro={{ ...(roundIntro.graphic ? { graphic: roundIntro.graphic } : {}), ...(roundIntro.number === false ? { number: false as const } : {}), ...(roundIntro.final ? { final: true as const } : {}),
      ...(Object.keys(roundParts(stage)).length ? { parts: roundParts(stage) } : {}) }} {...(roundEditing && !replay ? { editing: roundEditing } : {})} /> : null;
  const roundGraphic = roundGraphicFor(false);
  const positionedTitle = titlePlacement && <PositionedSlideText position={titlePlacement} text={title} format={visibleTitleStyle}
    size="heading" rotation={titlePlacement.rotation ?? 0} />;
  const positionedPrompt = (text: string) => promptPlacement && <PositionedSlideText position={promptPlacement} text={text}
    format={text === prompt ? visiblePromptStyle : withoutMarks(visiblePromptStyle)} rotation={promptPlacement.rotation ?? 0} question />;
  const renderAnswer = (option: AnswerOption, position: number) => {
    const mark = ordered ? String(position + 1) : answerMark(theme, position, options.length, stage.kind === 'route');
    const accent = answerAccent(position);
    const content = <>
      {mark && <span className="answer-mark" aria-hidden="true"><Mark text={mark} /></span>}
      {canvas && choices ? <>
        <CanvasText answer fit="line" label={fields('answerOption', { number: position + 1 })} value={option.label} format={option} readOnly={canvas.readOnly}
          onChange={(label, caret) => canvas.edit(current => setAnswerLabel(current, option.key, label, caret), `option-${option.key}`)}
          onMarks={canvas.readOnly ? undefined : marks => canvas.edit(current => setAnswerMarks(current, option.key, marks), `option-${option.key}-marks`)} />
        {scoring?.kind === 'correct-choice' && <input type="radio" name={radioGroup} aria-label={fields('isCorrect', { label: option.label })} checked={scoring.correctChoiceKey === option.key}
          disabled={canvas.readOnly} onChange={() => canvas.edit(current => ({ ...current, scoring: { ...scoring, correctChoiceKey: option.key } }), 'correct')} />}
      </> : <AnswerOptionLabel option={option} />}
    </>;
    const answer = choices?.[position];
    if (canvas && !canvas.readOnly && answer) return <AnswerOptionHandles key={option.key} option={answer}
      index={position} selected={canvas.selectedAnswer === option.key || Boolean(canvas.selectedAnswers?.includes(option.key))} select={add => canvas.selectAnswer(option.key, add)} accent={accent}
      group={canvas.selectedAnswers?.includes(option.key) ? canvas.selectedAnswers : []}
      changeGroup={(placement, dx, dy) => {
        // Each of the others moves by as much; one not placed yet starts where the canvas shows it.
        const moved = (canvas.selectedAnswers ?? []).filter(key => key !== option.key).flatMap(key => {
          const from = choices?.find(choice => choice.key === key)?.placement ?? measureAnswerPlacement(slideRef.current, key);
          return from ? [[key, { ...from, x: slidePercent(from.x + dx), y: slidePercent(from.y + dy) }] as const] : [];
        });
        canvas.edit(current => moved.reduce((next, [key, at]) => setAnswerPlacement(next, key, at), setAnswerPlacement(current, option.key, placement)), 'answer-placement-group');
      }}
      change={placement => canvas.edit(current => setAnswerPlacement(current, option.key, placement), `answer-placement-${option.key}`)}>{content}</AnswerOptionHandles>;
    return <li key={option.key} className={canvas && choices ? 'canvas-answer' : undefined}
      data-fit-text={!canvas && questionStage ? 'line' : undefined}
      data-authored-answer={placedAnswerCount > 0 || Boolean(canvas && choices) || undefined}
      style={{ '--option-accent': accent, '--positioned-answer-color': accent } as React.CSSProperties}>{content}</li>;
  };
  const selectedItem: CanvasItem | undefined = !canvas || canvas.readOnly ? undefined : canvas.selectedMedia ? 'media' : canvas.selectedImage ? `image:${canvas.selectedImage}`
    : canvas.selectedAnswer ? `answer:${canvas.selectedAnswer}` : canvas.selectedText;
  return <div className={canvas ? 'preview scene-canvas' : 'preview'}>
    {canvas && selectedItem && device === 'sharedScreen' && !selectedItem.startsWith('round:') && <CanvasToolbar stage={stage} item={selectedItem} edit={canvas.edit} />}
    {device !== 'phone' && <figure className="tv"><figcaption>{t('sharedScreen')}
      {canvas && !canvas.readOnly && usesSlideTypography(stage.kind) && !roundGraphic && !customStep && !moment && <button type="button" className={`canvas-media-button${media || clip || images.length || !(choices && scoring?.kind === 'correct-choice') ? '' : ' no-media'}`} onClick={canvas.editMedia}>
        {labels(media || clip ? 'editMedia' : 'addMedia')}
      </button>}
    </figcaption>
      {/* Replay the round's animation (owner, 16 Dec 2026): in the screen's top corner, where it is always in view. */}
      {canvas && roundGraphic && device === 'sharedScreen' && <button type="button" className="canvas-play-graphic ui-press" aria-pressed={replaying > 0}
        onClick={() => {
          if (!replaying) unlockSound();
          setReplaying(replaying > 0 ? 0 : Date.now());
        }}><Icon name={replaying ? 'square' : 'rotate-ccw'} size={14} />{labels(replaying ? 'stopAnimation' : 'playAnimation')}</button>}
      <div ref={slideRef} onClickCapture={pickChip} className={`tv-screen room room-display ${classes}${together ? ' q-screen res-on play-on beside-none kit-screen' : ''}`} data-timer-placed={interactive && timerPlacement ? true : undefined} data-question={questionStage || undefined} data-teams={teamsStage || undefined} data-minigame={device === 'sharedScreen' && minigameReady ? '' : undefined} data-scores={(scoresStage && !scoresLanes) || undefined}
        data-slide={challengeStage || (device === 'sharedScreen' && !interactive && stage.kind === 'info' && !roundGraphic) ? '' : undefined} style={style}
        onPointerDown={canvas && !canvas.readOnly ? event => {
          if (!(event.target as HTMLElement).closest('.scene-slide-image')) canvas.selectImage();
        } : undefined}>
        {under && <div className="canvas-step-under">{under}</div>}
        {/* A Round scene in the standard graphic: the room's round intro (room/round-card.tsx). */}
        {roundGraphic}
        {replaying > 0 && device === 'sharedScreen' && <div key={replaying} className="canvas-replay" onAnimationEnd={event => { if ((event.target as Element).classList.contains('canvas-replay')) setReplaying(0); }}>{roundGraphicFor(true)}</div>}
        {roundIntro?.style === 'own' && roundIntro.backdrop && device === 'sharedScreen' && <RoundBackdropLayer preview graphic={roundIntro.graphic} />}
        {(screen?.graphic ?? backdrop) && device === 'sharedScreen' && <RoundBackdropLayer preview graphic={(screen?.graphic ?? backdrop) === 'beams' ? undefined : (screen?.graphic ?? backdrop) as RoundGraphic} />}
        {/* The room's head line (room/question-stage.tsx ScreenHead): the round and game in a chip, the count of answers in the
            middle (three sample players, as the scoreboard's), the clock in the corner. */}
        {/* A scene played in the game's teams: the room's own head line with those teams as chips, and the captains line
            (owner, 16 Dec 2026: the editor and the room must show the same screen). */}
        {(questionStage || challengeStage) && !moment && gameTeams && <div className="canvas-question-head" aria-hidden="true" inert={!chipsEditable || undefined}>
          <ScreenHead stage={{ kind: stage.kind, input: stage['input'] ?? null, prompt, media: stage['media'] ?? null, status: 'ACTIVE', submittedCount: 0, eligibleCount: gameTeams.teams.length,
            answeredIds: [], answeredTeamIds: [], teams: gameTeams, ...(hiddenChips.length ? { hideChips: hiddenChips } : {}), ...(node.stages.length > 1 ? { part: { index: index + 1, count: node.stages.length } } : {}) } as unknown as RoomStage}
            title={String(definition.title ?? '')} players={[]} remaining={null} timerRef={{ current: null }} placedTimer /></div>}
        {(questionStage || challengeStage) && !moment && !gameTeams && (headStage => <div className="canvas-question-head q-screen-head" aria-hidden="true">
          {hiddenChips.includes('label') ? <span /> : <p className="q-screen-chip" data-chip="label">{questionLabel(headStage, String(definition.title ?? ''))}</p>}
          {challengeStage ? <span /> : <div className="q-screen-answered"><p className="progress-line">{progressText(headStage, look.text)}</p></div>}
          <span className="q-screen-timer" /></div>)({ kind: stage.kind, input: stage['input'], prompt, media: stage['media'] ?? null, submittedCount: 0, eligibleCount: 3,
          ...(node.stages.length > 1 ? { part: { index: index + 1, count: node.stages.length } } : {}) } as unknown as Parameters<typeof questionLabel>[0])}
        {scoresStage && !scoresLanes && <ScoresScreenHead gameTitle={String(definition.title ?? '')} />}
        <SlideImages images={images} {...(canvas && !canvas.readOnly ? { renderImage: (image, index) =>
          <SlideImageHandles key={image.key} image={image} index={index} selected={image.key === canvas.selectedImage}
            select={() => canvas.selectImage(image.key)}
            change={patch => canvas.edit(current => updateSlideImage(current, image.key, patch), `slide-image-${image.key}`)} />,
        } : {})} />
        <SlideTextLayer boxes={boxes} placeText={editorPlaceText} {...(renderBox ? { renderBox } : {})}>
          {titlePlacement && !usesGraphic && !moment && (renderBox ? primaryCanvasText('titleStyle') : positionedTitle)}
          {promptPlacement && !usesGraphic && !moment && (renderBox ? primaryCanvasText('promptStyle') : positionedPrompt(prompt))}
          {!interactive && timerPlacement && (editableTimer || <SlideTimer placement={timerPlacement}>{timer}</SlideTimer>)}
          {/* The score chip, placed like the clock: at the bottom middle until the author moves it (as the room shows it). */}
          {captainsShown && captainsPlacement && (editableCaptains || <SlideChip placement={captainsPlacement}>{captainsHint}</SlideChip>)}
          {questionStage && !moment && sceneScoreChip && device === 'sharedScreen' && (editableChip || <SlideChip placement={chipPlacement}><ScoreChips chip={sceneScoreChip} /></SlideChip>)}
        </SlideTextLayer>
        {introMoment ? <LookContext.Provider value={look}><StepTextEdit.Provider value={stepText ?? null}><IntroScreenPreview stage={stage} part={part} /></StepTextEdit.Provider></LookContext.Provider>
          : resultsMoment && hasResultCards(stage) && stage['resultCards'] !== undefined ? <LookContext.Provider value={look}><CardsScreenPreview stage={stage} gameTitle={String(definition.title ?? '')} part={part} /></LookContext.Provider>
          : resultsMoment ? <LookContext.Provider value={look}><ResultPreview stage={stage} prompt={prompt} gameTitle={String(definition.title ?? '')} picture={samplePicture(input?.kind === 'drawing')} /></LookContext.Provider>
          : scoresLanes ? <LookContext.Provider value={look}><ScoresPreview show={scoresLanes} heading={prompt} /></LookContext.Provider> : <>
        <SceneComposition layout={layout} media={sharedMedia}>
          {stage.kind === 'info' && !customStep && !titlePlacement && !usesGraphic && (canvas ? primaryCanvasText('titleStyle')
            : <p {...sceneTextProps(visibleTitleStyle, 'heading')}><SceneTextContent text={title} format={visibleTitleStyle} /></p>)}
          {!promptPlacement && !customStep && !usesGraphic && !teamsStage && !minigameReady && !together && (canvas ? primaryCanvasText('promptStyle')
            : slideTypography ? <p {...sceneTextProps(visiblePromptStyle)} {...(questionStage ? { 'data-fit-text': 'line', 'data-fit-larger': '' } : {})}><SceneTextContent text={prompt} format={visiblePromptStyle} /></p> : <p className="tv-prompt">{prompt}</p>)}
          {/* A question placed by hand floats; its usual place stays, so the answers keep theirs (as in the room). */}
          {promptPlacement && questionStage && <p {...sceneTextProps({ ...(visiblePromptStyle?.size ? { size: visiblePromptStyle.size } : {}), ...(visiblePromptStyle?.scale ? { scale: visiblePromptStyle.scale } : {}) })} data-fit-text="line" aria-hidden="true" data-spacer="">{prompt}</p>}
          <SceneTextBoxes boxes={boxes} placeText={editorPlaceText} phoneColumns={stage['textBoxPhoneColumns'] === true}
            {...(renderBox ? { renderBox } : {})} />
          {/* Board SceneDesktop: a dashed place for media under the text, while the scene has none. */}
          {canvas && !canvas.readOnly && choices && scoring?.kind === 'correct-choice' && !media && !clip && !images.length && !promptPlacement && !titlePlacement && stage['mediaDrop'] !== false && <div className="canvas-media-drop-wrap">
            <button type="button" className="canvas-media-drop" onClick={canvas.editMedia}>
              <Icon name="image" size={16} /><span data-fit-text="line">{labels('addMediaStage')}</span></button>
            {/* The author may not want media here (owner, 16 Dec 2026): × hides the box for this scene; the Media tab still adds it. */}
            <button type="button" className="canvas-media-drop-close" aria-label={labels('hideMediaDrop')} title={labels('hideMediaDrop')}
              onClick={() => canvas.edit(current => ({ ...current, mediaDrop: false }), 'media-drop')}><Icon name="x" size={12} /></button></div>}
        </SceneComposition>
        {/* The captains line where the room puts it: under the question, above the answers. */}
        {captainsShown && !captainsPlacement && (editableCaptains || captainsHint)}
        {/* Board STv_teams: the room's *These are the teams* with sample players, the scene's title as its heading. */}
        {teamsStage && setUpSkipped}
        {teamsStage && teamPhase !== 'final' && <FormingScreen teams={sampleTeamList} phase={teamPhase} rules={teamRules} sceneTitle={prompt} />}
        {teamsStage && teamPhase === 'final' && <TeamsScreen teams={sampleTeamList} sceneTitle={prompt} own={teamRules.screen} title={promptPlacement ? <span aria-hidden="true" /> : canvas ? primaryCanvasText('promptStyle')
          : <span {...sceneTextProps(visiblePromptStyle)}><SceneTextContent text={prompt} format={visiblePromptStyle} /></span>} />}
        {/* Board SceneTypeWheel: the wheel this scene spins, standing still, under its title. */}
        {!interactive && device === 'sharedScreen' && spunWheel && spunWheel.entries.length > 1 && <div className="canvas-wheel" aria-hidden="true">
          <WheelDisc entries={spunWheel.entries.map(entry => entry.label)} index={0} seconds={spunWheel.spinSeconds} spinKey="still" colors={spunWheel.colors} still /></div>}
        {!interactive && !minigameReady && (timerPlacement
          ? <div className="countdown-slot-placeholder" aria-hidden="true">{timer}</div>
          : editableTimer || timer)}
        {minigameReady ? <MinigameReadyScreen stage={stage} game={minigameReady} /> : minigameCard}
        {practice}
        {challengeStage && <ChallengeStrip chip={sceneScoreChip} criteria={stage['criteria'] as { key: string; name: string; awardMilli: string }[] | undefined} judges={!hiddenChips.includes('judges')} />}
        {!interactive && draw && <DrawBoard options={drawOptions} drawn={null} at={null} seed="" waiting={drawHint} />}
        {!interactive && seatsHint && <div className="canvas-seats" aria-hidden="true"><ul className="q-seats" style={{ '--q-cols': 3 } as CSSProperties}>
          {[t('playerOne'), t('playerTwo'), t('playerThree')].map(name => <li key={name}><span className="q-seat"><span>…</span></span><span className="q-seat-name">{name}</span></li>)}
        </ul><p className="q-seats-hint">{translate('room', seatsHint)}</p></div>}
        {/* A vote (board STv_vote): the room's ballot with sample answers and its hint. */}
        {!interactive && device === 'sharedScreen' && stage.kind === 'vote' && <VoteScreenBallot stage={stage} />}
        {/* Guess the number (board QTv_number): the range as a bar. */}
        {!interactive && numberRound && <NumberScreen input={numberRound} />}
        {!interactive && !draw && options.length > placedAnswerCount && <ul data-fit-same className={`${canvas ? `tv-options${choices ? ' options-board' : ''}` : 'options-board'}${ordered ? ' order' : ''}`}
          // A list is the room's list (two columns of rows, room/question-stage.css), not one column of tiles.
          data-list={!ordered && shownLayout === 'list' && (canvas || questionStage) ? '' : undefined}
          data-columns={(canvas || questionStage) && choices && shownLayout === 'tiles' ? screenTileColumns(options.length) : undefined}
          style={canvas || questionStage ? undefined : answerFit(options.map(option => option.label))}>
          {options.map((option, position) => choices?.[position]?.placement
            ? <li key={option.key} className="answer-slot-placeholder" aria-hidden="true">{'\u00a0'}</li>
            : renderAnswer(option, position))}
        </ul>}
        {canPlaceAnswers ? <ul className="scene-slide-layer scene-slide-answers tv-options options-board" data-editable data-fit-same>
          {options.map((option, position) => choices?.[position]?.placement ? renderAnswer(option, position) : null)}
        </ul> : !interactive && choices && <SlideAnswers options={choices.map((choice, index) => withAnswerTranslation(choice, options[index]?.label ?? choice.label))}
          theme={theme} label={fields('answers')} />}
        {/* With a moved answer there is no add place in the grid, but the button keeps its room so nothing else shifts. */}
        {canvas && choices && input && quizKind(input) !== 'true-false' && choices.length < 12 && <button className="canvas-add-answer" type="button" disabled={canvas.readOnly || placedAnswerCount > 0}
          style={placedAnswerCount ? { visibility: 'hidden' } : undefined} aria-hidden={placedAnswerCount ? true : undefined} tabIndex={placedAnswerCount ? -1 : undefined}
          onClick={() => canvas.edit(current => ({ ...current, input: { ...input, options: [...choices, { key: uniqueKey('answer', choices.map(option => option.key)), label: fields('newAnswer') }] } }), 'answers')}>{fields('addAnswer')}</button>}
        {/* Board SceneTypeDuel: the two players with VS between them, as the room shows them while bets are placed. */}
        {stage.kind === 'duel' && !interactive && <div className="duel-stage-preview" aria-hidden="true">
          <p className="duel-stage-kicker">{t('duelKicker')}</p>
          <div className="duel-stage-pair"><span><i className="one" />{t('playerOne')}</span><b>VS</b><span><i className="two" />{t('playerTwo')}</span></div>
        </div>}
        {/* Show answers: a sample card, as the shared screen shows one (the real answers come from the room). */}
        {stage.kind === 'answers' && <div className="tv-answer-sample" aria-hidden="true"><p>{t('answerSample')}</p>
          <span>{stage['names'] === 'shown' ? t('playerOne') : stage['names'] === 'host' ? translate('answers-scene', 'whoWrote') : ''}</span></div>}
        {/* Who wrote this?: a sample card with the question, as the shared screen shows each card. */}
        {stage.kind === 'whowrote' && <div className="tv-answer-sample" aria-hidden="true"><p>{t('answerSample')}</p><span>{translate('who-wrote', 'question')}</span></div>}
        {/* Most likely to…: the first statement, as the shared screen shows each card. */}
        {stage.kind === 'mostlikely' && <div className="tv-answer-sample" aria-hidden="true"><p>{(stage['statements'] as string[] | undefined)?.[0] ?? t('answerSample')}</p></div>}
        {/* Quiz about a player: a sample card, the person and the question, as the shared screen shows each card. */}
        {stage.kind === 'aboutplayer' && <div className="tv-answer-sample" aria-hidden="true"><span>{translate('about-player', 'about', { name: t('playerOne') })}</span><p>{t('answerSample')}</p></div>}
        {stage.kind === 'scoreboard' && <SampleScoreRows />}
        </>}
      </div></figure>}
    {device !== 'sharedScreen' && <PhoneFrame caption={t('phone')} pickerLabel={t('phoneModel')} picker={phonePicker}>{phoneRound ? <div className={`phone-screen room room-player q-phone ${classes}`} style={style}>
        <PhoneQuestion stage={stage} input={phoneRound} prompt={phoneLabel} promptStyle={phoneLabel === prompt ? visiblePromptStyle : withoutMarks(visiblePromptStyle)} gameTitle={String(definition.title ?? '')}
          part={node.stages.length > 1 ? { index: index + 1, count: node.stages.length } : undefined} saveOnTap={(definition['room'] as { saveOnTap?: boolean } | undefined)?.saveOnTap === true}
          showQuestion={(Boolean(phone?.title) || (phone?.question ?? definition['phoneQuestion'] === true)) && phoneShows !== 'nothing'} media={phoneShows ? undefined : contentMedia('player')} layout={layout}
          phoneShows={phoneShows} boxes={<>{phoneText}<SceneTextBoxes boxes={boxes} responsive placeText={placeText} phoneColumns={stage['textBoxPhoneColumns'] === true} /></>} />
        {!phoneShows && <SlideImages images={images} responsive />}
      </div> : stage.kind === 'scoreboard' && !interactive ? <div className={`phone-screen room room-player s-phone ${classes}`} style={style}>
        <PhoneScores prompt={phoneLabel} gameTitle={String(definition.title ?? '')} />
      </div> : stage.kind === 'vote' && !interactive ? <div className={`phone-screen room room-player q-phone ${classes}`} style={style}>
        <PhoneVote stage={stage} prompt={phoneLabel} promptStyle={phoneLabel === prompt ? visiblePromptStyle : withoutMarks(visiblePromptStyle)} gameTitle={String(definition.title ?? '')} />
      </div> : roundGraphic ? <div className={`phone-screen room room-player ${classes}${phoneShows === 'nothing' ? ' eyes-phone' : ''}`} style={style}>
        {/* Eyes on the screen (On phones), as the room shows it while the graphic plays on the shared screen. */}
        {phoneShows === 'nothing' ? <EyesOnScreen text={translate('room', 'eyesRound', { number: 1 })} /> : roundGraphic}</div>
      : minigameReady ? <div className={`phone-screen room room-player q-phone kit-phone ${classes}`} style={style}>
        <PhoneMinigameReady stage={stage} game={minigameReady} />
      </div> : together ? <div className={`phone-screen room room-player q-phone kit-phone ${classes}`} style={style}><LookContext.Provider value={look}>{together}</LookContext.Provider>
      </div> : teamNames && !interactive ? <div className={`phone-screen room room-player q-phone ${classes}`} style={style}>
        {/* Pick teams: the phone as the room draws it once the teams are set (room/teams.tsx), your own team big. */}
        {teamPhase === 'final' ? <PhoneTeams teams={teamNames.map((name, position) => ({ name, color: defaultTeamColor(name, position) }))} sceneTitle={prompt} own={teamRules.screen} />
          : <PhoneForming teams={teamNames.map((name, position) => ({ name, color: defaultTeamColor(name, position) }))} phase={teamPhase} rules={teamRules} sceneTitle={prompt} />}
        {setUpSkipped}
      </div> : compactPhone ? <div className={`phone-screen room room-player q-phone kit-phone ${classes} compact-game-preview`} style={style}>
        {/* Try it: the game as large as on a phone in a room, with Restart under it. */}
        <div className="room-grid"><div className="room-main"><section className="stage-card kind-minigame"><div className="answers-slot">{practice}</div></section></div></div>
      </div> : <div className={`phone-screen room room-player ${classes}`} style={style}>
        <SceneComposition layout={layout} media={phoneShows ? undefined : contentMedia('player')}>
          {stage.kind === 'info' && phoneShows !== 'nothing' && <p {...sceneTextProps(visibleTitleStyle, 'heading')}><SceneTextContent text={phoneLabel} format={visibleTitleStyle} /></p>}
          {!(stage.kind === 'info' ? phoneShows : phoneShows === 'nothing') && ((promptStyle || usesSlideTypography(stage.kind)) ? <p {...sceneTextProps(visiblePromptStyle)}><SceneTextContent text={stage.kind === 'info' ? prompt : phoneLabel}
            format={stage.kind === 'info' || phoneLabel === prompt ? visiblePromptStyle : withoutMarks(visiblePromptStyle)} /></p> : <p className="phone-prompt">{phoneLabel}</p>)}
          {phoneText}
          {!phoneShows && <SceneTextBoxes boxes={boxes} responsive placeText={placeText} phoneColumns={stage['textBoxPhoneColumns'] === true} />}
        </SceneComposition>
        {lookAtScreen}
        {!interactive && previewTimer(theme.timerStyle)}
        {minigameCard}
        {practice}
        {!interactive && draw && <DrawBoard options={drawOptions} drawn={null} at={null} seed="" waiting={drawHint} />}
        {!interactive && numberRound ? <NumberGuess input={numberRound} value={startGuess(numberRound)} locked onChange={() => {}} />
        : !interactive && !minigameCard && !draw && (['collect', 'vote', 'route'].includes(stage.kind) && options.length > 0 && !ordered
          ? (shownLayout === 'tiles' || stage.kind === 'route') ? <fieldset className="tiles" style={answerFit(options.map(option => option.label))}>
            <legend>{look.text('answer.legend')}</legend>
            {options.map((option, index) => {
              const mark = answerMark(theme, index, options.length, stage.kind === 'route');
              return <div key={option.key} className="tile">{mark !== null && <span className="answer-mark tile-mark" aria-hidden="true"><Mark text={mark} /></span>}<AnswerOptionLabel option={option} /></div>;
            })}
          </fieldset> : <div className="phone-list">{options.map(option => <span key={option.key}><AnswerOptionLabel option={option} /></span>)}</div>
          : !lookAtScreen && <p className="phone-hint">{phoneHint}</p>)}
        <SlideImages images={images} responsive />
      </div>}</PhoneFrame>}
  </div>;
}

function MinigamePreview({ stage, game, text, compact }: { stage: Stage; game: keyof typeof MINIGAMES; text: ReturnType<typeof buildLook>['text']; compact: boolean }) {
  const t = useTexts('editor-fields');
  const settings = stage['settings'] as { targetMs?: number; course?: string[] } | undefined;
  const explanation = stage['explain'] as { text?: string } | undefined;
  const target = game === 'stop-clock' ? ((settings?.targetMs ?? MINIGAMES['stop-clock'].defaults.targetMs) / 1000).toLocaleString() : null;
  const cue = game === 'stop-clock' ? text('minigame.stop') : game === 'reaction' ? text('minigame.go') : game === 'lucky-doors' ? text('minigame.pickDoor') : null;
  const cover = GAME_COVERS[game]; const group = MINIGAME_GROUPS.find(entry => entry.games.includes(game));
  return <div className={`minigame-preview${compact ? ' configuration-game-intro' : ''}`} style={{ '--cover-glow': cover.glow, '--cover-dark': cover.dark } as CSSProperties}>
    {/* Board Minigame: the kind of game in the game's colour over its symbol (on the shared screen they stand above the title). */}
    {!compact && <p className="minigame-preview-kicker">{t('minigameKicker', { group: group?.name ?? '' }).replace(/ · $/, '')}</p>}
    {game === 'speed-run' ? <SpeedRunBoard {...(settings?.course ? { course: settings.course } : {})} />
      : game === 'brick-rally' ? <BrickMapPreview map={brickMap(BrickSettingsSchema.safeParse(settings).data)} label={gameName(game)} />
      : game === 'draw-the-graph' ? <GraphChart chart={GraphSettingsSchema.safeParse(settings).data?.graph ?? SAMPLE_GRAPH} />
      : <div className={`minigame-preview-symbol game-${game}`} aria-hidden="true">
      <GameSymbol game={game} />
    </div>}
    <div className="minigame-preview-copy">
      {!compact && <h3>{gameName(game)}</h3>}
      {(!compact || game !== 'draw-the-graph') && <p>{compact ? gameDescription(game) : explanation?.text || text(howToPlayKey(game))}</p>}
      {target && <p className="minigame-preview-target"><span>{t('target')}</span><strong>{target} {t('sec')}</strong></p>}
    </div>
    {!compact && cue && <span className="minigame-preview-cue">{cue}</span>}
  </div>;
}

export function ScenePreviewDialog({ onClose, initialDevice, compactIntro = false, returnToEditor: _returnToEditor, ...preview }: PreviewProps & {
  initialDevice: Device; onClose: () => void; compactIntro?: boolean; returnToEditor?: boolean;
}) {
  const t = useTexts('editor-fields');
  const labels = useTexts('scene-presentation');
  const practice = useTexts('scene-practice');
  // On a phone the page opens on the phone: that is the device in your hand (board PhoneTry).
  const [device, setDevice] = useState<Device>(() => matchMedia('(max-width: 640px)').matches ? 'phone' : initialDevice);
  const [part, setPart] = useState(preview.index);
  const index = Math.min(part, preview.node.stages.length - 1);
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const element = dialog.current;
    element?.showModal();
    return () => { element?.close(); previous?.focus(); };
  }, []);
  const name = cardText(preview.definition, preview.node); const bar = useTexts('editor-bar');
  // Board SceneTry: on a wide window the shared screen and the phone stand side by side and the phone is the one you play on.
  // A minigame is played on one device at a time (its shared screen has a live view of its own), as is everything on a narrow window.
  // Either way practice starts as the dialog opens (board PhoneTry; owner, 9 Dec 2026).
  const [wide, setWide] = useState(() => matchMedia('(min-width: 1000px)').matches);
  useEffect(() => {
    const query = matchMedia('(min-width: 1000px)'); const update = () => setWide(query.matches);
    query.addEventListener('change', update); return () => query.removeEventListener('change', update);
  }, []);
  const stage = preview.node.stages[index];
  const both = wide && stage?.kind !== 'minigame';
  const key = `${preview.node.key}:${stage?.key}`;
  const parts = preview.node.stages.length;
  // Named "Preview" for assistive technology as before; what is shown is the board's "Try: <scene>" (SceneTry).
  return <dialog ref={dialog} className={`scene-preview-dialog try-dialog${both ? ' try-both' : ''}${!both && device === 'phone' ? ' phone-preview-dialog' : ''}`} aria-label={t('preview')}
    onCancel={event => { event.preventDefault(); event.stopPropagation(); onClose(); }}
    onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="scene-preview-window">
      <header><h2 id={title}>{bar('tryTitle', { name: name.banner || name.title })}</h2>
        <p className="practice-note">{practice('practice')}</p>
        <span className="try-gap" />
        {!both && <div className="segmented" role="group" aria-label={labels('devices')}>
          {(['sharedScreen', 'phone'] as const).map(choice => <button key={choice} type="button" aria-pressed={device === choice} onClick={() => setDevice(choice)}>{t(choice)}</button>)}
        </div>}
        <button type="button" className="try-back" autoFocus onClick={onClose}>{bar('tryBack')}</button>
      </header>
      <div className="try-body">
        {both ? <>
          <ScenePreview key={`${key}:screen`} {...preview} index={index} device="sharedScreen" />
          <ScenePreview key={`${key}:phone`} {...preview} index={index} device="phone" interactive autoStart compactIntro={compactIntro} />
        </> : <ScenePreview key={key} {...preview} index={index} device={device} interactive autoStart
          compactIntro={compactIntro || (device === 'sharedScreen' && stage?.['game'] === 'draw-the-graph')} />}
      </div>
      <footer className="try-foot">
        {parts > 1 && <div className="practice-parts">
          <button type="button" className="icon-only" aria-label={practice('previous')} title={practice('previous')} disabled={index === 0} onClick={() => setPart(index - 1)}><Icon name="chevron-left" size={16} /></button>
          <span>{practice('part', { part: index + 1, total: parts })}</span>
          <button type="button" className="icon-only" aria-label={practice('next')} title={practice('next')} disabled={index + 1 >= parts} onClick={() => setPart(index + 1)}><Icon name="chevron-right" size={16} /></button>
        </div>}
        <p className="practice-foot">{bar('tryFoot')}</p>
      </footer>
    </div>
  </dialog>;
}

/** The scene as the editor's phone shows it: the phone's own title in place of the question or the slide's title. */
function editorPhoneStage(stage: Node['stages'][number], phone: ScenePhone | undefined): Node['stages'][number] {
  if (!phone || (!phone.title && phone.scale === undefined && !phone.color)) return stage;
  const field = stage.kind === 'info' ? 'title' : 'prompt'; const styleField = field === 'title' ? 'titleStyle' : 'promptStyle';
  return { ...stage, ...(phone.title ? { [field]: phone.title } : {}), [styleField]: phoneTextStyle(stage[styleField] as SceneTextStyle | undefined, phone, Boolean(phone.title)) };
}
