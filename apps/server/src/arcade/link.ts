import { isArcadeGame } from '@party/contracts';
import type { PrismaClient } from '../generated/prisma/client.js';

type Share = <T>(name: string, load: () => Promise<T>) => Promise<T>;
const alone: Share = (_name, load) => load();

/**
 * For a round's room: its arcade lobby, and whether this player is the lobby's leader. Null for every other room.
 * `share`: the room's round and its leader's seat are alike for every screen, read once per revision (rooms/network.ts).
 */
export async function arcadeLink(client: PrismaClient, sessionId: string, playerId: string | null, share: Share = alone) {
  const found = await share('arcade', async () => {
    const round = await client.arcadeRound.findUnique({ where: { sessionId }, select: { id: true, lobbyId: true, game: true, lobby: { select: { leaderId: true } } } });
    if (!round) return null;
    const leaderSeat = round.lobby.leaderId ? await client.arcadeSeat.findUnique({ where: { roundId_memberId: { roundId: round.id, memberId: round.lobby.leaderId } }, select: { playerId: true } }) : null;
    return { lobbyId: round.lobbyId, game: round.game, leaderPlayerId: leaderSeat?.playerId ?? null };
  });
  if (!found) return null;
  return { lobbyId: found.lobbyId, leader: Boolean(playerId && found.leaderPlayerId === playerId), ...(isArcadeGame(found.game) ? { game: found.game } : {}) };
}
