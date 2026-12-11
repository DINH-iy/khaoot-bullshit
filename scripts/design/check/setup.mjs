// Signs in on the check copy and makes a copy of Friday Night Chaos to look at in the editor.
import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { base, here, statePath } from './paths.mjs';
const origin = base;
const browser = await chromium.launch(); const context = await browser.newContext({ viewport: { width: 1440, height: 900 } }); const page = await context.newPage();
page.on('pageerror', error => console.log('pageerror', error.message));
await page.goto(`${origin}/?host=1`);
await page.getByRole('button', { name: 'Sign in as owner' }).click();
await page.getByRole('heading', { name: 'Choose a game' }).waitFor();
const result = await page.evaluate(async key => {
  const call = async (path, body, method = 'POST') => (await fetch(path, { method: body === undefined ? 'GET' : method, credentials: 'same-origin', headers: { 'x-party-request': '1', ...(body === undefined ? {} : { 'content-type': 'application/json' }) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) })).json();
  const gameId = crypto.randomUUID();
  const made = await call('/api/host/games', { gameId, title: 'Friday Night Chaos', startFrom: key, copyOf: null });
  return { gameId, ok: made.ok, error: made.error, issues: made.data?.issues?.length };
}, process.argv[2] ?? 'friday-night-chaos');
console.log(JSON.stringify(result));
await context.storageState({ path: statePath });
writeFileSync(here + 'game-main.txt', result.gameId);
await browser.close();
