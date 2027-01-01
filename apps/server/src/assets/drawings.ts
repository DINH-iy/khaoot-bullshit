import { randomUUID } from 'node:crypto';
import type { Drawing, DrawTogetherSettings } from '@party/contracts';
import type { Config } from '../config.js';
import type { PrismaClient } from '../generated/prisma/client.js';
import { minigameRules, versionDefinition } from '../game/definition.js';
import { locateRunStage } from '../game/graph.js';
import { mayOpenPart } from '../minigames/draw-together/view.js';
import { readMinigameRun } from '../minigames/shared/rules.js';
import type { Principal } from '../rooms/gateway.js';
import { roomAssert } from '../rooms/security.js';
import { defaultMediaDirectory, removeStored, SESSION_MEDIA_BYTES, storeBytes } from './media.js';

/** Stores server-checked bytes as an asset of a player, within the room's storage budget. */
export const keepAsset = (client: PrismaClient, directory: string) => async (sessionId: string, playerId: string, bytes: Buffer, data: { kind: 'DRAWING' | 'IMAGE'; contentType: string; stageRunId: string | null }): Promise<string> => {
  const used = await client.asset.aggregate({ where: { sessionId, removedAt: null }, _sum: { byteSize: true } });
  roomAssert((used._sum.byteSize ?? 0) + bytes.length <= SESSION_MEDIA_BYTES, 'STORAGE_FULL');
  const assetId = randomUUID(); const stored = await storeBytes(bytes, directory, sessionId, assetId);
  try { await client.asset.create({ data: { id: assetId, sessionId, playerId, stageRunId: data.stageRunId, kind: data.kind, contentType: data.contentType, purpose: data.stageRunId ? 'ANSWER' : 'AVATAR', byteSize: stored.byteSize, sha256: stored.sha256 } }); }
  catch (error) { await removeStored(directory, sessionId, assetId).catch(() => undefined); throw error; }
  return assetId;
};
/** Stores a drawing the server kept itself (a part whose phone went silent). */
export const drawingStore = (client: PrismaClient, config: Config) => { const keep = keepAsset(client, config.MEDIA_DIR ?? defaultMediaDirectory);
  return (sessionId: string, playerId: string, stageRunId: string, drawing: Drawing) => keep(sessionId, playerId, Buffer.from(JSON.stringify(drawing)), { kind: 'DRAWING', contentType: 'application/json', stageRunId }); };

/** Whether this screen may open a part of a Draw together round that is still going on. */
export async function mayOpenDrawing(client: PrismaClient, asset: { id: string; sessionId: string; stage: { presentation: unknown; nodeKey: string; stageKey: string } | null }, principal: Principal): Promise<boolean> {
  const table = readMinigameRun(asset.stage?.presentation)?.together; if (!table || !asset.stage) return false;
  const session = await client.gameSession.findUnique({ where: { id: asset.sessionId }, select: { gameVersion: { select: { id: true, definition: true } } } }); if (!session) return false;
  const entry = locateRunStage(versionDefinition(session.gameVersion), asset.stage as Parameters<typeof locateRunStage>[1]); if (entry?.stage.kind !== 'minigame') return false;
  return mayOpenPart(table, minigameRules(entry.stage).settings as DrawTogetherSettings, asset.id, { playerId: principal.actor.role === 'player' ? principal.actor.playerId : null, host: principal.actor.role === 'host' && !principal.actor.actingPlayerId });
}
