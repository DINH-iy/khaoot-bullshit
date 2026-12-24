import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { DrawAnswer, HeadToHeadKey, HeadToHeadMove, HeadToHeadView } from '@party/contracts';
import { CreatureBoard } from './creature-board.js';
import { CountryDuelBoard } from './country-duel-board.js';
import { PoolBoard } from './eight-ball/pool-board.js';
import type { PoolLive } from './eight-ball/live-aim.js';
import { Replay } from './replay.js';
import { PIECES, RPS_ICONS, squaresOf } from './pieces.js';
import { h, listItem } from './h2h-words.js';
import { DrawOffer, DuelFoot, EndLine, MatchEnd, MatchLine, MatchMore, TttMark, other, sideLine, type MatchFrame, type Seat } from './match-frame.js';
import { gameHowToPlay, gameName } from '../presentation/game-names.js';
import { Icon } from '../presentation/icons.js';
import type { IconName } from '../presentation/icon-paths.js';
import './head-to-head.css';

type Board<K extends HeadToHeadKey> = Extract<HeadToHeadView['board'], { game: K }>;
interface BoardProps<K extends HeadToHeadKey> { view: HeadToHeadView; board: Board<K>; names: [string, string]; canMove: boolean; onMove: (move: HeadToHeadMove) => void; statusLabel?: string | undefined; live?: PoolLive | undefined;
  /** The players' looks, when the page knows them (the country duel's “Waiting for Joris” shows his face). */ looks?: MatchFrame['looks'] | undefined }

const RPS_ORDER = ['rock', 'paper', 'scissors'] as const;
const RPS_LINE: Record<typeof RPS_ORDER[number], IconName> = { rock: 'grab', paper: 'hand', scissors: 'scissors' };
const pickName = (pick: typeof RPS_ORDER[number]) => listItem('picks', RPS_ORDER.indexOf(pick));
const pieceName = (piece: string) => listItem('pieces', 'kqrbnp'.indexOf(piece.toLowerCase()));
const capital = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1);

// Rock paper scissors (boards 52/19–20): the round and first to, three big picks; when a round is played both hands
// appear at the same moment, the other's above and yours below, with who won it, before the next round's picks.
const REVEAL_MS = 2600;
function RpsBoard({ view, board, names, canMove, onMove }: BoardProps<'rps'>) {
  const me = view.seat; const mine = me === null ? null : board.picked[me];
  const left: Seat = me ?? 0; const right = other(left);
  const last = board.last;
  const firstRound = useRef(board.round);
  const [reveal, setReveal] = useState(false);
  useEffect(() => {
    if (board.round === firstRound.current || !last) return;
    setReveal(true); const timer = setTimeout(() => setReveal(false), REVEAL_MS);
    return () => clearTimeout(timer);
  }, [board.round, last]);
  if (reveal && last) {
    const result = last.winner === null ? h('tieAgain') : last.winner === me ? h('youWinThis') : h('theyWinThis', { name: names[last.winner] });
    const hand = (seat: Seat) => <div className={`h2h-rps-hand${seat === left && me !== null ? ' is-mine' : ''}`}>
      <span className="h2h-rps-ball"><Icon name={RPS_LINE[last.picks[seat]]} size={60} /></span>
      <small>{h('pickOf', { name: seat === me ? h('youLabel') : names[seat], pick: pickName(last.picks[seat]) })}</small>
    </div>;
    return <div className="h2h-rps h2h-rps-reveal" role="status">
      {hand(right)}
      <p className={`h2h-rps-result${last.winner !== null && last.winner === me ? ' is-won' : ''}`}>{result}</p>
      {hand(left)}
    </div>;
  }
  const heading = me !== null && mine && board.yourPick ? h('youPicked', { pick: RPS_ICONS[board.yourPick], name: names[right] }) : h('pickOne', { round: board.round });
  return <div className="h2h-rps">
    {!view.outcome && <div className="h2h-heading"><p className="h2h-turn" role="status">{heading}</p><p className="h2h-hint">{h('firstToLine', { target: board.firstTo })}</p></div>}
    {me !== null && !view.outcome && <div className="h2h-rps-picks" role="radiogroup" aria-label={h('yourPick')}>
      {RPS_ORDER.map((pick, index) => <button key={pick} type="button" role="radio" className={`is-${pick}`} disabled={!canMove || Boolean(mine)} aria-checked={board.yourPick === pick} onClick={() => onMove({ game: 'rps', pick })}>
        <span className="h2h-rps-ball"><Icon name={RPS_LINE[pick]} size={40} /></span><span><strong>{capital(pickName(pick))}</strong><small>{h('beats', { pick: pickName(RPS_ORDER[(index + 2) % 3]!) })}</small></span></button>)}
    </div>}
    {me === null && !view.outcome && <p className="h2h-hint">{board.picked.map((done, seat) => `${names[seat]}: ${h(done ? 'picked' : 'thinking')}`).join(' · ')}</p>}
  </div>;
}

// Tic-tac-toe (board H2H_ttt): nine big cells, ✕ in the accent and ◯ in amber; a free cell you may take is outlined.
function TicTacToeBoard({ view, board, names, canMove, onMove }: BoardProps<'tictactoe'>) {
  const marks = ['✕', '◯'];
  const mine = canMove && view.turn === view.seat;
  return <div className="h2h-ttt-wrap">
    <div className="h2h-ttt" role="grid" aria-label={h('ttt', { first: names[0], second: names[1] })}>
      {[0, 1, 2].map(row => <div key={row} role="row" className="h2h-ttt-row">{[0, 1, 2].map(column => { const cell = row * 3 + column; const owner = board.cells[cell];
        const empty = owner === null || owner === undefined;
        return <button key={cell} type="button" role="gridcell" className={[board.line?.includes(cell) ? 'line' : '', empty ? '' : `mark-${owner}`].join(' ').trim() || undefined} disabled={!mine || !empty}
          aria-label={h('cell', { row: row + 1, column: column + 1, owner: empty ? h('empty') : names[owner] })} onClick={() => onMove({ game: 'tictactoe', cell })}>{empty ? null : <TttMark seat={owner} />}</button>; })}</div>)}
    </div>
    {view.seat !== null && !view.outcome && <p className="h2h-hint">{h('tttHow', { mark: marks[view.seat]! })}</p>}
  </div>;
}

/** The pieces each side has taken, from what is missing from the board. */
const START: Record<string, number> = { p: 8, n: 2, b: 2, r: 2, q: 1 };
function taken(fen: string, white: boolean) {
  const on = squaresOf(fen).map(entry => entry.piece);
  return Object.entries(START).flatMap(([piece, count]) => { const letter = white ? piece.toUpperCase() : piece; const left = on.filter(entry => entry === letter).length;
    return Array<string>(Math.max(0, count - left)).fill(white ? '♙♘♗♖♕'['pnbrq'.indexOf(piece)]! : PIECES[piece]!); }).join(' ');
}

// Chess (board H2H_chess): what each side took, the board (yours at the bottom), and a line on what to do.
function ChessBoard({ view, board, names, canMove, onMove }: BoardProps<'chess'>) {
  const [from, setFrom] = useState<string | null>(null); const [promoting, setPromoting] = useState<{ from: string; to: string } | null>(null);
  const flip = view.seat === 1; const squares = squaresOf(board.fen); const ordered = flip ? [...squares].reverse() : squares;
  const targets = from ? board.legal.filter(move => move.from === from) : [];
  const tap = (square: string) => {
    if (!canMove) return;
    const target = targets.find(move => move.to === square);
    if (from && target) { if (target.promotion) setPromoting({ from, to: square }); else { onMove({ game: 'chess', from, to: square }); setFrom(null); } return; }
    setFrom(board.legal.some(move => move.from === square) ? square : null);
  };
  const dark = (square: string) => ('abcdefgh'.indexOf(square[0]!) + Number(square[1])) % 2 === 0;
  const me = view.seat ?? 0; const them = other(me);
  // White's pieces taken are black's catch, and the other way round.
  const took = (seat: Seat) => taken(board.fen, seat === 1);
  const selected = from ? squares.find(entry => entry.square === from)?.piece : null;
  const hint = [selected ? h('pieceSelected', { piece: capital(pieceName(selected)) }) : canMove && view.turn === view.seat ? h('tapPiece') : '',
    board.lastMove ? h('lastMove', { from: board.lastMove.from, to: board.lastMove.to }) : ''].filter(Boolean).join(' · ');
  return <div className="h2h-chess">
    <p className="h2h-taken"><span>{h('took', { name: view.seat === null ? names[them] : names[them], pieces: took(them) || '–' })}</span>
      <span>{view.seat === null ? h('took', { name: names[me], pieces: took(me) || '–' }) : h('youTook', { pieces: took(me) || '–' })}</span></p>
    {board.check && !view.outcome && <p className="h2h-check" role="status">{h('check')}</p>}
    <div className={`h2h-chess-board${view.seat === null ? ' watching' : ''}`} role="grid" aria-label={h('chessBoard')}>
      {ordered.map(({ square, piece }) => <button key={square} type="button" role="gridcell" onClick={() => tap(square)}
        className={['sq', dark(square) ? 'dark' : 'light', from === square ? 'from' : '', targets.some(move => move.to === square) ? 'target' : '', board.lastMove && (board.lastMove.from === square || board.lastMove.to === square) ? 'last' : ''].join(' ')}
        aria-label={`${square}${piece ? `: ${h('piece', { color: h(piece === piece.toUpperCase() ? 'white' : 'black'), piece: pieceName(piece) })}` : ''}`}>
        <span className={`${piece && piece === piece.toUpperCase() ? 'white' : 'black'}${canMove && piece && board.legal.some(move => move.from === square) ? ' movable' : ''}`} aria-hidden="true">{piece ? `${PIECES[piece]}︎` : ''}</span></button>)}
    </div>
    {promoting && <div className="h2h-promote" role="group" aria-label={h('promoteTo')}>
      {(['q', 'r', 'b', 'n'] as const).map(piece => <button key={piece} type="button" onClick={() => { onMove({ game: 'chess', from: promoting.from, to: promoting.to, promotion: piece }); setPromoting(null); setFrom(null); }}>
        {PIECES[view.seat === 1 ? piece : piece.toUpperCase()]}{'︎'}<span className="visually-hidden">{pieceName(piece)}</span></button>)}
      <button type="button" className="ghost" onClick={() => setPromoting(null)}>{h('cancel')}</button></div>}
    {hint && !view.outcome && <p className="h2h-hint">{hint}</p>}
  </div>;
}

/** The registry of boards: one per head-to-head game, chosen by the game's key. */
const BOARDS: { [K in HeadToHeadKey]: (props: BoardProps<K>) => ReactNode } = { rps: RpsBoard, tictactoe: TicTacToeBoard, chess: ChessBoard, 'creature-duel': CreatureBoard, 'eight-ball': PoolBoard, 'country-duel': CountryDuelBoard };

/** The line under the result: how it was won, and the chips. */
function resultLine(view: HeadToHeadView, names: [string, string], stake: number) {
  const outcome = view.outcome; if (!outcome) return '';
  const board = view.board;
  const how = outcome.kind === 'draw' ? (outcome.reason === 'agreed' ? h('drawAgreed') : '')
    : outcome.reason === 'resigned' ? h('gaveUpShort', { name: view.seat === other(outcome.seat) ? h('youLabel') : names[other(outcome.seat)] })
    : board.game === 'chess' ? h('checkmateIn', { count: Math.ceil(board.moves / 2) })
    : board.game === 'tictactoe' && board.line ? h('threeInARow')
    : board.game === 'rps' || board.game === 'country-duel' ? `${board.wins[view.seat ?? 0]} – ${board.wins[other(view.seat ?? 0)]}` : '';
  const chips = !stake || view.seat === null ? '' : outcome.kind === 'draw' ? h('stakesBack') : outcome.seat === view.seat ? h('plusChips', { count: stake.toLocaleString() }) : h('minusChips', { count: stake.toLocaleString() });
  return [how, chips].filter(Boolean).join(' · ');
}

/**
 * A head-to-head game as one phone (or screen) sees it (canvas page 52): one line with you, the score and the
 * other player (left out in a duel, which shows them itself), whose move it is, the board, ⋯ with how it works, chat,
 * a draw (chess) and giving up, and once it is over the one end screen with the replay and a rematch.
 */
export function HeadToHead({ view, names, busy, onMove, onResign, onDraw, onRematch, stake = 0, showTurnName = false, live, resultElsewhere = false, titleElsewhere = false, frame, looks: seatLooks }: {
  view: HeadToHeadView; names: [string, string]; busy: boolean; onMove: (move: HeadToHeadMove) => void; onResign?: () => void;
  /** Chess: offer a draw, or answer the other player's offer. */ onDraw?: ((answer: DrawAnswer) => void) | undefined;
  /** After the game: the same game again (challenges). */ onRematch?: (() => void) | undefined;
  /** The chips each player put in (challenges). */ stake?: number;
  /** A challenge's page around the match: the way back, the players' looks, chips, chat and another game. */ frame?: MatchFrame | undefined;
  /** The players' looks for the match line, outside a challenge (a duel in a room). */ looks?: MatchFrame['looks'] | undefined;
  showTurnName?: boolean; resultElsewhere?: boolean; titleElsewhere?: boolean; live?: PoolLive | undefined }) {
  const [more, setMore] = useState<'menu' | 'give-up' | null>(null); const [showReplay, setShowReplay] = useState(false);
  const Board = BOARDS[view.game] as (props: BoardProps<HeadToHeadKey>) => ReactNode;
  const me = view.seat; const left: Seat = me ?? 0; const right = other(left);
  const looks = frame?.looks ?? seatLooks ?? [undefined, undefined];
  const shown = (seat: Seat) => seat === me && !showTurnName ? h('youLabel') : names[seat];
  const board = view.board;
  const theirs = !view.outcome && me !== null && view.turn !== me && view.turn !== 'both' && view.turn !== null;
  const turnText = view.outcome || board.game === 'rps' ? null
    : view.turn === 'both' ? h('bothPick') : view.turn === null ? null
    : view.turn === me && !showTurnName ? h('yourMove') : h('isThinking', { name: names[view.turn] });
  const mineNow = !view.outcome && me !== null && view.turn === me;
  const result = !view.outcome ? null : view.outcome.kind === 'draw' ? h('draw')
    : view.outcome.seat === me ? h('youWin') : view.outcome.reason === 'resigned' && me === null ? h('winsGaveUp', { name: names[view.outcome.seat], other: names[other(view.outcome.seat)] }) : h('wins', { name: names[view.outcome.seat] });
  const playing = me !== null && !view.outcome;
  const ending = Boolean(view.outcome && !resultElsewhere);
  // The ring: on whose move it is; in a round both play at once, on whoever has not picked yet.
  const toMove = (seat: Seat) => !view.outcome && (view.turn === seat || (view.turn === 'both' && board.game === 'rps' && !board.picked[seat]));
  const middle = board.game === 'rps' || board.game === 'country-duel' ? `${board.wins[left]} – ${board.wins[right]}` : h('vs');
  const line = !titleElsewhere && !(ending && frame) && <MatchLine label={h('versus', { first: names[left], second: names[right] })} middle={middle}
    sides={[{ name: shown(left), line: sideLine(view, left), look: looks[left], toMove: toMove(left) }, { name: shown(right), line: sideLine(view, right), look: looks[right], toMove: toMove(right) }]}
    onBack={frame?.onBack} backLabel={frame?.backLabel} onMore={playing ? () => setMore('menu') : undefined} />;
  return <div className={`h2h h2h-${view.game}${titleElsewhere ? '' : ' h2h-framed'}${ending ? ' h2h-ended' : ''}`}>
    {line}
    {ending && frame && <EndLine game={view.game} onBack={frame.onBack} backLabel={frame.backLabel} balance={frame.balance} />}
    {/* Pool and the country duel show whose go it is on their own board; rock paper scissors heads its own picks. */}
    {view.game !== 'eight-ball' && view.game !== 'country-duel' && turnText && <div className="h2h-heading">
      <p className={`h2h-turn${mineNow ? ' mine' : theirs ? ' theirs' : ''}`} role="status">{turnText}</p>
      {theirs && frame && <p className="h2h-hint">{h('canLeave')}</p>}
    </div>}
    <DrawOffer view={view} names={names} busy={busy} onDraw={onDraw} />
    {ending && view.outcome ? <MatchEnd looks={[looks[left], looks[right]]} names={[names[left], names[right]]} busy={busy}
      winner={view.outcome.kind === 'draw' ? null : view.outcome.seat === left ? 0 : 1} title={result ?? ''} line={resultLine(view, names, stake)}
      won={view.outcome.kind === 'win' && view.outcome.seat === me}
      replay={view.replay && <Replay replay={view.replay} names={names} result={result ?? ''} />}
      onAnother={frame?.onAnother} onRematch={onRematch} /> : <>
      {/* In a duel the room names the winner (once, in its banner): the board keeps its result only for layout. */}
      {result && <p className="h2h-result visually-hidden">{result}</p>}
      <Board view={view} board={view.board} names={names} canMove={!busy && me !== null && !view.outcome} onMove={onMove} statusLabel={result ?? turnText ?? undefined} live={live} looks={looks} />
      {/* A decided duel: the replay opens only when a player asks for it. */}
      {view.outcome && view.replay && <div className="h2h-replay-toggle">
        <button type="button" className="small-button" aria-expanded={showReplay} onClick={() => setShowReplay(open => !open)}>
          <span aria-hidden="true">{showReplay ? '▾' : '▶'}</span> {h(showReplay ? 'hideReplay' : 'watchReplay')}</button>
        {showReplay && <Replay replay={view.replay} names={names} result={result ?? ''} />}
      </div>}
    </>}
    {playing && titleElsewhere && <DuelFoot view={view} busy={busy} onDraw={onDraw} onGiveUp={onResign ? () => setMore('give-up') : undefined} />}
    {playing && more && <MatchMore view={view} title={h('gameWith', { game: gameName(view.game), name: names[right] })} how={gameHowToPlay(view.game)} start={more}
      them={names[right]} stake={stake} busy={busy} onClose={() => setMore(null)} onChat={frame?.onChat} onDraw={onDraw} onGiveUp={onResign} />}
  </div>;
}
