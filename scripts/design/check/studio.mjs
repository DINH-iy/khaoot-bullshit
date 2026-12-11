// Puts the main check game in the Studio look (Look & feel → Style → Studio), then tries the colour picker's RGBA fields.
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { base, statePath, gameId } from './paths.mjs';

const browser = await chromium.launch(); const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, storageState: statePath });
const page = await context.newPage(); page.on('pageerror', e => console.log('pageerror', e.message));
await page.goto(`${base}/?edit=${gameId('main')}&view=look`); await page.waitForTimeout(1500);
if (process.argv[2] !== 'picker') { await page.getByRole('button', { name: /^Studio/ }).first().click(); await page.waitForTimeout(600); } else { const id = crypto.randomUUID(); await page.request.post(base + '/api/host/games', { headers: { origin: base, 'x-party-request': '1' }, data: { gameId: id, title: 'Picker', startFrom: null } }); await page.goto(base + '/?edit=' + id + '&view=look'); await page.waitForTimeout(1500); }
for (const name of ['Change', 'Replace', 'Use this style', 'Yes']) { const b = page.getByRole('button', { name, exact: true }); if (await b.count()) { await b.first().click(); console.log('confirmed with', name); } }
console.log(await page.locator('.look-props, aside').last().innerText().then(t => t.slice(0, 120).replace(/\n/g, ' ')));
if (process.argv[2] === 'picker') {
  await page.getByRole('tab', { name: 'Colours', exact: true }).click(); await page.waitForTimeout(300);
  await page.getByRole('button', { name: /^Main buttons #/ }).click(); const picker = page.getByRole('dialog', { name: 'Main buttons' });
  await picker.getByRole('button', { name: 'RGBA', exact: true }).click();
  const read = async tag => console.log(tag, await picker.locator('.color-channels input').evaluateAll(l => l.map(i => i.value).join(',')), await page.getByRole('button', { name: /^Main buttons #/ }).innerText().then(t => t.replace(/\n/g, ' ')));
  await read('start');
  await picker.getByLabel('Red').fill('lots'); await picker.getByLabel('Red').press('Enter'); await read('lots');
  for (const [channel, value] of [['Red', '255'], ['Green', '0'], ['Blue', '0'], ['Opacity', '25']]) { await picker.getByRole('textbox', { name: channel }).fill(value); await picker.getByRole('textbox', { name: channel }).press('Enter'); await page.waitForTimeout(250); await read(channel); }
}
await page.waitForTimeout(1500); await browser.close();
