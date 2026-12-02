import type { CSSProperties, Ref } from 'react';
import type { RoomSnapshot } from '@party/contracts';
import { Avatar } from '../players/avatar.js';
import { Icon } from '../presentation/icons.js';
import { useTexts } from '../i18n/texts.js';
import { lobbyLayout } from '../ui/growing-lists.js';
import { GROWING_TEXTS } from '../ui/growing-lists.text.js';

const SEAT_FACE = { large: 88, medium: 70, small: 58 } as const;

/**
 * The lobby stage on the shared screen: seats that fill up as people join. Up to 12 players big seats with a few
 * empty ones; then smaller seats, 5 and 6 a row; past 30 a wall of name chips, newest first, and “and N more”.
 */
export function LobbySeats({ players, listRef, label }: { players: RoomSnapshot['players']; listRef?: Ref<HTMLUListElement>; label: string }) {
  const g = useTexts(GROWING_TEXTS);
  const layout = lobbyLayout(players.length);
  if (layout.kind === 'wall') {
    const newest = players.slice().reverse().slice(0, layout.shown);
    return <div className="lobby-wall">
      <ul ref={listRef} className="lobby-name-wall" aria-label={label}>
        {newest.map((player, index) => <li key={player.id} className={index === 0 ? 'name-chip newest' : 'name-chip'}><Avatar look={player.look} size={30} /><span>{player.displayName}</span></li>)}
      </ul>
      <p className="lobby-wall-more">{g('newestFirst')}{layout.more > 0 && <> · {g('andMore', { count: layout.more })}</>}</p>
    </div>;
  }
  return <ul ref={listRef} className={`lobby-seats seats-${layout.size}`} aria-label={label}
    style={layout.columns ? { '--seat-columns': layout.columns } as CSSProperties : undefined}>
    {players.map(player => <li key={player.id} className="seat taken"><Avatar look={player.look} size={SEAT_FACE[layout.size]} /><span>{player.displayName}</span></li>)}
    {Array.from({ length: layout.empty }, (_, index) => <li key={`empty-${index}`} className="seat empty" aria-hidden="true"><span className="seat-ring"><Icon name="user-plus" /></span></li>)}
  </ul>;
}
