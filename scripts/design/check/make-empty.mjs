import { chromium } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { base, statePath } from './paths.mjs';

const browser = await chromium.launch(); const page = await (await browser.newContext({ storageState: statePath })).newPage();
const headers = { origin: base, 'x-party-request': '1' }; const gameId = randomUUID();
const made = (await (await page.request.post(`${base}/api/host/games`, { headers, data: { gameId, title: 'Friday Night Chaos', startFrom: null } })).json()).data;
const definition = { ...made.definition, nodes: [], edges: [] }; delete definition.startNodeKey;
const r = await page.request.put(`${base}/api/host/games/${gameId}/draft`, { headers, data: { expectedRevision: made.revision, definition } });
console.log(r.status(), JSON.stringify(made.definition.nodes?.length), gameId); await browser.close();
