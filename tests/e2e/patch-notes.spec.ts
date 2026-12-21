import { expect, test } from '@playwright/test';

// The bundled notes only: the commit notes of this checkout would change what shows.
test.beforeEach(async ({ page }) => { await page.route('**/patch-notes/commits.json', route => route.fulfill({ json: [] })); });

test('What’s new marks the days since the last visit, filters by part, searches and shows older days on request', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('party:patch-notes-seen', '2026-11-27'));
  const trigger = page.getByRole('button', { name: 'What’s new' }).filter({ visible: true });
  await trigger.click();
  const notes = page.getByRole('dialog', { name: 'What’s new' });
  await expect(notes).toContainText('2 new days since your last visit');
  const history = notes.getByRole('region', { name: 'Update history' });
  // The notes stay English in every language; their parts are badges.
  await expect(history).toHaveAttribute('lang', 'en');
  const sunday = history.getByRole('article').filter({ has: page.getByRole('heading', { name: /Sunday 29 November/ }) });
  await expect(sunday).toContainText('New');
  await expect(sunday).toContainText('10 changes');
  await expect(history.getByText('Seen before')).toBeVisible();

  const parts = notes.getByRole('group', { name: 'Show changes for' });
  await parts.getByRole('button', { name: 'Host' }).click();
  await expect(parts.getByRole('button', { name: 'Host' })).toHaveAttribute('aria-pressed', 'true');
  await expect(sunday).toContainText('3 changes');
  await expect(history.locator('.pn-area')).toHaveText(Array(await history.locator('.pn-area').count()).fill('Host'));

  await parts.getByRole('button', { name: 'All' }).click();
  await notes.getByRole('searchbox', { name: 'Search the updates' }).fill('karaoke');
  await expect(history).toContainText('Nothing matches “karaoke”. Try another word.');
  // Older days are searched once asked for.
  await notes.getByRole('searchbox', { name: 'Search the updates' }).fill('wrote the first plan');
  await expect(history.getByRole('article')).toHaveCount(0);
  await history.getByRole('button', { name: 'Show older updates' }).click();
  await expect(history.getByRole('article')).toHaveCount(1);
  await expect(history.getByRole('heading', { name: /9 November/ })).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(notes).toBeHidden();
  await expect(trigger).toBeFocused();
  // Seen now: the next time nothing is new.
  await trigger.click();
  await expect(notes).toContainText('Nothing new since your last visit');
  await expect(history.getByText('Seen before')).toHaveCount(0);
});

test('on a phone What’s new is a sheet that fits the width', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');
  await page.getByRole('button', { name: 'What’s new' }).filter({ visible: true }).click();
  const notes = page.getByRole('dialog', { name: 'What’s new' });
  await expect(notes).toContainText('Every change, newest first');
  const box = (await notes.boundingBox())!;
  expect(box.width).toBe(320);
  expect(Math.round(box.y + box.height)).toBe(568);
  expect(await notes.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
  await notes.getByRole('button', { name: 'Close' }).click();
  await expect(notes).toBeHidden();
});

test('the host can open What’s new from the host menu', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Sign in as owner' }).click();
  await expect(page).toHaveURL(/\?host=1$/);
  await page.getByRole('button', { name: /^p\. Menu/ }).click();
  await page.getByRole('menuitem', { name: 'Patch notes' }).click();
  const notes = page.getByRole('dialog', { name: 'What’s new' });
  await expect(notes.getByText(/Hangman players can guess the whole word/)).toBeVisible();
  await notes.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(notes).toBeHidden();
});

test('commit notes join their day, with a written or guessed part', async ({ page }) => {
  let commits = [{ date: '2026-11-26', changes: ['Host: Hosts can replay an Arcade round.', 'Hangman players can guess the whole word. A wrong guess costs a life and appears alongside the wrong letters.'] }];
  await page.route('**/patch-notes/commits.json', route => route.fulfill({ json: commits }));
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'What’s new' }).filter({ visible: true });
  await trigger.click();
  const notes = page.getByRole('dialog', { name: 'What’s new' });
  const sameDay = notes.getByRole('article').filter({ has: page.getByRole('heading', { name: /26 November/ }) });
  await expect(sameDay.getByRole('listitem').filter({ hasText: 'Hosts can replay an Arcade round.' })).toContainText('Host');
  await expect(sameDay.getByText(/Hangman players can guess the whole word/)).toHaveCount(1);
  await page.keyboard.press('Escape');

  commits = [{ date: '2026-12-21', changes: ['Phones reconnect faster after a lost connection.'] }, ...commits];
  await trigger.click();
  await expect(notes.getByRole('article').first()).toContainText('Phones reconnect faster');
  await expect(notes.getByRole('article').first().locator('.pn-area')).toHaveText('Players');
});
