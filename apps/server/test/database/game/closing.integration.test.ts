import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { revealDueStages } from '../../../src/game/auto-reveal.js';
import { parseDefinition } from '../../../src/game/definition.js';
import { createGameService } from '../../../src/game/service.js';
import { closeExpiredStages } from '../../../src/game/timing.js';
import { readSessionView } from '../../../src/game/views.js';
import { answer, db, fixture, prisma } from '../game-fixture.js';

// Between a game and its results: what every screen gets of a round that is closed and not revealed yet.
const quiz = { key: 'answer', kind: 'collect', prompt: 'Capital?', durationMs: 20_000, input: { kind: 'choice', options: [{ key: 'sydney', label: 'Sydney' }, { key: 'canberra', label: 'Canberra' }] },
  scoring: { kind: 'correct-choice', correctChoiceKey: 'canberra', awardMilli: '10000' } };
const coin = { key: 'coin', kind: 'minigame', prompt: 'Heads or tails?', durationMs: 15_000, ready: false, game: 'heads-or-tails', settings: { flip: 'host' }, placementMilli: ['7000'] };
const challenge = { key: 'perform', kind: 'challenge', prompt: 'Perform', durationMs: null, maxAwardMilli: '5000' };
const game = (stages: Record<string, unknown>[], more: Record<string, unknown> = {}) => parseDefinition({ formatVersion: stages.some(stage => stage.kind === 'minigame') ? 2 : 1, title: 'Closing', startNodeKey: 'one', nodes: [{ key: 'one', stages }], edges: [], ...more });

async function world(definition = game([quiz]), players = 2) {
  let now = Date.now(); const clock = () => new Date(now); const service = createGameService(prisma, undefined, clock); const f = await fixture(players, definition);
  const host = async (type: string, extra: Record<string, unknown> = {}) => service.execute(f.host, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, expectedRevision: (await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } })).revision, type, ...extra });
  const player = (index: number) => ({ role: 'player' as const, playerId: f.players[index]!.id });
  const stageRunId = (await host('session.start')).stageRunId!; const view = async () => (await readSessionView(prisma, player(0), f.sessionId, clock)).stage!;
  return { f, host, player, stageRunId, view, at: () => now, advance: (ms: number) => { now += ms; }, submit: (index: number, choice = 'canberra') => service.execute(player(index), answer(f.sessionId, stageRunId, choice)),
    sweep: () => closeExpiredStages(prisma, service, clock), reveal: () => revealDueStages(prisma, service, new Map(), clock()) };
}
afterAll(async () => { await db.close(); });

describe('between a game and its results', () => {
  it('says when a round closed and why, and gives nothing of the answer away', async () => {
    const w = await world(); expect((await w.view()).closing).toBeUndefined();
    await w.submit(0); await w.host('stage.close', { stageRunId: w.stageRunId }); const closed = w.at(); w.advance(5000);
    const stage = await w.view();
    // Without the setting nothing says when the result comes: the host decides.
    expect(stage.closing).toEqual({ at: new Date(closed).toISOString(), by: 'host' });
    expect(stage.reveal).toBeNull(); expect(JSON.stringify(stage)).not.toContain('correctChoiceKey');
    expect((await readSessionView(prisma, w.player(1), w.f.sessionId)).standings.every(row => row.amountMilli === '0')).toBe(true);
    await w.reveal(); expect((await w.view()).revealed).toBe(false);
    await w.host('stage.reveal', { stageRunId: w.stageRunId }); expect((await w.view()).closing).toBeUndefined();
  });
  it('knows the clock ran out, and that everybody was in', async () => {
    const late = await world(); await late.submit(0); late.advance(30_000); await late.sweep(); expect((await late.view()).closing?.by).toBe('time');
    const all = await world(); await all.submit(0); await all.submit(1); all.advance(4000); await all.sweep(); expect((await all.view()).closing?.by).toBe('all');
  });
  it('says a round without a right answer is a poll, and never that a quiz is not', async () => {
    const w = await world(game([{ ...quiz, scoring: { kind: 'none' } }])); await w.submit(0); await w.host('stage.close', { stageRunId: w.stageRunId }); expect((await w.view()).closing).toMatchObject({ poll: true });
    const known = await world(); await known.submit(0); await known.host('stage.close', { stageRunId: known.stageRunId }); expect((await known.view()).closing).not.toHaveProperty('poll');
  });
  it('starts again after the answers were reopened', async () => {
    const w = await world(game([quiz], { autoRevealSeconds: 3 })); await w.host('stage.close', { stageRunId: w.stageRunId }); w.advance(2000);
    await w.host('stage.reopen', { stageRunId: w.stageRunId, durationMs: null }); expect((await w.view()).closing).toBeUndefined();
    w.advance(60_000); await w.host('stage.close', { stageRunId: w.stageRunId });
    expect((await w.view()).closing).toEqual({ at: new Date(w.at()).toISOString(), by: 'host', nobody: true, revealMs: 3000 }); await w.reveal(); expect((await w.view()).revealed).toBe(false);
  });
  it('stands still while the room is paused', async () => {
    const w = await world(game([quiz], { autoRevealSeconds: 3 })); await w.host('stage.close', { stageRunId: w.stageRunId }); w.advance(2000);
    await w.host('session.pause'); expect((await w.view()).closing).toMatchObject({ heldMs: 2000 }); w.advance(60_000); await w.host('session.resume');
    expect((await w.view()).closing).toEqual({ at: new Date(w.at() - 2000).toISOString(), by: 'host', nobody: true, revealMs: 3000 });
    w.advance(900); await w.reveal(); expect((await w.view()).revealed).toBe(false); w.advance(200); await w.reveal(); expect((await w.view()).revealed).toBe(true);
  });
  it('waits when the host holds it, through a pause too, until the host goes on or reveals', async () => {
    const w = await world(game([quiz], { autoRevealSeconds: 3 })); await expect(w.host('stage.hold', { stageRunId: w.stageRunId, hold: true })).rejects.toMatchObject({ code: 'INVALID_STATE' });
    await w.host('stage.close', { stageRunId: w.stageRunId }); w.advance(1500); await w.host('stage.hold', { stageRunId: w.stageRunId, hold: true });
    w.advance(1000); await w.host('session.pause'); w.advance(1000); await w.host('session.resume'); w.advance(60_000); await w.reveal();
    expect(await w.view()).toMatchObject({ revealed: false, closing: { heldMs: 1500, wait: true } });
    await expect(w.host('stage.hold', { stageRunId: w.stageRunId, hold: true })).rejects.toMatchObject({ code: 'INVALID_STATE' });
    await w.host('stage.hold', { stageRunId: w.stageRunId, hold: false }); w.advance(1900); await w.reveal(); expect((await w.view()).revealed).toBe(false); w.advance(200); await w.reveal(); expect((await w.view()).revealed).toBe(true);
  });
  it.each([['a coin the host flips', coin], ['a challenge without its judgments', challenge]])('never says the result of %s comes by itself', async (_name, stage) => {
    const w = await world(game([stage], { autoRevealSeconds: 3 })); await w.host('stage.close', { stageRunId: w.stageRunId });
    const { closing } = await w.view(); expect(closing).toBeDefined(); expect(closing).not.toHaveProperty('revealMs'); w.advance(60_000); await w.reveal(); expect((await w.view()).revealed).toBe(false);
  });
  it('says so when nobody answered', async () => {
    const w = await world(); await w.host('stage.close', { stageRunId: w.stageRunId }); expect((await w.view()).closing).toMatchObject({ by: 'host', nobody: true });
    const played = await world(); await played.submit(0); await played.host('stage.close', { stageRunId: played.stageRunId }); expect((await played.view()).closing).not.toHaveProperty('nobody');
  });
});
