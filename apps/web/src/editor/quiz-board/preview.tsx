import { useContext, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { answerSecondsOf, everybodyAnswers, hasQuestion, isPlayable, lastQuestion, mergePresentationTexts, QuizBoardSchema, sceneMediaUrl, squareAt, squareChoices, type QuizBoard, type QuizBoardView, type RoomSnapshot } from '@party/contracts';
import { useLanguage } from '../../i18n/language.js';
import { useTexts } from '../../i18n/texts.js';
import { Icon } from '../../presentation/icons.js';
import { buildLook, LookContext, themeClass, useThemeStyle } from '../../presentation/look.js';
import { boardGrid } from '../../quiz-board/measure.js';
import { QuizBoardPhone } from '../../quiz-board/phone.js';
import { QuizBoardScreen } from '../../quiz-board/screen.js';
import { at } from '../../results/parts.js';
import { sample } from '../../results/samples/minigames.js';
import { PhoneFrame } from '../../ui/phone-devices.js';
import { layerOf } from '../look/layer.js';
import { playsInTeams, type Definition, type Node, type Stage } from '../model.js';
import { useScreenUnits } from '../scene/screen-units.js';
import { BoardSpotContext, type BoardSpot } from './spot.js';
import './preview.css';

type RoomStage = NonNullable<RoomSnapshot['view']['stage']>;
/** The board as it was typed: checked, but not the checked copy, which has no space at the end of a word that is still being typed. */
export const boardOf = (stage: Stage | undefined): QuizBoard | null => QuizBoardSchema.safeParse(stage?.['board']).success ? stage!['board'] as QuizBoard : null;

/** The board in a made-up room of four, as the room draws it. `all`: also the squares still empty, for who fills them in. */
export function sampleBoard(stage: Stage, board: QuizBoard, teams: boolean, spot: BoardSpot | null, all: boolean, waiting: string) {
  const { state } = sample('clock', 4, { teams: teams ? 2 : 0 }); const { minigame: _game, reveal: _reveal, ...rest } = state.view.stage as RoomStage & { minigame?: unknown; reveal?: unknown };
  const seats = teams ? (rest.teams?.teams ?? []).map(team => team.teamId!) : state.players.map(player => player.id); const square = spot && squareAt(board, spot.place); const empty = !board.categories.some(category => category.squares.some(entry => isPlayable(board, entry)));
  const media: Partial<NonNullable<QuizBoardView['question']>> = square?.media ? { media: { ...square.media, url: sceneMediaUrl(square.media.id) }, shows: square.media.kind } : square?.youtube ? { youtube: square.youtube, shows: 'video' } : {};
  // Everybody chooses: the choices are part of the question. In the game their places are drawn anew.
  const choices = everybodyAnswers(board) ? squareChoices(square) : []; const asks = square?.question || (hasQuestion(square) ? '' : waiting);
  const view: QuizBoardView = { answering: everybodyAnswers(board) ? 'everybody' : 'buzz', seconds: answerSecondsOf(board), hasLast: Boolean(lastQuestion(board)), phase: spot ? spot.answer ? 'shown' : choices.length ? 'everybody' : 'read' : 'board', teams, categories: board.categories.map(category => category.name), rows: board.rows.map(row => ({ right: row.right, wrong: row.wrong ?? row.right })),
    squares: board.categories.flatMap((_, category) => board.rows.flatMap((_row, row) => all || empty || isPlayable(board, squareAt(board, { category, row })) ? [{ category, row, state: 'free' as const }] : [])),
    picker: seats[1] ?? null, shields: [], turn: 1, question: spot ? { ...spot.place, text: spot.answer ? square?.question ?? '' : asks, ...media, out: [], nobodyLeft: false, buzz: null, clock: null, judged: null, ...(spot.answer ? { answer: square?.answer || square?.question || waiting } : choices.length ? { choices: [choices[1]!, choices[0]!, ...choices.slice(2)], answered: [] } : {}) } : null };
  const shown = { ...rest, kind: 'quizboard', status: 'ACTIVE', revealed: false, prompt: stage.prompt ?? '', quizBoard: view } as unknown as RoomStage;
  return { view, stage: shown, state: { ...state, settings: { ...state.settings, showScores: true }, view: { ...state.view, status: 'RUNNING', stage: shown, standings: [], teamStandings: [] } } as RoomSnapshot };
}

/** The scene's own look: its colours and letters, also for what the editor's panels show of the board. */
export function useBoardLook(definition: Definition, node: Node, index: number) {
  const language = useLanguage(); const gameLook = layerOf(definition, { kind: 'game' }); const sceneLook = layerOf(definition, { kind: 'scene', nodeKey: node.key, stageIndex: index });
  const look = buildLook({ ...mergePresentationTexts(gameLook, sceneLook), themes: [gameLook.theme, sceneLook.theme] }, language); const style = useThemeStyle(look.theme);
  return { look, classes: themeClass(look.theme), style, colors: Object.fromEntries(Object.entries(style).filter(([key]) => /^--(a\d|a-text|r-bg1|r-text|r-heading-font)$/.test(key))) as CSSProperties };
}

/** A quiz board on the editor's canvas and in its previews (canvas page 70): the room's own screens, and squares to click. */
export function QuizBoardPreview({ definition, node, index, device, editable = false, phonePicker = true }: { definition: Definition; node: Node; index: number; device: 'sharedScreen' | 'phone' | 'both'; editable?: boolean; phonePicker?: boolean }) {
  const t = useTexts('editor-fields'); const say = useTexts('quiz-board-editor'); const name = useTexts('quiz-board'); const spots = useContext(BoardSpotContext); const slide = useRef<HTMLDivElement>(null); useScreenUnits(slide);
  const stage = node.stages[index]!; const board = boardOf(stage); const spot = (editable || spots?.picture) && spots?.spot && board && spots.spot.place.category < board.categories.length && spots.spot.place.row < board.rows.length ? spots.spot : null;
  const { look, classes, style } = useBoardLook(definition, node, index);
  const teams = playsInTeams(definition, node.key, stage); const waiting = say(spot?.answer ? 'noAnswerYet' : 'typeQuestion');
  const shown = useMemo(() => board && sampleBoard(stage, board, teams, spot, editable, waiting), [stage, teams, spot, editable, waiting]);
  if (!board || !shown) return <div className="preview"><p className="hint" role="alert">{say('broken')}</p></div>;
  const mine = { seat: shown.view.picker!, early: false }; const phoneView: QuizBoardView = { ...shown.view, mine };
  const phoneState = { ...shown.state, role: 'player' as const, selfPlayerId: shown.state.players[1]!.id };
  return <LookContext.Provider value={look}><div className={editable ? 'preview scene-canvas' : 'preview'}>
    {device !== 'phone' && <figure className="tv"><figcaption>{t('sharedScreen')}</figcaption>
      <div ref={slide} className={`tv-screen room room-display q-screen res-on qbe-screen ${classes}`} style={style}><div className="room-grid" inert><div className="room-main"><div className="results-slot">
        <QuizBoardScreen key={spot ? `${spot.place.category}:${spot.place.row}:${spot.answer}` : 'board'} state={shown.state} stage={shown.stage} view={shown.view} offset={0} /></div></div></div>
        {editable && spots && (spot ? !spot.answer && spots.type && <TypeOnCanvas key={`${spot.place.category}:${spot.place.row}:${shown.view.question?.shows ?? ''}`} slide={slide} value={squareAt(board, spot.place)?.question ?? ''} label={say('question')} onChange={spots.type} color={spot.place.category} media={Boolean(shown.view.question?.shows)} choices={Boolean(shown.view.question?.choices)} />
          : <div className="res qbe-layer"><div className="res-board">{shown.view.squares.map(square => { const { x, y, width, height } = boardGrid(board.categories.length, board.rows.length, 3).square(square.category, square.row); const empty = !isPlayable(board, squareAt(board, square));
            return <button key={`${square.category}:${square.row}`} type="button" className={`qbe-square${empty ? ' is-empty' : ''}`} style={at(x, y, width, height)} aria-label={`${name('pickSquare', { category: board.categories[square.category]!.name, points: board.rows[square.row]!.right })}${empty ? `, ${say('empty')}` : ''}`}
              onClick={() => spots.pick({ place: { category: square.category, row: square.row }, answer: false, focus: true })}>{empty && <Icon name="plus" size={18} />}</button>; })}</div></div>)}
      </div></figure>}
    {device !== 'sharedScreen' && <PhoneFrame caption={t('phone')} pickerLabel={t('phoneModel')} picker={phonePicker}><div className={`phone-screen room room-player q-phone qb-phone ${classes}`} style={style}>
      <div className="room-grid" inert><div className="room-main"><QuizBoardPhone state={phoneState} stage={{ ...shown.stage, quizBoard: phoneView }} view={phoneView} offset={0} disabled send={() => {}} /></div></div></div></PhoneFrame>}
  </div></LookContext.Provider>;
}

/** Typing the question on the canvas itself: a field over the words, in their own size, which they give up while it has the focus. */
function TypeOnCanvas({ slide, value, label, onChange, color, media, choices }: { media: boolean; choices: boolean; slide: { current: HTMLDivElement | null }; value: string; label: string; onChange: (text: string) => void; color: number }) {
  const [on, setOn] = useState(false); const [size, setSize] = useState<CSSProperties>({});
  useLayoutEffect(() => {
    const words = slide.current?.querySelector<HTMLElement>('.qb-words .qb-big'); if (!words) return;
    const read = () => { const own = getComputedStyle(words); setSize({ fontSize: own.fontSize, fontFamily: own.fontFamily, lineHeight: own.lineHeight }); };
    const wait = requestAnimationFrame(read); const watch = new ResizeObserver(read); watch.observe(words); return () => { cancelAnimationFrame(wait); watch.disconnect(); };
  }, [value, slide]);
  return <div className="res qbe-layer"><div className="res-board"><label className={`qbe-type${on ? ' is-on' : ''}`} style={{ ...at(64, 116, media && choices ? 645 : 1312, media ? 112 : choices ? 240 : 560), '--c': `var(--a${color % 8 + 1})` } as CSSProperties}>
    <textarea aria-label={label} value={value} maxLength={300} rows={1} style={size} spellCheck onFocus={() => setOn(true)} onBlur={() => setOn(false)} onKeyDown={event => event.stopPropagation()} onChange={event => onChange(event.target.value.replace(/\n/g, ' '))} /></label></div></div>;
}
