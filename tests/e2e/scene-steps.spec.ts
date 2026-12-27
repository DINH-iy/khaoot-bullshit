import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

// Steps before a scene and after its reveal (owner, 15 Dec 2026): added in the strip under the Scene editor's canvas, each a screen of its own
// that the host moves on from with Next.
test('a scene’s steps before the question and after the reveal play one by one in the game', async ({ page, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'A desktop editor.');
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID();
  const headers = { 'x-party-request': '1', origin: baseURL! };
  const text = JSON.stringify({ title: `Steps ${Date.now()}`, scenes: [
    { id: 'q1', type: 'quiz', question: 'Capital of Australia?', answers: ['Canberra', 'Sydney'], correct: 'Canberra', explain: 'One try only.',
      before: { title: true, scores: true }, after: { right: true, points: true, scores: true, leader: true }, screens: { results: { graphic: 'birthday' } } }] });
  expect((await page.request.post(`${baseURL}/api/host/games/import`, { headers, data: { gameId, text } })).ok()).toBe(true);
  await page.goto(`${baseURL}/?edit=${gameId}&view=scene`);
  // The line under the scene (canvas page 72): the steps the import set, in the order the room sees them.
  const line = page.getByRole('group', { name: 'What the room sees, in order' });
  await expect.poll(() => line.getByRole('button').evaluateAll(steps => steps.map(step => step.getAttribute('aria-label')))).toEqual(['Add before it', 'Title card', 'Scoreboard', 'How it works', 'Question', 'Answer', 'Who got it right', 'Points', 'Scoreboard', 'Leader', 'Add after it']);

  await page.getByRole('button', { name: 'View', exact: true }).click();
  await page.getByRole('dialog', { name: 'View' }).getByRole('button', { name: 'Game preview' }).click();
  const screen = page.frameLocator('iframe[title="Shared screen of the game preview"]');
  const phone = page.frameLocator('iframe[title="Phone of the game preview"]');
  const hostBar = page.getByRole('group', { name: 'Host' });
  const next = () => hostBar.getByRole('button', { name: 'Next' }).click();
  await expect(screen.getByRole('heading', { name: 'Quiz' })).toBeVisible({ timeout: 20_000 });
  await next();
  await expect(screen.getByRole('heading', { name: 'Scoreboard' })).toBeVisible();
  await next();
  await expect(screen.getByText('One try only.')).toBeVisible();
  await hostBar.getByRole('button', { name: 'Start the round' }).click();
  await page.getByRole('button', { name: 'Phone', exact: true }).first().click();
  await phone.getByText('Canberra').first().click();
  await page.waitForTimeout(500); // the answer is sent; the step after the reveal shows it was counted
  await page.getByRole('button', { name: 'Shared screen', exact: true }).first().click();
  await hostBar.getByRole('button', { name: 'Close answers' }).click();
  await hostBar.getByRole('button', { name: 'Reveal results' }).click();
  await expect(screen.locator('.res .res-tile').first()).toContainText('Canberra');
  await next();
  // One player in the preview room: the single face, with the round graphic of the Results look behind it (board ST_right).
  await expect(screen.getByRole('heading', { name: / knew it!$/ })).toBeVisible();
  await expect(screen.locator('.round-backdrop.round-g-birthday')).toHaveCount(1);
  await expect(screen.locator('.sm .sm-person')).toHaveCount(1);
  await next();
  await expect(screen.getByRole('heading', { name: 'Points!' })).toBeVisible();
  await next();
  // The scoreboard after a round has a sentence as its title (page 63).
  await expect(screen.locator('.res:not(.sm) .res-title')).toBeVisible();
  await next();
  await expect(screen.getByRole('heading', { name: / takes the lead!$/ })).toBeVisible();
  await page.getByRole('button', { name: 'Phone', exact: true }).first().click();
  await expect(phone.getByRole('heading', { name: 'In the lead' })).toBeVisible();
});
