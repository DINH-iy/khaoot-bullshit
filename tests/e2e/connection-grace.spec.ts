import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

// The owner (15 Dec 2026): some players kept dropping. A short blip now passes unseen (the phone does not say
// "Disconnected", the host still sees the player), a longer drop shows, and the phone comes back by itself.
test('a short blip passes unseen, a longer drop shows, and the phone reconnects by itself', async ({ page, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'The host and a phone side by side.');
  test.setTimeout(120_000);
  await page.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const headers = { 'x-party-request': '1', origin: baseURL! };
  const gameId = randomUUID(); const sessionId = randomUUID();
  const text = JSON.stringify({ title: `Blips ${Date.now()}`, scenes: [{ id: 'q1', type: 'quiz', question: 'Capital of Australia?', answers: ['Canberra', 'Sydney'], correct: 'Canberra' }] });
  expect((await page.request.post(`${baseURL}/api/host/games/import`, { headers, data: { gameId, text } })).ok()).toBe(true);
  const games = `${baseURL}/api/host/games`;
  const draft = (await (await page.request.get(`${games}/${gameId}`, { headers })).json()).data;
  expect((await page.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: draft.revision } })).ok()).toBe(true);
  expect((await page.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId, commandId: randomUUID() } })).ok()).toBe(true);
  await page.goto(`${baseURL}/?room=${sessionId}`);
  const code = (await page.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  const phoneContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  try {
    const phone = await phoneContext.newPage();
    await phone.goto(`${baseURL}/?code=${code}`);
    await phone.getByLabel('Your name').fill('Ada');
    await phone.getByRole('button', { name: 'Join', exact: true }).click();
    const there = page.getByText('Ada · connected', { exact: false });
    await expect(there).toBeAttached();
    const lost = phone.locator('main.room.offline');
    // A blip of a second and a half: nobody sees it.
    await phoneContext.setOffline(true);
    await phone.waitForTimeout(1500);
    await expect(lost).toHaveCount(0);
    await phoneContext.setOffline(false);
    await phone.waitForTimeout(3000);
    await expect(lost).toHaveCount(0);
    await expect(there).toBeAttached();
    // A longer drop shows on the phone, and the host sees the player gone.
    await phoneContext.setOffline(true);
    await expect(lost).toBeVisible({ timeout: 10_000 });
    await expect(there).toHaveCount(0, { timeout: 50_000 });
    // The network comes back: the phone reconnects by itself, with no tap.
    await phoneContext.setOffline(false);
    await expect(lost).toHaveCount(0, { timeout: 20_000 });
    await expect(there).toBeAttached({ timeout: 20_000 });
  } finally { await phoneContext.close(); }
});
