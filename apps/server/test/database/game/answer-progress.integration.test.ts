import { afterAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import type { SessionOwnProgress } from '@party/contracts';
import { readSessionView } from '../../../src/game/views.js';
import { parseDefinition } from '../../../src/game/definition.js';
import { preparedGame } from '../../../src/game/prepared-game.js';
import { builtInGames } from '../../../src/game/templates.js';
import { forgetRoom } from '../../../src/game/read-share.js';
import { createGameService } from '../../../src/game/service.js';
import { importDefinition } from '../../../src/authoring/import.js';
import { answer, db, fixture, hostCommand, prisma, service, start } from '../game-fixture.js';

afterAll(async () => { await db.close(); });

// What a phone that did not answer may be told instead of reading the room (game/answer-progress.ts): its whole view
// must then differ only in the revision, the server's time and the count with the faces of who is in.
const apart = (view: Awaited<ReturnType<typeof readSessionView>>) => {
  const { revision: _revision, serverTime: _time, stage, ...rest } = view;
  const { submittedCount: _count, answeredIds: _ids, ...stageRest } = (stage ?? {}) as Record<string, unknown>;
  return { ...rest, stage: stageRest };
};
const notices = (sessionId: string, revision: number) => prisma.outboxEvent.findMany({ where: { sessionId, revision, audience: 'PLAYER' } });

// Games that open with a question players answer alone.
// What a player answers on the scene their phone shows: a choice, order, text or number, a vote for someone else's
// entry, a guess at who wrote the card or whom the card is about, a player who is most likely to.
async function answerFor(playerId: string, sessionId: string, everyone: string[]) {
  const stage = (await readSessionView(prisma, { role: 'player', playerId }, sessionId)).stage;
  if (!stage || stage.status !== 'ACTIVE') return null;
  const others = everyone.filter(id => id !== playerId);
  if (stage.kind === 'vote') { const entry = (stage.ballot ?? []).find(item => !item.own); return entry ? { kind: 'vote', submissionId: entry.submissionId } : null; }
  if (stage.kind === 'mostlikely') return { kind: 'likely', playerId: others[0]! };
  if (stage.kind === 'whowrote') { const card = stage.whoWrote; const name = card?.candidates.find(id => id !== playerId); return card && !card.own && name ? { kind: 'author', playerId: name } : null; }
  if (stage.kind === 'aboutplayer') return stage.aboutPlayer && !stage.aboutPlayer.own ? { kind: 'pick', index: 0 } : null;
  const input = stage.kind === 'collect' ? stage.input as { kind?: string; options?: { key: string }[]; items?: { key: string }[] } | null : null;
  return input?.options?.length ? { kind: 'choice', choiceKey: input.options[0]!.key } : input?.kind === 'order' && input.items ? { kind: 'order', keys: input.items.map(item => item.key) }
    : input?.kind === 'text' ? { kind: 'text', text: `Canberra from ${playerId.slice(0, 4)}` } : input?.kind === 'number' ? { kind: 'number', value: 3 } : null;
}
// The scenes players answer by picking among each other's answers or each other: a vote, Who wrote this?, Quiz about a player, Most likely to.
const VOTES_AND_GUESSES = parseDefinition(importDefinition(JSON.stringify({ title: 'Votes and guesses', scenes: [
  { id: 'excuse', type: 'writing', question: 'Your best excuse', seconds: 60 },
  { id: 'vote', type: 'vote', question: 'The best excuse', votesOn: 'excuse', pointsPerVote: 5, seconds: 60 },
  { id: 'holiday', type: 'writing', question: 'Your dream holiday', seconds: 60 },
  { id: 'who', type: 'who-wrote-this', from: ['holiday'], seconds: 60 },
  { id: 'food', type: 'writing', question: 'Your favourite food', seconds: 60 },
  { id: 'about', type: 'quiz-about-players', from: ['food'], seconds: 60 },
  { id: 'likely', type: 'most-likely-to', statements: ['Forget their keys', 'Win this game'], seconds: 60 },
] })));
const QUIZZES = new Set(['timed-quiz', 'first-reliable-game', 'friday-night-chaos', 'votes and guesses']);
describe('an answer only the count changed for', () => {
  it('tells the other phones the count and faces, exactly what their whole view gained, and the answering phone to read', async () => {
    const f = await fixture(4);
    const stageRunId = await start(f);
    const [first, second] = f.players;
    const watcher = { role: 'player' as const, playerId: f.players[3]!.id };
    const before = await readSessionView(prisma, watcher, f.sessionId);
    const receipt = await service.execute({ role: 'player', playerId: first!.id }, answer(f.sessionId, stageRunId));
    const after = await readSessionView(prisma, watcher, f.sessionId);
    expect(apart(after)).toEqual(apart(before));
    const [notice] = await notices(f.sessionId, receipt.revision);
    expect(notice).toMatchObject({ type: 'session.progress', audienceKey: `progress:${first!.id}` });
    expect(notice!.payload).toEqual({ formatVersion: 1, type: 'session.progress', sessionId: f.sessionId, revision: receipt.revision, stageRunId,
      submittedCount: after.stage!.submittedCount, answeredIds: (after.stage as { answeredIds?: string[] }).answeredIds ?? [first!.id] });
    expect(after.stage!.submittedCount).toBe(1);
    // The answer itself is not in what the others are told.
    expect(JSON.stringify(notice!.payload)).not.toContain('canberra');

    const next = await service.execute({ role: 'player', playerId: second!.id }, answer(f.sessionId, stageRunId, 'sydney'));
    const [again] = await notices(f.sessionId, next.revision);
    expect(again).toMatchObject({ type: 'session.progress', payload: { submittedCount: 2, answeredIds: [first!.id, second!.id] } });
  });

  it('tells the answering phone its own answer with the count: its old view with that put in is its whole new view', async () => {
    const f = await fixture(3);
    const stageRunId = await start(f);
    const me = { role: 'player' as const, playerId: f.players[0]!.id };
    const before = await readSessionView(prisma, me, f.sessionId);
    let told: SessionOwnProgress | undefined;
    const command = answer(f.sessionId, stageRunId);
    const receipt = await service.execute(me, command, { ownProgress: progress => { told = progress; } });
    const after = await readSessionView(prisma, me, f.sessionId);
    expect(told).toMatchObject({ type: 'session.progress', revision: receipt.revision, stageRunId, submittedCount: 1 });
    // What use-room.ts does with it (room.own-progress).
    const patched = { ...before, revision: told!.revision, ownSubmission: told!.ownSubmission,
      stage: { ...before.stage!, submittedCount: told!.submittedCount, ...((before.stage as { answeredIds?: string[] }).answeredIds ? { answeredIds: told!.answeredIds } : {}) } };
    expect({ ...patched, serverTime: '' }).toEqual({ ...after, serverTime: '' });
    // A repeat of the same command is its first receipt: nothing is told again.
    told = undefined;
    await service.execute(me, command, { ownProgress: progress => { told = progress; } });
    expect(told).toBeUndefined();
  });

  it('tells the answering phone nothing when its answer changed more than the count (the last one in)', async () => {
    const f = await fixture(1);
    const stageRunId = await start(f);
    const me = { role: 'player' as const, playerId: f.players[0]!.id };
    let told: SessionOwnProgress | undefined;
    const receipt = await service.execute(me, answer(f.sessionId, stageRunId), { ownProgress: progress => { told = progress; } });
    const [notice] = await notices(f.sessionId, receipt.revision);
    if (notice!.type === 'session.changed') expect(told).toBeUndefined();
    else expect(told).toBeDefined();
  });

  it('sends the full notice whenever the answer changed more than the count (the last one in, a round that closes)', async () => {
    const f = await fixture(2);
    const stageRunId = await start(f);
    const watcher = { role: 'player' as const, playerId: f.players[1]!.id };
    for (const player of f.players) {
      const before = await readSessionView(prisma, watcher, f.sessionId);
      const receipt = await service.execute({ role: 'player', playerId: player.id }, answer(f.sessionId, stageRunId));
      const after = await readSessionView(prisma, watcher, f.sessionId);
      const [notice] = await notices(f.sessionId, receipt.revision);
      // Whichever notice went out, the count-only one may only have gone where nothing else changed.
      if (notice!.type === 'session.progress') expect(apart(after)).toEqual(apart(before));
      else expect(notice).toMatchObject({ type: 'session.changed', audienceKey: 'players' });
    }
    // With everyone in, the round goes to closing: that answer was the full notice.
    const last = await prisma.outboxEvent.findFirst({ where: { sessionId: f.sessionId, audience: 'PLAYER' }, orderBy: { revision: 'desc' } });
    const run = await prisma.stageRun.findUniqueOrThrow({ where: { id: stageRunId } });
    if (run.status !== 'ACTIVE' || run.deadlineAt) expect(last!.type).toBe('session.changed');
  });

  it('keeps the full notice for the host\'s commands', async () => {
    const f = await fixture(2);
    const stageRunId = await start(f);
    const rows = await prisma.outboxEvent.findMany({ where: { sessionId: f.sessionId, audience: 'PLAYER' } });
    expect(rows.every(row => row.type === 'session.changed')).toBe(true);
    expect(stageRunId).toBeTruthy();
  });

  it('takes the host\'s more time although answers came in meanwhile, and tells the phones only the new end', async () => {
    const timed = JSON.parse(JSON.stringify(preparedGame)) as { nodes: { stages: { durationMs: number | null }[] }[] };
    timed.nodes[0]!.stages[0]!.durationMs = 60_000;
    const f = await fixture(3, parseDefinition(timed));
    const stageRunId = await start(f);
    const seen = (await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } })).revision;
    for (const player of f.players.slice(0, 2)) await service.execute({ role: 'player', playerId: player.id }, answer(f.sessionId, stageRunId));
    const watcher = { role: 'player' as const, playerId: f.players[2]!.id };
    const before = await readSessionView(prisma, watcher, f.sessionId);
    // Two answers since the revision the host saw: the +10 s is taken, not refused.
    const receipt = await service.execute(f.host, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, expectedRevision: seen, type: 'stage.timer', stageRunId, change: { kind: 'add', ms: 10_000 } });
    const after = await readSessionView(prisma, watcher, f.sessionId);
    const { deadlineAt: _was, pausedRemainingMs: _p1, ...stageBefore } = before.stage as Record<string, unknown>;
    const { deadlineAt, pausedRemainingMs: _p2, ...stageAfter } = after.stage as Record<string, unknown>;
    expect({ ...apart({ ...after, stage: stageAfter as never }) }).toEqual(apart({ ...before, stage: stageBefore as never }));
    expect(Date.parse(String(deadlineAt)) - Date.parse(String(before.stage!.deadlineAt))).toBeGreaterThanOrEqual(9_000);
    const [notice] = await notices(f.sessionId, receipt.revision);
    expect(notice).toMatchObject({ type: 'session.clock', audienceKey: 'players', payload: { stageRunId, deadlineAt, revision: receipt.revision } });
  });

  it('still refuses the host\'s command when something other than answers came in meanwhile', async () => {
    const timed = JSON.parse(JSON.stringify(preparedGame)) as { nodes: { stages: { durationMs: number | null }[] }[] };
    timed.nodes[0]!.stages[0]!.durationMs = 60_000;
    const f = await fixture(2, parseDefinition(timed));
    const stageRunId = await start(f);
    const seen = (await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } })).revision;
    await hostCommand(f, 'stage.timer', { stageRunId, change: { kind: 'add', ms: 5_000 } });
    await expect(service.execute(f.host, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, expectedRevision: seen, type: 'stage.close', stageRunId }))
      .rejects.toMatchObject({ code: 'REVISION_CONFLICT' });
    // The last answer in starts the closing: not only the count changed, so the host's close is a new-revision retry.
    const last = await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } });
    for (const player of f.players) await service.execute({ role: 'player', playerId: player.id }, answer(f.sessionId, stageRunId)).catch(() => undefined);
    const [closing] = await notices(f.sessionId, (await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } })).revision);
    expect(closing!.type).toBe('session.changed');
    await expect(service.execute(f.host, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, expectedRevision: last.revision, type: 'stage.close', stageRunId }))
      .rejects.toMatchObject({ code: 'REVISION_CONFLICT' });
  });

  it('keeps commands the rule does not cover strict, even after only answers', async () => {
    const timed = JSON.parse(JSON.stringify(preparedGame)) as { nodes: { stages: { durationMs: number | null }[] }[] };
    timed.nodes[0]!.stages[0]!.durationMs = 60_000;
    const f = await fixture(3, parseDefinition(timed));
    const stageRunId = await start(f);
    const now = (await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } })).revision;
    await service.execute({ role: 'player', playerId: f.players[0]!.id }, answer(f.sessionId, stageRunId));
    await expect(service.execute(f.host, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, expectedRevision: now, type: 'session.pause' }))
      .rejects.toMatchObject({ code: 'REVISION_CONFLICT' });
  });

  // Every built-in game, through its first scenes: whenever an answer was told as the count only, every screen that did
  // not answer (host, shared screen, the other phones) gained exactly that, and the answering phone its count and answer.
  it.each([...builtInGames.map(game => [game.key, game.definition] as const), ['votes and guesses', VOTES_AND_GUESSES] as const])('tells every screen only what its whole view gained: %s', async (_key, definition) => {
    const f = await fixture(4, definition);
    type Reader = Parameters<typeof readSessionView>[1];
    const players = f.players.map(player => ({ role: 'player' as const, playerId: player.id }));
    const readers: Reader[] = [f.host, { role: 'display', sessionId: f.sessionId }, ...players];
    const read = async () => { forgetRoom(f.sessionId); const views = []; for (const reader of readers) views.push(await readSessionView(prisma, reader, f.sessionId)); return views; };
    const step = async (type: string, extra: Record<string, unknown> = {}) => {
      const session = await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } });
      return service.execute(f.host, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, expectedRevision: session.revision, type, ...extra }).then(() => true, () => false);
    };
    let told = 0; const toldIn = new Set<string>();
    await step('session.start');
    for (let scene = 0; scene < 16; scene++) {
      const run = await prisma.stageRun.findFirst({ where: { sessionId: f.sessionId }, orderBy: { number: 'desc' } });
      if (!run) break;
      const view = await readSessionView(prisma, players[0]!, f.sessionId);
      // Three of the four answer one by one (the last one in closes the round: the full notice), each what a player would.
      for (const [index, player] of players.slice(0, 3).entries()) {
        const value = await answerFor(player.playerId, f.sessionId, players.map(other => other.playerId));
        if (!value) continue;
        const before = await read();
        let own: SessionOwnProgress | undefined;
        const receipt = await service.execute(player, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type: 'submission.submit', stageRunId: run.id, value }, { ownProgress: progress => { own = progress; } }).catch(() => null);
        if (!receipt) break;
        const after = await read();
        const rows = await prisma.outboxEvent.findMany({ where: { sessionId: f.sessionId, revision: receipt.revision }, orderBy: { eventIndex: 'asc' } });
        const progress = rows.find(row => row.type === 'session.progress');
        if (!progress) { expect(own).toBeUndefined(); continue; }
        told++; toldIn.add(view.stage!.kind);
        // The host and the shared screen are told the count too, the same as the phones.
        expect(rows.map(row => row.type)).toEqual(['session.progress', 'session.progress', 'session.progress']);
        for (const [at, reader] of readers.entries()) {
          if (reader.role === 'player' && reader.playerId === player.playerId) {
            const was = before[at]!;
            const patched = { ...was, revision: own!.revision, ownSubmission: own!.ownSubmission,
              stage: { ...was.stage!, submittedCount: own!.submittedCount, ...((was.stage as { answeredIds?: string[] }).answeredIds ? { answeredIds: own!.answeredIds } : {}) } };
            expect({ ...patched, serverTime: '' }, `answering phone ${index}`).toEqual({ ...after[at]!, serverTime: '' });
          } else expect(apart(after[at]!), `${reader.role} after answer ${index}`).toEqual(apart(before[at]!));
        }
      }
      if (view.stage?.kind === 'teams') await step('teams.confirm', { stageRunId: run.id });
      await step('stage.close', { stageRunId: run.id });
      await step('stage.reveal', { stageRunId: run.id });
      if (!await step('stage.advance', { stageRunId: run.id })) break;
    }
    // Not every game opens with a question players answer alone; the quiz games do.
    if (QUIZZES.has(_key)) expect(told).toBeGreaterThan(0);
    if (definition === VOTES_AND_GUESSES) expect([...toldIn].sort()).toEqual(['aboutplayer', 'collect', 'mostlikely', 'vote', 'whowrote']);
  }, 180_000);
});

describe('a minigame result only the count changed for', () => {
  const ring = Array.from({ length: 100 }, (_, index) => { const angle = index / 99 * 2 * Math.PI; return [Math.round(500 + 300 * Math.cos(angle)), Math.round(500 + 300 * Math.sin(angle))]; }).flat();
  // Each game on the list (COUNTED_MINIGAMES), with a result it takes and how long after the start it comes.
  const cases: { game: string; settings?: Record<string, unknown>; after: number; value: Record<string, unknown> }[] = [
    { game: 'tap-race', settings: { seconds: 10 }, after: 13_000, value: { value: 50 } },
    { game: 'stop-clock', after: 9_000, value: { value: 5_000 } },
    { game: 'heads-or-tails', after: 4_000, value: { value: 1 } },
    { game: 'count-the-dots', settings: { viewSeconds: 5, count: { mode: 'exact', value: 50 } }, after: 5_000, value: { value: 48 } },
    { game: 'match-the-angle', after: 5_000, value: { value: 450 } },
    { game: 'cut-the-line', after: 6_500, value: { value: 50 } },
    { game: 'reaction', settings: { minWaitMs: 1000, maxWaitMs: 1000 }, after: 4_500, value: { value: 250 } },
    { game: 'perfect-circle', settings: { seconds: 10 }, after: 5_000, value: { value: 3, stroke: ring } },
    { game: 'where-in-the-world', settings: { answer: { kind: 'spot', at: { lat: 52.37, lon: 4.9 }, name: 'Amsterdam' } }, after: 5_000, value: { value: 0, pin: { lat: 52, lon: 5 } } },
  ];
  it('covers every game on the list', async () => {
    const { COUNTED_MINIGAMES } = await import('../../../src/game/answer-progress.js');
    expect(new Set(cases.map(item => item.game))).toEqual(COUNTED_MINIGAMES);
  });
  for (const item of cases) it(`${item.game}: tells the other phones and the screens the count and faces, exactly what their whole view gained`, async () => {
    let now = Date.now(); const clock = () => new Date(now); const run = createGameService(prisma, undefined, clock);
    const definition = parseDefinition({ formatVersion: 2, title: 'Minigame', startNodeKey: 'mini', edges: [],
      nodes: [{ key: 'mini', stages: [{ key: 'main', kind: 'minigame', prompt: 'Go!', durationMs: 30_000, ready: false, game: item.game, ...(item.settings ? { settings: item.settings } : {}) }] }] });
    const f = await fixture(3, definition);
    const revision = async () => (await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } })).revision;
    const stageRunId = (await run.execute(f.host, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, expectedRevision: await revision(), type: 'session.start' })).stageRunId!;
    now += item.after;
    const watchers = [{ role: 'player' as const, playerId: f.players[2]!.id }, f.host, { role: 'display' as const, sessionId: f.sessionId }];
    const before = await Promise.all(watchers.map(actor => readSessionView(prisma, actor, f.sessionId, clock)));
    let own = false;
    const receipt = await run.execute({ role: 'player', playerId: f.players[0]!.id }, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type: 'submission.submit', stageRunId, value: { kind: 'minigame', ...item.value } },
      { ownProgress: () => { own = true; } });
    forgetRoom(f.sessionId);
    const after = await Promise.all(watchers.map(actor => readSessionView(prisma, actor, f.sessionId, clock)));
    for (const [index, view] of after.entries()) { expect(apart(view)).toEqual(apart(before[index]!)); expect(view.stage!.submittedCount).toBe(1); }
    const [notice] = await notices(f.sessionId, receipt.revision);
    expect(notice).toMatchObject({ type: 'session.progress', payload: { submittedCount: 1, answeredIds: [f.players[0]!.id] } });
    // The answering phone reads its own result: before the reveal some games show it changed (count the dots, the map).
    expect(own).toBe(false);
  });
});
