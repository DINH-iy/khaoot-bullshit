import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { QuizBoardView, RoomSnapshot } from '@party/contracts';
import { useFit } from '../how-it-works/fit.js';
import { useTexts } from '../i18n/texts.js';
import { Avatar } from '../players/avatar.js';
import { Icon } from '../presentation/icons.js';
import { personOf, type Stage } from '../results/model.js';
import { rumble } from '../room-extras/phone-feedback.js';
import { EverybodyPhone } from './everybody-phone.js';
import { LastPhone } from './last-phone.js';
import { PickGrid } from './pick-grid.js';
import { categoryColor, change, seatOf, useLeft, useSeconds, type BoardQuestion, type Seat, type Send } from './model.js';
import './phone.css';

export interface PhoneProps { state: RoomSnapshot; stage: Stage; view: QuizBoardView; offset: number; disabled: boolean; send: Send }

/** The quiz board on a player's phone (page 70): pick a square, the buzzer, who was first, and what it gave. */
export function QuizBoardPhone(props: PhoneProps) {
  const root = useRef<HTMLElement>(null); const { view, stage } = props; const { question, last } = view;
  useFit(root, `${view.phase}|${view.turn}|${question?.text ?? ''}|${question?.buzz?.playerId ?? ''}|${question?.choices?.join() ?? ''}|${last?.at ?? ''}`);
  return <section ref={root} className="qbp" data-phase={view.phase} aria-labelledby="stage-heading">
    <h2 id="stage-heading" className="visually-hidden">{last?.text || last?.category || question?.text || stage.prompt}</h2>
    {last ? <LastPhone key={view.turn} {...props} last={last} /> : question ? <Asked {...props} question={question} /> : <Picking {...props} />}
  </section>;
}

export const Title = ({ children, size, tone }: { children: ReactNode; size: number; tone?: 'ok' | 'bad' }) => <p className={`qbp-title${tone ? ` is-${tone}` : ''}`} data-fit={`title${size}`} style={{ '--size': size } as CSSProperties}>{children}</p>;
/** A player's face, or a team as its letter in its colour. */
export const SeatMark = ({ seat, size }: { seat: Seat; size: number }) => seat.person ? <Avatar look={seat.person.look} size={size} />
  : <span className="qbp-letter" aria-hidden="true" style={{ width: size, height: size, borderRadius: size * .274, background: seat.team?.color, fontSize: size * .63 }}>{seat.team?.mark}</span>;
export function QuestionLine({ view, question }: { view: QuizBoardView; question: BoardQuestion }) {
  return <p className="qbp-line"><b className="qbp-pill" style={{ background: categoryColor(question.category) }}>{view.categories[question.category]}</b><b className="qbp-points">{view.rows[question.row]!.right}</b></p>;
}
/** The question; a picture, sound or video without words says where it is. */
export function QuestionText({ text, size = 38, height = 140, shows }: { text: string; size?: number; height?: number; shows?: BoardQuestion['shows'] }) {
  const t = useTexts('media-stage'); const words = text || (shows ? t(shows === 'audio' ? 'listenTitle' : 'eyesTitle') : '');
  return <div className="qbp-text" style={{ height }}><p data-fit="question" data-fit-box="" style={{ '--size': size } as CSSProperties}>{words}</p></div>;
}

function Picking({ state, stage, view, disabled, send }: PhoneProps) {
  const t = useTexts('quiz-board'); const mine = view.mine?.seat ?? null; const picks = Boolean(mine && view.picker === mine) && view.phase === 'board';
  useEffect(() => { if (picks) rumble(40); }, [picks]);
  if (picks) return <><Title size={38}>{t('yourPick')}</Title><PickGrid view={view} disabled={disabled} onPick={place => send('quizBoard.pick', { stageRunId: stage.id, after: view.turn, place })} /></>;
  const picker = view.picker ? seatOf(state, stage, view, view.picker) : null;
  // Nobody to pick (they left): the host picks.
  return <div className="qbp-middle">{picker && <><SeatMark seat={picker} size={180} /><Title size={50}>{t(view.teams ? 'teamPicks' : 'picks', { name: picker.name })}</Title></>}</div>;
}

function Asked(props: PhoneProps & { question: BoardQuestion }) {
  const { state, stage, view, question, offset } = props; const t = useTexts('quiz-board'); const self = state.selfPlayerId; const seat = view.mine?.seat ?? null;
  const { judged, buzz } = question; const own = judged && judged.seat === seat ? judged : null;
  const seconds = useSeconds(view.phase === 'answer' ? question.clock : null, offset);
  if (view.phase === 'shown') {
    const got = question.results?.find(entry => entry.seat === seat);
    if (got && got.right !== null) return <Verdict right={got.right} points={got.points} line={view.picker === seat && got.right ? t(view.teams ? 'yourTeamPicks' : 'youPickNext') : undefined} />;
    if (own?.right) return <Verdict right points={own.points} line={t(view.teams ? 'yourTeamPicks' : 'youPickNext')} />;
    const winner = judged?.right ? seatOf(state, stage, view, judged.seat) : null;
    return <><QuestionLine view={view} question={question} /><div className="qbp-middle"><div className="qbp-answer"><p data-fit="answer" data-fit-box="" style={{ '--size': 50 } as CSSProperties}>{question.answer || question.text}</p></div>
      {winner && <p className="qbp-won"><Avatar look={personOf(state, judged!.playerId).look} size={84} /><b>{judged!.points === 0 ? <Icon name="check" size={52} /> : change(judged!.points)}</b></p>}</div></>;
  }
  if (view.answering === 'everybody') return <EverybodyPhone key={view.turn} {...props} />;
  if (own && !own.right && view.phase === 'open') return <Verdict right={false} points={own.points} />;
  const head = <><QuestionLine view={view} question={question} /><QuestionText text={question.text} shows={question.shows} /></>;
  if (view.phase === 'answer' && buzz) {
    const person = personOf(state, buzz.playerId);
    if (buzz.playerId === self) return <>{head}<First seconds={seconds} state={state} /></>;
    if (view.teams && buzz.seat === seat) return <>{head}<div className="qbp-area is-ok"><span className="qbp-slam"><Avatar look={person.look} size={210} /><b data-fit="area" style={{ '--size': 44 } as CSSProperties}>{t('wasFirst', { name: person.name })}</b><i>{t('helpOutLoud')}</i></span></div></>;
    const other = view.teams ? seatOf(state, stage, view, buzz.seat) : null;
    return <>{head}<div className="qbp-middle is-under">{other ? <SeatMark seat={other} size={190} /> : <Avatar look={person.look} size={200} />}<Title size={other ? 38 : 42}>{other ? t('teamWasFirst', { name: other.name }) : t('wasFirst', { name: person.name })}</Title></div></>;
  }
  return <>{head}<Buzzer {...props} /></>;
}

function First({ seconds, state }: { seconds: number | null; state: RoomSnapshot }) {
  const t = useTexts('quiz-board'); useEffect(() => rumble(60), []);
  return <div className="qbp-area is-ok" role="status"><span className="qbp-slam"><Avatar look={personOf(state, state.selfPlayerId ?? '').look} size={170} /><b data-fit="area" style={{ '--size': 50 } as CSSProperties}>{t('youreFirst')}</b><i>{t('sayIt')}</i>
    {seconds !== null && <strong role="timer">{seconds}</strong>}</span></div>;
}

/** The buzzer. Before it opens a tap only locks this phone half a second longer, so tapping on and on does not help. */
function Buzzer({ stage, view, question, offset, disabled, send }: PhoneProps & { question: BoardQuestion }) {
  const t = useTexts('quiz-board'); const held = useLeft(view.mine?.lockedUntil, offset); const [tapped, setTapped] = useState<string | null>(null);
  const out = !view.mine?.seat || question.out.includes(view.mine.seat); const open = view.phase === 'open' && !out && !held; const key = `${view.turn}:${view.phase}:${question.out.length}`;
  const sent = tapped === key; const wasOpen = useRef(open);
  useEffect(() => { if (open && !wasOpen.current) rumble(40); wasOpen.current = open; }, [open]);
  // A tap the server refused (somebody was first) leaves nothing behind: the next question has its own key.
  const tap = () => {
    if (disabled || out || sent || (!open && (view.phase !== 'read' || view.mine?.early))) return;
    setTapped(key); send('quizBoard.buzz', { stageRunId: stage.id, turn: view.turn });
  };
  return <button type="button" className={`qbp-area qbp-buzzer${open ? ' is-open' : ''}${open && sent ? ' is-sent' : ''}`} aria-disabled={!open || undefined}
    onPointerDown={event => { if (event.button === 0) tap(); }} onKeyDown={event => { if (!event.repeat && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); tap(); } }}
    onClick={event => { if (event.detail === 0) tap(); }}>
    <span><Icon name={open ? 'bell-ring' : 'hand'} size={120} /><b data-fit="area" style={{ '--size': open ? 104 : 80 } as CSSProperties}>{t(open ? 'buzzNow' : 'wait')}</b></span></button>;
}

export function Verdict({ right, points, line }: { right: boolean; points: number; line?: string | undefined }) {
  useEffect(() => rumble(60), []);
  const t = useTexts('quiz-board');
  return <div className="qbp-middle is-verdict" role="status"><span className={`qbp-mark is-${right ? 'ok' : 'bad'}`}><Icon name={right ? 'check' : 'x'} size={90} label={t(right ? 'right' : 'wrong')} /></span>
    {points !== 0 && <Title size={110} tone={right ? 'ok' : 'bad'}>{change(points)}</Title>}{line && <Title size={36}>{line}</Title>}</div>;
}
