import { useState, type ReactNode } from 'react';
import type { RoomSnapshot } from '@party/contracts';
import { defaultLook } from '@party/contracts';
import { withRound } from './question-stage.js';
import { translate, type TextKeyOf } from '../i18n/texts.js';
import { Avatar } from '../players/avatar.js';
import { Icon } from '../presentation/icons.js';
import { PlayerPick } from './player-pick.js';
import { AnswerStatus } from './answer-status.js';
import { VerdictLayout, VerdictIcon, earnedBy } from './reveal-stage.js';
import './card-rounds.css';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Send = (type: string, extra?: Record<string, unknown>) => void;
const m = (key: TextKeyOf<'most-likely'>, values?: Record<string, string | number>) => translate('most-likely', key, values);
/** Past this many cards the shared screen shows “3 of 40” without a dot per card. */
const MAX_DOTS = 20;
/** The shared screen lists at most this many players by their votes. */
const MAX_ROWS = 6;

const nameOf = (state: RoomSnapshot, id: string) => state.players.find(seat => seat.id === id)?.displayName ?? translate('play', 'formerPlayer');
const lookOf = (state: RoomSnapshot, id: string) => state.players.find(seat => seat.id === id)?.look ?? defaultLook(id);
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
 * Most likely to… on a phone (page 53: 33 picking, 10 voted, 23 the result): the statement, every other player as a face
 * to pick and one Vote button; once voted, that face big and the answer row. Once revealed: the room's pick with a crown,
 * the votes as bars (your vote ticked), the points and the place card.
 */
export function MostLikelyPhone({ state, stage, canVote, disabled, send }: { state: RoomSnapshot; stage: Stage; canVote: boolean; disabled: boolean; send: Send }) {
  const [choice, setChoice] = useState<string | null>(null);
  const card = stage.mostLikely;
  if (!card) return <p className="wait-note">{m('none')}</p>;
  const self = state.selfPlayerId;
  const mine = state.view.ownSubmission?.value.kind === 'likely' ? state.view.ownSubmission.value.playerId : null;
  const shown = stage.revealed ? result(stage) : null;
  const head = <><p className="ww-count">{m('cardOf', { current: card.index + 1, total: card.total })}</p><p className="ww-question likely-line">{card.statement}</p></>;
  if (shown) {
    const withRoom = mine !== null && shown.top.includes(mine);
    const rows = counted(shown.votes); const most = rows[0]?.[1] ?? 0;
    const picked = shown.top.length ? shown.top.map(id => id === self ? m('pickedYou') : nameOf(state, id)) : [m('nobody')];
    const title = shown.top.length === 1 && shown.top[0] === self ? m('pickedYou') : shown.top.length ? m('picked', { names: picked.join(', ') }) : m('noVotes');
    const line = mine === null ? m('noVote') : withRoom ? m('withRoom') : m('youVoted', { name: nameOf(state, mine) });
    return <section className="ww-phone is-result" aria-label={stage.prompt}>
      <VerdictLayout state={state} stage={stage} className="ww-verdict likely-verdict" kind={withRoom ? 'is-right' : 'is-none'} earned={earnedBy(stage, self)} title={title} label={line}
        icon={shown.top.length ? <span className="likely-crowned" aria-hidden="true"><span className="likely-crown"><Icon name="crown" size={44} /></span>
          <span className="likely-faces">{shown.top.slice(0, 3).map(id => <Avatar key={id} look={lookOf(state, id)} size={shown.top.length > 1 ? 72 : 120} />)}</span></span> : <VerdictIcon name="users" />}>
        {rows.length > 0 && <ol className="likely-bars" aria-hidden="true">{rows.slice(0, MAX_ROWS).map(([id, count]) => <li key={id} data-top={shown.top.includes(id) || undefined}>
          <Avatar look={lookOf(state, id)} size={30} /><span className="likely-bar"><span style={{ width: `${most ? count / most * 100 : 0}%` }} /></span><b>{count}</b>
          <span className="likely-tick">{mine === id && <Icon name="check" size={18} />}</span></li>)}</ol>}
      </VerdictLayout>
    </section>;
  }
  if (mine !== null || !canVote) return <section className="ww-phone is-in" aria-label={stage.prompt}>{head}
    {mine !== null && <><p className="likely-mine"><span className="visually-hidden">{m('yourVote')} </span><Avatar look={lookOf(state, mine)} size={150} /><strong>{nameOf(state, mine)}</strong></p>
      <AnswerStatus stage={stage} players={state.players} title={m('voteIn')} sub={m('voted', { count: stage.submittedCount, total: stage.eligibleCount })} /></>}
  </section>;
  const others = state.players.filter(seat => seat.id !== self).map(seat => ({ id: seat.id, name: seat.displayName, look: seat.look }));
  return <form className="ww-phone ballot-form likely-pick" aria-label={stage.prompt}
    onSubmit={event => { event.preventDefault(); if (choice && !disabled) send('submission.submit', { stageRunId: stage.id, value: { kind: 'likely', playerId: choice } }); }}>
    {head}
    <PlayerPick people={others} choice={choice} onChoice={setChoice} disabled={disabled} legend={m('pick')} name="player" fill />
    <button className="ballot-submit primary ww-send" disabled={disabled || !choice}><Icon name="check" size={22} />{choice ? m('send', { name: nameOf(state, choice) }) : m('pickFirst')}</button>
  </form>;
}

/** The host's big button after a revealed card: the next statement, or (after the last) on to the next scene. */
export const moreLikelyCards = (stage: Stage | null | undefined) => Boolean(stage?.kind === 'mostlikely' && stage.mostLikely && stage.mostLikely.index + 1 < stage.mostLikely.total);
