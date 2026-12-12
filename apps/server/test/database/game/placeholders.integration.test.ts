import { afterAll, describe, expect, it } from 'vitest';
import { parseDefinition } from '../../../src/game/definition.js';
import { readSessionView } from '../../../src/game/views.js';
import { db, fixture, hostCommand, prisma } from '../game-fixture.js';

afterAll(async () => { await db.close(); });

describe('placeholders in scene texts', () => {
  it('picks every value once as the scene opens, the same on every screen; {me} is each player\'s own name', async () => {
    const definition = parseDefinition({ formatVersion: 1, title: 'Fill', startNodeKey: 'dare', edges: [], wheels: [{ key: 'w', title: 'Dares', removePicked: false, spinSeconds: 2,
      entries: [{ key: 'a', label: '{name} drinks' }, { key: 'b', label: 'Everyone drinks' }] }],
      nodes: [{ key: 'dare', stages: [{ key: 'go', kind: 'info', title: '{player} vs {player2}', prompt: 'Roll {dice}, take {number:2-4} steps and {pick:sing|dance}. {me}, look up! {unknown} stays.', durationMs: null,
        spin: { wheel: 'w' }, textBoxes: [{ key: 'box', text: 'Players: {players}' }] }] }] });
    const f = await fixture(3, definition);
    await hostCommand(f, 'session.start');
    const names = f.players.map(player => player.displayName);
    const views = await Promise.all(f.players.map(player => readSessionView(prisma, { role: 'player', playerId: player.id }, f.sessionId)));
    const screen = await readSessionView(prisma, f.host, f.sessionId);
    const [one, two] = screen.stage!.info!.title.split(' vs ');
    // Two different players.
    expect(names).toContain(one); expect(names).toContain(two); expect(one).not.toBe(two);
    const prompt = /^Roll ([1-6]), take ([2-4]) steps and (sing|dance)\. (.+), look up! \{unknown\} stays\.$/.exec(screen.stage!.prompt);
    expect(prompt).not.toBeNull();
    // {me}: the host's view keeps it for the screen to fill; each phone has its own name; everything else is the same.
    expect(prompt![4]).toBe('{me}');
    views.forEach((view, index) => {
      expect(view.stage!.info!.title).toBe(screen.stage!.info!.title);
      expect(view.stage!.prompt).toBe(screen.stage!.prompt.replace('{me}', names[index]!));
    });
    expect(screen.stage!.textBoxes![0]!.text).toBe('Players: 3');
    // The wheel's {name} is the same player as {player}.
    expect(screen.wheel.ready!.entries[0]).toBe(`${one} drinks`);
    // Read again: nothing is picked anew.
    expect((await readSessionView(prisma, f.host, f.sessionId)).stage!.prompt).toBe(screen.stage!.prompt);
  });

  it('{place:N} is the player in that place of the scores; a place nobody holds stays as written', async () => {
    const definition = parseDefinition({ formatVersion: 1, title: 'Places', startNodeKey: 'a', edges: [{ key: 'e', from: 'a', to: 'b' }], nodes: [
      { key: 'a', stages: [{ key: 'a', kind: 'info', title: 'Warm-up', prompt: 'Ready', durationMs: null }] },
      { key: 'b', stages: [{ key: 'b', kind: 'info', title: '{place:1}, {place:2}, {place:3}', prompt: '{place:9} stays / {players | points>=2 | count} / {players | place=3}', durationMs: null }] }] });
    const f = await fixture(3, definition);
    await hostCommand(f, 'session.start');
    // Scores: player 2 first, player 0 second, player 1 third.
    for (const [index, amountMilli] of [[2, '3000'], [0, '2000'], [1, '1000']] as const) await hostCommand(f, 'score.adjust', { playerId: f.players[index]!.id, amountMilli, reason: 'Set up' });
    await hostCommand(f, 'stage.advance', { stageRunId: (await readSessionView(prisma, f.host, f.sessionId)).stage!.id });
    const screen = await readSessionView(prisma, f.host, f.sessionId);
    expect(screen.stage!.info!.title).toBe([2, 0, 1].map(index => f.players[index]!.displayName).join(', '));
    expect(screen.stage!.prompt).toBe(`{place:9} stays / 2 / ${f.players[1]!.displayName}`);
  });

  it('the game\'s own fields and chains are filled in as the scene opens', async () => {
    const definition = parseDefinition({ formatVersion: 1, title: 'Fields', startNodeKey: 'a', edges: [], fields: [{ name: 'fruits', values: ['apple', 'banana'] }],
      nodes: [{ key: 'a', stages: [{ key: 'a', kind: 'info', title: 'Eat a {fruits}', prompt: '{players | count} play: {everyone:Zz} / {fruits | pick:2 | list}', durationMs: null }] }] });
    const f = await fixture(3, definition);
    await hostCommand(f, 'session.start');
    const screen = await readSessionView(prisma, f.host, f.sessionId);
    expect(screen.stage!.info!.title).toMatch(/^Eat a (apple|banana)$/);
    expect(screen.stage!.prompt).toMatch(/^3 play: — \/ (apple & banana|banana & apple)$/);
  });

  it('won:/lost: name who came first and last in the previous scored round or a scene by its name', async () => {
    const definition = parseDefinition({ formatVersion: 1, title: 'Outcomes', startNodeKey: 'sing', edges: [{ key: 'e', from: 'sing', to: 'after' }], nodes: [
      { key: 'sing', stages: [{ key: 'sing', kind: 'challenge', prompt: 'Karaoke', durationMs: null, maxAwardMilli: '10000' }] },
      { key: 'after', stages: [{ key: 'after', kind: 'info', title: '{players | won:last}', prompt: '{players | lost:karaoke | list} / {players | lost:"Nope" | list}', durationMs: null }] }] });
    const f = await fixture(3, definition);
    await hostCommand(f, 'session.start');
    const stageRunId = (await readSessionView(prisma, f.host, f.sessionId)).stage!.id;
    await hostCommand(f, 'stage.close', { stageRunId });
    // Player 0 first, player 1 between, player 2 last.
    for (const [index, amountMilli] of [[0, '5000'], [1, '2000'], [2, '0']] as const) await hostCommand(f, 'stage.judge', { stageRunId, playerId: f.players[index]!.id, amountMilli });
    await hostCommand(f, 'stage.reveal', { stageRunId });
    await hostCommand(f, 'stage.advance', { stageRunId });
    const screen = await readSessionView(prisma, f.host, f.sessionId);
    expect(screen.stage!.info!.title).toBe(f.players[0]!.displayName);
    // No scene is called "Nope": nobody.
    expect(screen.stage!.prompt).toBe(`${f.players[2]!.displayName} / —`);
  });
});

