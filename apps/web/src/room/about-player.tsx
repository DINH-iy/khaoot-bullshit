import { useState, type ReactNode } from 'react';
import type { AboutPlayer, RoomSnapshot } from '@party/contracts';
import { defaultLook } from '@party/contracts';
import { withRound } from './question-stage.js';
import { translate, type TextKeyOf } from '../i18n/texts.js';
import { Avatar } from '../players/avatar.js';
import { Icon } from '../presentation/icons.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Send = (type: string, extra?: Record<string, unknown>) => void;
const q = (key: TextKeyOf<'about-player'>, values?: Record<string, string | number>) => translate('about-player', key, values);
/** Past this many cards the shared screen shows “3 of 40” without a dot per card. */
const MAX_DOTS = 20;
const LETTERS = 'ABCDEF';

const player = (state: RoomSnapshot, id: string) => state.players.find(seat => seat.id === id);
// The card's person: a player, or someone from the answers given before the game (named on the card).
const nameOf = (state: RoomSnapshot, card: AboutPlayer) => player(state, card.subjectId)?.displayName ?? card.name ?? translate('play', 'formerPlayer');
const lookOf = (state: RoomSnapshot, id: string) => player(state, id)?.look ?? defaultLook(id);
const points = (milli: string) => { const value = Number(milli) / 1000; return `${value > 0 ? '+' : ''}${Number.isInteger(value) ? value : value.toFixed(1)}`; };
const result = (stage: Stage) => stage.reveal?.answer?.kind === 'aboutPlayer' ? stage.reveal.answer : null;

/** Whose card it is and the question, on top of the screen and the phones. */
function Subject({ state, card, size }: { state: RoomSnapshot; card: AboutPlayer; size: number }) {
  return <div className="about-subject">
    <span className="about-name"><Avatar look={lookOf(state, card.subjectId)} size={size} /><strong>{q('about', { name: nameOf(state, card) })}</strong></span>
    <p className="about-question">{card.question}</p>
  </div>;
}

/**
 * Quiz about a player on the shared screen (and the host's frame): the person and the question, the options with a
 * letter each and how many have picked, then once revealed the right one marked with how many picked each.
 */
export function AboutPlayerBoard({ state, stage, timer }: { state: RoomSnapshot; stage: Stage; timer: ReactNode }) {
  const card = stage.aboutPlayer;
  if (!card) return <div className="card-board about-player" role="region" aria-label={stage.prompt}>
    <div className="q-screen-head"><p className="q-screen-chip">{withRound(stage, stage.prompt)}</p></div>
    <p className="wait-note">{q('none')}</p></div>;
  const shown = stage.revealed ? result(stage) : null;
  const right = shown ? shown.picks.filter(pick => pick.index === shown.answerIndex).length : 0;
  return <div className="card-board about-player" role="region" aria-label={stage.prompt}>
    <div className="q-screen-head"><p className="q-screen-chip">{withRound(stage, stage.prompt)}</p>
      <p className="s-count" role="status">{q('cardOf', { current: card.index + 1, total: card.total })}</p>{!stage.revealed && timer}</div>
    <Subject state={state} card={card} size={56} />
    <ol className="about-options" key={`${card.index}-${shown ? 'shown' : 'open'}`}>
      {card.options.map((text, index) => <li key={index} data-right={shown && index === shown.answerIndex ? true : undefined} data-out={shown && index !== shown.answerIndex ? true : undefined}>
        <span className="about-letter" aria-hidden="true">{LETTERS[index]}</span><span className="about-text">{text}</span>
        {shown && <span className="about-count">{q('picked', { count: shown.picks.filter(pick => pick.index === index).length })}</span>}
      </li>)}
    </ol>
    <p className="who-wrote-tally">{shown ? (right === 1 ? q('knewOne') : q('knewN', { count: right })) : q('answered', { count: stage.submittedCount, total: stage.eligibleCount })}</p>
    {card.total <= MAX_DOTS && <div className="card-board-dots" aria-hidden="true">{Array.from({ length: card.total }, (_, at) => <span key={at} data-state={at === card.index ? 'now' : at < card.index ? 'seen' : undefined} />)}</div>}
  </div>;
}

/**
 * Quiz about a player on a phone: the person and the question, the options to pick from (one choice, one button). The
 * person sees their own answer and sits the card out. Once revealed: the right answer and how your pick did.
 */
export function AboutPlayerPhone({ state, stage, canGuess, disabled, send }: { state: RoomSnapshot; stage: Stage; canGuess: boolean; disabled: boolean; send: Send }) {
  const [choice, setChoice] = useState<number | null>(null);
  const card = stage.aboutPlayer;
  if (!card) return <p className="wait-note">{q('none')}</p>;
  const mine = state.view.ownSubmission?.value.kind === 'pick' ? state.view.ownSubmission.value.index : null;
  const shown = stage.revealed ? result(stage) : null;
  const self = state.selfPlayerId;
  const award = self ? stage.reveal?.awards.find(row => row.playerId === self) : undefined;
  const head = <><p className="s-count" role="status">{q('cardOf', { current: card.index + 1, total: card.total })}</p><Subject state={state} card={card} size={36} /></>;
  const section = (body: ReactNode) => <section className="answers-show answers-phone who-wrote-phone about-player-phone" aria-label={stage.prompt}>{head}{body}</section>;
  if (shown) {
    const knew = shown.picks.filter(pick => pick.index === shown.answerIndex).length;
    const line = card.own ? (knew === 1 ? q('youKnownOne') : q('youKnownN', { count: knew }))
      : mine === null ? q('noPick') : mine === shown.answerIndex ? q('youRight') : q('youWrong');
    return section(<>
      <p className="about-answer"><span>{q('answerWas')}</span> <strong>{card.options[shown.answerIndex]}</strong></p>
      <p className="who-wrote-you" data-right={mine === shown.answerIndex || undefined}>{line}{award && award.amountMilli !== '0' ? <strong> {points(award.amountMilli)}</strong> : null}</p>
    </>);
  }
  if (card.own) return section(<><p className="about-answer"><span>{q('yourAnswer')}</span> <strong>{card.answerIndex !== undefined ? card.options[card.answerIndex] : ''}</strong></p>
    <p className="wait-note">{q('yours')}</p></>);
  if (mine !== null || !canGuess) return section(mine !== null ? <p className="about-answer"><span>{q('yourPick')}</span> <strong>{card.options[mine]}</strong></p> : null);
  return <form className="answers-show answers-phone who-wrote-phone about-player-phone ballot-form" aria-label={stage.prompt}
    onSubmit={event => { event.preventDefault(); if (choice !== null && !disabled) send('submission.submit', { stageRunId: stage.id, value: { kind: 'pick', index: choice } }); }}>
    {head}
    <fieldset className="who-wrote-pick"><legend>{q('pick')}</legend>
      {card.options.map((text, index) => <label key={index} className={`who-wrote-option${choice === index ? ' chosen' : ''}`}>
        <input type="radio" name="answer" value={index} checked={choice === index} disabled={disabled} onChange={() => setChoice(index)} />
        <span className="about-letter" aria-hidden="true">{LETTERS[index]}</span><span className="who-wrote-option-name">{text}</span>
        <span className="who-wrote-mark" aria-hidden="true">{choice === index && <Icon name="check" size={16} />}</span>
      </label>)}
    </fieldset>
    <button className="ballot-submit primary" disabled={disabled || choice === null}>{choice === null ? q('pickFirst') : q('send')}</button>
  </form>;
}

/** The host's big button after a revealed card: the next card, or (after the last) on to the next scene. */
export const moreAboutCards = (stage: Stage | null | undefined) => Boolean(stage?.kind === 'aboutplayer' && stage.aboutPlayer && stage.aboutPlayer.index + 1 < stage.aboutPlayer.total);
