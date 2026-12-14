import { useState, type ReactNode } from 'react';
import type { RoomSnapshot, WhoWrote } from '@party/contracts';
import { defaultLook } from '@party/contracts';
import { withRound } from './question-stage.js';
import { translate, type TextKeyOf } from '../i18n/texts.js';
import { Avatar } from '../players/avatar.js';
import { Icon } from '../presentation/icons.js';
import { BallotContent } from './vote.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Send = (type: string, extra?: Record<string, unknown>) => void;
const w = (key: TextKeyOf<'who-wrote'>, values?: Record<string, string | number>) => translate('who-wrote', key, values);
/** Past this many cards the shared screen shows “3 of 40” without a dot per card. */
const MAX_DOTS = 20;

const player = (state: RoomSnapshot, id: string) => state.players.find(seat => seat.id === id);
// A name to pick may be someone who answered before the game and is not in the room (the card's `people`).
const nameOf = (state: RoomSnapshot, id: string) => player(state, id)?.displayName ?? state.view.stage?.whoWrote?.people?.find(person => person.id === id)?.name ?? translate('play', 'formerPlayer');
const lookOf = (state: RoomSnapshot, id: string) => player(state, id)?.look ?? defaultLook(id);
const points = (milli: string) => { const value = Number(milli) / 1000; return `${value > 0 ? '+' : ''}${Number.isInteger(value) ? value : value.toFixed(1)}`; };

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
 * Who wrote this? on a phone: the card, then the names to pick from (one choice, one Send button). The author sees
 * their own card and sits it out. Once revealed: whose it was and how your guess did.
 */
export function WhoWrotePhone({ state, stage, canGuess, disabled, send }: { state: RoomSnapshot; stage: Stage; canGuess: boolean; disabled: boolean; send: Send }) {
  const [choice, setChoice] = useState<string | null>(null);
  const card = stage.whoWrote;
  if (!card) return <p className="wait-note">{w('none')}</p>;
  const own = state.view.ownSubmission?.value.kind === 'author' ? state.view.ownSubmission.value.playerId : null;
  const result = stage.revealed ? tally(stage) : null;
  const self = state.selfPlayerId;
  const award = self ? stage.reveal?.awards.find(row => row.playerId === self) : undefined;
  const head = <><p className="s-count" role="status">{w('cardOf', { current: card.index + 1, total: card.total })}</p>
    {card.question && <p className="who-wrote-question">{card.question}</p>}<CardContent state={state} card={card} board={false} /></>;
  if (result) {
    const mine = result.guesses.find(guess => guess.playerId === self);
    const line = card.own ? (result.fooled === 1 ? w('youFooledOne') : w('youFooledN', { count: result.fooled }))
      : mine ? (mine.guessId === result.authorId ? w('youRight') : w('youWrong', { name: nameOf(state, mine.guessId) })) : w('noGuess');
    return <section className="answers-show answers-phone who-wrote-phone" aria-label={stage.prompt}>{head}
      <p className="who-wrote-author"><Avatar look={lookOf(state, result.authorId)} size={36} /><span>{w('wroteIt')} <strong>{nameOf(state, result.authorId)}</strong></span></p>
      <p className="who-wrote-you" data-right={mine?.guessId === result.authorId || undefined}>{line}{award && award.amountMilli !== '0' ? <strong> {points(award.amountMilli)}</strong> : null}</p>
    </section>;
  }
  if (card.own) return <section className="answers-show answers-phone who-wrote-phone" aria-label={stage.prompt}>{head}
    <p className="wait-note">{w('yours')}</p></section>;
  if (own || !canGuess) return <section className="answers-show answers-phone who-wrote-phone" aria-label={stage.prompt}>{head}
    {own && <p className="who-wrote-author"><Avatar look={lookOf(state, own)} size={36} /><span>{w('yourGuess')} <strong>{nameOf(state, own)}</strong></span></p>}</section>;
  return <form className="answers-show answers-phone who-wrote-phone ballot-form" aria-label={stage.prompt}
    onSubmit={event => { event.preventDefault(); if (choice && !disabled) send('submission.submit', { stageRunId: stage.id, value: { kind: 'author', playerId: choice } }); }}>
    {head}
    <fieldset className="who-wrote-pick"><legend>{w('pick')}</legend>
      {card.candidates.map(id => <label key={id} className={`who-wrote-option${choice === id ? ' chosen' : ''}`}>
        <input type="radio" name="author" value={id} checked={choice === id} disabled={disabled} onChange={() => setChoice(id)} />
        <Avatar look={lookOf(state, id)} size={36} /><span className="who-wrote-option-name">{nameOf(state, id)}</span>
        <span className="who-wrote-mark" aria-hidden="true">{choice === id && <Icon name="check" size={16} />}</span>
      </label>)}
    </fieldset>
    <button className="ballot-submit primary" disabled={disabled || !choice}>{choice ? w('send', { name: nameOf(state, choice) }) : w('pickFirst')}</button>
  </form>;
}

/** The host's big button after a revealed card: the next card, or (after the last) on to the next scene. */
export const moreCards = (stage: Stage | null | undefined) => Boolean(stage?.kind === 'whowrote' && stage.whoWrote && stage.whoWrote.index + 1 < stage.whoWrote.total);
