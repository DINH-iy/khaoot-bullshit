import { randomInt } from 'node:crypto';
import { GameIdSchema, JoinRoomSchema, type Identity } from '@party/contracts';
import type { PrismaClient } from '../generated/prisma/client.js';
import type { Config } from '../config.js';
import { createGameService } from '../game/service.js';
import { authorize } from '../game/model.js';
import type { TrustedActor, Transaction } from '../game/model.js';
import { assertExecutable, contentHash, parseDefinition } from '../game/definition.js';
import { cookieToken, joinToken, roomAssert, tokenHash } from './security.js';
import { readRoomState } from './reclaim.js';

/** `remote`: the host's own phone (Phone as remote), a host in this room with room access of its own (not the owner's sign-in). */
export interface Principal { id: string; sessionId: string; role: 'host' | 'player' | 'display'; remote?: true; expiresAt: Date; actor: TrustedActor; source: 'OIDC' | 'LOCAL_REHEARSAL' }
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const makeRoomCode = () => Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join('');
export async function lockRoom(tx: Transaction, sessionId: string) {
  await tx.$executeRaw`SET LOCAL lock_timeout = '1500ms'`;
  await tx.$executeRaw`SET LOCAL statement_timeout = '2500ms'`;
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${sessionId}, 0))::text AS locked`;
}
export async function recordRoomChange(tx: Transaction, sessionId: string, kind: string) {
  const session = await tx.gameSession.update({ where: { id: sessionId }, data: { revision: { increment: 1 } } });
  await tx.auditEvent.create({ data: { sessionId, revision: session.revision, kind, details: {} } });
  const payload = { formatVersion: 1, type: 'session.changed', sessionId, revision: session.revision };
  await tx.outboxEvent.createMany({ data: [
    { sessionId, revision: session.revision, audience: 'HOST', audienceKey: 'host', type: payload.type, payload },
    { sessionId, revision: session.revision, audience: 'DISPLAY', audienceKey: 'display', type: payload.type, payload },
    { sessionId, revision: session.revision, audience: 'PLAYER', audienceKey: 'players', type: payload.type, payload },
  ] });
}

export function createRoomGateway(client: PrismaClient, config: Config) {
  return {
    async authenticate(sessionId: string, cookie?: string, display = false): Promise<Principal> {
      roomAssert(GameIdSchema.safeParse(sessionId).success, 'UNAUTHORIZED');
      const token = cookieToken(cookie, sessionId, display);
      roomAssert(token, 'UNAUTHORIZED'); const hash = tokenHash(token);
      const credential = await client.roomCredential.findUnique({ where: { tokenHash: hash }, include: { session: true } });
      if (credential) {
        roomAssert(credential.sessionId === sessionId && !credential.revokedAt, 'UNAUTHORIZED');
        roomAssert(credential.expiresAt.getTime() > Date.now(), 'CREDENTIAL_EXPIRED');
        roomAssert(config.NODE_ENV !== 'production' || credential.source !== 'LOCAL_REHEARSAL', 'UNAUTHORIZED');
        const proof = { kind: 'room' as const, id: credential.id, tokenHash: hash };
        const host = credential.role === 'HOST' || credential.role === 'REMOTE';
        return { id: credential.id, sessionId, role: host ? 'host' : 'display', ...(credential.role === 'REMOTE' ? { remote: true as const } : {}), source: credential.source, expiresAt: credential.expiresAt,
          actor: host ? { role: 'host', creatorId: credential.session.hostId, credentialProof: proof } : { role: 'display', sessionId, credentialProof: proof } };
      }
      const player = await client.playerCredential.findUnique({ where: { tokenHash: hash }, include: { player: { include: { session: true } } } });
      // A phone whose seat was taken over on another phone (the seat is still in the room, with a newer key) hears so (board StDenied).
      if (player && player.sessionId === sessionId && player.revokedAt && !player.player.leftAt
        && await client.playerCredential.count({ where: { sessionId, playerId: player.playerId, revokedAt: null } })) roomAssert(false, 'SEAT_TAKEN');
      roomAssert(player && player.sessionId === sessionId && !player.revokedAt && !player.player.leftAt, 'UNAUTHORIZED');
      roomAssert(player.expiresAt.getTime() > Date.now(), 'CREDENTIAL_EXPIRED');
      // A local rehearsal is not usable as production guest admission either.
      roomAssert(config.NODE_ENV !== 'production' || player.player.session.mode !== 'REHEARSAL', 'UNAUTHORIZED');
      return { id: player.id, sessionId, role: 'player', source: 'OIDC', expiresAt: player.expiresAt,
        actor: { role: 'player', playerId: player.playerId, credentialProof: { kind: 'player', id: player.id, tokenHash: hash } } };
    },
    async claim(sessionId: string, token: string) {
      const credential = await client.roomCredential.findUnique({ where: { tokenHash: tokenHash(token) } });
      roomAssert(credential && credential.sessionId === sessionId && !credential.revokedAt, 'UNAUTHORIZED');
      roomAssert(credential.expiresAt.getTime() > Date.now(), 'CREDENTIAL_EXPIRED');
      roomAssert(config.NODE_ENV !== 'production' || credential.source !== 'LOCAL_REHEARSAL', 'UNAUTHORIZED');
      return { expiresAt: credential.expiresAt, display: credential.role === 'DISPLAY' };
    },
    /** Joins a room. A person (signed-in phone) joins under their own name, and a second phone of theirs continues their seat. */
    async join(input: unknown, person: { id: string; name: string; look: unknown } | null = null, testSeat = false) {
      const parsed = JoinRoomSchema.safeParse(input); roomAssert(parsed.success, 'INVALID_COMMAND');
      roomAssert(config.ROOM_TOKEN_SECRET, 'AUTH_UNAVAILABLE'); const data = parsed.data;
      const room = await client.gameSession.findUnique({ where: { roomCode: data.roomCode }, select: { id: true } });
      roomAssert(room, 'ROOM_NOT_AVAILABLE');
      const token = joinToken(config.ROOM_TOKEN_SECRET, room.id, data.joinId);
      return client.$transaction(async tx => {
        await lockRoom(tx, room.id);
        const current = await tx.gameSession.findUniqueOrThrow({ where: { id: room.id } });
        roomAssert(current.status !== 'FINISHED' && (config.NODE_ENV !== 'production' || current.mode !== 'REHEARSAL'), 'ROOM_NOT_AVAILABLE');
        // An arcade round's seats come only from its lobby (which may be locked), never from the room code.
        roomAssert(await tx.arcadeRound.count({ where: { sessionId: room.id } }) === 0, 'ROOM_NOT_AVAILABLE');
        // A test bench phone joins only a room whose host allows it (opening the test bench does).
        roomAssert(!testSeat || readRoomState(current.state).testBench, 'FORBIDDEN');
        if (person) roomAssert(!readRoomState(current.state).bannedPeople.includes(person.id), 'SEAT_DENIED');
        const joinKeyHash = tokenHash(`${room.id}:${data.joinId}`);
        const existing = await tx.sessionPlayer.findUnique({ where: { joinKeyHash } });
        if (existing) {
          const credential = await tx.playerCredential.findUnique({ where: { tokenHash: tokenHash(token) } });
          roomAssert(credential && !credential.revokedAt && !existing.leftAt, 'UNAUTHORIZED');
          roomAssert(credential.expiresAt.getTime() > Date.now(), 'CREDENTIAL_EXPIRED');
          return { sessionId: room.id, token, expiresAt: credential.expiresAt };
        }
        const expiresAt = new Date(Date.now() + 4 * 60 * 60 * 1000);
        if (person) {
          const seat = await tx.sessionPlayer.findUnique({ where: { sessionId_personId: { sessionId: room.id, personId: person.id } } });
          if (seat) {
            // A kicked account can return with a fresh credential. A room ban is checked above.
            const previous = await tx.playerCredential.findUnique({ where: { tokenHash: tokenHash(token) } });
            if (previous) { roomAssert(!previous.revokedAt && previous.expiresAt.getTime() > Date.now(), 'UNAUTHORIZED'); return { sessionId: room.id, token, expiresAt: previous.expiresAt }; }
            if (seat.leftAt) await tx.sessionPlayer.update({ where: { id: seat.id }, data: { leftAt: null } });
            await tx.playerCredential.create({ data: { sessionId: room.id, playerId: seat.id, tokenHash: tokenHash(token), expiresAt } });
            await recordRoomChange(tx, room.id, 'player.rejoined');
            return { sessionId: room.id, token, expiresAt };
          }
        }
        // A picture is never taken over at joining: it would belong to another room (or someone else). Only the character parts.
        const look = data.look ? (({ picture: _picture, ...parts }) => parts)(data.look) : person?.look ?? null;
        const player = await tx.sessionPlayer.create({ data: { sessionId: room.id, displayName: person?.name ?? data.displayName, joinKeyHash, personId: person?.id ?? null, ...(look ? { look } : {}) } });
        await tx.playerCredential.create({ data: { sessionId: room.id, playerId: player.id, tokenHash: tokenHash(token), expiresAt } });
        // A bench phone is remembered as one (a live room with only bench phones may jump between questions).
        if (testSeat) { const state = readRoomState(current.state); await tx.gameSession.update({ where: { id: room.id }, data: { state: { ...state, benchPlayers: [...state.benchPlayers, player.id].slice(-200) } } }); }
        await recordRoomChange(tx, room.id, 'player.joined');
        return { sessionId: room.id, token, expiresAt };
      });
    },
    async create(identity: Identity, gameVersionId: string, sessionId: string, commandId: string) {
      roomAssert(config.AUTH_ISSUER && identity.scopes.includes('games:write'), 'FORBIDDEN');
      const creator = await client.creator.findUnique({ where: { issuer_subject: { issuer: config.AUTH_ISSUER, subject: identity.subject } } });
      roomAssert(creator, 'FORBIDDEN');
      const version = await client.gameVersion.findUnique({ where: { id: gameVersionId }, include: { game: true } });
      roomAssert(version && version.game.creatorId === creator.id && !version.game.archivedAt, 'FORBIDDEN');
      const definition = parseDefinition(version.definition); assertExecutable(definition);
      roomAssert(contentHash(definition) === version.contentHash, 'INVALID_DEFINITION');
      roomAssert(config.ROOM_TOKEN_SECRET, 'AUTH_UNAVAILABLE');
      const token = joinToken(config.ROOM_TOKEN_SECRET, sessionId, `host:${creator.id}:${commandId}`); const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
      await createGameService(client).execute({ role: 'host', creatorId: creator.id }, { formatVersion: 1, type: 'session.create', sessionId, commandId, expectedRevision: 0, mode: 'LIVE', gameVersionId });
      // Failed provisioning leaves an inaccessible lobby, never a false success.
      return client.$transaction(async tx => {
        await lockRoom(tx, sessionId);
        const previous = await tx.roomCredential.findUnique({ where: { tokenHash: tokenHash(token) } });
        if (previous) { roomAssert(!previous.revokedAt && previous.expiresAt.getTime() > Date.now(), 'UNAUTHORIZED'); return { sessionId, token, expiresAt: previous.expiresAt }; }
        await tx.gameSession.update({ where: { id: sessionId }, data: { roomCode: makeRoomCode() } });
        await tx.roomCredential.create({ data: { sessionId, role: 'HOST', tokenHash: tokenHash(token), expiresAt } });
        return { sessionId, token, expiresAt };
      });
    },
    async revoke(sessionId: string, principal: Principal, playerId?: string, ban = false) {
      await client.$transaction(async tx => {
        await lockRoom(tx, sessionId);
        // Re-check the requesting credential while holding the command lock.
        const session = await tx.gameSession.findUniqueOrThrow({ where: { id: sessionId } });
        await authorize(tx, session, principal.actor);
        if (playerId) {
          roomAssert(principal.role === 'host', 'FORBIDDEN');
          const player = await tx.sessionPlayer.findFirst({ where: { id: playerId, sessionId } });
          roomAssert(player, 'NOT_FOUND');
          const state = readRoomState(session.state);
          if (ban) {
            roomAssert(player.personId, 'INVALID_COMMAND');
            state.bannedPeople = [...new Set([...state.bannedPeople, player.personId])];
          }
          const delegated = state.hostPhonePlayerId === playerId;
          if (delegated) { state.hostPhonePlayerId = null; state.hostPhoneCredentialId = null; }
          if (ban || delegated) await tx.gameSession.update({ where: { id: sessionId }, data: { state } });
          await tx.playerCredential.updateMany({ where: { sessionId, playerId }, data: { revokedAt: new Date() } });
          await tx.sessionPlayer.updateMany({ where: { id: playerId, sessionId }, data: { leftAt: new Date() } });
        } else if (principal.role === 'player') await tx.playerCredential.update({ where: { id: principal.id }, data: { revokedAt: new Date() } });
        else await tx.roomCredential.update({ where: { id: principal.id }, data: { revokedAt: new Date() } });
        await recordRoomChange(tx, sessionId, ban ? 'player.banned' : playerId ? 'player.revoked' : 'credential.revoked');
      });
    },
  };
}
