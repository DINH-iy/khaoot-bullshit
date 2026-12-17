import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { confirmTeams } from './helpers.js';
const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

// The owner (17 Dec 2026): a chip placed in the editor moved on the host's preview and on the TV. It must be 1 on 1: the
// same share of the screen in the editor, the host's preview, a 16:9 TV and a window of another shape (the shared screen
// is then a 16:9 picture in the middle of it).
test('a placed points chip sits in the same place in the editor, the host’s preview and the shared screen', async ({ page, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'An editor, a host and two shared screens.');
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const headers = { 'x-party-request': '1', origin: baseURL! };
  const gameId = randomUUID(); const sessionId = randomUUID();
  const text = JSON.stringify({ title: `Probe ${Date.now()}`, scenes: [
    { id: 'teams', type: 'pick-teams', title: 'Pick your teams', teams: 2, how: 'random', follow: true, next: 'u' },
    { id: 'u', type: 'upload', question: 'Fotochallenge!\nMaak deze foto zo goed mogelijk na met jouw team.', accept: ['pictures'], maxPoints: 3, places: [3, 2, 1], chipPlacement: { x: 15, y: 20, width: 30 } }] });
  expect((await page.request.post(`${baseURL}/api/host/games/import`, { headers, data: { gameId, text } })).ok()).toBe(true);
  const draft = (await (await page.request.get(`${baseURL}/api/host/games/${gameId}`, { headers })).json()).data;
  expect((await page.request.post(`${baseURL}/api/host/games/${gameId}/publish`, { headers, data: { expectedRevision: draft.revision } })).ok()).toBe(true);
  expect((await page.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId, commandId: randomUUID() } })).ok()).toBe(true);
  const editor = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await editor.goto(`${baseURL}/?host=1#owner=${token}`); await editor.goto(`${baseURL}/?edit=${gameId}&view=scene`);
  await editor.locator('.scene-list').getByText('Fotochallenge', { exact: false }).first().click();
  await page.goto(`${baseURL}/?room=${sessionId}`);
  const code = (await page.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  const pass = (await (await page.request.post(`${baseURL}/api/rooms/${sessionId}/display`, { headers, data: {} })).json()).data.token as string;
  const screens = [];
  for (const viewport of [{ width: 1280, height: 720 }, { width: 1600, height: 1057 }]) { const s = await (await browser.newContext({ viewport })).newPage(); await s.goto(`${baseURL}/?room=${sessionId}&display=1#access=${pass}`); screens.push(s); }
  for (const name of ['Ada', 'Bo']) { const p = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage(); await p.goto(`${baseURL}/?code=${code}`); await p.getByLabel('Your name').fill(name); await p.getByRole('button', { name: 'Join', exact: true }).click(); await expect(page.getByText(`${name} · connected`, { exact: false })).toBeAttached(); }
  await page.getByRole('button', { name: 'Start the game' }).click(); await confirmTeams(page); await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(screens[0]!.locator('.scene-positioned-chip')).toBeVisible();
  const at = (root: import('@playwright/test').Locator, chip: string) => root.evaluate((frame, selector) => {
    const box = frame.getBoundingClientRect(); const own = frame.querySelector(selector)!.getBoundingClientRect();
    return { x: (own.left + own.width / 2 - box.left) / box.width, y: (own.top + own.height / 2 - box.top) / box.height, ratio: box.width / box.height }; }, chip);
  const places = { editor: await at(editor.locator('.scene-canvas .tv-screen').first(), '.canvas-score-chip'),
    preview: await at(page.locator('.hr-screen-scaler > .room').first(), '.scene-positioned-chip'),
    tv: await at(screens[0]!.locator('main.room'), '.scene-positioned-chip'), tall: await at(screens[1]!.locator('main.room'), '.scene-positioned-chip') };
  for (const [where, place] of Object.entries(places)) {
    expect(place.x, `${where}: across`).toBeCloseTo(0.15, 2); expect(place.y, `${where}: down`).toBeCloseTo(0.2, 2);
    expect(place.ratio, `${where}: a 16:9 screen`).toBeCloseTo(16 / 9, 1);
  }
});
