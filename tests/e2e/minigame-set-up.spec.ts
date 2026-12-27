import { randomUUID } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { MAP_PRESETS } from '../../apps/web/src/editor/controls/map-presets.js';
import { MINIGAME_KEYS, parseMinigameSettings } from '../../packages/contracts/dist/index.js';
import { openSetting, openSetUp } from './helpers.js';

// Choosing and setting up a minigame in the real editor (canvas page 67).
const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

async function editorWith(page: Page, baseURL: string, stage: Record<string, unknown>) {
  await page.goto(`${baseURL}/?host=1#owner=${token}`); await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID(); const games = `${baseURL}/api/host/games`; const headers = { 'x-party-request': '1', origin: baseURL };
  const draft = (await (await page.request.post(games, { headers, data: { gameId, title: 'Set-up night', startFrom: null } })).json()).data;
  const definition = { formatVersion: 2, title: 'Set-up night', startNodeKey: 'one', edges: [], nodes: [{ key: 'one', stages: [{ key: 'main', kind: 'minigame', ...stage }] }] };
  expect((await page.request.put(`${games}/${gameId}/draft`, { headers, data: { expectedRevision: draft.revision, definition } })).ok()).toBe(true);
  await page.goto(`${baseURL}/?edit=${gameId}&view=scene`);
  return async () => (await (await page.request.get(`${games}/${gameId}`, { headers })).json()).data.definition.nodes[0].stages[0] as Record<string, unknown>;
}

test('every minigame and map game: chosen on the wall, every button opens, and it is saved', async ({ page, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'The desktop editor.'); test.setTimeout(240_000);
  const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 900 });
  const saved = await editorWith(page, baseURL!, { prompt: 'Left or right!', game: 'majority', durationMs: 20_000 });
  const cards = [...MINIGAME_KEYS.filter(key => key !== 'majority'), ...MAP_PRESETS.map(preset => `where-in-the-world:${preset}`), 'majority'];
  for (const card of cards) await test.step(card, async () => {
    await page.getByRole('button', { name: 'Change', exact: true }).click();
    await page.locator(`.setup-card[data-game="${card}"]`).click();
    const window = page.locator('.setup-window[open]'); const buttons = window.locator('.setup-button');
    await expect(window.locator('.setup-tv .play-on')).toBeVisible(); await expect(window.locator('.setup-phone .phone-screen')).toBeVisible();
    for (let index = 0; index < await buttons.count(); index++) {
      await buttons.nth(index).click(); const popup = window.locator('.setup-popup'); await expect(popup).toHaveCount(1);
      const [box, own] = await Promise.all([popup.boundingBox(), buttons.nth(index).boundingBox()]);
      expect(box!.y, `${card} ${index}`).toBeGreaterThanOrEqual(0); expect(box!.y + box!.height).toBeLessThanOrEqual(own!.y); expect(box!.x).toBeGreaterThanOrEqual(0); expect(box!.x + box!.width).toBeLessThanOrEqual(1440);
      expect(await popup.evaluate(element => element.contains(document.activeElement)), `${card} ${index}: the focus goes in`).toBe(true);
    }
    await window.locator('.setup-done').click(); await expect(window).toHaveCount(0);
    const game = card.split(':')[0]!;
    await expect.poll(async () => { const stage = await saved(); return stage['game'] === game && parseMinigameSettings(game, stage['settings']) !== null; }).toBe(true);
  });
  expect(errors).toEqual([]);
});

test('Cancel throws everything away, Done is one step, and a scene keeps what it had', async ({ page, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'The desktop editor.');
  // Older ways of writing it down: no timer of its own, points as a list of places, the Ready moment off.
  const before = { key: 'main', kind: 'minigame', prompt: 'Which door?', game: 'lucky-doors', durationMs: null, ready: false, settings: { doorsMilli: ['5000', '10000', '0'], order: 'fixed' } };
  const saved = await editorWith(page, baseURL!, before);
  let window = await openSetUp(page); const stored = await saved();
  for (const name of ['Doors', 'Mix them', 'Time', 'Text']) await openSetting(window, name);
  await window.getByRole('button', { name: 'Done', exact: true }).click(); await page.waitForTimeout(1500);
  expect(await saved()).toEqual(stored);
  window = await openSetUp(page);
  await (await openSetting(window, 'Doors')).getByRole('button', { name: 'Add a door' }).click();
  await (await openSetting(window, 'Text')).getByRole('textbox').fill('');
  await window.getByRole('button', { name: 'Cancel', exact: true }).last().click(); await page.waitForTimeout(1500);
  expect(await saved()).toEqual(stored);
  window = await openSetUp(page);
  await (await openSetting(window, 'Doors')).getByRole('button', { name: 'Add a door' }).click();
  await (await openSetting(window, 'Mix them')).getByRole('switch').click();
  await (await openSetting(window, 'Text')).getByRole('textbox').fill('');
  await expect(window.getByRole('button', { name: 'Text Standard' })).toBeVisible();
  await window.getByRole('button', { name: 'Done', exact: true }).click();
  await expect.poll(saved).toMatchObject({ prompt: 'Lucky doors!', durationMs: null, ready: false, settings: { doorsMilli: ['5000', '10000', '0', '0'] } });
  await page.getByRole('button', { name: /^Undo/ }).first().click();
  await expect.poll(saved).toEqual(stored);
});

test('the set-up window works with the keyboard, reads well and fits a phone', async ({ page, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'Sets its own sizes.');
  await editorWith(page, baseURL!, { prompt: 'Tap race!', game: 'tap-race', durationMs: 20_000 });
  const window = await openSetUp(page); const race = window.getByRole('button', { name: 'Race 10 s' });
  await race.focus(); await page.keyboard.press('Enter'); await expect(window.getByRole('dialog', { name: 'Race' })).toBeVisible();
  expect((await new AxeBuilder({ page }).include('.setup-window').exclude('.setup-tv').exclude('.setup-phone').analyze()).violations).toEqual([]);
  await page.keyboard.press('Escape'); await expect(race).toBeFocused(); await expect(window).toBeVisible();
  // Tapping outside, or the button again, closes it.
  await race.click(); await window.locator('.setup-head h2').click(); await expect(window.locator('.setup-popup')).toHaveCount(0);
  await race.click(); await race.click(); await expect(window.locator('.setup-popup')).toHaveCount(0);
  // Try it plays it for real and comes back to the window.
  await window.getByRole('button', { name: 'Try it' }).first().click();
  const trying = page.getByRole('dialog', { name: 'Preview' }); await expect(trying).toBeVisible(); await page.keyboard.press('Escape'); await expect(trying).toBeHidden(); await expect(window).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  const [tv, phone] = await Promise.all([window.locator('.setup-tv').boundingBox(), window.locator('.phone-device').boundingBox()]); expect(phone!.y).toBeGreaterThan(tv!.y + tv!.height);
  await (await openSetting(window, 'Race')).getByRole('button', { name: 'More', exact: true }).first().click(); await expect(window.getByRole('dialog', { name: 'Race' })).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
