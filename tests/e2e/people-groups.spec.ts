import { openRoomFor } from './helpers.js';
import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const ownerToken = process.env['LOCAL_OWNER_TOKEN'];
if (!ownerToken || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

test('the owner groups people in admin and adds a whole group to a room at once', async ({ page, baseURL }) => {
  test.skip(test.info().project.name === 'android-chrome', 'Admin and hosting are checked on the desktop.');
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const tag = randomUUID().slice(0, 4);
  const [ann, bo, cy] = ['Ann', 'Bo', 'Cy'].map(name => `${name} ${tag}`);
  for (const name of [ann, bo, cy]) expect((await page.request.post(`${baseURL}/api/host/people`, { headers: { 'x-party-request': '1', origin: baseURL! }, data: { name } })).ok()).toBe(true);

  // Admin → People → Groups: make a group and tick who is in it.
  await page.goto(`${baseURL}/?admin=people&tab=groups`);
  await expect(page.getByRole('tab', { name: 'Groups' })).toHaveAttribute('aria-selected', 'true');
  const groupName = `Friday club ${tag}`;
  await page.getByRole('button', { name: 'Make group' }).click();
  const make = page.getByRole('dialog', { name: 'Make a group' });
  await make.getByLabel('Name').fill(groupName);
  await make.getByRole('button', { name: 'Make group' }).click();
  // The new group opens beside the list; ticking someone saves by itself.
  const group = page.locator('.group-detail');
  await expect(group.getByRole('heading', { name: groupName, exact: true })).toBeVisible();
  await group.getByRole('searchbox', { name: 'Search people to add' }).fill(tag);
  const members = page.getByRole('group', { name: `Who is in ${groupName}` });
  await members.getByRole('checkbox', { name: ann }).click(); await expect(members.getByRole('checkbox', { name: ann })).toHaveAttribute('aria-checked', 'true');
  await members.getByRole('checkbox', { name: bo }).click(); await expect(members.getByRole('checkbox', { name: bo })).toHaveAttribute('aria-checked', 'true');
  await page.waitForFunction(() => document.getAnimations().every(animation => animation.playState !== 'running'));
  expect((await new AxeBuilder({ page }).include('.admin-shell').analyze()).violations).toEqual([]);
  await expect(page.getByRole('navigation', { name: 'Groups' }).getByRole('button', { name: new RegExp(groupName) })).toContainText('2 people');

  // In a room: Add people, tick the group, and both are on the list (Cy is not).
  await page.goto(`${baseURL}/?host=1`);
  await openRoomFor(page, 'Timed quiz');
  await expect(page.getByRole('button', { name: 'Start the game' })).toBeVisible();
  await page.getByRole('button', { name: 'Add people who played before', exact: true }).click();
  await page.getByRole('button', { name: 'Add people', exact: true }).click();
  // The room's list is the server's: the tick shows once the room has saved it.
  const groupBox = page.locator('.group-picker').getByLabel(new RegExp(groupName));
  await groupBox.click(); await expect(groupBox).toBeChecked();
  const added = page.locator('.expected-list');
  await expect(added).toContainText(ann); await expect(added).toContainText(bo); await expect(added).not.toContainText(cy);
  // Unticking the group takes its members off again.
  await groupBox.click(); await expect(groupBox).not.toBeChecked();
  await expect(page.locator('.expected-list')).toHaveCount(0);
});
