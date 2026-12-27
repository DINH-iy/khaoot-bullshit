import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { openSceneSetting } from './helpers.js';
const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

// The owner (17 Dec 2026): every chip on the canvas can be selected and removed, and a removed chip is never lost: the
// scene's Chips tab lists it under Add a chip.
test('a chip in the top line is removed on the canvas and added back from the Chips tab', async ({ page, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'A desktop editor.');
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID();
  const headers = { 'x-party-request': '1', origin: baseURL! };
  const text = JSON.stringify({ title: `Chips ${Date.now()}`, scenes: [
    { id: 'teams', type: 'pick-teams', title: 'Pick your teams', teams: 2, how: 'random', follow: true, next: 'wrap' },
    { id: 'wrap', type: 'challenge', question: 'Wrap the nicest present', maxPoints: 3 }] });
  const imported = await page.request.post(`${baseURL}/api/host/games/import`, { headers, data: { gameId, text } }); expect(imported.ok(), await imported.text()).toBe(true);
  await page.goto(`${baseURL}/?edit=${gameId}&view=scene`);
  await page.locator('.scene-list').getByText('Wrap the nicest present', { exact: false }).first().click();
  const canvas = page.locator('.scene-canvas .tv-screen').first();
  const teamChips = canvas.locator('[data-chip="teams"]');
  await expect(teamChips).toBeVisible();

  // Selected on the canvas: outlined, with one tool, the red bin.
  await teamChips.click();
  await expect(teamChips).toHaveAttribute('data-chip-selected', '');
  const bin = page.getByRole('toolbar').getByRole('button', { name: 'Remove “Team chips” from this scene' });
  await expect(bin).toHaveClass(/canvas-tool-remove/);
  await bin.click();
  await expect(teamChips).toHaveCount(0);

  // The same for The host judges, under the challenge.
  const judges = canvas.locator('[data-chip="judges"]');
  await judges.click();
  await page.getByRole('toolbar').getByRole('button', { name: 'Remove “The host judges” from this scene' }).click();
  await expect(judges).toHaveCount(0);

  // How it looks: both wait under Add a chip; Add puts one back on the canvas.
  await page.keyboard.press('Escape');
  await openSceneSetting(page, 'looks');
  const waiting = page.getByRole('region', { name: 'Add a chip' });
  await expect(waiting.getByText('Team chips')).toBeVisible();
  await expect(waiting.getByText('The host judges')).toBeVisible();
  await waiting.getByRole('button', { name: 'Add Team chips' }).click();
  await expect(teamChips).toBeVisible();
  await expect(page.getByRole('region', { name: 'On this scene' }).getByRole('button', { name: 'Remove Team chips' })).toBeVisible();
  await expect(waiting.getByText('Team chips')).toHaveCount(0);
});
