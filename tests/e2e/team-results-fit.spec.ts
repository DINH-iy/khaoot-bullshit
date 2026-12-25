import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { confirmTeams } from './helpers.js';
const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

// The owner (17 Dec 2026): a team challenge's results ran off the bottom of a shared screen wider than 16:9. With 12
// teams the team points still fit, and the screen lists the team points only (not every player's again).
test('a challenge judged for 12 teams shows every team’s points on a wide shared screen', async ({ page, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'Twelve phones and a shared screen.');
  test.setTimeout(180_000);
  await page.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const headers = { 'x-party-request': '1', origin: baseURL! };
  const gameId = randomUUID(); const sessionId = randomUUID();
  const text = JSON.stringify({ title: `Twelve ${Date.now()}`, scenes: [
    { id: 'teams', type: 'pick-teams', title: 'Pick your teams', teams: 12, how: 'random', follow: true, next: 'wrap' },
    { id: 'wrap', type: 'challenge', question: 'Inpakchallenge!\n\n60 seconden, één hand per persoon.\nWie pakt het mooiste cadeau in?', maxPoints: 10 }] });
  const imported = await page.request.post(`${baseURL}/api/host/games/import`, { headers, data: { gameId, text } }); expect(imported.ok(), await imported.text()).toBe(true);
  const games = `${baseURL}/api/host/games`;
  const draft = (await (await page.request.get(`${games}/${gameId}`, { headers })).json()).data;
  expect((await page.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: draft.revision } })).ok()).toBe(true);
  expect((await page.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId, commandId: randomUUID() } })).ok()).toBe(true);
  await page.goto(`${baseURL}/?room=${sessionId}`);
  const code = (await page.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  const pass = (await (await page.request.post(`${baseURL}/api/rooms/${sessionId}/display`, { headers, data: {} })).json()).data.token as string;
  // The owner's TV window: 1600 × 845, wider than 16:9.
  const screen = await (await browser.newContext({ viewport: { width: 1600, height: 845 }, reducedMotion: 'reduce' })).newPage();
  await screen.goto(`${baseURL}/?room=${sessionId}&display=1#access=${pass}`);
  for (let at = 1; at <= 12; at++) { const phone = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage(); const name = `P${at}`;
    await phone.goto(`${baseURL}/?code=${code}`); await phone.getByLabel('Your name').fill(name); await phone.getByRole('button', { name: 'Join', exact: true }).click();
    await expect(page.getByText(`${name} · connected`, { exact: false })).toBeAttached(); }
  await page.getByRole('button', { name: 'Start the game' }).click();
  await confirmTeams(page);
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  // The host's step button closes the challenge; every team is judged, then the results are revealed.
  const step = page.locator('.hr-primary:visible').first();
  for (let move = 0; move < 4 && !(await page.getByLabel(/^Points for /).first().isVisible()); move++) { await step.click(); await page.waitForTimeout(500); }
  // The Round tab's judging tool (page 40) opens the next team still to judge after each Give.
  const judging = page.getByRole('region', { name: 'Give points' });
  await expect(judging.locator('.rt-row')).toHaveCount(12);
  for (let at = 0; at < 12; at++) { await judging.getByLabel(/^Points for /).fill(String(10 - (at % 10))); await judging.locator('.rt-row[data-open]').getByRole('button', { name: 'Give', exact: true }).click(); await expect(judging.locator('.rt-chip-ok')).toHaveCount(at + 1); }
  await page.getByRole('button', { name: 'Reveal results' }).click();
  const rows = screen.locator('.res ol > li');
  await expect(rows).toHaveCount(12);
  // Most points first, all twelve teams on the screen as faces of their own (page 60).
  await expect(rows.first()).toContainText('10');
  if (process.env['FIT_SHOTS']) await screen.screenshot({ path: `${process.env['FIT_SHOTS']}/twelve.png` });
  const low = await screen.locator('.res-board .res-face').evaluateAll(faces => Math.max(...faces.map(face => face.getBoundingClientRect().bottom)));
  expect(low).toBeLessThanOrEqual(845);
});
