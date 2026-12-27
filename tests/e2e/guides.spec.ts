import { yourGames } from './helpers.js';
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const ownerToken = process.env['LOCAL_OWNER_TOKEN'];
if (!ownerToken || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

/** Help & shortcuts from the game menu (a menu on a laptop, a sheet on a phone). */
async function openHelp(page: Page, phone: boolean) {
  await page.getByRole('button', { name: 'Game menu' }).click();
  await (phone ? page.getByRole('button', { name: 'Help & shortcuts' }) : page.getByRole('menuitem', { name: /Help & shortcuts/ })).click();
}

async function openCopy(page: Page, baseURL: string, name: string) {
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  const mine = await yourGames(page);
  await mine.getByRole('button', { name: 'New game', exact: true }).click();
  await mine.getByLabel('Name of your new game').fill(name);
  await mine.getByRole('radiogroup', { name: 'Start from' }).getByRole('radio', { name: 'A copy of Friday Night Chaos', exact: true }).click();
  await mine.getByRole('button', { name: 'Create and open' }).click();
  await page.waitForURL(/[?&]edit=/);
}

// The in-app manual (board page 38): Guides in Help & shortcuts, and Show me, which opens the place and rings what to click.
test('Guides: a topic’s Show me opens the scene’s Music setting and rings “Its own song”; Back to the guide returns', async ({ page, baseURL }) => {
  const phone = test.info().project.name === 'android-chrome';
  test.setTimeout(90_000);
  if (!phone) await page.setViewportSize({ width: 1440, height: 900 });
  await openCopy(page, baseURL!, `Guides ${Date.now()}`);
  const help = page.getByRole('dialog', { name: 'Help & shortcuts' });
  await openHelp(page, phone);
  await help.getByRole('tab', { name: 'Guides' }).click();
  await expect(help.getByRole('button', { name: /Music & sounds/ }).last()).toBeVisible();
  expect((await new AxeBuilder({ page }).include('.help-panel').analyze()).violations).toEqual([]);

  // The search finds a topic by the words of its steps.
  await help.getByRole('searchbox').fill('crossfade');
  await help.getByRole('button', { name: /Give a scene its own song/ }).click();
  await expect(help.getByRole('heading', { name: 'Give a scene its own song' })).toBeVisible();
  await expect(help.getByText('6 steps · for game authors')).toBeVisible();
  expect((await new AxeBuilder({ page }).include('.help-panel').analyze()).violations).toEqual([]);

  // Step 3: Help closes, the Scene editor, More and Music open by themselves, and the card is ringed.
  await help.getByRole('button', { name: 'Show me: Pick “Its own song”.' }).click();
  await expect(help).toHaveCount(0);
  const bubble = page.locator('.show-me-bubble');
  await expect(bubble).toContainText('Pick “Its own song”.');
  await expect(bubble).toContainText('Step 3 of 6');
  await expect(page.locator('.show-me')).toHaveAttribute('data-target', 'found');
  const own = page.getByRole('button', { name: 'Its own song', exact: true });
  await expect(own).toBeVisible();
  const ring = (await page.locator('.show-me-ring').boundingBox())!; const card = (await own.boundingBox())!;
  expect(Math.abs(ring.x + ring.width / 2 - (card.x + card.width / 2))).toBeLessThan(2);
  expect(Math.abs(ring.y + ring.height / 2 - (card.y + card.height / 2))).toBeLessThan(2);

  // Back to the guide: the same topic again.
  await bubble.getByRole('button', { name: 'Back to the guide' }).click();
  await expect(help.getByRole('heading', { name: 'Give a scene its own song' })).toBeVisible();

  // Show me again, then a click on the ringed card does what it says and ends the highlight.
  await help.getByRole('button', { name: 'Show me: Pick “Its own song”.' }).click();
  await expect(page.locator('.show-me')).toHaveAttribute('data-target', 'found');
  await own.click();
  await expect(page.locator('.show-me')).toHaveCount(0);
  // The card asks for a song first (the library picker opens): it is not part of this check.
  if (phone) return;
  await page.keyboard.press('Escape');

  // A step in a menu: Show me opens the p. menu and rings Music & sounds; Esc ends it.
  await openHelp(page, phone);
  // Help opens where it was left (the topic); its chapter is one click away.
  await expect(help.getByRole('heading', { name: 'Give a scene its own song' })).toBeVisible();
  await help.getByRole('button', { name: /^Music & sounds$/ }).first().click();
  await help.getByRole('button', { name: /Build the game’s playlist/ }).click();
  await help.getByRole('button', { name: 'Show me: Open the p. menu and choose Music & sounds.' }).click();
  await expect(page.locator('.show-me')).toHaveAttribute('data-target', 'found');
  await expect(page.locator('[data-guide="menu-music"]:visible')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.show-me')).toHaveCount(0);
});
