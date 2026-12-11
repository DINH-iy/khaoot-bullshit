// A second check game with one scene of every type, in the order of board SceneType. Writes game-types.txt.
import { chromium } from '@playwright/test';
import { randomUUID } from 'node:crypto'; import { writeFileSync } from 'node:fs';
import { base, here, statePath } from './paths.mjs';

const browser = await chromium.launch(); const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, storageState: statePath });
const page = await context.newPage(); page.on('pageerror', e => console.log('pageerror', e.message));
const gameId = randomUUID(); const headers = { origin: base, 'x-party-request': '1' };
console.log('made', (await page.request.post(`${base}/api/host/games`, { headers, data: { gameId, title: 'Every scene type', startFrom: null } })).status());
await page.goto(`${base}/?edit=${gameId}&view=scene`); await page.locator('.scene-list').waitFor(); await page.waitForTimeout(600);
const adds = [['Between rounds', /^Cutscene or info/], ['Rounds', /^Writing round/], ['Rounds', /^Drawing round/], ['Rounds', /^Picture or video/], ['Rounds', /^Put in order/], ['Rounds', /^Host-judged/], ['Rounds', /^Vote on answers/],
  ['Between rounds', /^Pick teams/], ['Between rounds', /^Scoreboard/], ['Games', /^Minigame(?! draw)/, /^Tap race/], ['Games', /^Minigame draw/], ['Games', /^Head-to-head/], ['Games', /^Wheel of fortune/], ['Rounds', /^Quiz question/], ['Between rounds', /^Party choice/]];
for (const [tab, item, sub] of adds) {
  await page.locator('.scene-row').last().click(); await page.waitForTimeout(150);
  await page.getByRole('button', { name: 'Add after this' }).click(); const menu = page.locator('.floating-menu');
  await menu.getByRole('tab', { name: tab, exact: true }).click(); await menu.getByRole('menuitem', { name: item }).first().click();
  if (sub) await page.getByRole('menuitem', { name: sub }).first().click().catch(async () => { await page.getByRole('button', { name: sub }).first().click(); });
  await page.waitForTimeout(500); if (await menu.count()) { console.log('menu still open after', String(item)); await page.keyboard.press('Escape'); }
}
await page.waitForTimeout(2500);
console.log('rows', await page.locator('.scene-row').allInnerTexts().then(list => list.map(text => text.replace(/\n+/g, ' / ')).join(' || ').slice(0, 900)));
writeFileSync(here + 'game-types.txt', gameId); await browser.close();
