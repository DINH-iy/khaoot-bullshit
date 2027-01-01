import { randomUUID } from 'node:crypto';
import { rm, stat } from 'node:fs/promises';
import type { Readable } from 'node:stream';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { clipStroke, DrawingSchema, edgeMarks, GameIdSchema, MAX_DRAWING_BYTES, TEAM_SOUND_MAX_BYTES, type MediaKind, type RoomReply } from '@party/contracts';
import { sniffLibrary } from './library.js';
import { z } from 'zod';
import type { Config } from '../config.js';
import type { PrismaClient } from '../generated/prisma/client.js';
import { GameError } from '../game/errors.js';
import { readSessionView } from '../game/views.js';
import { VotePresentationSchema } from '../game/model.js';
import { AnswersStateSchema } from '../game/show/answers.js';
import { readWhoWrote } from '../game/show/who-wrote.js';
import { createRoomGateway } from '../rooms/gateway.js';
import { allowedOrigin, RateLimiter, RoomError, roomAssert } from '../rooms/security.js';
import { cleanUpMedia } from './cleanup.js';
import { keepAsset, mayOpenDrawing } from './drawings.js';
import { readMinigameRun } from '../minigames/shared/rules.js';
import { drawerNow } from '../minigames/draw-together/rules.js';
import { rememberEdges } from '../minigames/draw-together/edge-memory.js';
import { assetPath, cleanPicture, sendStored, defaultMediaDirectory, MAX_PICTURE_BYTES, MAX_SMALL_PICTURE_BYTES, MAX_UPLOAD_BYTES, removeStored, SMALL_PICTURE_RULES, smallPath, SESSION_MEDIA_BYTES, storeUpload, UPLOAD_CONTENT_TYPES, UploadTooLarge } from './media.js';
import { recordProblem } from '../diagnostics/problems.js';
import { inGallery } from '../gallery/collect.js';
import { readGeoPlace } from '../minigames/where-in-the-world/places.js';
import { createUploadSlots } from './upload-slots.js';
import { createPictureReads, PICTURE_CHECKS_AT_ONCE } from './picture-reads.js';
import { createSyncLimit } from '../rooms/sync-limit.js';


/** How long a screen may keep a room picture it was allowed to see: one evening. */
const KEEP_SECONDS = 6 * 60 * 60;

export function registerAssetRoutes(app: FastifyInstance, client: PrismaClient, config: Config) {
  const directory = config.MEDIA_DIR ?? defaultMediaDirectory;
  const gateway = createRoomGateway(client, config); const limiter = new RateLimiter(2048);
  const slots = createUploadSlots(); const pictures = createPictureReads(client, gateway); const checks = createSyncLimit(PICTURE_CHECKS_AT_ONCE);
  const status: Partial<Record<string, number>> = { UNAUTHORIZED: 401, CREDENTIAL_EXPIRED: 401, FORBIDDEN: 403, INELIGIBLE: 403, ORIGIN_REJECTED: 403, NOT_FOUND: 404, FILE_TOO_LARGE: 413, UNSUPPORTED_MEDIA: 415, RATE_LIMITED: 429, STORAGE_FULL: 507, INVALID_STATE: 409, ALREADY_SUBMITTED: 409 };
  const fail = (reply: FastifyReply, error: unknown) => {
    const code = error instanceof UploadTooLarge ? 'FILE_TOO_LARGE' : error instanceof RoomError || error instanceof GameError ? error.code : 'GAME_UNAVAILABLE';
    if (code === 'GAME_UNAVAILABLE') recordProblem(app, { where: 'media', error, request: reply.request });
    else app.log.warn({ event: 'asset_request_rejected', code }, 'Asset request rejected');
    // An upload refused before its bytes were read must not leave them on a reused connection.
    return reply.header('connection', 'close').code(status[code] ?? (code === 'GAME_UNAVAILABLE' ? 500 : 400)).send({ ok: false, error: { code } } satisfies RoomReply<never>);
  };
  const ids = (request: FastifyRequest) => {
    const params = request.params as { sessionId?: string; assetId?: string };
    const sessionId = GameIdSchema.safeParse(params.sessionId); const assetId = GameIdSchema.safeParse(params.assetId ?? params.sessionId);
    roomAssert(sessionId.success && assetId.success, 'INVALID_COMMAND');
    return { sessionId: sessionId.data, assetId: assetId.data };
  };

  // The streaming parser is scoped to the upload route; every other route keeps the small JSON limit.
  void app.register(async scope => {
    scope.addContentTypeParser(UPLOAD_CONTENT_TYPES, (_request, payload, done) => { done(null, payload); });
    scope.post('/api/rooms/:sessionId/assets', async (request, reply) => {
      let stored: { assetId: string } | undefined; let sessionId = '';
      try {
        sessionId = ids(request).sessionId;
        roomAssert(request.headers['x-party-request'] === '1' && allowedOrigin(request.headers, config), 'ORIGIN_REJECTED');
        const principal = await gateway.authenticate(sessionId, request.headers.cookie);
        roomAssert(principal.actor.role === 'player', 'FORBIDDEN'); const playerId = principal.actor.playerId;
        roomAssert(limiter.allow(`upload:${principal.id}`, 12), 'RATE_LIMITED');
        const declared = Number(request.headers['content-length']);
        if (Number.isFinite(declared) && declared > MAX_UPLOAD_BYTES) throw new UploadTooLarge();
        // Checked before any byte is stored: an open media round this player has not answered yet, or answered with a
        // picture they now replace (owner, 15 Dec 2026: replacing a sent photo did not work).
        const view = await readSessionView(client, principal.actor, sessionId);
        const stage = view.stage; const input = stage?.input;
        roomAssert(view.status === 'RUNNING' && stage?.status === 'ACTIVE' && input?.kind === 'media', 'INVALID_STATE');
        roomAssert(!view.ownSubmission || view.ownSubmission.value.kind === 'media', 'ALREADY_SUBMITTED');
        // Not while teams are being made, and only the captain when the captain answers for the team.
        const teams = stage.teams;
        roomAssert(!teams?.forming, 'INVALID_STATE');
        roomAssert(!teams || teams.answers === 'everyone' || teams.teams.find(team => team.index === teams.ownTeamIndex)?.captainId === playerId, 'INELIGIBLE');
        const used = await client.asset.aggregate({ where: { sessionId, removedAt: null }, _sum: { byteSize: true } });
        roomAssert((used._sum.byteSize ?? 0) < SESSION_MEDIA_BYTES, 'STORAGE_FULL');
        const release = await slots.take();
        try {
          const assetId = randomUUID();
          const media = await storeUpload(request.body as Readable, directory, sessionId, assetId);
          roomAssert(media, 'UNSUPPORTED_MEDIA'); stored = { assetId };
          const mediaKind = media.kind.toLowerCase() as MediaKind;
          roomAssert(input.accept.includes(mediaKind), 'UNSUPPORTED_MEDIA');
          // One pending upload per player and stage: choosing another file replaces the previous one.
          const replaced = await client.$transaction(async tx => {
            const previous = await tx.asset.findMany({ where: { stageRunId: stage.id, playerId, submissionId: null }, select: { id: true } });
            await tx.asset.deleteMany({ where: { id: { in: previous.map(asset => asset.id) } } });
            await tx.asset.create({ data: { id: assetId, sessionId, stageRunId: stage.id, playerId, kind: media.kind, contentType: media.contentType, byteSize: media.byteSize, sha256: media.sha256 } });
            return previous;
          });
          stored = undefined;
          await Promise.all(replaced.map(asset => removeStored(directory, sessionId, asset.id).catch(() => undefined)));
          app.log.info({ event: 'asset_stored', kind: media.kind, byteSize: media.byteSize }, 'Upload stored');
          return { ok: true, data: { assetId, mediaKind } };
        } finally { release(); }
      } catch (error) {
        if (stored) await removeStored(directory, sessionId, stored.assetId).catch(() => undefined);
        return fail(reply, error);
      }
    });
    // A photo's small copy for vote tiles (media.ts smallPath), made and sent by the phone that sent the photo, once,
    // while its round is still open: nobody can change the tile after the room has seen it.
    scope.post('/api/rooms/:sessionId/assets/:assetId/small', async (request, reply) => {
      let stored = false; let sessionId = ''; let assetId = '';
      try {
        ({ sessionId, assetId } = ids(request));
        roomAssert(request.headers['x-party-request'] === '1' && allowedOrigin(request.headers, config), 'ORIGIN_REJECTED');
        const principal = await gateway.authenticate(sessionId, request.headers.cookie);
        roomAssert(principal.actor.role === 'player', 'FORBIDDEN');
        roomAssert(limiter.allow(`small:${principal.id}`, 12), 'RATE_LIMITED');
        const declared = Number(request.headers['content-length']);
        if (Number.isFinite(declared) && declared > MAX_SMALL_PICTURE_BYTES) throw new UploadTooLarge();
        const photo = await client.asset.findFirst({ where: { id: assetId, sessionId, playerId: principal.actor.playerId, kind: 'IMAGE', removedAt: null, stage: { status: 'ACTIVE' } }, select: { id: true } });
        roomAssert(photo, 'NOT_FOUND');
        roomAssert(await stat(smallPath(directory, sessionId, assetId)).then(() => false, () => true), 'ALREADY_SUBMITTED');
        const release = await slots.take();
        try {
          stored = true;
          roomAssert(await storeUpload(request.body as Readable, directory, sessionId, `${assetId}.small`, SMALL_PICTURE_RULES), 'UNSUPPORTED_MEDIA');
          stored = false;
          return { ok: true, data: {} };
        } finally { release(); }
      } catch (error) {
        if (stored) await rm(smallPath(directory, sessionId, assetId), { force: true }).catch(() => undefined);
        return fail(reply, error);
      }
    });
  });

  // A team's own winning sound: uploaded from a member's phone while teams are made, sent as plain bytes. It is
  // recognised by its first bytes as audio (MP3, M4A, Ogg, WAV, FLAC), or as the MP4/WebM a phone's recorder makes.
  const SOUND_RULES = {
    sniff: (head: Uint8Array) => { const type = sniffLibrary(head); if (!type || type.kind === 'image') return null;
      return { kind: 'AUDIO' as const, contentType: type.kind === 'audio' ? type.contentType : type.contentType === 'video/webm' ? 'audio/webm' : 'audio/mp4' }; },
    limit: () => TEAM_SOUND_MAX_BYTES, max: TEAM_SOUND_MAX_BYTES,
  };
  void app.register(async scope => {
    scope.addContentTypeParser('application/octet-stream', (_request, payload, done) => { done(null, payload); });
    scope.post('/api/rooms/:sessionId/sounds', async (request, reply) => {
      let stored: string | undefined; let sessionId = '';
      try {
        sessionId = ids(request).sessionId;
        roomAssert(request.headers['x-party-request'] === '1' && allowedOrigin(request.headers, config), 'ORIGIN_REJECTED');
        const principal = await gateway.authenticate(sessionId, request.headers.cookie);
        roomAssert(principal.actor.role === 'player', 'FORBIDDEN'); const playerId = principal.actor.playerId;
        roomAssert(limiter.allow(`sound:${principal.id}`, 6), 'RATE_LIMITED');
        const declared = Number(request.headers['content-length']);
        if (Number.isFinite(declared) && declared > TEAM_SOUND_MAX_BYTES) throw new UploadTooLarge();
        // Only while teams are made, by a player who is in a team.
        const teams = (await readSessionView(client, principal.actor, sessionId)).stage?.teams;
        roomAssert(teams?.forming && teams.ownTeamIndex !== null, 'INVALID_STATE');
        const used = await client.asset.aggregate({ where: { sessionId, removedAt: null }, _sum: { byteSize: true } });
        roomAssert((used._sum.byteSize ?? 0) < SESSION_MEDIA_BYTES, 'STORAGE_FULL');
        const release = await slots.take();
        try {
          const assetId = randomUUID();
          const sound = await storeUpload(request.body as Readable, directory, sessionId, assetId, SOUND_RULES);
          roomAssert(sound, 'UNSUPPORTED_MEDIA'); stored = assetId;
          await client.asset.create({ data: { id: assetId, sessionId, playerId, stageRunId: null, kind: 'AUDIO', purpose: 'SOUND', contentType: sound.contentType, byteSize: sound.byteSize, sha256: sound.sha256 } });
          stored = undefined;
          app.log.info({ event: 'asset_stored', kind: 'AUDIO', byteSize: sound.byteSize }, 'Team sound stored');
          return { ok: true, data: { assetId } };
        } finally { release(); }
      } catch (error) {
        if (stored) await removeStored(directory, sessionId, stored).catch(() => undefined);
        return fail(reply, error);
      }
    });
  });

  // `together`: which part of the paper it is (Draw together).
  const DrawingUploadSchema = z.object({ purpose: z.enum(['answer', 'part', 'avatar']), drawing: DrawingSchema, together: z.object({ turn: z.number().int().min(0), paper: z.number().int().min(0), part: z.number().int().min(0) }).strict().optional() }).strict();
  /** Stores server-checked bytes as an asset of this player, within the room's storage budget. */
  const keep = keepAsset(client, directory);
  // A drawing: an answer in a drawing round, one turn of Pass the pencil, or a drawn picture of the player.
  // Checked against the drawing rules, then stored exactly as re-written by the server.
  app.post('/api/rooms/:sessionId/drawings', { bodyLimit: MAX_DRAWING_BYTES + 1024 }, async (request, reply) => {
    try {
      const { sessionId } = ids(request);
      roomAssert(request.headers['x-party-request'] === '1' && allowedOrigin(request.headers, config), 'ORIGIN_REJECTED');
      const principal = await gateway.authenticate(sessionId, request.headers.cookie);
      roomAssert(limiter.allow(`drawing:${principal.id}`, 40), 'RATE_LIMITED');
      const body = DrawingUploadSchema.safeParse(request.body); roomAssert(body.success, 'INVALID_COMMAND');
      // A player draws for themselves; the host may draw a player's picture (`?playerId=`, as for a photo), nothing else.
      const query = z.object({ playerId: GameIdSchema.optional() }).strict().safeParse(request.query); roomAssert(query.success, 'INVALID_COMMAND');
      const target = query.data.playerId;
      const playerId = principal.actor.role === 'player' && !target ? principal.actor.playerId : principal.role === 'host' && body.data.purpose === 'avatar' ? target : undefined;
      roomAssert(playerId, 'FORBIDDEN');
      if (target) roomAssert(await client.sessionPlayer.count({ where: { id: target, sessionId, leftAt: null } }) === 1, 'NOT_FOUND');
      let stageRunId: string | null = null;
      if (body.data.purpose !== 'avatar') {
        const view = await readSessionView(client, principal.actor, sessionId); const stage = view.stage;
        roomAssert(view.status === 'RUNNING' && stage?.status === 'ACTIVE' && !stage.teams?.forming, 'INVALID_STATE');
        if (body.data.purpose === 'answer') { roomAssert(stage.input?.kind === 'drawing' && !view.ownSubmission, 'INVALID_STATE'); roomAssert((body.data.drawing.strokes.length) <= stage.input.maxStrokes, 'INVALID_COMMAND'); }
        else if (body.data.together) {
          // Draw together: only the part this player draws now; whatever lies outside it is cut off.
          const { turn, paper, part } = body.data.together; const run = await client.stageRun.findUniqueOrThrow({ where: { id: stage.id }, select: { presentation: true } });
          const table = readMinigameRun(run.presentation)?.together;
          const mine = table?.phase === 'draw' && table.turn === turn ? table.parts.find(entry => entry.turn === turn && entry.paper === paper && entry.part === part && drawerNow(entry) === playerId) : undefined;
          roomAssert(mine, 'INVALID_STATE');
          const drawing = { v: 1 as const, strokes: body.data.drawing.strokes.flatMap(stroke => clipStroke(stroke, mine)).slice(0, 600) };
          const assetId = await keep(sessionId, playerId, Buffer.from(JSON.stringify(drawing)), { kind: 'DRAWING', contentType: 'application/json', stageRunId: stage.id });
          rememberEdges(assetId, edgeMarks(drawing.strokes, mine));
          return { ok: true, data: { assetId } };
        }
        else roomAssert(stage.minigame?.game === 'relay-drawing', 'INVALID_STATE');
        stageRunId = stage.id;
      }
      const assetId = await keep(sessionId, playerId, Buffer.from(JSON.stringify(body.data.drawing)), { kind: 'DRAWING', contentType: 'application/json', stageRunId });
      return { ok: true, data: { assetId } };
    } catch (error) { return fail(reply, error); }
  });
  // A photo for the player's picture, cropped and re-drawn on the phone; rebuilt without metadata here.
  void app.register(async scope => {
    scope.addContentTypeParser('image/png', { parseAs: 'buffer', bodyLimit: MAX_PICTURE_BYTES }, (_request, body, done) => { done(null, body); });
    scope.post('/api/rooms/:sessionId/picture', async (request, reply) => {
      try {
        const { sessionId } = ids(request);
        roomAssert(request.headers['x-party-request'] === '1' && allowedOrigin(request.headers, config), 'ORIGIN_REJECTED');
        const principal = await gateway.authenticate(sessionId, request.headers.cookie);
        const query = z.object({ playerId: GameIdSchema.optional() }).strict().safeParse(request.query);
        roomAssert(query.success, 'INVALID_COMMAND');
        const target = query.data.playerId;
        const playerId = principal.actor.role === 'player' && !target ? principal.actor.playerId : principal.role === 'host' ? target : undefined;
        roomAssert(playerId, 'FORBIDDEN');
        roomAssert(await client.sessionPlayer.count({ where: { id: playerId, sessionId, leftAt: null } }) === 1, 'NOT_FOUND');
        roomAssert(limiter.allow(`picture:${principal.id}`, 10), 'RATE_LIMITED');
        const clean = Buffer.isBuffer(request.body) ? cleanPicture(request.body) : null; roomAssert(clean, 'UNSUPPORTED_MEDIA');
        const assetId = await keep(sessionId, playerId, clean, { kind: 'IMAGE', contentType: 'image/png', stageRunId: null });
        return { ok: true, data: { assetId } };
      } catch (error) { return fail(reply, error); }
    });
  });

  // The clean-up runs every ten minutes, a small batch at a time, and never during shutdown.
  let cleaning: Promise<void> | undefined; let closing = false;
  const clean = () => { if (cleaning || closing) return; cleaning = cleanUpMedia(client, directory, new Date(), config.MEDIA_RETENTION_DAYS)
    .then(result => { if (result.removed || result.partials) app.log.info({ event: 'media_cleaned', removed: result.removed, partials: result.partials }, 'Old media removed'); })
    .catch(() => { app.log.warn({ event: 'media_cleanup_failed' }, 'Media clean-up failed; retrying later'); }).finally(() => { cleaning = undefined; }); };
  const cleanTimer = setInterval(clean, 10 * 60 * 1000); cleanTimer.unref();
  const firstClean = setTimeout(clean, 60 * 1000); firstClean.unref();
  app.addHook('preClose', async () => { closing = true; clearInterval(cleanTimer); clearTimeout(firstClean); await cleaning; });

  app.get('/api/rooms/:sessionId/assets/:assetId', async (request, reply) => {
    try {
      const { sessionId, assetId } = ids(request);
      roomAssert(allowedOrigin(request.headers, config), 'ORIGIN_REJECTED');
      // Who asks, the picture and the round on show are read once for the room, not once per download (picture-reads.ts),
      // and only a few downloads read the database at once (the host's and the shared screen's first): 40 phones loading a
      // vote's photos took every connection of the pool and the votes themselves timed out (Pi load test, 1 Jan 2027).
      const principal = await checks.run(false, () => pictures.reader(sessionId, request.headers.cookie));
      roomAssert(limiter.allow(`download:${principal.id}`, 600), 'RATE_LIMITED');
      const { asset, open } = await checks.run(principal.role !== 'player', async () => {
        const revision = await pictures.revision(sessionId);
        const asset = await pictures.picture(sessionId, revision, assetId);
        roomAssert(asset && !asset.removedAt, 'NOT_FOUND');
        // Pictures of players, teams' own sounds and the turns of a relay drawing are for the whole room, straight away.
        const open = asset.purpose === 'AVATAR' || asset.purpose === 'SOUND' || Boolean(asset.submission?.slotKey.startsWith('part-'));
        // A part of Draw together: its own team while it draws, everyone from the moment it is guessed (never the idea with it).
        const together = asset.submission?.slotKey.startsWith('draw-') && !asset.stage?.revealedAt ? await mayOpenDrawing(client, asset, principal) : false;
        // Before the reveal only the uploader and the host can look; afterwards the whole room can.
        const own = principal.actor.role === 'player' && principal.actor.playerId === asset.playerId;
        // During a vote on that round, the room sees the uploads without names.
        const latest = open || own || together || principal.role === 'host' || asset.stage?.revealedAt ? null : await pictures.latestRound(sessionId, revision);
        const ballot = latest ? VotePresentationSchema.safeParse(latest.presentation) : null;
        // During a Show answers scene, the room sees the answers of the rounds it shows (its view decides whose names show).
        const shown = latest ? AnswersStateSchema.safeParse(latest.presentation) : null;
        // During Who wrote this?, the room sees the card on show (without its name).
        const card = latest ? readWhoWrote(latest.presentation) : null;
        const during = open || own || together || principal.role === 'host' || asset.stage?.revealedAt || (ballot?.success && ballot.data.sourceStageRunId === asset.stageRunId && asset.submissionId)
          || (shown?.success && asset.stageRunId && shown.data.answerSources.includes(asset.stageRunId) && asset.submissionId)
          || (card && asset.submissionId && card.cards[card.index] === asset.submissionId)
          // A player's photo from the lobby (page 42): the room sees it once a scene plays it (its id is sent only then).
          || (asset.purpose === 'PHOTO' && latest && Boolean(readGeoPlace(latest.presentation)?.plan?.photos?.some(photo => photo.id === asset.id)));
        // Once the game is over, everything in its gallery is for everyone who was in the room (owner, 20 Dec 2026), the room's chat photos included.
        roomAssert(during || (inGallery(asset) && (await client.gameSession.findUnique({ where: { id: sessionId }, select: { status: true } }))?.status === 'FINISHED'), 'FORBIDDEN');
        return { asset, open };
      });
      // A screen may keep what it was allowed to see, for an evening (owner, 1 Jan 2027: the vote, the results and the
      // gallery each loaded the same photos again). Still private: never kept by Cloudflare or shared between devices.
      const cache = open ? 'private, max-age=86400, immutable' : `private, max-age=${KEEP_SECONDS}`;
      // A vote tile asks for the small copy; a photo without one (an older upload, a phone that could not make it) is sent in full.
      if ((request.query as { size?: unknown }).size === 'small' && asset.kind === 'IMAGE') {
        const small = smallPath(directory, sessionId, assetId);
        const smallSize = await stat(small).then(file => file.size, () => -1);
        if (smallSize > 0) return sendStored(request, reply, small, smallSize, 'image/jpeg', cache);
      }
      const path = assetPath(directory, sessionId, assetId);
      const size = await stat(path).then(file => file.size, () => -1); roomAssert(size === asset.byteSize, 'NOT_FOUND');
      return sendStored(request, reply, path, size, asset.contentType, cache);
    } catch (error) { return fail(reply, error); }
  });
}
