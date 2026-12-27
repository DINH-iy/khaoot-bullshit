import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { QuizBoardView, RoomSnapshot } from '@party/contracts';
import { useFit } from '../how-it-works/fit.js';
import { translate, type TextKeyOf } from '../i18n/texts.js';
import { Avatar } from '../players/avatar.js';
import { Icon } from '../presentation/icons.js';
import { personOf, type Stage } from '../results/model.js';
import type { HostStep } from '../room/host/host-room.js';
import { CheckAnswers, LastHost } from './host-answers.js';
import { PickGrid } from './pick-grid.js';
import { ChooseWho } from './power-phone.js';
import { powerLine, powerName, POWERS } from './powers.js';
import { QuestionLine, QuestionText, Title } from './phone.js';
import { change, doneCount, seatOf, seatsOf, squaresLeft, useLeft, type BoardQuestion, type Send } from './model.js';
import './host.css';

/*
 * The quiz board for the host (page 70, the host's phone): the answer only they see, open the buzzers, Right or Wrong,
 * show the answer, pick for somebody. On the host's phone it fills the screen; on a computer it is the Round tab, with
 * the same step on the big button. Every button names its question, so one pressed late never counts for the next.
 */
export const say = (key: TextKeyOf<'quiz-board'>, values?: Record<string, string | number>) => translate('quiz-board', key, values);
/** The board while it is played (its steps, How it works, teams and the result are ordinary screens). */
export const boardNow = (stage: Stage | null | undefined): QuizBoardView | null =>
  stage?.kind === 'quizboard' && stage.status === 'ACTIVE' && !stage.explain && !stage.step && !stage.teams?.forming ? stage.quizBoard ?? null : null;

/** The big button: open the buzzers, show the answer, right, on to the board. While somebody picks there is nothing to press. */
export function boardStep(stage: Stage, view: QuizBoardView, send: Send): HostStep | null {
  const turn = { stageRunId: stage.id, turn: view.turn };
  const on = (label: string, from: string, at?: number): HostStep => ({ kind: 'board', label, run: () => send('quizBoard.step', { ...turn, from, ...(at === undefined ? {} : { at }) }) });
  if (view.phase === 'everybody') return on(say('seeAnswers'), 'everybody');
  if (view.phase === 'check') return on(say('givePoints'), 'check');
  if (view.phase === 'bet') return on(say('showQuestion'), 'bet');
  if (view.phase === 'write') return on(say('openAnswers'), 'write');
  if (view.phase === 'reveal' && view.last) { const at = view.last.at ?? 0;
    if (view.last.seats[at]?.opened?.right === null) return { kind: 'judge', label: say('right'), run: judge(stage, view, send, true)! };
    return on(say(at + 1 < view.last.seats.length ? 'nextAnswer' : 'toResult'), 'reveal', at); }
  if (view.phase === 'read' && view.answering === 'everybody') return { kind: 'board', label: say('letAnswer'), run: () => send('quizBoard.open', turn) };
  // Without a bet the square's own points count; who it is about is chosen in the list, not with the big button.
  if (view.phase === 'stake') return on(say('playFor', { points: view.rows[view.question!.row]!.right }), 'stake');
  if (view.phase === 'read' && view.question?.stake !== undefined) return { kind: 'board', label: say('letAnswerOne'), run: () => send('quizBoard.open', turn) };
  if (view.phase === 'read') return { kind: 'board', label: say('openBuzzers'), run: () => send('quizBoard.open', turn) };
  if (view.phase === 'open') return { kind: 'board', label: say('showAnswer'), run: () => send('quizBoard.show', turn) };
  if (view.phase === 'answer' && view.question?.buzz) return { kind: 'judge', label: say('right'), run: judge(stage, view, send, true)! };
  if (view.phase === 'shown') return { kind: 'board', label: say(squaresLeft(view) ? 'toBoard' : view.hasLast ? 'toLast' : 'toResult'), run: () => send('quizBoard.next', turn) };
  return null;
}
/** Right or Wrong for whoever answers now; null when nobody does. Keys 1 (Wrong) and 2 (Right). */
export function judge(stage: Stage, view: QuizBoardView, send: Send, right: boolean): (() => void) | null {
  const open = view.phase === 'reveal' ? view.last?.seats[view.last.at ?? 0] : undefined;
  const playerId = view.phase === 'answer' ? view.question?.buzz?.playerId : open?.opened?.right === null ? open.playerId : undefined;
  return playerId ? () => send('quizBoard.judge', { stageRunId: stage.id, turn: view.turn, playerId, right }) : null;
}
export function boardHeading(state: RoomSnapshot, stage: Stage, view: QuizBoardView): string {
  if (view.phase === 'board') return view.picker ? say(view.teams ? 'teamPicks' : 'picks', { name: seatOf(state, stage, view, view.picker).name }) : say('youPick');
  if (view.last) { const open = view.phase === 'reveal' ? view.last.seats[view.last.at ?? 0] : undefined; return open ? seatOf(state, stage, view, open.seat).name : say('last'); }
  if (view.phase === 'everybody' || view.phase === 'check') return say(view.phase === 'check' ? 'whoIsRight' : 'theyAnswer');
  if (view.phase === 'stake' && view.picker) return say('bets', { name: seatOf(state, stage, view, view.picker).name });
  if (view.phase === 'choose' && view.question?.judged) return say(view.question.power?.kind === 'swap' ? 'swapsWithWho' : view.question.power?.kind === 'freeze' ? 'freezesWho' : 'stealsFromWho', { name: seatOf(state, stage, view, view.question.judged.seat).name });
  if (view.phase === 'read') return say('readIt');
  if (view.phase === 'answer' && view.question?.buzz) return say('wasFirst', { name: personOf(state, view.question.buzz.playerId).name });
  return say(view.phase === 'shown' ? 'theAnswer' : 'buzzersOpen');
}

export interface ToolProps { state: RoomSnapshot; stage: Stage; view: QuizBoardView; disabled: boolean; send: Send; offset: number;
  /** The host's phone: the whole screen. Otherwise the Round tab, beside the big button. */ phone: boolean;
  /** This screen is the only one, so the players see it too: the answer waits under the eye button. */ covered: boolean;
  /** The game's own answer colours, for the categories. */ look?: CSSProperties | undefined }

export function QuizBoardHost(props: ToolProps) {
  const { stage, view, disabled, send, phone, look, state } = props; const root = useRef<HTMLElement>(null); const { question, last } = view;
  useFit(root, `${view.phase}|${view.turn}|${question?.text ?? ''}|${view.host?.answer ?? ''}|${last?.at ?? ''}|${last?.category ?? ''}|${question?.answered?.length ?? 0}|${last?.seats.filter(entry => entry.opened?.right != null || entry.wrote).length ?? 0}`);
  const colors = Object.fromEntries(Object.entries(look ?? {}).filter(([key]) => /^--a(\d|-text)/.test(key)));
  const picker = view.picker ? seatOf(state, stage, view, view.picker) : null;
  return <section ref={root} className={`qbp qbq${phone ? ' is-phone' : ''}`} style={colors as CSSProperties} aria-label={say('name')}>
    {last ? <LastHost {...props} last={last} /> : question && view.phase === 'check' ? <CheckAnswers {...props} question={question} /> : question ? <Now {...props} question={question} /> : view.phase === 'board' && <>
      <Title size={phone ? 38 : 26}>{picker ? say(view.teams ? 'teamPicks' : 'picks', { name: picker.name }) : say('youPick')}</Title>
      <Changed {...props} />
      <PickGrid view={view} disabled={disabled} onPick={place => send('quizBoard.pickFor', { stageRunId: stage.id, after: view.turn, place })} /></>}
  </section>;
}

function Now({ question, ...props }: ToolProps & { question: BoardQuestion }) {
  const { state, stage, view, disabled, send, phone, offset } = props; const turn = { stageRunId: stage.id, turn: view.turn };
  const step = boardStep(stage, view, send); const left = useLeft(question.clock?.until, offset);
  // The clock never decides: when it is over, the host's phone only asks (somebody may still know it).
  const over = question.nobodyLeft || left === 0; const clocked = Boolean(question.clock) && (view.phase === 'open' || view.phase === 'answer' || view.phase === 'everybody');
  const everybody = view.phase === 'everybody'; const done = doneCount(seatsOf(state, stage, view), question.answered ?? []); const listen = question.shows ? say(question.shows === 'audio' ? 'soundPlays' : question.shows === 'video' ? 'videoPlays' : 'pictureShows') : '';
  const big = (icon: 'bell-ring' | 'eye' | 'layout-grid' | 'smartphone') => phone && step && <button type="button" className="qbq-go" disabled={disabled} onClick={step.run}><Icon name={icon} size={120} /><b data-fit="go" style={{ '--size': 42 } as CSSProperties}>{step.label}</b></button>;
  const back = <Quiet disabled={disabled} onClick={() => send('quizBoard.back', turn)}>{say(view.phase === 'shown' ? 'undoQuestion' : 'back')}</Quiet>;
  const more = clocked && <Quiet disabled={disabled} onClick={() => send('quizBoard.more', turn)}>{say('moreTime')}</Quiet>;
  const power = question.power && <p className="qbq-power"><Icon name={POWERS[question.power.kind].icon} size={20} /><b>{powerName(question.power)}</b><span>{powerLine(question.power, view.picker ? seatOf(state, stage, view, view.picker).name : '')}</span></p>;
  if (view.phase === 'choose') return <><QuestionLine view={view} question={question} /><Title size={phone ? 34 : 24}>{boardHeading(state, stage, view)}</Title><Changed {...props} /><ChooseWho state={state} stage={stage} view={view} question={question} disabled={disabled} send={send} host /><div className="qbq-row">{back}</div></>;
  if (view.phase === 'answer' && question.buzz) {
    const person = personOf(state, question.buzz.playerId); const seat = view.teams ? seatOf(state, stage, view, question.buzz.seat) : null; const verdict = (right: boolean): ReactNode => <button type="button" className={`qbq-verdict is-${right ? 'ok' : 'bad'}`} disabled={disabled} onClick={judge(stage, view, send, right) ?? undefined}>
      <Icon name={right ? 'check' : 'x'} size={phone ? 110 : 40} /><b data-fit="verdict" style={{ '--size': phone ? 42 : 22 } as CSSProperties}>{say(right ? 'right' : 'wrong')}</b>{!phone && <kbd aria-hidden="true">{right ? 2 : 1}</kbd>}</button>;
    return <><QuestionLine view={view} question={question} />{power}<Answer {...props} />
      <div className="qbq-who"><Avatar look={person.look} size={phone ? 120 : 56} /><span><b data-fit="who" style={{ '--size': phone ? 50 : 26 } as CSSProperties}>{person.name}</b>{seat && <small>{seat.name}</small>}</span>{left !== null && <strong role="timer">{Math.ceil(left / 1000)}</strong>}</div>
      <div className="qbq-verdicts">{verdict(false)}{verdict(true)}</div><div className="qbq-row">{back}{more}</div></>;
  }
  const lucky = question.power?.kind === 'lucky'; const waits = view.phase === 'stake';
  return <><QuestionLine view={view} question={question} />{power}
    {waits || lucky ? <Title size={phone ? 38 : 26}>{waits ? boardHeading(state, stage, view) : question.judged ? `${seatOf(state, stage, view, question.judged.seat).name} ${change(question.judged.points)}` : say('nobody')}</Title> : everybody ? <div className="qbq-count"><Title size={phone ? 50 : 26}>{say('answered', done)}</Title>{left !== null && <strong role="timer">{left === 0 ? say('timeUp') : Math.ceil(left / 1000)}</strong>}</div>
      : view.phase === 'open' ? <Title size={phone ? over ? 50 : 34 : 26}>{say(over ? 'nobody' : 'buzzersOpen')}</Title> : <QuestionText text={question.text || listen} size={phone ? 34 : 22} height={phone ? 104 : 72} />}
    {!waits && !lucky && <Answer {...props} />}
    {view.phase !== 'read' && !everybody && <Changed {...props} />}
    {big(waits ? 'smartphone' : everybody ? 'eye' : view.phase === 'read' && view.answering === 'everybody' ? 'smartphone' : view.phase === 'read' ? 'bell-ring' : view.phase === 'open' ? 'eye' : 'layout-grid')}
    <div className="qbq-row">{back}{more}{view.phase === 'shown' && question.results && <Quiet disabled={disabled} onClick={() => send('quizBoard.recheck', turn)}>{say('changePoints')}</Quiet>}</div></>;
}
export const Quiet = ({ children, disabled, onClick }: { children: ReactNode; disabled: boolean; onClick: () => void }) => <button type="button" className="qbq-quiet" disabled={disabled} onClick={onClick}>{children}</button>;

/** The answer, for the host only. On the only screen of the room it shows while the eye is held. */
export function Answer({ view, covered, phone }: ToolProps) {
  const [held, setHeld] = useState(false); const everybodyKnows = view.phase === 'shown' || view.phase === 'choose' || view.last?.answer !== undefined; const hides = covered && !everybodyKnows; const answer = view.host?.answer; const open = !hides || held;
  // Letting go outside the button, another window or a new question covers it again.
  useEffect(() => { setHeld(false); }, [view.turn, hides]);
  useEffect(() => { if (!held) return; const drop = () => setHeld(false); window.addEventListener('pointerup', drop); window.addEventListener('pointercancel', drop); window.addEventListener('blur', drop);
    return () => { window.removeEventListener('pointerup', drop); window.removeEventListener('pointercancel', drop); window.removeEventListener('blur', drop); }; }, [held]);
  return <div className="qbq-answer"><span>{say(everybodyKnows ? 'everybodySees' : 'onlyYou')}</span>
    {open ? <p data-fit="answer" data-fit-lines="2" style={{ '--size': phone ? 42 : 28 } as CSSProperties} className={answer ? undefined : 'is-none'}>{answer ?? say('noAnswer')}</p> : <p aria-hidden="true" className="is-covered">•••••</p>}
    {hides && <button type="button" className="qbq-eye" aria-pressed={held} onPointerDown={() => setHeld(true)} onKeyDown={event => { if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); setHeld(true); } }} onKeyUp={() => setHeld(false)} onContextMenu={event => event.preventDefault()}>
      <Icon name={held ? 'eye' : 'eye-off'} size={20} />{say('holdToSee')}</button>}</div>;
}

/** The last decision, to turn round as long as the next square is closed. */
function Changed({ state, stage, view, disabled, send }: ToolProps) {
  const last = view.host?.change; if (!last) return null; const { name, look } = personOf(state, last.playerId);
  return <div className="qbq-last"><Avatar look={look} size={34} /><span>{say(last.right ? 'wasRight' : 'wasWrong', { name })}</span>
    <button type="button" disabled={disabled} onClick={() => send('quizBoard.change', { stageRunId: stage.id, turn: last.turn, playerId: last.playerId, right: !last.right })}><Icon name="undo-2" size={15} />{say(last.right ? 'makeWrong' : 'makeRight')}</button></div>;
}
