import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

// The owner's review (14 Dec 2026): with plain letters as answer marks, the phone's answers shrank to the smallest size.
// A plain letter pokes a pixel out of its own line; that is no reason to shrink the answer next to it.
test('a plain answer mark does not shrink the answers on the phone', async ({ page, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'The host and a phone open side by side.');
  await page.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const headers = { 'x-party-request': '1', origin: baseURL! };
  const gameId = randomUUID(); const sessionId = randomUUID(); const games = `${baseURL}/api/host/games`;
  const created = (await (await page.request.post(games, { headers, data: { gameId, title: 'Plain marks', startFrom: 'timed-quiz' } })).json()).data;
  const definition = { ...created.definition, presentation: { theme: { markerShape: 'plain' } } };
  const saved = await page.request.put(`${games}/${gameId}/draft`, { headers, data: { expectedRevision: created.revision, definition } });
  expect(saved.ok()).toBe(true);
  expect((await page.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: (await saved.json()).data.revision } })).ok()).toBe(true);
  expect((await page.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId, commandId: randomUUID() } })).ok()).toBe(true);
  await page.goto(`${baseURL}/?room=${sessionId}`);
  const code = (await page.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  const phoneContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  try {
    const phone = await phoneContext.newPage();
    await phone.goto(`${baseURL}/?code=${code}`);
    await phone.getByLabel('Your name').fill('Ada');
    await phone.getByRole('button', { name: 'Join', exact: true }).click();
    await expect(page.getByText('Ada · connected', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: 'Start the game' }).click();
    const tiles = phone.locator('.q-tiles .tile');
    await expect(tiles).toHaveCount(4);
    for (const tile of await tiles.all()) await expect.poll(() => tile.evaluate(el => (el as HTMLElement).style.getPropertyValue('--fit'))).toBe('1');
  } finally {
    await phoneContext.close();
  }
});
