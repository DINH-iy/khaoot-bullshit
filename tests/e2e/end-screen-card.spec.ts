import { yourGames } from './helpers.js';
import { expect, test } from '@playwright/test';

const ownerToken = process.env['LOCAL_OWNER_TOKEN'];
if (!ownerToken || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

test.use({ actionTimeout: 8_000 });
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
  // Edit opens it in the Scene editor like a scene: last in the list, the room's screen in the middle, its settings beside it.
  const shot = async (name: string) => { if (process.env['END_SCREEN_SHOTS']) { await page.waitForTimeout(900); await page.screenshot({ path: `${process.env['END_SCREEN_SHOTS']}/${name}.png` }); } };
  await end.getByRole('button', { name: 'Edit' }).click();
  const list = page.getByRole('navigation', { name: 'Scenes in play order' }); const row = list.locator('.scene-row').last(); const panel = page.locator('.end-panel');
  await expect(row).toHaveAttribute('aria-current', 'true'); await expect(row).toContainText('End screen'); await expect(list.locator('[aria-current]')).toHaveCount(1);
  const podium = page.locator('.end-preview .finale-podium-title'); await expect(podium).toContainText(': the winners'); await shot('podium');
  // The title: in the panel, and typed on the screen itself.
  await panel.getByRole('textbox', { name: 'Title over the podium' }).fill('Champions!'); await expect(podium).toHaveText('Champions!');
  await podium.getByRole('textbox').fill('Our heroes'); await expect(panel.getByRole('textbox', { name: 'Title over the podium' })).toHaveValue('Our heroes'); await expect(row).toContainText('Our heroes');
  await panel.getByRole('switch', { name: 'Confetti' }).click(); await expect(page.locator('.end-preview .finale-confetti')).toHaveCount(0);
  // The awards under the screen, one by one; taking one away in the panel takes it off the line.
  const awards = page.getByRole('group', { name: 'Award on the screen' }); const count = await awards.getByRole('button').count(); expect(count).toBeGreaterThan(2);
  await awards.getByRole('button').nth(1).click(); await expect(page.locator('.end-preview .finale-stat')).toBeVisible(); await shot('award');
  await panel.locator('[data-setting="awards"]').click(); await shot('awards-panel'); await panel.locator('.award-remove').last().click(); await expect(awards.getByRole('button')).toHaveCount(count - 1);
  await panel.getByRole('button', { name: 'Back' }).click(); await panel.locator('[data-setting="music"]').click(); await panel.getByRole('radio', { name: 'Quieter' }).click(); await panel.getByRole('button', { name: 'Back' }).click(); await expect(panel.locator('[data-setting="music"]')).toContainText('Quieter');
  await page.getByRole('group', { name: 'Devices' }).or(page.locator('.end-stage .segmented')).first().getByRole('button', { name: 'Phone' }).click(); await expect(page.locator('.end-preview .finale-me')).toBeVisible(); await shot('phone');
  // It is saved, and it is still open after a reload.
  await expect(page.getByRole('status').filter({ hasText: 'All changes saved' }).or(page.getByText(/^Saved/)).first()).toBeVisible({ timeout: 10_000 }); await page.waitForTimeout(1500); await page.reload();
  await expect(panel.getByRole('textbox', { name: 'Title over the podium' })).toHaveValue('Our heroes'); await expect(panel.getByRole('switch', { name: 'Confetti' })).toHaveAttribute('aria-checked', 'false');
  // A new scene goes before it, and is open instead.
  const scenes = await list.locator('.scene-row').count(); await page.locator('.scene-add-after').click(); await expect(page.locator('.floating-menu')).toBeVisible(); await page.keyboard.press('Escape');
  await list.locator('.scene-row').first().click(); await expect(panel).toHaveCount(0); await expect(page.locator('.calm-panel')).toBeVisible(); expect(await list.locator('.scene-row').count()).toBe(scenes);
});
