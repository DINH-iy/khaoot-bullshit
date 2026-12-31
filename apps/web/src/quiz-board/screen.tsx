import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { QuizBoardView, RoomSnapshot } from '@party/contracts';
import { useFit } from '../how-it-works/fit.js';
import { useReducedMotion } from '../how-it-works/timeline.js';
import { useTexts } from '../i18n/texts.js';
import { Icon } from '../presentation/icons.js';
import type { Stage } from '../results/model.js';
import { at, f, Face, u } from '../results/parts.js';
import { personOf } from '../results/model.js';
import { boardGrid, type Box } from './measure.js';
import { Clip, type ClipLink } from './clip.js';
import { Choices, EverybodyFoot, Results } from './everybody-screen.js';
import { LastScreen } from './last-screen.js';
import { categoryColor, change, seatOf, seatsOf, useSeconds, type BoardQuestion, type Seat } from './model.js';
import { AllIn, Choosing, Moved, PowerChip, PowerPanel } from './power-screen.js';
import { powerName, useMoment } from './powers.js';
import { Bell, face, Faces, Strip, TeamLetter, Words } from './screen-parts.js';
import './screen.css';

interface Props { state: RoomSnapshot; stage: Stage; view: QuizBoardView; offset: number;
  /** Where the question's sound and video play, and the host's buttons for them. */ clip?: ClipLink | undefined }
/** How long a square takes to become the question: it lights up, grows, and the words come. */
const GROW_MS = 800;

/**
 * The quiz board on the shared screen (page 70): the board and who picks, then the picked square grows into the
 * question. Places and sizes are the boards', in board units of 1440 × 810 (results/parts.tsx).
 */
export function QuizBoardScreen({ state, stage, view, offset, clip }: Props) {
  const root = useRef<HTMLElement>(null); const t = useTexts('quiz-board'); const reduced = useReducedMotion();
  const { question } = view; const seats = seatsOf(state, stage, view);
  // A question grows only on a screen that saw its square on the board: a reload shows it as it is.
  const before = useRef(view.phase); const [growing, setGrowing] = useState<number | null>(null); const [played, setPlayed] = useState<string | null>(null);
  useLayoutEffect(() => {
    if (view.phase !== 'board' && question && before.current === 'board') setGrowing(view.turn);
    if (question) setPlayed(`${question.category}:${question.row}`);
    before.current = view.phase;
  }, [view.phase, view.turn, question?.category, question?.row]);
  useEffect(() => { if (growing === null) return; const timer = setTimeout(() => setGrowing(null), GROW_MS + 100); return () => clearTimeout(timer); }, [growing]);
  const moment = useMoment(view); const grows = growing === view.turn && (view.phase === 'read' || moment === 'power');
  useFit(root, [view.phase, view.turn, moment, question?.stake, question?.moved?.from, question?.judged?.playerId, question?.buzz?.playerId, question?.choices?.length, view.last?.at, view.last?.answer, ...view.categories].join('|'));
  const picker = view.picker ? seatOf(state, stage, view, view.picker) : null;
  const board = view.phase === 'board' || view.phase === 'end' || !question; const { last } = view; const all = { state, stage, view, seats };
  // All in has its own screen while they bet; steal, swap and freeze have one for who, and one for what it did.
  const own = !question || last || board || moment === 'power' || moment === 'right' ? null : view.phase === 'stake' || moment === 'bet' ? <AllIn {...all} name={stage.prompt.trim() || t('name')} />
    : view.phase === 'choose' && question.judged ? <Choosing {...all} question={question} /> : view.phase === 'shown' && question.moved ? <Moved {...all} moved={question.moved} /> : null;
  return <section ref={root} className={`res qb${reduced ? ' is-calm' : ''}${state.view.status === 'PAUSED' ? ' is-paused' : ''}`} aria-labelledby="stage-heading">
    <h2 id="stage-heading" className="visually-hidden">{last ? last.answer || last.text || last.category : board ? stage.prompt || t('name') : question.text}</h2>
    <div className="res-board">
      {last && <LastScreen state={state} stage={stage} view={view} last={last} seats={seats} clip={clip} />}
      {!last && (board || grows) && <Board view={view} state={state} picker={picker} seats={seats} name={stage.prompt.trim() || t('name')} fresh={view.turn === 0} played={board ? played : null} lit={grows ? question : null} leaving={grows} />}
      {own}{!last && !board && !own && <Question key={view.turn} state={state} stage={stage} view={view} question={question} seats={seats} offset={offset} grows={grows} clip={clip} power={moment === 'power'} picker={picker} />}
    </div>
    <div className="visually-hidden" role="status"><Spoken state={state} stage={stage} view={view} picker={picker} /></div>
  </section>;
}

function Spoken({ state, stage, view, picker }: Omit<Props, 'offset'> & { picker: Seat | null }) {
  const t = useTexts('quiz-board'); const { question, last } = view;
  if (last) return <>{t('last')}: {last.answer || last.text || last.category}</>;
  if (!question) return picker && view.phase === 'board' ? <>{t(view.teams ? 'teamPicks' : 'picks', { name: picker.name })}</> : null;
  if (view.phase === 'stake') return <>{t('allIn')} {picker && t('bets', { name: picker.name })}</>;
  if (question.moved) return <>{t(question.moved.kind === 'steal' ? 'stealsFrom' : question.moved.kind === 'swap' ? 'swapsWith' : question.moved.kind === 'freeze' ? 'freezes' : 'robinTakes', { name: seatOf(state, stage, view, question.moved.to).name, other: seatOf(state, stage, view, question.moved.from).name })}</>;
  if (question.buzz) return <>{t('wasFirst', { name: personOf(state, question.buzz.playerId).name })}</>;
  if (view.phase === 'shown') return <>{question.answer}{question.judged?.right ? `, ${seatOf(state, stage, view, question.judged.seat).name} ${change(question.judged.points)}` : ''}</>;
  return view.phase === 'open' ? <>{t(question.judged ? 'whoElse' : 'buzz')}</> : question.power && view.phase === 'read' ? <>{powerName(question.power)}</> : null;
}

const shape = ({ x, y, width, height }: Box): CSSProperties => at(x, y, width, height);

function Board({ view, state, picker, seats, name, fresh, played, lit, leaving }: Pick<Props, 'view' | 'state'> & { picker: Seat | null; seats: Seat[]; name: string; fresh: boolean; played: string | null; lit: BoardQuestion | null; leaving: boolean }) {
  const t = useTexts('quiz-board');
  const longest = Math.max(...view.rows.map(row => String(row.right).length)); const grid = boardGrid(view.categories.length, view.rows.length, longest);
  return <div className={`qb-board${leaving ? ' is-leaving' : ''}`}>
    <p className="res-name qb-name"><Icon name="layout-grid" size={28} /><span>{name}</span></p>
    {picker && <div className="qb-picker"><Face entrant={picker} size={56} /><b className="res-cut" style={{ fontSize: f(30) }}>{t(view.teams ? 'teamPicks' : 'picks', { name: picker.name })}</b></div>}
    {view.categories.map((category, index) => <div key={index} className="qb-category" style={{ ...shape(grid.head(index)), background: categoryColor(index) }}>
      <span><b data-fit={`category${index}`} data-fit-box data-fit-short data-fit-break style={{ fontSize: f(36) }}>{category}</b></span></div>)}
    {view.squares.map(square => {
      const key = `${square.category}:${square.row}`; const free = square.state === 'free'; const won = square.playerId ? face(state, square.playerId) : null;
      const isLit = lit?.category === square.category && lit.row === square.row;
      return <div key={key} className={`qb-square${free || isLit ? '' : ' is-done'}${isLit ? ' is-lit' : ''}${fresh && free ? ' is-falling' : ''}${!free && key === played ? ' is-new' : ''}`}
        style={{ ...shape(grid.square(square.category, square.row)), '--c': categoryColor(square.category), '--w': `${((square.category + square.row) * .06).toFixed(2)}s` } as CSSProperties}>
        {free || isLit ? <b style={{ fontSize: `min(${u(grid.most)}, ${f(grid.number)})` }}>{view.rows[square.row]!.right}</b> : won && <span className="qb-won"><Face entrant={won} size={grid.face} /></span>}
      </div>;
    })}
    <Strip seats={seats} view={view} picking />
  </div>;
}

function Question({ state, stage, view, question, seats, offset, grows, clip, power, picker }: Props & { question: BoardQuestion; seats: Seat[]; grows: boolean; /** What lay under the square comes first. */ power: boolean; picker: Seat | null }) {
  const { phase } = view; const row = view.rows[question.row]!; const seconds = useSeconds(phase === 'answer' ? question.clock : null, offset);
  const longest = Math.max(...view.rows.map(entry => String(entry.right).length)); const from = boardGrid(view.categories.length, view.rows.length, longest).square(question.category, question.row);
  const color = categoryColor(question.category); const { judged, choices, results } = question;
  // Everybody answers: the question makes room for the choices. A picture, sound or video keeps the big part of the panel.
  const shown = phase === 'shown' || phase === 'choose'; const everybody = phase === 'everybody' || phase === 'check'; const tiles = everybody && choices?.length ? choices : null; const media = Boolean(question.shows); const played = media && !shown && !power;
  const panel = !tiles ? {} : media ? at(64, 116, 645, 580) : at(64, 116, 1312, 240); const [width, tall] = !tiles ? [1192, 560] : media ? [565, 580] : [1192, 240];
  // Where the panel comes from: the square's own place and size.
  const start = { '--c': color, '--dx': u(from.x + from.width / 2 - 720), '--dy': u(from.y + from.height / 2 - 396), '--sx': from.width / 1312, '--sy': from.height / 560, '--ns': from.height * .6 / 190 } as CSSProperties;
  return <div className={`qb-question${grows ? ' is-growing' : ''}`} style={start}>
    <div className="qb-head"><b className="qb-pill" data-fit="pill" style={{ background: color, fontSize: f(34) }}>{view.categories[question.category]}</b><b className="qb-number" style={{ fontSize: f(54) }}>{row.right}</b>{question.power && !power && <PowerChip power={question.power} />}</div>
    <div className="qb-panel" style={panel} data-power={power || undefined} />
    {grows && <b className="qb-grow-number" aria-hidden="true" style={{ fontSize: u(190) }}>{row.right}</b>}
    {/* It stays while somebody answers, so a song goes on where it was when they are wrong. */}
    {played && <div className={`qb-clip${phase === 'answer' ? ' is-away' : ''}`} style={tiles ? at(64, 236, 645, 430) : at(64, question.text ? 236 : 146, 1312, (phase === 'open' ? 280 : 410) + (question.text ? 0 : 90))}>
      <Clip question={question} label={question.text || view.categories[question.category] || ''} state={state} away={phase === 'answer' || phase === 'check'} clip={clip} /></div>}
    {power && question.power ? <PowerPanel power={question.power} picker={picker} /> : <div className="qb-inside" style={panel} key={`${phase}:${question.out.length}`}>{shown ? results ? <Results {...{ state, stage, view, question, results }} /> : <Shown {...{ state, question }} />
      : everybody || phase === 'read' && media ? <Words text={question.text} top={media ? question.shows === 'audio' && !tiles ? 30 : 18 : 20} height={media ? 90 : tall - 50} width={width} size={media ? question.shows === 'audio' && !tiles ? 76 : 60 : tiles ? 92 : 116} />
      : phase === 'answer' && question.buzz ? <>
        <Words text={question.text} top={26} height={90} size={52} />
        <div className="qb-first is-slam"><span className="qb-ringed"><Face entrant={face(state, question.buzz.playerId)} size={290} />
          {view.teams && <i className="qb-corner"><TeamLetter seat={seatOf(state, stage, view, question.buzz.seat)} size={96} /></i>}</span>
          <span className="qb-called"><b className="qb-big" data-fit="first" style={{ fontSize: f(120) }}>{personOf(state, question.buzz.playerId).name}</b>
            {seconds !== null && <b className="qb-number" role="timer" style={{ fontSize: f(130) }}>{seconds}</b>}</span></div></>
      : phase === 'open' && judged ? <>
        {media ? <Words text={question.text} top={18} height={90} size={60} /> : <Words text={question.text} top={50} height={210} size={84} />}
        <div className="qb-tries" data-under={media || undefined}><span className="qb-chip is-slam"><Face entrant={face(state, judged.playerId)} size={120} />{judged.shielded ? <Icon name="shield" /> : judged.points === 0 ? <Icon name="x" className="qb-cross" /> : <b className="qb-number is-bad" style={{ fontSize: f(84) }}>{change(judged.points)}</b>}</span>
          {!question.nobodyLeft && question.stake === undefined && <Bell size={49} letters={58} word="whoElse" />}</div></>
      : phase === 'open' ? <>{media ? <Words text={question.text} top={18} height={90} size={60} /> : <Words text={question.text} top={50} height={250} size={96} />}<div className="qb-open" data-under={media || undefined}><Bell size={71} letters={84} word="buzz" /></div></>
      : <Words text={question.text} top={60} height={440} size={116} />}</div>}
    {tiles && <Choices choices={tiles} beside={media} />}
    {everybody ? <EverybodyFoot view={view} question={question} seats={seats} offset={offset} /> : !power && shown && (judged?.right || results?.some(entry => entry.points)) ? <Strip seats={seats} view={view} /> : <Faces seats={seats} question={question} shields={view.shields} />}
  </div>;
}

function Shown({ state, question }: { state: RoomSnapshot; question: BoardQuestion }): ReactNode {
  const { judged } = question; const words = question.answer || question.text || (question.power ? powerName(question.power) : '');
  if (!judged?.right) return <Words text={words} top={60} height={440} size={130} />;
  return <><Words text={words} top={40} height={190} size={130} />
    <div className="qb-right"><span className="qb-chip is-big is-slam"><Face entrant={face(state, judged.playerId)} size={198} />{judged.points === 0 ? <Icon name="check" className="qb-tick" /> : <b className="qb-number is-ok" style={{ fontSize: f(130) }}>{change(judged.points)}</b>}</span></div></>;
}
