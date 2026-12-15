import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');
// The owner (15 Dec 2026): in a captains' round the shared screen's line covered a question placed by hand; it now goes
// under the question's text wherever the question is, and the host can turn it off.
test('the captains line sits under a question placed by hand, and the host can turn it off', async ({ page, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'The host and the shared screen side by side.');
  test.setTimeout(120_000);
  await page.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const headers = { 'x-party-request': '1', origin: baseURL! };
  const gameId = randomUUID(); const sessionId = randomUUID();
  const text = JSON.stringify({ title: `Captains ${Date.now()}`, scenes: [
    { id: 'teams', type: 'pick-teams', title: 'Pick your teams', teams: 2, how: 'random', captains: true, follow: true, next: 'q1' },
    { id: 'q1', type: 'quiz', question: 'In welk jaar bracht Mariah Carey haar kersthit: “All I want for Christmas is you” uit?', answers: ['1988', '1991', '1994', '1999'], correct: '1994', promptStyle: { font: 'condensed', scale: 140 }, promptPlacement: { x: 50, y: 24, width: 92 } }] });
  const imported = await page.request.post(`${baseURL}/api/host/games/import`, { headers, data: { gameId, text } }); expect(imported.ok(), await imported.text()).toBe(true);
  const games = `${baseURL}/api/host/games`;
  const draft = (await (await page.request.get(`${games}/${gameId}`, { headers })).json()).data;
  const published = await page.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: draft.revision } }); expect(published.ok(), await published.text()).toBe(true);
  expect((await page.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId, commandId: randomUUID() } })).ok()).toBe(true);
  await page.goto(`${baseURL}/?room=${sessionId}`);
  const code = (await page.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  const pass = (await (await page.request.post(`${baseURL}/api/rooms/${sessionId}/display`, { headers, data: {} })).json()).data.token as string;
  const sc = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const screen = await sc.newPage();
  await screen.goto(`${baseURL}/?room=${sessionId}&display=1#access=${pass}`);
  for (const name of ['Rea', 'Bo']) { const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); const phone = await ctx.newPage();
    await phone.goto(`${baseURL}/?code=${code}`); await phone.getByLabel('Your name').fill(name); await phone.getByRole('button', { name: 'Join', exact: true }).click(); await expect(page.getByText(`${name} · connected`, { exact: false })).toBeAttached(); }
  await page.getByRole('button', { name: 'Start the game' }).click();
  await page.getByRole('button', { name: 'Start round with these teams' }).click();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  const line = screen.locator('.q-captains-hint');
  await expect(line).toBeVisible();
  const question = (await screen.locator('[data-question-text], .scene-positioned-text-box').first().locator('h2, p').first().boundingBox())!;
  expect((await line.boundingBox())!.y).toBeGreaterThanOrEqual(question.y + question.height);
  const off = await page.request.post(`${baseURL}/api/rooms/${sessionId}/settings`, { headers, data: { captainsHint: false } }); expect(off.ok(), await off.text()).toBe(true);
  await expect(line).toHaveCount(0);
  await expect(screen.locator('.scene-positioned-text-box').getByText('want for Christmas', { exact: false })).toBeVisible();
});
