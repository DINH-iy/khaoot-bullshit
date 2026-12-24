import { useEffect, useState } from 'react';
import { GamblingBoardSchema, type GamblerRow, type GamblingBoard } from '@party/contracts';
import { sideApi, sideProblem, st } from './side-api.js';

const net = (row: GamblerRow) => row.won - row.wagered;
const signed = (value: number) => value > 0 ? `+${value.toLocaleString()}` : value < 0 ? `−${Math.abs(value).toLocaleString()}` : '0';
/** The texts start with “ · ” to follow the name on one line; on the board they sit on their own line under it. */
const line = (text: string) => text.replace(/^\s*·\s*/, '');

/** Board 52, 18: one row per player, their place, name and best win, and one number: what they won minus what they put in. */
function Rows({ rows, self, empty }: { rows: GamblerRow[]; self: string | null; empty: string }) {
  if (!rows.length) return <p className="sheet-title">{empty}</p>;
  return <ol className="gamble-rows">{rows.map((row, index) => { const mine = row.playerId !== null && row.playerId === self; const value = net(row);
    return <li key={`${row.playerId ?? row.name}-${index}`} className={mine ? 'self' : undefined} aria-current={mine ? 'true' : undefined}>
      <b className="gamble-place">{index + 1}</b>
      <span className="gamble-who"><strong>{mine ? st('youName', { name: row.name }) : row.name}</strong>
        <small>{row.wagered === 0 ? st('notPlayed') : [row.biggestWin > 0 ? st('bestWinLine', { amount: row.biggestWin.toLocaleString() }) : '', row.refills > 0 ? line(st('broke', { count: row.refills })) : ''].filter(Boolean).join(' · ')}</small></span>
      <b className={`gamble-net${value > 0 ? ' up' : value < 0 ? ' down' : ''}`}>{signed(value)}</b>
    </li>; })}</ol>;
}

/** Who gambled how much: this room, and every person (account) across all games. */
export function Board({ sessionId, self }: { sessionId: string; self: string | null }) {
  const [board, setBoard] = useState<GamblingBoard>(); const [error, setError] = useState(''); const [tab, setTab] = useState<'room' | 'allTime'>('room');
  useEffect(() => { void sideApi(sessionId, '/board').then(data => setBoard(GamblingBoardSchema.parse(data))).catch(cause => setError(sideProblem(cause))); }, [sessionId]);
  if (error) return <p role="alert" className="error">{error}</p>;
  if (!board) return <p role="status">{st('loadingBoard')}</p>;
  // Board Side_board: This room | All time, the rows as cards (yours outlined), the note at the bottom.
  return <div className="side-game board">
    <div className="board-tabs" role="tablist" aria-label={st('nBoard')}>
      {(['room', 'allTime'] as const).map(key => <button key={key} type="button" role="tab" id={`board-tab-${key}`} aria-selected={tab === key} aria-controls="board-panel" onClick={() => setTab(key)}>{st(key === 'room' ? 'thisRoom' : 'allTime')}</button>)}
    </div>
    <div id="board-panel" role="tabpanel" aria-labelledby={`board-tab-${tab}`} className="side-stage">
      {tab === 'room' ? <Rows rows={board.room} self={self} empty={st('nobody')} /> : <Rows rows={board.allTime} self={null} empty={st('accountOnly')} />}
    </div>
    <p className="board-note">{st('boardNote')}</p>
  </div>;
}
