import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { newStage, type Definition, type SceneType, type Stage } from '../../src/editor/model.js';
import type { SettingContext } from '../../src/editor/scene/settings/context.js';
import { usableRounds, withEarlierRound } from '../../src/editor/scene/settings/rounds.js';
import { settingKind } from '../../src/editor/scene/settings/setting-list.js';
import { withWritingBefore } from '../../src/editor/scene/setup/answer-bodies.js';
import { hasSetup, setupSteps } from '../../src/editor/scene/setup/steps.js';

const part = (type: SceneType, definition: Definition, variant?: string): Stage => newStage(type, definition, variant);
/** Scenes one after another, each made as the editor makes a new one. */
const line = (...scenes: (SceneType | [SceneType, string])[]): Definition => {
  let definition = { formatVersion: 2, title: 'Night', startNodeKey: 's0', nodes: [], edges: [] } as unknown as Definition;
  scenes.forEach((scene, at) => { const [type, variant] = Array.isArray(scene) ? scene : [scene]; definition = { ...definition, nodes: [...definition.nodes, { key: `s${at}`, stages: [part(type, definition, variant)] }], edges: at ? [...definition.edges, { key: `e${at}`, from: `s${at - 1}`, to: `s${at}` }] : [] }; });
  return definition;
};
const at = (definition: Definition, key: string) => { const node = definition.nodes.find(entry => entry.key === key)!; return { node, stage: node.stages[0]! }; };
function visit(definition: Definition, key: string) {
  const { node, stage } = at(definition, key); const change = vi.fn(); const none = () => undefined;
  const context = { definition, node, index: 0, stage, kind: settingKind(stage, definition.startNodeKey === key), readOnly: false, phone: false, change, edit: change, setLook: change, open: none, toScene: none, toFlow: none, addTeams: none,
    media: { open: false, editCurrent: false, show: none, close: none, selected: undefined, select: none }, texts: { target: 'promptStyle', select: none } } as unknown as SettingContext;
  return { context, change, steps: setupSteps(context) };
}

// A closed list only looks where it would open.
vi.stubGlobal('document', { querySelector: () => null, body: null });
const KINDS: [SceneType, string?][] = [['intro'], ['info'], ['round'], ['quiz'], ['quizboard'], ['writing'], ['upload'], ['drawing'], ['order'], ['number'], ['challenge'], ['vote'], ['route'], ['teams'], ['scoreboard'], ['whowrote'], ['aboutplayer'], ['mostlikely'], ['answers'],
  ['minigame', 'doors'], ['minigame', 'tap-race'], ['minigame', 'where-in-the-world'], ['draw'], ['draw-routes'], ['duel'], ['wheel']];
describe('the steps of every kind of scene', () => {
  it.each(KINDS)('%s %s: every step has a name, a question and fields, and only looking changes nothing', (type, variant) => {
    const definition = line('quiz', 'writing', variant ? [type, variant] : type); const { steps, change, context } = visit(definition, 's2');
    expect(hasSetup(context.kind)).toBe(true); expect(steps.length).toBeGreaterThan(0); expect(new Set(steps.map(step => step.key)).size).toBe(steps.length);
    for (const step of steps) { expect(step.name).not.toBe(''); expect(step.title).not.toBe(''); expect(renderToStaticMarkup(step.body)).toMatch(/<(button|input|textarea)/); }
    expect(change).not.toHaveBeenCalled();
  });
  it('has none for the scenes with nothing to set up', () => { expect(hasSetup('points')).toBe(false); expect(hasSetup('end-teams')).toBe(false); });
});

describe('a scene that uses an earlier round', () => {
  it('offers only rounds that are played before it', () => {
    const definition = line('writing', 'vote', 'drawing'); const { stage } = at(definition, 's1');
    expect(usableRounds(definition, 's1', stage).map(round => round.nodeKey)).toEqual(['s0']);
  });
  it('starts with the last one before it, never one played later', () => {
    const start = line('writing', 'quiz', 'upload'); const stage = part('whowrote', start); expect(stage['sources']).toEqual([{ nodeKey: 's2', stageKey: 'main' }]);
    const definition = { ...start, nodes: [...start.nodes, { key: 'who', stages: [stage] }], edges: [{ key: 'a', from: 's0', to: 'who' }, { key: 'b', from: 'who', to: 's1' }, { key: 'c', from: 's1', to: 's2' }] };
    expect(at(withEarlierRound(definition, 'who'), 'who').stage['sources']).toEqual([{ nodeKey: 's0', stageKey: 'main' }]);
    const first = { ...definition, startNodeKey: 'who', edges: [{ key: 'b', from: 'who', to: 's1' }, { key: 'c', from: 's1', to: 's2' }] };
    expect(at(withEarlierRound(first, 'who'), 'who').stage).toMatchObject({ sources: [], beforeGame: true });
  });
  it('leaves a scene alone that already uses a round before it', () => { const definition = line('writing', 'drawing', 'vote'); expect(withEarlierRound(definition, 's2')).toBe(definition); });
  it('gets a writing round before it, on every way there and as the start of the game', () => {
    const middle = withWritingBefore(line('quiz', 'vote'), 's1', 0); expect(at(middle.definition, 's1').stage['source']).toEqual({ nodeKey: middle.key, stageKey: 'main' });
    expect(middle.definition.edges.map(edge => [edge.from, edge.to])).toEqual([['s0', middle.key], [middle.key, 's1']]);
    const start = withWritingBefore(line('mostlikely', 'quiz'), 's0', 0); expect(start.definition.startNodeKey).toBe(start.key); expect(at(start.definition, 's0').stage['sources']).toEqual([{ nodeKey: start.key, stageKey: 'main' }]);
  });
});
