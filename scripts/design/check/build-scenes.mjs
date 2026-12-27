// A check game with one scene of every kind, filled in as on the boards of pages 71 to 73. Writes game-scenes.txt; each scene's key is its kind.
import { chromium } from '@playwright/test';
import { randomUUID } from 'node:crypto'; import { writeFileSync } from 'node:fs';
import { base, here, statePath } from './paths.mjs';

const browser = await chromium.launch(); const context = await browser.newContext({ storageState: statePath }); const page = await context.newPage();
const headers = { origin: base, 'x-party-request': '1' }; const gameId = randomUUID();
const made = (await (await page.request.post(`${base}/api/host/games`, { headers, data: { gameId, title: 'Friday game night', startFrom: null } })).json()).data;
await page.goto(`${base}/?edit=${gameId}&view=scene`); await page.locator('.scene-list').waitFor();
const definition = await page.evaluate(async from => {
  const model = await import('/src/editor/model.ts');
  const answers = (words, right) => ({ input: { kind: 'choice', layout: 'tiles', options: words.map((label, at) => ({ key: `o${at + 1}`, label })) }, scoring: { kind: 'correct-choice', correctChoiceKey: right, awardMilli: '10000' } });
  const all = [
    ['teams', 'teams', undefined, {}], ['quiz-year', 'quiz', undefined, { prompt: 'Which year did “Thriller” come out?', ...answers(['1980', '1982', '1984', '1987'], 'o2') }],
    ['quiz', 'quiz', undefined, { prompt: 'Which planet is the biggest?', ...answers(['Mars', 'Jupiter', 'Saturn', 'Earth'], 'o2') }], ['quiz-ocean', 'quiz', undefined, { prompt: 'Largest ocean on Earth?', ...answers(['Atlantic', 'Pacific', 'Indian', 'Arctic'], 'o2') }],
    ['intro', 'intro', undefined, { title: 'Friday game night' }], ['round', 'round', undefined, { title: 'Round two' }], ['info', 'info', undefined, { title: 'Meanwhile, in the kitchen…' }],
    ['writing', 'writing', undefined, { prompt: 'The worst thing to say at a wedding' }], ['upload', 'upload', undefined, { prompt: 'Your best holiday photo' }], ['drawing', 'drawing', undefined, { prompt: 'Your neighbour as a superhero' }],
    ['order', 'order', undefined, { prompt: 'Order these films, oldest first' }], ['number', 'number', undefined, { prompt: 'How many steps does the Eiffel Tower have?' }], ['challenge', 'challenge', undefined, { prompt: 'Sing your favourite song backwards' }],
    ['vote', 'vote', undefined, {}], ['whowrote', 'whowrote', undefined, {}], ['aboutplayer', 'aboutplayer', undefined, {}], ['answers', 'answers', undefined, {}], ['mostlikely', 'mostlikely', undefined, { prompt: 'Who is most likely to miss their own wedding?' }],
    ['choice', 'route', undefined, {}], ['quizboard', 'quizboard', undefined, {}], ['minigame', 'minigame', 'lucky-doors', {}], ['map', 'minigame', 'where-in-the-world:flag', {}], ['duel', 'duel', undefined, {}], ['wheel', 'wheel', undefined, {}],
    ['draw', 'draw', undefined, {}], ['draw-routes', 'draw-routes', undefined, {}], ['points', 'points', undefined, {}], ['scoreboard', 'scoreboard', undefined, {}], ['end-teams', 'end-teams', undefined, {}]];
  let game = { ...from, nodes: [], edges: [] }; const failed = [];
  for (const [key, type, variant, over] of all) {
    try {
      const added = model.addScene(game, type, variant); game = added.definition;
      const rename = value => value === added.key ? key : value;
      game = { ...game, nodes: game.nodes.map(node => node.key === added.key ? { ...node, key, stages: node.stages.map((stage, at) => at ? stage : { ...stage, ...over }) } : node), edges: game.edges.map(edge => ({ ...edge, from: rename(edge.from), to: rename(edge.to) })), startNodeKey: rename(game.startNodeKey) };
    } catch (error) { failed.push(`${key}: ${error.message}`); }
  }
  for (let at = 0; at + 1 < all.length; at++) if (game.nodes.some(node => node.key === all[at][0]) && !['choice', 'draw-routes'].includes(all[at][0])) game = model.connect(game, all[at][0], undefined, all[at + 1][0]);
  for (const [from, to] of [['choice', ['quizboard', 'minigame']], ['draw-routes', ['points', 'points', 'points']]]) (game.nodes.find(node => node.key === from)?.stages[0].options ?? []).forEach((option, at) => { if (!game.edges.some(edge => edge.from === from && edge.option === option.key)) game = model.connect(game, from, option.key, to[at] ?? to[0]); });
  for (const edge of game.edges.filter(entry => entry.from === 'draw-routes')) if (!game.edges.some(entry => entry.from === edge.to)) game = model.connect(game, edge.to, undefined, 'points');
  game = { ...game, startNodeKey: 'teams' }; if (failed.length) console.error(failed.join('\n')); return { game, failed };
}, made.definition);
if (definition.failed.length) console.log(definition.failed);
const saved = await page.request.put(`${base}/api/host/games/${gameId}/draft`, { headers, data: { expectedRevision: made.revision, definition: definition.game } });
console.log('draft', saved.status(), saved.ok() ? definition.game.nodes.map(node => node.key).join(' ') : (await saved.text()).slice(0, 900)); writeFileSync(here + 'game-scenes.txt', gameId); await browser.close();
