import type { CSSProperties } from 'react';
import { answerMark, type QuizBoardView, type RoomSnapshot } from '@party/contracts';
import { Icon } from '../presentation/icons.js';
import { useLook } from '../presentation/look.js';
import type { Stage } from '../results/model.js';
import { at, f, Face, u } from '../results/parts.js';
import { categoryColor, change, seatOf, useLeft, type BoardQuestion, type Seat } from './model.js';
import { DoneFaces, face, Words } from './screen-parts.js';

/** Everybody answers (board screen-or-everybody-answers): the choices under the question, or beside it when it shows something. */
export function Choices({ choices, beside }: { choices: readonly string[]; beside: boolean }) {
  const { theme } = useLook(); const columns = beside ? 1 : 2; const rows = Math.ceil(choices.length / columns); const top = beside ? 116 : 378; const height = ((beside ? 580 : 318) - 22 * (rows - 1)) / rows;
  return <>{choices.map((choice, index) => <div key={index} className="qb-choice" style={{ ...at(beside || index % columns ? 731 : 64, top + Math.floor(index / columns) * (height + 22), 645, height), background: categoryColor(index) }}>
    {answerMark(theme, index, choices.length) !== null && <span aria-hidden="true" style={{ fontSize: u(39) }}>{answerMark(theme, index, choices.length)}</span>}<b className="qb-big" data-fit={`choice${index}`} data-fit-lines="2" style={{ fontSize: f(54) }}>{choice}</b></div>)}</>;
}

/** Who has answered, and how long the others still have. */
export function EverybodyFoot({ view, question, seats, offset }: { view: QuizBoardView; question: BoardQuestion; seats: Seat[]; offset: number }) {
  const running = useLeft(view.phase === 'everybody' ? question.clock?.until : undefined, offset); const left = view.phase === 'everybody' ? question.clock?.leftMs ?? running : null;
  const whole = Math.max(1, view.seconds); const room = left === null ? 1312 : 1122; const size = Math.min(58, room / Math.max(1, seats.length) - 10); const gap = seats.length > 12 ? 8 : 12;
  return <div className="qb-foot" style={at(64, 712, 1312, 66)}>
    <DoneFaces seats={seats} done={question.answered ?? []} size={size} gap={gap} waiting={view.phase === 'everybody'} />
    {left !== null && <span className="qb-clock" role="timer"><i style={{ '--left': Math.min(1, left / 1000 / whole) } as CSSProperties} /><b className="qb-number" style={{ fontSize: f(44) }}>{Math.ceil(left / 1000)}</b></span>}
  </div>;
}

const MOST = 6;
/** The answer, who had it, and what it gave. */
export function Results({ state, stage, view, question, results }: { state: RoomSnapshot; stage: Stage; view: QuizBoardView; question: BoardQuestion; results: NonNullable<BoardQuestion['results']> }) {
  const words = question.answer || question.text; const right = results.filter(entry => entry.right);
  if (!right.length) return <Words text={words} top={60} height={440} size={130} />;
  const shown = right.slice(0, right.length > MOST ? MOST - 1 : MOST); const size = right.length > 3 ? 120 : 198; const { points } = right[0]!;
  return <><Words text={words} top={40} height={190} size={130} />
    <div className="qb-right"><span className="qb-chip is-big is-slam is-many">{shown.map(entry => <Face key={entry.seat} entrant={view.teams ? seatOf(state, stage, view, entry.seat) : face(state, entry.playerId)} size={size} />)}
      {right.length > shown.length && <b className="qb-number" style={{ fontSize: f(56) }}>+{right.length - shown.length}</b>}
      {points === 0 ? <Icon name="check" className="qb-tick" /> : <b className="qb-number is-ok" style={{ fontSize: f(right.length > 3 ? 90 : 130), marginLeft: u(20) }}>{change(points)}</b>}</span></div></>;
}
