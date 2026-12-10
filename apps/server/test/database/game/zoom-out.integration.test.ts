import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { parseDefinition } from '../../../src/game/definition.js';
import { readSessionView } from '../../../src/game/views.js';
import { db, fixture, hostCommand, prisma } from '../game-fixture.js';

// Zoom-out picture (redesign step 4.4, boards MTv_zoom, MPhone_zoom): the shared screen shows it zooming out; phones
// must not get the picture before the reveal, or they could see it whole.
afterAll(async () => { await db.close(); });
const pictureId = randomUUID();
const game = (stage: object = {}, media: object = {}) => parseDefinition({ formatVersion: 1, title: 'Zoom', startNodeKey: 'q', edges: [], nodes: [{ key: 'q', stages: [{
  key: 'main', kind: 'collect', prompt: 'What is this?', durationMs: 10_000, media: { id: pictureId, kind: 'image', zoomOut: true, ...media },
  input: { kind: 'choice', options: [{ key: 'a', label: 'Pineapple' }, { key: 'b', label: 'Pine cone' }] },
  scoring: { kind: 'correct-choice', correctChoiceKey: 'a', awardMilli: '1000', places: { kind: 'list', pointsMilli: ['500'] } }, ...stage }] }] });

describe('Zoom-out picture', () => {
  it('needs a picture and a timed scene', () => {
    expect(() => game({ durationMs: null })).toThrow();
    expect(() => game({}, { kind: 'video' })).toThrow();
  });

  it('keeps the picture off phones until the reveal; the shared screen has it all along', async () => {
    const f = await fixture(1, game()); const stage = (await hostCommand(f, 'session.start')).stageRunId!;
    const phone = await readSessionView(prisma, { role: 'player', playerId: f.players[0]!.id }, f.sessionId);
    expect(phone.stage!.media).toBeNull();
    expect(phone.stage!.zoomOut).toEqual({ speed: true });
    expect(JSON.stringify(phone)).not.toContain(pictureId);
    const screen = await readSessionView(prisma, f.host, f.sessionId);
    expect(screen.stage!.media).toMatchObject({ id: pictureId, kind: 'image', zoomOut: true });
    await hostCommand(f, 'stage.close', { stageRunId: stage }); await hostCommand(f, 'stage.reveal', { stageRunId: stage });
    const revealed = await readSessionView(prisma, { role: 'player', playerId: f.players[0]!.id }, f.sessionId);
    expect(revealed.stage!.media).toMatchObject({ id: pictureId, zoomOut: true });
    expect(revealed.stage!.zoomOut).toBeUndefined();
  });
});
