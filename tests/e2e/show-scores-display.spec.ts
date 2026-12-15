import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

// The owner (15 Dec 2026): in a game that keeps the scores secret, the host's Show scores between rounds showed every
// total as 0 on the shared screen (only the host's own screen had them). The shared screen now gets the real totals.
test("the host's Show scores shows the real totals on the shared screen in a game that keeps scores secret", async ({ page, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'The host, the shared screen and a phone side by side.');
  test.setTimeout(120_000);
  await page.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const headers = { 'x-party-request': '1', origin: baseURL! };
  const gameId = randomUUID(); const sessionId = randomUUID();
  const text = JSON.stringify({ title: `Secret ${Date.now()}`, room: { showScores: false }, scenes: [
    { id: 'q1', type: 'quiz', question: 'Capital of Australia?', answers: ['Canberra', 'Sydney'], correct: 'Canberra' },
    { id: 'q2', type: 'quiz', question: 'Capital of Canada?', answers: ['Ottawa', 'Toronto'], correct: 'Ottawa' }] });
  expect((await page.request.post(`${baseURL}/api/host/games/import`, { headers, data: { gameId, text } })).ok()).toBe(true);
  const games = `${baseURL}/api/host/games`;
  const draft = (await (await page.request.get(`${games}/${gameId}`, { headers })).json()).data;
  expect((await page.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: draft.revision } })).ok()).toBe(true);
  expect((await page.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId, commandId: randomUUID() } })).ok()).toBe(true);
  await page.goto(`${baseURL}/?room=${sessionId}`);
  const code = (await page.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  const pass = (await (await page.request.post(`${baseURL}/api/rooms/${sessionId}/display`, { headers, data: {} })).json()).data.token as string;
  const screenContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const phoneContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  try {
    const screen = await screenContext.newPage(); const phone = await phoneContext.newPage();
    await screen.goto(`${baseURL}/?room=${sessionId}&display=1#access=${pass}`);
    await phone.goto(`${baseURL}/?code=${code}`);
    await phone.getByLabel('Your name').fill('Rea');
    await phone.getByRole('button', { name: 'Join', exact: true }).click();
    await expect(page.getByText('Rea · connected', { exact: false })).toBeAttached();
    await page.getByRole('button', { name: 'Start the game' }).click();
    await phone.getByRole('radio', { name: 'Canberra', exact: true }).check();
    await phone.getByRole('button', { name: 'Save answer', exact: true }).click();
    await page.getByRole('button', { name: 'Close answers' }).click();
    await page.getByRole('button', { name: 'Reveal results' }).click();
    // The host shows the scores now (Show scores, between rounds).
    expect((await page.request.post(`${baseURL}/api/rooms/${sessionId}/settings`, { headers, data: { scoresShown: true } })).ok()).toBe(true);
    const row = screen.locator('.score-points').first();
    await expect(row).toBeVisible();
    await expect(row).not.toHaveText(/^\s*0\s*(pts?|points?)?\s*$/i);
    await expect(row).toContainText(/[1-9]/);
  } finally { await screenContext.close(); await phoneContext.close(); }
});
