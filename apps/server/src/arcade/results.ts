import { ARCADE_ROUND_HISTORY, PlayerLookSchema, defaultLook, MINIGAMES, MINIGAME_KEYS, isArcadeGame, isMinigameKey, type ArcadeGame, type MinigameKey, type SessionView } from '@party/contracts';
import type { PrismaClient } from '../generated/prisma/client.js';
import type { Transaction } from '../game/model.js';
import { rankValue } from '../minigames/shared/rules.js';
import { lookOf, present } from './lobbies.js';
import { payArcadeWins } from '../side-games/earnings.js';

// What a round leaves behind: one row per member who played it, from the
// round's revealed results (the host's view of the room). The lobby's running
// total and the all-time leaderboards are sums and bests over these rows.

export interface Seat { memberId: string; playerId: string; personId: string | null }
export interface ResultRow { memberId: string; personId: string | null; place: number | null; pointsMilli: bigint; value: number | null; bestKey: number | null }

/**
 * Each seat's result in a revealed round: the points it was awarded, its place (its team's in a team
 * round), its measured value and, played alone and ranked, the key the leaderboards compare (lower is better).
 * Empty when the round has no revealed results (it ended before anyone played).
 */
export function roundResults(view: SessionView, game: ArcadeGame, seats: Seat[]): ResultRow[] {
  const stage = view.stage; const answer = stage?.reveal?.answer;
  if (!stage?.reveal) return [];
  const awards = stage.reveal.awards;
  const awarded = (playerId: string) => awards.filter(award => award.playerId === playerId).reduce((sum, award) => sum + BigInt(award.amountMilli), 0n);
  if (!isMinigameKey(game)) {
    const duel = stage.duel;
    if (!duel?.duelistIds) return [];
    return seats.map(seat => ({
      memberId: seat.memberId, personId: seat.personId, pointsMilli: awarded(seat.playerId), value: null, bestKey: null,
      place: duel.winnerId === seat.playerId ? 1 : duel.winnerId && duel.duelistIds?.includes(seat.playerId) ? 2 : null,
    }));
  }
  if (answer?.kind !== 'minigame') return [];
  const teams = stage.teams && !stage.teams.forming ? stage.teams.teams : null;
  const ranked = MINIGAMES[game].better !== 'none';
  return seats.map(seat => {
    const points = awarded(seat.playerId);
    const own = answer.entries.find(entry => entry.playerId === seat.playerId);
    const team = teams?.find(entry => entry.memberIds.includes(seat.playerId));
    const place = teams ? (team?.teamId ? answer.entries.find(entry => entry.playerId === null && entry.teamId === team.teamId)?.place ?? null : null) : own?.place ?? null;
    const value = own?.value ?? null;
    // Brick Rally clear times are only comparable within the same map.
    const bestKey = game !== 'brick-rally' && !teams && ranked && value !== null ? rankValue(game, MINIGAMES[game].defaults, { value }) : null;
    return { memberId: seat.memberId, personId: seat.personId, place, pointsMilli: points < 0n ? 0n : points, value, bestKey };
  });
}

/** Records a round's results once; a second call for the same round adds nothing. */
export async function recordResults(tx: Transaction, roundId: string, game: ArcadeGame, rows: ResultRow[]) {
  if (!rows.length) return;
  await tx.arcadeResult.createMany({ data: rows.map(row => ({ roundId, game, ...row })), skipDuplicates: true });
  // Winning a round earns chips (people with an account), once per seat.
  const winners = rows.filter(row => row.place === 1 && row.personId);
  if (!winners.length) return;
  const round = await tx.arcadeRound.findUniqueOrThrow({ where: { id: roundId }, select: { sessionId: true, seats: { where: { memberId: { in: winners.map(row => row.memberId) } }, select: { playerId: true, memberId: true } } } });
  await payArcadeWins(tx, round.sessionId, round.seats.map(seat => ({ playerId: seat.playerId, personId: winners.find(row => row.memberId === seat.memberId)!.personId })));
}

/** The lobby's running total (everyone who played a round here) and its finished rounds' results, newest first. */
export async function lobbyScores(client: PrismaClient, lobbyId: string) {
  const [sums, wins, members, finished] = await Promise.all([
    client.arcadeResult.groupBy({ by: ['memberId'], where: { round: { lobbyId } }, _sum: { pointsMilli: true }, _count: { _all: true } }),
    client.arcadeResult.groupBy({ by: ['memberId'], where: { round: { lobbyId }, place: 1 }, _count: { _all: true } }),
    client.arcadeMember.findMany({ where: { lobbyId }, select: { id: true, displayName: true, look: true } }),
    client.arcadeRound.findMany({ where: { lobbyId, endedAt: { not: null }, results: { some: {} } }, orderBy: { number: 'desc' }, take: ARCADE_ROUND_HISTORY, include: { results: true } }),
  ]);
  const byId = new Map(members.map(member => [member.id, member]));
  // Each player's running total after every round shown: summed in the database over all the lobby's rounds, kept for the shown ones.
  const oldest = finished.at(-1)?.number ?? 0;
  const running = oldest ? await client.$queryRaw<{ number: number; memberId: string; total: bigint }[]>`
    SELECT number, "memberId", total FROM (
      SELECT r.number, a."memberId"::text AS "memberId", SUM(a."pointsMilli") OVER (PARTITION BY a."memberId" ORDER BY r.number) AS total
      FROM arcade_results a JOIN arcade_rounds r ON r.id = a."roundId" WHERE r."lobbyId" = ${lobbyId}::uuid
    ) totals WHERE number >= ${oldest}` : [];
  const totalAfter = new Map(running.map(row => [`${row.number}:${row.memberId}`, BigInt(row.total).toString()]));
  const totals = sums.flatMap(sum => { const member = byId.get(sum.memberId); return member ? [{ memberId: member.id, displayName: member.displayName, look: lookOf(member),
    pointsMilli: (sum._sum.pointsMilli ?? 0n).toString(), wins: wins.find(row => row.memberId === sum.memberId)?._count._all ?? 0, rounds: sum._count._all }] : []; })
    .sort((a, b) => BigInt(b.pointsMilli) === BigInt(a.pointsMilli) ? b.wins - a.wins : BigInt(b.pointsMilli) > BigInt(a.pointsMilli) ? 1 : -1);
  const rounds = finished.flatMap(last => isArcadeGame(last.game) ? [{ number: last.number, game: last.game, teams: last.teams,
    results: last.results.flatMap(result => { const member = byId.get(result.memberId); const totalMilli = totalAfter.get(`${last.number}:${member?.id}`);
      return member ? [{ memberId: member.id, displayName: member.displayName, look: lookOf(member), place: result.place, pointsMilli: result.pointsMilli.toString(), ...(totalMilli === undefined ? {} : { totalMilli }), value: result.value }] : []; })
      .sort((a, b) => (a.place ?? 999) - (b.place ?? 999) || (BigInt(b.pointsMilli) > BigInt(a.pointsMilli) ? 1 : BigInt(b.pointsMilli) < BigInt(a.pointsMilli) ? -1 : 0)) }] : []);
  return { totals, lastRound: rounds[0] ?? null, rounds };
}

/** All-time leaderboards for people: the ten best results per minigame (played alone), and the most wins. */
export async function leaderboard(client: PrismaClient, viewer: string | null = null) {
  const best = await client.arcadeResult.groupBy({ by: ['game', 'personId'], where: { personId: { not: null }, bestKey: { not: null } }, _min: { bestKey: true } });
  const wins = await client.arcadeResult.groupBy({ by: ['personId'], where: { personId: { not: null }, place: 1 }, _count: { _all: true } });
  const played = await client.arcadeResult.groupBy({ by: ['personId'], where: { personId: { not: null } }, _count: { _all: true }, _sum: { pointsMilli: true } });
  const ids = [...new Set([...best, ...played].map(row => row.personId!))];
  const people = new Map((await client.person.findMany({ where: { id: { in: ids }, removedAt: null }, select: { id: true, name: true, look: true } })).map(person => [person.id, person]));
  // Who a row is: the name, the person's own face (character parts only) and whether it is the viewer.
  const who = (personId: string) => { const person = people.get(personId)!; const look = PlayerLookSchema.safeParse(person.look);
    return { name: person.name, look: look.success ? (({ picture: _picture, ...parts }) => parts)(look.data) : defaultLook(person.id), ...(personId === viewer ? { you: true as const } : {}) }; };
  // The value shown: the key itself (ms; for Stop the clock, ms off the target), or turned back for higher-is-better games (taps, roundness).
  const shown = (game: MinigameKey, key: number) => MINIGAMES[game].better === 'higher' ? -key : key;
  return {
    best: MINIGAME_KEYS.filter(game => MINIGAMES[game].better !== 'none').map(game => ({ game, rows: best
      .filter(row => row.game === game && row._min.bestKey !== null && people.has(row.personId!))
      .sort((a, b) => a._min.bestKey! - b._min.bestKey!).slice(0, 10)
      .map(row => ({ ...who(row.personId!), value: shown(game, row._min.bestKey!) })) })).filter(entry => entry.rows.length),
    wins: played.filter(row => people.has(row.personId!)).map(row => ({ ...who(row.personId!), wins: wins.find(entry => entry.personId === row.personId)?._count._all ?? 0,
      rounds: row._count._all, pointsMilli: (row._sum.pointsMilli ?? 0n).toString() }))
      .sort((a, b) => b.wins - a.wins || b.rounds - a.rounds).slice(0, 10),
  };
}

/**
 * What a round's result screen shows besides the room's own results: the lobby (title, lock, leader, who is in it),
 * the round's number and each seat's lobby total from the rounds before this one.
 */
export async function roundSummary(client: PrismaClient, sessionId: string, now = new Date()) {
  const round = await client.arcadeRound.findUnique({ where: { sessionId }, select: { id: true, number: true, lobbyId: true,
    lobby: { select: { title: true, locked: true, passwordHash: true, leaderId: true } }, seats: { select: { playerId: true, memberId: true } } } });
  if (!round) return null;
  const [sums, members] = await Promise.all([
    client.arcadeResult.groupBy({ by: ['memberId'], where: { round: { lobbyId: round.lobbyId }, roundId: { not: round.id }, memberId: { in: round.seats.map(seat => seat.memberId) } }, _sum: { pointsMilli: true } }),
    client.arcadeMember.findMany({ where: { lobbyId: round.lobbyId, leftAt: null }, orderBy: { joinedAt: 'asc' }, select: { id: true, displayName: true, look: true, lastSeenAt: true, leftAt: true } }),
  ]);
  const before = new Map(sums.map(sum => [sum.memberId, sum._sum.pointsMilli ?? 0n]));
  return {
    title: round.lobby.title, locked: round.lobby.locked, protected: Boolean(round.lobby.passwordHash), number: round.number,
    leaderName: members.find(member => member.id === round.lobby.leaderId)?.displayName ?? null,
    members: members.filter(member => present(member, now) || round.seats.some(seat => seat.memberId === member.id)).map(member => ({ displayName: member.displayName, look: lookOf(member) })),
    totals: round.seats.map(seat => ({ playerId: seat.playerId, totalMilli: (before.get(seat.memberId) ?? 0n).toString() })),
  };
}
