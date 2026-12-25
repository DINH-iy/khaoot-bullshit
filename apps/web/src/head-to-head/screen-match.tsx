import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { CREATURE_MAX_HP, type HeadToHeadView, type PlayerLook } from '@party/contracts';
import { Avatar } from '../players/avatar.js';
import { GameCover } from '../presentation/game-cover.js';
import { gameName } from '../presentation/game-names.js';
import { Icon } from '../presentation/icons.js';
import { CountryDuelScreen } from './country-duel-board.js';
import { useTexts } from '../i18n/texts.js';
import type { Waiting } from '../before-results/parts.js';
import { GAME_COVERS } from '../presentation/game-covers.js';
import type { Entrant } from '../results/model.js';
import { DuelFrame, duelTitle } from '../while-playing/duel-frame.js';
import { CREATURE_ICONS, CREATURE_NAMES } from './creature-board.js';
import { h } from './h2h-words.js';
import { TttMark, type Seat } from './match-frame.js';
import { PIECES, RPS_ICONS, squaresOf } from './pieces.js';
import './screen-match.css';

// A head-to-head game on the shared screen (canvas page 24: H2HTv_chess, _creature, _pool, _replay): the game's chip,
// the two players with the one to move outlined, the board big, and beside it what the room needs (the moves in
// chess, the room's picks in pool). Once it is over the game plays back by itself.
const FRAME_MS = 900; const HOLD_MS = 2600;
const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The replay's frame: steps through the game, holds the end, and starts again. Reduced motion stays on the end. */
function useLoop(total: number) {
  const [index, setIndex] = useState(calm() ? total - 1 : 0);
  useEffect(() => {
    if (calm() || total < 2) { setIndex(total - 1); return; }
    const timer = setTimeout(() => setIndex(current => current >= total - 1 ? 0 : current + 1), index >= total - 1 ? HOLD_MS : FRAME_MS);
    return () => clearTimeout(timer);
  }, [index, total]);
  return Math.min(index, total - 1);
}

const dark = (square: string) => ('abcdefgh'.indexOf(square[0]!) + Number(square[1])) % 2 === 0;
function ChessGrid({ fen, from, to }: { fen: string; from: string | null; to: string | null }) {
  return <div className="h2hs-chess" role="img" aria-label={h('chessBoard')}>
    {squaresOf(fen).map(({ square, piece }) => <span key={square} className={`${dark(square) ? 'dark' : 'light'}${square === from || square === to ? ' last' : ''}`}>
      {piece && <span className={piece === piece.toUpperCase() ? 'white' : 'black'}>{PIECES[piece]}{'︎'}</span>}</span>)}
  </div>;
}

function TttGrid({ cells, line }: { cells: (Seat | null)[]; line: number[] | null }) {
  return <div className="h2hs-ttt" role="img" aria-label={h('ttt', { first: '✕', second: '◯' })}>
    {cells.map((owner, cell) => <span key={cell} className={`${line?.includes(cell) ? 'line' : ''}${owner === null ? '' : ` mark-${owner}`}`}>{owner !== null && <TttMark seat={owner} />}</span>)}
  </div>;
}

/** Tic-tac-toe's three in a row, from the cells. */
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const lineOf = (cells: (Seat | null)[]) => LINES.find(line => line.every(cell => cells[cell] !== null && cells[cell] === cells[line[0]!])) ?? null;

/** The moves in pairs (1. e4 e5), the last four rows; white's move bold. */
function MoveList({ history }: { history: string[] }) {
  const rows = Array.from({ length: Math.ceil(history.length / 2) }, (_, row) => ({ number: row + 1, white: history[row * 2]!, black: history[row * 2 + 1] }));
  return <div className="h2hs-moves"><h3>{h('movesTitle')}</h3>
    <ol>{rows.slice(-4).map(row => <li key={row.number} value={row.number}><span>{row.number}.</span><strong>{row.white}{row.black ? '' : '…'}</strong>{row.black && <span>{row.black}</span>}</li>)}</ol>
  </div>;
}

export function ScreenMatch({ view, names, looks, picks, hold = false, pool, people }: {
  /** In a room, who is in it: until the replay the match stands in the frame of page 64. */ people?: { pair: Entrant[]; others: Waiting[] };
  view: HeadToHeadView; names: [string, string]; looks: [PlayerLook | undefined, PlayerLook | undefined];
  /** Pool in a room: how many picked each player. */ picks?: [number, number] | null;
  /** Decided: the last position stays for a moment, without playing it back, until the result comes. */ hold?: boolean;
  /** Pool's own live table (aim, shots), drawn by the board the phones use. */ pool?: ReactNode }) {
  const c = useTexts('creature-duel');
  const board = view.board; const outcome = view.outcome; const over = Boolean(outcome);
  const toMove = !over && (view.turn === 0 || view.turn === 1) ? view.turn : null;
  const replay = over && !hold && view.replay && (view.replay.game === 'chess' || view.replay.game === 'tictactoe') ? view.replay : null;
  const total = !replay ? 1 : replay.game === 'chess' ? replay.frames.length : replay.moves.length + 1;
  const index = useLoop(total);

  const sub = (seat: Seat) => board.game === 'chess' ? h(seat === 0 ? 'white' : 'black')
    : board.game === 'tictactoe' ? '' : board.game === 'rps' || board.game === 'country-duel' ? h(board.wins[seat] === 1 ? 'oneWin' : 'manyWins', { count: board.wins[seat] })
    : board.game === 'creature-duel' ? board.teams[seat].map(creature => CREATURE_NAMES[creature.kind]).join(', ')
    : board.solids === null ? '' : h(board.solids === seat ? 'solids' : 'stripes');
  const meta = board.game === 'chess' ? (toMove === null ? h('moveN', { move: Math.floor(board.moves / 2) + 1 }) : h('chessMeta', { move: Math.floor(board.moves / 2) + 1, name: names[toMove] }))
    : board.game === 'rps' || board.game === 'country-duel' ? h('firstTo', { target: board.firstTo })
    : board.game === 'eight-ball' && picks ? h('roomMatch', { count: picks[0] + picks[1] })
    : toMove !== null ? h('toMove', { name: names[toMove] }) : '';
  const side = (seat: Seat) => <div className={`h2hs-player${seat === 1 ? ' end' : ''}${toMove === seat ? ' to-move' : ''}${outcome?.kind === 'win' && outcome.seat === seat ? ' won' : ''}`}>
    {looks[seat] ? <Avatar look={looks[seat]!} size={60} /> : <span className="h2hs-initial" aria-hidden="true">{names[seat].trim()[0]?.toLocaleUpperCase() ?? '?'}</span>}
    <span className="h2hs-player-text"><strong>{names[seat]}</strong>{sub(seat) && <small>{board.game === 'tictactoe' ? ['✕', '◯'][seat] : sub(seat)}</small>}</span>
  </div>;

  let body: ReactNode;
  if (replay?.game === 'chess') { const frame = replay.frames[index]!; body = <div className="h2hs-chess-wrap"><ChessGrid fen={frame.fen} from={frame.from} to={frame.to} /></div>; }
  else if (replay?.game === 'tictactoe') { const cells: (Seat | null)[] = Array<Seat | null>(9).fill(null); replay.moves.slice(0, index).forEach((cell, move) => { cells[cell] = (move % 2) as Seat; });
    body = <TttGrid cells={cells} line={index === total - 1 ? lineOf(cells) : null} />; }
  else if (board.game === 'chess') body = <div className="h2hs-chess-wrap with-moves"><ChessGrid fen={board.fen} from={board.lastMove?.from ?? null} to={board.lastMove?.to ?? null} />{board.history && <MoveList history={board.history} />}</div>;
  else if (board.game === 'tictactoe') body = <TttGrid cells={board.cells.map(cell => cell ?? null)} line={board.line} />;
  else if (board.game === 'rps') body = <div className="h2hs-rps">{([0, 1] as const).map(seat => <div key={seat} className={board.last?.winner === seat ? 'won' : ''}>
    <span className="h2hs-rps-pick" aria-hidden="true">{board.last ? RPS_ICONS[board.last.picks[seat]] : '?'}</span>
    <strong>{board.picked[seat] && !over ? h('picked') : board.last ? (board.last.winner === seat ? h('winsRound', { name: names[seat] }) : '') : h('thinking')}</strong></div>)}</div>;
  else if (board.game === 'country-duel') body = <CountryDuelScreen board={board} names={names} />;
  else if (board.game === 'creature-duel') {
    // The creature just hit is the one whose side moves now (the other side moved last).
    const hit = board.last && board.last !== 'switch' && board.last !== 'guard' && board.last !== 'mend' ? (toMove ?? null) : null;
    body = <div className="h2hs-creatures">{([0, 1] as const).map(seat => { const creature = board.teams[seat][board.active[seat]]!; const share = creature.hp / CREATURE_MAX_HP;
      return <div key={seat} className="h2hs-creature">
        <span className={`h2hs-creature-icon${hit === seat ? ' hit' : ''}`} aria-hidden="true">{CREATURE_ICONS[creature.kind]}</span>
        <strong>{CREATURE_NAMES[creature.kind]}</strong>
        <span className="h2hs-hp" aria-hidden="true"><span style={{ width: `${share * 100}%`, background: share > .5 ? '#22c55e' : share > .25 ? '#fbbf24' : '#ef4444' }} /></span>
        <small>{creature.hp ? `${creature.hp} / ${CREATURE_MAX_HP}` : c('fallen')}{board.guards[seat] ? ` · ${c('guarding')}` : ''}</small>
        {hit === seat && board.last && <span className="h2hs-hit">{h('hitBy', { move: c(board.last).split(' · ')[0]! })}</span>}
      </div>; })}</div>;
  }
  else body = <div className="h2hs-pool"><div className="h2hs-table">{pool}</div>
    {picks && <aside className="h2hs-picks"><h3>{h('roomPicked')}</h3>
      {([0, 1] as const).map(seat => <div key={seat} className={`h2hs-pick seat-${seat}`}><p><span>{names[seat]}</span><strong>{picks[seat] === 1 ? h('onePick') : h('pickCount', { count: picks[seat] })}</strong></p>
        <span className="h2hs-pick-bar" aria-hidden="true"><span style={{ width: `${picks[0] + picks[1] ? picks[seat] / (picks[0] + picks[1]) * 100 : 0}%` }} /></span></div>)}
      {toMove !== null && <p className="h2hs-note">{board.shotClock ? `${h('shotClock', { seconds: board.shotClock.seconds })} ` : ''}{h('poolNote', { name: names[toMove] })}</p>}
    </aside>}</div>;

  if (people && !replay && (!over || hold)) return <DuelFrame icon={GAME_COVERS[view.game].icon} name={gameName(view.game)} pair={people.pair} others={people.others}
    title={duelTitle(view.game, names, { toMove, wins: board.game === 'rps' || board.game === 'country-duel' ? board.wins as [number, number] : undefined })}>
    {board.game === 'chess' ? <ChessGrid fen={board.fen} from={board.lastMove?.from ?? null} to={board.lastMove?.to ?? null} /> : board.game === 'eight-ball' ? <div className="h2hs-table">{pool}</div> : body}</DuelFrame>;
  // Mounted on the room itself (inside its look), over the room's bar: the match is the whole screen.
  const frame = <div className={`h2hs h2hs-game-${view.game}`} role="region" aria-label={h('versus', { first: names[0], second: names[1] })}>
    <header className="h2hs-head"><p className="h2hs-chip"><GameCover game={view.game} className="h2hs-cover" />{h('screenChip', { game: gameName(view.game) })}</p>{meta && <p className="h2hs-meta">{meta}</p>}</header>
    <div className="h2hs-versus">{side(0)}<span className="h2hs-mid">{board.game === 'rps' || board.game === 'country-duel' ? `${board.wins[0]} – ${board.wins[1]}` : outcome?.kind === 'draw' ? <Icon name="equal" /> : h('vs')}</span>{side(1)}</div>
    <div className="h2hs-body">{body}</div>
    {replay && <div className="h2hs-replay-bar" aria-hidden="true"><Icon name="play" /><span className="h2hs-track"><span style={{ width: `${total > 1 ? index / (total - 1) * 100 : 100}%` }} /></span>
      <span>{h('moveOf', { move: index, total: total - 1 })}</span></div>}
  </div>;
  const room = typeof document === 'undefined' ? null : document.querySelector('main.room');
  return room ? createPortal(frame, room) : frame;
}
