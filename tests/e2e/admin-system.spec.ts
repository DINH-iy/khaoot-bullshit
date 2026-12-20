import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { dashedCode, openRoomFor } from './helpers.js';

const ownerToken = process.env['LOCAL_OWNER_TOKEN'];
if (!ownerToken || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

test('the owner sees open rooms and closes one, checks storage, and finds it in the action log', async ({ page, baseURL }) => {
  test.skip(test.info().project.name === 'android-chrome', 'Admin is checked on the desktop.');
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  await openRoomFor(page, 'Timed quiz');
  const code = (await page.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');

  await page.goto(`${baseURL}/?admin=rooms`);
  await expect(page.getByRole('heading', { name: 'Live rooms', level: 1 })).toBeVisible();
  const room = page.locator('.admin-item').filter({ hasText: `Room ${dashedCode(code)}` });
  await expect(room).toContainText('Waiting to start');
  // The admin sidebar (step 9.1): this page marked, the open game counted; Ctrl+K jumps to another page.
  const side = page.getByRole('complementary', { name: 'Admin' });
  await expect(side.getByRole('link', { name: /Live rooms/ })).toHaveAttribute('aria-current', 'page');
  await expect(side.getByRole('link', { name: /Live rooms/ }).locator('.admin-count')).toHaveText(/^[1-9]\d*$/);
  expect((await new AxeBuilder({ page }).include('.admin-shell').analyze()).violations).toEqual([]);
  await page.keyboard.press('Control+k');
  await page.getByRole('combobox').fill('action');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Action log', level: 1 })).toBeVisible();
  await expect(page).toHaveURL(/\?admin=actions$/);
  await page.goBack();
  if (process.env['TEAM_SHOTS']) await page.screenshot({ path: `${process.env['TEAM_SHOTS']}/admin-rooms.png` });
  await room.getByRole('button', { name: 'Close room' }).click();
  await room.getByRole('button', { name: `Yes, close room ${dashedCode(code)}` }).click();
  await expect(page.locator('.admin-item').filter({ hasText: `Room ${dashedCode(code)}` })).toHaveCount(0);

  await page.goto(`${baseURL}/?admin=storage`);
  await expect(page.getByText('Players\' uploads', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Clean up now' }).click();
  await expect(page.getByRole('status').filter({ hasText: /Removed|Nothing to clean up/ })).toBeVisible();
  expect((await new AxeBuilder({ page }).include('.admin-page').analyze()).violations).toEqual([]);
  if (process.env['TEAM_SHOTS']) await page.screenshot({ path: `${process.env['TEAM_SHOTS']}/admin-storage.png` });

  await page.goto(`${baseURL}/?admin=health`);
  await expect(page.getByRole('heading', { name: 'Database', level: 2 })).toContainText(/OK|Worth a look/);
  await expect(page.locator('.health-part').filter({ hasText: 'Database' })).toContainText('Reachableyes');
  expect((await new AxeBuilder({ page }).include('.admin-page').analyze()).violations).toEqual([]);
  if (process.env['TEAM_SHOTS']) await page.screenshot({ path: `${process.env['TEAM_SHOTS']}/admin-health.png`, fullPage: true });

  await page.goto(`${baseURL}/?admin=actions`);
  await page.getByLabel('Search').fill(code);
  await expect(page.locator('.action-log li').first()).toContainText('Closed a room');
  expect((await new AxeBuilder({ page }).include('.admin-page').analyze()).violations).toEqual([]);
  if (process.env['TEAM_SHOTS']) { await page.getByLabel('Search').fill(''); await page.screenshot({ path: `${process.env['TEAM_SHOTS']}/admin-actions.png` }); }
});
