import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { readPlayedAnswers } from '../../../src/gallery/answers.js';
import { parseDefinition } from '../../../src/game/definition.js';
import { readSessionView } from '../../../src/game/views.js';
import { closeRoom } from '../../../src/rooms/close.js';
import { db, fixture, hostCommand, prisma, service } from '../game-fixture.js';

// Every answer of a played game as a table (My games → Played games → Answers).
afterAll(async () => { await db.close(); });

const game = (stages: object[]) => parseDefinition({ formatVersion: 1, title: 'Looking back', startNodeKey: 'n0',
  nodes: stages.map((stage, at) => ({ key: `n${at}`, stages: [{ key: 'main', durationMs: null, ...stage }] })),
  edges: stages.slice(1).map((_, at) => ({ key: `e${at}`, from: `n${at}`, to: `n${at + 1}` })) });
async function world(stages: object[]) {
  const f = await fixture(3, game(stages)); await hostCommand(f, 'session.start');
  const run = () => prisma.stageRun.findFirstOrThrow({ where: { sessionId: f.sessionId }, orderBy: { number: 'desc' } });
  const send = async (at: number, type: string, extra: Record<string, unknown>) => service.execute({ role: 'player', playerId: f.players[at]!.id },
    { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type, stageRunId: (await run()).id, ...extra });
  const say = (at: number, value: Record<string, unknown>) => send(at, 'submission.submit', { value });
  const next = async () => { const stageRunId = (await run()).id; for (const type of ['stage.close', 'stage.reveal', 'stage.advance']) await hostCommand(f, type, { stageRunId }); };
  const over = async () => { await prisma.$transaction(tx => closeRoom(tx, f.sessionId)); const read = await readPlayedAnswers(prisma, f.sessionId);
    // The fixture's players join in the same moment, in any order.
    return { ...read, rows: read.rows.toSorted((a, b) => a.name.localeCompare(b.name)) }; };
  return { f, run, send, say, next, over };
}

describe('the answers of a played game', () => {
  it('writes every kind of answer in words, with a column per question and who gave it', async () => {
    const w = await world([
      { kind: 'collect', prompt: 'Capital of Australia?', input: { kind: 'choice', options: [{ key: 'a', label: 'Sydney' }, { key: 'b', label: 'Canberra' }] }, scoring: { kind: 'correct-choice', correctChoiceKey: 'b', awardMilli: '1000' } },
      { kind: 'collect', prompt: 'Oldest first', input: { kind: 'order', items: [{ key: 'x', label: 'Rome' }, { key: 'y', label: 'Paris' }] }, scoring: { kind: 'none' } },
      { kind: 'collect', prompt: 'How tall?', input: { kind: 'number', min: 0, max: 500, unit: 'm' }, scoring: { kind: 'closest-number', answer: 330, awardMilli: '1000' } },
      { kind: 'collect', prompt: 'Best excuse?', input: { kind: 'text', maxLength: 200 }, scoring: { kind: 'none' } },
      { kind: 'mostlikely', prompt: 'Most likely to', statements: ['forget their keys'], sources: [], awardMilli: '0' },
    ]);
    await expect(readPlayedAnswers(prisma, w.f.sessionId)).rejects.toMatchObject({ code: 'INVALID_STATE' });
    await w.say(0, { kind: 'choice', choiceKey: 'b' }); await w.say(1, { kind: 'choice', choiceKey: 'a' }); await w.next();
    await w.say(0, { kind: 'order', keys: ['y', 'x'] }); await w.next();
    await w.say(1, { kind: 'number', value: 300 }); await w.next();
    await w.say(0, { kind: 'text', text: 'The dog ate it' }); await w.next();
    await w.say(1, { kind: 'likely', playerId: w.f.players[0]!.id });
    const answers = await w.over();
    expect(answers.questions).toEqual(['Capital of Australia?', 'Oldest first', 'How tall?', 'Best excuse?', 'Most likely to: forget their keys']);
    // Player 3 answered nothing and has no row.
    expect(answers.rows).toEqual([{ name: 'Player 1', answers: ['Canberra', 'Paris > Rome', null, 'The dog ate it', null] }, { name: 'Player 2', answers: ['Sydney', null, '300 m', null, 'Player 1'] }]);
  });

  it('keeps what everybody answered on a quiz board after the next question opened, and shows it to nobody while playing', async () => {
    const w = await world([{ kind: 'quizboard', prompt: 'Board', board: { answering: 'everybody', rows: [{ right: 100 }],
      categories: [{ name: 'Animals', squares: [{ question: 'Three hearts?', answer: 'Octopus' }] }, { name: 'Food', squares: [{ question: 'Sushi is rolled in?', answer: 'Nori' }] }] } }]);
    const play = async (turn: number, category: number, given: string[]) => {
      const stageRunId = (await w.run()).id; const host = (type: string, extra: object) => service.execute(w.f.host, { formatVersion: 1, commandId: randomUUID(), sessionId: w.f.sessionId, type, stageRunId, ...extra });
      await host('quizBoard.pickFor', { after: turn - 1, place: { category, row: 0 } }); await host('quizBoard.open', { turn });
      for (const [at, text] of given.entries()) await w.send(at, 'quizBoard.answer', { turn, answer: { text } });
      return host;
    };
    const host = await play(1, 0, ['Squid-guess', 'Octopus', 'Whale']);
    const other = JSON.stringify(await readSessionView(prisma, { role: 'player', playerId: w.f.players[1]!.id }, w.f.sessionId));
    expect(other).not.toContain('Squid-guess'); expect(other).not.toContain('quizBoardAnswers');
    await host('quizBoard.step', { turn: 1, from: 'check' }); await host('quizBoard.next', { turn: 1 });
    // The second question stops halfway: what came in is kept too.
    await play(2, 1, ['Rice']);
    const answers = await w.over();
    expect(answers.questions).toEqual(['Animals: Three hearts?', 'Food: Sushi is rolled in?']);
    expect(answers.rows.map(row => row.answers)).toEqual([['Squid-guess', 'Rice'], ['Octopus', null], ['Whale', null]]);
  });
});
