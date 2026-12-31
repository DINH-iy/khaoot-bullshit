import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { yourGames } from './helpers.js';

const ownerToken = process.env['LOCAL_OWNER_TOKEN'];
if (!ownerToken || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

/** The top left corner: the p. menu's place, outside every popup in the middle. */
const outside = (page: Page) => page.mouse.click(24, 24);

async function openEditor(page: Page, baseURL: string): Promise<void> {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID();
  const made = await page.request.post(`${baseURL}/api/host/games`, { headers: { 'x-party-request': '1', origin: baseURL }, data: { gameId, title: `Popups ${gameId.slice(0, 6)}`, startFrom: null } });
  expect(made.ok()).toBe(true);
  await page.goto(`${baseURL}/?edit=${gameId}`);
  await expect(page.getByRole('button', { name: 'Game menu' })).toBeVisible();
}
const openPanel = async (page: Page, name: string) => { await page.getByRole('button', { name: 'Game menu' }).click(); await page.getByRole('menuitem', { name }).click(); };

test.beforeEach(() => { test.skip(test.info().project.name === 'android-chrome', 'The editor’s popups are checked on the desktop.'); });

test('a click outside a panel of the editor closes it and does nothing else', async ({ page, baseURL }) => {
  await openEditor(page, baseURL!);
  for (const [name, panel] of [['Copy or export', '.export-panel'], ['Share & invite', '.invite-panel'], ['Versions', '.versions-panel']] as const) {
    await openPanel(page, name); await expect(page.locator(panel)).toBeVisible();
    await outside(page); await expect(page.locator(panel)).toHaveCount(0);
    // The Game menu's button lies under that click: it was not pressed.
    await expect(page.getByRole('menu', { name: 'Game menu' })).toHaveCount(0); await expect(page.locator('.unsaved-ask')).toHaveCount(0);
  }
});

test('a panel with something typed asks before it closes', async ({ page, baseURL }) => {
  await openEditor(page, baseURL!); await openPanel(page, 'Versions');
  const panel = page.locator('.versions-panel'); const name = panel.locator('.save-point-form input'); const ask = page.getByRole('alertdialog', { name: 'Save your changes?' });
  await name.fill('Before the party');
  // Selecting the text and letting go outside closes nothing.
  const box = (await name.boundingBox())!; await page.mouse.move(box.x + 40, box.y + box.height / 2); await page.mouse.down(); await page.mouse.move(24, box.y); await page.mouse.up();
  await expect(panel).toBeVisible(); await expect(ask).toHaveCount(0);
  await outside(page); await ask.getByRole('button', { name: 'Keep editing' }).click();
  await expect(ask).toHaveCount(0); await expect(name).toHaveValue('Before the party');
  await name.press('Escape'); await expect(ask).toBeVisible();
  await page.keyboard.press('Escape'); await expect(ask).toHaveCount(0); await expect(panel).toBeVisible();
  await outside(page); await ask.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(panel.locator('.save-point-list')).toContainText('Before the party');
  await name.fill('Never kept'); await outside(page); await ask.getByRole('button', { name: 'Don’t save' }).click();
  await expect(panel).toHaveCount(0); await openPanel(page, 'Versions'); await expect(panel.locator('.save-point-list')).toBeVisible(); await expect(panel).not.toContainText('Never kept');
});

test('a browser dialog follows the same rule: New game', async ({ page, baseURL }) => {
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  const mine = await yourGames(page); const dialog = page.getByRole('dialog', { name: 'New game' }); const open = mine.getByRole('button', { name: 'New game', exact: true });
  await open.click(); await expect(dialog).toBeVisible(); await outside(page); await expect(dialog).toHaveCount(0);
  await open.click(); await dialog.getByLabel('Name of your new game').fill('Half a name'); await outside(page);
  const ask = page.getByRole('alertdialog', { name: 'Save your changes?' }); await ask.getByRole('button', { name: 'Don’t save' }).click();
  await expect(ask).toHaveCount(0); await expect(dialog).toHaveCount(0);
});
