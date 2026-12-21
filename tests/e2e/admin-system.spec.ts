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
  const room = page.getByRole('row').filter({ hasText: dashedCode(code) });
  await expect(room).toContainText('Waiting to start');
  await expect(room).toContainText('Lobby · waiting to start');
  await expect(room.getByRole('button', { name: 'Open as host' })).toBeVisible();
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
  await room.getByRole('button', { name: 'Close room…' }).click();
  const ask = page.getByRole('dialog', { name: `Close room ${dashedCode(code)}?` });
  await ask.getByRole('button', { name: 'Close room', exact: true }).click();
  await expect(page.getByRole('row').filter({ hasText: dashedCode(code) })).toHaveCount(0);

  await page.goto(`${baseURL}/?admin=storage`);
  await expect(page.getByText('used on this server')).toBeVisible();
  for (const part of ['Media library', 'Room history', 'Uploads from players', 'Device logs', 'Database']) await expect(page.getByRole('listitem').filter({ hasText: part })).toBeVisible();
  await page.getByRole('button', { name: 'Clean up now' }).click();
  await expect(page.getByRole('status').filter({ hasText: /Removed|Cleared|Nothing needed cleaning/ })).toBeVisible();
  expect((await new AxeBuilder({ page }).include('.admin-page').analyze()).violations).toEqual([]);
  if (process.env['TEAM_SHOTS']) await page.screenshot({ path: `${process.env['TEAM_SHOTS']}/admin-storage.png` });

  await page.goto(`${baseURL}/?admin=health`);
  // One verdict, then six cards; a card opens its numbers.
  await expect(page.getByRole('button', { name: 'Check again' })).toBeVisible();
  const database = page.getByRole('button', { name: /^Database/ });
  await expect(database).toContainText(/ok|worth a look/);
  await expect(page.locator('.sy-check')).toHaveCount(6);
  await database.click();
  await expect(page.getByRole('region', { name: 'Details: Database' })).toContainText('Reachableyes');
  expect((await new AxeBuilder({ page }).include('.admin-page').analyze()).violations).toEqual([]);
  if (process.env['TEAM_SHOTS']) await page.screenshot({ path: `${process.env['TEAM_SHOTS']}/admin-health.png`, fullPage: true });

  await page.goto(`${baseURL}/?admin=actions`);
  await page.getByRole('group', { name: 'Which changes' }).getByRole('button', { name: 'Rooms' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: code }).first()).toContainText('Closed a room');
  await expect(page.getByText('Kept for 90 days')).toBeVisible();
  expect((await new AxeBuilder({ page }).include('.admin-page').analyze()).violations).toEqual([]);
  if (process.env['TEAM_SHOTS']) await page.screenshot({ path: `${process.env['TEAM_SHOTS']}/admin-actions.png` });
});
