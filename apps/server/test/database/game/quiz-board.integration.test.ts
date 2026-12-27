import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { parseDefinition } from '../../../src/game/definition.js';
import { createGameService } from '../../../src/game/service.js';
import { closeExpiredStages } from '../../../src/game/timing.js';
import { readSessionView } from '../../../src/game/views.js';
import { boardFile } from '../../../src/game/quiz-board/media.js';
import { quizBoardPush } from '../../../src/game/quiz-board/push.js';
import { QuizBoardPushSchema } from '@party/contracts';
import { db, fixture, prisma } from '../game-fixture.js';

// Quiz board on the server (canvas page 70, step 11.10 part 1).
afterAll(async () => { await db.close(); });

const OCTOPUS = 'Octopus-secret'; const NORI = 'Nori-secret'; const COMING = 'What is sushi rolled in?';
const definition = (stage: Record<string, unknown> = {}, game: Record<string, unknown> = {}) => parseDefinition({ formatVersion: 2, title: 'Board', startNodeKey: 'a', edges: [], nodes: [{ key: 'a', stages: [{
  key: 'main', kind: 'quizboard', prompt: 'Quiz board', durationMs: null, board: { rows: [{ right: 100 }, { right: 300, wrong: 200 }], categories: [
    { name: 'Animals', squares: [{ question: 'Which animal has three hearts?', answer: OCTOPUS }, null] }, { name: 'Food', squares: [null, { question: COMING, answer: NORI }] }] }, ...stage }] }], ...game });
const ANIMALS = { category: 0, row: 0 }; const FOOD = { category: 1, row: 1 };
const TWO_TEAMS = { teams: { split: { kind: 'count', teams: 2 }, formation: 'random' } };

async function world(players: number, game = definition()) {
  let now = Date.now(); const clock = () => new Date(now);
  let service = createGameService(prisma, undefined, clock); const f = await fixture(players, game);
  const ids = f.players.map(player => player.id);
  const run = () => prisma.stageRun.findFirstOrThrow({ where: { sessionId: f.sessionId }, orderBy: { number: 'desc' } });
  const host = async (type: string, extra: Record<string, unknown> = {}) => {
    const { revision } = await prisma.gameSession.findUniqueOrThrow({ where: { id: f.sessionId } });
    const own = type.startsWith('quizBoard.') ? {} : { expectedRevision: revision };
    return service.execute(f.host, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, ...own, type, ...(type.startsWith('session.') ? {} : { stageRunId: (await run()).id }), ...extra });
  };
  const send = async (playerId: string, type: string, extra: Record<string, unknown> = {}) =>
    service.execute({ role: 'player', playerId }, { formatVersion: 1, commandId: randomUUID(), sessionId: f.sessionId, type, stageRunId: (await run()).id, ...extra });
  const see = (actor: Parameters<typeof readSessionView>[1]) => readSessionView(prisma, actor, f.sessionId, clock);
  const board = async (actor: Parameters<typeof readSessionView>[1] = f.host) => (await see(actor)).stage!.quizBoard!;
  const totals = async () => { const { standings } = await see(f.host); return ids.map(id => Number(standings.find(row => row.playerId === id)?.amountMilli ?? 0) / 1000); };
  const open = async (place = ANIMALS) => { await host('quizBoard.pickFor', { after: (await board()).turn, place }); const { turn } = await board(); await host('quizBoard.open', { turn }); return turn; };
  return { f, ids, host, send, see, board, totals, open, run, clock, now: () => now, advance: (ms: number) => { now += ms; }, sweep: () => closeExpiredStages(prisma, service, clock),
    restart: () => { service = createGameService(prisma, undefined, clock); } };
}
const started = async (players: number, game = definition()) => { const w = await world(players, game); await w.host('session.start'); return w; };

describe('quiz board: a whole board', () => {
  it('plays from the first pick to the result, with scores that show while it is played and go below zero', async () => {
    const w = await started(3); const [mila, sam, noor] = w.ids as [string, string, string];
    const start = await w.board();
    expect(start).toMatchObject({ phase: 'board', turn: 0, question: null }); expect(w.ids).toContain(start.picker);
    expect(start.squares).toEqual([{ ...ANIMALS, state: 'free' }, { ...FOOD, state: 'free' }]);
    const other = w.ids.find(id => id !== start.picker)!;
    await expect(w.send(other, 'quizBoard.pick', { after: 0, place: ANIMALS })).rejects.toMatchObject({ code: 'INELIGIBLE' });
    await w.send(start.picker!, 'quizBoard.pick', { after: 0, place: ANIMALS });
    await w.host('quizBoard.open', { turn: 1 });
    await w.send(noor, 'quizBoard.buzz', { turn: 1 }); await w.host('quizBoard.judge', { turn: 1, playerId: noor, right: false });
    expect(await w.totals()).toEqual([0, 0, -100]);
    await expect(w.send(noor, 'quizBoard.buzz', { turn: 1 })).rejects.toMatchObject({ code: 'INELIGIBLE' });
    await w.send(sam, 'quizBoard.buzz', { turn: 1 }); await w.host('quizBoard.judge', { turn: 1, playerId: sam, right: true });
    expect(await w.board()).toMatchObject({ phase: 'shown', picker: sam, question: { answer: OCTOPUS, judged: { playerId: sam, right: true, points: 100 } } });
    await w.host('quizBoard.next', { turn: 1 });
    expect((await w.board()).squares[0]).toEqual({ ...ANIMALS, state: 'won', seat: sam, playerId: sam });
    await w.open(FOOD); await w.send(mila, 'quizBoard.buzz', { turn: 2 }); await w.host('quizBoard.judge', { turn: 2, playerId: mila, right: false });
    await w.host('quizBoard.show', { turn: 2 }); expect((await w.board()).picker).toBe(sam);
    await w.host('quizBoard.next', { turn: 2 });
    const { stage } = await w.see(w.f.host);
    expect(stage).toMatchObject({ status: 'CLOSED', revealed: true, quizBoard: { phase: 'end' } });
    expect(await w.totals()).toEqual([-200, 100, -100]);
    await w.host('stage.advance'); expect((await w.see(w.f.host)).status).toBe('FINISHED');
  });

  it('ends early from the middle of a question, keeping the points; the last decision can still change', async () => {
    const w = await started(2); const [mila] = w.ids as [string, string];
    await w.open(); await w.send(mila, 'quizBoard.buzz', { turn: 1 }); await w.host('quizBoard.judge', { turn: 1, playerId: mila, right: false });
    await w.host('stage.close');
    expect((await w.see(w.f.host)).stage).toMatchObject({ status: 'CLOSED', revealed: true, quizBoard: { phase: 'end', question: null } });
    expect(await w.totals()).toEqual([-100, 0]);
    await w.host('quizBoard.change', { turn: 1, playerId: mila, right: true });
    expect(await w.totals()).toEqual([100, 0]);
    await expect(w.host('quizBoard.pickFor', { after: 1, place: FOOD })).rejects.toMatchObject({ code: 'INVALID_STATE' });
  });
});

describe('quiz board: buzzing', () => {
  it('gives one of many buzzes in the same moment the question, and a repeated one changes nothing', async () => {
    const w = await started(8); await w.open(); const stageRunId = (await w.run()).id;
    const service = createGameService(prisma, undefined, w.clock);
    const buzz = (playerId: string, commandId: string) => service.execute({ role: 'player', playerId }, { formatVersion: 1, commandId, sessionId: w.f.sessionId, type: 'quizBoard.buzz', stageRunId, turn: 1 });
    const sent = w.ids.map(id => ({ id, commandId: randomUUID() }));
    const results = await Promise.allSettled(sent.map(entry => buzz(entry.id, entry.commandId)));
    const winners = sent.filter((_, index) => results[index]!.status === 'fulfilled');
    expect(winners).toHaveLength(1);
    expect((await w.board()).question!.buzz).toEqual({ playerId: winners[0]!.id, seat: winners[0]!.id });
    const before = (await w.see(w.f.host)).revision;
    await buzz(winners[0]!.id, winners[0]!.commandId);
    expect((await w.see(w.f.host)).revision).toBe(before);
  });

  it('locks a phone that tapped too early, without getting in the way of the host', async () => {
    const w = await started(2); const [mila, sam] = w.ids as [string, string];
    await w.host('quizBoard.pickFor', { after: 0, place: ANIMALS });
    await w.send(mila, 'quizBoard.buzz', { turn: 1 });
    await w.host('quizBoard.open', { turn: 1 });
    const own = (await w.board({ role: 'player', playerId: mila })).mine!;
    expect(own).toMatchObject({ early: true, lockedUntil: new Date(w.now() + 500).toISOString() });
    expect((await w.board({ role: 'player', playerId: sam })).mine).toEqual({ seat: sam, early: false });
    await w.send(mila, 'quizBoard.buzz', { turn: 1 }); expect((await w.board()).phase).toBe('open');
    w.advance(500); await w.send(mila, 'quizBoard.buzz', { turn: 1 }); expect((await w.board()).question!.buzz!.playerId).toBe(mila);
  });

  it('refuses a player who left, a late buzz after the answer, and a player doing the host’s work', async () => {
    const w = await started(3); const [mila, sam, noor] = w.ids as [string, string, string]; await w.open();
    await prisma.sessionPlayer.update({ where: { id: noor }, data: { leftAt: new Date() } });
    await expect(w.send(noor, 'quizBoard.buzz', { turn: 1 })).rejects.toThrow();
    await expect(w.send(mila, 'quizBoard.show', { turn: 1 })).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(w.host('quizBoard.buzz', { turn: 1 })).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await w.host('quizBoard.show', { turn: 1 });
    await expect(w.send(sam, 'quizBoard.buzz', { turn: 1 })).rejects.toMatchObject({ code: 'INVALID_STATE' });
  });

  it('lets somebody who joins halfway buzz, and lets the host go on when the picker or the one who answers is gone', async () => {
    const w = await started(2); const { picker } = await w.board();
    await prisma.sessionPlayer.update({ where: { id: picker! }, data: { leftAt: new Date() } });
    const late = await prisma.sessionPlayer.create({ data: { sessionId: w.f.sessionId, displayName: 'Late' } });
    await w.open(); await w.send(late.id, 'quizBoard.buzz', { turn: 1 });
    await prisma.sessionPlayer.update({ where: { id: late.id }, data: { leftAt: new Date() } });
    await w.host('quizBoard.judge', { turn: 1, playerId: late.id, right: false });
    const stayed = w.ids.find(id => id !== picker)!;
    expect((await w.board()).question!.nobodyLeft).toBe(false);
    await w.send(stayed, 'quizBoard.buzz', { turn: 1 }); await w.host('quizBoard.judge', { turn: 1, playerId: stayed, right: false });
    expect((await w.board()).question!.nobodyLeft).toBe(true);
  });
});

describe('quiz board: the host changes things', () => {
  it('right to wrong and back is written as entries in the points history, never by changing one', async () => {
    const w = await started(2); const [mila, sam] = w.ids as [string, string]; const first = (await w.board()).picker;
    await w.open(); await w.send(sam, 'quizBoard.buzz', { turn: 1 }); await w.host('quizBoard.judge', { turn: 1, playerId: sam, right: true });
    expect((await w.board()).host!.change).toEqual({ turn: 1, playerId: sam, right: true });
    await w.host('quizBoard.next', { turn: 1 });
    await w.host('quizBoard.change', { turn: 1, playerId: sam, right: false });
    expect(await w.totals()).toEqual([0, -100]);
    expect(await w.board()).toMatchObject({ picker: first, squares: [{ ...ANIMALS, state: 'nobody' }, { state: 'free' }] });
    await w.host('quizBoard.change', { turn: 1, playerId: sam, right: true });
    expect(await w.totals()).toEqual([0, 100]);
    const history = await prisma.scoreEntry.findMany({ where: { sessionId: w.f.sessionId }, select: { kind: true, amountMilli: true, recipientPlayerId: true } });
    expect(history.map(entry => `${entry.kind} ${entry.amountMilli}`).sort()).toEqual(['AWARD -100000', 'AWARD 100000', 'AWARD 100000', 'REVERSAL -100000', 'REVERSAL 100000']);
    expect(history.every(entry => entry.recipientPlayerId === sam && entry.recipientPlayerId !== mila)).toBe(true);
  });

  it('back to the board gives the square back and undoes its points; the square can then be played again', async () => {
    const w = await started(2); const [mila, sam] = w.ids as [string, string];
    await w.open(); await w.send(mila, 'quizBoard.buzz', { turn: 1 }); await w.host('quizBoard.judge', { turn: 1, playerId: mila, right: false });
    await w.host('quizBoard.back', { turn: 1 });
    expect(await w.totals()).toEqual([0, 0]); expect((await w.board()).squares[0]!.state).toBe('free');
    expect(await w.open()).toBe(2); await w.send(sam, 'quizBoard.buzz', { turn: 2 }); await w.host('quizBoard.judge', { turn: 2, playerId: sam, right: true });
    expect(await w.totals()).toEqual([0, 100]);
  });
});

describe('quiz board: time, pause and restart', () => {
  it('does nothing by itself when the time to answer is up, and has no timer that could close the scene', async () => {
    const w = await started(2); const [mila] = w.ids as [string, string];
    await w.open(); await w.send(mila, 'quizBoard.buzz', { turn: 1 });
    expect((await w.board()).question!.clock).toEqual({ until: new Date(w.now() + 5000).toISOString() });
    w.advance(3_600_000); await w.sweep();
    expect((await w.board()).phase).toBe('answer');
    await w.host('quizBoard.more', { turn: 1 }); expect((await w.board()).question!.clock).toEqual({ until: new Date(w.now() + 5000).toISOString() });
    await expect(w.host('stage.timer', { change: { kind: 'set', ms: 5000 } })).rejects.toMatchObject({ code: 'INVALID_STATE' });
  });

  it('goes on after a pause and a restart in the middle of a question exactly where it was', async () => {
    const w = await started(3); const [mila, sam] = w.ids as [string, string, string];
    await w.open(); await w.send(mila, 'quizBoard.buzz', { turn: 1 }); await w.host('quizBoard.judge', { turn: 1, playerId: mila, right: false });
    await w.send(sam, 'quizBoard.buzz', { turn: 1 }); w.advance(2000);
    const before = await w.board();
    await w.host('session.pause'); w.restart(); w.advance(600_000);
    expect((await w.board()).question!.clock).toEqual({ leftMs: 3000 });
    await w.host('session.resume');
    const after = await w.board();
    expect(after.question!.clock).toEqual({ until: new Date(w.now() + 3000).toISOString() });
    expect({ ...after, question: { ...after.question, clock: null } }).toEqual({ ...before, question: { ...before.question, clock: null } });
  });
});

describe('quiz board: what each screen receives', () => {
  it('never sends players or the shared screen an answer or a coming question early', async () => {
    const w = await started(2); const [mila, sam] = w.ids as [string, string];
    const others = [{ role: 'player', playerId: mila }, { role: 'player', playerId: sam }] as Parameters<typeof readSessionView>[1][];
    const screen = { role: 'display' as const, sessionId: w.f.sessionId };
    const hidden = async (...secrets: string[]) => { for (const actor of [...others, screen]) { const text = JSON.stringify(await w.see(actor)); for (const secret of secrets) expect(text).not.toContain(secret); } };
    await hidden(OCTOPUS, NORI, COMING, 'three hearts');
    await w.open(); await hidden(OCTOPUS, NORI, COMING);
    expect((await w.board()).host!.answer).toBe(OCTOPUS);
    await w.send(mila, 'quizBoard.buzz', { turn: 1 }); await hidden(OCTOPUS, NORI, COMING);
    await w.host('quizBoard.judge', { turn: 1, playerId: mila, right: false }); await hidden(OCTOPUS, NORI, COMING);
    await w.host('quizBoard.show', { turn: 1 }); await hidden(NORI, COMING);
    for (const actor of [...others, screen]) { const view = await w.board(actor); expect(view.question!.answer).toBe(OCTOPUS); expect(view.host).toBeUndefined(); }
    await w.host('quizBoard.next', { turn: 1 }); await hidden(OCTOPUS, NORI, COMING);
  });
});

describe('quiz board: teams', () => {
  it('buzzes, scores, is out and picks as a team', async () => {
    const w = await started(4, definition({ play: { kind: 'teams', lineup: { kind: 'game' }, answers: 'everyone', points: 'team' } }, TWO_TEAMS));
    await w.host('teams.confirm');
    const rows = await prisma.teamMember.findMany({ where: { lineupId: (await w.run()).lineupId! } });
    const teams = [...new Set(rows.map(row => row.teamId))]; const members = (teamId: string) => rows.filter(row => row.teamId === teamId).map(row => row.playerId);
    const { picker, teams: inTeams } = await w.board(); expect(inTeams).toBe(true); expect(teams).toContain(picker);
    const second = teams.find(id => id !== picker)!;
    await expect(w.send(members(second)[0]!, 'quizBoard.pick', { after: 0, place: ANIMALS })).rejects.toMatchObject({ code: 'INELIGIBLE' });
    // Anybody of the team may tap; the first tap counts.
    await w.send(members(picker!)[1]!, 'quizBoard.pick', { after: 0, place: ANIMALS });
    await expect(w.send(members(picker!)[0]!, 'quizBoard.pick', { after: 0, place: FOOD })).rejects.toMatchObject({ code: 'INVALID_STATE' });
    await w.host('quizBoard.open', { turn: 1 });
    const [first, mate] = members(picker!) as [string, string];
    await w.send(first, 'quizBoard.buzz', { turn: 1 }); await w.host('quizBoard.judge', { turn: 1, playerId: first, right: false });
    await expect(w.send(mate, 'quizBoard.buzz', { turn: 1 })).rejects.toMatchObject({ code: 'INELIGIBLE' });
    await w.send(members(second)[0]!, 'quizBoard.buzz', { turn: 1 }); await w.host('quizBoard.judge', { turn: 1, playerId: members(second)[0]!, right: true });
    const view = await w.see(w.f.host); const total = (teamId: string) => view.teamStandings!.find(row => row.teamId === teamId)!.amountMilli;
    expect([total(picker!), total(second)]).toEqual(['-100000', '100000']);
    expect((await w.board()).picker).toBe(second);
  });
});

describe('quiz board: the word sent ahead to every screen', () => {
  it('says that the buzzers are open and who was first, never the question or the answer, and nothing once the answer is shown', async () => {
    const w = await started(2); const [mila] = w.ids as [string]; const word = async () => quizBoardPush(prisma, (await w.run()).id, 9);
    expect(await word()).toBeNull();
    const turn = await w.open(); expect(QuizBoardPushSchema.parse(await word())).toMatchObject({ phase: 'open', turn, buzz: null, clock: null });
    await w.send(mila, 'quizBoard.buzz', { turn }); const first = QuizBoardPushSchema.parse(await word()); expect(first).toMatchObject({ phase: 'answer', buzz: { playerId: mila } });
    expect(JSON.stringify(first)).not.toMatch(/secret|sushi|heart/i);
    await w.host('quizBoard.judge', { turn, playerId: mila, right: true }); expect(await word()).toBeNull();
  });
});

const EVERYBODY = { rows: [{ right: 100 }, { right: 300, wrong: 200 }], answering: 'everybody', categories: [
  { name: 'Animals', squares: [{ question: 'Which animal has three hearts?', answer: OCTOPUS, wrong: ['Squid-choice', 'Whale-choice'] }] }, { name: 'Food', squares: [null, { question: COMING, answer: NORI }] }] };
const LAST = { category: 'Space', question: 'Which planet is the biggest?', answer: 'Jupiter-secret' };

describe('quiz board: everybody answers', () => {
  it('chooses and types, marks what looks right, and gives the points once the host says so', async () => {
    const w = await started(3, definition({ board: EVERYBODY })); const [mila, sam, noor] = w.ids as [string, string, string];
    const turn = await w.open(); const player = (playerId: string) => ({ role: 'player' as const, playerId });
    const { choices } = (await w.board(player(mila))).question!; expect([...choices!].sort()).toEqual([OCTOPUS, 'Squid-choice', 'Whale-choice'].sort());
    const right = choices!.indexOf(OCTOPUS); const wrong = choices!.indexOf('Squid-choice');
    await expect(w.send(mila, 'quizBoard.buzz', { turn })).rejects.toMatchObject({ code: 'INVALID_STATE' });
    await expect(w.send(mila, 'quizBoard.answer', { turn, answer: { choice: 3 } })).rejects.toMatchObject({ code: 'INVALID_COMMAND' });
    await w.send(sam, 'quizBoard.answer', { turn, answer: { choice: right } }); await w.send(mila, 'quizBoard.answer', { turn, answer: { choice: wrong } });
    // What the others chose stays on the server.
    const seen = await w.board(player(noor)); expect(seen.question).toMatchObject({ answered: [sam, mila] }); expect(seen.question!.results).toBeUndefined(); expect(seen.question!.rightChoice).toBeUndefined(); expect(seen.host).toBeUndefined();
    await w.host('quizBoard.step', { turn, from: 'everybody' });
    expect((await w.board()).host!.answers).toEqual([{ playerId: sam, seat: sam, text: OCTOPUS, right: true }, { playerId: mila, seat: mila, text: 'Squid-choice', right: false }]);
    await w.host('quizBoard.step', { turn, from: 'check' }); await expect(w.host('quizBoard.step', { turn, from: 'check' })).rejects.toMatchObject({ code: 'INVALID_STATE' });
    expect(await w.totals()).toEqual([-100, 100, 0]); expect(await w.board(player(noor))).toMatchObject({ picker: sam, question: { rightChoice: right, results: [{ playerId: sam, points: 100 }, { playerId: mila, points: -100 }] } });
    await w.host('quizBoard.recheck', { turn }); expect(await w.totals()).toEqual([0, 0, 0]);
    await w.host('quizBoard.judge', { turn, playerId: mila, right: true }); await w.host('quizBoard.step', { turn, from: 'check' }); expect(await w.totals()).toEqual([100, 100, 0]);
    await w.host('quizBoard.next', { turn }); const second = await w.open(FOOD); expect((await w.board()).question!.choices).toBeUndefined();
    for (const [id, text] of [[mila, 'the nori secret'], [sam, 'Rice'], [noor, 'Seaweed']] as const) await w.send(id, 'quizBoard.answer', { turn: second, answer: { text } });
    expect(await w.board()).toMatchObject({ phase: 'check', host: { answers: [{ right: true }, { right: false }, { right: false }] } });
  });
});

describe('quiz board: the last question', () => {
  it('bets, writes and opens one by one, without anything of the others leaving the server early', async () => {
    const w = await started(2, definition({ board: { ...EVERYBODY, answering: 'buzz', last: LAST } })); const [mila, sam] = w.ids as [string, string];
    const others = [{ role: 'player' as const, playerId: sam }, { role: 'display' as const, sessionId: w.f.sessionId }];
    const hidden = async (...secrets: string[]) => { for (const actor of others) { const text = JSON.stringify(await w.see(actor)); for (const secret of secrets) expect(text).not.toContain(secret); } };
    await w.open(); await w.send(mila, 'quizBoard.buzz', { turn: 1 }); await w.host('quizBoard.judge', { turn: 1, playerId: mila, right: true }); await hidden('Space', 'biggest', 'Jupiter');
    // Ending the board early brings the last question; the scene goes on.
    await w.host('stage.close'); const turn = 2; expect((await w.see(w.f.host)).stage).toMatchObject({ status: 'ACTIVE', quizBoard: { phase: 'bet', turn, last: { category: 'Space' } } }); await hidden('biggest', 'Jupiter');
    expect((await w.board({ role: 'player', playerId: mila })).mine!.most).toBe(100); expect((await w.board({ role: 'player', playerId: sam })).mine!.most).toBe(100);
    await expect(w.send(mila, 'quizBoard.bet', { turn, amount: 101 })).rejects.toMatchObject({ code: 'INVALID_COMMAND' });
    await w.send(mila, 'quizBoard.bet', { turn, amount: 73 }); expect((await w.board(others[0]!)).last!.seats).toEqual([{ seat: mila, playerId: mila, bet: true, wrote: false }]);
    await w.host('quizBoard.step', { turn, from: 'bet' }); await hidden('Jupiter', ':73');
    await w.send(mila, 'quizBoard.answer', { turn, answer: { text: 'Saturn-mila' } }); await w.send(sam, 'quizBoard.answer', { turn, answer: { text: 'jupiter-secret' } }); await hidden('Saturn-mila', 'Jupiter');
    await w.host('quizBoard.step', { turn, from: 'write' }); await hidden('Saturn-mila', 'Jupiter', ':73');
    expect((await w.board()).host!.answers).toEqual([{ playerId: sam, seat: sam, text: 'jupiter-secret', bet: 0, right: true }, { playerId: mila, seat: mila, text: 'Saturn-mila', bet: 73, right: false }]);
    await w.host('quizBoard.judge', { turn, playerId: sam, right: false }); await hidden('Jupiter-secret');
    await w.host('quizBoard.step', { turn, from: 'reveal', at: 0 }); await w.host('quizBoard.judge', { turn, playerId: mila, right: false });
    expect((await w.board(others[0]!)).last!).toMatchObject({ answer: 'Jupiter-secret', seats: [{ opened: { points: 0 } }, { opened: { text: 'Saturn-mila', points: -73 } }] }); expect(await w.totals()).toEqual([27, 0]);
    await w.host('quizBoard.step', { turn, from: 'reveal', at: 1 }); expect((await w.see(w.f.host)).stage).toMatchObject({ status: 'CLOSED', revealed: true, quizBoard: { phase: 'end' } });
    await w.host('quizBoard.change', { turn, playerId: mila, right: true }); expect(await w.totals()).toEqual([173, 0]);
  });
  it('is one bet and one answer per team', async () => {
    const w = await started(4, definition({ board: { ...EVERYBODY, last: LAST }, play: { kind: 'teams', lineup: { kind: 'game' }, answers: 'everyone', points: 'team' } }, TWO_TEAMS)); await w.host('teams.confirm');
    const rows = await prisma.teamMember.findMany({ where: { lineupId: (await w.run()).lineupId! } }); const [first, mate] = rows.filter(row => row.teamId === rows[0]!.teamId).map(row => row.playerId) as [string, string];
    await w.host('stage.close'); await w.send(first, 'quizBoard.bet', { turn: 1, amount: 100 }); await expect(w.send(mate, 'quizBoard.bet', { turn: 1, amount: 5 })).rejects.toMatchObject({ code: 'INVALID_STATE' });
    expect((await w.board({ role: 'player', playerId: mate })).mine!.bet).toBe(100);
    await w.host('quizBoard.step', { turn: 1, from: 'bet' }); await w.send(mate, 'quizBoard.answer', { turn: 1, answer: { text: 'Mars' } }); await w.host('quizBoard.step', { turn: 1, from: 'write' });
    await w.host('quizBoard.judge', { turn: 1, playerId: mate, right: true }); expect((await w.see(w.f.host)).teamStandings!.find(row => row.teamId === rows[0]!.teamId)!.amountMilli).toBe('100000');
  });
});

describe('quiz board: pictures, sound and video', () => {
  it('names the file by its round, and only while its question is open', async () => {
    const file = randomUUID(); const coming = randomUUID(); const squares = [{ question: 'Whose flag?', media: { id: file, kind: 'image' as const } }, { media: { id: coming, kind: 'audio' as const } }];
    const w = await started(1, definition({ board: { rows: EVERYBODY.rows, categories: [{ name: 'Flags', squares }] } })); const runId = (await w.run()).id; const { sessionId } = w.f; const round = (turn: number) => ({ sessionId, runId, turn: String(turn) });
    expect(await boardFile(prisma, round(1))).toBeNull(); await w.open();
    const screen = { role: 'display' as const, sessionId }; const player = { role: 'player' as const, playerId: w.ids[0]! };
    expect((await w.board(screen)).question).toMatchObject({ shows: 'image', media: { id: runId, url: `/api/rooms/${sessionId}/board/${runId}/1` } });
    const phone = (await w.board(player)).question!; expect(phone.shows).toBe('image'); expect(phone.media).toBeUndefined();
    for (const actor of [screen, player]) for (const id of [file, coming]) expect(JSON.stringify(await w.see(actor))).not.toContain(id);
    expect(await boardFile(prisma, round(1))).toBe(file); expect(await boardFile(prisma, round(2))).toBeNull(); expect(await boardFile(prisma, { ...round(1), sessionId: randomUUID() })).toBeNull();
    await w.host('quizBoard.show', { turn: 1 }); await w.host('quizBoard.next', { turn: 1 }); expect(await boardFile(prisma, round(1))).toBeNull();
  });
});

describe('quiz board: how it opens', () => {
  it('waits for its explanation, and draws the first picker when it starts', async () => {
    const w = await started(2, definition({ explain: { text: 'Pick a square and buzz.' } }));
    expect((await w.see(w.f.host)).stage!.quizBoard).toBeUndefined();
    await expect(w.host('quizBoard.pickFor', { after: 0, place: ANIMALS })).rejects.toMatchObject({ code: 'INVALID_STATE' });
    await w.host('stage.explained'); expect((await w.board()).phase).toBe('board');
  });
  it('is refused without any question', () => {
    expect(() => definition({ board: { rows: [{ right: 100 }], categories: [{ name: 'Empty', squares: [null] }] } })).toThrow('INVALID_DEFINITION');
  });
});

describe('quiz board: power-ups', () => {
  const POWERS = { rows: [{ right: 300 }], categories: [{ name: 'A', squares: [{ question: 'First?', answer: 'Yes', power: { kind: 'steal' } }] }, { name: 'B', squares: [{ question: 'Second-secret?', answer: 'Yes', power: { kind: 'allin' } }] }, { name: 'C', squares: [{ question: 'Third?', answer: 'Yes', power: { kind: 'swap' } }] }] };
  const FIRST = { category: 0, row: 0 }; const SECOND = { category: 1, row: 0 }; const THIRD = { category: 2, row: 0 };
  it('tells nobody what lies under a square before it opens, lets the winner choose, and undoes all of it', async () => {
    const w = await started(3, definition({ board: POWERS })); const [mila, sam, noor] = w.ids as [string, string, string]; const others = [{ role: 'player' as const, playerId: mila }, { role: 'display' as const, sessionId: w.f.sessionId }, w.f.host];
    const hidden = async (...secrets: string[]) => { for (const actor of others) { const text = JSON.stringify((await w.see(actor)).stage); for (const secret of secrets) expect(text).not.toContain(secret); } };
    await hidden('steal', 'allin', 'swap'); const turn = await w.open(FIRST); await hidden('allin', 'swap'); expect((await w.board()).question!.power).toEqual({ kind: 'steal' });
    await w.send(sam, 'quizBoard.buzz', { turn }); await w.host('quizBoard.judge', { turn, playerId: sam, right: true }); expect(await w.board()).toMatchObject({ phase: 'choose', question: { answer: 'Yes' } }); expect([...(await w.board()).question!.choosable!].sort()).toEqual([mila, noor].sort());
    await expect(w.send(mila, 'quizBoard.choose', { turn, seat: noor })).rejects.toMatchObject({ code: 'INELIGIBLE' }); await w.send(sam, 'quizBoard.choose', { turn, seat: noor }); expect(await w.totals()).toEqual([0, 600, -300]);
    await expect(w.send(sam, 'quizBoard.choose', { turn, seat: mila })).rejects.toMatchObject({ code: 'INVALID_STATE' }); await w.host('quizBoard.change', { turn, playerId: sam, right: false }); expect(await w.totals()).toEqual([0, -300, 0]);
    await w.host('quizBoard.change', { turn, playerId: sam, right: true }); await w.host('quizBoard.choose', { turn, seat: mila }); expect(await w.totals()).toEqual([-300, 600, 0]); w.restart(); await w.host('quizBoard.next', { turn });
    // All in: the question waits for the bet of whoever picked.
    await w.host('quizBoard.pickFor', { after: turn, place: SECOND }); const second = turn + 1; await hidden('Second-secret'); expect((await w.board({ role: 'player', playerId: sam })).mine!.most).toBe(600); await expect(w.send(mila, 'quizBoard.bet', { turn: second, amount: 100 })).rejects.toMatchObject({ code: 'INELIGIBLE' });
    await w.send(sam, 'quizBoard.bet', { turn: second, amount: 600 }); await w.host('quizBoard.open', { turn: second }); await w.host('quizBoard.judge', { turn: second, playerId: sam, right: false }); expect(await w.totals()).toEqual([-300, 0, 0]);
  });
  it('swaps the scores of whole teams, also below zero', async () => {
    const w = await started(4, definition({ board: POWERS, play: { kind: 'teams', lineup: { kind: 'game' }, answers: 'everyone', points: 'team' } }, TWO_TEAMS)); await w.host('teams.confirm'); const own = (await w.board()).picker!; const turn = await w.open(FIRST); const seats = await Promise.all(w.ids.map(async id => ({ id, seat: (await w.board({ role: 'player', playerId: id })).mine!.seat! }))); const one = seats.filter(entry => entry.seat === own); const two = seats.filter(entry => entry.seat !== own);
    const teams = async () => { const rows = (await w.see(w.f.host)).teamStandings; return [own, two[0]!.seat].map(seat => Number(rows.find(row => row.teamId === seat)?.amountMilli ?? 0) / 1000); };
    await w.send(one[0]!.id, 'quizBoard.buzz', { turn }); await w.host('quizBoard.judge', { turn, playerId: one[0]!.id, right: false }); await w.host('quizBoard.show', { turn }); await w.host('quizBoard.next', { turn }); expect(await teams()).toEqual([-300, 0]);
    const third = await w.open(THIRD); await w.send(two[0]!.id, 'quizBoard.buzz', { turn: third }); await w.host('quizBoard.judge', { turn: third, playerId: two[0]!.id, right: true }); await w.send(two[1]!.id, 'quizBoard.choose', { turn: third, seat: own }); expect(await teams()).toEqual([300, -300]);
    await w.host('quizBoard.change', { turn: third, playerId: two[0]!.id, right: false }); expect(await teams()).toEqual([-300, -300]);
  });
  it('hides them anew when the scene starts, and tells not even the host where', async () => {
    const w = await started(2, definition({ board: { ...POWERS, surprise: { count: 3, kinds: ['bomb'] } } })); expect(JSON.stringify((await w.see(w.f.host)).stage)).not.toContain('bomb'); await w.open(SECOND); expect((await w.board()).question).toMatchObject({ power: { kind: 'bomb' }, text: 'Second-secret?' });
  });
});
