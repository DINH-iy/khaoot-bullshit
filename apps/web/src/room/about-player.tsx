import { useState, type ReactNode } from 'react';
import type { AboutPlayer, RoomSnapshot } from '@party/contracts';
import { defaultLook } from '@party/contracts';
import { withRound } from './question-stage.js';
import { translate, type TextKeyOf } from '../i18n/texts.js';
import { Avatar } from '../players/avatar.js';
import { Icon } from '../presentation/icons.js';
import { AnswerInput, emptyDraft } from './answer-input.js';
import { AnswerStatus } from './answer-status.js';
import { VerdictLayout, VerdictIcon, OptionChip, earnedBy } from './reveal-stage.js';
import './card-rounds.css';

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

/** Past this many characters in an answer, the answers are a list in place of tiles. */
const LONG_ANSWER = 36;

/**
 * Quiz about a player on a phone (step 10.9): that player's face big with “About Joris”, the question and the answers as
 * the game's own tiles (a list for long answers), one Lock in button. Once picked, as page 53, 02: your tile stays, the
 * rest fades, and the answer row. The person it is about sees their own answer with “This one is about you”. Once
 * revealed, as 53/15 and 53/16; for the person it is about, how many knew them and their points.
 */
export function AboutPlayerPhone({ state, stage, canGuess, disabled, send }: { state: RoomSnapshot; stage: Stage; canGuess: boolean; disabled: boolean; send: Send }) {
  const [choice, setChoice] = useState<number | null>(null);
  const card = stage.aboutPlayer;
  if (!card) return <p className="wait-note">{q('none')}</p>;
  const mine = state.view.ownSubmission?.value.kind === 'pick' ? state.view.ownSubmission.value.index : null;
  const shown = stage.revealed ? result(stage) : null;
  const self = state.selfPlayerId;
  const input = { kind: 'choice' as const, options: card.options.map((label, index) => ({ key: `a${index}`, label })),
    ...(card.options.some(text => text.length > LONG_ANSWER) ? { layout: 'list' as const } : {}) };
  const head = <><p className="ww-count">{q('cardOf', { current: card.index + 1, total: card.total })}</p>
    <div className="about-head"><Avatar look={lookOf(state, card.subjectId)} size={card.own ? 96 : 72} /><strong>{card.own ? q('aboutYouTitle') : q('about', { name: nameOf(state, card) })}</strong></div>
    <p className="ww-question about-line">{card.question}</p></>;
  if (shown) {
    const knew = shown.picks.filter(pick => pick.index === shown.answerIndex).length;
    const right = mine === shown.answerIndex;
    const knewLine = knew === 0 ? q('youKnownNone') : knew === 1 ? q('youKnownOne') : q('youKnownN', { count: knew });
    const title = card.own ? knewLine : right ? translate('room', 'correct') : mine === null ? q('noPick') : translate('room', 'notThisTime');
    return <section className="ww-phone is-result" aria-label={stage.prompt}>
      <VerdictLayout state={state} stage={stage} className="ww-verdict" kind={card.own ? 'is-none' : right ? 'is-right' : mine === null ? 'is-late' : 'is-wrong'} earned={earnedBy(stage, self)} title={title}
        label={`${q('answerWas')} ${card.options[shown.answerIndex] ?? ''}`}
        icon={card.own ? <span className="ww-own-face" aria-hidden="true"><Avatar look={lookOf(state, card.subjectId)} size={96} /></span> : <VerdictIcon name={right ? 'check' : mine === null ? 'timer-off' : 'x'} />}>
        <span className="r-chips">
          {!card.own && mine !== null && !right && <OptionChip index={mine} count={card.options.length} wrong>{card.options[mine]}</OptionChip>}
          <OptionChip index={shown.answerIndex} count={card.options.length}>{card.options[shown.answerIndex]}</OptionChip>
        </span>
      </VerdictLayout>
    </section>;
  }
  const tiles = (key: string | null, locked: boolean) => <AnswerInput sessionId={state.view.sessionId} input={input} draft={{ ...emptyDraft(input), text: key ?? '' }}
    onChange={draft => { const at = Number(draft.text.slice(1)); if (!locked) setChoice(Number.isInteger(at) ? at : null); }} legend={q('pick')} locked={locked} saved={locked && key !== null} />;
  if (card.own) return <section className="ww-phone is-in about-own" aria-label={stage.prompt}>{head}
    {card.answerIndex !== undefined && tiles(`a${card.answerIndex}`, true)}
    <p className="ww-mine"><strong>{q('aboutYou')}</strong></p></section>;
  if (mine !== null || !canGuess) return <section className="ww-phone is-in" aria-label={stage.prompt}>{head}
    {tiles(mine === null ? null : `a${mine}`, true)}
    {mine !== null && <AnswerStatus stage={stage} players={state.players} title={q('pickIn')} sub={q('answered', { count: stage.submittedCount, total: stage.eligibleCount })} />}</section>;
  return <form className="ww-phone ballot-form" aria-label={stage.prompt}
    onSubmit={event => { event.preventDefault(); if (choice !== null && !disabled) send('submission.submit', { stageRunId: stage.id, value: { kind: 'pick', index: choice } }); }}>
    {head}
    {tiles(choice === null ? null : `a${choice}`, disabled)}
    <button className="ballot-submit primary ww-send" disabled={disabled || choice === null}><Icon name="lock" size={20} />{choice === null ? q('pickFirst') : q('send')}</button>
  </form>;
}

/** The host's big button after a revealed card: the next card, or (after the last) on to the next scene. */
export const moreAboutCards = (stage: Stage | null | undefined) => Boolean(stage?.kind === 'aboutplayer' && stage.aboutPlayer && stage.aboutPlayer.index + 1 < stage.aboutPlayer.total);
