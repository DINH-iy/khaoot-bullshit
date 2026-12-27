import type { QuizBoardPower, QuizBoardView, RoomSnapshot } from '@party/contracts';
import { useTexts } from '../i18n/texts.js';
import { Icon } from '../presentation/icons.js';
import type { Stage } from '../results/model.js';
import { at, f, Face, u } from '../results/parts.js';
import { formatPoints } from '../room/results.js';
import { change, seatOf, type BoardQuestion, type Seat } from './model.js';
import { powerLine, powerName, POWERS } from './powers.js';
import { Strip, TeamLetter } from './screen-parts.js';

interface Props { state: RoomSnapshot; stage: Stage; view: QuizBoardView; seats: Seat[] }
const Mark = ({ seat, size }: { seat: Seat; size: number }) => seat.team ? <TeamLetter seat={seat} size={size} /> : <Face entrant={seat} size={size} />;

/** What lay under the square, filling the panel (boards: Power-up …). */
export function PowerPanel({ power, picker }: { power: QuizBoardPower; picker: Seat | null }) {
  const line = powerLine(power, picker?.name);
  return <div className="qb-inside qb-power"><span className="is-slam"><Icon name={POWERS[power.kind].icon} /><b className="qb-big" data-fit="power" style={{ fontSize: f(128) }}>{powerName(power)}</b>
    {line && <span className="qb-power-line" data-fit="powerLine" data-fit-lines="2" style={{ fontSize: f(40) }}>{line}</span>}</span></div>;
}
/** Beside the points while the question is asked, so nobody forgets what is at stake. */
export const PowerChip = ({ power }: { power: QuizBoardPower }) => <span className="qb-power-chip"><Icon name={POWERS[power.kind].icon} /><b className="res-cut" style={{ fontSize: f(28) }}>{powerName(power)}</b></span>;

/** All in (board: All in, Sam bets): how much is on it, once they have bet. */
export function AllIn({ state, stage, view, seats, name }: Props & { name: string }) {
  const t = useTexts('quiz-board'); const picker = view.picker ? seatOf(state, stage, view, view.picker) : null; const stake = view.question?.stake;
  return <div className="qb-question"><p className="res-name qb-name"><Icon name="layout-grid" size={28} /><span>{name}</span></p>
    <div className="qb-allin" style={at(64, 110, 1312, 170)}><b className="qb-big is-slam" data-fit="allin" style={{ fontSize: f(150) }}>{t('allIn')}</b></div>
    {picker && <div className="qb-bets" style={{ ...at(64, 310, 1312, 340), gap: u(60) }}><Mark seat={picker} size={250} /><span className="qb-allin-bet"><span className="res-cut" style={{ fontSize: f(36) }}>{t('bets', { name: picker.name })}</span>
      <b key={stake === undefined ? 'waits' : 'bet'} className={`qb-number${stake === undefined ? ' is-waiting' : ' is-slam'}`} style={{ fontSize: f(170) }}>{stake ?? '…'}</b></span></div>}
    <Strip seats={seats} view={view} picking /></div>;
}

const FROM = { steal: 'stealsFrom', swap: 'swapsWith', freeze: 'freezes', robin: 'robinTakes' } as const; const WHO = { steal: 'stealsFromWho', swap: 'swapsWithWho', freeze: 'freezesWho' } as const;
const Heading = ({ children }: { children: string }) => <div className="qb-power-head" style={at(64, 36, 1312, 60)}><b data-fit="powerHead" style={{ fontSize: f(40) }}>{children}</b></div>;

/** Who will it be (board: Steal, Sam picks who): everybody they can choose, as big as fits. */
export function Choosing({ state, stage, view, question, seats }: Props & { question: BoardQuestion }) {
  const t = useTexts('quiz-board'); const winner = seatOf(state, stage, view, question.judged!.seat); const kind = question.power?.kind; const ids = question.choosable ?? []; const some = seats.filter(seat => ids.includes(seat.id));
  // Four in a row at the board's size; more get smaller, in as many rows as leave them largest.
  const count = Math.max(1, some.length); const fits = (rows: number) => Math.min(1, 1270 / (Math.ceil(count / rows) * 330 - 60), 540 / (rows * 350)); const rows = [1, 2, 3, 4, 5].reduce((best, next) => fits(next) > fits(best) ? next : best, 1); const k = fits(rows);
  return <div className="qb-question"><Heading>{t(kind === 'swap' || kind === 'freeze' ? WHO[kind] : WHO.steal, { name: winner.name })}</Heading>
    <div className="qb-inside qb-power qb-choosing" style={{ gap: `${u(20 * k)} ${u(60 * k)}`, gridTemplateColumns: `repeat(${Math.ceil(count / rows)}, ${u(270 * k)})` }}>{some.map(seat => <span key={seat.id} style={{ gap: u(16 * k) }}><Mark seat={seat} size={170 * k} /><b className="res-cut" style={{ fontSize: f(36 * k) }}>{seat.name}</b>
      {seat.total !== null && <b className="qb-number" style={{ fontSize: f(54 * k) }}>{formatPoints(seat.total)}</b>}</span>)}</div>
    <Strip seats={seats} view={view} picking /></div>;
}
/** What happened between two (board: Sam steals from Mila!). */
export function Moved({ state, stage, view, moved, seats }: Props & { moved: NonNullable<BoardQuestion['moved']> }) {
  const t = useTexts('quiz-board'); const from = seatOf(state, stage, view, moved.from); const to = seatOf(state, stage, view, moved.to); const frozen = moved.kind === 'freeze';
  const side = (seat: Seat, points: number) => <span className="qb-side"><Mark seat={seat} size={220} />{frozen ? <b className="res-cut" style={{ fontSize: f(44) }}>{seat.name}</b> : <b className="qb-number" style={{ fontSize: f(96) }}>{change(points)}</b>}</span>;
  return <div className="qb-question"><Heading>{t(FROM[moved.kind], { name: to.name, other: from.name })}</Heading>
    <div className="qb-inside qb-power qb-moved">{side(from, -moved.points)}<span className="qb-between"><Icon name={POWERS[moved.kind].icon} /></span>{side(to, moved.points)}</div>
    <Strip seats={seats} view={view} picking /></div>;
}
