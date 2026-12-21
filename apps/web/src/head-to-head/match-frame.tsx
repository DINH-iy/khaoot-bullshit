import { useEffect, useRef } from 'react';
import { DRAW_OFFER_GAMES, type DrawAnswer, type HeadToHeadView } from '@party/contracts';
import { GameCover } from '../presentation/game-cover.js';
import { gameName } from '../presentation/game-names.js';
import { h } from './h2h-words.js';
import { translate } from '../i18n/texts.js';

// The frame around every head-to-head board (canvas page 24): the game and the two players on top,
// offering a draw and giving up at the bottom, and the sheet that asks before giving up.
export type Seat = 0 | 1;

/** ✕ and ◯ drawn, so they are as bold as the boards' on every phone and screen. */
export const TttMark = ({ seat }: { seat: Seat }) => <svg viewBox="0 0 100 100" aria-hidden="true" className="h2h-ttt-mark">
  {seat === 0 ? <path d="M30 30 70 70 M70 30 30 70" /> : <circle cx="50" cy="50" r="36" />}</svg>;
const MARKS = ['✕', '◯'];

/** What stands under a player's name: their colour in chess, their mark in tic-tac-toe, their wins in rock paper scissors. */
function sideLine(view: HeadToHeadView, seat: Seat) {
  const board = view.board;
  if (board.game === 'chess') return h(seat === 0 ? 'white' : 'black');
  if (board.game === 'tictactoe') return MARKS[seat]!;
  if (board.game === 'rps') return h(board.wins[seat] === 1 ? 'oneWin' : 'manyWins', { count: board.wins[seat] });
  if (board.game === 'creature-duel') return h('creaturesLeft', { count: board.teams[seat].filter(creature => creature.hp > 0).length });
  return '';
}

/** The game (its cover and name) and the two players, the one to move outlined in green; you are always on the left. */
export function MatchBar({ view, names, shown, stake }: { view: HeadToHeadView; names: [string, string]; shown: (seat: Seat) => string; stake: number }) {
  const left: Seat = view.seat ?? 0; const right: Seat = left === 0 ? 1 : 0;
  const board = view.board;
  // Right of the game: Finished, the target in rock paper scissors, or the chips each player put in.
  const meta = view.outcome ? h('finished') : board.game === 'rps' ? h('firstTo', { target: board.firstTo })
    : board.game === 'creature-duel' && !stake ? translate('creature-duel', board.teams[0].length > 1 ? 'team' : 'solo') : stake > 0 ? h('stakeEach', { count: stake.toLocaleString() }) : '';
  const side = (seat: Seat, end: boolean) => <span className={`h2h-player${end ? ' end' : ''}${!view.outcome && view.turn === seat ? ' to-move' : ''}`}>
    <span className={`h2h-avatar seat-${seat === left ? 'me' : 'them'}`} aria-hidden="true">{(names[seat].trim()[0] ?? '?').toLocaleUpperCase()}</span>
    <span className="h2h-player-text"><strong>{shown(seat)}</strong>{sideLine(view, seat) && <small>{sideLine(view, seat)}</small>}</span>
  </span>;
  return <div className="h2h-top">
    <p className="h2h-game"><span className="h2h-game-name"><GameCover game={view.game} className="h2h-cover" />{gameName(view.game)}</span>{meta && <span>{meta}</span>}</p>
    <div className="h2h-versus" role="group" aria-label={h('versus', { first: names[left], second: names[right] })}>
      {side(left, false)}
      <span className="h2h-versus-mid">{board.game === 'rps' ? `${board.wins[left]} – ${board.wins[right]}` : h('vs')}</span>
      {side(right, true)}
    </div>
  </div>;
}

/** Offer a draw (chess) and Give up, side by side at the bottom; an offer from the other player waits above them. */
export function MatchFoot({ view, names, busy, onDraw, onGiveUp }: { view: HeadToHeadView; names: [string, string]; busy: boolean;
  onDraw?: ((answer: DrawAnswer) => void) | undefined; onGiveUp?: (() => void) | undefined }) {
  const me = view.seat; if (me === null) return null;
  const draws = onDraw && DRAW_OFFER_GAMES.includes(view.game);
  const theirs = draws && view.drawOffer !== undefined && view.drawOffer !== me;
  const mine = draws && view.drawOffer === me;
  if (!draws && !onGiveUp) return null;
  return <>
    {theirs && <div className="h2h-offer" role="alert">
      <p>{h('drawOfferFrom', { name: names[me === 0 ? 1 : 0] })}</p>
      <div className="h2h-foot"><button type="button" className="h2h-foot-button" disabled={busy} onClick={() => onDraw('decline')}>{h('playOn')}</button>
        <button type="button" className="h2h-foot-button primary" disabled={busy} onClick={() => onDraw('accept')}>{h('acceptDraw')}</button></div>
    </div>}
    <div className="h2h-foot">
      {draws && !theirs && <button type="button" className="h2h-foot-button" disabled={busy} aria-pressed={Boolean(mine)} onClick={() => onDraw(mine ? 'decline' : 'offer')}>{h(mine ? 'drawOffered' : 'offerDraw')}</button>}
      {onGiveUp && <button type="button" className="h2h-foot-button danger-text" disabled={busy} onClick={onGiveUp}>{h('giveUp')}</button>}
    </div>
  </>;
}

/** Give up? A sheet over the game, with what it costs: the red Yes and Keep playing. */
export function GiveUpSheet({ name, stake, busy, onYes, onNo }: { name: string; stake: number; busy: boolean; onYes: () => void; onNo: () => void }) {
  const keep = useRef<HTMLButtonElement>(null);
  useEffect(() => { keep.current?.focus(); }, []);
  return <div className="h2h-sheet-backdrop" onClick={event => { if (event.target === event.currentTarget) onNo(); }}
    onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); onNo(); } }}>
    <div className="h2h-sheet" role="alertdialog" aria-modal="true" aria-labelledby="h2h-give-up-title" aria-describedby="h2h-give-up-text">
      <h3 id="h2h-give-up-title">{h('giveUpAgainst', { name })}</h3>
      <p id="h2h-give-up-text">{stake > 0 ? h('giveUpStake', { name, count: stake.toLocaleString() }) : h('giveUpNoStake', { name })}</p>
      <button type="button" className="h2h-sheet-yes" disabled={busy} onClick={onYes}>{h('yesGiveUp')}</button>
      <button ref={keep} type="button" className="h2h-sheet-no" onClick={onNo}>{h('keepPlaying')}</button>
    </div>
  </div>;
}
