import type { RoomSnapshot, StepSideView } from '@party/contracts';
import { Avatar } from '../../../players/avatar.js';
import { TeamBadge } from '../../../room/question-stage.js';

/** A side's face on the shared screen: the player's avatar, or the team's badge (its colour with its emoji or first letter). */
export function SideFace({ state, side, size = 40 }: { state: RoomSnapshot; side: StepSideView; size?: number }) {
  const player = side.playerId ? state.players.find(entry => entry.id === side.playerId) : undefined;
  if (player) return <Avatar look={player.look} size={size} />;
  const team = state.view.stage?.teams?.teams.find(entry => entry.teamId === side.teamId);
  if (team) return <span className="side-face" style={{ width: size, height: size }}><TeamBadge team={team} /></span>;
  return <span className="side-face side-face-blank" style={{ width: size, height: size }} aria-hidden="true">{side.name.slice(0, 1).toUpperCase()}</span>;
}
