// A check game with Speed run, Brick Rally and an 8-ball duel (boards Ed_course, Ed_brick, Ed_pool). Writes game-ed.txt.
import { chromium } from '@playwright/test';
import { randomUUID } from 'node:crypto'; import { writeFileSync } from 'node:fs';
import { base, here, statePath } from './paths.mjs';

const browser = await chromium.launch(); const context = await browser.newContext({ storageState: statePath }); const page = await context.newPage();
const headers = { origin: base, 'x-party-request': '1' }; const gameId = randomUUID();
const made = (await (await page.request.post(`${base}/api/host/games`, { headers, data: { gameId, title: 'Friday Night Chaos', startFrom: null } })).json()).data;
const definition = { ...made.definition, startNodeKey: 'speed', edges: [{ key: 'e1', from: 'speed', to: 'brick' }, { key: 'e2', from: 'brick', to: 'graph' }, { key: 'e3', from: 'graph', to: 'pool' }], graphLibrary: [
    { key: 'g-life', question: 'Life expectancy in the Netherlands', graph: { visible: [72, 74, 76, 78], hidden: [80, 81, 82], yLabel: 'years' } },
    { key: 'g-ai', question: 'Search interest in “artificial intelligence”', graph: { visible: [2, 3, 3, 4, 6], hidden: [20, 60, 100], yLabel: 'interest' } },
    { key: 'g-ice', question: 'Ice cream sales through the year', graph: { visible: [10, 15, 30, 60], hidden: [90, 70, 30, 12], yLabel: 'sales' } }], nodes: [
  { key: 'speed', stages: [{ key: 'main', kind: 'minigame', prompt: 'Speed run', game: 'speed-run', durationMs: 45000 }] },
  { key: 'brick', stages: [{ key: 'main', kind: 'minigame', prompt: 'Brick Rally', game: 'brick-rally', durationMs: 90000 }] },
  { key: 'graph', stages: [{ key: 'main', kind: 'minigame', prompt: 'How did the average Dutch house price develop?', game: 'draw-the-graph', durationMs: 60000, settings: { graph: { visible: [10, 14, 18, 25, 31, 38, 45], hidden: [44, 41, 46, 58, 70], scale: { min: 0, max: 80 }, yLabel: '× €1000', xLabels: ['1995', '2024'] } } }] },
  { key: 'pool', stages: [{ key: 'main', kind: 'duel', prompt: '8-ball pool', durationMs: 30000, pick: 'host', betMilli: '2000', contest: { kind: 'game', game: 'eight-ball' } }] }] };
const saved = await page.request.put(`${base}/api/host/games/${gameId}/draft`, { headers, data: { expectedRevision: made.revision, definition } });
console.log('draft', saved.status(), saved.ok() ? '' : (await saved.text()).slice(0, 300)); writeFileSync(here + 'game-ed.txt', gameId); await browser.close();
