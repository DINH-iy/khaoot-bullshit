import { afterAll, describe, expect, it } from 'vitest';
import { parseDefinition } from '../../../src/game/definition.js';
import { readSessionView } from '../../../src/game/views.js';
import { db, fixture, hostCommand, prisma } from '../game-fixture.js';

afterAll(async () => { await db.close(); });
const intro = { background: 'dots' as const, graphic: 'birthday' as const, textBoxes: [{ key: 'hello', text: 'Get ready!', placement: { x: 50, y: 30, width: 60 } }] };
const results = { colors: { background: '#112233' }, textBoxes: [{ key: 'answer', text: 'It was Canberra!', placement: { x: 50, y: 80, width: 60 } }] };
const definition = parseDefinition({ formatVersion: 2, title: 'Screens', startNodeKey: 'a', edges: [], nodes: [{ key: 'a', stages: [{ key: 'main', kind: 'collect', prompt: 'Capital of Australia?', durationMs: 30_000,
  input: { kind: 'choice', options: [{ key: 'canberra', label: 'Canberra' }, { key: 'sydney', label: 'Sydney' }] }, scoring: { kind: 'correct-choice', correctChoiceKey: 'canberra', awardMilli: '1000' },
  explain: { text: 'One try.' }, screens: { intro, results } }] }] });

describe('a scene’s own intro and results screens', () => {
  it('sends the intro’s look from the start and the results’ only once they are revealed (their texts may name the answer)', async () => {
    const f = await fixture(2, definition);
    const stageRunId = (await hostCommand(f, 'session.start')).stageRunId!;
    const player = { role: 'player' as const, playerId: f.players[0]!.id };
    const view = async () => (await readSessionView(prisma, player, f.sessionId)).stage!;
    expect((await view()).screens).toEqual({ intro });
    await hostCommand(f, 'stage.explained', { stageRunId });
    await hostCommand(f, 'stage.close', { stageRunId });
    expect(JSON.stringify(await view())).not.toContain('It was Canberra!');
    await hostCommand(f, 'stage.reveal', { stageRunId });
    expect((await view()).screens).toEqual({ intro, results });
  });

  it('fills placeholders in a screen’s own text boxes and their translations, as picked when the scene opened', async () => {
    const own = parseDefinition({ ...definition, nodes: [{ key: 'a', stages: [{ ...definition.nodes[0]!.stages[0]!,
      screens: { intro: { textBoxes: [{ key: 'hello', text: 'Get ready, {player}!', placement: { x: 50, y: 30, width: 60 } }] } },
      translations: { nl: { screens: { intro: { hello: 'Klaar, {player}?' } } } } }] }] });
    const f = await fixture(2, own);
    await hostCommand(f, 'session.start');
    const stage = (await readSessionView(prisma, f.host, f.sessionId)).stage!;
    const names = f.players.map(player => player.displayName);
    const picked = names.find(name => stage.screens?.intro?.textBoxes?.[0]?.text === `Get ready, ${name}!`);
    expect(picked).toBeDefined();
    expect(stage.translations?.nl?.screens?.intro?.hello).toBe(`Klaar, ${picked}?`);
  });

  it('keeps a scene without its own screens as it was', async () => {
    const { screens: _screens, ...scene } = definition.nodes[0]!.stages[0]!;
    const plain = parseDefinition({ ...definition, nodes: [{ key: 'a', stages: [scene] }] });
    const f = await fixture(2, plain);
    await hostCommand(f, 'session.start');
    expect((await readSessionView(prisma, f.host, f.sessionId)).stage!.screens).toBeUndefined();
  });
});
