import { HangmanWordSchema } from '@party/contracts';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { importDefinition } from '../../src/authoring/import.js';
import { inspectDefinition } from '../../src/authoring/drafts.js';
import { resolveTheme, ThemeSchema } from '@party/contracts';
import { maxPathStages } from '../../src/game/graph.js';
import { builtInGames } from '../../src/game/templates.js';

const guide = readFileSync(new URL('../../../../docs/guides/importing-games.md', import.meta.url), 'utf8');
const instructions = guide.slice(guide.indexOf('<!-- ai-instructions:start -->'), guide.indexOf('<!-- ai-instructions:end -->'));
// The short game the AI instructions show, and a game that uses nearly every feature (checked in detail below).
const shortExample = /```json\s*([\s\S]*?)```/.exec(instructions)![1]!;
const example = readFileSync(new URL('./every-feature-game.json', import.meta.url), 'utf8');
const check = (text: string) => { const definition = importDefinition(text); expect(definition).not.toBeNull(); return { issues: inspectDefinition(definition).issues, definition: definition! }; };

describe('importing a game from text', () => {
  it('imports the full guide\'s example (the one the host menu shows and offers to import) with no problems', () => {
    const section = guide.slice(guide.indexOf('## Full example'), guide.indexOf('<!-- ai-instructions:start -->'));
    const { issues, definition } = check(/```json\s*([\s\S]*?)```/.exec(section)![1]!);
    expect(issues).toEqual([]);
    const game = definition as { nodes: { key: string }[]; edges: { from: string; to: string }[] };
    expect(game.nodes.map(node => node.key)).toEqual(['hello', 'q1', 'joke', 'best', 'path', 'tune', 'doodle', 'scores']);
    expect(game.edges.filter(edge => edge.from === 'path').map(edge => edge.to).sort()).toEqual(['doodle', 'tune']);
    // A plain list with the wooden spoon keeps it (it is not one of the old stats).
    expect(definition).toMatchObject({ finale: { awards: [{ rule: 'winner' }, { rule: 'mostCorrect' }, { rule: 'fewest' }], seconds: 8 } });
  });
  it('keeps how the end awards move on: the host stepping through them, or the seconds each, kept within 3 to 60', () => {
    expect(check(JSON.stringify({ title: 'A', awardsAuto: false, awardSeconds: 500, scenes: [{ type: 'quiz', question: 'Q?', answers: ['a', 'b'], correct: 'a' }] })).definition)
      .toMatchObject({ finale: { auto: false, seconds: 60 } });
  });
  it('takes the end screen\'s own title, confetti and picture, beside the awards, and nothing it does not know', () => {
    const quiz = [{ type: 'quiz', question: 'Q?', answers: ['a', 'b'], correct: 'a' }];
    const picture = { id: '1c6f3f6e-9d2a-4f3c-8a1e-2c4d6e8f0a1b', kind: 'image' };
    expect(check(JSON.stringify({ title: 'A', awards: ['winner'], endScreen: { title: 'Champions!', confetti: false, picture }, scenes: quiz })).definition)
      .toMatchObject({ finale: { stats: ['winner'], title: 'Champions!', confetti: false, picture } });
    expect(check(JSON.stringify({ title: 'A', endScreen: { title: 'Champions!' }, scenes: quiz })).definition).toMatchObject({ finale: { title: 'Champions!' } });
    expect(check(JSON.stringify({ title: 'A', endScreen: { title: 'Champions!', sparkles: true }, scenes: quiz })).definition).not.toHaveProperty('finale');
  });
  it('takes a scene\'s own intro and results screens', () => {
    const results = { graphic: 'birthday', background: 'dots', textBoxes: [{ key: 'yes', text: 'It was a!', placement: { x: 50, y: 80, width: 40 } }] };
    const scene = { type: 'quiz', question: 'Q?', answers: ['a', 'b'], correct: 'a', explain: 'One try.', screens: { intro: { colors: { background: '#112233' } }, results } };
    const { issues, definition } = check(JSON.stringify({ title: 'A', scenes: [scene] }));
    expect(issues).toEqual([]);
    expect(definition).toMatchObject({ nodes: [{ stages: [{ screens: { intro: { colors: { background: '#112233' } }, results } }] }] });
  });
  it('takes a scene\'s steps before and after it, only on a scene people play', () => {
    const scene = { type: 'quiz', question: 'Q?', answers: ['a', 'b'], correct: 'a', before: { title: true }, after: { right: true, leader: true } };
    const { issues, definition } = check(JSON.stringify({ title: 'A', scenes: [scene] }));
    expect(issues).toEqual([]);
    expect(definition).toMatchObject({ nodes: [{ stages: [{ before: { title: true }, after: { right: true, leader: true } }] }] });
    expect(check(JSON.stringify({ title: 'A', scenes: [{ type: 'cutscene', title: 'Hi', text: 'Hi', after: { leader: true } }] })).issues).not.toEqual([]);
  });
  it('keeps a leader step that shows only when somebody new leads', () => {
    const scene = (leader: unknown) => ({ type: 'quiz', question: 'Q?', answers: ['a', 'b'], correct: 'a', after: { leader } });
    const { issues, definition } = check(JSON.stringify({ title: 'A', scenes: [scene({ when: 'new', heading: 'Top dog' })] }));
    expect(issues).toEqual([]);
    expect(definition).toMatchObject({ nodes: [{ stages: [{ after: { leader: { when: 'new', heading: 'Top dog' } } }] }] });
    expect(check(JSON.stringify({ title: 'A', scenes: [scene({ when: 'sometimes' })] })).issues).not.toEqual([]);
  });
  it('takes the break screen\'s own picture, and only a library image', () => {
    const quiz = [{ type: 'quiz', question: 'Q?', answers: ['a', 'b'], correct: 'a' }];
    const breakPicture = { id: '1c6f3f6e-9d2a-4f3c-8a1e-2c4d6e8f0a1b', kind: 'image' };
    expect(check(JSON.stringify({ title: 'A', breakPicture, scenes: quiz })).definition).toMatchObject({ breakPicture });
    expect(check(JSON.stringify({ title: 'A', breakPicture: { ...breakPicture, kind: 'video' }, scenes: quiz })).definition).not.toHaveProperty('breakPicture');
  });
  it('takes what a scene\'s phones show: their own title and text, the question, its size and colour', () => {
    const phone = { title: 'Look up!', text: 'Tap the capital.', question: true, scale: 140, color: '#ffcc00' };
    const { issues, definition } = check(JSON.stringify({ title: 'A', scenes: [{ type: 'quiz', question: 'Q?', answers: ['a', 'b'], correct: 'a', phone }] }));
    expect(issues).toEqual([]);
    expect(definition).toMatchObject({ nodes: [{ stages: [{ phone }] }] });
  });
  it('imports the example from the AI instructions with no problems, its routes coming back together', () => {
    const { issues, definition } = check(shortExample);
    expect(issues).toEqual([]);
    const { edges } = definition as { edges: { from: string; to: string }[] };
    expect(edges.filter(edge => edge.to === 'round-final').map(edge => edge.from).sort()).toEqual(['portrait', 'statue']);
  });
  it('Draw together: ideas next to the game, numbers within their limits, unusable ideas and impossible combinations left out', () => {
    const { issues, definition } = check(JSON.stringify({ title: 'Draw', scenes: [{ id: 'a', type: 'minigame', game: 'draw-together', ideas: ['A dog drives a car', 'a dog drives a car!', 'x', 7], scenes: 99, linesUp: true, settings: { way: 'each', fill: false, points: { bet: -4 } } }] }));
    expect(issues).toEqual([]);
    expect((definition as { nodes: { stages: Record<string, unknown>[] }[] }).nodes[0]!.stages[0]).toMatchObject({ settings: { way: 'each', scenes: 5, drawSeconds: 45, linesUp: false, ideas: ['A dog drives a car'], fill: false, points: { gotIt: 10, bet: 0 } } });
  });
  it('imports a game with nearly every feature with every setting right and no problems', () => {
    const { issues, definition } = check(example);
    expect(issues).toEqual([]);
    const game = definition as { formatVersion: number; nodes: { key: string; stages: Record<string, unknown>[] }[]; edges: { from: string; to: string; option?: string }[] };
    expect(game.formatVersion).toBe(2);
    expect(game).toMatchObject({ idleCloseMinutes: 30, autoRevealSeconds: 2, getReadySeconds: 3, presentation: { theme: { preset: 'neptune', font: 'rounded', headingFont: 'condensed', timerShowNumbers: false }, translations: { nl: { 'answer.saved': 'Je antwoord is binnen!' } } } });
    const stage = (key: string) => game.nodes.find(node => node.key === key)!.stages[0]!;
    expect(stage('welcome')).toMatchObject({ youtube: { videoId: 'M7lc1UVf-VE', startSeconds: 5, endSeconds: 15 }, mediaLayout: { position: 'left', size: 'wide' } });
    expect(inspectDefinition(definition).definition?.nodes.find(node => node.key === 'welcome')?.stages[0]).toMatchObject({
      titlePlacement: { x: 25.5, y: 18, width: 40, rotation: -5 },
      promptPlacement: { x: 65, y: 44.5, width: 48 },
      hostNotes: 'Welcome everyone.\n\nWait until everyone has joined before continuing.',
      prompt: 'Grab your phone.\n\nClosest cuts and best guesses earn points.',
      textBoxes: [
        { key: 'reminder', size: 'small', verticalAlign: 'bottom', lines: 2, layout: { width: 5, startColumn: 1, rotation: -8 }, marks: [{ start: 7, end: 15, italic: true, color: '#ffcc55' }] },
        { key: 'next', placement: { x: 72.5, y: 64, width: 36 } },
      ],
    });
    expect(stage('warmup')).toMatchObject({ textBoxes: [{ key: 'awards', text: '', source: 'places', size: 'small' }], mediaLayout: { position: 'right', size: 'standard', imageWidth: 48, imageRotation: -12 }, translations: { nl: { prompt: 'Welke dag is het?', labels: { friday: 'Vrijdag' }, screens: { results: { weekend: 'Weekend!' } } } } });
    expect(stage('warmup')).toMatchObject({ kind: 'collect', durationMs: 15000, sharedTimerStyle: 'bar', timerPlacement: { x: 82, y: 15, width: 15 }, input: { kind: 'choice', options: [{ key: 'friday', label: 'Friday', marks: [{ start: 0, end: 3, italic: true }], placement: { x: 26.5, y: 61, width: 32, height: 14, rotation: -8 } }, { key: 'monday' }, { key: 'sunday' }] }, scoring: { kind: 'correct-choice', correctChoiceKey: 'friday', awardMilli: '5000' } });
    expect(stage('excuse-vote')).toMatchObject({ kind: 'vote', source: { nodeKey: 'excuse', stageKey: 'main' }, awardPerVoteMilli: '5000', voteMode: 'ranked', voteLimit: 3, resultCards: 'manual', durationMs: 40000 });
    expect(stage('finale')).toMatchObject({ input: { kind: 'order', items: [{ label: 'Walkman' }, { label: 'Discman' }, { label: 'iPod' }, { label: 'Smartphone' }] }, scoring: { kind: 'correct-order', correctOrder: ['walkman', 'discman', 'ipod', 'smartphone'], awardMilli: '15000' } });
    expect(stage('tower')).toMatchObject({ kind: 'collect', durationMs: 20_000, input: { kind: 'number', min: 0, max: 1000, step: 10, unit: 'm' }, scoring: { kind: 'closest-number', answer: 330, awardMilli: '10000', places: { kind: 'list', pointsMilli: ['5000'] } } });
    expect(game.edges.filter(edge => edge.from === 'choose')).toEqual([expect.objectContaining({ to: 'music', option: 'music' }), expect.objectContaining({ to: 'sculpture', option: 'physical' })]);
    expect(game.edges.filter(edge => edge.to === 'finale').map(edge => edge.from).sort()).toEqual(['sculpture', 'sprint']);
    expect(stage('sprint')).toMatchObject({ kind: 'minigame', game: 'speed-run', durationMs: 45_000, settings: { course: ['S...#..', '.##...#', '....#..', '##.#...', '......F'], scrambled: true } });
    expect(stage('cut')).toMatchObject({ kind: 'minigame', game: 'cut-the-line', durationMs: 20_000, presentation: { theme: { font: 'serif' } }, settings: { target: { mode: 'exact', value: 37 } }, scoring: { kind: 'within', distance: 5, pointsMilli: '10000' } });
    expect(stage('angle')).toMatchObject({ kind: 'minigame', game: 'match-the-angle', durationMs: 20_000, tiebreak: 'shared', placementMilli: ['10000', '6000', '3000'] });
    expect(stage('dots')).toMatchObject({ kind: 'minigame', game: 'count-the-dots', durationMs: 15_000, countdownSeconds: 3, settings: { viewSeconds: 6, count: { mode: 'range', min: 1, max: 500 }, allowOverlap: true, revealEasing: 'ease-in' } });
    expect(stage('coin')).toMatchObject({ kind: 'minigame', game: 'heads-or-tails', durationMs: 15_000, placementMilli: ['10000'], settings: { flip: 'host' } });
    expect(stage('bricks')).toMatchObject({ kind: 'minigame', game: 'brick-rally', durationMs: 60_000,
      settings: { lives: 3, map: expect.any(Array) } });
    expect(stage('graph')).toMatchObject({ kind: 'minigame', game: 'draw-the-graph', durationMs: 30_000,
      settings: { revealEasing: 'ease-out', graph: { visible: [10, 20, 35, 50], hidden: [55, 65, 62, 80], yLabel: 'Visitors', scale: { min: 0, max: 1000 }, splitAt: 0.4, source: 'Example dataset', sourceUrl: 'https://example.org/museum-visits', sourceNote: 'Annual admissions.' } } });
    expect(stage('roulette')).toMatchObject({ kind: 'minigame', game: 'red-or-black-roulette', durationMs: 30_000, settings: { betFloor: 50 } });
    expect(game).toMatchObject({ presentation: { phoneMenuIcons: { scores: 'star', games: 'wheel', packs: 'sparkles', blackjack: 'cards' } } });
    expect(stage('pool')).toMatchObject({ kind: 'duel', pick: 'random', durationMs: 20_000, betMilli: '2000', matchSeconds: 120,
      contest: { kind: 'game', game: 'eight-ball', settings: { ballBehavior: { preset: 'arcade' }, start: { side: 'random', percent: 30 }, felt: 'blue' } }, places: { kind: 'list', pointsMilli: ['10000'] } });
    // The minigame draw: a party choice decided by a draw, one minigame scene per game; the team game gets teams for that round.
    expect(stage('draw')).toMatchObject({ kind: 'route', durationMs: null, decide: { method: 'draw' }, options: [{ label: 'Tap race' }, { label: 'Relay drawing' }, { label: 'Draw together' }] });
    expect(game.edges.filter(edge => edge.from === 'draw').map(edge => edge.to)).toEqual(['draw-tap', 'draw-relay', 'draw-together']);
    expect(stage('draw-relay')).toMatchObject({ kind: 'minigame', game: 'relay-drawing', play: { kind: 'teams', lineup: { kind: 'round' } } });
    expect(stage('draw-together')).toMatchObject({ kind: 'minigame', game: 'draw-together', play: { kind: 'teams', lineup: { kind: 'round' } }, settings: { way: 'paper', sees: 'edge', moving: true, scenes: 2, drawSeconds: 60, guessSeconds: 40, choices: 2, decides: 'host',
      linesUp: true, points: { gotIt: 12, close: 5, bet: 2 }, ideas: ['A penguin misses the bus', 'Grandma wins the lottery'], wordLanguage: 'nl' } });
    expect(stage('draw-tap')).not.toHaveProperty('play');
    expect(stage('shared-draw')).toMatchObject({ kind: 'minigame', draw: [{ game: 'reaction' }, { game: 'stop-clock', durationMs: 20_000 }] });
    expect(game.edges.filter(edge => edge.from === 'shared-draw')).toEqual([{ key: 'shared-draw-to-draw', from: 'shared-draw', to: 'draw' }]);
    expect(stage('bricks')).toMatchObject({ game: 'brick-rally', durationMs: 60_000,
      settings: { map: expect.arrayContaining(['...........##+##5##.............', '.........##W######S##...........']) } });
    expect(stage('round-one')).toMatchObject({ kind: 'info', title: 'Round', prompt: 'Easy ones first', durationMs: 4000, newRound: { name: 'Warm-up', auto: true } });
    expect(stage('where')).toMatchObject({ kind: 'minigame', game: 'where-in-the-world', durationMs: 40_000,
      settings: { answer: { kind: 'spot', at: { lat: -45.0312, lon: 168.6626 }, name: 'Queenstown, New Zealand' }, view: 'globe', showCountry: true },
      scoring: { kind: 'halve', distance: 1500, pointsMilli: '1000000' } });
    // Several places drawn live in every room, the name as the clue, a faster reveal, and halving's extras.
    expect(stage('cities')).toMatchObject({ kind: 'minigame', game: 'where-in-the-world', settings: { draw: { pack: 'world-cities', level: 'medium', count: 5, live: true }, clue: 'name', split: true, map: { see: 'fog', fogKm: 900, tapCost: true, fogLines: false }, reveal: { speed: 'fast' } },
      scoring: { kind: 'halve', distance: 1500, pointsMilli: '1000000', full: 25 } });
    // The other map games (page 44): Whose flag? from the Countries pack, and the pin with a number after it.
    expect(stage('flags')).toMatchObject({ kind: 'minigame', game: 'where-in-the-world', settings: { play: 'flag', draw: { pack: 'countries', count: 5, live: true }, rules: { near: 700 } } });
    expect(stage('how-many')).toMatchObject({ kind: 'minigame', game: 'where-in-the-world', settings: { count: { ask: 'people', step: 10, share: 'half' } } });
    // Territory (page 46, boards 11–12): the game's map and battle time, and its step after the team round.
    expect(definition).toMatchObject({ territory: { map: 'europe', battleSeconds: 25, picks: 'turns' } });
    expect(stage('draw-relay')).toMatchObject({ after: { territory: { seconds: 25 } } });
    expect(stage('board')).toMatchObject({ kind: 'quizboard', board: { answerSeconds: 8, rows: [{ right: 100, wrong: 0 }, { right: 200, wrong: 100 }], categories: [{ name: 'Food' }, { name: 'Animals', squares: [{ question: 'What is a baby kangaroo called?', answer: 'Joey' }, { answer: 'Eight' }] }] } });
    expect(maxPathStages(inspectDefinition(definition).definition!)).toBe(27);
  });

  it('takes a country duel with its map, first-to and seconds (page 49, board 23)', () => {
    const { issues, definition } = check(JSON.stringify({ title: 'Duel night', scenes: [
      { id: 'duel', type: 'duel', question: 'Who knows Europe?', game: 'country-duel', settings: { map: 'europe', firstTo: 2, seconds: 15 } },
    ] }));
    expect(issues).toEqual([]);
    expect((definition as { nodes: { stages: Record<string, unknown>[] }[] }).nodes[0]!.stages[0]).toMatchObject({ kind: 'duel', contest: { kind: 'game', game: 'country-duel', settings: { map: 'europe', firstTo: 2, seconds: 15 } } });
  });

  it('explains a duel or Territory first only when the text says so, so older texts play as before', () => {
    const made = (ready: Record<string, unknown>) => { const { issues, definition } = check(JSON.stringify({ title: 'Duel night', territory: { map: 'europe', ...ready }, scenes: [
      { id: 'a', type: 'duel', question: 'Who?', game: 'rps', ...ready }, { id: 'b', type: 'duel', question: 'Who sings best?', ...ready }] }));
      expect(issues).toEqual([]); const game = definition as { territory: Record<string, unknown>; nodes: { stages: Record<string, unknown>[] }[] };
      return [game.territory['ready'], ...game.nodes.map(node => node.stages[0]!['ready'])]; };
    expect(made({})).toEqual([undefined, undefined, undefined]);
    // A duel the host judges has no game to explain.
    expect(made({ ready: true })).toEqual([true, true, undefined]);
  });

  it('gives writing, upload and drawing rounds host points with maxPoints (and places); without them they stay votable', () => {
    const { issues, definition } = check(JSON.stringify({ title: 'Art night', scenes: [
      { id: 'art', type: 'drawing', question: 'Draw a cat', maxPoints: 10, places: [10, 5] },
      { id: 'joke', type: 'writing', question: 'Tell a joke' },
      { id: 'joke-vote', type: 'vote', question: 'Best joke?', votesOn: 'joke' },
      { id: 'pic', type: 'upload', question: 'Your pet', maxPoints: 5 },
    ] }));
    expect(issues).toEqual([]);
    const stage = (key: string) => (definition as { nodes: { key: string; stages: Record<string, unknown>[] }[] }).nodes.find(node => node.key === key)!.stages[0]!;
    expect(stage('art')['scoring']).toEqual({ kind: 'judged', maxAwardMilli: '10000', places: { kind: 'list', pointsMilli: ['10000', '5000'] } });
    expect(stage('joke')['scoring']).toEqual({ kind: 'none' });
    expect(stage('pic')['scoring']).toEqual({ kind: 'judged', maxAwardMilli: '5000' });
  });

  it('names the teams of a Pick teams scene, filling missing names with the standard ones', () => {
    const { issues, definition } = check(JSON.stringify({ title: 'Named', scenes: [{ id: 'pick', type: 'pick-teams', teams: 3, names: ['Sharks', 'Jets'], colors: 'teams', naming: 'teams' }] }));
    expect(issues).toEqual([]);
    expect((definition as { nodes: { stages: Record<string, unknown>[] }[] }).nodes[0]!.stages[0]!['form']).toMatchObject({ names: ['Sharks', 'Jets', 'Green'], colors: 'teams', naming: 'teams' });
  });

  it('imports a minigame draw with a timer, so it draws by itself', () => {
    const { issues, definition } = check(JSON.stringify({ title: 'Draw night', scenes: [
      { id: 'pick', type: 'random-minigame', question: 'Which one?', seconds: 10, games: [{ label: 'Reaction', to: 'a' }, { label: 'Stop the clock', to: 'b' }] },
      { id: 'a', type: 'minigame', game: 'reaction', next: 'scores' }, { id: 'b', type: 'minigame', game: 'stop-clock', next: 'scores' },
      { id: 'scores', type: 'scoreboard', title: 'Scores' },
    ] }));
    expect(issues).toEqual([]);
    expect((definition as { nodes: { key: string; stages: unknown[] }[] }).nodes.find(node => node.key === 'pick')!.stages[0]).toMatchObject({ kind: 'route', durationMs: 10_000, decide: { method: 'draw' } });
  });

  it('imports shared font references and keeps game fonts across scene presets unless explicitly overridden', () => {
    const font = { id: 'ab99c61c-dace-4222-91db-aef612125c5a', name: 'Shared Font' };
    const { issues, definition } = check(JSON.stringify({ title: 'Font night', look: { theme: { font, headingFont: font } },
      scenes: [{ id: 'hello', type: 'info', question: 'Hello', look: { theme: { preset: 'neon', headingFont: 'mono' } } }] }));
    expect(issues).toEqual([]);
    const game = definition as { presentation: { theme: unknown }; nodes: { stages: { presentation: { theme: unknown } }[] }[] };
    const base = ThemeSchema.parse(game.presentation.theme);
    const scene = ThemeSchema.parse(game.nodes[0]!.stages[0]!.presentation.theme);
    expect(resolveTheme(base, scene)).toMatchObject({ font, headingFont: 'mono' });
    expect(resolveTheme(base, { ...scene, headingFont: undefined })).toMatchObject({ font, headingFont: font });
  });

  it('makes teams in a Pick teams scene and plays the rounds after it in them; a game without one is solo', () => {
    const { issues, definition } = check(JSON.stringify({ title: 'Team night', scenes: [
      { id: 'teams', type: 'pick-teams', teams: 3, how: 'host', captains: true },
      { id: 'q1', type: 'quiz', question: 'Longest river?', answers: ['Nile', 'Amazon'], correct: 'Nile', inTeams: true, captain: true },
      { id: 'q2', type: 'quiz', question: 'Two plus two?', answers: ['4', '5'], correct: '4' },
    ] }));
    expect(issues).toEqual([]);
    const stages = (definition as { nodes: { stages: Record<string, unknown>[] }[] }).nodes.map(node => node.stages[0]!);
    expect(stages[0]).toMatchObject({ kind: 'teams', form: { split: { kind: 'count', teams: 3 }, formation: 'host' }, captains: true });
    expect(stages[1]).toMatchObject({ play: { kind: 'teams', lineup: { kind: 'game' }, answers: 'captain' } });
    expect(stages[2]!['play']).toBeUndefined();
    // A round in teams with no Pick teams scene before it is a problem to fix, not a silent team game.
    const solo = check(JSON.stringify({ title: 'Oops', scenes: [{ id: 'q', type: 'quiz', question: 'Q?', answers: ['A', 'B'], correct: 'A', inTeams: true }] }));
    expect(solo.issues.map(issue => issue.message).join(' ')).toContain('Pick teams');
    // Elected captains: the teams have captains, and each team votes for its own.
    const elected = check(JSON.stringify({ title: 'Vote night', scenes: [{ id: 'teams', type: 'pick-teams', captains: 'elected' }, { id: 'q', type: 'quiz', question: 'Q?', answers: ['A', 'B'], correct: 'A', inTeams: true, captain: true }] }));
    expect(elected.issues).toEqual([]);
    expect((elected.definition as { nodes: { stages: Record<string, unknown>[] }[] }).nodes[0]!.stages[0]).toMatchObject({ captains: true, form: { captainPick: 'elected' } });
    // Teams made again: how their scores carry over (an unknown rule falls back to the standard: from zero).
    const again = (scores: string) => (check(JSON.stringify({ title: 'Again', scenes: [{ id: 't1', type: 'pick-teams' }, { id: 't2', type: 'pick-teams', scores }] })).definition as { nodes: { stages: Record<string, unknown>[] }[] }).nodes[1]!.stages[0]!;
    expect(again('redistribute')).toMatchObject({ carryover: 'redistribute' });
    expect(again('manual')).toMatchObject({ carryover: 'manual' });
    expect(again('sideways')).not.toHaveProperty('carryover');
  });

  it('imports a Pick teams scene whose later rounds follow its teams, a round played alone and an End teams scene', () => {
    const { issues, definition } = check(JSON.stringify({ title: 'Follow night', scenes: [
      { id: 'teams', type: 'pick-teams', captains: true, follow: true },
      { id: 'q1', type: 'quiz', question: 'Longest river?', answers: ['Nile', 'Amazon'], correct: 'Nile' },
      { id: 'q2', type: 'quiz', question: 'Two plus two?', answers: ['4', '5'], correct: '4', alone: true },
      { id: 'solo', type: 'end-teams' },
      { id: 'q3', type: 'quiz', question: 'Three plus three?', answers: ['6', '7'], correct: '6' },
    ] }));
    expect(issues).toEqual([]);
    const stages = (definition as { nodes: { stages: Record<string, unknown>[] }[] }).nodes.map(node => node.stages[0]!);
    expect(stages[0]).toMatchObject({ kind: 'teams', captains: true, follow: true });
    expect(stages[1]!['play']).toBeUndefined();
    expect(stages[2]).toMatchObject({ play: { kind: 'solo' } });
    expect(stages[3]).toMatchObject({ kind: 'info', title: 'Back to playing alone', endTeams: true });
  });

  it('imports Drive the bus with one bus for every team, its sips and the rainbow call left out', () => {
    const { issues, definition } = check(JSON.stringify({ title: 'Bus night', scenes: [
      { id: 'teams', type: 'pick-teams', follow: true },
      { id: 'bus', type: 'minigame', question: 'Drive the bus', game: 'bus', sips: [1, 1, 2, 3], rainbow: false, oneBus: true, seconds: 150 },
    ] }));
    expect(issues).toEqual([]);
    const stages = (definition as { nodes: { stages: Record<string, unknown>[] }[] }).nodes.map(node => node.stages[0]!);
    expect(stages[1]).toMatchObject({ kind: 'minigame', game: 'bus', settings: { sips: [1, 1, 2, 3], rainbow: false, oneBus: true } });
  });

  it('keeps a picture\'s alt text and a caption on scene media', () => {
    const media = { id: '00000000-0000-4000-8000-0000000000aa', kind: 'image', alt: 'A red bicycle against a canal', caption: 'Amsterdam, 1972' };
    const { issues, definition } = check(JSON.stringify({ title: 'Pictures', scenes: [{ id: 'q', type: 'quiz', question: 'Which city?', answers: ['Amsterdam', 'Rome'], correct: 'Amsterdam', media }] }));
    expect(issues).toEqual([]);
    expect((definition as { nodes: { stages: Record<string, unknown>[] }[] }).nodes[0]!.stages[0]!['media']).toEqual(media);
  });

  it('imports the game\'s own reactions and soundboard, leaving out what does not fit', () => {
    const { issues, definition } = check(JSON.stringify({ title: 'Party', ownReactions: ['🍻', 'Skol!', 'This text is far too long for a reaction'], soundboard: ['airhorn', 'kazoo', 'tada'], room: { soundboard: false },
      scenes: [{ id: 'q', type: 'quiz', question: 'Q?', answers: ['A', 'B'], correct: 'A' }] }));
    expect(issues).toEqual([]);
    expect(definition).toMatchObject({ ownReactions: [{ kind: 'emoji', text: '🍻' }, { kind: 'text', text: 'Skol!' }], soundboard: [{ kind: 'builtin', name: 'airhorn' }, { kind: 'builtin', name: 'tada' }], room: { soundboard: false } });
  });

  it('imports Undercover with its own word pairs and counts, the rest from the standard settings', () => {
    const { issues, definition } = check(JSON.stringify({ title: 'Spies', scenes: [{ id: 'a', type: 'minigame', game: 'undercover', pairs: [['koffie', 'thee']], undercovers: 2, mrWhite: false, seconds: 900 }] }));
    expect(issues).toEqual([]);
    expect((definition as { nodes: { stages: Record<string, unknown>[] }[] }).nodes[0]!.stages[0]).toMatchObject({ game: 'undercover', durationMs: 900_000,
      settings: { undercovers: 2, mrWhite: false, turnSeconds: 30, voteSeconds: 45, pairs: [['koffie', 'thee']] } });
  });

  it('imports Galgje with its own words (kept as written; played without accents) and lives, or the built-in words of a language', () => {
    const { issues, definition } = check(JSON.stringify({ title: 'Words', scenes: [
      { id: 'a', type: 'minigame', game: 'hangman', words: ['Crème brûlée', 'fiets'], lives: 5 },
      { id: 'b', type: 'minigame', game: 'Hangman', wordLanguage: 'nl' },
    ] }));
    expect(issues).toEqual([]);
    const [a, b] = (definition as { nodes: { stages: Record<string, unknown>[] }[] }).nodes.map(node => node.stages[0]!);
    expect(a).toMatchObject({ game: 'hangman', settings: { lives: 5, words: ['Crème brûlée', 'fiets'] } });
    expect(HangmanWordSchema.parse('Crème brûlée')).toBe('creme brulee');
    expect(b).toMatchObject({ game: 'hangman', settings: { lives: 7, wordLanguage: 'nl' } });
  });

  it('accepts the answer wrapped in code fences with chatter around it', () => {
    expect(check(`Sure! Here is your game:\n\n\`\`\`json\n${example}\n\`\`\`\nHave fun!`).issues).toEqual([]);
  });

  it('reports an invalid clip or translation in the imported scene', () => {
    const { issues } = check(JSON.stringify({ title: 'Invalid scene', scenes: [
      { type: 'cutscene', title: 'Test', youtube: { videoId: 'M7lc1UVf-VE', startSeconds: 10, endSeconds: 5 }, translations: { fr: { title: 'Test' } } },
    ] }));
    expect(issues.map(issue => issue.message).join(' ')).toMatch(/endSeconds|end time/i);
    expect(issues.map(issue => issue.message).join(' ')).toMatch(/translations/i);
  });

  it('takes a scene’s explanation: its own text, or true for a minigame’s standard one', () => {
    const { issues, definition } = check(JSON.stringify({ title: 'Explained', scenes: [
      { type: 'quiz', question: 'Capital?', answers: ['Canberra', 'Sydney'], correct: 'Canberra', explain: 'One try each.' },
      { type: 'minigame', question: 'Doors', game: 'lucky-doors', explain: true }] }));
    expect(issues).toEqual([]);
    // Rounds that earn points show them in their intro.
    expect((definition.nodes as { stages: { explain?: unknown }[] }[]).map(node => node.stages[0]!.explain)).toEqual([{ text: 'One try each.', points: true }, { points: true }]);
  });

  it('takes an intro with only the points, without them, on the shared screen only, or leaves it out where there are no points', () => {
    const picture = { id: '6f1c2d3e-4a5b-4c6d-8e9f-0a1b2c3d4e5f', kind: 'image' };
    const { issues, definition } = check(JSON.stringify({ title: 'Intros', scenes: [
      { type: 'quiz', question: 'Big one', answers: ['A', 'B'], correct: 'A', points: 50, showPoints: true },
      { type: 'quiz', question: 'Quiet', answers: ['A', 'B'], correct: 'A', explain: 'Read carefully.', showPoints: false },
      { type: 'minigame', question: 'Doors', game: 'lucky-doors', explain: { screenOnly: true, picture, points: false } },
      { type: 'poll', question: 'Tea or coffee?', answers: ['Tea', 'Coffee'], showPoints: true }] }));
    expect(issues).toEqual([]);
    expect((definition.nodes as { stages: { explain?: unknown }[] }[]).map(node => node.stages[0]!.explain)).toEqual([
      { points: true }, { text: 'Read carefully.' }, { picture, screenOnly: true }, undefined]);
  });

  it('takes Round scenes with their texts and options', () => {
    const { issues, definition } = check(JSON.stringify({ title: 'Rounds', scenes: [
      { type: 'round', name: 'Music', graphic: 'neon', parts: { number: { x: 30, y: 35, width: 20, scale: 1.5 }, name: { x: 120, y: 0, width: 5 } } },
      { type: 'round', name: 'Geography', title: 'Next up', text: 'Maps out', number: false, chip: false, seconds: 8, parts: { number: { x: 30, y: 35, width: 20, scale: 1.5, rotation: -8 } } },
      { type: 'round', title: 'Round {round}', text: '{roundName}', style: 'own', graphic: 'film', backdrop: true, auto: false }] }));
    expect(issues).toEqual([]);
    expect((definition.nodes as { stages: unknown[] }[]).map(node => node.stages[0])).toEqual([
      { key: 'main', kind: 'info', title: 'Round', prompt: 'Get ready!', durationMs: 5000, newRound: { name: 'Music', graphic: 'neon', auto: true } },
      // (parts outside the screen are dropped whole, so a broken import never moves half a graphic)
      { key: 'main', kind: 'info', title: 'Next up', prompt: 'Maps out', durationMs: 8000, newRound: { name: 'Geography', number: false, chip: false, auto: true, parts: { number: { x: 30, y: 35, width: 20, scale: 1.5, rotation: -8 } } } },
      { key: 'main', kind: 'info', title: 'Round {round}', prompt: '{roundName}', durationMs: null, newRound: { style: 'own', graphic: 'film', backdrop: true } }]);
  });

  it('turns newRound from before the Round scene into Round scenes', () => {
    const { issues, definition } = check(JSON.stringify({ title: 'Rounds', scenes: [
      { type: 'cutscene', title: 'Hi', text: 'Welcome', newRound: true }, { type: 'quiz', question: 'Capital?', answers: ['Canberra', 'Sydney'], correct: 'Canberra', newRound: 'Geography' },
      { type: 'cutscene', title: 'Exported', text: 'As exported', newRound: { name: 'Music' } }, { type: 'cutscene', title: 'No', text: 'Not a round', newRound: false }] }));
    expect(issues).toEqual([]);
    const nodes = definition.nodes as { key: string; stages: { kind: string; newRound?: unknown }[] }[];
    // The quiz gets a Round scene in front of it; the way in from the first scene goes through it.
    expect(nodes.map(node => [node.stages[0]!.kind, node.stages[0]!.newRound])).toEqual([['info', { style: 'own' }], ['info', { name: 'Geography', auto: true }], ['collect', undefined],
      ['info', { name: 'Music' }], ['info', undefined]]);
    const edges = definition.edges as { from: string; to: string }[];
    expect(edges.find(edge => edge.from === nodes[0]!.key)?.to).toBe(nodes[1]!.key);
    expect(edges.find(edge => edge.from === nodes[1]!.key)?.to).toBe(nodes[2]!.key);
  });

  it('takes a Show answers scene naming its rounds by id, with its layout and names', () => {
    const { issues, definition } = check(JSON.stringify({ title: 'Jokes', scenes: [
      { id: 'joke', type: 'writing', question: 'Best joke' }, { id: 'q', type: 'quiz', question: 'Capital?', answers: ['Canberra', 'Sydney'], correct: 'Canberra' },
      { id: 'again', type: 'show-answers', title: 'Your jokes', from: ['joke', 'q'], layout: 'all', names: 'shown' },
      { id: 'once', type: 'answers', from: 'joke' }] }));
    expect(issues).toEqual([]);
    const stages = (definition.nodes as { stages: object[] }[]).map(node => node.stages[0]);
    expect(stages[2]).toMatchObject({ kind: 'answers', prompt: 'Your jokes', layout: 'all', names: 'shown', sources: [{ nodeKey: 'joke', stageKey: 'main' }, { nodeKey: 'q', stageKey: 'main' }] });
    expect(stages[3]).toMatchObject({ kind: 'answers', layout: 'one', names: 'host', sources: [{ nodeKey: 'joke', stageKey: 'main' }] });
  });
  it('takes a Who wrote this? scene with its rounds, answers from before the game, timer and points', () => {
    const { issues, definition } = check(JSON.stringify({ title: 'Who', scenes: [
      { id: 'secret', type: 'writing', question: 'Your secret' },
      { id: 'guess', type: 'who-wrote-this', from: 'secret', beforeGame: true, seconds: 15, points: 3, foolPoints: 1 },
      { id: 'only', type: 'who-wrote-this', title: 'Before the party', beforeGame: true }] }));
    expect(issues).toEqual([]);
    const stages = (definition.nodes as { stages: object[] }[]).map(node => node.stages[0]);
    expect(stages[1]).toEqual({ key: 'main', kind: 'whowrote', prompt: 'Who wrote this?', durationMs: 15000, sources: [{ nodeKey: 'secret', stageKey: 'main' }], beforeGame: true, awardMilli: '3000', foolMilli: '1000' });
    expect(stages[2]).toMatchObject({ kind: 'whowrote', prompt: 'Before the party', durationMs: 20000, sources: [], awardMilli: '5000', foolMilli: '2000' });
  });
  it('takes Most likely to… with its statements (a list or lines), a writing round, shuffle and points', () => {
    const { issues, definition } = check(JSON.stringify({ title: 'Likely', scenes: [
      { id: 'dares', type: 'writing', question: 'Who is most likely to…' },
      { id: 'likely', type: 'most-likely-to', statements: ['forget their keys', ' ', 'win the lottery'], from: 'dares', shuffle: true, seconds: 15, points: 2 },
      { id: 'lines', type: 'most-likely-to', title: 'Most likely', statements: 'sing in the shower\neat cake' }] }));
    expect(issues).toEqual([]);
    const stages = (definition.nodes as { stages: object[] }[]).map(node => node.stages[0]);
    expect(stages[1]).toEqual({ key: 'main', kind: 'mostlikely', prompt: 'Who is most likely to…', durationMs: 15000, statements: ['forget their keys', 'win the lottery'],
      sources: [{ nodeKey: 'dares', stageKey: 'main' }], shuffle: true, awardMilli: '2000' });
    expect(stages[2]).toMatchObject({ kind: 'mostlikely', prompt: 'Most likely', durationMs: 20000, statements: ['sing in the shower', 'eat cake'], sources: [], awardMilli: '3000' });
  });
  it('takes a quiz board as text or as categories, with the points for wrong and the time to answer', () => {
    const { issues, definition } = check(JSON.stringify({ title: 'Boards', scenes: [
      { id: 'one', type: 'quiz-board', title: 'The big board', board: 'Food\n100 Which fruit is in guacamole? = Avocado\n200 What is sushi rolled in? = Nori\nAnimals\n200 How many legs does a spider have? = Eight', wrongPoints: [0, 100], answerSeconds: 8 },
      { id: 'two', type: 'quiz-board', categories: [{ name: 'Food', questions: [{ question: 'Which nut is in marzipan?', answer: 'Almond' }, { points: 500, question: 'Which spice costs the most?' }] }, 'nonsense'], wrongPoints: 0 }] }));
    expect(issues).toEqual([]); const stages = (definition.nodes as { stages: object[] }[]).map(node => node.stages[0]);
    expect(stages[0]).toEqual({ key: 'main', kind: 'quizboard', prompt: 'The big board', durationMs: null, board: { answerSeconds: 8, rows: [{ right: 100, wrong: 0 }, { right: 200, wrong: 100 }], categories: [
      { name: 'Food', squares: [{ question: 'Which fruit is in guacamole?', answer: 'Avocado' }, { question: 'What is sushi rolled in?', answer: 'Nori' }] }, { name: 'Animals', squares: [null, { question: 'How many legs does a spider have?', answer: 'Eight' }] }] } });
    expect(stages[1]).toMatchObject({ prompt: 'Jeopardy', board: { rows: [{ right: 100, wrong: 0 }, { right: 500, wrong: 0 }], categories: [{ name: 'Food', squares: [{ answer: 'Almond' }, { question: 'Which spice costs the most?' }] }] } });
    expect(check(JSON.stringify({ title: 'Empty', scenes: [{ type: 'quiz-board', board: 'Food' }] })).issues.map(issue => issue.message)).toEqual(['This Jeopardy board has no questions yet. Fill in at least one square.']);
  });
  it('takes a quiz board where everybody answers, with wrong answers, files and a last question', () => {
    const id = '10000000-0000-4000-8000-000000000001'; const { issues, definition } = check(JSON.stringify({ title: 'Boards', scenes: [
      { type: 'quiz-board', answering: 'everybody', board: 'Food\n100 Which fruit is in guacamole? = Avocado | Mango | Kiwi | Lime | Pear\n200 What is sushi rolled in? = Nori', lastQuestion: { category: 'Space', question: 'Which planet is the biggest?', answer: 'Jupiter' } },
      { type: 'quiz-board', categories: [{ name: 'Flags', questions: [{ answer: 'Japan', wrong: ['Poland', ''], media: { id, kind: 'image', zoomOut: true } }, { question: 'Who sings?', media: { id, kind: 'audio', trim: { startSeconds: 2, endSeconds: 8 } } }, { question: 'Which year?', youtube: { videoId: 'dQw4w9WgXcQ', startSeconds: 0 } }, { answer: 'Nothing asked' }] }] }] }));
    expect(issues).toEqual([]); const boards = (definition.nodes as { stages: { board: object }[] }[]).map(node => node.stages[0]!.board);
    expect(boards[0]).toEqual({ answering: 'everybody', rows: [{ right: 100 }, { right: 200 }], last: { category: 'Space', question: 'Which planet is the biggest?', answer: 'Jupiter' }, categories: [{ name: 'Food', squares: [{ question: 'Which fruit is in guacamole?', answer: 'Avocado', wrong: ['Mango', 'Kiwi', 'Lime'] }, { question: 'What is sushi rolled in?', answer: 'Nori' }] }] });
    expect(boards[1]).toMatchObject({ rows: [{ right: 100 }, { right: 200 }, { right: 300 }], categories: [{ squares: [{ answer: 'Japan', wrong: ['Poland'], media: { id, kind: 'image' } }, { question: 'Who sings?', media: { kind: 'audio', trim: { startSeconds: 2 } } }, { question: 'Which year?', youtube: { videoId: 'dQw4w9WgXcQ' } }] }] });
  });
  it('takes a quiz about a player with its writing round, answers from before the game, options, timer and points', () => {
    const { issues, definition } = check(JSON.stringify({ title: 'About', scenes: [
      { id: 'food', type: 'writing', question: 'Your favourite food?' },
      { id: 'quiz', type: 'quiz-about-players', from: 'food', beforeGame: true, choices: 3, seconds: 15, points: 3, knownPoints: 1 },
      { id: 'only', type: 'quiz-about-players', title: 'Before the party', beforeGame: true, choices: 9 }] }));
    expect(issues).toEqual([]);
    const stages = (definition.nodes as { stages: object[] }[]).map(node => node.stages[0]);
    expect(stages[1]).toEqual({ key: 'main', kind: 'aboutplayer', prompt: 'How well do you know each other?', durationMs: 15000, sources: [{ nodeKey: 'food', stageKey: 'main' }],
      beforeGame: true, choices: 3, awardMilli: '3000', knownMilli: '1000' });
    expect(stages[2]).toMatchObject({ kind: 'aboutplayer', prompt: 'Before the party', durationMs: 20000, sources: [], choices: 6, awardMilli: '5000', knownMilli: '2000' });
  });
  it('takes judging criteria as an object or a list, instead of places and the maximum', () => {
    const object = check(JSON.stringify({ title: 'Cocktails', scenes: [{ type: 'challenge', question: 'Cocktail ronde', criteria: { Naam: 3, Presentatie: 5, Smaak: 10 }, places: [10, 5] }] }));
    expect(object.issues).toEqual([]);
    const challenge = (object.definition.nodes as { stages: object[] }[])[0]!.stages[0]!;
    expect(challenge).toMatchObject({ criteria: [{ key: 'c1', name: 'Naam', awardMilli: '3000' }, { key: 'c2', name: 'Presentatie', awardMilli: '5000' }, { key: 'c3', name: 'Smaak', awardMilli: '10000' }] });
    expect(challenge).not.toHaveProperty('places');
    const listed = check(JSON.stringify({ title: 'Jokes', scenes: [{ type: 'writing', question: 'Best joke', categories: [{ name: 'Funniest', points: 5 }] }] }));
    expect((listed.definition.nodes as { stages: object[] }[])[0]!.stages[0]).toMatchObject({ scoring: { kind: 'judged' }, criteria: [{ key: 'c1', name: 'Funniest', awardMilli: '5000' }] });
  });
  it('takes the game\'s own placeholder fields, as an object or as exported', () => {
    const scenes = [{ type: 'cutscene', title: 'Eat a {fruits}', text: '{players | startsWith:A | list}' }];
    const object = check(JSON.stringify({ title: 'Fields', fields: { fruits: ['apple', ' banana ', ''] }, scenes }));
    expect(object.issues).toEqual([]);
    expect(object.definition.fields).toEqual([{ name: 'fruits', values: ['apple', 'banana'] }]);
    const exported = check(JSON.stringify({ title: 'Fields', fields: [{ name: 'fruits', values: ['apple'] }], scenes }));
    expect(exported.definition.fields).toEqual([{ name: 'fruits', values: ['apple'] }]);
    // A name that is already a placeholder is a problem to fix.
    expect(check(JSON.stringify({ title: 'Fields', fields: { player: ['x'] }, scenes })).issues).not.toEqual([]);
  });

  it('takes a challenge clock the host starts, only when the challenge has a timer', () => {
    const { issues, definition } = check(JSON.stringify({ title: 'Clock', scenes: [
      { type: 'challenge', question: 'Sing!', seconds: 60, clockStart: 'host' }, { type: 'challenge', question: 'Dance!', clockStart: 'host' }] }));
    expect(issues).toEqual([]);
    expect((definition.nodes as { stages: { clockStart?: unknown }[] }[]).map(node => node.stages[0]!.clockStart)).toEqual(['host', undefined]);
  });

  it('takes what phones show of a scene: only the title or nothing; everything and anything else leave it out', () => {
    const { issues, definition } = check(JSON.stringify({ title: 'Phones', scenes: [
      { type: 'cutscene', title: 'Rules', text: 'A long story…', phones: 'title' },
      { type: 'quiz', question: 'Capital?', answers: ['Canberra', 'Sydney'], correct: 'Canberra', phones: 'nothing' },
      { type: 'cutscene', title: 'Hi', text: 'Short', phones: 'everything' },
      { type: 'cutscene', title: 'Hi', text: 'Short', phones: 'sometimes' },
      { type: 'cutscene', title: 'Exported', text: 'As exported', phoneShows: 'nothing' }] }));
    expect(issues).toEqual([]);
    expect((definition.nodes as { stages: { phoneShows?: unknown }[] }[]).map(node => node.stages[0]!.phoneShows)).toEqual(['title', 'nothing', undefined, undefined, 'nothing']);
  });

  it('takes the open challenge invites per player from "openInvites", within 1 to 10', () => {
    const game = (openInvites: unknown) => check(JSON.stringify({ title: 'Invites', openInvites, scenes: [{ type: 'cutscene', title: 'Hi', text: 'Welcome' }] })).definition;
    expect(game(5).openInvites).toBe(5);
    expect(game(50).openInvites).toBe(10);
    expect(game(0).openInvites).toBe(1);
    expect(game(undefined).openInvites).toBeUndefined();
  });
  it('takes the host’s quick time button from "quickTime", within 5 to 600 seconds', () => {
    const game = (quickTime: unknown) => check(JSON.stringify({ title: 'Quick', quickTime, scenes: [{ type: 'cutscene', title: 'Hi', text: 'Welcome' }] })).definition;
    expect(game(60).quickTimeSeconds).toBe(60);
    expect(game(1).quickTimeSeconds).toBe(5);
    expect(game(undefined).quickTimeSeconds).toBeUndefined();
  });
  it('writes Points this round as a scoreboard of the last round\'s points, by its own type or "thisRound"', () => {
    const scene = (raw: object) => (check(JSON.stringify({ title: 'Points', scenes: [{ type: 'quiz', question: 'Q', answers: ['A', 'B'], correct: 'A' }, raw] })).definition as { nodes: { stages: Record<string, unknown>[] }[] }).nodes[1]!.stages[0];
    expect(scene({ type: 'points-this-round' })).toMatchObject({ kind: 'scoreboard', prompt: 'Points this round', show: 'players', round: true });
    expect(scene({ type: 'scoreboard', title: 'This round', show: 'teams', thisRound: true })).toMatchObject({ kind: 'scoreboard', prompt: 'This round', show: 'players', round: true });
    expect(scene({ type: 'scoreboard', show: 'teams' })).not.toHaveProperty('round');
  });
  it('takes the room\'s starting settings from "room": switches as true/false, numbers into range, nothing else', () => {
    const game = (room: unknown) => check(JSON.stringify({ title: 'Room', room, scenes: [{ type: 'cutscene', title: 'Hi', text: 'Welcome' }] })).definition;
    expect(game({ showScores: false, reactions: true, reactionLimit: 99, breakVotes: false, breakPercent: 5, autoClose: true, autoCloseSeconds: 4.6 }).room)
      .toEqual({ showScores: false, reactions: true, reactionLimit: 30, breakVotes: false, breakPercent: 10, autoClose: true, autoCloseSeconds: 5 });
    // An imported game keeps the Save answer button unless it asks for save on tap.
    expect(game({ showScores: 'no', chat: true, autoCloseSeconds: 'soon' }).room).toBeUndefined();
    expect(game(undefined).room).toBeUndefined();
    expect(game({ saveOnTap: true }).room).toEqual({ saveOnTap: true });
    expect(game({ saveOnTap: false }).room).toEqual({ saveOnTap: false });
    // A game exported from the editor (stages in the game's own format) keeps what it had: nothing is added.
    const exported = (room?: object) => check(JSON.stringify({ formatVersion: 2, title: 'Exported', startNodeKey: 'a', edges: [], ...(room ? { room } : {}),
      nodes: [{ key: 'a', stages: [{ key: 'main', kind: 'info', title: 'Hi', prompt: 'Welcome', durationMs: null }] }] })).definition;
    expect(exported().room).toBeUndefined();
    expect(exported({ saveOnTap: true }).room).toEqual({ saveOnTap: true });
    expect(check(example).definition.room).toEqual({ showScores: false, saveOnTap: true, autoCloseSeconds: 5, eventCues: { open: 'drumroll', tick: 'off', end: 'ding', reveal: 'percussion' }, lobbyMusicAutoplay: true });
  });

  it('shows a quiz question on the phones only when the game asks for it ("phoneQuestion": true)', () => {
    const game = (extra: object) => check(JSON.stringify({ title: 'Phones', ...extra, scenes: [{ type: 'quiz', question: 'Which?', answers: ['A', 'B'], correct: 'A' }] })).definition;
    expect(game({}).phoneQuestion).toBeUndefined();
    expect(game({ phoneQuestion: 'yes' }).phoneQuestion).toBeUndefined();
    expect(game({ phoneQuestion: true }).phoneQuestion).toBe(true);
    expect(check(example).definition.phoneQuestion).toBe(true);
  });

  it('fills in names, the start, the order and defaults for a bare minimum game', () => {
    const { issues, definition } = check(JSON.stringify({ title: 'Mini', scenes: [
      { type: 'cutscene', title: 'Hi', text: 'Welcome' },
      { type: 'quiz', question: 'Two plus two?', answers: ['3', '4'], correct: '4' },
      { type: 'poll', question: 'Pizza or pasta?', answers: ['Pizza', 'Pasta'] },
      { type: 'writing', question: 'Caption this' },
      { type: 'upload', question: 'Your pet', accept: ['Pictures', 'videos'] },
      { type: 'scoreboard', title: 'Scores' },
    ] }));
    expect(issues).toEqual([]);
    const game = definition as { startNodeKey: string; nodes: { key: string; stages: Record<string, unknown>[] }[]; edges: unknown[] };
    expect(game.startNodeKey).toBe(game.nodes[0]!.key);
    expect(game.edges).toHaveLength(5);
    expect(game.nodes[1]!.stages[0]).toMatchObject({ durationMs: 20000, input: { options: [{ key: 'answer1-3', label: '3' }, { key: 'answer2-4', label: '4' }] }, scoring: { correctChoiceKey: 'answer2-4', awardMilli: '10000' } });
    expect(game.nodes[2]!.stages[0]).toMatchObject({ scoring: { kind: 'none' } });
    expect(game.nodes[3]!.stages[0]).toMatchObject({ durationMs: 60000, input: { kind: 'text', maxLength: 240 } });
    expect(game.nodes[4]!.stages[0]).toMatchObject({ input: { kind: 'media', accept: ['image', 'video'] } });
  });

  it('turns mistakes into listed problems instead of refusing the game', () => {
    const { issues } = check(JSON.stringify({ title: 'Broken', scenes: [
      { id: 'q', type: 'quiz', question: 'One answer only', answers: ['Only'], correct: 'Only' },
      { id: 'v', type: 'vote', question: 'Vote', votesOn: 'nowhere' },
      { id: 'loop', type: 'cutscene', title: 'Again', text: 'Back to the start', next: 'q' },
    ] }));
    expect(issues.map(issue => issue.message)).toEqual(expect.arrayContaining(['This needs a different number of options.', 'The connections go round in a circle. A game must always move forward.']));
    expect(importDefinition('not json at all')).toBeNull();
    expect(importDefinition('[1, 2, 3]')).toBeNull();
  });

  it('respects "next": "end", parts, and per-scene team settings', () => {
    const { issues, definition } = check(JSON.stringify({ title: 'Parts', teams: { split: { kind: 'count', teams: 2 }, formation: 'random' },
      play: { kind: 'teams', lineup: { kind: 'game' }, answers: 'captain', points: 'both' },
      scenes: [
        { id: 'round', parts: [{ type: 'quiz', question: 'Q?', answers: ['A', 'B'], correct: 'A' }, { type: 'scoreboard', title: 'After round 1', show: 'both' }] },
        { id: 'solo', type: 'quiz', question: 'Solo?', answers: ['Yes', 'No'], correct: 'Yes', play: { kind: 'solo' }, next: 'end' },
        { id: 'unused', type: 'cutscene', title: 'Never', text: 'Not reached' },
      ] }));
    const game = definition as { nodes: { key: string; stages: { key: string }[] }[]; edges: { from: string; to: string }[] };
    expect(game.nodes[0]!.stages.map(stage => stage.key)).toEqual(['main', 'part-2']);
    expect(game.edges).toEqual([expect.objectContaining({ from: 'round', to: 'solo' })]);
    expect(issues).toEqual([expect.objectContaining({ nodeKey: 'unused', code: 'Unreachable node' })]);
  });

  it('imports the exact format unchanged, as written by Export as text', () => {
    for (const { definition } of builtInGames) {
      const imported = importDefinition(JSON.stringify(definition))!;
      expect(inspectDefinition(imported).issues).toEqual([]);
      expect(imported['nodes']).toEqual(definition.nodes);
    }
  });
  it('imports minigames by key or name, with settings, place points and team play', () => {
    const { issues, definition } = check(JSON.stringify({ title: 'Minis', scenes: [
      { id: 'race', type: 'minigame', question: 'Tap race!', game: 'Tap race', settings: { seconds: 5 }, points: [20, 10] },
      { id: 'duel', type: 'minigame', question: 'Duel', game: 'reaction', teamResult: 'best', play: { kind: 'teams', lineup: { kind: 'round', form: { split: { kind: 'sizes', sizes: [1, 'rest'] }, formation: 'random' } }, answers: 'everyone', points: 'team' } },
      { id: 'later', type: 'minigame', question: 'Something else', game: 'hot potato' },
    ] }));
    const stages = (definition as { nodes: { stages: Record<string, unknown>[] }[] }).nodes.map(node => node.stages[0]!);
    expect(stages[0]).toMatchObject({ kind: 'minigame', game: 'tap-race', settings: { seconds: 5 }, placementMilli: ['20000', '10000'], durationMs: 20000 });
    expect(stages[1]).toMatchObject({ game: 'reaction', teamResult: 'best', play: { kind: 'teams' } });
    // An unknown minigame stays a scene to choose in the editor.
    expect(issues).toEqual([expect.objectContaining({ code: 'Choose a minigame', nodeKey: 'later' })]);
  });
  it('imports a minigame draw in one scene: games by key or name, each with its own time and settings', () => {
    const { issues, definition } = check(JSON.stringify({ title: 'Lucky', scenes: [
      { id: 'lucky', type: 'minigame', question: 'Which minigame will it be?', draw: ['Tap race', { game: 'cut-the-line', seconds: 25, settings: { target: { mode: 'exact', value: 37 } } }, 'not a game'] },
    ] }));
    expect(issues).toEqual([]);
    const stage = (definition as { nodes: { stages: Record<string, unknown>[] }[] }).nodes[0]!.stages[0]!;
    expect(stage).toMatchObject({ kind: 'minigame', game: 'tap-race', draw: [{ game: 'tap-race', durationMs: 20_000 },
      { game: 'cut-the-line', durationMs: 25_000, settings: { target: { mode: 'exact', value: 37 } } }] });
  });
});

describe('wheel note', () => {
  const stageOf = (scene: Record<string, unknown>) => (importDefinition(JSON.stringify({ title: 'Wheel note', wheels: [{ title: 'Forfeits', entries: ['Sing', 'Dance'] }],
    scenes: [{ id: 'spin', type: 'info', title: 'Spin', spin: 'Forfeits', ...scene }] })) as { nodes: { stages: { spin?: unknown }[] }[] }).nodes[0]!.stages[0]!;
  it('reads how long the result stays (once, until the next round) and leaves it to the host otherwise', () => {
    expect(stageOf({ wheelNote: 'once' }).spin).toEqual({ wheel: 'forfeits', note: 'once' });
    expect(stageOf({ wheelNote: 'round' }).spin).toEqual({ wheel: 'forfeits', note: 'round' });
    expect(stageOf({ wheelNote: 'host' }).spin).toEqual({ wheel: 'forfeits' });
    expect(stageOf({ wheelNote: 'forever' }).spin).toEqual({ wheel: 'forfeits' });
  });
});

describe('wheel colours', () => {
  const game = (colors: unknown) => importDefinition(JSON.stringify({ title: 'Wheel colours', wheels: [{ title: 'Forfeits', entries: ['Sing', 'Dance', 'Joke'], colors }],
    scenes: [{ id: 'spin', type: 'info', title: 'Spin', spin: 'Forfeits' }] })) as { wheels: { colors?: string[] }[] };
  it('keeps a wheel’s own colours (2 to 8 valid ones) and the game stays valid', () => {
    const definition = game(['#F39200', '#7ac6b6', 'not a colour']);
    expect(definition.wheels[0]!.colors).toEqual(['#f39200', '#7ac6b6']);
    expect(inspectDefinition(definition).issues).toEqual([]);
  });
  it('keeps see-through colours (#rrggbbaa)', () => {
    const definition = game(['#F3920080', '#7ac6b6']);
    expect(definition.wheels[0]!.colors).toEqual(['#f3920080', '#7ac6b6']);
    expect(inspectDefinition(definition).issues).toEqual([]);
  });
  it('without enough valid colours the wheel uses the game’s answer colours', () => {
    expect(game(['#f39200']).wheels[0]!.colors).toBeUndefined();
    expect(game(undefined).wheels[0]!.colors).toBeUndefined();
  });
  it('refuses a colour that is not #rrggbb or #rrggbbaa when saved from the editor', () => {
    const definition = game(['#f39200', '#7ac6b6']);
    definition.wheels[0]!.colors = ['#f39200', 'red'];
    expect(inspectDefinition(definition).issues.length).toBeGreaterThan(0);
  });
});

describe('pictures, videos and songs in imported scenes', () => {
  const media = { id: '0b5f3f6e-9d2a-4f3c-8a1e-2c4d6e8f0a1b', kind: 'image' };
  it('keeps a library file an exported game carries, and leaves out anything else', () => {
    const { issues, definition } = check(JSON.stringify({ title: 'Media', scenes: [
      { id: 'city', type: 'quiz', question: 'Which city is this?', answers: ['Paris', 'Rome'], correct: 'Paris', media },
      { id: 'song', type: 'quiz', question: 'Name this song', answers: ['A', 'B'], correct: 'A', media: 'a famous song' },
      { id: 'clip', type: 'cutscene', title: 'Watch', text: 'Watch this', media: { id: 'not-a-uuid', kind: 'video' } },
    ] }));
    expect(issues).toEqual([]);
    const stages = (definition as { nodes: { key: string; stages: Record<string, unknown>[] }[] }).nodes.map(node => node.stages[0]!);
    expect(stages[0]!['media']).toEqual(media);
    expect(stages[1]!['media']).toBeUndefined(); expect(stages[2]!['media']).toBeUndefined();
  });
});

describe('music in imported games', () => {
  const song = { id: '1c6f3f6e-9d2a-4f3c-8a1e-2c4d6e8f0a1b', kind: 'audio' };
  it('keeps a playlist and a scene song from an exported game, and "quiet" or "stop" written as text', () => {
    const mix = { background: 25, scene: 65 };
    const timing = { start: 'question', end: 'reveal' };
    const clip = { start: 12.5, end: 32, fadeIn: 1, fadeInCurve: -35, fadeOut: 2, fadeOutCurve: 50, loop: true };
    const playlistClip = { start: 2, end: 20, fadeOut: 3, fadeOutCurve: 20 };
    const playlistTrack = { ...song, clip: playlistClip };
    const eventCues = { winner: { kind: 'media', id: song.id, label: 'Final bell', start: 5, length: 0.6 } };
    const { issues, definition } = check(JSON.stringify({ title: 'Music', room: { revealSound: 'percussion', lobbyMusicAutoplay: false, eventCues }, music: { tracks: [playlistTrack] }, scenes: [
      { id: 'one', type: 'quiz', question: 'Q1', answers: ['A', 'B'], correct: 'A', music: 'quiet' },
      { id: 'two', type: 'quiz', question: 'Q2', answers: ['A', 'B'], correct: 'A', music: { mode: 'play', track: song, mix, timing, sequence: [song, { ...playlistTrack, gapBefore: -1.5 }, { ...song, timelineStart: 4.5, lane: 1 }], clip, crossfade: true } },
      { id: 'three', type: 'cutscene', title: 'Hush', text: 'Silence', music: 'stop' },
      { id: 'four', type: 'cutscene', title: 'Bad', text: 'Not a song', music: { mode: 'play' } },
    ] }));
    expect(issues).toEqual([]);
    const game = definition as { music?: unknown; room?: unknown; nodes: { stages: Record<string, unknown>[] }[] };
    expect(game.music).toEqual({ tracks: [playlistTrack] });
    expect(game.room).toEqual({ revealSound: 'percussion', lobbyMusicAutoplay: false, eventCues });
    expect(game.nodes.map(node => node.stages[0]!['music'])).toEqual([{ mode: 'quiet' }, { mode: 'play', track: song, mix, timing, sequence: [song, { ...playlistTrack, gapBefore: -1.5 }, { ...song, timelineStart: 4.5, lane: 1 }], clip, crossfade: true }, { mode: 'stop' }, undefined]);
  });
  it('keeps the mixer\'s mutes, background volume points and sound tracks, and refuses a sound with no second', () => {
    const music = { mode: 'keep', mix: { background: 80, scene: 100, sceneMuted: true, backgroundEnvelope: [{ time: 0, gain: 1 }, { time: 8, gain: 0.3, curve: 20 }] },
      sounds: [{ name: 'Drumroll', volume: 80, muted: true, clips: [{ ...song, at: 12, clip: { start: 0, end: 3 } }] }] };
    const { issues, definition } = check(JSON.stringify({ title: 'Mixer', scenes: [
      { id: 'one', type: 'quiz', question: 'Q1', answers: ['A', 'B'], correct: 'A', music },
      { id: 'two', type: 'quiz', question: 'Q2', answers: ['A', 'B'], correct: 'A', music: { mode: 'keep', sounds: [{ name: 'Applause', volume: 50, clips: [song] }] } },
    ] }));
    expect(issues).toEqual([]);
    const game = definition as { nodes: { stages: Record<string, unknown>[] }[] };
    expect(game.nodes.map(node => node.stages[0]!['music'])).toEqual([music, undefined]);
  });  it('keeps a sound set wherever a song or sound is placed: a playlist entry, a scene song clip and a sound clip', () => {
    const music = { mode: 'play', track: song, sequence: [song, { ...song, folder: 'Themes' }], sounds: [{ name: 'Stings', volume: 70, clips: [{ ...song, at: 3, folder: 'Stings' }] }] };
    const { issues, definition } = check(JSON.stringify({ title: 'Sets', music: { tracks: [{ ...song, folder: 'Lobby' }, song] }, scenes: [
      { id: 'one', type: 'quiz', question: 'Q1', answers: ['A', 'B'], correct: 'A', music },
    ] }));
    expect(issues).toEqual([]);
    expect(definition).toMatchObject({ music: { tracks: [{ ...song, folder: 'Lobby' }, song] }, nodes: [{ stages: [{ music }] }] });
  });
});

it('reports a Speed run course with no path to the finish', () => {
  const { issues } = check(JSON.stringify({ title: 'Obstacle course', scenes: [{
    id: 'race', type: 'minigame', game: 'speed-run', question: 'Race!',
    settings: { course: ['S######', '#######', '#######', '#######', '######F'] },
  }] }));
  expect(issues.some(issue => issue.code === 'Minigame settings are not valid')).toBe(true);
});
