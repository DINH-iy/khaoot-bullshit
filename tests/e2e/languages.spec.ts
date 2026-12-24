import { chooseHostLanguage, chooseOption, openRoomFor, yourGames } from './helpers.js';
import { expect, test } from '@playwright/test';

const ownerToken = process.env['LOCAL_OWNER_TOKEN'];
if (!ownerToken || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

test('the join page has a readable keyboard-operated language list at phone width', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  const switcher = page.getByRole('combobox', { name: 'Language' });
  await switcher.focus();
  await page.keyboard.press('ArrowDown');
  const list = page.getByRole('listbox');
  await expect(list.getByRole('option')).toHaveCount(4);
  const bounds = (await list.boundingBox())!;
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(320);
  await page.keyboard.press('Escape');
  await expect(list).toHaveCount(0);
  await expect(switcher).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page.locator('html')).toHaveAttribute('lang', 'nl');
});

test('the host chooses Dutch: the host menu and the host’s room controls switch, and the choice is remembered', async ({ page, baseURL }) => {
  test.skip(test.info().project.name === 'android-chrome', 'Hosting is checked on the desktop.');
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  await expect(page.getByRole('heading', { name: 'Host a game' })).toBeVisible();
  await chooseHostLanguage(page, 'Nederlands');
  await expect(page.getByRole('heading', { name: 'Een spel hosten' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Ingebouwde spellen' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.lang)).toBe('nl');
  // Remembered in this browser.
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Een spel hosten' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Hoofdmenu' }).getByRole('link', { name: 'Hosten' })).toBeVisible();

  await page.locator('.host-card').filter({ hasText: 'Timed quiz' }).first().click();
  await page.getByRole('complementary', { name: 'Timed quiz' }).getByRole('button', { name: 'Kamer openen', exact: true }).click();
  // The host's room (the redesign's top bar): its older texts are Dutch; its new ones stay English until the language pass.
  await expect(page.getByRole('region', { name: 'Verbinding' })).toBeVisible();
  await page.getByRole('button', { name: /^(Kamerinstellingen|Room settings)$/ }).click();
  await expect(page.getByRole('dialog', { name: /^(Kamerinstellingen|Room settings)$/ })).toBeVisible();
  await expect(page.getByText('Spelers zien de scores tijdens het spel')).toBeVisible();
  await page.keyboard.press('Escape');

  // Back to English for the other tests in this browser profile (each test has its own, but tidy anyway).
  await page.goto(`${baseURL}/?host=1`);
  await chooseHostLanguage(page, 'English');
  await expect(page.getByRole('heading', { name: 'Host a game' })).toBeVisible();
});

test('the editor’s frame in Dutch: tabs, menus, help and game settings', async ({ page, baseURL }) => {
  test.skip(test.info().project.name === 'android-chrome', 'The editor is desktop first.');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  const mine = (await yourGames(page));
  await mine.getByRole('button', { name: 'New game', exact: true }).click();
  await mine.getByLabel('Name of your new game').fill(`Taaltest ${Date.now()}`);
  await mine.getByRole('button', { name: 'Create and open' }).click();
  await page.waitForURL(/[?&]edit=/);
  await page.goto(`${baseURL}/?host=1`); await yourGames(page);
  await chooseHostLanguage(page, 'Nederlands');
  await page.getByRole('link', { name: /bewerken$/ }).first().click();
  await expect(page.getByRole('tab', { name: 'Scène-editor' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Flow-editor' })).toBeVisible();
  await page.getByRole('button', { name: 'Spelmenu' }).click();
  await page.getByRole('menuitem', { name: /Hulp & sneltoetsen/ }).click();
  const help = page.getByRole('dialog', { name: 'Hulp & sneltoetsen' });
  // The shortcuts are in Dutch; the rebuilt dialog's tab names are English until the language pass (redesign rule: new texts in English first).
  await expect(help).toContainText('Pijltjestoetsen');
  await help.getByRole('button', { name: 'Sluiten' }).click();
  await page.getByRole('button', { name: 'Spelmenu' }).click(); await page.getByRole('menuitem', { name: 'Spelinstellingen' }).click();
  await expect(page.getByRole('heading', { name: 'Spelinstellingen' })).toBeVisible();
  await expect(page.locator('.game-settings-panel')).toContainText('Spelinstellingen');
  await page.locator('.game-settings-panel').getByRole('button', { name: 'Sluiten' }).first().click();
  // The scene panel, the map and Look & feel too.
  await page.getByRole('tab', { name: 'Scène-editor' }).click();
  await expect(page.getByRole('button', { name: 'Deze scène proberen' })).toBeVisible();
  await page.getByRole('tab', { name: 'Flow-editor' }).click();
  await expect(page.getByRole('toolbar', { name: 'Flow-gereedschap' })).toBeVisible();
  await page.getByRole('tab', { name: 'Uiterlijk' }).click();
  await expect(page.getByText('Het uiterlijk veranderen van')).toBeVisible();
  await page.getByRole('tab', { name: 'Animations' }).click();
  await expect(page.getByRole('group', { name: 'Er verschijnt een nieuwe scène of vraag' })).toBeVisible();
});

test('a phone chooses its own language: the game’s standard texts follow it, the host keeps English', async ({ browser, page, baseURL }) => {
  test.skip(test.info().project.name === 'android-chrome', 'Set up from the desktop; the phone is its own context below.');
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  await openRoomFor(page, 'Timed quiz');
  const roomCode = (await page.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  const phoneContext = await browser.newContext({ viewport: { width: 390, height: 844 } }); const phone = await phoneContext.newPage();
  try {
    await phone.goto(`${baseURL}/?code=${roomCode}`);
    await chooseOption(phone.getByRole('combobox', { name: 'Language' }), 'nl');
    await expect(phone.getByLabel('Je naam')).toBeVisible();
    await phone.getByLabel('Je naam').fill('Taalspeler');
    await phone.getByRole('button', { name: 'Meedoen', exact: true }).click();
    await expect(phone.getByRole('heading', { name: 'Je doet mee, Taalspeler!' })).toBeVisible();
    // The phone's menu switches it back, the host never changed.
    // Menu → This phone (board 51/16): the four languages, each in its own words; the chosen one is lit.
    const thisPhone = phone.getByRole('button', { name: 'Deze telefoon' });
    for (let attempt = 0; attempt < 4 && !(await thisPhone.isVisible()); attempt++) {
      await phone.getByRole('navigation', { name: 'Telefoonmenu' }).getByRole('button', { name: /^Menu/ }).click();
      await thisPhone.waitFor({ state: 'visible', timeout: 2500 }).catch(() => undefined);
    }
    await thisPhone.click();
    const languages = phone.getByRole('group', { name: 'Taal' });
    await expect(languages.getByRole('button', { name: 'Nederlands' })).toHaveAttribute('aria-pressed', 'true');
    await languages.getByRole('button', { name: 'Deutsch' }).click();
    await expect(phone.getByRole('heading', { name: 'Du bist dabei, Taalspeler!' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Start the game' })).toBeVisible();
  } finally { await phoneContext.close(); }
});
