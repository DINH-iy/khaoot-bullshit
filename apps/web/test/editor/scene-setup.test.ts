import { describe, expect, it } from 'vitest';
import { newStage, type Definition, type Positions, type SceneType, type Stage } from '../../src/editor/model.js';
import { addAnother } from '../../src/editor/scene/setup/another.js';
import { answerKind, withAnswerKind } from '../../src/editor/scene/setup/bodies.js';
import { whereNow } from '../../src/editor/scene/setup/target.js';
import { chooseWinner, voteOn, winnerOf } from '../../src/editor/scene/settings/who-wins.js';
import { rebased } from '../../src/editor/shell/use-draft.js';

const empty = { formatVersion: 2, title: 'Night', startNodeKey: 'round', nodes: [], edges: [] } as unknown as Definition;
const part = (type: SceneType, change: Partial<Stage> = {}): Stage => ({ ...newStage(type, empty), key: 'main', ...change }) as Stage;
const game = (nodes: [string, ...Stage[]][], edges: [string, string][] = []): Definition => ({ ...empty, startNodeKey: nodes[0]![0], nodes: nodes.map(([key, ...stages]) => ({ key, stages })), edges: edges.map(([from, to]) => ({ key: `${from}-${to}`, from, to })) }) as unknown as Definition;
const after = (definition: Definition, key: string) => definition.edges.filter(edge => edge.from === key).map(edge => edge.to);
const stageOf = (definition: Definition, key: string, index = 0) => definition.nodes.find(node => node.key === key)!.stages[index]!;
const at: Positions = {};

describe('who wins a round', () => {
  it('puts the vote on the arrow to the next scene, and takes it off again', () => {
    const start = game([['round', part('writing')], ['next', part('quiz')]], [['round', 'next']]);
    const voted = chooseWinner(start, at, 'round', 0, 'vote'); const vote = voteOn(voted.definition, 'round', 'main')!;
    expect(after(voted.definition, 'round')).toEqual([vote.nodeKey]); expect(after(voted.definition, vote.nodeKey)).toEqual(['next']);
    const without = chooseWinner(voted.definition, voted.positions, 'round', 0, 'nobody');
    expect(without.definition.nodes.map(node => node.key)).toEqual(['round', 'next']); expect(after(without.definition, 'round')).toEqual(['next']); expect(without.positions).toEqual({});
  });
  it('puts it at the end of a route when nothing comes after the round', () => {
    const voted = chooseWinner(game([['round', part('drawing')]]), at, 'round', 0, 'vote'); const vote = voteOn(voted.definition, 'round', 'main')!;
    expect(after(voted.definition, 'round')).toEqual([vote.nodeKey]); expect(after(voted.definition, vote.nodeKey)).toEqual([]);
  });
  it('adds one vote, however often it is chosen, and none when the host gives the points', () => {
    const once = chooseWinner(game([['round', part('upload')]]), at, 'round', 0, 'vote'); const twice = chooseWinner(once.definition, once.positions, 'round', 0, 'vote');
    expect(twice.definition.nodes).toHaveLength(2); expect(twice.added).toBeNull();
    const host = chooseWinner(twice.definition, twice.positions, 'round', 0, 'host');
    expect(host.definition.nodes).toHaveLength(1); expect(winnerOf(host.definition, 'round', stageOf(host.definition, 'round'))).toBe('host');
  });
});

describe('add another question', () => {
  it('comes right after it, with its time, points and players but its own words', () => {
    const from = part('quiz', { prompt: 'Which planet?', durationMs: 45_000, play: { kind: 'solo' }, scoring: { kind: 'correct-choice', correctChoiceKey: 'b', awardMilli: '20000', places: { kind: 'list', pointsMilli: ['3000'] } } } as unknown as Partial<Stage>);
    const next = addAnother(game([['q', from], ['end', part('scoreboard')]], [['q', 'end']]), at, 'q', 0); const stage = stageOf(next.definition, next.nodeKey);
    expect(after(next.definition, 'q')).toEqual([next.nodeKey]); expect(after(next.definition, next.nodeKey)).toEqual(['end']);
    expect(stage).toMatchObject({ durationMs: 45_000, play: { kind: 'solo' }, scoring: { awardMilli: '20000', places: { kind: 'list', pointsMilli: ['3000'] } } });
    expect(stage.prompt).toBe(part('quiz').prompt); expect((stage['scoring'] as { correctChoiceKey: string }).correctChoiceKey).toBe((part('quiz')['scoring'] as { correctChoiceKey: string }).correctChoiceKey);
  });
  it('comes after the vote on the round, not in between', () => {
    const voted = chooseWinner(game([['round', part('writing')], ['end', part('quiz')]], [['round', 'end']]), at, 'round', 0, 'vote'); const vote = voteOn(voted.definition, 'round', 'main')!.nodeKey;
    const next = addAnother(voted.definition, voted.positions, 'round', 0);
    expect(after(next.definition, 'round')).toEqual([vote]); expect(after(next.definition, vote)).toEqual([next.nodeKey]); expect(after(next.definition, next.nodeKey)).toEqual(['end']);
  });
  it('gives a part of a scene the next part', () => {
    const next = addAnother(game([['many', part('quiz'), part('quiz', { key: 'last' })]]), at, 'many', 0);
    expect(next.index).toBe(1); expect(stageOf(next.definition, 'many', 2).key).toBe('last'); expect(new Set(next.definition.nodes[0]!.stages.map(stage => stage.key)).size).toBe(3);
  });
});

describe('the kinds of answers of a quiz question', () => {
  const options = (stage: Stage) => (stage['input'] as { options: { key: string; label: string }[] }).options.map(option => option.label);
  const mine = (() => { const stage = part('quiz'); return { ...stage, input: { ...(stage['input'] as object), options: ['Mars', 'Venus', 'Earth'].map((label, index) => ({ key: 'abc'[index]!, label })) }, scoring: { kind: 'correct-choice', correctChoiceKey: 'c', awardMilli: '5000' } } as unknown as Stage; })();
  it('brings your own answers and the right one back after True or false', () => {
    const trueFalse = withAnswerKind(mine, 'true-false', mine); expect(answerKind(trueFalse)).toBe('true-false'); expect(options(trueFalse)).toHaveLength(2);
    const back = withAnswerKind(trueFalse, 'normal', mine); expect(options(back)).toEqual(['Mars', 'Venus', 'Earth']); expect(back['scoring']).toMatchObject({ correctChoiceKey: 'c', awardMilli: '5000' });
  });
  it('keeps the words and the points through No right answer', () => {
    const none = withAnswerKind(mine, 'none', mine); expect(none['scoring']).toEqual({ kind: 'none' }); expect(options(none)).toEqual(['Mars', 'Venus', 'Earth']);
    expect(withAnswerKind(none, 'normal', mine)['scoring']).toMatchObject({ kind: 'correct-choice', correctChoiceKey: 'c', awardMilli: '5000' });
  });
});

describe('setting up while somebody else is in the game too', () => {
  it('finds the scene again when it got another key', () => {
    const mine = part('quiz', { prompt: 'Mine' }); const theirs = part('quiz', { prompt: 'Theirs' });
    expect(whereNow(game([['scene-2', theirs], ['scene-3', mine]]), { nodeKey: 'scene-2', stageKey: 'main' }, mine, new Set(['scene-2']))).toEqual({ nodeKey: 'scene-3', index: 0 });
    expect(whereNow(game([['scene-2', theirs]]), { nodeKey: 'scene-2', stageKey: 'main' }, undefined, new Set())).toEqual({ nodeKey: 'scene-2', index: 0 });
    expect(whereNow(game([['other', theirs]]), { nodeKey: 'scene-2', stageKey: 'main' }, mine, new Set(['other']))).toBeNull();
  });
  it('makes the whole visit one step in Undo that leaves the others’ changes alone', () => {
    const before = game([['a', part('quiz', { prompt: 'Old' })]]); const added = game([['a', part('quiz', { prompt: 'Old' })], ['b', part('writing')]]);
    const now = game([['a', part('quiz', { prompt: 'By somebody else' })], ['b', part('writing')]]);
    const from = rebased({ before: { definition: before, positions: {} }, after: { definition: added, positions: {} } }, { definition: now, positions: {} });
    expect(from.definition.nodes.map(node => node.key)).toEqual(['a']); expect(stageOf(from.definition, 'a').prompt).toBe('By somebody else');
  });
});
