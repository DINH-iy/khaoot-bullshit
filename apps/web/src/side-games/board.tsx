import { useEffect, useState } from 'react';
import { GamblingBoardSchema, type GamblerRow, type GamblingBoard } from '@party/contracts';
import { sideApi, sideProblem, st } from './side-api.js';

const net = (row: GamblerRow) => row.won - row.wagered;
const signed = (value: number) => value > 0 ? `+${value.toLocaleString()}` : value < 0 ? `−${Math.abs(value).toLocaleString()}` : '0';
/** The texts start with “ · ” to follow the name on one line; on the board they sit on their own line under it. */
const line = (text: string) => text.replace(/^\s*·\s*/, '');

function Rows({ rows, self, empty }: { rows: GamblerRow[]; self: string | null; empty: string }) {
  if (!rows.length) return <p className="sheet-title">{empty}</p>;
  return <table className="gamble-board">
    <thead><tr><th scope="col">#</th><th scope="col">{st('name')}</th><th scope="col">{st('bet')}</th><th scope="col">{st('net')}</th></tr></thead>
    <tbody>{rows.map((row, index) => <tr key={`${row.playerId ?? row.name}-${index}`} className={row.playerId && row.playerId === self ? 'self' : ''}>
      <td>{index + 1}</td>
      <td><strong>{row.name}</strong>{(row.biggestWin > 0 || row.refills > 0) && <small>{[
        row.biggestWin > 0 ? line(st('bestWin', { amount: row.biggestWin })) : '', row.refills > 0 ? line(st('broke', { count: row.refills })) : ''].filter(Boolean).join(' · ')}</small>}</td>
      <td>{row.wagered.toLocaleString()}</td><td className={net(row) > 0 ? 'up' : net(row) < 0 ? 'down' : ''}>{signed(net(row))}</td>
    </tr>)}</tbody>
  </table>;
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
    <p className="board-note side-controls">{st('boardNote')}</p>
  </div>;
}
