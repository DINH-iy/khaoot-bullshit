import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import type { SceneMusic } from '@party/contracts';
import { readConfig } from '../../../src/config.js';
import { parseDefinition } from '../../../src/game/definition.js';
import { createSeatReclaim, readRoomState } from '../../../src/rooms/reclaim.js';
import type { Principal } from '../../../src/rooms/gateway.js';
import { readSessionView } from '../../../src/game/views.js';
import { db, fixture, hostCommand, prisma, start } from '../game-fixture.js';

// The mixer (step 6.5): the host's mix for the scene on screen is kept with the room for that scene; the game is not changed.
afterAll(async () => { await db.close(); });
const config = readConfig({ NODE_ENV: 'test', LOG_LEVEL: 'silent', ROOM_TOKEN_SECRET: 'c'.repeat(64), PUBLIC_ORIGIN: 'http://127.0.0.1:4173' });
const seats = createSeatReclaim(prisma, config, () => new Set(), () => {});
type World = Awaited<ReturnType<typeof fixture>>;
const host = (f: World): Principal => ({ id: 'host', sessionId: f.sessionId, role: 'host', expiresAt: new Date(Date.now() + 60_000), actor: f.host, source: 'LOCAL_REHEARSAL' });
const player = (f: World): Principal => ({ id: 'p', sessionId: f.sessionId, role: 'player', expiresAt: new Date(Date.now() + 60_000), actor: { role: 'player', playerId: f.players[0]!.id } as never, source: 'LOCAL_REHEARSAL' });
const audio = async (name: string) => {
  const id = randomUUID();
  await prisma.gameMedia.create({ data: { id, kind: 'AUDIO', contentType: 'audio/mpeg', byteSize: 10, sha256: '0'.repeat(64), name } });
  return id;
};
const game = (song: string) => parseDefinition({ formatVersion: 1, title: 'Mixer', startNodeKey: 'a', edges: [{ key: 'ab', from: 'a', to: 'b' }],
  music: { tracks: [{ id: song, kind: 'audio' }] },
  nodes: ['a', 'b'].map(key => ({ key, stages: [{ key: 'q', kind: 'collect', prompt: `Question ${key}`, durationMs: null,
    input: { kind: 'choice', options: [{ key: 'x', label: 'X' }, { key: 'y', label: 'Y' }] }, scoring: { kind: 'none' } }] })) });

describe('the host\'s scene mix', () => {
  it('plays instead of the game\'s mix for that scene, with its sound tracks, and goes back on request', async () => {
    const [song, drum] = [await audio('Party mix.mp3'), await audio('Drumroll.mp3')];
    const f = await fixture(2, game(song));
    const stageRunId = await start(f);
    const music: SceneMusic = { mode: 'quiet', mix: { background: 40, scene: 100, sceneMuted: true, backgroundEnvelope: [{ time: 0, gain: 1 }, { time: 5, gain: .3 }] },
      sounds: [{ name: 'Drumroll', volume: 60, clips: [{ id: drum, kind: 'audio', at: 12 }] }] };
    await seats.setSettings(f.sessionId, host(f), { sceneMix: { stageRunId, music } });
    const scene = (await readSessionView(prisma, f.host, f.sessionId)).music!.scene;
    expect(scene).toMatchObject({ mode: 'quiet', roomMix: true, mix: { background: 40, sceneMuted: true } });
    expect(scene.sounds).toEqual([{ name: 'Drumroll', volume: 60, clips: [expect.objectContaining({ id: drum, at: 12, title: 'Drumroll' })] }]);
    // The saved game is not changed.
    const version = await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId }, include: { gameVersion: true } });
    expect(JSON.stringify(version.gameVersion.definition)).not.toContain(drum);
    // Back to the game's own mix.
    await seats.setSettings(f.sessionId, host(f), { sceneMix: { stageRunId, music: null } });
    const plain = (await readSessionView(prisma, f.host, f.sessionId)).music!.scene;
    expect(plain.roomMix).toBeUndefined();
    expect(plain.sounds).toBeUndefined();
    expect(readRoomState((await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } })).state).sceneMixes).toEqual({});
  });

  it('belongs to its scene only, and is refused for another scene, a sound not in the library, or a player', async () => {
    const [song, drum] = [await audio('Party mix.mp3'), await audio('Drumroll.mp3')];
    const f = await fixture(2, game(song));
    const first = await start(f);
    await seats.setSettings(f.sessionId, host(f), { sceneMix: { stageRunId: first, music: { mode: 'stop' } } });
    await expect(seats.setSettings(f.sessionId, player(f), { sceneMix: { stageRunId: first, music: null } })).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(seats.setSettings(f.sessionId, host(f), { sceneMix: { stageRunId: first, music: { mode: 'keep', sounds: [{ name: 'Gone', volume: 50, clips: [{ id: randomUUID(), kind: 'audio', at: 0 }] }] } } }))
      .rejects.toMatchObject({ code: 'INVALID_COMMAND' });
    await hostCommand(f, 'stage.close', { stageRunId: first });
    await hostCommand(f, 'stage.reveal', { stageRunId: first });
    const second = (await hostCommand(f, 'stage.advance', { stageRunId: first })).stageRunId!;
    // The next scene plays the game's own music; a mix for the scene that went is refused.
    expect((await readSessionView(prisma, f.host, f.sessionId)).music!.scene).toMatchObject({ mode: 'keep' });
    await expect(seats.setSettings(f.sessionId, host(f), { sceneMix: { stageRunId: first, music: { mode: 'stop', sounds: [{ name: 'Drum', volume: 50, clips: [{ id: drum, kind: 'audio', at: 0 }] }] } } }))
      .rejects.toMatchObject({ code: 'INVALID_STATE' });
    expect(second).not.toBe(first);
    expect(readRoomState((await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } })).state).sceneMixes).toEqual({ 'a/q': { mode: 'stop' } });
  });
});
