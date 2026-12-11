// Step 8.4: two rehearsal rooms of the main check game for the bench boards, written into m8x.json (the database is fresh each start).
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs'; import { randomUUID } from 'node:crypto';
import { base, here, statePath, gameId as gameFile } from './paths.mjs';

const browser = await chromium.launch(); const context = await browser.newContext({ storageState: statePath }); const page = await context.newPage();
const gameId = gameFile('main'); const headers = { origin: base, 'x-party-request': '1' };
const room = async () => { const got = (await (await page.request.get(`${base}/api/host/games/${gameId}`, { headers })).json()).data;
  return (await (await page.request.post(`${base}/api/host/games/${gameId}/rehearse`, { headers, data: { expectedRevision: got.revision, startNodeKey: null, sessionId: randomUUID(), commandId: randomUUID() } })).json()).data.sessionId; };
const steps = (phones, dark) => [`eval:localStorage.setItem('party_bench_phones','${phones}');localStorage.setItem('party-phone-device','iphone-16');localStorage.setItem('party.theme','${dark ? 'dark' : 'light'}');setTimeout(()=>location.reload(),50)`,
  'wait:9000', 'css:.bench-nav-pick', 'wait:300', 'css:.bench-pop-row >> nth=3', 'wait:4000'];
// One room at a time (a new rehearsal ends the host's previous one): npm run design:check -- prep-bench Bench_4 | Bench_2dark
const which = process.argv[2] ?? 'Bench_4'; const dark = which === 'Bench_2dark';
const manifest = [{ board: which, on: 'page', ...(dark ? { dark: true } : {}), path: `/?bench=${await room()}&fromEditor=${gameId}`, do: steps(dark ? 2 : 4, dark) }];
writeFileSync(here + 'm8x.json', JSON.stringify(manifest, null, 1)); await context.storageState({ path: statePath }); console.log('m8x.json written'); await browser.close();
