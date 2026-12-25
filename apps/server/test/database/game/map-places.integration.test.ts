import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { parseDefinition } from '../../../src/game/definition.js';
import { createGameService } from '../../../src/game/service.js';
import { readSessionView } from '../../../src/game/views.js';
import { db, fixture, prisma } from '../game-fixture.js';

// Several places in one map scene (pages 43 and 46): each place its own run, steps around the whole scene, live draws.
afterAll(async () => { await db.close(); });
const game = (settings: Record<string, unknown>, extra: Record<string, unknown> = {}) => parseDefinition({
  formatVersion: 2, title: 'Places', startNodeKey: 'mini', edges: [],
  nodes: [{ key: 'mini', stages: [{ key: 'main', kind: 'minigame', game: 'where-in-the-world', prompt: 'Where is it?', durationMs: 30_000, ready: false,
    settings, scoring: { kind: 'halve', distance: 100, pointsMilli: '1000000' }, ...extra }] }],
});
const spot = (name: string, lat: number, lon: number) => ({ kind: 'spot', at: { lat, lon }, name });
const amsterdam = spot('Amsterdam', 52.37, 4.9); const lima = spot('Lima', -12.05, -77.04); const tokyo = spot('Tokyo', 35.68, 139.69);
type Fixture = Awaited<ReturnType<typeof fixture>>;
function world() {
  let now = Date.now(); const service = createGameService(prisma, undefined, () => new Date(now));
  return { service, advance: (ms: number) => { now += ms; } };
}
type World = ReturnType<typeof world>;
async function host(w: World, f: Fixture, type: string, extra: Record<string, unknown> = {}) {
  const session = await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } });
  return w.service.execute(f.host, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, expectedRevision: session.revision, type, ...extra });
}
const pin = (w: World, f: Fixture, index: number, stageRunId: string, lat: number, lon: number) => w.service.execute({ role: 'player', playerId: f.players[index]!.id },
  { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type: 'submission.submit', stageRunId, value: { kind: 'minigame', value: 0, pin: { lat, lon } } });
const hostView = (f: Fixture) => readSessionView(prisma, f.host, f.sessionId);
const playerView = (f: Fixture) => readSessionView(prisma, { role: 'player', playerId: f.players[0]!.id }, f.sessionId);
const displayView = (f: Fixture) => readSessionView(prisma, { role: 'display', sessionId: f.sessionId }, f.sessionId);
async function playOut(w: World, f: Fixture, stageRunId: string, at?: { lat: number; lon: number }) {
  w.advance(3000);
  if (at) await pin(w, f, 0, stageRunId, at.lat, at.lon);
  await host(w, f, 'stage.close', { stageRunId });
  await host(w, f, 'stage.reveal', { stageRunId });
}

describe('fog of war with taps that cost points (page 43)', () => {
  it('takes 20 points off for every fog tap after the third, from the taps sent with the pin', async () => {
    const w = world();
    const f = await fixture(2, game({ answer: amsterdam, map: { see: 'fog', fogKm: 900, tapCost: true } }));
    const run = (await host(w, f, 'session.start')).stageRunId!;
    // Phones see what the map shows, and never the answer.
    const phone = (await playerView(f)).stage!.minigame!;
    expect(phone.settings).toMatchObject({ map: { see: 'fog', fogKm: 900, tapCost: true } });
    expect(JSON.stringify(phone)).not.toContain('Amsterdam');
    w.advance(3000);
    await w.service.execute({ role: 'player', playerId: f.players[0]!.id }, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type: 'submission.submit', stageRunId: run,
      value: { kind: 'minigame', value: 0, pin: amsterdam.at, taps: 8 } });
    await pin(w, f, 1, run, amsterdam.at.lat, amsterdam.at.lon);
    await host(w, f, 'stage.close', { stageRunId: run });
    await host(w, f, 'stage.reveal', { stageRunId: run });
    const standings = (await displayView(f)).standings;
    expect(standings).toEqual(expect.arrayContaining([{ playerId: f.players[0]!.id, amountMilli: '900000' }, { playerId: f.players[1]!.id, amountMilli: '1000000' }]));
  });
});

describe('several places in one map scene', () => {
  it('plays each place as its own run: steps before only first, steps after only last, points add up', async () => {
    const w = world();
    const f = await fixture(2, game({ answer: amsterdam, clue: 'text', places: [{ answer: amsterdam }, { answer: lima, text: 'The capital of Peru' }, { answer: tokyo }] },
      { before: { scores: true }, after: { leader: true } }));
    const first = (await host(w, f, 'session.start')).stageRunId!;
    expect((await hostView(f)).stage!.step).toMatchObject({ side: 'before', name: 'scores' });
    await host(w, f, 'stage.explained', { stageRunId: first });
    expect((await hostView(f)).stage!.minigame).toMatchObject({ geoPlace: { index: 0, count: 3 } });
    // No screen gets the list of places or any answer while guessing; the host only its Places list (page 48, board 13).
    for (const view of [await playerView(f), await displayView(f)]) {
      const text = JSON.stringify(view);
      for (const secret of ['Amsterdam', 'Lima', 'Tokyo', '52.37', '-77.04', 'places', 'geoPlaces']) expect(text).not.toContain(secret);
    }
    const { geoPlaces, ...hostRest } = (await hostView(f)).stage!.minigame!;
    expect(geoPlaces).toMatchObject({ current: { name: 'Amsterdam' }, coming: [{ name: 'Lima' }, { name: 'Tokyo' }] });
    for (const secret of ['Amsterdam', 'Lima', 'Tokyo']) expect(JSON.stringify(hostRest)).not.toContain(secret);
    await playOut(w, f, first, amsterdam.at);
    // More places follow: Next opens the second place at once, without the steps after or before.
    const second = (await host(w, f, 'stage.advance', { stageRunId: first })).stageRunId!;
    expect(second).not.toBe(first);
    const playing = (await hostView(f)).stage!;
    expect(playing.step).toBeUndefined();
    expect(playing.minigame).toMatchObject({ geoPlace: { index: 1, count: 3 } });
    // A riddle as the clue: the place's own text is the question of its run.
    expect(playing.prompt).toBe('The capital of Peru');
    await playOut(w, f, second, lima.at);
    expect((await displayView(f)).stage!.reveal!.answer).toMatchObject({ geoAnswer: { name: 'Lima' } });
    const third = (await host(w, f, 'stage.advance', { stageRunId: second })).stageRunId!;
    await playOut(w, f, third, { lat: 35.68, lon: 139.69 });
    // After the last place, the steps after the scene; their points count every place.
    expect((await host(w, f, 'stage.advance', { stageRunId: third })).stageRunId).toBe(third);
    expect((await hostView(f)).stage!.step).toMatchObject({ side: 'after', name: 'leader' });
    expect((await displayView(f)).standings).toEqual(expect.arrayContaining([{ playerId: f.players[0]!.id, amountMilli: '3000000' }]));
    expect(await prisma.stageRun.count({ where: { sessionId: f.sessionId } })).toBe(3);
  });

  it('gives the host the next place of every pack, areas to paint too (a refused one froze the host, 25 Dec 2026)', async () => {
    const w = world();
    const f = await fixture(2, game({ answer: amsterdam, play: 'paint', draw: { pack: 'areas', level: 'mixed', count: 2, live: true }, clue: 'name' }));
    const run = (await host(w, f, 'session.start')).stageRunId!;
    await playOut(w, f, run);
    expect((await hostView(f)).stage!.minigame!.geoNext).toMatchObject({ index: 1, pack: 'areas', kind: 'area' });
  });

  it('draws live places a room never had, shows only the host what comes next and lets the host draw another', async () => {
    const w = world();
    const f = await fixture(2, game({ answer: amsterdam, draw: { pack: 'capitals', level: 'easy', count: 3, live: true }, clue: 'name' },
      { explain: { text: 'Find the capital.' } }));
    const first = (await host(w, f, 'session.start')).stageRunId!;
    // While How it works shows, the host sees the place coming up; no one else does.
    const coming = (await hostView(f)).stage!.minigame!.geoNext!;
    expect(coming).toMatchObject({ index: 0, count: 3, pack: 'capitals', level: 'easy' });
    const firstName = coming.answer.name!;
    expect(JSON.stringify(await displayView(f))).not.toContain(firstName);
    expect((await playerView(f)).stage!.minigame!.geoNext).toBeUndefined();
    await expect(w.service.execute({ role: 'player', playerId: f.players[0]!.id }, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type: 'stage.geoRedraw', stageRunId: first, which: 'current' }))
      .rejects.toBeTruthy();
    await host(w, f, 'stage.geoRedraw', { stageRunId: first, which: 'current' });
    const redrawn = (await hostView(f)).stage!.minigame!.geoNext!.answer.name!;
    expect(redrawn).not.toBe(firstName);
    await host(w, f, 'stage.explained', { stageRunId: first });
    // Once the place has started it stays; the name is the clue, so the phones get it now (never the point).
    await expect(host(w, f, 'stage.geoRedraw', { stageRunId: first, which: 'current' })).rejects.toMatchObject({ code: 'INVALID_STATE' });
    expect((await playerView(f)).stage!.minigame!.geoClue).toMatchObject({ name: redrawn });
    await playOut(w, f, first);
    // Revealed: the host sees the next place and may draw another; Next plays the one shown.
    const next = (await hostView(f)).stage!.minigame!.geoNext!;
    expect(next).toMatchObject({ index: 1 });
    await host(w, f, 'stage.geoRedraw', { stageRunId: first, which: 'next' });
    const shown = (await hostView(f)).stage!.minigame!.geoNext!.answer.name!;
    expect(shown).not.toBe(next.answer.name);
    const second = (await host(w, f, 'stage.advance', { stageRunId: first })).stageRunId!;
    await host(w, f, 'stage.explained', { stageRunId: second }).catch(() => undefined);
    expect((await playerView(f)).stage!.minigame!.geoClue).toMatchObject({ name: shown });
    await playOut(w, f, second);
    const third = (await host(w, f, 'stage.advance', { stageRunId: second })).stageRunId!;
    await host(w, f, 'stage.explained', { stageRunId: third }).catch(() => undefined);
    const last = (await playerView(f)).stage!.minigame!.geoClue!.name;
    // Three places played, none twice; the room remembers every place it has had (drawn ones too).
    expect(new Set([redrawn, shown, last]).size).toBe(3);
    const state = (await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } })).state as { geoUsed: string[] };
    expect(new Set(state.geoUsed).size).toBe(state.geoUsed.length);
    expect(state.geoUsed.length).toBeGreaterThanOrEqual(3);
    // The last place has no next one.
    await playOut(w, f, third);
    expect((await hostView(f)).stage!.minigame!.geoNext).toBeUndefined();
    await expect(host(w, f, 'stage.geoRedraw', { stageRunId: third, which: 'next' })).rejects.toMatchObject({ code: 'INVALID_STATE' });
  });
});

const player = (f: Fixture, index: number) => ({ role: 'player' as const, playerId: f.players[index]!.id });
const submit = (w: World, f: Fixture, index: number, stageRunId: string, value: Record<string, unknown>) => w.service.execute(player(f, index),
  { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type: 'submission.submit', stageRunId, value: { kind: 'minigame', value: 0, ...value } });

describe('when it goes differently (page 48)', () => {
  it('the host skips a place (nobody scores it) and swaps a pack place for another; only the host may', async () => {
    const w = world();
    const packed = [amsterdam, lima, tokyo].map(answer => ({ answer, from: 'pack' }));
    const f = await fixture(2, game({ answer: amsterdam, places: packed, draw: { pack: 'capitals', level: 'easy', count: 3 } }));
    const first = (await host(w, f, 'session.start')).stageRunId!;
    w.advance(3000);
    await pin(w, f, 0, first, amsterdam.at.lat, amsterdam.at.lon);
    await expect(w.service.execute(player(f, 0), { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type: 'stage.geoPlaces', stageRunId: first, action: 'skip', index: 0 })).rejects.toBeTruthy();
    // Skip: the pin is let go, nobody gets points, and the next place opens.
    const second = (await host(w, f, 'stage.geoPlaces', { stageRunId: first, action: 'skip', index: 0 })).stageRunId!;
    expect(second).not.toBe(first);
    expect(await prisma.submission.count({ where: { stageRunId: first } })).toBe(0);
    expect(await prisma.scoreEntry.count({ where: { stageRunId: first } })).toBe(0);
    expect((await hostView(f)).stage!.minigame!.geoPlaces).toMatchObject({ current: { index: 1, name: 'Lima' }, coming: [{ index: 2, name: 'Tokyo' }] });
    // Swap of the place being played: the same place again, with another from the pack.
    const again = (await host(w, f, 'stage.geoPlaces', { stageRunId: second, action: 'swap', index: 1 })).stageRunId!;
    expect(again).not.toBe(second);
    const swapped = (await hostView(f)).stage!.minigame!;
    expect(swapped.geoPlace).toEqual({ index: 1, count: 3 });
    expect(swapped.geoPlaces!.current.name).not.toBe('Lima');
    // Remove the last place to come: two places tonight.
    await host(w, f, 'stage.geoPlaces', { stageRunId: again, action: 'remove', index: 2 });
    expect((await hostView(f)).stage!.minigame!).toMatchObject({ geoPlace: { index: 1, count: 2 }, geoPlaces: { coming: [] } });
  });

  it('a player who joins halfway plays the place with 10 seconds or more left, and is listed as joined just now otherwise', async () => {
    const w = world();
    const f = await fixture(2, game({ answer: amsterdam, places: [{ answer: amsterdam }, { answer: lima }] }));
    const first = (await host(w, f, 'session.start')).stageRunId!;
    w.advance(3000);
    const early = await prisma.sessionPlayer.create({ data: { sessionId: f.sessionId, displayName: 'Lisa', joinedAt: new Date() } });
    const joined = (await readSessionView(prisma, { role: 'player', playerId: early.id }, f.sessionId)).stage!.minigame!;
    expect(joined.geoJoin).toBe('in');
    await w.service.execute({ role: 'player', playerId: early.id }, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type: 'submission.submit', stageRunId: first, value: { kind: 'minigame', value: 0, pin: amsterdam.at } });
    const run = await prisma.stageRun.findUniqueOrThrow({ where: { id: first } });
    expect((run.eligibility as { playerIds: string[] }).playerIds).toContain(early.id);
    // Five seconds before time is up: too late for this place.
    const late = await prisma.sessionPlayer.create({ data: { sessionId: f.sessionId, displayName: 'Tom', joinedAt: new Date(run.deadlineAt!.getTime() - 5000) } });
    expect((await readSessionView(prisma, { role: 'player', playerId: late.id }, f.sessionId)).stage!.minigame!.geoJoin).toBe('wait');
    await expect(w.service.execute({ role: 'player', playerId: late.id }, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type: 'submission.submit', stageRunId: first, value: { kind: 'minigame', value: 0, pin: amsterdam.at } }))
      .rejects.toMatchObject({ code: 'INELIGIBLE' });
    expect((await displayView(f)).stage!.minigame!.geoLate).toEqual([late.id]);
  });

  it('in teams, phones see their teammates’ pins, never another team’s', async () => {
    const w = world();
    const definition = parseDefinition({ formatVersion: 2, title: 'Team map', startNodeKey: 'pick', edges: [{ key: 'e0', from: 'pick', to: 'mini' }], nodes: [
      { key: 'pick', stages: [{ key: 'teams', kind: 'teams', prompt: 'Pick your teams', durationMs: null, form: { split: { kind: 'count', teams: 2 }, formation: 'players' }, follow: true }] },
      { key: 'mini', stages: [{ key: 'main', kind: 'minigame', game: 'where-in-the-world', prompt: 'Where is it?', durationMs: 30_000, ready: false, settings: { answer: amsterdam } }] }] });
    const f = await fixture(4, definition);
    const pick = (await host(w, f, 'session.start')).stageRunId!;
    for (const [index, team] of [[0, 0], [1, 0], [2, 1], [3, 1]] as const) await w.service.execute(player(f, index), { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type: 'teams.choose', stageRunId: pick, teamIndex: team });
    await host(w, f, 'teams.confirm', { stageRunId: pick });
    const run = (await host(w, f, 'stage.advance', { stageRunId: pick })).stageRunId!;
    w.advance(3000);
    await submit(w, f, 1, run, { pin: lima.at, open: true });
    await submit(w, f, 2, run, { pin: tokyo.at });
    const view = async (index: number) => (await readSessionView(prisma, player(f, index), f.sessionId)).stage!.minigame!.geoTeam;
    expect(await view(0)).toEqual([{ playerId: f.players[1]!.id, pin: lima.at, locked: false }]);
    expect(await view(3)).toEqual([{ playerId: f.players[2]!.id, pin: tokyo.at, locked: true }]);
    expect((await displayView(f)).stage!.minigame!.geoTeam).toBeUndefined();
  });

  it('a pin locked in on time without a connection counts when it arrives after time is up, before the reveal', async () => {
    const w = world();
    const f = await fixture(2, game({ answer: amsterdam }, { scoring: { kind: 'halve', distance: 100, pointsMilli: '1000000' } }));
    const run = (await host(w, f, 'session.start')).stageRunId!;
    w.advance(5000);
    await host(w, f, 'stage.close', { stageRunId: run });
    const lockedAt = new Date((await prisma.stageRun.findUniqueOrThrow({ where: { id: run } })).closedAt!.getTime() - 1000).toISOString();
    w.advance(20_000);
    await submit(w, f, 0, run, { pin: amsterdam.at, lockedAt });
    // Without the moment of Lock in (or locked in after time was up) it is too late, as before.
    await expect(submit(w, f, 1, run, { pin: amsterdam.at })).rejects.toMatchObject({ code: 'INVALID_STATE' });
    await expect(submit(w, f, 1, run, { pin: amsterdam.at, lockedAt: new Date(Date.parse(lockedAt) + 5000).toISOString() })).rejects.toBeTruthy();
    await host(w, f, 'stage.reveal', { stageRunId: run });
    expect((await displayView(f)).standings).toEqual(expect.arrayContaining([{ playerId: f.players[0]!.id, amountMilli: '1000000' }]));
    // After the reveal it no longer counts.
    await expect(submit(w, f, 1, run, { pin: amsterdam.at, lockedAt })).rejects.toBeTruthy();
  });
});
