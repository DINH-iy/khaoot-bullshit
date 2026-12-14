import { useState, type ReactNode } from 'react';
import type { RoomSnapshot } from '@party/contracts';
import { defaultLook } from '@party/contracts';
import { withRound } from './question-stage.js';
import { translate, type TextKeyOf } from '../i18n/texts.js';
import { Avatar } from '../players/avatar.js';
import { Icon } from '../presentation/icons.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Send = (type: string, extra?: Record<string, unknown>) => void;
const m = (key: TextKeyOf<'most-likely'>, values?: Record<string, string | number>) => translate('most-likely', key, values);
/** Past this many cards the shared screen shows “3 of 40” without a dot per card. */
const MAX_DOTS = 20;
/** The shared screen lists at most this many players by their votes. */
const MAX_ROWS = 6;

const nameOf = (state: RoomSnapshot, id: string) => state.players.find(seat => seat.id === id)?.displayName ?? translate('play', 'formerPlayer');
const lookOf = (state: RoomSnapshot, id: string) => state.players.find(seat => seat.id === id)?.look ?? defaultLook(id);
const points = (milli: string) => { const value = Number(milli) / 1000; return `${value > 0 ? '+' : ''}${Number.isInteger(value) ? value : value.toFixed(1)}`; };
const result = (stage: Stage) => stage.reveal?.answer?.kind === 'mostLikely' ? stage.reveal.answer : null;
/** Each voted player with their votes, most first. */
const counted = (votes: { votedId: string }[]) => {
  const counts = new Map<string, number>(); for (const vote of votes) counts.set(vote.votedId, (counts.get(vote.votedId) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]);
};

/**
 * Most likely to… on the shared screen (and the host's frame): the statement big with how many have voted, then once
 * revealed the room's pick (the player, or tied players, with the most votes) and the others by their votes.
 */
export function MostLikelyBoard({ state, stage, timer }: { state: RoomSnapshot; stage: Stage; timer: ReactNode }) {
  const card = stage.mostLikely;
  if (!card) return <div className="card-board most-likely" role="region" aria-label={stage.prompt}>
    <div className="q-screen-head"><p className="q-screen-chip">{withRound(stage, stage.prompt)}</p></div>
    <p className="wait-note">{m('none')}</p></div>;
  const shown = stage.revealed ? result(stage) : null;
  const rows = shown ? counted(shown.votes) : [];
  return <div className="card-board most-likely" role="region" aria-label={stage.prompt}>
    <div className="q-screen-head"><p className="q-screen-chip">{withRound(stage, stage.prompt)}</p>
      <p className="s-count" role="status">{m('cardOf', { current: card.index + 1, total: card.total })}</p>{!stage.revealed && timer}</div>
    <p className="likely-statement">{card.statement}</p>
    {shown ? <div className="likely-result" key={`${card.index}-shown`}>
      {shown.top.length ? <div className="likely-top" aria-label={m('picked', { names: shown.top.map(id => nameOf(state, id)).join(', ') })}>
        {shown.top.map(id => <span key={id} className="likely-winner"><Avatar look={lookOf(state, id)} size={72} /><strong>{nameOf(state, id)}</strong></span>)}
      </div> : <p className="who-wrote-tally">{m('noVotes')}</p>}
      {rows.length > 0 && <ol className="likely-rows">{rows.slice(0, MAX_ROWS).map(([id, count]) => <li key={id} data-top={shown.top.includes(id) || undefined}>
        <Avatar look={lookOf(state, id)} size={28} /><span>{nameOf(state, id)}</span><b>{count === 1 ? m('voteOne') : m('voteN', { count })}</b></li>)}</ol>}
    </div> : <p className="who-wrote-tally">{m('voted', { count: stage.submittedCount, total: stage.eligibleCount })}</p>}
    {card.total <= MAX_DOTS && <div className="card-board-dots" aria-hidden="true">{Array.from({ length: card.total }, (_, at) => <span key={at} data-state={at === card.index ? 'now' : at < card.index ? 'seen' : undefined} />)}</div>}
  </div>;
}

/**
 * Most likely to… on a phone: the statement, then every other player to pick (one choice, one button). Once revealed:
 * whom the room picked and whether you voted with the room.
 */
export function MostLikelyPhone({ state, stage, canVote, disabled, send }: { state: RoomSnapshot; stage: Stage; canVote: boolean; disabled: boolean; send: Send }) {
  const [choice, setChoice] = useState<string | null>(null);
  const card = stage.mostLikely;
  if (!card) return <p className="wait-note">{m('none')}</p>;
  const self = state.selfPlayerId;
  const mine = state.view.ownSubmission?.value.kind === 'likely' ? state.view.ownSubmission.value.playerId : null;
  const shown = stage.revealed ? result(stage) : null;
  const award = self ? stage.reveal?.awards.find(row => row.playerId === self) : undefined;
  const head = <><p className="s-count" role="status">{m('cardOf', { current: card.index + 1, total: card.total })}</p><p className="likely-statement">{card.statement}</p></>;
  const section = (body: ReactNode) => <section className="answers-show answers-phone who-wrote-phone most-likely-phone" aria-label={stage.prompt}>{head}{body}</section>;
  if (shown) {
    const withRoom = mine !== null && shown.top.includes(mine);
    return section(<>
      <p className="about-answer"><span>{m('roomPicked')}</span> <strong>{shown.top.length ? shown.top.map(id => nameOf(state, id)).join(', ') : m('nobody')}</strong></p>
      <p className="who-wrote-you" data-right={withRoom || undefined}>{mine === null ? m('noVote') : withRoom ? m('withRoom') : m('youVoted', { name: nameOf(state, mine) })}
        {award && award.amountMilli !== '0' ? <strong> {points(award.amountMilli)}</strong> : null}</p>
    </>);
  }
  if (mine !== null || !canVote) return section(mine !== null ? <p className="who-wrote-author"><Avatar look={lookOf(state, mine)} size={36} /><span>{m('yourVote')} <strong>{nameOf(state, mine)}</strong></span></p> : null);
  const others = state.players.filter(seat => seat.id !== self);
  return <form className="answers-show answers-phone who-wrote-phone most-likely-phone ballot-form" aria-label={stage.prompt}
    onSubmit={event => { event.preventDefault(); if (choice && !disabled) send('submission.submit', { stageRunId: stage.id, value: { kind: 'likely', playerId: choice } }); }}>
    {head}
    <fieldset className="who-wrote-pick"><legend>{m('pick')}</legend>
      {others.map(seat => <label key={seat.id} className={`who-wrote-option${choice === seat.id ? ' chosen' : ''}`}>
        <input type="radio" name="player" value={seat.id} checked={choice === seat.id} disabled={disabled} onChange={() => setChoice(seat.id)} />
        <Avatar look={seat.look} size={36} /><span className="who-wrote-option-name">{seat.displayName}</span>
        <span className="who-wrote-mark" aria-hidden="true">{choice === seat.id && <Icon name="check" size={16} />}</span>
      </label>)}
    </fieldset>
    <button className="ballot-submit primary" disabled={disabled || !choice}>{choice ? m('send', { name: nameOf(state, choice) }) : m('pickFirst')}</button>
  </form>;
}

/** The host's big button after a revealed card: the next statement, or (after the last) on to the next scene. */
export const moreLikelyCards = (stage: Stage | null | undefined) => Boolean(stage?.kind === 'mostlikely' && stage.mostLikely && stage.mostLikely.index + 1 < stage.mostLikely.total);
