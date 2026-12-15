import { chooseOption, removeForkedStyles, openRoomFor, yourGames, styleLookOf } from './helpers.js';
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.use({ contextOptions: { reducedMotion: 'no-preference' } });
const settled = (page: Page) => page.waitForFunction(() => document.getAnimations().every(animation => animation.playState !== 'running'));
const ownerToken = process.env['LOCAL_OWNER_TOKEN'];
/** Sets a look colour with the app's colour picker: open it from the colour, type the code, press Enter. */
async function setColour(page: Page, name: string, code: string) {
  await page.getByRole('button', { name: new RegExp(`^${name} #`) }).click();
  const picker = page.getByRole('dialog', { name });
  await picker.getByRole('button', { name: 'HEX', exact: true }).click();
  await picker.getByLabel('Hex code').fill(code);
  await picker.getByLabel('Hex code').press('Enter');
  await picker.getByLabel('Hex code').press('Escape');
  await expect(picker).toHaveCount(0);
}
if (!ownerToken || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

test('the owner styles a game, rewrites its texts and picks animations, and phones show exactly that', async ({ page, baseURL, browser }) => {
  test.skip(test.info().project.name === 'android-chrome', 'The editor is desktop first; the phone side is checked below in a separate context.');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  const name = `Styled quiz ${Date.now()}`;
  await (await yourGames(page)).getByRole('button', { name: 'Import from text' }).click();
  const section = page.getByRole('dialog', { name: 'Import a game from text' });
  await section.getByLabel('Game text').fill(JSON.stringify({ title: name, scenes: [
    { id: 'q1', type: 'quiz', question: 'Capital of France?', answers: ['Paris', 'Lyon'], correct: 'Paris', seconds: 60 },
    { id: 'end', type: 'scoreboard', title: 'Final scores' },
  ] }));
  await section.getByRole('button', { name: 'Import' }).click();
  await page.getByRole('tab', { name: 'Look & feel' }).click();
  await expect(page.getByRole('heading', { name: 'Style', level: 2 })).toBeVisible();
  await settled(page); expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  // A style, a colour and a readability warning.
  await page.getByRole('button', { name: 'Neon night', exact: true }).click();
  await page.getByRole('group', { name: 'Show this moment' }).getByRole('button', { name: 'Question', exact: true }).click();
  await expect(page.locator('.look-scene .tv-screen').first()).toHaveCSS('font-family', /Arial Narrow/);
  await page.getByRole('group', { name: 'Show this moment' }).getByRole('button', { name: 'Results', exact: true }).click();
  // The redesign's results: the right answer is its own tile.
  await expect(page.locator('.look-tv .r-tile.right .r-tile-label')).toHaveText('Paris');
  await page.getByRole('group', { name: 'Device shown' }).getByRole('button', { name: 'Phone', exact: true }).click();
  // The phone's verdict card with this round's points (the preview's sample room).
  await expect(page.locator('.look-phone .r-verdict-points')).toHaveText(/^\+\d+/);
  // The style page is in small groups; only Style starts open.
  await expect(page.getByRole('button', { name: /^Text on main buttons #/ })).toBeHidden();
  await page.getByRole('tab', { name: 'Colours', exact: true }).click();
  await setColour(page, 'Text on main buttons', '#00f0ff');
  // A built-in style is never changed: the change makes a new style of yours, without asking.
  await expect(page.getByRole('dialog', { name: /^Change/ })).toHaveCount(0);
  await expect(page.getByRole('status').filter({ hasText: /made a new style: My Neon night/ })).toBeVisible();
  await removeForkedStyles(page, baseURL!, 'Neon night');
  await expect(page.getByText('Text on main buttons is hard to read')).toBeVisible();
  await setColour(page, 'Text on main buttons', '#001417');
  await expect(page.getByText('Text on main buttons is hard to read')).toHaveCount(0);

  // Own words, shown in the preview straight away.
  await page.getByRole('tab', { name: 'Texts' }).click();
  await page.getByLabel('Find a text').fill('answer is in');
  await page.getByLabel('Your answer is in!', { exact: true }).fill('Locked in, good luck!');
  // Without a search the texts are in closed groups; a search opens the groups with a match.
  await page.getByLabel('Find a text').fill('');
  await expect(page.getByLabel('Join a game', { exact: true })).toBeHidden();
  await page.locator('summary', { hasText: /^Joining/ }).click();
  await page.getByLabel('Join a game', { exact: true }).fill('Welcome to quiz night');
  await page.getByLabel('Find a text').fill('time} left');
  await page.getByLabel('{time} left', { exact: true }).fill('Hurry! {time}');
  await page.getByLabel('Find a text').fill('');
  await page.getByRole('button', { name: 'Answer saved', exact: true }).click();
  await expect(page.locator('.look-phone')).toContainText('Locked in, good luck!');

  // A ready-made animation and one built from blocks.
  await page.getByRole('tab', { name: 'Animations' }).click();
  // The long list scrolls inside its panel; the page itself never gets a scrollbar.
  expect(await page.evaluate(() => document.scrollingElement!.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
  await page.getByLabel('Animation for: A player’s answer is saved').click(); await page.getByRole('option', { name: 'Shake' }).click();
  const sceneMoment = page.getByRole('group', { name: 'A new scene or question appears' });
  // A moment's card opens with its round button: the sample to play and Build your own.
  await sceneMoment.getByRole('button', { name: /^Show and play/ }).click();
  await sceneMoment.getByRole('button', { name: 'Build your own' }).click();
  await sceneMoment.getByRole('button', { name: 'Add a step in between' }).click();
  await sceneMoment.getByLabel('Name').fill('Wiggle in');
  await sceneMoment.getByRole('button', { name: 'Use this animation' }).click();
  await expect(sceneMoment.getByLabel('Animation for: A new scene or question appears')).toHaveText('Wiggle in');
  await settled(page); expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await expect(page.getByRole('status').filter({ hasText: 'All changes saved' })).toBeVisible({ timeout: 10_000 });

  // Only this scene: a different heading font for the quiz question.
  await page.getByRole('tab', { name: 'Style', exact: true }).click();
  await styleLookOf(page, { label: 'Capital of France?' });
  await page.getByRole('tab', { name: 'Fonts', exact: true }).click();
  await page.getByLabel('Font for titles').click(); await page.getByRole('option', { name: 'Elegant' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'All changes saved' })).toBeVisible({ timeout: 10_000 });
  const exported = await (async () => { await page.getByRole('button', { name: 'Game menu' }).click(); await page.getByRole('menuitem', { name: 'Copy or export' }).click(); return JSON.parse(await page.getByLabel('The game as text').inputValue()); })();
  expect(exported.presentation).toMatchObject({ theme: { preset: 'neon', colors: { accentText: '#001417' } }, texts: { 'answer.saved': 'Locked in, good luck!', 'join.title': 'Welcome to quiz night', 'timer.left': 'Hurry! {time}' },
    animations: { answerSaved: { preset: 'shake' }, sceneEnter: { name: 'Wiggle in', custom: { keyframes: expect.any(Array) } } } });
  expect(exported.nodes.find((node: { key: string }) => node.key === 'q1').stages[0].presentation).toEqual({ theme: { headingFont: 'elegant' } });

  // Close the exported text again: it lies over the top bar.
  await page.locator('.export-panel').getByRole('button', { name: 'Close' }).click();
  await page.locator('.bar-publish').click(); await page.getByRole('button', { name: /^Publish v\d+$/ }).click();
  await expect(page.getByRole('button', { name: /^Play v\d+$/ })).toBeEnabled(); await page.keyboard.press('Escape');
  await page.goto(`${baseURL}/?host=1`);
  await openRoomFor(page, name);
  const roomCode = (await page.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  // The host's own screens keep the app's colours; the phones and the shared screen wear the game's look.
  await expect(page.locator('main.room')).not.toHaveCSS('--r-accent', '#00f0ff');

  const phoneContext = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'no-preference' }); const phone = await phoneContext.newPage();
  try {
    await phone.goto(`${baseURL}/?code=${roomCode}`);
    await expect(phone.getByRole('heading', { name: 'Welcome to quiz night' })).toBeVisible();
    await expect(phone.getByText(name)).toBeVisible();
    await expect(phone.locator('main.room')).toHaveCSS('--r-accent', '#00f0ff');
    await phone.getByLabel('Your name').fill('Styled player');
    await phone.getByRole('button', { name: 'Join', exact: true }).click();
    await page.getByRole('button', { name: 'Start the game' }).click();
    await expect(phone.getByRole('timer', { name: 'Time left' })).toHaveText(/^Hurry! 0:\d\d$/);
    // The scene's own title font reaches the phone's stage. (A quiz question is body text on the phone, the shared
    // screen and in the editor alike, so the font is checked where titles take it from.)
    await expect(phone.getByRole('heading', { name: 'Capital of France?' })).toBeVisible();
    await expect(phone.locator('.stage-card')).toHaveCSS('--r-heading-font', /Didot/);
    await phone.getByRole('radio', { name: 'Paris', exact: true }).check();
    await phone.getByRole('button', { name: 'Save answer', exact: true }).click();
    await expect(phone.getByText('Locked in, good luck!')).toBeVisible();
    await settled(phone); expect((await new AxeBuilder({ page: phone }).analyze()).violations).toEqual([]);
  } finally { await phoneContext.close(); }
});

test('a colour palette from Canva, Figma or Coolors is imported, and the colours export for design tools', async ({ page, baseURL }) => {
  test.skip(test.info().project.name === 'android-chrome', 'Desktop editor flow.');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${process.env['LOCAL_OWNER_TOKEN']}`);
  const mine = (await yourGames(page));
  const name = `Palette test ${Date.now()}`;
  await mine.getByRole('button', { name: 'New game', exact: true }).click();
  await mine.getByLabel('Name of your new game').fill(name);
  await mine.getByRole('button', { name: 'Create and open' }).click();
  await page.waitForURL(/[?&]edit=/);
  await page.getByRole('tab', { name: 'Look & feel' }).click();
  // The MBO Utrecht style is one of the starting points.
  await page.getByRole('button', { name: /MBO Utrecht/ }).click();
  await page.getByRole('tab', { name: 'Colours', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Answer A colour', exact: true })).toHaveAttribute('title', '#F39200');

  await page.getByRole('button', { name: 'Import colours…' }).click();
  const importing = page.getByRole('dialog', { name: 'Import colours' });
  await importing.getByLabel('Colours').fill('https://coolors.co/264653-2a9d8f-e9c46a-f4a261-e76f51');
  await expect(importing.getByRole('status')).toContainText('Found 5 colours');
  // Measure the colours once the dialog has finished fading in.
  await settled(page);
  expect((await new AxeBuilder({ page }).include('.palette-dialog').analyze()).violations).toEqual([]);
  await importing.getByRole('button', { name: 'Use these colours' }).click();
  await expect(page.getByRole('status').filter({ hasText: /made a new style: My MBO Utrecht/ })).toBeVisible();
  await removeForkedStyles(page, baseURL!, 'MBO Utrecht');
  await expect(page.getByRole('button', { name: 'Answer A colour', exact: true })).toHaveAttribute('title', '#264653');
  await expect(page.getByRole('button', { name: 'Answer E colour', exact: true })).toHaveAttribute('title', '#E76F51');
  await expect(page.getByRole('status').filter({ hasText: 'All changes saved' })).toBeVisible({ timeout: 10_000 });

  await page.getByRole('button', { name: 'Export colours…' }).click();
  const exporting = page.getByRole('dialog', { name: 'Export colours' });
  await expect(exporting.getByLabel('The hex codes')).toHaveValue(/^#264653\n#2a9d8f/);
  const [download] = await Promise.all([page.waitForEvent('download'), exporting.getByRole('button', { name: /Swatch file \(\.ase\)/ }).click()]);
  expect(download.suggestedFilename()).toMatch(/^palette-test-\d+-colours\.ase$/);
  await page.keyboard.press('Escape');
  await expect(exporting).toHaveCount(0);
});

test('answer marks can be numbers, square and after the answer, and answers never stick out of their tiles', async ({ page, baseURL }) => {
  test.skip(test.info().project.name === 'android-chrome', 'Desktop editor flow.');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${process.env['LOCAL_OWNER_TOKEN']}`);
  const mine = (await yourGames(page));
  const name = `Marks test ${Date.now()}`;
  await mine.getByRole('button', { name: 'New game', exact: true }).click();
  await mine.getByLabel('Name of your new game').fill(name);
  await mine.getByRole('radiogroup', { name: 'Start from' }).getByRole('radio', { name: 'A copy of Friday Night Chaos', exact: true }).click();
  await mine.getByRole('button', { name: 'Create and open' }).click();
  await page.waitForURL(/[?&]edit=/);
  await page.getByRole('tab', { name: 'Look & feel' }).click();
  await page.getByRole('button', { name: 'Question', exact: true }).click();
  await page.getByRole('group', { name: 'Device shown' }).getByRole('button', { name: 'Phone', exact: true }).click();
  // The Question moment draws the game's real question scene (the Scene editor's preview).
  const phoneTiles = page.locator('.look-scene .phone-screen .tile');
  await expect(phoneTiles.first().locator('.answer-mark')).toHaveText('A');
  await page.getByRole('tab', { name: 'Answer marks', exact: true }).click();
  // Shapes are drawn as icons.
  await page.getByRole('group', { name: 'Marks', exact: true }).getByRole('button', { name: '★ ● ▲' }).click();
  await expect(phoneTiles.first().locator('.answer-mark svg.mark-icon')).toBeVisible();
  await page.getByRole('group', { name: 'Marks', exact: true }).getByRole('button', { name: '1 2 3' }).click();
  await page.getByRole('group', { name: 'Mark shape' }).getByRole('button', { name: 'Square', exact: true }).click();
  await page.getByRole('group', { name: 'Mark place' }).getByRole('button', { name: 'After', exact: true }).click();
  await expect(phoneTiles.first().locator('.answer-mark')).toHaveText('1');
  await page.getByRole('group', { name: 'Device shown' }).getByRole('button', { name: 'Shared screen', exact: true }).click();
  await expect(page.locator('.look-scene .tv-screen .options-board li').nth(1).locator('.answer-mark')).toHaveText('2');
  await page.getByRole('group', { name: 'Device shown' }).getByRole('button', { name: 'Phone', exact: true }).click();
  await expect(page.locator('.look-scene .phone-screen')).toHaveClass(/marks-square/);
  await expect(page.locator('.look-scene .phone-screen')).toHaveClass(/marks-end/);
  await expect(phoneTiles.first().locator('.answer-mark')).toHaveCSS('border-radius', '0px');
  // Answers fit their tiles: side by side only when every word fits, never sticking out.
  expect(await phoneTiles.evaluateAll(tiles => tiles.filter(tile => tile.scrollWidth > tile.clientWidth + 1).length)).toBe(0);
  // Your own marks: typed in a field, repeating when there are more answers.
  await page.getByRole('group', { name: 'Marks', exact: true }).getByRole('button', { name: 'Your own' }).click();
  await page.getByLabel('Your marks, with spaces between them').fill('🎄 Nee');
  await expect(phoneTiles.nth(0).locator('.answer-mark')).toHaveText('🎄');
  await expect(phoneTiles.nth(1).locator('.answer-mark')).toHaveText('Nee');
  expect(await phoneTiles.evaluateAll(tiles => tiles.filter(tile => tile.scrollWidth > tile.clientWidth + 1).length)).toBe(0);
  await page.getByRole('group', { name: 'Marks', exact: true }).getByRole('button', { name: 'None' }).click();
  await expect(phoneTiles.first().locator('.answer-mark')).toHaveCount(0);
  await expect(page.getByRole('status').filter({ hasText: 'All changes saved' })).toBeVisible({ timeout: 10_000 });
});

test("compact timer controls apply colours to the shared-screen preview", async ({ page, baseURL }, testInfo) => {
  test.skip(test.info().project.name === 'android-chrome', 'The editor is desktop first.');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  await (await yourGames(page)).getByRole('button', { name: 'Import from text' }).click();
  const section = page.getByRole('dialog', { name: 'Import a game from text' });
  await section.getByLabel('Game text').fill(JSON.stringify({ title: `Clock colours ${Date.now()}`, look: { theme: { colors: { accent: '#ff00ff' } } }, scenes: [
    { id: 'q1', type: 'quiz', question: 'Capital of France?', answers: ['Paris', 'Lyon'], correct: 'Paris', seconds: 60 },
  ] }));
  await section.getByRole('button', { name: 'Import' }).click();
  await page.getByRole('tab', { name: 'Look & feel' }).click();
  await page.getByRole('group', { name: 'Show this moment' }).getByRole('button', { name: 'Question', exact: true }).click();
  await page.getByRole('group', { name: 'Device shown' }).getByRole('button', { name: 'Shared screen', exact: true }).click();
  const previewTimer = page.locator('.look-scene .tv-screen .timer');
  const interactive = page.getByRole('group', { name: 'Timer preview' });
  const numbers = page.getByRole('checkbox', { name: 'Show countdown numbers' });
  await page.getByRole('tab', { name: 'Timer', exact: true }).click();
  const timer = page.locator('.ed-section-open[data-section="look:timer"]');
  await timer.getByRole('button', { name: 'Shrinking clock' }).click();
  await expect(previewTimer.locator('.timer-clock-slice').first()).toHaveCSS('fill', 'rgb(255, 0, 255)');
  await expect(numbers).not.toBeChecked();
  await numbers.check();
  await expect(interactive.locator('.timer-text')).toHaveText('0:10 left');
  await timer.getByRole('button', { name: /^Time left Standard/ }).click();
  const picker = page.getByRole('dialog', { name: 'Time left' });
  await picker.getByRole('button', { name: 'HEX', exact: true }).click();
  await picker.getByLabel('Hex code').fill('#00ff00');
  await picker.getByLabel('Hex code').press('Enter');
  await picker.getByLabel('Hex code').press('Escape');
  await expect(previewTimer.locator('.timer-clock-slice').first()).toHaveCSS('fill', 'rgb(0, 255, 0)');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const clockFace = interactive.locator('.timer-clock');
  const clockPosition = () => clockFace.evaluate(face => {
    const bounds = face.getBoundingClientRect();
    const preview = face.closest('.timer-preview-face')!.getBoundingClientRect();
    return { x: bounds.x - preview.x, y: bounds.y - preview.y };
  });
  const clockBounds = await clockPosition();
  await interactive.getByRole('button', { name: 'Play preview' }).click();
  const sliceChanges = await clockFace.locator('path.timer-clock-slice').evaluate(slice => new Promise<number>(resolve => {
    let changes = 0;
    const observer = new MutationObserver(records => { changes += records.length; });
    observer.observe(slice, { attributeFilter: ['d'] });
    setTimeout(() => { observer.disconnect(); resolve(changes); }, 250);
  }));
  expect(sliceChanges).toBeGreaterThan(4);
  await expect(clockFace).toHaveClass(/\bup\b/, { timeout: 12_000 });
  const expiredBounds = await clockPosition();
  expect(expiredBounds.x).toBeCloseTo(clockBounds.x, 0);
  expect(expiredBounds.y).toBeCloseTo(clockBounds.y, 0);
  await timer.getByRole('button', { name: 'Progress ring' }).click();
  // On the shared screen's question the ring is the board's ring with the seconds inside (q-ring), in the time colour.
  const screenRing = page.locator('.look-scene .tv-screen .q-ring');
  await expect(screenRing).toHaveCount(1);
  await expect(screenRing).toHaveCSS('background-image', /rgb\(0, 255, 0\)/);
  await interactive.getByRole('button', { name: 'Replay preview' }).click();
  await expect(interactive.locator('.timer-ring-fill')).toHaveCSS('stroke', 'rgb(0, 255, 0)');
  await timer.getByRole('button', { name: 'Arcade segments' }).click();
  await expect(previewTimer.locator('.timer-track-cell')).toHaveCount(8);
  await timer.getByRole('button', { name: 'Progress bar' }).click();
  await expect(previewTimer.locator('.timer-track-bar')).toHaveCount(1);
  await numbers.uncheck();
  await expect(previewTimer.locator('.timer-text')).toHaveCount(0);
  const readout = interactive.getByRole('timer');
  await expect(readout).toHaveClass('visually-hidden');
  await interactive.getByRole('button', { name: 'Replay preview' }).click();
  await expect(readout).not.toHaveText('0:10 left');
  await expect(interactive.locator('.timer-track.ending .timer-track-fill')).toHaveCSS('background-color', 'rgb(219, 189, 148)', { timeout: 7_000 });
  await interactive.getByRole('button', { name: 'Replay preview' }).click();
  await expect(readout).toHaveText('0:10 left');
  await timer.getByRole('button', { name: 'Standard clock colours', exact: true }).click();
  await expect(previewTimer.locator('.timer-track-fill').first()).toHaveCSS('background-color', 'rgb(255, 0, 255)');
  await expect(timer.getByRole('button', { name: /^Almost up Standard/ }).locator('.color-chip > i')).toHaveCSS('background-color', 'rgb(219, 189, 148)');
  await page.setViewportSize({ width: 1024, height: 900 });
  for (const mode of ['light', 'dark']) {
    if (mode === 'dark') {
      await page.getByRole('button', { name: 'Game menu' }).click();
      await page.getByRole('menuitem', { name: 'Dark mode' }).click();
    }
    const thumbnails = timer.locator('.timer-style-thumbnail');
    await expect(thumbnails.first()).toHaveCSS('background-color', mode === 'light' ? 'rgb(225, 226, 229)' : 'rgb(54, 55, 60)');
    const bounds = (await timer.boundingBox())!;
    for (const item of await timer.locator('.timer-style-option').all()) {
      const itemBounds = (await item.boundingBox())!;
      expect(itemBounds.x + itemBounds.width).toBeLessThanOrEqual(bounds.x + bounds.width + 1);
    }
    for (const thumbnail of await thumbnails.filter({ has: page.locator('.timer-track') }).all()) {
      const previewBounds = (await thumbnail.boundingBox())!;
      const trackBounds = (await thumbnail.locator('.timer-track').boundingBox())!;
      expect(trackBounds.x + trackBounds.width).toBeLessThanOrEqual(previewBounds.x + previewBounds.width);
    }
    const endingSwatch = timer.getByRole('button', { name: /^Almost up Standard/ });
    await page.mouse.move(880, 150);
    const restingBorder = await endingSwatch.locator('.color-chip').evaluate(element => getComputedStyle(element).boxShadow);
    await endingSwatch.hover();
    await expect(endingSwatch.locator('.color-chip')).toHaveCSS('box-shadow', restingBorder);
    await endingSwatch.click();
    await expect(page.getByRole('dialog', { name: 'Almost up' })).toBeVisible();
    await expect(endingSwatch.locator('.color-chip')).toHaveCSS('box-shadow', restingBorder);
    await page.keyboard.press('Escape');
    await page.mouse.move(880, 150);
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await timer.screenshot({ path: testInfo.outputPath(`timer-styles-${mode}.png`) });
  }
});

test('scenes with their own look are tagged, explained in the preview, and can follow the game again', async ({ page, baseURL }) => {
  test.skip(test.info().project.name === 'android-chrome', 'The editor is desktop first.');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  await (await yourGames(page)).getByRole('button', { name: 'Import from text' }).click();
  const section = page.getByRole('dialog', { name: 'Import a game from text' });
  await section.getByLabel('Game text').fill(JSON.stringify({ title: `Own looks ${Date.now()}`, scenes: [
    { id: 'hello', type: 'cutscene', text: 'Welcome!', look: { theme: { font: 'serif' } } },
    { id: 'q1', type: 'quiz', question: 'Capital of France?', answers: ['Paris', 'Lyon'], correct: 'Paris', seconds: 60, look: { theme: { font: 'mono' } } },
  ] }));
  await section.getByRole('button', { name: 'Import' }).click();
  await page.getByRole('tab', { name: 'Look & feel' }).click();
  const controls = page.locator('.look-editor');
  await expect(controls.getByText('except 2 with their own look', { exact: false })).toBeVisible();
  // The preview shows the start scene, which has its own look: it says so, and that scene alone can follow the game.
  const banner = page.getByRole('note').filter({ hasText: 'This scene has its own look' });
  await expect(banner).toBeVisible();
  await banner.getByRole('button', { name: 'Use the game’s look' }).click();
  await expect(banner).toHaveCount(0);
  await expect(controls.getByText('except 1 with its own look', { exact: false })).toBeVisible();
  // The list tags the scene that still has its own look.
  // The preview's Scene shown picker tags the scene that still has its own look.
  await controls.getByRole('combobox', { name: 'Scene shown' }).click();
  await expect(page.getByRole('option', { name: /Capital of France\? Own look/ })).toBeVisible();
  await expect(page.getByRole('option', { name: /Own look/ })).toHaveCount(1);
  await page.keyboard.press('Escape');
  // All at once, after asking.
  await controls.getByRole('button', { name: 'Remove all look changes here' }).click();
  const ask = page.getByRole('alertdialog', { name: 'Use the game’s look in every scene?' });
  await ask.getByRole('button', { name: 'Use the game’s look' }).click();
  await expect(controls.getByText(/with (its|their) own look/)).toHaveCount(0);
  await expect(page.getByRole('status').filter({ hasText: 'Every scene now follows the game’s look.' })).toBeVisible();
});

test('export and import the game style as JSON', async ({ page, baseURL }, info) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  await (await yourGames(page)).getByRole('button', { name: 'Import from text' }).click();
  const dialog = page.getByRole('dialog', { name: 'Import a game from text' });
  await dialog.getByLabel('Game text').fill(JSON.stringify({ title: 'Style transfer', scenes: [
    { id: 'q1', type: 'quiz', question: 'Capital of France?', answers: ['Paris', 'Lyon'], correct: 'Paris' },
  ] }));
  await dialog.getByRole('button', { name: 'Import', exact: true }).click();
  await page.getByRole('tab', { name: 'Look & feel' }).click();
  await page.getByText('Game style JSON', { exact: true }).click();
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export JSON' }).click();
  const download = await pending;
  const path = info.outputPath('game.style.json');
  await download.saveAs(path);
  const input = page.getByLabel('Paste style JSON');
  await input.fill('{}');
  await page.getByRole('button', { name: 'Apply style' }).click();
  await expect(page.getByText(/version 1 game style JSON object is required/)).toBeVisible();
  await page.getByLabel('Open JSON file').setInputFiles(path);
  await expect(input).toHaveValue(/party-game-style/);
  const style = JSON.parse(await input.inputValue());
  style.game.theme = { colors: { accent: '#773355' } };
  await input.fill(JSON.stringify(style));
  await page.getByRole('button', { name: 'Apply style' }).click();
  await expect(page.getByText('Game style imported.')).toBeVisible();
  const exported = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export JSON' }).click();
  await (await exported).saveAs(path);
  await page.getByLabel('Open JSON file').setInputFiles(path);
  await expect(input).toHaveValue(/#773355/);
  const expected = await input.inputValue();
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByRole('button', { name: 'Copy JSON' }).click();
  await expect(page.getByText('Style JSON copied.')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(expected);
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  await (await yourGames(page)).getByRole('button', { name: 'Import from text' }).click();
  await dialog.getByLabel('Game text').fill(JSON.stringify({ title: 'Destination game', scenes: [
    { id: 'end', type: 'scoreboard', title: 'Final scores' },
  ] }));
  await dialog.getByRole('button', { name: 'Import', exact: true }).click();
  await page.getByRole('tab', { name: 'Look & feel' }).click();
  await page.getByText('Game style JSON', { exact: true }).click();
  await page.getByRole('button', { name: 'Paste JSON', exact: true }).click();
  await expect(input).toHaveValue(expected);
  await page.screenshot({ path: info.outputPath('paste-style.png') });
  await page.getByRole('button', { name: 'Apply style' }).click();
  await expect(page.getByText('Game style imported.')).toBeVisible();
  await page.screenshot({ path: info.outputPath('style-json.png') });
});
