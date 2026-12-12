import { replaceScene } from '../../src/editor/scene/replace-scene.js';
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { lineUp, straightenAll, bendKey, bendsOf, isBendKey, pointOnRoute, routeSegments, routedPath, withBends, duplicateScenes, pasteScenes, addScene, SCENE_TYPES, SCENE_VARIANTS, addConnectedScene, autoLayout, CARD_WIDTH, COLUMN_STEP, cardHeight, connect, connectProblem, deleteScene, freeSpot, GRID, inputPort, outputPort, PORT_Y, quizKind, SCENE_GROUPS, setRouteOptions, snapCard, withDuelContest, withMinigame, withQuizKind, type Definition, type Stage } from '../../src/editor/model.js';
import { toDoc } from '../../src/editor/live/document.js';
import { followingScenes, insertTeamsBefore, placeUnplaced, playsInTeams } from '../../src/editor/model.js';

const scene = (key: string) => ({ key, stages: [{ key: 'main', kind: 'info', title: key, prompt: key, durationMs: null }] });
const choice = (key: string) => ({ key, stages: [{ key: 'main', kind: 'route', prompt: 'Which way?', durationMs: null, options: [{ key: 'left', label: 'Left' }, { key: 'right', label: 'Right' }], decide: { method: 'host' } }] });
const game = (): Definition => ({ formatVersion: 2, title: 'T', startNodeKey: 'a', nodes: [scene('a'), choice('b'), scene('c'), scene('d')],
  edges: [{ key: 'ab', from: 'a', to: 'b' }, { key: 'bc', from: 'b', to: 'c', option: 'left' }] });

it('offers 8-ball only as a head-to-head scene and authors a pool duel', () => {
  expect(SCENE_VARIANTS.minigame?.some(variant => variant.key === 'eight-ball')).toBe(false);
  expect(SCENE_VARIANTS.duel?.filter(variant => variant.key === 'eight-ball')).toHaveLength(1);
  expect(addScene(game(), 'duel', 'eight-ball').definition.nodes.at(-1)?.stages[0]).toMatchObject({
    kind: 'duel', contest: { kind: 'game', game: 'eight-ball' },
  });
});

it('inserts Pick teams before a route rejoin while keeping both choice options', () => {
  const definition = game();
  definition.edges.push({ key: 'b-right', from: 'b', to: 'c', option: 'right' });
  const { key, definition: next } = insertTeamsBefore(definition, 'c');
  expect(next.edges.filter(edge => edge.from === 'b')).toEqual([
    { key: 'bc', from: 'b', to: key, option: 'left' }, { key: 'b-right', from: 'b', to: key, option: 'right' },
  ]);
  expect(next.edges.find(edge => edge.from === key)?.to).toBe('c');
  expect(next.startNodeKey).toBe('a');
});

it('adds an End teams scene, unconnected, with every new Pick teams scene, and places it under it', () => {
  const { key, definition } = addScene(game(), 'teams');
  const pick = definition.nodes.find(node => node.key === key)!; const end = definition.nodes.at(-1)!;
  expect(pick.stages[0]).toMatchObject({ kind: 'teams', follow: true });
  expect(end.stages[0]).toMatchObject({ kind: 'info', endTeams: true });
  expect(definition.edges.some(edge => edge.from === end.key || edge.to === end.key)).toBe(false);
  const placed = placeUnplaced(definition, { a: { x: 0, y: 0 }, b: { x: 288, y: 0 }, c: { x: 576, y: 0 }, d: { x: 864, y: 0 }, [key]: { x: 1152, y: 0 } });
  expect(placed[end.key]!.x).toBe(1152); expect(placed[end.key]!.y).toBeGreaterThan(0);
});

it('knows which scenes follow a Pick teams scene\'s teams: after it, until End teams, unless they say otherwise', () => {
  const quiz = (key: string, play?: object) => ({ key, stages: [{ key: 'main', kind: 'collect', prompt: key, durationMs: null, input: { kind: 'text', maxLength: 50 }, scoring: { kind: 'none' }, ...(play ? { play } : {}) }] });
  const definition: Definition = { formatVersion: 1, title: 'T', startNodeKey: 'q0', nodes: [quiz('q0'), { key: 'pick', stages: [{ key: 'main', kind: 'teams', prompt: 'Teams', durationMs: null, form: { split: { kind: 'count', teams: 2 }, formation: 'random' }, follow: true }] },
    quiz('q1'), quiz('q2', { kind: 'solo' }), { key: 'end', stages: [{ key: 'main', kind: 'info', title: 'Alone', prompt: 'Alone', durationMs: null, endTeams: true }] }, quiz('q3')],
    edges: [['q0', 'pick'], ['pick', 'q1'], ['q1', 'q2'], ['q2', 'end'], ['end', 'q3']].map(([from, to]) => ({ key: `${from}-${to}`, from: from!, to: to! })) };
  const following = followingScenes(definition);
  const inTeams = (key: string) => playsInTeams(definition, key, definition.nodes.find(node => node.key === key)!.stages[0]!, following);
  expect(['q0', 'q1', 'q2', 'q3'].map(inTeams)).toEqual([false, true, false, false]);
  // A Pick teams scene without follow (games made before it): nothing follows.
  const older = { ...definition, nodes: definition.nodes.map(node => node.key === 'pick' ? { ...node, stages: [{ ...node.stages[0]!, follow: undefined }] } : node) };
  expect(followingScenes(older).size).toBe(0);
});

it('gives a new Drive the bus scene the game\'s teams: following a Pick teams scene, its teams, or teams of two without any', () => {
  const pick = (follow: boolean) => ({ key: 'pick', stages: [{ key: 'main', kind: 'teams', prompt: 'Teams', durationMs: null, form: { split: { kind: 'count', teams: 2 }, formation: 'random' }, ...(follow ? { follow: true } : {}) }] });
  const bus = (definition: Definition) => addScene(definition, 'minigame', 'bus').definition.nodes.at(-1)!.stages[0]!['play'];
  expect(bus({ ...game(), nodes: [...game().nodes, pick(true)] })).toBeUndefined();
  expect(bus({ ...game(), nodes: [...game().nodes, pick(false)] })).toEqual({ kind: 'teams', lineup: { kind: 'game' }, answers: 'everyone', points: 'both' });
  expect(bus(game())).toMatchObject({ kind: 'teams', lineup: { kind: 'round' } });
  // Pass the pencil only works in teams, so it is always set to them.
  expect(addScene({ ...game(), nodes: [...game().nodes, pick(true)] }, 'minigame', 'relay-drawing').definition.nodes.at(-1)!.stages[0]!['play']).toMatchObject({ kind: 'teams', lineup: { kind: 'game' } });
});

describe('replacing a scene type', () => {
  it('keeps the selected node, start, and edges and prevents accidental route loss', () => {
    const definition = game();
    const node = definition.nodes[1]!;
    const result = replaceScene(definition, node, { type: 'writing' });
    expect(result).toMatchObject({ startNodeKey: 'a', edges: [{ key: 'ab', from: 'a', to: 'b' }, { key: 'bc', from: 'b', to: 'c' }] });
    if (typeof result !== 'string') expect(result.nodes[1]).toMatchObject({ key: 'b', stages: [{ key: 'main', input: { kind: 'text' } }] });
    const split = { ...definition, edges: [...definition.edges, { key: 'bd', from: 'b', to: 'd', option: 'right' }] };
    expect(replaceScene(split, node, { type: 'quiz' })).toBe('routes');
  });

  it('preserves a vote source when it is still compatible and blocks replacing it with a quiz', () => {
    const writing = addScene(game(), 'writing');
    const vote = addScene(writing.definition, 'vote');
    const source = writing.definition.nodes.at(-1)!;
    expect(replaceScene(vote.definition, source, { type: 'quiz' })).toBe('votes');
    const result = replaceScene(vote.definition, source, { type: 'upload' });
    expect(result).toMatchObject({ nodes: expect.arrayContaining([
      expect.objectContaining({ key: vote.key, stages: [expect.objectContaining({ source: { nodeKey: source.key, stageKey: 'main' } })] }),
    ]) });
  });
});

describe('editor snapping', () => {
  it('lands cards on the grid', () => {
    fc.assert(fc.property(fc.integer({ min: -2000, max: 2000 }), fc.integer({ min: -2000, max: 2000 }), (x, y) => {
      const { point } = snapCard(game(), { z: { x: 5000, y: 5000 } }, 'a', { x, y });
      expect(point.x % GRID === 0 && point.y % GRID === 0).toBe(true);
    }));
  });
  it('pulls a card level with the port that feeds it, so the line runs straight', () => {
    const definition = game(); const positions = { a: { x: 0, y: 0 }, b: { x: 360, y: 0 }, c: { x: 720, y: 300 } };
    const port = outputPort(definition.nodes[1]!, positions.b, 'left');
    const { point, guides } = snapCard(definition, positions, 'c', { x: 720, y: port.y - PORT_Y + 9 });
    expect(inputPort(point).y).toBe(port.y); expect(guides.y).toBe(port.y);
  });
  it('aligns with another card’s left edge when close', () => {
    const { point, guides } = snapCard(game(), { a: { x: 0, y: 0 }, d: { x: 480, y: 600 } }, 'c', { x: 489, y: 300 });
    expect(point.x).toBe(480); expect(guides.x).toBe(480);
  });
  it('moves a dropped card off any card it would overlap', () => {
    const definition = game(); const positions = { a: { x: 0, y: 0 }, c: { x: 0, y: 0 } };
    const spot = freeSpot(definition, positions, 'c', { x: 0, y: 0 });
    expect(spot.y).toBeGreaterThanOrEqual(cardHeight(definition.nodes[0]!) + GRID);
  });
  it('lays out every scene on the grid without overlaps', () => {
    const definition = game(); const positions = autoLayout(definition);
    const keys = Object.keys(positions); expect(keys.sort()).toEqual(['a', 'b', 'c', 'd']);
    for (const [i, a] of keys.entries()) for (const b of keys.slice(i + 1)) {
      const p = positions[a]!; const q = positions[b]!;
      const apart = p.x + CARD_WIDTH <= q.x || q.x + CARD_WIDTH <= p.x || p.y + 300 <= q.y || q.y + 300 <= p.y || p.x !== q.x;
      expect(apart || Math.abs(p.y - q.y) >= 168).toBe(true);
    }
  });
});

describe('editor connections', () => {
  it('gives each output one connection, replacing the old one', () => {
    const next = connect(game(), 'a', undefined, 'd');
    expect(next.edges.filter(edge => edge.from === 'a').map(edge => edge.to)).toEqual(['d']);
    const routed = connect(next, 'b', 'right', 'd');
    expect(routed.edges.filter(edge => edge.from === 'b').map(edge => [edge.option, edge.to]).sort()).toEqual([['left', 'c'], ['right', 'd']]);
  });
  it('refuses circles, self-connections and two options to the same scene', () => {
    const definition = game();
    expect(connectProblem(definition, 'c', undefined, 'a')).toBe('circle');
    expect(connectProblem(definition, 'c', undefined, 'c')).toBe('self');
    expect(connectProblem(definition, 'b', 'right', 'c')).toBe('same-scene');
    expect(connect(definition, 'c', undefined, 'a')).toBe(definition);
  });
  it('removes a route option’s connection with the option, and keeps a start scene when deleting', () => {
    const definition = connect(game(), 'b', 'right', 'd');
    const fewer = setRouteOptions(definition, 'b', [{ key: 'left', label: 'Left' }]);
    expect(fewer.edges.some(edge => edge.option === 'right')).toBe(false);
    const withoutStart = deleteScene(definition, 'a');
    expect(withoutStart.startNodeKey).toBe('b'); expect(withoutStart.edges.some(edge => edge.from === 'a' || edge.to === 'a')).toBe(false);
  });
  it('adds a scene already connected, switching older games to the branching format when needed', () => {
    const old = { ...game(), formatVersion: 1, nodes: [scene('a')], edges: [] };
    const added = addConnectedScene(old, 'route', 'a', undefined);
    expect(added.definition.formatVersion).toBe(2);
    expect(added.definition.edges).toEqual([expect.objectContaining({ from: 'a', to: added.key })]);
  });
});

describe('editor scene types and arrow handles', () => {
  it('offers every scene type, each with a valid starting part', () => {
    for (const { type } of SCENE_TYPES) {
      const { definition, key } = addScene(game(), type);
      const node = definition.nodes.find(candidate => candidate.key === key)!;
      expect(node.stages).toHaveLength(1); expect(typeof node.stages[0]!.kind).toBe('string');
    }
  });
  it('places a handle on the same straight segments used to draw the arrow', () => {
    const from = { x: 0, y: 0 }; const end = { x: 480, y: 96 };
    const route = routeSegments(from, end);
    expect(routedPath(route)).toBe('M 0 0 L 240 0 L 240 96 L 480 96');
    expect(pointOnRoute(route, 0.5)).toEqual({ x: 240, y: 48 });
    expect(pointOnRoute(route, 1)).toEqual(end);
  });
});

describe('copying scenes', () => {
  const writing = (key: string) => ({ key, stages: [{ key: 'main', kind: 'collect', prompt: 'Joke', durationMs: null, input: { kind: 'text', maxLength: 50 }, scoring: { kind: 'none' } }] });
  const vote = (key: string, source: string) => ({ key, stages: [{ key: 'main', kind: 'vote', prompt: 'Vote', durationMs: null, source: { nodeKey: source, stageKey: 'main' }, awardPerVoteMilli: '0' }] });
  const base = (): Definition => ({ formatVersion: 1, title: 'C', startNodeKey: 'a', nodes: [scene('a'), writing('w'), vote('v', 'w')], edges: [{ key: 'aw', from: 'a', to: 'w' }, { key: 'wv', from: 'w', to: 'v' }] });
  const at = { a: { x: 0, y: 0 }, w: { x: 360, y: 0 }, v: { x: 720, y: 0 } };
  it('duplicates scenes with the connections between them, renames them, and points copied votes at the copied round', () => {
    const result = duplicateScenes(base(), at, ['w', 'v']);
    expect(result.keys).toEqual(['w-copy-1', 'v-copy-1']);
    expect(result.definition.edges.filter(edge => edge.from.endsWith('copy-1'))).toEqual([expect.objectContaining({ from: 'w-copy-1', to: 'v-copy-1' })]);
    expect(result.definition.edges.some(edge => edge.from === 'a' && edge.to === 'w-copy-1')).toBe(false);
    expect(result.definition.nodes.find(node => node.key === 'v-copy-1')!.stages[0]!['source']).toEqual({ nodeKey: 'w-copy-1', stageKey: 'main' });
    expect(result.positions['w-copy-1']).toEqual({ x: 360 + GRID * 2, y: GRID * 2 });
    // Copying a copy does not stack suffixes.
    expect(duplicateScenes(result.definition, result.positions, ['w-copy-1']).keys).toEqual(['w-copy-2']);
  });
  it('pastes into another game without clashing names, keeping a vote that points outside the copy as it was', () => {
    const other: Definition = { formatVersion: 1, title: 'O', startNodeKey: 'w', nodes: [writing('w')], edges: [] };
    const result = pasteScenes(other, { w: { x: 0, y: 0 } }, base(), at, ['v'], { x: 0, y: 0 });
    expect(result.definition.nodes.map(node => node.key)).toEqual(['w', 'v-copy-1']);
    expect(result.definition.nodes[1]!.stages[0]!['source']).toEqual({ nodeKey: 'w', stageKey: 'main' });
    const routed = pasteScenes(other, {}, game(), {}, ['b', 'c'], { x: 0, y: 0 });
    expect(routed.definition.formatVersion).toBe(2);
  });
});

describe('a quiz question’s kind', () => {
  const quiz = (): Stage => addScene({ formatVersion: 2, title: 'T', startNodeKey: 'a', nodes: [scene('a')], edges: [] }, 'quiz').definition.nodes[1]!.stages[0]!;
  it('starts as big tiles and switches layout without touching the answers', () => {
    const stage = quiz(); expect(quizKind(stage['input'] as never)).toBe('tiles');
    const list = withQuizKind(stage, 'list');
    expect(quizKind(list['input'] as never)).toBe('list'); expect((list['input'] as { options: unknown })['options']).toEqual((stage['input'] as { options: unknown })['options']);
  });
  it('true or false sets the two answers, and leaving it starts from fresh answers with a valid correct one', () => {
    const trueFalse = withQuizKind(withQuizKind(quiz(), 'list'), 'true-false');
    expect(quizKind(trueFalse['input'] as never)).toBe('true-false');
    expect(trueFalse['scoring']).toMatchObject({ correctChoiceKey: 'true' });
    const back = withQuizKind(trueFalse, 'list');
    const options = (back['input'] as { options: { key: string }[] }).options;
    expect(quizKind(back['input'] as never)).toBe('list');
    expect(options.map(option => option.key)).toContain((back['scoring'] as { correctChoiceKey: string }).correctChoiceKey);
  });
});

describe('the add menu’s tabs', () => {
  it('put every scene type in exactly one tab', () => {
    const grouped = SCENE_GROUPS.flatMap(group => group.types);
    expect([...grouped].sort()).toEqual(SCENE_TYPES.map(type => type.type).sort());
  });
});

describe('changing the game of a minigame or duel', () => {
  const blank = (): Definition => ({ formatVersion: 2, title: 'T', startNodeKey: 'a', nodes: [scene('a')], edges: [] });
  it('follows with the standard title, but keeps one the author wrote', () => {
    const definition = blank(); const tap = addScene(definition, 'minigame', 'tap-race').definition.nodes[1]!.stages[0]!;
    expect(withMinigame(tap, 'reaction', definition).prompt).toBe('Reaction duel!');
    expect(withMinigame({ ...tap, prompt: 'Fastest thumbs win' }, 'reaction', definition).prompt).toBe('Fastest thumbs win');
  });
  it('starts from the new minigame’s own settings and timer', () => {
    const definition = blank(); const tap = { ...addScene(definition, 'minigame', 'tap-race').definition.nodes[1]!.stages[0]!, settings: { raceMs: 5000 }, durationMs: 99_000 };
    const next = withMinigame(tap, 'stop-clock', definition);
    expect(next['settings']).toBeUndefined(); expect(next.durationMs).not.toBe(99_000);
  });
  it('a duel follows the way it is won, keeping a question the author wrote', () => {
    const duel = addScene(blank(), 'duel').definition.nodes[1]!.stages[0]!;
    const chess = withDuelContest(duel, 'chess');
    expect(chess['contest']).toEqual({ kind: 'game', game: 'chess' }); expect(chess.prompt).toBe('Chess duel! Who wins?');
    expect(withDuelContest(chess, 'host')['contest']).toEqual({ kind: 'host' });
    expect(withDuelContest({ ...chess, prompt: 'Loser buys the next round' }, 'tictactoe').prompt).toBe('Loser buys the next round');
  });
});

describe('tidying a long game', () => {
  const line = (count: number): Definition => ({ formatVersion: 2, title: 'Long', startNodeKey: 's0',
    nodes: Array.from({ length: count }, (_, index) => scene(`s${index}`)), edges: Array.from({ length: count - 1 }, (_, index) => ({ key: `e${index}`, from: `s${index}`, to: `s${index + 1}` })) });
  const box = (definition: Definition) => { const all = Object.values(autoLayout(definition)); return { width: Math.max(...all.map(point => point.x)) + CARD_WIDTH, height: Math.max(...all.map(point => point.y)) + 192, rows: new Set(all.map(point => point.y)).size }; };
  it('wraps into rows that keep the game about screen-shaped, without overlapping cards', () => {
    const definition = line(24); const positions = autoLayout(definition); const { width, height, rows } = box(definition);
    expect(rows).toBeGreaterThan(1);
    expect(width / height).toBeGreaterThan(1); expect(width / height).toBeLessThan(3);
    const spots = Object.values(positions).map(point => `${point.x},${point.y}`); expect(new Set(spots).size).toBe(spots.length);
  });
  it('keeps a short game on one row', () => {
    expect(box(line(5)).rows).toBe(1);
  });
  it('can lay a long game out in one line instead', () => {
    const positions = autoLayout(line(24), { oneRow: true });
    expect(new Set(Object.values(positions).map(point => point.y)).size).toBe(1);
    expect(new Set(Object.values(positions).map(point => point.x)).size).toBe(24);
  });
  it('lines up selected scenes in their order, evenly spaced, leaving the rest and the bend points alone', () => {
    const definition = line(4);
    const positions = withBends({ s0: { x: 480, y: 96 }, s1: { x: 0, y: 240 }, s2: { x: 960, y: 0 }, s3: { x: 24, y: 24 } }, 'e0', [{ x: 5, y: 5 }]);
    const row = lineUp(definition, positions, ['s0', 's1', 's2'], 'row');
    // Left to right as they were (s1, s0, s2), starting where the leftmost was, level with it.
    expect([row['s1'], row['s0'], row['s2']]).toEqual([{ x: 0, y: 240 }, { x: COLUMN_STEP, y: 240 }, { x: 2 * COLUMN_STEP, y: 240 }]);
    expect(row['s3']).toEqual({ x: 24, y: 24 }); expect(bendsOf(row, 'e0')).toEqual([{ x: 5, y: 5 }]);
    const column = lineUp(definition, positions, ['s0', 's1', 's2'], 'column');
    expect([column['s2'], column['s0'], column['s1']].map(point => point!.x)).toEqual([960, 960, 960]);
    expect(column['s0']!.y - column['s2']!.y).toBe(cardHeight(definition.nodes[0]!) + GRID * 2);
    // One scene is nothing to line up.
    expect(lineUp(definition, positions, ['s0'], 'row')).toBe(positions);
  });
  it('straightens every arrow at once and keeps the scenes', () => {
    const positions = withBends(withBends({ a: { x: 0, y: 0 } }, 'ab', [{ x: 10, y: 20 }]), 'bc', [{ x: 1, y: 2 }, { x: 3, y: 4 }]);
    expect(straightenAll(positions)).toEqual({ a: { x: 0, y: 0 } });
  });
  it('runs an arrow into the next row along the gap between the rows', () => {
    const route = routeSegments({ x: 1488, y: 96 }, { x: 0, y: 600 });
    expect(routedPath(route)).toBe('M 1488 96 L 1536 96 L 1536 384 L -48 384 L -48 600 L 0 600');
    expect(pointOnRoute(route, 0.5)).toEqual({ x: 780, y: 384 });
  });
});

describe('bend points on an arrow', () => {
  it('are kept with the positions and replaced as a whole', () => {
    const positions = withBends({ a: { x: 0, y: 0 } }, 'ab', [{ x: 10, y: 20 }, { x: 30, y: 40 }]);
    expect(bendsOf(positions, 'ab')).toEqual([{ x: 10, y: 20 }, { x: 30, y: 40 }]);
    expect(positions['a']).toEqual({ x: 0, y: 0 });
    const one = withBends(positions, 'ab', [{ x: 5, y: 5 }]);
    expect(bendsOf(one, 'ab')).toEqual([{ x: 5, y: 5 }]); expect(Object.keys(one).filter(isBendKey)).toHaveLength(1);
    expect(bendsOf(withBends(one, 'ab', []), 'ab')).toEqual([]);
  });
  it('make the arrow pass through them, still leaving and arriving horizontally', () => {
    const from = { x: 0, y: 0 }; const to = { x: 400, y: 0 };
    const route = routeSegments(from, to, [{ x: 192, y: 288 }]);
    expect(routedPath(route)).toBe('M 0 0 L 96 0 L 96 288 L 192 288 L 288 288 L 288 0 L 400 0');
    expect(pointOnRoute([route[0]!], 0.5)).toEqual({ x: 96, y: 144 });
    expect(pointOnRoute(routeSegments(from, to, [{ x: 192, y: 0 }]), 0.75)).toEqual({ x: 300, y: 0 });
  });
  it('are not cards: snapping ignores them', () => {
    const definition = game(); const positions = withBends({ a: { x: 0, y: 0 }, c: { x: 600, y: 600 } }, 'ab', [{ x: 487, y: 312 }]);
    expect(snapCard(definition, positions, 'c', { x: 489, y: 900 }).guides.x).toBeNull();
  });
  it('are saved only for arrows that still exist', () => {
    const definition = game();
    const doc = toDoc({ definition, positions: withBends(withBends({ a: { x: 0, y: 0 } }, 'ab', [{ x: 1, y: 2 }]), 'gone', [{ x: 3, y: 4 }]) });
    expect(Object.keys(doc.editor!.positions!).sort()).toEqual(['a', bendKey('ab', 0)]);
  });
});
