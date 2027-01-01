import { Prisma, type GameSession, type StageRun } from '../generated/prisma/client.js';
import { requireGame } from './errors.js';
import { authorize, type TrustedActor } from './model.js';
import type { Transaction } from './model.js';

/**
 * What a command reads first, in one trip once the room's lock is held (service.ts): the room, its latest round, and for a
 * player whether their sign-in is still valid and they are still in the room. Four Prisma reads were four trips and most of
 * an answer's work on a slow server (load test, 1 Jan 2027). Read after the lock, in its own statement: in READ COMMITTED a
 * statement sees what was committed when it started, so reading in the lock's own statement could miss a command that
 * committed while the lock was awaited.
 */
export interface CommandRead { session: GameSession | null; run: StageRun | null; player: { credential: boolean | null; seated: boolean } | null }

const SESSION = Object.values(Prisma.GameSessionScalarFieldEnum); const RUN = Object.values(Prisma.StageRunScalarFieldEnum);
const columns = (alias: string, prefix: string, names: readonly string[]) => Prisma.raw(names.map(name => `${alias}."${name}" AS "${prefix}${name}"`).join(', '));
const SESSION_COLUMNS = columns('s', 's.', SESSION); const RUN_COLUMNS = columns('r', 'r.', RUN);
const part = <T>(row: Record<string, unknown>, prefix: string, names: readonly string[]) => Object.fromEntries(names.map(name => [name, row[`${prefix}${name}`]])) as T;

export async function readForCommand(tx: Transaction, sessionId: string, actor: TrustedActor, now: Date): Promise<CommandRead> {
  // A player's own checks (a host acting as a player goes through authorize, as before).
  const player = actor.role === 'player' ? actor : null; const proof = player?.credentialProof?.kind === 'player' ? player.credentialProof : null;
  const credential = proof ? Prisma.sql`EXISTS (SELECT 1 FROM player_credentials c WHERE c.id = ${proof.id}::uuid AND c."sessionId" = s.id AND c."tokenHash" = ${proof.tokenHash}
    AND c."revokedAt" IS NULL AND c."expiresAt" > ${now} AND c."playerId" = ${player!.playerId}::uuid)` : Prisma.sql`NULL::boolean`;
  const seated = player ? Prisma.sql`EXISTS (SELECT 1 FROM session_players p WHERE p.id = ${player.playerId}::uuid AND p."sessionId" = s.id AND p."leftAt" IS NULL)` : Prisma.sql`NULL::boolean`;
  const rows = await tx.$queryRaw<Record<string, unknown>[]>`
    SELECT ${SESSION_COLUMNS}, ${RUN_COLUMNS}, ${credential} AS "credentialOk", ${seated} AS "seated"
    FROM game_sessions s LEFT JOIN LATERAL (SELECT * FROM stage_runs WHERE "sessionId" = s.id ORDER BY number DESC LIMIT 1) r ON true
    WHERE s.id = ${sessionId}::uuid`;
  const row = rows[0]; if (!row) return { session: null, run: null, player: null };
  return { session: part<GameSession>(row, 's.', SESSION), run: row['r.id'] ? part<StageRun>(row, 'r.', RUN) : null,
    player: player ? { credential: row['credentialOk'] as boolean | null, seated: row['seated'] === true } : null };
}

/** authorize (model.ts) with a player's checks already read; every other actor is checked as before. */
export async function authorizeRead(tx: Transaction, session: GameSession, actor: TrustedActor, read: CommandRead): Promise<void> {
  const proof = actor.role === 'player' ? actor.credentialProof : undefined;
  if (actor.role !== 'player' || !read.player || (proof && proof.kind !== 'player')) return authorize(tx, session, actor);
  if (proof) requireGame(read.player.credential === true, 'FORBIDDEN');
  requireGame(read.player.seated, 'FORBIDDEN');
}
