import type { CSSProperties } from 'react';
import type { QuizBoardView, RoomSnapshot } from '@party/contracts';
import { useTexts } from '../i18n/texts.js';
import { Icon } from '../presentation/icons.js';
import { personOf } from '../results/model.js';
import { at, f, Face, u } from '../results/parts.js';
import { formatPoints } from '../room/results.js';
import { facesRow, strip } from './measure.js';
import { stripOrder, type BoardQuestion, type Seat } from './model.js';

// What the quiz board's screens share, in board units of 1440 × 810 (results/parts.tsx).
/** Who did it, also in teams: the square shows the face, the strip the team's points. */
export const face = (state: RoomSnapshot, playerId: string) => ({ person: personOf(state, playerId), team: null });
/** Everybody's points under the board. The numbers stay away while the room keeps the scores secret. */
export function Strip({ seats, view, picking = false }: { seats: Seat[]; view: QuizBoardView; picking?: boolean }) {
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
export const TeamLetter = ({ seat, size }: { seat: Seat; size: number }) => <span className="qb-letter" aria-hidden="true" style={{ width: u(size), height: u(size), background: seat.team?.color, fontSize: u(size * .586) }}>{seat.team?.mark}</span>;

/** Words in the panel: as big as the board has them, smaller until they fit, never cut off. */
export function Words({ text, top, height, size, width = 1192, left = width < 1192 ? 40 : 60 }: { text: string; top: number; height: number; size: number; width?: number; left?: number }) {
  return <div className="qb-words" style={at(left, top, width, height)}><b className="qb-big" data-fit="words" data-fit-box="" style={{ fontSize: f(size) }}>{text}</b></div>;
}
export function Bell({ size, letters, word }: { size: number; letters: number; word: 'buzz' | 'whoElse' }) {
  const t = useTexts('quiz-board');
  return <span className="qb-bell" style={{ '--icon': u(size) } as CSSProperties}><Icon name="bell-ring" /><b className="qb-big" style={{ fontSize: f(letters) }}>{t(word)}</b></span>;
}

/** Everybody who plays, under the question: who answers stands out, who had a try is faded. */
export function Faces({ seats, question }: { seats: Seat[]; question: BoardQuestion }) {
  const plan = facesRow(seats.length); const answering = question.buzz?.seat;
  return <div className="qb-faces" style={{ ...at(64, plan.top, 1312, plan.height), gap: u(plan.gap), '--faded': plan.faded } as CSSProperties}>{seats.map(seat =>
    <span key={seat.id} data-faded={(answering ? seat.id !== answering : question.out.includes(seat.id)) || undefined}><Face entrant={seat} size={plan.size} /></span>)}</div>;
}

/** Everybody with a tick once they are done (an answer, a bet); the others wiggle a little while the room waits for them. */
export function DoneFaces({ seats, done, size, gap, waiting = true }: { seats: readonly Seat[]; done: readonly string[]; size: number; gap: number; waiting?: boolean }) {
  const mark = Math.round(size < 100 ? size * .4 : size * .316);
  return <span className="qb-done" style={{ gap: u(gap) }}>{seats.map((seat, index) => { const ready = done.includes(seat.id);
    return <span key={seat.id} className={ready || !waiting ? undefined : 'is-waiting'} style={{ '--w': `${-(index % 5) * .23}s` } as CSSProperties}><Face entrant={seat} size={size} />
      {ready && <i style={{ width: u(mark), height: u(mark), '--icon': u(mark * .66) } as CSSProperties}><Icon name="check" /></i>}</span>; })}</span>;
}
