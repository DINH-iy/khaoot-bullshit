import { describe, expect, it } from 'vitest';
import { BIG_NEXT_SCENES, NEXT_SCENES, NEXT_SCENE_FITS, NEXT_SCENE_PLAYERS, NextSceneChoiceSchema, PresentationSchema, type NextSceneChoice, type NextSceneFit, type NextSceneKey } from '@party/contracts';
import { parseDefinition, type StageDefinition } from '../../src/game/definition.js';
import { allowed, choose, fitOf, focusOf, ownEntrance, pickPlayers } from '../../src/game/next-scene/choose.js';

const run = (choice: NextSceneChoice | undefined, fit: NextSceneFit, last: NextSceneKey | null, seed: string, turn = 0, scene?: NextSceneChoice) =>
  choose({ game: choice ? { nextScene: choice } : undefined, ...(scene ? { scene: { nextScene: scene } } : {}), fit, last, seed, turn });
const seeds = Array.from({ length: 60 }, (_, index) => `run-${index}`);
const taken = (choice: NextSceneChoice, fit: NextSceneFit, last: NextSceneKey | null = null) => new Set(seeds.map(seed => run(choice, fit, last, seed)!.key));

describe('which animation comes', () => {
  it('takes only the three that fit, and every one of them now and then', () => {
    for (const fit of Object.keys(NEXT_SCENE_FITS) as NextSceneFit[]) {
      const row: readonly NextSceneKey[] = fit === 'round' ? BIG_NEXT_SCENES : NEXT_SCENE_FITS[fit];
      expect([...taken({ use: 'surprise' }, fit)].sort(), fit).toEqual([...row].sort());
    }
  });
  it('never brings the same one twice in a row, also over a whole evening of the same kind of scene', () => {
    let last: NextSceneKey | null = null;
    for (let scene = 0; scene < 500; scene++) { const next: NextSceneKey = run({ use: 'surprise' }, 'quiz', last, `scene-${scene}`)!.key; expect(next).not.toBe(last); last = next; }
  });
  it('leaves out what the maker left out, and falls back to any chosen one when none of the three is left', () => {
    expect([...taken({ use: 'surprise', from: ['lift', 'walk', 'film'] }, 'quiz')]).toEqual(['lift']);
    expect([...taken({ use: 'surprise', from: ['walk', 'film'] }, 'quiz')].sort()).toEqual(['film', 'walk']);
    // The only one that fits just played: another chosen one, not the same again.
    expect([...taken({ use: 'surprise', from: ['lift', 'walk'] }, 'quiz', 'lift')]).toEqual(['walk']);
    // One in the game at all: there is nothing else to take.
    expect([...taken({ use: 'surprise', from: ['lift'] }, 'quiz', 'lift')]).toEqual(['lift']);
  });
  it('takes any chosen one with Fits what comes next off', () => {
    expect([...taken({ use: 'surprise', fits: false }, 'quiz')].sort()).toEqual([...NEXT_SCENES].sort());
    expect([...taken({ use: 'surprise', fits: false, from: ['bus', 'page'] }, 'quiz')].sort()).toEqual(['bus', 'page']);
  });
  it('plays a fixed choice every time, a new round its own, and a scene its own before both', () => {
    expect(run({ use: 'film' }, 'quiz', 'film', 'a')).toMatchObject({ key: 'film', surprise: false, another: false });
    expect(BIG_NEXT_SCENES).toContain(run({ use: 'film' }, 'round', null, 'a')!.key);
    expect(run({ use: 'surprise', newRound: 'paint' }, 'round', null, 'a')!.key).toBe('paint');
    expect(run({ use: 'surprise', newRound: 'paint' }, 'round', null, 'a', 0, { use: 'soft' })!.key).toBe('soft');
  });
  it('is the same again for the same run (reload, undo), and Another goes round all that fit', () => {
    for (const seed of seeds) expect(run({ use: 'surprise' }, 'music', null, seed)).toEqual(run({ use: 'surprise' }, 'music', null, seed));
    const turns = [0, 1, 2].map(turn => run({ use: 'surprise' }, 'music', null, 'x', turn)!);
    expect(new Set(turns.map(turn => turn.key)).size).toBe(3); expect(turns[0]!.another).toBe(true);
    // Two left after the last one: Another swaps between them and never comes back to the last one.
    expect(new Set([0, 1, 2, 3].map(turn => run({ use: 'surprise' }, 'music', 'dive', 'x', turn)!.key))).toEqual(new Set(['stripes', 'closeup']));
  });
  it('takes another colour than the latest ones, and all of them over an evening', () => {
    const shown: number[] = [];
    for (const seed of Array.from({ length: 300 }, (_, scene) => `scene-${scene}`)) {
      const { color } = choose({ game: { nextScene: { use: 'paint' } }, fit: 'quiz', last: 'paint', colors: shown.slice(-3), seed, turn: 0 })!;
      expect(shown.slice(-3)).not.toContain(color); shown.push(color);
    }
    expect(new Set(shown).size).toBe(7);
  });
  it('changes nothing for a game without a choice', () => {
    expect(allowed({ game: undefined, fit: 'quiz' })).toBeNull(); expect(run(undefined, 'quiz', null, 'a')).toBeNull();
    expect(PresentationSchema.parse({ texts: {} })).toEqual({ texts: {} });
  });
  it('takes no empty or doubled list', () => {
    expect(NextSceneChoiceSchema.safeParse({ use: 'surprise', from: [] }).success).toBe(false);
    expect(NextSceneChoiceSchema.safeParse({ use: 'surprise', from: ['bus', 'bus'] }).success).toBe(false);
  });
});

describe('what kind of scene comes', () => {
  const base = { key: 's', prompt: 'x', durationMs: null };
  const stage = (value: object) => parseDefinition({ formatVersion: 1, title: 'T', startNodeKey: 'n', nodes: [{ key: 'n', stages: [{ ...base, ...value }] }], edges: [] }).nodes[0]!.stages[0]! as StageDefinition;
  const options = [{ key: 'a', label: 'A' }, { key: 'b', label: 'B' }];
  it('finds the row of a scene', () => {
    expect(fitOf(stage({ kind: 'collect', input: { kind: 'choice', options }, scoring: { kind: 'correct-choice', correctChoiceKey: 'a', awardMilli: '1000' } }))).toBe('quiz');
    expect(fitOf(stage({ kind: 'collect', input: { kind: 'choice', options }, scoring: { kind: 'none' } }))).toBe('poll');
    expect(fitOf(stage({ kind: 'collect', input: { kind: 'text', maxLength: 100 }, scoring: { kind: 'none' } }))).toBe('writing');
    expect(fitOf(stage({ kind: 'minigame', game: 'tap-race' }))).toBe('minigame');
    expect(fitOf(stage({ kind: 'scoreboard', show: 'players' }))).toBe('scoreboard');
    expect(fitOf(stage({ kind: 'info', title: 'Hello' }))).toBe('info');
    expect(fitOf(stage({ kind: 'info', title: 'Round', newRound: {} }))).toBe('round');
  });
  it('leaves a round graphic its own entrance', () => {
    expect(ownEntrance(stage({ kind: 'info', title: 'Round', newRound: { graphic: 'jungle' } }))).toBe(true);
    expect(ownEntrance(stage({ kind: 'info', title: 'Round', newRound: {} }))).toBe(false);
  });
});

describe('who is in it', () => {
  const ids = (count: number) => Array.from({ length: count }, (_, index) => `p${index}`);
  it('takes everybody who fits, in the order they joined, and nobody from an empty room', () => {
    expect(pickPlayers(ids(1), 'walk', [], new Map(), 's')).toEqual(['p0']);
    expect(pickPlayers(ids(30), 'walk', [], new Map(), 's')).toEqual(ids(30));
    expect(pickPlayers([], 'bus', [], new Map(), 's')).toEqual([]);
  });
  it('fills the places with the ones who were not in the last one first', () => {
    const first = pickPlayers(ids(30), 'bus', [], new Map(), 'one'); const second = pickPlayers(ids(30), 'bus', first, new Map(), 'two');
    expect(first).toHaveLength(NEXT_SCENE_PLAYERS.bus); expect(second.some(id => first.includes(id))).toBe(false);
    const small = pickPlayers(ids(10), 'bus', ids(8), new Map(), 'three');
    expect(small).toEqual(expect.arrayContaining(['p8', 'p9'])); expect(small).toHaveLength(8);
    expect(pickPlayers(ids(100), 'walk', [], new Map(), 's')).toHaveLength(NEXT_SCENE_PLAYERS.most);
  });
  it('puts a team next to each other', () => {
    expect(pickPlayers(ids(6), 'walk', [], new Map([['p0', 'red'], ['p1', 'blue'], ['p2', 'red'], ['p3', 'blue'], ['p4', 'red']]), 's')).toEqual(['p0', 'p2', 'p4', 'p1', 'p3', 'p5']);
  });
  it('closes on the one leader; with a tie, no points or secret scores on anybody', () => {
    const all = ids(8); const anybody = (totals: Map<string, bigint> | null) => new Set(seeds.map(seed => focusOf(all, totals, seed))).size;
    expect(seeds.every(seed => focusOf(all, new Map([['p3', 5n], ['p1', 2n]]), seed) === 'p3')).toBe(true);
    expect(anybody(new Map([['p3', 5n], ['p1', 5n]]))).toBeGreaterThan(4); expect(anybody(new Map())).toBeGreaterThan(4); expect(anybody(null)).toBeGreaterThan(4);
    expect(focusOf([], null, 's')).toBeUndefined();
  });
});
