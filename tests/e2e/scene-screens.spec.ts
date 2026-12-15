import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

// A scene's three screens (owner, 14 Dec 2026): the intro and the results can have their own background, graphic and
// text boxes; the results' texts only show once the results are revealed.
test('a scene’s own intro and results screens show in the game, the results only after the reveal', async ({ page, baseURL }, testInfo) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'A desktop editor.');
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID();
  const headers = { 'x-party-request': '1', origin: baseURL! };
  const text = JSON.stringify({ title: `Screens ${Date.now()}`, scenes: [
    { id: 'q1', type: 'quiz', question: 'Capital of Australia?', answers: ['Canberra', 'Sydney'], correct: 'Canberra', explain: 'One try only.',
      screens: { intro: { graphic: 'spotlight', textBoxes: [{ key: 'hi', text: 'Get ready!', placement: { x: 50, y: 85, width: 50 } }] },
        results: { colors: { background: '#0f3b2e' }, graphic: 'birthday', textBoxes: [{ key: 'yes', text: 'It was Canberra!', placement: { x: 50, y: 90, width: 50 } }] } } }] });
  expect((await page.request.post(`${baseURL}/api/host/games/import`, { headers, data: { gameId, text } })).ok()).toBe(true);
  await page.goto(`${baseURL}/?edit=${gameId}&view=scene`);

  // The editor: Play · Intro · Results over the canvas; a screen with its own look draws its graphic and text boxes.
  const screens = page.getByRole('group', { name: 'Screen' }).first();
  await screens.getByRole('button', { name: /^Intro/ }).click();
  const canvas = page.locator('.scene-canvas');
  await expect(canvas.locator('.round-backdrop.round-g-spotlight')).toBeVisible();
  await expect(canvas.getByRole('textbox', { name: 'Text box 1', exact: true })).toHaveValue('Get ready!');
  // The intro is drawn as the room's intro board: the explanation, not the question and its answers.
  const tv = canvas.locator('.tv-screen');
  await expect(tv.locator('.explain-board')).toContainText('One try only.');
  await expect(tv.getByText('Sydney')).toHaveCount(0);
  await tv.screenshot({ path: testInfo.outputPath('editor-intro.png') });
  // The results as the room reveals them: the answers as tiles, the right one ticked.
  await screens.getByRole('button', { name: /^Results/ }).click();
  await expect(tv.locator('.r-tile.right')).toContainText('Canberra');
  await expect(tv.locator('.r-tile.wrong')).toContainText('Sydney');
  await tv.screenshot({ path: testInfo.outputPath('editor-results.png') });
  await screens.getByRole('button', { name: 'Play' }).click();
  await expect(canvas.locator('.round-backdrop')).toHaveCount(0);

  await page.getByRole('button', { name: 'Game preview' }).click();
  const screen = page.frameLocator('iframe[title="Shared screen of the game preview"]');
  const hostBar = page.getByRole('group', { name: 'Host' });
  await expect(screen.getByText('Get ready!')).toBeVisible({ timeout: 20_000 });
  await expect(screen.locator('.round-backdrop.round-g-spotlight')).toHaveCount(1);
  await page.locator('iframe[title="Shared screen of the game preview"]').screenshot({ path: testInfo.outputPath('room-intro.png') });
  await hostBar.getByRole('button', { name: 'Start the round' }).click();
  await expect(screen.getByText('Get ready!')).toHaveCount(0);
  await hostBar.getByRole('button', { name: 'Close answers' }).click();
  await expect(screen.getByText('It was Canberra!')).toHaveCount(0);
  await hostBar.getByRole('button', { name: 'Reveal results' }).click();
  await expect(screen.getByText('It was Canberra!')).toBeVisible({ timeout: 20_000 });
  await expect(screen.locator('.round-backdrop.round-g-birthday')).toHaveCount(1);
  await page.locator('iframe[title="Shared screen of the game preview"]').screenshot({ path: testInfo.outputPath('room-results.png') });
});

// Phone per scene (owner, 14 Dec 2026): the phones' own title and text, the question, size and colour, and own button texts.
test('a scene’s phones show their own title, text and button, in the editor and in the game', async ({ page, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'A desktop editor.');
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID();
  const headers = { 'x-party-request': '1', origin: baseURL! };
  const text = JSON.stringify({ title: `Phones ${Date.now()}`, scenes: [
    { id: 'q1', type: 'quiz', question: 'Capital of Australia?', answers: ['Canberra', 'Sydney'], correct: 'Canberra' }] });
  expect((await page.request.post(`${baseURL}/api/host/games/import`, { headers, data: { gameId, text } })).ok()).toBe(true);
  await page.goto(`${baseURL}/?edit=${gameId}&view=scene`);
  const props = page.getByRole('complementary');
  const section = props.locator('details.ed-section').filter({ hasText: 'Phone' }).first();
  if (await section.getAttribute('open') === null) await section.locator('summary').click();
  await section.getByLabel('Title on the phones').fill('Look up, {player}!');
  await section.getByLabel('Text under it').fill('Tap the capital.');
  await section.getByRole('textbox', { name: 'Send button' }).fill('Lock it in');
  await page.getByRole('button', { name: 'Phone', exact: true }).first().click();
  const editorPhone = page.locator('.scene-stage .phone-screen');
  await expect(editorPhone.getByRole('heading', { name: /Look up/ })).toBeVisible();
  await expect(editorPhone.getByText('Tap the capital.')).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'All changes saved' })).toBeVisible({ timeout: 10_000 });

  await page.getByRole('button', { name: 'Game preview' }).click();
  const phone = page.frameLocator('iframe[title="Phone of the game preview"]');
  await expect(phone.getByRole('heading', { name: /^Look up, .+!$/ })).toBeVisible({ timeout: 20_000 });
  await expect(phone.getByText('Tap the capital.')).toBeVisible();
  await phone.getByRole('radio', { name: /Canberra/ }).first().check({ force: true }).catch(() => phone.getByText('Canberra').first().click());
  await expect(phone.getByRole('button', { name: 'Lock it in' })).toBeVisible();
});
