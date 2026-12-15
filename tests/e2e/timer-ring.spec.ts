import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');
// The owner (15 Dec 2026): the shared screen's ring jumped at every update; it now glides between them (with normal
// motion; a screen that asks for reduced motion keeps it still between updates).
test("the shared screen's timer ring glides instead of jumping", async ({ page, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'The host and the shared screen side by side.');
  await page.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const headers = { 'x-party-request': '1', origin: baseURL! };
  const gameId = randomUUID(); const sessionId = randomUUID();
  const text = JSON.stringify({ title: `Ring ${Date.now()}`, scenes: [{ id: 'q1', type: 'quiz', question: 'Capital of Australia?', answers: ['Canberra', 'Sydney'], correct: 'Canberra', seconds: 10 }] });
  expect((await page.request.post(`${baseURL}/api/host/games/import`, { headers, data: { gameId, text } })).ok()).toBe(true);
  const games = `${baseURL}/api/host/games`;
  const draft = (await (await page.request.get(`${games}/${gameId}`, { headers })).json()).data;
  await page.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: draft.revision } });
  await page.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId, commandId: randomUUID() } });
  await page.goto(`${baseURL}/?room=${sessionId}`);
  const pass = (await (await page.request.post(`${baseURL}/api/rooms/${sessionId}/display`, { headers, data: {} })).json()).data.token as string;
  const sc = await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: 'no-preference' }); const screen = await sc.newPage();
  await screen.goto(`${baseURL}/?room=${sessionId}&display=1#access=${pass}`);
  await page.getByRole('button', { name: 'Start the game' }).click();
  await expect(screen.locator('.q-ring')).toBeVisible();
  const values = await screen.evaluate(async () => { const ring = document.querySelector('.q-ring')!; const seen: string[] = [];
    for (let i = 0; i < 25; i++) { seen.push(getComputedStyle(ring).getPropertyValue('--q-share')); await new Promise(r => setTimeout(r, 40)); } return seen; });
  // Four updates a second would give about four values; gliding gives many more.
  expect(new Set(values).size).toBeGreaterThan(10);
  await sc.close();
});
