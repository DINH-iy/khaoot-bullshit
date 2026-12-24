import { useState, type ReactNode } from 'react';
import type { RoomSnapshot, WhoWrote } from '@party/contracts';
import { defaultLook } from '@party/contracts';
import { withRound } from './question-stage.js';
import { translate, type TextKeyOf } from '../i18n/texts.js';
import { Avatar } from '../players/avatar.js';
import { Icon } from '../presentation/icons.js';
import { BallotContent } from './vote.js';
import { PlayerPick } from './player-pick.js';
import { AnswerStatus } from './answer-status.js';
import { VerdictLayout, VerdictIcon, earnedBy } from './reveal-stage.js';
import './card-rounds.css';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Send = (type: string, extra?: Record<string, unknown>) => void;
const w = (key: TextKeyOf<'who-wrote'>, values?: Record<string, string | number>) => translate('who-wrote', key, values);
/** Past this many cards the shared screen shows “3 of 40” without a dot per card. */
const MAX_DOTS = 20;

const player = (state: RoomSnapshot, id: string) => state.players.find(seat => seat.id === id);
// A name to pick may be someone who answered before the game and is not in the room (the card's `people`).
const nameOf = (state: RoomSnapshot, id: string) => player(state, id)?.displayName ?? state.view.stage?.whoWrote?.people?.find(person => person.id === id)?.name ?? translate('play', 'formerPlayer');
const lookOf = (state: RoomSnapshot, id: string) => player(state, id)?.look ?? defaultLook(id);

/** The card's answer: its text, drawing, picture or video. */
function CardContent({ state, card, board }: { state: RoomSnapshot; card: WhoWrote; board: boolean }) {
  const label = w('cardN', { number: card.index + 1 });
  const entry = { submissionId: `card-${card.index}`, own: false, content: card.content };
  return <div className={`${board ? 'card-board-picture' : 'answers-phone-card'}${card.content.kind === 'text' ? ' is-text' : ''}`}>
    {card.content.kind === 'text' && board ? card.content.text : <BallotContent sessionId={state.view.sessionId} entry={entry} label={label} />}</div>;
}

/** The revealed result: whose it was, who guessed right, and how many were fooled. */
function tally(stage: Stage) {
  const answer = stage.reveal?.answer?.kind === 'whoWrote' ? stage.reveal.answer : null;
  if (!answer) return null;
  const right = answer.guesses.filter(guess => guess.guessId === answer.authorId).map(guess => guess.playerId);
  return { authorId: answer.authorId, right, fooled: answer.guesses.length - right.length, guesses: answer.guesses };
}

/**
 * Who wrote this? on the shared screen (and the host's frame): the card big, "Who wrote this?" with how many have
 * guessed, then once revealed the author with the right guessers' faces. `timer`: the round's clock.
 */
export function WhoWroteBoard({ state, stage, timer }: { state: RoomSnapshot; stage: Stage; timer: ReactNode }) {
  const card = stage.whoWrote;
  if (!card) return <div className="card-board who-wrote" role="region" aria-label={stage.prompt}>
    <div className="q-screen-head"><p className="q-screen-chip">{withRound(stage, stage.prompt)}</p></div>
    <p className="wait-note">{w('none')}</p></div>;
  const result = stage.revealed ? tally(stage) : null;
  return <div className="card-board who-wrote" role="region" aria-label={stage.prompt}>
    <div className="q-screen-head"><p className="q-screen-chip">{withRound(stage, stage.prompt)}</p>
      <p className="s-count" role="status">{w('cardOf', { current: card.index + 1, total: card.total })}</p>{!stage.revealed && timer}</div>
    {card.question && <p className="who-wrote-question">{card.question}</p>}
    <div className="card-board-main" key={`${card.index}-${result ? 'shown' : 'open'}`}>
      <CardContent state={state} card={card} board />
      <div className="card-board-by">
        {result ? <>
          <span className="card-board-label">{w('wroteIt')}</span>
          <span className="card-board-name"><Avatar look={lookOf(state, result.authorId)} size={56} /><strong>{nameOf(state, result.authorId)}</strong></span>
          <p className="who-wrote-tally">{[result.right.length === 1 ? w('rightOne') : w('rightN', { count: result.right.length }), result.fooled === 1 ? w('fooledOne') : w('fooledN', { count: result.fooled })].join(' · ')}</p>
          {result.right.length > 0 && <span className="who-wrote-faces" aria-label={w('rightNames', { names: result.right.map(id => nameOf(state, id)).join(', ') })}>
            {result.right.slice(0, 5).map(id => <Avatar key={id} look={lookOf(state, id)} size={40} />)}{result.right.length > 5 && <span className="who-wrote-more">+{result.right.length - 5}</span>}</span>}
        </> : <>
          <span className="card-board-name answers-who"><Icon name="circle-help" size={40} /><strong>{w('question')}</strong></span>
          <p className="who-wrote-tally">{w('guessed', { count: stage.submittedCount, total: stage.eligibleCount })}</p>
        </>}
      </div>
    </div>
    {card.total <= MAX_DOTS && <div className="card-board-dots" aria-hidden="true">{Array.from({ length: card.total }, (_, at) => <span key={at} data-state={at === card.index ? 'now' : at < card.index ? 'seen' : undefined} />)}</div>}
  </div>;
}

/**
 * Who wrote this? on a phone (step 10.9): “3 of 12” small, the question, the card big, then the faces to pick from and
 * “Guess Joris”. Once guessed, the card stays with the face you picked and the answer row, with the count only: the writer
 * does not guess, so a missing face would give them away. The writer sees their card with “This one is yours”. Once
 * revealed, the result of page 53: right or wrong, the points, the card small and whose it was (your wrong guess crossed
 * out), or for the writer how many they fooled.
 */
export function WhoWrotePhone({ state, stage, canGuess, disabled, send }: { state: RoomSnapshot; stage: Stage; canGuess: boolean; disabled: boolean; send: Send }) {
  const [choice, setChoice] = useState<string | null>(null);
  const card = stage.whoWrote;
  if (!card) return <p className="wait-note">{w('none')}</p>;
  const own = state.view.ownSubmission?.value.kind === 'author' ? state.view.ownSubmission.value.playerId : null;
  const result = stage.revealed ? tally(stage) : null;
  const self = state.selfPlayerId;
  const head = <><p className="ww-count">{w('cardOf', { current: card.index + 1, total: card.total })}</p>
    {card.question && <p className="ww-question">{card.question}</p>}</>;
  const face = (id: string, size: number, wrong = false) => <span className={`ww-face${wrong ? ' is-wrong' : ''}`}>
    <span className="ww-face-ring"><Avatar look={lookOf(state, id)} size={size} />{wrong && <span className="ww-face-x"><Icon name="x" size={16} /></span>}</span>
    <strong>{nameOf(state, id)}</strong></span>;
  if (result) {
    const mine = result.guesses.find(guess => guess.playerId === self);
    const right = Boolean(mine && mine.guessId === result.authorId);
    const earned = earnedBy(stage, self);
    const fooled = result.fooled === 0 ? w('youFooledNone') : result.fooled === 1 ? w('youFooledOne') : w('youFooledN', { count: result.fooled });
    const title = card.own ? fooled : right ? translate('room', 'correct') : mine ? translate('room', 'notThisTime') : w('noGuess');
    const by = w('writtenBy', { name: nameOf(state, result.authorId) });
    return <section className="ww-phone is-result" aria-label={stage.prompt}>
      <VerdictLayout state={state} stage={stage} className="ww-verdict" kind={card.own ? 'is-none' : right ? 'is-right' : mine ? 'is-wrong' : 'is-late'} earned={earned}
        icon={card.own && self ? <span className="ww-own-face" aria-hidden="true"><Avatar look={lookOf(state, self)} size={96} /></span> : <VerdictIcon name={right ? 'check' : mine ? 'x' : 'timer-off'} />}
        title={title} label={[by, mine && !right ? w('youWrong', { name: nameOf(state, mine.guessId) }) : ''].filter(Boolean).join(' ')}>
        <div className="ww-small-card"><CardContent state={state} card={card} board={false} /></div>
        {!card.own && <span className="ww-faces" aria-hidden="true">{mine && !right && face(mine.guessId, 48, true)}{face(result.authorId, 48)}</span>}
        {!card.own && <p className="r-verdict-sub" aria-hidden="true">{by}</p>}
      </VerdictLayout>
    </section>;
  }
  if (card.own) return <section className="ww-phone" aria-label={stage.prompt}>{head}
    <div className="ww-card"><CardContent state={state} card={card} board={false} /></div>
    <p className="ww-mine">{self && <Avatar look={lookOf(state, self)} size={32} />}<strong>{w('yoursShort')}</strong></p></section>;
  if (own || !canGuess) return <section className="ww-phone is-in" aria-label={stage.prompt}>{head}
    <div className="ww-card"><CardContent state={state} card={card} board={false} /></div>
    {own && <p className="ww-picked"><span className="visually-hidden">{w('yourGuess')} </span>{face(own, 56)}</p>}
    {own && <AnswerStatus stage={stage} players={state.players} title={w('guessIn')} sub={w('guessed', { count: stage.submittedCount, total: stage.eligibleCount })} faceless />}
  </section>;
  const people = card.candidates.map(id => ({ id, name: nameOf(state, id), look: lookOf(state, id) }));
  return <form className="ww-phone ballot-form" aria-label={stage.prompt}
    onSubmit={event => { event.preventDefault(); if (choice && !disabled) send('submission.submit', { stageRunId: stage.id, value: { kind: 'author', playerId: choice } }); }}>
    {head}
    <div className="ww-card"><CardContent state={state} card={card} board={false} /></div>
    <PlayerPick people={people} choice={choice} onChoice={setChoice} disabled={disabled} legend={w('pick')} name="author" />
    <button className="ballot-submit primary ww-send" disabled={disabled || !choice}><Icon name="check" size={22} />{choice ? w('send', { name: nameOf(state, choice) }) : w('pickFirst')}</button>
  </form>;
}

/** The host's big button after a revealed card: the next card, or (after the last) on to the next scene. */
export const moreCards = (stage: Stage | null | undefined) => Boolean(stage?.kind === 'whowrote' && stage.whoWrote && stage.whoWrote.index + 1 < stage.whoWrote.total);
