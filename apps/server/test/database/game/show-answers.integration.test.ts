import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { parseDefinition } from '../../../src/game/definition.js';
import { readSessionView } from '../../../src/game/views.js';
import { db, fixture, hostCommand, prisma, service } from '../game-fixture.js';

afterAll(async () => { await db.close(); });
type World = Awaited<ReturnType<typeof fixture>>;
const writing = { key: 'jokes', stages: [{ key: 'main', kind: 'collect', prompt: 'Your best joke', durationMs: null, input: { kind: 'text', maxLength: 240 }, scoring: { kind: 'none' } }] };
const quiz = { key: 'quiz', stages: [{ key: 'main', kind: 'collect', prompt: 'Capital?', durationMs: null,
  input: { kind: 'choice', options: [{ key: 'canberra', label: 'Canberra' }, { key: 'sydney', label: 'Sydney' }] }, scoring: { kind: 'none' } }] };
const shown = (extra: object = {}) => ({ key: 'shown', stages: [{ key: 'main', kind: 'answers', prompt: 'Your answers', durationMs: null,
  sources: [{ nodeKey: 'jokes', stageKey: 'main' }, { nodeKey: 'quiz', stageKey: 'main' }], layout: 'one', names: 'host', ...extra }] });
const game = (nodes: { key: string; stages: object[] }[]) => parseDefinition({ formatVersion: 1, title: 'Answers', startNodeKey: nodes[0]!.key, nodes,
  edges: nodes.slice(1).map((node, index) => ({ key: `e${index}`, from: nodes[index]!.key, to: node.key })) });
const player = (f: World, index: number) => ({ role: 'player' as const, playerId: f.players[index]!.id });
const submit = (f: World, index: number, stageRunId: string, value: object) => service.execute(player(f, index), { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type: 'submission.submit', stageRunId, value });
const answers = async (f: World, index?: number) => (await readSessionView(prisma, index === undefined ? f.host : player(f, index), f.sessionId)).stage!.answers!;
const next = async (f: World, stageRunId: string) => { await hostCommand(f, 'stage.close', { stageRunId }).catch(() => undefined); await hostCommand(f, 'stage.reveal', { stageRunId }).catch(() => undefined); return (await hostCommand(f, 'stage.advance', { stageRunId })).stageRunId!; };

/** Three players write a joke and answer the quiz; the game moves on to the Show answers scene. */
async function played(extra: object = {}) {
  const f = await fixture(3, game([writing, quiz, shown(extra)]));
  const jokes = (await hostCommand(f, 'session.start')).stageRunId!;
  for (const [index, text] of ['Knock knock', 'A pun', 'Dad joke'].entries()) await submit(f, index, jokes, { kind: 'text', text });
  const capital = await next(f, jokes);
  await submit(f, 0, capital, { kind: 'choice', choiceKey: 'canberra' });
  return { f, scene: await next(f, capital) };
}

describe('Show answers', () => {
  it('refuses sources that come later or are not answers, and names on a round before its vote', () => {
    expect(() => game([shown(), writing, quiz])).toThrow('INVALID_DEFINITION');
    const intro = { key: 'intro', stages: [{ key: 'main', kind: 'info', title: 'Hi', prompt: 'Hi', durationMs: null }] };
    expect(() => game([writing, intro, shown({ sources: [{ nodeKey: 'intro', stageKey: 'main' }] })])).toThrow('INVALID_DEFINITION');
    expect(() => game([writing, quiz, shown({ sources: [{ nodeKey: 'jokes', stageKey: 'main' }, { nodeKey: 'jokes', stageKey: 'main' }] })])).toThrow('INVALID_DEFINITION');
    const vote = { key: 'vote', stages: [{ key: 'main', kind: 'vote', prompt: 'Funniest?', durationMs: null, source: { nodeKey: 'jokes', stageKey: 'main' }, awardPerVoteMilli: '1000' }] };
    expect(() => game([writing, quiz, shown(), vote])).toThrow('INVALID_DEFINITION');
    expect(() => game([writing, quiz, shown({ names: 'hidden' }), vote])).not.toThrow();
    expect(() => game([writing, quiz, vote, shown()])).not.toThrow();
  });

  it('shows the cards one at a time, names only when the host shows them, and lets the host skip one', async () => {
    const { f, scene } = await played();
    const host = await answers(f);
    expect(host.entries.map(entry => entry.content)).toEqual([{ kind: 'text', text: 'Knock knock' }, { kind: 'text', text: 'A pun' }, { kind: 'text', text: 'Dad joke' }, { kind: 'text', text: 'Canberra' }]);
    expect(host.entries[0]!.playerId).toBe(f.players[0]!.id);
    // Phones and the shared screen: only the card shown so far, without a name.
    expect(await answers(f, 1)).toEqual({ layout: 'one', names: 'host', index: 0, total: 4, entries: [{ submissionId: host.entries[0]!.submissionId, content: { kind: 'text', text: 'Knock knock' } }] });
    await hostCommand(f, 'answers.card', { stageRunId: scene, submissionId: host.entries[0]!.submissionId, named: true });
    expect((await answers(f, 1)).entries[0]!.playerId).toBe(f.players[0]!.id);
    // Skipping the card on show moves on; a skipped card cannot be shown and is gone from every other screen.
    await hostCommand(f, 'answers.show', { stageRunId: scene, index: 1 });
    await hostCommand(f, 'answers.card', { stageRunId: scene, submissionId: host.entries[1]!.submissionId, skipped: true });
    expect((await answers(f)).index).toBe(2);
    await expect(hostCommand(f, 'answers.show', { stageRunId: scene, index: 1 })).rejects.toThrow('INVALID_STATE');
    expect((await answers(f, 2)).entries.map(entry => entry.content)).toEqual([{ kind: 'text', text: 'Knock knock' }, { kind: 'text', text: 'Dad joke' }]);
    expect((await answers(f, 2)).total).toBe(3);
    // Players cannot steer it.
    const session = await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } });
    await expect(service.execute(player(f, 0), { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, expectedRevision: session.revision, type: 'answers.show', stageRunId: scene, index: 3 })).rejects.toThrow('FORBIDDEN');
  });

  it('shows every card at once with names, a quiz answer as its label', async () => {
    const { f } = await played({ layout: 'all', names: 'shown' });
    const phone = await answers(f, 2);
    expect(phone.entries).toHaveLength(4);
    expect(phone.entries.map(entry => entry.playerId)).toEqual([f.players[0]!.id, f.players[1]!.id, f.players[2]!.id, f.players[0]!.id]);
    // Naming per card belongs to the host's naming mode only.
    await expect(hostCommand(f, 'answers.card', { stageRunId: (await readSessionView(prisma, f.host, f.sessionId)).stage!.id, submissionId: phone.entries[0]!.submissionId, named: true })).rejects.toThrow('INVALID_STATE');
  });
});
