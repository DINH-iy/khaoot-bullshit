import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { QuizBoardView, RoomSnapshot } from '@party/contracts';
import { useFit } from '../how-it-works/fit.js';
import { useReducedMotion } from '../how-it-works/timeline.js';
import { useTexts } from '../i18n/texts.js';
import { Icon } from '../presentation/icons.js';
import type { Stage } from '../results/model.js';
import { at, f, Face, u } from '../results/parts.js';
import { formatPoints } from '../room/results.js';
import { personOf } from '../results/model.js';
import { boardGrid, facesRow, strip, type Box } from './measure.js';
import { categoryColor, change, seatOf, seatsOf, stripOrder, useSeconds, type BoardQuestion, type Seat } from './model.js';
import './screen.css';

interface Props { state: RoomSnapshot; stage: Stage; view: QuizBoardView; offset: number }
/** How long a square takes to become the question: it lights up, grows, and the words come. */
const GROW_MS = 800;

/**
 * The quiz board on the shared screen (page 70): the board and who picks, then the picked square grows into the
 * question. Places and sizes are the boards', in board units of 1440 × 810 (results/parts.tsx).
 */
export function QuizBoardScreen({ state, stage, view, offset }: Props) {
  const root = useRef<HTMLElement>(null); const t = useTexts('quiz-board'); const reduced = useReducedMotion();
  const { question } = view; const seats = seatsOf(state, stage, view);
  // A question grows only on a screen that saw its square on the board: a reload shows it as it is.
  const last = useRef(view.phase); const [growing, setGrowing] = useState<number | null>(null); const [played, setPlayed] = useState<string | null>(null);
  useLayoutEffect(() => {
    if (view.phase === 'read' && last.current === 'board') setGrowing(view.turn);
    if (question) setPlayed(`${question.category}:${question.row}`);
    last.current = view.phase;
  }, [view.phase, view.turn, question?.category, question?.row]);
  useEffect(() => { if (growing === null) return; const timer = setTimeout(() => setGrowing(null), GROW_MS + 100); return () => clearTimeout(timer); }, [growing]);
  const grows = growing === view.turn && view.phase === 'read';
  useFit(root, [view.phase, view.turn, question?.judged?.playerId, question?.buzz?.playerId, ...view.categories].join('|'));
  const picker = view.picker ? seatOf(state, stage, view, view.picker) : null;
  const board = view.phase === 'board' || view.phase === 'end' || !question;
  return <section ref={root} className={`res qb${reduced ? ' is-calm' : ''}${state.view.status === 'PAUSED' ? ' is-paused' : ''}`} aria-labelledby="stage-heading">
    <h2 id="stage-heading" className="visually-hidden">{board ? stage.prompt || t('name') : question.text}</h2>
    <div className="res-board">
      {(board || grows) && <Board view={view} state={state} picker={picker} seats={seats} name={stage.prompt.trim() || t('name')} fresh={view.turn === 0} played={board ? played : null} lit={grows ? question : null} leaving={grows} />}
      {!board && <Question key={view.turn} state={state} stage={stage} view={view} question={question} seats={seats} offset={offset} grows={grows} />}
    </div>
    <div className="visually-hidden" role="status"><Spoken state={state} stage={stage} view={view} picker={picker} /></div>
  </section>;
}

function Spoken({ state, stage, view, picker }: Omit<Props, 'offset'> & { picker: Seat | null }) {
  const t = useTexts('quiz-board'); const { question } = view;
  if (!question) return picker && view.phase === 'board' ? <>{t(view.teams ? 'teamPicks' : 'picks', { name: picker.name })}</> : null;
  if (question.buzz) return <>{t('wasFirst', { name: personOf(state, question.buzz.playerId).name })}</>;
  if (view.phase === 'shown') return <>{question.answer}{question.judged?.right ? `, ${seatOf(state, stage, view, question.judged.seat).name} ${change(question.judged.points)}` : ''}</>;
  return view.phase === 'open' ? <>{t(question.judged ? 'whoElse' : 'buzz')}</> : null;
}

/** Who did it, also in teams: the square shows the face, the strip the team's points. */
const face = (state: RoomSnapshot, playerId: string) => ({ person: personOf(state, playerId), team: null });
const shape = ({ x, y, width, height }: Box): CSSProperties => at(x, y, width, height);

function Board({ view, state, picker, seats, name, fresh, played, lit, leaving }: Pick<Props, 'view' | 'state'> & { picker: Seat | null; seats: Seat[]; name: string; fresh: boolean; played: string | null; lit: BoardQuestion | null; leaving: boolean }) {
  const t = useTexts('quiz-board');
  const longest = Math.max(...view.rows.map(row => String(row.right).length)); const grid = boardGrid(view.categories.length, view.rows.length, longest);
  return <div className={`qb-board${leaving ? ' is-leaving' : ''}`}>
    <p className="res-name qb-name"><Icon name="layout-grid" size={28} /><span>{name}</span></p>
    {picker && <div className="qb-picker"><Face entrant={picker} size={56} /><b className="res-cut" style={{ fontSize: f(30) }}>{t(view.teams ? 'teamPicks' : 'picks', { name: picker.name })}</b></div>}
    {view.categories.map((category, index) => <div key={index} className="qb-category" style={{ ...shape(grid.head(index)), background: categoryColor(index) }}>
      <b data-fit={`category${index}`} style={{ fontSize: f(36) }}>{category}</b></div>)}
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

/** Everybody's points under the board. The numbers stay away while the room keeps the scores secret. */
function Strip({ seats, view, picking = false }: { seats: Seat[]; view: QuizBoardView; picking?: boolean }) {
  const t = useTexts('quiz-board'); const plan = strip(seats.length, view.teams); const shown = plan.kind === 'chips' ? stripOrder(seats, view.picker).slice(0, plan.shown) : seats;
  return <>{shown.map((seat, index) => {
    const on = picking && seat.id === view.picker; const total = seat.total === null ? null : formatPoints(seat.total); const box: CSSProperties = at(64 + index * (plan.width + plan.gap), 706, plan.width, 84);
    if (plan.kind === 'teams' && seat.team) return <div key={seat.id} className="qb-seat is-team" style={{ ...box, ...(on ? { '--ring': seat.team.color } : {}) } as CSSProperties} data-on={on || undefined}>
      <TeamLetter seat={seat} size={plan.faces ? 58 : 50} /><b className="res-cut" style={{ fontSize: f(plan.faces ? 30 : 24) }}>{seat.name}</b>
      {plan.faces > 0 && <span className="qb-mates">{seat.team.members.slice(0, plan.faces).map(member => <Face key={member.id} entrant={{ person: member, team: null }} size={50} />)}</span>}
      {total !== null && <b className="qb-number" style={{ fontSize: f(plan.faces ? 44 : 34) }}>{total}</b>}</div>;
    if (plan.kind === 'names') return <div key={seat.id} className="qb-seat" style={box} data-on={on || undefined}>
      <Face entrant={seat} size={62} /><span className="qb-named"><span className="res-cut" style={{ fontSize: f(22) }}>{seat.name}</span>{total !== null && <b className="qb-number" style={{ fontSize: f(34) }}>{total}</b>}</span></div>;
    return <div key={seat.id} className="qb-seat is-chip" style={box} data-on={on || undefined}><Face entrant={seat} size={56} />{total !== null && <b className="qb-number" style={{ fontSize: f(30) }}>{total}</b>}</div>;
  })}{seats.length > shown.length && <b className="qb-more" style={{ fontSize: f(26) }}>{t('more', { count: seats.length - shown.length })}</b>}</>;
}
const TeamLetter = ({ seat, size }: { seat: Seat; size: number }) => <span className="qb-letter" aria-hidden="true" style={{ width: u(size), height: u(size), background: seat.team?.color, fontSize: u(size * .586) }}>{seat.team?.mark}</span>;

function Question({ state, stage, view, question, seats, offset, grows }: Props & { question: BoardQuestion; seats: Seat[]; grows: boolean }) {
  const { phase } = view; const row = view.rows[question.row]!; const seconds = useSeconds(phase === 'answer' ? question.clock : null, offset);
  const longest = Math.max(...view.rows.map(entry => String(entry.right).length)); const from = boardGrid(view.categories.length, view.rows.length, longest).square(question.category, question.row);
  const color = categoryColor(question.category); const { judged } = question;
  // Where the panel comes from: the square's own place and size.
  const start = { '--c': color, '--dx': u(from.x + from.width / 2 - 720), '--dy': u(from.y + from.height / 2 - 396), '--sx': from.width / 1312, '--sy': from.height / 560, '--ns': from.height * .6 / 190 } as CSSProperties;
  return <div className={`qb-question${grows ? ' is-growing' : ''}`} style={start}>
    <div className="qb-head"><b className="qb-pill" data-fit="pill" style={{ background: color, fontSize: f(34) }}>{view.categories[question.category]}</b><b className="qb-number" style={{ fontSize: f(54) }}>{row.right}</b></div>
    <div className="qb-panel" />
    {grows && <b className="qb-grow-number" aria-hidden="true" style={{ fontSize: u(190) }}>{row.right}</b>}
    <div className="qb-inside" key={`${phase}:${question.out.length}`}>{phase === 'shown' ? <Shown {...{ state, question }} />
      : phase === 'answer' && question.buzz ? <>
        <Words text={question.text} top={26} height={90} size={52} />
        <div className="qb-first is-slam"><span className="qb-ringed"><Face entrant={face(state, question.buzz.playerId)} size={290} />
          {view.teams && <i className="qb-corner"><TeamLetter seat={seatOf(state, stage, view, question.buzz.seat)} size={96} /></i>}</span>
          <span className="qb-called"><b className="qb-big" data-fit="first" style={{ fontSize: f(120) }}>{personOf(state, question.buzz.playerId).name}</b>
            {seconds !== null && <b className="qb-number" role="timer" style={{ fontSize: f(130) }}>{seconds}</b>}</span></div></>
      : phase === 'open' && judged ? <>
        <Words text={question.text} top={50} height={210} size={84} />
        <div className="qb-tries"><span className="qb-chip is-slam"><Face entrant={face(state, judged.playerId)} size={120} />{judged.points === 0 ? <Icon name="x" className="qb-cross" /> : <b className="qb-number is-bad" style={{ fontSize: f(84) }}>{change(judged.points)}</b>}</span>
          {!question.nobodyLeft && <Bell size={49} letters={58} word="whoElse" />}</div></>
      : phase === 'open' ? <><Words text={question.text} top={50} height={250} size={96} /><div className="qb-open"><Bell size={71} letters={84} word="buzz" /></div></>
      : <Words text={question.text} top={60} height={440} size={116} />}</div>
    {phase === 'shown' && judged?.right ? <Strip seats={seats} view={view} /> : <Faces seats={seats} question={question} />}
  </div>;
}

/** Words in the panel: as big as the board has them, smaller until they fit, never cut off. */
function Words({ text, top, height, size }: { text: string; top: number; height: number; size: number }) {
  return <div className="qb-words" style={at(60, top, 1192, height)}><b className="qb-big" data-fit="words" data-fit-box="" style={{ fontSize: f(size) }}>{text}</b></div>;
}
function Bell({ size, letters, word }: { size: number; letters: number; word: 'buzz' | 'whoElse' }) {
  const t = useTexts('quiz-board');
  return <span className="qb-bell" style={{ '--icon': u(size) } as CSSProperties}><Icon name="bell-ring" /><b className="qb-big" style={{ fontSize: f(letters) }}>{t(word)}</b></span>;
}

function Shown({ state, question }: { state: RoomSnapshot; question: BoardQuestion }): ReactNode {
  const { judged } = question; const words = question.answer || question.text;
  if (!judged?.right) return <Words text={words} top={60} height={440} size={130} />;
  return <><Words text={words} top={40} height={190} size={130} />
    <div className="qb-right"><span className="qb-chip is-big is-slam"><Face entrant={face(state, judged.playerId)} size={198} />{judged.points === 0 ? <Icon name="check" className="qb-tick" /> : <b className="qb-number is-ok" style={{ fontSize: f(130) }}>{change(judged.points)}</b>}</span></div></>;
}

/** Everybody who plays, under the question: who answers stands out, who had a try is faded. */
function Faces({ seats, question }: { seats: Seat[]; question: BoardQuestion }) {
  const plan = facesRow(seats.length); const answering = question.buzz?.seat;
  return <div className="qb-faces" style={{ ...at(64, plan.top, 1312, plan.height), gap: u(plan.gap), '--faded': plan.faded } as CSSProperties}>{seats.map(seat =>
    <span key={seat.id} data-faded={(answering ? seat.id !== answering : question.out.includes(seat.id)) || undefined}><Face entrant={seat} size={plan.size} /></span>)}</div>;
}
