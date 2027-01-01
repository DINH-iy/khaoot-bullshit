import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { versionDefinition } from '../../game/definition.js';
import { locateRunStage } from '../../game/graph.js';

/**
 * Whose flag? (page 44): the flags (public domain, from Wikimedia Commons, scripts/geo/build-flags.ts; cleaned of their
 * titles and names). A screen asks for the flag of a run, never of a country: /api/geo/flags/<run> answers with the
 * flag of the country that run plays, so neither the address nor the file says which country it is.
 */
const FOLDER = fileURLToPath(new URL('../../../data/flags/', import.meta.url));
const cache = new Map<string, Buffer | null>();
const flagFile = (code: string): Buffer | null => {
  if (!/^[A-Z0-9]{3}$/.test(code)) return null;
  if (!cache.has(code)) cache.set(code, existsSync(`${FOLDER}${code}.svg`) ? readFileSync(`${FOLDER}${code}.svg`) : null);
  return cache.get(code) ?? null;
};
/** Whether we have the flag of a country (a draw for Whose flag? takes only those). */
export const flagExists = (code: string) => flagFile(code) !== null;

/** A flag as a picture only: no scripts, nothing from elsewhere (the file is cleaned too). */
export function sendFlag(reply: FastifyReply, code: string | undefined) {
  const file = code ? flagFile(code) : null;
  if (!file) return reply.code(404).send();
  return reply.header('content-type', 'image/svg+xml').header('cache-control', 'private, max-age=3600').header('content-security-policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox")
    .header('x-content-type-options', 'nosniff').send(file);
}

export function registerFlags(app: FastifyInstance, client: PrismaClient) {
  // `/with`: the other country of Draw the border (both are named in its question).
  const answer = (which: 'code' | 'with') => async (request: FastifyRequest, reply: FastifyReply) => {
    const id = z.uuid().safeParse((request.params as { run?: unknown }).run);
    if (!id.success) return reply.code(404).send();
    const run = await client.stageRun.findUnique({ where: { id: id.data }, select: { nodeKey: true, stageKey: true, presentation: true, session: { select: { gameVersion: { select: { id: true, definition: true } } } } } });
    const stage = run ? locateRunStage(versionDefinition(run.session.gameVersion), run)?.stage : null;
    const code = stage?.kind === 'minigame' && stage.game === 'where-in-the-world' ? (stage.settings as { secret?: { code?: string; with?: string } }).secret?.[which] : undefined;
    return sendFlag(reply, code);
  };
  app.get('/api/geo/flags/:run', answer('code'));
  app.get('/api/geo/flags/:run/with', answer('with'));
}
