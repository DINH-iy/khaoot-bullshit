import type { FastifyInstance } from 'fastify';
import { GAME_LANGUAGES, GeoPlaceQuerySchema, PackDrawRequestSchema, PLACE_PACKS, PACK_SOURCES } from '@party/contracts';
import type { PrismaClient } from '../generated/prisma/client.js';
import type { OwnerAccess } from '../hosting/owner-access.js';
import { roomAssert } from '../rooms/security.js';
import { findPlace, searchPlaces } from './places.js';
import { drawPlaces, packCandidates, packFile, placeAnswer, placeSummary } from './packs.js';
import { z } from 'zod';
import { questionCounts, questionsFor } from '../game/territory/questions.js';

const BattleQuestionQuerySchema = z.strictObject({ country: z.string().regex(/^[A-Z0-9]{3}$/).optional(), language: z.enum(GAME_LANGUAGES).optional() });

/**
 * Where in the world?'s place routes: the editor searches places as the author types (`games.make`), from our own
 * table only. (The country under a phone's pin is worked out on the phone from the app's own shapes, maps/countries.)
 */
export function registerGeoPlaces(app: FastifyInstance, client: PrismaClient, owner: OwnerAccess) {
  app.get('/api/host/geo/places', async (request, reply) => {
    try {
      await owner.requirePermission(request, 'games.make', 'edit');
      const query = GeoPlaceQuerySchema.safeParse(request.query); roomAssert(query.success, 'INVALID_COMMAND');
      reply.header('cache-control', 'private, max-age=300');
      return { ok: true, data: await searchPlaces(client, query.data.q) };
    } catch (error) { return owner.fail(reply, error); }
  });
  // Territory's battle questions (page 46, board 13), for the editor to look through and switch off: per country, with
  // their answers (the author's own screen only; players never get these before a question is decided).
  app.get('/api/host/geo/battle-questions', async (request, reply) => {
    try {
      await owner.requirePermission(request, 'games.make', 'edit');
      const query = BattleQuestionQuerySchema.safeParse(request.query); roomAssert(query.success, 'INVALID_COMMAND');
      reply.header('cache-control', 'private, max-age=3600');
      if (!query.data.country) return { ok: true, data: { counts: questionCounts() } };
      return { ok: true, data: { questions: questionsFor(query.data.country, {}).map(question => ({ id: question.id, kind: question.kind, text: question.texts[query.data.language ?? 'en'] ?? question.texts.en,
        ...(question.choices ? { answer: question.choices[0]![query.data.language ?? 'en'] ?? question.choices[0]!.en } : question.at ? { at: question.at } : { number: question.number, unit: question.unit }), source: question.source, ...(question.year ? { year: question.year } : {}) })) } };
    } catch (error) { return owner.fail(reply, error); }
  });
  // The place packs (page 43): how many places each has, and its source for the credit line.
  app.get('/api/host/geo/packs', async (request, reply) => {
    try {
      await owner.requirePermission(request, 'games.make', 'edit');
      reply.header('cache-control', 'private, max-age=3600');
      return { ok: true, data: PLACE_PACKS.map(key => ({ key, count: packFile(key).places.length, source: PACK_SOURCES[key] })) };
    } catch (error) { return owner.fail(reply, error); }
  });
  // Draw places from a pack for the editor (Draw others; examples of a live draw): each as a round, ready to save, and
  // how it is listed. `exclude`: kept places and those already in the list. `available`: how many the choice holds.
  app.post('/api/host/geo/packs/draw', async (request, reply) => {
    try {
      await owner.requirePermission(request, 'games.make', 'edit');
      const body = PackDrawRequestSchema.safeParse(request.body); roomAssert(body.success, 'INVALID_COMMAND');
      const { pack, area, level, count, exclude, language } = body.data;
      const lang = (GAME_LANGUAGES as readonly string[]).includes(language ?? '') ? language as typeof GAME_LANGUAGES[number] : 'en';
      const places = drawPlaces(pack, area, level, count, new Set(exclude));
      return { ok: true, data: { available: packCandidates(pack, area, level).length,
        places: places.map(place => ({ round: { answer: placeAnswer(place), from: 'pack' as const, packId: place.id, country: place.country }, summary: placeSummary(place, lang) })) } };
    } catch (error) { return owner.fail(reply, error); }
  });
  app.get('/api/host/geo/places/:id', async (request, reply) => {
    try {
      await owner.requirePermission(request, 'games.make');
      const id = (request.params as { id?: string }).id ?? ''; roomAssert(id.length > 0 && id.length <= 64, 'INVALID_COMMAND');
      const place = await findPlace(client, id); roomAssert(place, 'NOT_FOUND');
      reply.header('cache-control', 'private, max-age=3600');
      return { ok: true, data: place };
    } catch (error) { return owner.fail(reply, error); }
  });
}
