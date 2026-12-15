import { yourGames } from './helpers.js';
import { expect, test } from '@playwright/test';

const ownerToken = process.env['LOCAL_OWNER_TOKEN'];
if (!ownerToken || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

// The owner (15 Dec 2026): the end screen's card behaves like a scene's (select it, drag it, it stays where it was put),
// but it can never be removed.
test("the end screen's card can be selected and moved, stays where it was put, and cannot be removed", async ({ page, baseURL }) => {
  test.skip(test.info().project.name === 'android-chrome', 'Canvas gestures use the desktop project.');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  const mine = await yourGames(page);
  await mine.getByRole('button', { name: 'New game', exact: true }).click();
  await mine.getByLabel('Name of your new game').fill(`End card ${Date.now()}`);
  await mine.getByRole('button', { name: 'Create and open' }).click();
  await page.waitForURL(/[?&]edit=/);
  const end = page.locator('.end-screen-card');
  await expect(end).toBeVisible();
  const before = (await end.boundingBox())!;
  // A click selects it.
  await end.click({ position: { x: 40, y: 20 } });
  await expect(end).toHaveClass(/selected/);
  // Delete does nothing to it (it is not a scene).
  await page.keyboard.press('Delete');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(end).toBeVisible();
  // A drag moves it, and it stays there after a reload.
  await page.mouse.move(before.x + 40, before.y + 20); await page.mouse.down();
  await page.mouse.move(before.x + 40, before.y + 120, { steps: 8 }); await page.mouse.move(before.x + 40, before.y + 220, { steps: 8 }); await page.mouse.up();
  await expect(page.getByRole('status').filter({ hasText: 'All changes saved' })).toBeVisible({ timeout: 10_000 });
  const moved = (await end.boundingBox())!;
  expect(moved.y - before.y).toBeGreaterThan(120);
  // Measured against a scene's card: the map may open at another zoom or spot after a reload.
  const scene = page.locator('.scene-card').first();
  const offset = async () => { const a = (await end.boundingBox())!; const b = (await scene.boundingBox())!; return (a.y - b.y) / b.height; };
  const was = await offset();
  await page.reload();
  await expect(end).toBeVisible();
  expect(Math.abs((await offset()) - was)).toBeLessThan(0.05);
  // The Edit button still opens the end screen's settings.
  await end.getByRole('button', { name: 'Edit' }).click();
  await expect(page.getByRole('tab', { name: 'End screen', selected: true })).toBeVisible();
});
