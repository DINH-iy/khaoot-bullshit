import { type CSSProperties } from 'react';
import type { QuizBoardView } from '@party/contracts';
import { Avatar } from '../players/avatar.js';
import { Icon } from '../presentation/icons.js';
import { boardStep, Answer, judge, Quiet, say, type ToolProps } from './host.js';
import { change, doneCount, seatOf, seatsOf, squaresLeft, type BoardQuestion } from './model.js';
import { QuestionLine, QuestionText, SeatMark, Title } from './phone.js';

/** The step under a list or a card: the host's phone has it here, a computer has its big button. */
function Go({ stage, view, disabled, send, phone }: ToolProps) {
  const step = phone ? boardStep(stage, view, send) : null;
  return step && step.kind === 'board' && <button type="button" className="qbq-bar" disabled={disabled} onClick={step.run}>{step.label}</button>;
}

/** Everybody's answer with a cross and a tick (board phone-everybody-answered): what the app thinks is lit, a tap changes it. */
export function CheckAnswers({ question, ...props }: ToolProps & { question: BoardQuestion }) {
  const { state, stage, view, disabled, send, phone } = props; const answers = view.host?.answers ?? []; const turn = { stageRunId: stage.id, turn: view.turn }; const size = phone ? 32 : 20;
  return <><QuestionLine view={view} question={question} /><Answer {...props} />
    {answers.length ? <ul className="qbq-answers">{answers.map(entry => { const seat = seatOf(state, stage, view, entry.seat);
      const mark = (right: boolean) => <button type="button" className={right ? 'is-ok' : 'is-bad'} aria-pressed={entry.right === right} aria-label={`${seat.name}: ${say(right ? 'right' : 'wrong')}`} disabled={disabled || entry.right === right}
        onClick={() => send('quizBoard.judge', { ...turn, playerId: entry.playerId, right })}><Icon name={right ? 'check' : 'x'} size={size} /></button>;
      return <li key={entry.seat} title={seat.name}><SeatMark seat={seat} size={phone ? 58 : 34} /><b>{entry.text}</b>{mark(false)}{mark(true)}</li>; })}</ul> : <p className="qbq-empty">{say('nobodyAnswered')}</p>}
    <Go {...props} />
    <div className="qbq-row"><Quiet disabled={disabled} onClick={() => send('quizBoard.back', turn)}>{say('back')}</Quiet></div></>;
}

/** The last question for the host: who has bet and written, then each answer with Right or Wrong. */
export function LastHost({ last, ...props }: ToolProps & { last: NonNullable<QuizBoardView['last']> }) {
  const { state, stage, view, disabled, send, phone } = props; const turn = { stageRunId: stage.id, turn: view.turn }; const seats = seatsOf(state, stage, view);
  if (view.phase !== 'reveal') { const betting = view.phase === 'bet'; const done = last.seats.filter(entry => betting ? entry.bet : entry.wrote).map(entry => entry.seat);
    return <>{betting ? <Title size={phone ? 50 : 28}>{last.category || say('last')}</Title> : <QuestionText text={last.text ?? ''} size={phone ? 34 : 22} height={phone ? 104 : 72} shows={last.shows} />}
      {!betting && <Answer {...props} />}
      <div className="qbq-count"><Title size={phone ? 34 : 22}>{say(betting ? 'haveBet' : 'answered', doneCount(seats, done))}</Title></div>
      <div className="qbq-seats">{seats.map(seat => <span key={seat.id} data-done={done.includes(seat.id) || undefined} title={seat.name}><SeatMark seat={seat} size={phone ? 58 : 36} />{done.includes(seat.id) && <i><Icon name="check" size={13} /></i>}</span>)}</div>
      <Go {...props} />
      {betting && squaresLeft(view) && <div className="qbq-row"><Quiet disabled={disabled} onClick={() => send('quizBoard.back', turn)}>{say('back')}</Quiet></div>}</>; }
  const entry = last.seats[last.at ?? 0]; const said = view.host?.answers?.[last.at ?? 0]; if (!entry || !said) return null;
  const seat = seatOf(state, stage, view, entry.seat); const judged = entry.opened?.right ?? null;
  const verdict = (right: boolean) => <button type="button" className={`qbq-verdict is-${right ? 'ok' : 'bad'}`} aria-pressed={judged === null ? undefined : judged === right} disabled={disabled || judged === right}
    onClick={judged === null ? judge(stage, view, send, right) ?? undefined : () => send('quizBoard.judge', { ...turn, playerId: entry.playerId, right })}><Icon name={right ? 'check' : 'x'} size={phone && judged === null ? 110 : 40} />
    <b data-fit="verdict" style={{ '--size': phone ? judged === null ? 42 : 26 : 22 } as CSSProperties}>{say(right ? 'right' : 'wrong')}</b></button>;
  return <><Answer {...props} />
    <div className="qbq-who">{seat.person ? <Avatar look={seat.person.look} size={phone ? 84 : 56} /> : <SeatMark seat={seat} size={phone ? 84 : 56} />}<span><b data-fit="who" style={{ '--size': phone ? 40 : 26 } as CSSProperties}>{said.text ?? '—'}</b><small>{seat.name}</small></span>
      <strong className={judged === null ? undefined : judged ? 'is-ok' : 'is-bad'}>{judged === null ? said.bet ?? 0 : change(entry.opened!.points)}</strong></div>
    <div className={`qbq-verdicts${judged === null ? '' : ' is-done'}`}>{verdict(false)}{verdict(true)}</div>
    <Go {...props} /></>;
}
