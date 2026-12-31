import { describe, expect, it } from 'vitest';
import { parseDefinition } from '../../src/game/definition.js';
import { nextPictures, questionNumber, runningOrder } from '../../src/game/running-order.js';
import { gameFontsOf } from '../../src/game/room-settings.js';

const quiz = (key: string, parts = 1) => ({ key, stages: Array.from({ length: parts }, (_, index) => ({ key: `q${index}`, kind: 'collect', prompt: `Secret question ${key}${index}`, durationMs: null,
  input: { kind: 'choice', options: [{ key: 'a', label: 'A' }, { key: 'b', label: 'B' }] }, scoring: { kind: 'correct-choice', correctChoiceKey: 'a', awardMilli: '1000' } })) });
const info = (key: string, title: string) => ({ key, stages: [{ key: 'i', kind: 'info', title, prompt: 'Hello', durationMs: null }] });
const route = (key: string) => ({ key, stages: [{ key: 'r', kind: 'route', prompt: 'Pick a path', durationMs: 20_000, options: [{ key: 'left', label: 'Teams' }, { key: 'right', label: 'Tap race' }],
  decide: { method: 'players', tie: 'random', noVotes: 'random', counts: 'live' } }] });
const edge = (from: string, to: string, option?: string) => ({ key: `${from}-${to}`, from, to, ...(option ? { option } : {}) });
const game = parseDefinition({ formatVersion: 2, title: 'Friday', startNodeKey: 'welcome',
  nodes: [info('welcome', 'Welcome'), quiz('warm', 3), route('choose'), quiz('left'), quiz('right'), info('end', 'Finale')],
  edges: [edge('welcome', 'warm'), edge('warm', 'choose'), edge('choose', 'left', 'left'), edge('choose', 'right', 'right'), edge('left', 'end'), edge('right', 'end')] });
const run = (nodeKey: string, stageKey: string, number: number) => ({ nodeKey, stageKey, number });

describe('the host running order', () => {
  it('before the start lists the scenes up to the first party choice, without the questions', () => {
    const rows = runningOrder(game, [], new Map(), false);
    expect(rows.map(row => [row.key, row.state, row.title])).toEqual([['welcome', 'next', 'Welcome'], ['warm', 'next', undefined], ['choose', 'next', 'Pick a path']]);
    expect(rows[1]).toMatchObject({ kind: 'quiz', parts: 3 }); expect(rows[2]!.options).toEqual(['Teams', 'Tap race']);
    expect(JSON.stringify(rows)).not.toContain('Secret');
  });

  it('marks played scenes done and the current one with its part, and never names a round by its question', () => {
    const rows = runningOrder(game, [run('welcome', 'i', 1), run('warm', 'q0', 2), run('warm', 'q1', 3)], new Map(), false);
    expect(rows.map(row => [row.key, row.state])).toEqual([['welcome', 'done'], ['warm', 'now'], ['choose', 'next']]);
    expect(rows[1]).toMatchObject({ part: 2, parts: 3 }); expect(JSON.stringify(rows)).not.toContain('Secret');
  });

  it('follows the decided route to the end once the party choice is made', () => {
    const rows = runningOrder(game, [run('welcome', 'i', 1), run('warm', 'q0', 2), run('choose', 'r', 3)], new Map([['choose', 'choose-right']]), false);
    expect(rows.map(row => [row.key, row.state])).toEqual([['welcome', 'done'], ['warm', 'done'], ['choose', 'now'], ['right', 'next'], ['end', 'next']]);
    expect(rows[3]!.title).toBeUndefined();
  });

  it('at the end lists only what was played', () => {
    const rows = runningOrder(game, [run('welcome', 'i', 1), run('warm', 'q0', 2), run('choose', 'r', 3), run('left', 'q0', 4), run('end', 'i', 5)], new Map([['choose', 'choose-left']]), true);
    expect(rows.every(row => row.state === 'done')).toBe(true); expect(rows.map(row => row.key)).toEqual(['welcome', 'warm', 'choose', 'left', 'end']);
  });
});

// The owner (15 Dec 2026): “Question 4 of 12” on the shared screen, a game setting that is off unless set.
describe('the question counter', () => {
  const counting = { ...game, questionCounter: true };
  it('counts each question of a quiz scene, and skips intros and party choices', () => {
    const rows = runningOrder(counting, [run('welcome', 'i', 1), run('warm', 'q0', 2), run('warm', 'q1', 3)], new Map(), false);
    // The way on stops at the party choice: the number, without a total yet.
    expect(questionNumber(counting, rows)).toEqual({ number: 2 });
  });
  it('gives the total once the way to the end is certain', () => {
    const rows = runningOrder(counting, [run('welcome', 'i', 1), run('warm', 'q0', 2), run('choose', 'r', 3), run('right', 'q0', 4)], new Map([['choose', 'choose-right']]), false);
    expect(questionNumber(counting, rows)).toEqual({ number: 4, count: 4 });
  });
  it('shows nothing on a scene that is not a question, or in a game that does not ask for it', () => {
    expect(questionNumber(counting, runningOrder(counting, [run('welcome', 'i', 1)], new Map(), false))).toBeNull();
    expect(questionNumber(game, runningOrder(game, [run('welcome', 'i', 1), run('warm', 'q0', 2)], new Map(), false))).toBeNull();
  });
});

// The host's screen readies the pictures of the scene Next brings; nothing else gets them.
describe('the pictures of the scene Next brings', () => {
  const picture = '11111111-1111-4111-8111-111111111111'; const later = '22222222-2222-4222-8222-222222222222'; const song = '33333333-3333-4333-8333-333333333333';
  const withMedia = parseDefinition({ ...game, nodes: game.nodes.map(node => node.key !== 'warm' ? node : { ...node, stages: node.stages.map((stage, index) =>
    index === 1 ? { ...stage, media: { id: picture, kind: 'image' } } : index === 2 ? { ...stage, media: { id: song, kind: 'audio' } } : stage) }) });
  const pictured = parseDefinition({ ...withMedia, nodes: withMedia.nodes.map(node => node.key !== 'choose' ? node : { ...node, stages: node.stages.map(stage => ({ ...stage, media: { id: later, kind: 'image' } })) }) });
  it('gives the next part of this scene, then the first part of the next scene, and only pictures', () => {
    expect(nextPictures(pictured, runningOrder(pictured, [run('welcome', 'i', 1), run('warm', 'q0', 2)], new Map(), false))).toEqual([`/api/media/${picture}`]);
    expect(nextPictures(pictured, runningOrder(pictured, [run('welcome', 'i', 1), run('warm', 'q0', 2), run('warm', 'q1', 3)], new Map(), false))).toEqual([]);
    expect(nextPictures(pictured, runningOrder(pictured, [run('welcome', 'i', 1), run('warm', 'q0', 2), run('warm', 'q1', 3), run('warm', 'q2', 4)], new Map(), false))).toEqual([`/api/media/${later}`]);
  });
  it('gives nothing past an undecided party choice', () => {
    expect(nextPictures(pictured, runningOrder(pictured, [run('welcome', 'i', 1), run('warm', 'q0', 2), run('choose', 'r', 3)], new Map(), false))).toEqual([]);
  });
});

describe('the fonts a game uses', () => {
  const font = { id: '44444444-4444-4444-8444-444444444444', name: 'Own' }; const sceneFont = { id: '55555555-5555-4555-8555-555555555555', name: 'Scene' };
  it('lists the uploaded fonts of the game look and of the scenes, not the built-in ones', () => {
    const looks = parseDefinition({ ...game, presentation: { theme: { font, headingFont: 'slab' } },
      nodes: game.nodes.map(node => node.key !== 'end' ? node : { ...node, stages: node.stages.map(stage => ({ ...stage, presentation: { theme: { textTypes: { heading: { font: sceneFont } } } } })) }) });
    expect(gameFontsOf(looks)).toEqual([font.id, sceneFont.id]);
    expect(gameFontsOf(game)).toEqual([]);
  });
});
