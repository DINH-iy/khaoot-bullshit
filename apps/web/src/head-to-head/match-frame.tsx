import { useState, type ReactNode } from 'react';
import { DRAW_OFFER_GAMES, type DrawAnswer, type HeadToHeadView, type PlayerLook } from '@party/contracts';
import { Avatar } from '../players/avatar.js';
import { BottomSheet } from '../room-extras/bottom-sheet.js';
import { GameSymbol } from '../presentation/game-symbol.js';
import { gameName } from '../presentation/game-names.js';
import { Icon } from '../presentation/icons.js';
import type { IconName } from '../presentation/icon-paths.js';
import { h } from './h2h-words.js';
import './head-to-head.css';

// The frame around every head-to-head game on a phone (canvas page 52, step 10.7): one line on top with ‹, you,
// the score and the other player (the ring on whose move it is) and ⋯; the ⋯ sheet (how it works, chat, a draw,
// give up); the sheet that asks before giving up; and the one end screen for every game.
export type Seat = 0 | 1;
export const other = (seat: Seat): Seat => seat === 0 ? 1 : 0;

/** ✕ and ◯ drawn, so they are as bold as the boards' on every phone and screen. */
export const TttMark = ({ seat }: { seat: Seat }) => <svg viewBox="0 0 100 100" aria-hidden="true" className="h2h-ttt-mark">
  {seat === 0 ? <path d="M30 30 70 70 M70 30 30 70" /> : <circle cx="50" cy="50" r="36" />}</svg>;

/** What a match page gets from the challenges around it: the way back, the players' looks, your chips, chat and another game. */
export interface MatchFrame {
  onBack: () => void; backLabel: string;
  looks?: [PlayerLook | undefined, PlayerLook | undefined] | undefined;
  /** Your chips, shown on the end screen's line (left out when the room plays without chips). */
  balance?: number | undefined;
  onChat?: (() => void) | undefined;
  onAnother?: (() => void) | undefined;
}

/** A player's avatar, or the first letter of their name when the look is not known. */
export function MatchAvatar({ look, name, size, ring = false }: { look: PlayerLook | undefined; name: string; size: number; ring?: boolean }) {
  return <span className={`match-avatar${ring ? ' is-to-move' : ''}`} style={{ width: size, height: size }} aria-hidden="true">
    {look ? <Avatar look={look} size={size} /> : <span className="match-letter">{(name.trim()[0] ?? '?').toLocaleUpperCase()}</span>}
  </span>;
}

export interface MatchSide { name: string; line: string; look: PlayerLook | undefined; toMove: boolean }

/** The line on top of a match: ‹ back, you (left) and the other (right) with the score or “vs” between, and ⋯. */
export function MatchLine({ sides, middle, label, onBack, backLabel, onMore }: {
  sides: [MatchSide, MatchSide]; middle: string; label: string; onBack?: (() => void) | undefined; backLabel?: string | undefined; onMore?: (() => void) | undefined;
}) {
  const side = ({ name, line, look, toMove }: MatchSide, end: boolean) => <span className={`match-side${end ? ' is-end' : ''}`}>
    <MatchAvatar look={look} name={name} size={36} ring={toMove} />
    <span className="match-side-text"><strong>{name}</strong>{line && <small>{line}</small>}</span>
  </span>;
  return <header className="match-line">
    {onBack && <button type="button" className="match-round" aria-label={backLabel} onClick={onBack}><Icon name="chevron-left" size={20} /></button>}
    <div className="match-sides" role="group" aria-label={label}>
      {side(sides[0], false)}
      <span className="match-mid">{middle}</span>
      {side(sides[1], true)}
    </div>
    {onMore ? <button type="button" className="match-round" aria-label={h('more')} aria-haspopup="dialog" onClick={onMore}><Icon name="ellipsis" size={20} /></button>
      : onBack && <span className="match-round-gap" aria-hidden="true" />}
  </header>;
}

/** What stands under a player's name: their colour in chess, their mark in tic-tac-toe, their wins in rock paper scissors. */
export function sideLine(view: HeadToHeadView, seat: Seat) {
  const board = view.board;
  if (board.game === 'chess') return h(seat === 0 ? 'whiteSide' : 'blackSide');
  if (board.game === 'tictactoe') return h(seat === 0 ? 'crosses' : 'circles');
  if (board.game === 'rps' || board.game === 'country-duel') return h(board.wins[seat] === 1 ? 'oneWin' : 'manyWins', { count: board.wins[seat] });
  if (board.game === 'creature-duel') return h('creaturesLeft', { count: board.teams[seat].filter(creature => creature.hp > 0).length });
  return '';
}

/** One row of the ⋯ sheet: an icon, the label and ›. */
const MoreRow = ({ icon, label, onClick, pressed, disabled }: { icon: IconName; label: string; onClick: () => void; pressed?: boolean; disabled?: boolean }) =>
  <li><button type="button" className="match-more-row" disabled={disabled} aria-pressed={pressed} onClick={onClick}>
    <Icon name={icon} size={18} /><span>{label}</span><Icon name="chevron-right" size={16} /></button></li>;

/**
 * ⋯ during a match (board 52/29): How it works, Chat with the other player, Offer a draw (chess), then a red Give up,
 * which asks first (52/30). How it works opens as the sheet's next page.
 */
export function MatchMore({ view, title, how, them, stake, busy, onClose, onChat, onDraw, onGiveUp, extra, start = 'menu' }: {
  view: HeadToHeadView | null; title: string; how: string; them: string; stake: number; busy: boolean; onClose: () => void;
  onChat?: (() => void) | undefined; onDraw?: ((answer: DrawAnswer) => void) | undefined; onGiveUp?: (() => void) | undefined; extra?: ReactNode;
  /** A duel in a round has no ⋯: its Give up opens straight on the question. */
  start?: 'menu' | 'give-up';
}) {
  const [page, setPage] = useState<'menu' | 'how' | 'give-up'>(start);
  const me = view?.seat ?? null;
  const draws = view && onDraw && me !== null && DRAW_OFFER_GAMES.includes(view.game) && !(view.drawOffer !== undefined && view.drawOffer !== me);
  const offered = view?.drawOffer !== undefined && view.drawOffer === me;
  if (page === 'give-up' && onGiveUp) return <BottomSheet title={h('giveUpTitle')} onClose={onClose} className="match-give-up">
    <p className="match-sheet-text">{stake > 0 ? h('giveUpStake', { name: them, count: stake.toLocaleString() }) : h('giveUpNoStake', { name: them })}</p>
    <div className="match-sheet-buttons">
      <button type="button" className="match-sheet-button" onClick={onClose}>{h('keepPlaying')}</button>
      <button type="button" className="match-sheet-button is-danger" disabled={busy} onClick={() => { onClose(); onGiveUp(); }}><Icon name="flag" size={18} />{h('giveUp')}</button>
    </div>
  </BottomSheet>;
  return <BottomSheet title={page === 'how' ? h('howItWorks') : title} onClose={onClose} onBack={page === 'how' ? () => setPage('menu') : undefined}
    page={page} motion={page === 'how' ? 'fwd' : null}>
    {page === 'how' ? <p className="match-sheet-text">{how}</p> : <>
      <ul className="match-more-list">
        <MoreRow icon="info" label={h('howItWorks')} onClick={() => setPage('how')} />
        {onChat && <MoreRow icon="message-circle" label={h('chatWith', { name: them })} onClick={() => { onClose(); onChat(); }} />}
        {draws && <MoreRow icon="equal" label={h(offered ? 'drawOffered' : 'offerDraw')} pressed={offered} disabled={busy}
          onClick={() => { onDraw(offered ? 'decline' : 'offer'); onClose(); }} />}
      </ul>
      {extra}
      {onGiveUp && <button type="button" className="match-give-up-button" disabled={busy} onClick={() => setPage('give-up')}><Icon name="flag" size={18} />{h('giveUp')}</button>}
    </>}
  </BottomSheet>;
}

/** The other player's draw offer, above the board: play on or accept. */
export function DrawOffer({ view, names, busy, onDraw }: { view: HeadToHeadView; names: [string, string]; busy: boolean; onDraw?: ((answer: DrawAnswer) => void) | undefined }) {
  const me = view.seat;
  if (me === null || !onDraw || !DRAW_OFFER_GAMES.includes(view.game) || view.drawOffer === undefined || view.drawOffer === me || view.outcome) return null;
  return <div className="h2h-offer" role="alert">
    <p>{h('drawOfferFrom', { name: names[other(me)] })}</p>
    <div className="h2h-foot"><button type="button" className="h2h-foot-button" disabled={busy} onClick={() => onDraw('decline')}>{h('playOn')}</button>
      <button type="button" className="h2h-foot-button primary" disabled={busy} onClick={() => onDraw('accept')}>{h('acceptDraw')}</button></div>
  </div>;
}

/** A duel in a round (no match line, so no ⋯): Offer a draw (chess) and Give up at the bottom. */
export function DuelFoot({ view, busy, onDraw, onGiveUp }: { view: HeadToHeadView; busy: boolean; onDraw?: ((answer: DrawAnswer) => void) | undefined; onGiveUp?: (() => void) | undefined }) {
  const me = view.seat; if (me === null || view.outcome) return null;
  const draws = onDraw && DRAW_OFFER_GAMES.includes(view.game) && !(view.drawOffer !== undefined && view.drawOffer !== me);
  const mine = view.drawOffer === me;
  if (!draws && !onGiveUp) return null;
  return <div className="h2h-foot">
    {draws && <button type="button" className="h2h-foot-button" disabled={busy} aria-pressed={mine} onClick={() => onDraw(mine ? 'decline' : 'offer')}>{h(mine ? 'drawOffered' : 'offerDraw')}</button>}
    {onGiveUp && <button type="button" className="h2h-foot-button danger-text" disabled={busy} onClick={onGiveUp}><Icon name="flag" size={16} />{h('giveUp')}</button>}
  </div>;
}

/** The end screen's line (boards 52/27–28): ‹, the game and your chips. */
export function EndLine({ game, onBack, backLabel, balance }: { game: HeadToHeadView['game'] | 'brick-rally'; onBack: () => void; backLabel: string; balance?: number | undefined }) {
  return <header className="match-line is-end">
    <button type="button" className="match-round" aria-label={backLabel} onClick={onBack}><Icon name="chevron-left" size={20} /></button>
    <span className="challenge-game-mark" data-game={game} aria-hidden="true"><GameSymbol game={game} /></span>
    <h2>{gameName(game)}</h2>
    {balance !== undefined && <p className="chip-pill"><Icon name="coins" size={16} /><strong>{balance.toLocaleString()}</strong></p>}
  </header>;
}

/**
 * The one end screen (boards 52/27–28): the winner's avatar with a crown and the other's small beside it, who won,
 * how and the chips, the replay card, then Another game and Rematch.
 */
export function MatchEnd({ looks, names, winner, title, line, won, replay, onAnother, onRematch, busy }: {
  looks: [PlayerLook | undefined, PlayerLook | undefined]; names: [string, string];
  /** The seat that won, or null for a draw. Seat 0 is always this phone's player here. */
  winner: Seat | null; title: string; line: string; won: boolean; replay?: ReactNode;
  onAnother?: (() => void) | undefined; onRematch?: (() => void) | undefined; busy: boolean;
}) {
  const big: Seat = winner ?? 0; const small = other(big);
  return <div className="h2h-end">
    <div className={`match-end-faces${winner === null ? ' is-draw' : ''}`} aria-hidden="true">
      {winner !== null && <Icon name="crown" size={40} className="match-end-crown" />}
      <MatchAvatar look={looks[big]} name={names[big]} size={winner === null ? 72 : 104} />
      <MatchAvatar look={looks[small]} name={names[small]} size={winner === null ? 72 : 48} />
    </div>
    <p className="h2h-end-title" role="status">{title}</p>
    {line && <p className={`h2h-end-line${won ? ' is-won' : ''}`}>{line}</p>}
    {replay}
    {(onAnother || onRematch) && <div className="h2h-foot match-end-foot">
      {onAnother && <button type="button" className="h2h-foot-button" onClick={onAnother}>{h('anotherGame')}</button>}
      {onRematch && <button type="button" className="h2h-foot-button primary" disabled={busy} onClick={onRematch}><Icon name="rotate-ccw" size={18} />{h('rematch')}</button>}
    </div>}
  </div>;
}
