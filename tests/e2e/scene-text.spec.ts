import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { chooseOption, closeHostFold, hostTools, openHostFold, openSceneSetting, openFromView, closePosition } from './helpers.js';

const ownerToken = process.env['LOCAL_OWNER_TOKEN'];
if (!ownerToken || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

// The layout tools (text boxes, placement) are behind a fold that stays as you left it: these tests work with it open.
test.beforeEach(async ({ page }) => { await page.addInitScript(() => localStorage.setItem('party.editor.textTools', '1')); });

test('slide text, blank lines and selected letters survive editing, publishing and results', async ({ browser, page, context, baseURL }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();

  const gameId = randomUUID();
  const headers = { 'x-party-request': '1', origin: baseURL! };
  const imported = await page.request.post(`${baseURL}/api/host/games/import`, { headers, data: {
    gameId, text: JSON.stringify({ title: 'Inpakchallenge', look: { theme: {
      background: 'solid', font: 'rounded',
      colors: { background: '#2b5544', surface: '#2b5544', text: '#f6f0df', accent: '#ae3548', accentText: '#ffffff' },
    } }, scenes: [
      { type: 'challenge', question: 'Inpakchallenge!', maxPoints: 3, places: [3, 2, 1] },
    ] }),
  } });
  expect(imported.ok()).toBe(true);
  await page.goto(`${baseURL}/?edit=${gameId}`);
  await page.getByRole('tab', { name: 'Scene editor' }).click();

  const prompt = 'Inpakchallenge!\n\n60 seconden, één hand per persoon.\nWie pakt het mooiste cadeau in?';
  const canvas = page.locator('.scene-canvas');
  const sidebar = page.locator('.scene-props');
  const addBox = sidebar.getByRole('combobox', { name: 'Add text box' });
  const field = canvas.locator('.canvas-prompt');
  await expect(canvas.getByText('Add text box', { exact: false })).toHaveCount(0);
  const slideTop = await canvas.locator('.tv-screen').boundingBox();
  const caption = await canvas.locator('figcaption').boundingBox();
  expect(slideTop!.y - caption!.y - caption!.height).toBeLessThan(16);
  await field.fill(prompt);
  // Typing in the question selects it, and the panel shows that text; More › Extra texts adds a box.
  const back = () => sidebar.locator('.item-panel-back').click();
  await openSceneSetting(page, 'texts');
  await chooseOption(addBox, 'blank');
  const points = '1e plek: 3 punten · 2e plek: 2 punten · 3e plek: 1 punt';
  const box = canvas.getByRole('textbox', { name: 'Text box 1', exact: true });
  await box.fill(points);

  // The caret to the start (Home does not move it in a Mac's Firefox, where Cmd+← does).
  await box.evaluate((field: HTMLTextAreaElement) => field.setSelectionRange(0, 0));
  await box.press('Shift+ArrowRight');
  await box.press('Shift+ArrowRight');
  // One toolbar for the box and for words selected in it (owner, 16 Dec 2026): it then marks *Selected words*.
  const mini = page.locator('.canvas-object-toolbar');
  await expect(mini.getByText('Selected words', { exact: true })).toBeVisible();
  const menuFrame = await mini.boundingBox();
  const fieldFrame = await box.boundingBox();
  expect(menuFrame!.height).toBeLessThan(65);
  expect(menuFrame!.y + menuFrame!.height).toBeLessThan(fieldFrame!.y + 4);
  await box.press('Shift+F10');
  await expect(mini).toBeVisible();
  await mini.getByRole('button', { name: 'Italic', exact: true }).click();
  await mini.getByRole('button', { name: 'Underline', exact: true }).click();
  await chooseOption(mini.getByRole('combobox', { name: 'Font', exact: true }), 'mono');
  await mini.getByRole('button', { name: 'Text color', exact: true }).click();
  const colorPicker = page.getByRole('dialog', { name: 'Text color' });
  const hex = colorPicker.locator('.color-code input');
  await expect(colorPicker.getByRole('slider').first()).toBeVisible();
  await hex.fill('#e19a30');
  await hex.press('Enter');
  await page.screenshot({ path: testInfo.outputPath('built-in-color-picker.png') });
  await hex.press('Escape');
  await expect(colorPicker).toHaveCount(0);
  await expect(canvas.locator('.canvas-text-reading').getByText('1e', { exact: true })).toHaveCSS('font-style', 'italic');

  await page.screenshot({ path: testInfo.outputPath('editor-selection.png') });
  await back();
  await sidebar.getByRole('button', { name: 'Box layout', exact: true }).click();
  const format = sidebar.getByRole('group', { name: 'Box layout', exact: true });
  await expect(format.getByRole('combobox', { name: 'Font', exact: true })).toHaveCount(0);
  await chooseOption(format.getByLabel('Text role'), 'small');
  await chooseOption(format.getByLabel('Horizontal alignment'), 'right');
  await expect(box).toHaveCSS('text-align', 'right');
  await chooseOption(format.getByLabel('Horizontal alignment'), 'left');
  await expect(box).toHaveCSS('text-align', 'left');
  await chooseOption(format.getByLabel('Horizontal alignment'), 'center');
  await chooseOption(format.getByLabel('Wrapping'), 'none');
  await expect(box).toHaveCSS('white-space', 'pre');
  await chooseOption(format.getByLabel('Wrapping'), 'word');
  await chooseOption(format.getByLabel('Overflow'), 'scroll');
  await format.getByLabel('Height in lines').fill('3');
  await format.getByLabel('Height in lines').press('Enter');
  const reading = canvas.locator('.canvas-text-reading');
  await chooseOption(format.getByLabel('Vertical alignment'), 'bottom');
  await expect(reading).toHaveCSS('align-content', 'safe end');
  await chooseOption(format.getByLabel('Vertical alignment'), 'middle');
  await expect(reading).toHaveCSS('align-content', 'safe center');
  await sidebar.evaluate(element => { element.scrollTop = 150; });
  await page.screenshot({ path: testInfo.outputPath('editor-settings.png') });

  await chooseOption(addBox, 'blank');
  await canvas.getByRole('textbox', { name: 'Text box 2', exact: true }).fill('Houd één hand achter je rug.');
  // The new box is selected: its panel moves it a layer down, before the first box.
  await sidebar.getByRole('button', { name: 'Send backward', exact: true }).click();
  await expect(canvas.getByRole('textbox', { name: 'Text box 1', exact: true })).toHaveValue('Houd één hand achter je rug.');
  await back();
  await expect(page.getByRole('status').filter({ hasText: 'All changes saved' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('editor-slide.png') });
  const editorPromptStyle = await field.evaluate(element => {
    const style = getComputedStyle(element);
    return { font: style.fontFamily, weight: style.fontWeight, alignment: style.textAlign, wrapping: style.whiteSpace };
  });

  const game = (await (await page.request.get(`${baseURL}/api/host/games/${gameId}`, { headers })).json()).data;
  expect((await page.request.post(`${baseURL}/api/host/games/${gameId}/publish`, { headers, data: { expectedRevision: game.revision } })).ok()).toBe(true);
  const sessionId = randomUUID();
  expect((await page.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId, commandId: randomUUID() } })).ok()).toBe(true);
  await page.goto(`${baseURL}/?room=${sessionId}`);
  const code = (await page.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  const phoneContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  try {
    const phone = await phoneContext.newPage();
    await phone.goto(`${baseURL}/?code=${code}`);
    await phone.getByLabel('Your name').fill('Guest');
    await phone.getByRole('button', { name: 'Join', exact: true }).click();
    await expect(page.getByText('Guest · connected')).toBeVisible();
    await page.getByRole('button', { name: 'Start the game' }).click();
    // The host's screen changes from the lobby to the game: a menu opened during that change closes again.
    await expect(hostTools(page)).toBeVisible();
    await openHostFold(page, 'Shared screen & invite');
    await page.getByRole('button', { name: 'Create display link' }).click();
    const href = await page.getByRole('link', { name: 'Open shared display' }).getAttribute('href');
    await closeHostFold(page);
    const display = await context.newPage();
    await display.goto(href!);

    for (const surface of [page, display, phone]) {
      const livePrompt = surface.locator('#stage-heading');
      await expect(livePrompt).toHaveJSProperty('textContent', prompt);
      await expect(livePrompt).toHaveCSS('font-family', editorPromptStyle.font);
      await expect(livePrompt).toHaveCSS('font-weight', editorPromptStyle.weight);
      await expect(livePrompt).toHaveCSS('text-align', editorPromptStyle.alignment);
      await expect(livePrompt).toHaveCSS('white-space', editorPromptStyle.wrapping);
      const boxes = surface.locator('.scene-text-grid p');
      await expect(boxes).toHaveText(['Houd één hand achter je rug.', points]);
      const livePoints = boxes.last();
      await expect(livePoints).toHaveCSS('text-align', 'center');
      await expect(livePoints).toHaveCSS('align-content', 'safe center');
      await expect(livePoints).toHaveCSS('white-space', 'pre-wrap');
      await expect(livePoints).toHaveCSS('overflow-wrap', surface === phone ? 'anywhere' : 'normal');
      await expect(livePoints).toHaveCSS('overflow', surface === phone ? 'visible' : 'auto');
      const marked = livePoints.getByText('1e', { exact: true });
      await expect(marked).toHaveCSS('font-style', 'italic');
      await expect(marked).toHaveCSS('font-family', 'ui-monospace, Menlo, Consolas, monospace');
      await expect(marked).toHaveCSS('color', 'rgb(225, 154, 48)');
      await expect(marked).toHaveCSS('text-decoration-line', 'underline');
      await expect(livePoints.locator('span').last()).toHaveCSS('font-style', 'normal');
      const textBounds = (await marked.boundingBox())!;
      const boxBounds = (await livePoints.boundingBox())!;
      if (surface === phone) expect(textBounds.y + textBounds.height).toBeLessThanOrEqual(boxBounds.y + boxBounds.height);
      else expect(textBounds.y).toBeGreaterThan(boxBounds.y + 6);
    }
    await page.getByRole('button', { name: 'Close answers' }).click();
    await page.getByRole('button', { name: 'Reveal results' }).click();
    await expect(display.locator('.stage-card')).toContainText('Points this round');
    await expect(display.locator('#stage-heading')).toHaveJSProperty('textContent', prompt);
    await expect(display.locator('.scene-text-small')).toHaveText(points);
    await display.screenshot({ path: testInfo.outputPath('shared-screen.png') });
    await expect(phone.locator('.stage-card')).toContainText('No points for you this round.');
    await phone.screenshot({ path: testInfo.outputPath('phone.png') });
  } finally {
    await phoneContext.close();
  }
});

test('authors can place two or three text boxes in a row and delete a selected box', async ({ page, baseURL }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID();
  const headers = { 'x-party-request': '1', origin: baseURL! };
  expect((await page.request.post(`${baseURL}/api/host/games/import`, { headers, data: {
    gameId, text: JSON.stringify({ title: 'Three columns', scenes: [{
      type: 'cutscene', title: 'Showtime', text: 'Choose your station.',
      textBoxes: [{ key: 'one', text: 'Warm up' }, { key: 'two', text: 'Get ready' }, { key: 'three', text: 'Start playing' }],
    }] }),
  } })).ok()).toBe(true);
  await page.goto(`${baseURL}/?edit=${gameId}&view=scene`);
  const settings = page.locator('.scene-props');
  await openSceneSetting(page, 'texts');
  const layoutButton = settings.getByRole('button', { name: 'Box layout', exact: true });
  await layoutButton.click();
  const grid = page.locator('.scene-text-grid');
  const getPositions = () => grid.locator('.scene-text-cell').evaluateAll(divs => divs.map(div => {
    const { x, y, width } = div.getBoundingClientRect();
    return { x, y, width };
  }));
  const arrange = settings.getByRole('combobox', { name: 'Arrange all boxes' });
  await chooseOption(arrange, '2');
  let [first, second, third] = await getPositions();
  expect(second!.y).toBeCloseTo(first!.y);
  expect(second!.x).toBeGreaterThan(first!.x);
  expect(third!.y).toBeGreaterThan(first!.y);

  await chooseOption(arrange, '3');
  [first, second, third] = await getPositions();
  expect(third!.y).toBeCloseTo(second!.y);
  expect(third!.x).toBeGreaterThan(second!.x);
  expect(Math.abs(third!.width - first!.width)).toBeLessThan(1);
  await testInfo.attach('three-text-boxes', { body: await page.screenshot({ path: testInfo.outputPath('three-text-boxes.png') }), contentType: 'image/png' });

  await chooseOption(settings.getByLabel('Selected text box'), 'box:three');
  // Picking a box turns the panel into that box's panel (board SceneCanvas).
  const itemPanel = settings.locator('.item-panel');
  await expect(itemPanel.getByRole('heading')).toHaveText('Text box 3 · Start playing');
  await itemPanel.getByRole('switch', { name: 'Start on a new row' }).click();
  await chooseOption(itemPanel.getByLabel('Start column'), '7');
  [first, second, third] = await getPositions();
  expect(third!.y).toBeGreaterThan(first!.y);
  expect(third!.x).toBeGreaterThan(second!.x);

  const selectedBox = page.locator('.canvas-box-frame[data-selected]');
  const moveHandle = selectedBox.getByRole('button', { name: /^Move Text box/ });
  // Where it sits: Position, under View; it stays open while the box is dragged.
  const textSettings = page.getByRole('dialog', { name: 'Position' });
  const openPosition = async () => { if (!await textSettings.count()) await openFromView(page, 'Position'); };
  await openPosition();
  const horizontal = textSettings.getByRole('spinbutton', { name: 'Horizontal position (%)' });
  const vertical = textSettings.getByRole('spinbutton', { name: 'Vertical position (%)' });
  const width = textSettings.getByRole('spinbutton', { name: 'Text box width (%)' });
  const rotation = textSettings.getByRole('spinbutton', { name: 'Rotation (degrees)' });
  const set = async (field: typeof horizontal, value: string) => { await field.fill(value); await field.press('Enter'); };
  const layer = page.locator('.scene-slide-text-layer');
  const board = (await layer.boundingBox())!;
  const frame = (await selectedBox.boundingBox())!;
  const dragHandle = async (handle: typeof moveHandle, dx: number, dy: number) => {
    await expect(handle).toBeVisible();
    const button = (await handle.boundingBox())!;
    // The move handle is a ring around the box (the text inside is for typing): grab its top edge.
    const ring = (await handle.getAttribute('class'))?.includes('move');
    const x = button.x + button.width / 2;
    const y = ring ? button.y + 4 : button.y + button.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 8 });
    await page.mouse.up();
  };
  const dx = 27;
  const dy = 49;
  await dragHandle(moveHandle, dx, dy);
  const positioned = layer.locator('.scene-positioned-text-box');
  await expect(positioned.getByRole('textbox')).toHaveValue('Start playing');
  expect(Number(await horizontal.inputValue())).toBeCloseTo((frame.x + frame.width / 2 + dx - board.x) * 100 / board.width, 0);
  expect(Number(await vertical.inputValue())).toBeCloseTo((frame.y + frame.height / 2 + dy - board.y) * 100 / board.height, 0);
  await expect(grid.locator('.scene-text-cell')).toHaveCount(2);
  expect((await getPositions())[1]!.x).toBeCloseTo(second!.x);

  const previousWidth = Number(await width.inputValue());
  await dragHandle(selectedBox.getByRole('button', { name: /^Resize Text box/ }), -19, 0);
  // A corner grip moves its own side; the opposite side stays where it is.
  expect(Number(await width.inputValue())).toBeCloseTo(previousWidth - 19 * 100 / board.width, 0);
  await set(horizontal, '68.2');
  await set(vertical, '72.6');
  await set(width, '32.5');
  await selectedBox.getByRole('button', { name: /^Rotate Text box/ }).press('Shift+ArrowRight');
  await expect(rotation).toHaveValue('15');
  await expect(positioned).toHaveAttribute('style', /left: 68.2%; top: 72.6%; width: 32.5%/);
  await expect(settings.getByRole('combobox', { name: 'Start column', exact: true })).toHaveCount(0);
  await expect(page.getByRole('status').filter({ hasText: 'All changes saved' })).toBeVisible();
  await textSettings.locator('.item-place').evaluate(element => element.scrollIntoView({ block: 'center' }));
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.screenshot({ path: testInfo.outputPath('freely-positioned-text.png') });

  await textSettings.getByRole('button', { name: 'Back to its automatic place' }).click();
  await expect(grid.locator('.scene-text-cell')).toHaveCount(3);
  await expect(settings.getByRole('combobox', { name: 'Start column', exact: true })).toHaveText('7');
  await closePosition(page);
  await openSceneSetting(page, 'texts');
  await layoutButton.click();
  await chooseOption(arrange, '3');

  const devices = page.getByRole('group', { name: 'Preview device' });
  await devices.getByRole('button', { name: 'Phone', exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'Phone model' })).toBeVisible();
  [first, second] = await getPositions();
  expect(second!.y).toBeGreaterThan(first!.y);
  await settings.getByLabel('Keep columns on phones').check();
  [first, second] = await getPositions();
  expect(second!.y).toBeCloseTo(first!.y);
  await devices.getByRole('button', { name: 'Shared screen', exact: true }).click();

  await layoutButton.click();
  await settings.getByRole('button', { name: 'Remove text box', exact: true }).click();
  const confirm = page.getByRole('alertdialog');
  await confirm.getByRole('button', { name: 'Remove text box', exact: true }).click();
  await expect(grid.locator('.scene-text-cell')).toHaveCount(2);
  await expect(page.getByRole('status').filter({ hasText: 'All changes saved' })).toBeVisible();
  await page.reload();
  await expect(grid.locator('.scene-text-cell')).toHaveCount(2);
  [first, second] = await getPositions();
  expect(second!.y).toBeCloseTo(first!.y);
  const firstBox = grid.locator('.canvas-box-frame').first();
  await firstBox.locator('textarea').click();
  await firstBox.getByRole('button', { name: /^Rotate Text box/ }).press('Shift+ArrowRight');
  await expect(firstBox).toHaveCSS('rotate', '15deg');
  // A number in the Position menu takes the box out of the automatic layout, where it is.
  await openPosition();
  await set(horizontal, '28.4');
  await set(vertical, '70.3');
  await set(width, '38.5');
  await expect(layer.locator('.scene-positioned-text-box')).toHaveAttribute('style', /left: 28.4%; top: 70.3%; width: 38.5%/);
  await expect(page.getByRole('status').filter({ hasText: 'All changes saved' })).toBeVisible();

  const pop = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Rehearse', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Test bench' }).click();
  const bench = await pop;
  const host = bench.frameLocator('.bench-host');
  await expect(host.getByText(/Player 1 · connected/)).toBeVisible();
  await host.getByRole('button', { name: 'Start the game' }).click();
  await expect(host.locator('.scene-text-cell')).toHaveText('Get ready');
  const free = host.locator('.scene-positioned-text-box');
  await expect(free).toHaveText('Warm up');
  await expect(free).toHaveAttribute('style', /left: 28.4%; top: 70.3%; width: 38.5%/);
  await expect(free.locator('p')).toHaveCSS('rotate', '15deg');
  const phone = bench.frameLocator('iframe[title="Phone of Player 1"]');
  await expect(phone.locator('.scene-text-cell')).toHaveText(['Warm up', 'Get ready']);
  await expect(phone.locator('.scene-positioned-text-box')).toHaveCount(0);
  await expect(host.locator('.canvas-box-handle')).toHaveCount(0);

});

test('the title, question and countdown can move independently while phone controls fit', async ({ page, baseURL }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID();
  const headers = { 'x-party-request': '1', origin: baseURL! };
  expect((await page.request.post(`${baseURL}/api/host/games/import`, { headers, data: {
    gameId, text: JSON.stringify({ title: 'Welcome and quiz', scenes: [
      { id: 'welcome', type: 'cutscene', title: 'Welcome!', text: 'Grab your phone.\n\nGet ready to play.', titleStyle: { color: '#ffcc55' } },
      { id: 'first-question', type: 'quiz', question: 'What day is it?', answers: ['Friday', 'Saturday'], correct: 'Friday', seconds: 30, look: { theme: { timerShowNumbers: false } } },
    ] }),
  } })).ok()).toBe(true);
  await page.goto(`${baseURL}/?edit=${gameId}&view=scene`);
  const canvas = page.locator('.scene-canvas');
  // The fields are in the selected text's panel (board SceneCanvas), the timer's in the scene's tabs.
  const settings = page.locator('.scene-props');
  // Where each sits: Position, under View; picking an item there selects it on the canvas.
  const position = page.getByRole('dialog', { name: 'Position' });
  const choose = async (target: string) => {
    if (!await position.count()) await openFromView(page, 'Position');
    await chooseOption(position.getByRole('combobox', { name: 'Item' }), target);
  };
  const setNumber = async (name: string, value: string) => {
    const input = position.getByRole('spinbutton', { name, exact: true });
    await input.fill(value);
    await input.press('Enter');
  };
  const place = async (x: string, y: string, width: string) => {
    await setNumber('Horizontal position (%)', x);
    await setNumber('Vertical position (%)', y);
    await setNumber('Text box width (%)', width);
  };
  const drag = async (name: string, dx: number, dy: number) => {
    const handle = canvas.getByRole('button', { name, exact: true });
    await expect(handle).toBeVisible();
    const { x, y, width, height } = (await handle.boundingBox())!;
    // The move handle is a ring around the box (the text inside is for typing): grab its top edge.
    const top = name.startsWith('Move') ? y + 4 : y + height / 2;
    await page.mouse.move(x + width / 2, top);
    await page.mouse.down();
    await page.mouse.move(x + width / 2 + dx, top + dy, { steps: 8 });
    await page.mouse.up();
  };

  await choose('titleStyle');
  await expect(settings.getByRole('heading', { name: 'Title', exact: true })).toBeVisible();
  await expect(canvas.getByRole('textbox', { name: 'Title' })).toHaveValue('Welcome!');
  await drag('Move Title', -43, 36);
  const title = canvas.locator('.scene-positioned-text-box').filter({ has: page.getByRole('textbox', { name: 'Title', exact: true }) });
  await expect(title.getByRole('textbox')).toHaveValue('Welcome!');
  await expect(position.getByRole('spinbutton', { name: 'Horizontal position (%)' })).toHaveValue(/\d/);
  await place('28.5', '25.2', '45');
  await expect(title).toHaveAttribute('style', /left: 28.5%; top: 25.2%; width: 45%/);

  await choose('promptStyle');
  await expect(canvas.getByRole('textbox', { name: 'Text on every screen' })).toHaveValue(/Grab your phone/);
  await drag('Move Text on every screen', 53, 88);
  const instruction = canvas.locator('.scene-positioned-text-box').filter({ has: page.getByRole('textbox', { name: 'Text on every screen', exact: true }) });
  await expect(instruction.getByRole('textbox')).toHaveValue('Grab your phone.\n\nGet ready to play.');
  await place('65.4', '59.8', '55');
  await expect(instruction).toHaveAttribute('style', /left: 65.4%; top: 59.8%; width: 55%/);
  await choose('titleStyle');
  await expect(position.getByRole('spinbutton', { name: 'Horizontal position (%)' })).toHaveValue('28.5');
  await expect(page.getByRole('status').filter({ hasText: 'All changes saved' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('movable-title-and-instruction.png') });

  await page.getByRole('navigation', { name: 'Scenes in play order' }).getByRole('button', { name: /What day is it/ }).click();
  await choose('promptStyle');
  await place('59.2', '9.5', '70.5');
  const question = canvas.locator('.scene-positioned-text-box').getByRole('textbox', { name: 'Question or instruction' });
  await expect(question).toHaveValue('What day is it?');
  await position.getByRole('button', { name: 'Back to its automatic place' }).click();
  await expect(question).toHaveCount(0);
  await place('59.2', '9.5', '70.5');
  await expect(page.getByRole('status').filter({ hasText: 'All changes saved' })).toBeVisible();

  await choose('timer');
  await drag('Move Timer', 63, 14);
  const placedTimer = canvas.locator('.scene-positioned-text-box').filter({ has: page.locator('[data-text-box-key="timer"]') });
  const xPosition = position.getByRole('spinbutton', { name: 'Horizontal position (%)' });
  const yPosition = position.getByRole('spinbutton', { name: 'Vertical position (%)' });
  await xPosition.fill('78.5');
  await yPosition.fill('74.2');
  await setNumber('Timer width (%)', '18');
  await canvas.getByRole('button', { name: 'Rotate Timer' }).press('ArrowRight');
  await expect(placedTimer.locator('.canvas-countdown')).toHaveCSS('rotate', '1deg');
  await yPosition.press('ArrowDown');
  await yPosition.press('ArrowDown');
  await expect(yPosition).toBeFocused();
  await expect(placedTimer).toHaveAttribute('style', /left: 78.5%; top: 74%; width: 18%/);
  await xPosition.press('ArrowUp');
  await xPosition.press('ArrowUp');
  await expect(xPosition).toBeFocused();
  await expect(placedTimer).toHaveAttribute('style', /left: 78.7%; top: 74%; width: 18%/);
  await setNumber('Rotation (degrees)', '0');
  // It floats over the panel: closed before the timer's style is chosen, in Extra texts.
  await closePosition(page);
  await openSceneSetting(page, 'texts');
  const styles = settings.getByRole('combobox', { name: 'Timer style' });
  await expect(styles).toHaveText('Use Look & feel');
  await chooseOption(styles, 'clock');
  await expect(placedTimer.locator('.timer-clock')).toBeVisible();
  await chooseOption(styles, 'ring');
  await expect(placedTimer.locator('.timer-ring-face')).toBeVisible();
  await chooseOption(styles, 'segments');
  await expect(placedTimer.locator('.timer-track-cell')).toHaveCount(8);
  // Use Look & feel: the style's timer, the ring for every built-in style (owner, 11 Dec 2026).
  await chooseOption(styles, '');
  await expect(placedTimer.locator('.timer-ring-face')).toBeVisible();
  await chooseOption(styles, 'bar');
  await expect(placedTimer.locator('.timer-track-bar')).toBeVisible();
  expect((await placedTimer.locator('.timer-track-bar').boundingBox())!.width).toBeCloseTo((await placedTimer.boundingBox())!.width, 0);
  await expect(page.getByRole('status').filter({ hasText: 'All changes saved' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('positioned-countdown.png') });

  const devices = page.getByRole('group', { name: 'Preview device' });
  await devices.getByRole('button', { name: 'Phone', exact: true }).click();
  await chooseOption(page.getByRole('combobox', { name: 'Phone model' }), 'galaxy-s24');
  const preview = page.locator('.scene-stage .phone-screen');
  await expect(preview.locator('.composition-copy')).toContainText('What day is it?');
  await expect(preview.locator('.phone-line-time')).toContainText('0:30');
  await expect(preview.locator('.timer-graphic')).toHaveCount(0);
  await expect(preview.locator('.scene-slide-layer')).toHaveCount(0);
  await expect.poll(() => preview.evaluate(element => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(1);
  await page.screenshot({ path: testInfo.outputPath('phone-layout-preview.png') });
  await expect(page.getByRole('status').filter({ hasText: 'All changes saved' })).toBeVisible();

  const popup = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Rehearse', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Test bench' }).click();
  const bench = await popup;
  const host = bench.frameLocator('.bench-host');
  const phone = bench.frameLocator('iframe[title="Phone of Player 1"]');
  await expect(host.getByText(/Player 1 · connected/)).toBeVisible();
  await host.getByRole('button', { name: 'Start the game' }).click();
  await expect(host.locator('#stage-heading')).toHaveText('Welcome!');
  await expect(host.locator('#stage-heading')).toHaveCSS('color', 'rgb(255, 204, 85)');
  await expect(host.locator('.scene-positioned-text-box')).toHaveCount(2);
  await expect(host.locator('.scene-positioned-text-box').filter({ hasText: 'Get ready to play.' })).toHaveAttribute('style', /left: 65.4%; top: 59.8%; width: 55%/);
  await expect(phone.locator('.scene-composition .scene-text-heading')).toHaveText('Welcome!');
  await expect(phone.locator('.scene-composition .scene-text-heading')).toHaveCSS('color', 'rgb(255, 204, 85)');
  await expect(phone.locator('.composition-copy')).toContainText('Get ready to play.');
  await expect(phone.locator('.scene-slide-layer')).toHaveCount(0);

  await host.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(host.locator('.scene-positioned-text-box #stage-heading')).toHaveText('What day is it?');
  await expect(host.locator('.scene-positioned-text-box')).toHaveAttribute('style', /left: 59.2%; top: 9.5%; width: 70.5%/);
  const liveTimer = host.locator('.scene-positioned-timer');
  await expect(liveTimer).toHaveAttribute('style', /left: 78.7%; top: 74%; width: 18%/);
  const fill = liveTimer.locator('.timer-track-bar .timer-track-fill');
  await expect(fill).toBeVisible();
  const initialFill = await fill.getAttribute('style');
  await expect(fill).not.toHaveAttribute('style', initialFill!);
  await expect(liveTimer.getByRole('timer')).toHaveClass('visually-hidden');
  const initialTime = await liveTimer.getByRole('timer').innerText();
  await expect(liveTimer.getByRole('timer')).not.toHaveText(initialTime);
  await expect(host.locator('.round-info .chip-timer')).toHaveCount(0);
  // The phone keeps the clock in the line at the top (page 50), whatever the slide does with it: the time alone.
  await expect(phone.locator('.phone-line').getByRole('timer')).toBeVisible();
  await expect(phone.locator('.scene-positioned-timer')).toHaveCount(0);
  await expect(phone.locator('.phone-line').getByRole('timer')).toHaveText(/^\d+:\d\d$/);
  await expect(phone.locator('#stage-heading')).toHaveText('What day is it?');
  await expect(phone.locator('.composition-copy #stage-heading')).toBeVisible();
  const phoneStage = phone.locator('.stage-card');
  await expect.poll(() => phoneStage.evaluate(element => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(1);
  const phoneBounds = (await phoneStage.boundingBox())!;
  for (const option of await phone.locator('.answer-form label').all()) {
    const bounds = (await option.boundingBox())!;
    expect(bounds.x).toBeGreaterThanOrEqual(phoneBounds.x);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(phoneBounds.x + phoneBounds.width);
  }
  await host.locator('.stage-card').screenshot({ path: testInfo.outputPath('countdown-during-play.png') });
  await phone.locator('main.room').screenshot({ path: testInfo.outputPath('phone-round-during-play.png') });
  await phone.locator('.answer-form label').filter({ hasText: 'Friday' }).click();
  // (An imported game keeps the Save answer button unless it says saveOnTap: owner, 9 Dec 2026.)
  await phone.getByRole('button', { name: /^(Save|Send)$/ }).click();
  await expect(phone.getByRole('status').filter({ hasText: 'Your answer is in!' })).toBeVisible();
});

test('quiz answers move, resize and rotate independently on the slide while phones can submit', async ({ page, baseURL }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID();
  const headers = { 'x-party-request': '1', origin: baseURL! };
  expect((await page.request.post(`${baseURL}/api/host/games/import`, { headers, data: {
    gameId, text: JSON.stringify({ title: 'Planet quiz', scenes: [
      { type: 'quiz', question: 'Which planet has rings?', answers: [{ key: 'saturn', label: 'Planet Saturn' }, 'Mercury', 'Venus'], correct: 'saturn', seconds: 60 },
    ] }),
  } })).ok()).toBe(true);
  await page.goto(`${baseURL}/?edit=${gameId}&view=scene`);
  const canvas = page.locator('.scene-canvas');
  // An answer picked in the Position menu above the canvas (or on the canvas) gets these fields there (owner, 13 Dec 2026).
  const settings = page.locator('.scene-props');
  const position = page.getByRole('dialog', { name: 'Position' });
  const pick = async (answer: string) => {
    if (!await position.count()) await openFromView(page, 'Position');
    await chooseOption(position.getByRole('combobox', { name: 'Item' }), `answer:${answer}`);
  };
  const x = position.getByRole('spinbutton', { name: 'Horizontal position (%)' });
  const y = position.getByRole('spinbutton', { name: 'Vertical position (%)' });
  const width = position.getByRole('spinbutton', { name: 'Answer width (%)' });
  const height = position.getByRole('spinbutton', { name: 'Minimum answer height (%)' });
  const rotation = position.getByRole('spinbutton', { name: 'Rotation (degrees)' });
  const set = async (field: typeof x, value: string) => { await field.fill(value); await field.press('Enter'); };
  const drag = async (name: string, dx: number, dy: number) => {
    const handle = canvas.getByRole('button', { name, exact: true });
    await expect(handle).toBeVisible();
    const { x, y, width, height } = (await handle.boundingBox())!;
    // The move handle is a ring around the box (the text inside is for typing): grab its top edge.
    const top = name.startsWith('Move') ? y + 4 : y + height / 2;
    await page.mouse.move(x + width / 2, top);
    await page.mouse.down();
    await page.mouse.move(x + width / 2 + dx, top + dy, { steps: 8 });
    await page.mouse.up();
  };

  const first = canvas.locator('[data-canvas-answer-key="saturn"]');
  const neighbor = canvas.locator('[data-canvas-answer-key="mercury"]');
  const before = (await neighbor.boundingBox())!;
  await pick('saturn');
  await drag('Move answer 1', 31, 74);
  await expect(first).toHaveClass(/scene-positioned-answer/);
  const after = (await neighbor.boundingBox())!;
  // The others keep their size and their row. (A moved answer puts the scene in its free layout, as in the room: the
  // question's head row goes, so they can shift a few pixels with the question; DIFFERENCES.md.)
  expect(Math.abs(after.x - before.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(after.y - before.y)).toBeLessThan(before.height / 4);
  expect(Math.abs(after.height - before.height)).toBeLessThanOrEqual(1);
  const oldWidth = Number(await width.inputValue());
  const oldHeight = Number(await height.inputValue());
  await drag('Resize answer 1', -23, 15);
  expect(Number(await width.inputValue())).toBeLessThan(oldWidth);
  expect(Number(await height.inputValue())).toBeGreaterThan(oldHeight);
  await set(x, '48.5');
  await set(y, '76.2');
  await set(width, '36.4');
  await set(height, '16.3');
  await expect(first).toHaveAttribute('style', /left: 48.5%; top: 76.2%; width: 36.4%; height: 16.3%/);

  const rotateFirst = canvas.getByRole('button', { name: 'Rotate answer 1' });
  const handle = (await rotateFirst.boundingBox())!;
  const card = (await first.boundingBox())!;
  const center = { x: card.x + card.width / 2, y: card.y + card.height / 2 };
  const radius = center.y - (handle.y + handle.height / 2);
  const radians = 22 * Math.PI / 180;
  await page.mouse.move(handle.x + handle.width / 2, center.y - radius);
  await page.mouse.down();
  await page.keyboard.down('Shift');
  await page.mouse.move(center.x + Math.sin(radians) * radius, center.y - Math.cos(radians) * radius, { steps: 8 });
  await expect(first).toHaveCSS('rotate', '15deg');
  await page.mouse.up();
  await page.keyboard.up('Shift');
  await expect(rotation).toHaveValue('15');
  await rotateFirst.press('ArrowRight');
  await expect(rotation).toHaveValue('16');
  await set(rotation, '7');
  await expect(first).toHaveCSS('rotate', '7deg');
  await drag('Resize answer 1', 16, 2);
  expect(Number(await width.inputValue())).toBeGreaterThan(36.4);
  expect(Number(await height.inputValue())).toBeCloseTo(16.3, 0);
  await set(width, '36.4');
  await set(height, '16.3');

  await settings.locator('.item-panel-back').click();
  await pick('mercury');
  await canvas.getByRole('button', { name: 'Rotate answer 2' }).press('ArrowLeft');
  await expect(rotation).toHaveValue('-1');
  await set(rotation, '');
  await expect(neighbor).toHaveCSS('rotate', 'none');
  await set(x, '77.4');
  await set(y, '47.3');
  await set(width, '31.2');
  await set(height, '12.6');
  await expect(neighbor).toHaveAttribute('style', /left: 77.4%; top: 47.3%; width: 31.2%; height: 12.6%/);
  await expect(first).toHaveAttribute('style', /left: 48.5%; top: 76.2%; width: 36.4%; height: 16.3%/);
  await position.getByRole('button', { name: 'Back to its automatic place' }).click();
  await expect(neighbor).not.toHaveClass(/scene-positioned-answer/);
  await set(x, '77.4');
  await set(y, '49.3');
  await set(width, '31.2');
  await set(height, '12.6');
  await set(rotation, '-9');
  await expect(neighbor).toHaveCSS('rotate', '-9deg');

  const answer = first.getByRole('textbox');
  await answer.evaluate((field: HTMLTextAreaElement) => field.setSelectionRange(field.value.length, field.value.length));
  for (const _ of 'Saturn') await answer.press('Shift+ArrowLeft');
  const toolbar = page.getByRole('group', { name: 'Format selected text' });
  await expect(toolbar).toBeVisible();
  await toolbar.getByRole('button', { name: 'Italic', exact: true }).click();
  await toolbar.getByRole('button', { name: 'Underline', exact: true }).click();
  await chooseOption(toolbar.getByRole('combobox', { name: 'Font', exact: true }), 'serif');
  for (let step = 0; step < 5; step++) await toolbar.getByRole('button', { name: 'Larger', exact: true }).click();
  await expect(toolbar.locator('output')).toHaveText('150%');
  await toolbar.getByRole('button', { name: 'Text color', exact: true }).click();
  const hex = page.getByRole('dialog', { name: 'Text color' }).locator('.color-code input');
  await hex.fill('#f0c45c');
  await hex.press('Enter');
  await page.screenshot({ path: testInfo.outputPath('answer-color-picker.png') });
  await hex.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Text color' })).toHaveCount(0);
  await expect(toolbar).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('answer-word-formatting.png') });
  const shortHeight = await first.evaluate(element => element.offsetHeight);
  await settings.locator('.item-panel-back').click();
  const sidebarAnswer = page.locator('.scene-props').getByRole('textbox', { name: 'Answer option 1', exact: true });
  await sidebarAnswer.click();
  await sidebarAnswer.evaluate(input => (input as HTMLInputElement).setSelectionRange(0, 0));
  await page.keyboard.insertText('Surrounded by rings of ice and rock, this is ');
  await expect(sidebarAnswer).toHaveValue('Surrounded by rings of ice and rock, this is Planet Saturn');
  // The card keeps the size the author gave it; the longer text is shrunk to fit inside it (owner, 10 Dec 2026).
  await expect.poll(() => first.evaluate(element => { const box = element.closest('[data-fit-text]') ?? element.querySelector('[data-fit-text]'); return box ? Number(getComputedStyle(box).getPropertyValue('--fit') || 1) : 1; })).toBeLessThan(1);
  expect(Math.abs(await first.evaluate(element => element.offsetHeight) - shortHeight)).toBeLessThanOrEqual(1);
  await expect(first.locator('.canvas-text-reading').getByText('Saturn', { exact: true })).toHaveCSS('font-style', 'italic');

  await expect(page.getByRole('status').filter({ hasText: 'All changes saved' })).toBeVisible();
  await settings.evaluate(element => element.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: testInfo.outputPath('freely-positioned-answers.png') });
  await page.reload();
  await expect(canvas.locator('.scene-positioned-answer')).toHaveCount(2);
  await expect(first).toHaveCSS('rotate', '7deg');
  await expect(neighbor).toHaveCSS('rotate', '-9deg');

  const popup = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Rehearse', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Test bench' }).click();
  const bench = await popup;
  const host = bench.frameLocator('.bench-host');
  const phone = bench.frameLocator('iframe[title="Phone of Player 1"]');
  await expect(host.getByText(/Player 1 · connected/)).toBeVisible();
  await host.getByRole('button', { name: 'Start the game' }).click();
  const placed = host.locator('.scene-positioned-answer').filter({ hasText: 'Saturn' });
  await expect(placed).toHaveAttribute('style', /left: 48.5%; top: 76.2%; width: 36.4%; height: 16.3%/);
  await expect(placed).toHaveCSS('rotate', '7deg');
  const selectedWord = placed.locator('.answer-label').getByText('Saturn', { exact: true });
  await expect(selectedWord).toHaveCSS('font-style', 'italic');
  await expect(selectedWord).toHaveCSS('text-decoration-line', 'underline');
  await expect(selectedWord).toHaveCSS('color', 'rgb(240, 196, 92)');
  await expect(selectedWord).toHaveAttribute('style', /font-size: 150%/);
  const cardFit = await placed.evaluate(element => ({
    height: element.offsetHeight,
    minimum: element.parentElement!.clientHeight * 0.163,
    textHeight: element.querySelector<HTMLElement>('.answer-label')!.offsetHeight,
  }));
  // The card is the height the author set (the text is shrunk to fit it, not the card grown).
  expect(Math.abs(cardFit.height - cardFit.minimum)).toBeLessThanOrEqual(1);
  expect(cardFit.textHeight).toBeLessThanOrEqual(cardFit.height);
  await expect(host.locator('.scene-positioned-answer').filter({ hasText: 'Mercury' })).toHaveCSS('rotate', '-9deg');
  await expect(host.locator('.scene-positioned-answer').filter({ hasText: 'Mercury' })).toHaveAttribute('style', /left: 77.4%; top: 49.3%; width: 31.2%; height: 12.6%/);
  await expect(host.locator('.canvas-box-handle')).toHaveCount(0);
  const automatic = host.locator('.with-positioned-answers li:visible').filter({ hasText: 'Venus' });
  const automaticBounds = (await automatic.boundingBox())!;
  const boardBounds = (await host.locator('.scene-slide-answers').boundingBox())!;
  expect(automaticBounds.y + automaticBounds.height).toBeLessThan(boardBounds.y + boardBounds.height * 0.762);
  await host.locator('.stage-card').screenshot({ path: testInfo.outputPath('live-answer-layout.png') });
  await expect(phone.locator('.answer-form label')).toHaveCount(3);
  await expect(phone.locator('.answer-form .answer-label').getByText('Saturn', { exact: true })).toHaveCSS('font-style', 'italic');
  await phone.locator('.answer-form label').filter({ hasText: 'Saturn' }).click();
  // (An imported game keeps the Save answer button unless it says saveOnTap: owner, 9 Dec 2026.)
  await phone.getByRole('button', { name: /^(Save|Send)$/ }).click();
  await expect(phone.getByRole('status').filter({ hasText: 'Your answer is in!' })).toBeVisible();
});

// Owner, 16 Dec 2026: a long question the canvas had shrunk jumped to full size when its box was first moved or
// narrowed. A text placed by hand keeps the size it was shown at.
test('a fitted question keeps its shown size when its box is first narrowed', async ({ page, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome');
  await page.setViewportSize({ width: 1512, height: 945 });
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const headers = { 'x-party-request': '1', origin: baseURL! };
  const gameId = randomUUID();
  const imported = await page.request.post(`${baseURL}/api/host/games/import`, { headers, data: { gameId, text: JSON.stringify({ title: 'Fit',
    scenes: [{ id: 'u', type: 'upload', question: 'Fotochallenge!\nMaak deze foto zo goed mogelijk na met jouw team.', promptStyle: { scale: 260 } }] }) } });
  expect(imported.ok()).toBe(true);
  await page.goto(`${baseURL}/?host=1&edit=${gameId}`);
  await page.getByRole('tab', { name: 'Scene editor' }).click();
  const box = page.locator('.tv-screen [data-text-box-key="promptStyle"]').first();
  const shownSize = () => box.evaluate(element => parseFloat(getComputedStyle(element.querySelector('.canvas-main-text') ?? element).fontSize));
  await box.click();
  const before = await shownSize();
  const grip = (await box.locator('.canvas-box-handle.resize.grip-e').boundingBox())!;
  await page.mouse.move(grip.x + 5, grip.y + 5); await page.mouse.down();
  await page.mouse.move(grip.x - 20, grip.y + 5, { steps: 6 }); await page.mouse.up();
  await expect.poll(shownSize).toBeLessThan(before * 1.25);
  // Saved as it is shown: placed, at the smaller size the canvas showed it (the draft saves after a short pause).
  const saved = async () => (await (await page.request.get(`${baseURL}/api/host/games/${gameId}`, { headers })).json()).data.definition.nodes[0].stages[0];
  await expect.poll(async () => Boolean((await saved()).promptPlacement), { timeout: 15_000 }).toBe(true);
  expect((await saved()).promptStyle.scale).toBeLessThan(260);
});

// Owner, 16 Dec 2026: a text box dragged one notch bigger jumped to a much smaller text. Dragging a box a line taller,
// whether its text was shrunk to fit or not, never makes the text smaller.
test('a text is sized as in a design tool: corners scale it, sides wrap it, typing grows its box', async ({ page, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome');
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const headers = { 'x-party-request': '1', origin: baseURL! };
  const gameId = randomUUID();
  const imported = await page.request.post(`${baseURL}/api/host/games/import`, { headers, data: { gameId, text: JSON.stringify({ title: 'Sizes',
    scenes: [{ type: 'quiz', question: 'Test!', answers: ['Red', 'Blue', 'Green', 'Yellow'], correct: 'Red', seconds: 30 }] }) } });
  expect(imported.ok()).toBe(true);
  await page.goto(`${baseURL}/?edit=${gameId}&view=scene`);
  const box = page.locator('.scene-canvas [data-text-box-key="promptStyle"]').first();
  const now = () => box.evaluate(element => {
    const slide = element.closest('.tv-screen')!.getBoundingClientRect(); const own = element.getBoundingClientRect(); const field = element.querySelector('textarea')!;
    return { top: own.top - slide.top, left: own.left - slide.left, right: own.right - slide.left, width: own.width, height: own.height, slide: slide.width, size: parseFloat(getComputedStyle(field).fontSize),
      spill: field.scrollHeight - field.clientHeight, fit: Number(element.querySelector<HTMLElement>('.canvas-text-box')!.style.getPropertyValue('--fit') || 1) };
  });
  const pull = async (grip: string, x: number, y: number) => {
    const at = (await box.locator(`.canvas-box-handle.resize.grip-${grip}`).boundingBox())!;
    await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2); await page.mouse.down();
    await page.mouse.move(at.x + at.width / 2 + x, at.y + at.height / 2 + y, { steps: 6 });
    const live = await now(); await page.mouse.up(); await page.waitForTimeout(200);
    const dropped = await now();
    // What the drag showed is what it leaves.
    expect(Math.abs(live.height - dropped.height)).toBeLessThan(3); expect(Math.abs(live.top - dropped.top)).toBeLessThan(3); expect(Math.abs(live.size - dropped.size)).toBeLessThan(1);
    return dropped;
  };
  await box.locator('textarea').click();
  // One word with the slide to itself is shown at its full size, also in a font taller than its line.
  const start = await now(); expect(start.fit).toBe(1);
  // A corner: a larger text, never past the slide's edge, its other corner in place.
  const scaled = await pull('se', 20, 30);
  expect(scaled.size).toBeGreaterThan(start.size * 1.5); expect(Math.abs(scaled.top - start.top)).toBeLessThan(3); expect(Math.abs(scaled.left - start.left)).toBeLessThan(3);
  expect(scaled.right).toBeLessThanOrEqual(scaled.slide + 1);
  // Typing: the same size, more lines, down from its top.
  await box.locator('textarea').click(); await page.keyboard.press('End');
  await page.keyboard.type(' And here is a much longer question that goes on for a few lines');
  await expect.poll(async () => (await now()).height).toBeGreaterThan(scaled.height * 1.8);
  const typed = await now(); expect(typed.size).toBe(scaled.size); expect(Math.abs(typed.top - scaled.top)).toBeLessThan(3);
  // A side: the same size, wrapped again, nothing cut off.
  const narrow = await pull('e', -250, 0);
  expect(narrow.size).toBe(typed.size); expect(narrow.width).toBeLessThan(typed.width - 200); expect(narrow.height).toBeGreaterThan(typed.height); expect(Math.abs(narrow.top - typed.top)).toBeLessThan(3);
  // The bottom: a taller box, the text as it was; pulled back up it follows its text again.
  const taller = await pull('s', 0, 120);
  expect(taller.height).toBeGreaterThan(narrow.height + 60); expect(taller.size).toBe(narrow.size);
  const back = await pull('s', 0, -300);
  expect(Math.abs(back.height - narrow.height)).toBeLessThan(3); expect(back.size).toBe(narrow.size);
  // Each drag is an undo step of its own.
  await page.keyboard.press('Control+z');
  await expect.poll(async () => Math.abs((await now()).height - taller.height)).toBeLessThan(3);
});

test('a text box dragged one line taller never shows its text smaller', async ({ page, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome');
  await page.setViewportSize({ width: 1512, height: 945 });
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const headers = { 'x-party-request': '1', origin: baseURL! };
  const gameId = randomUUID();
  const imported = await page.request.post(`${baseURL}/api/host/games/import`, { headers, data: { gameId, text: JSON.stringify({ title: 'Notch', scenes: [
    { id: 'fit', type: 'upload', question: 'Fotochallenge!\nMaak deze foto zo goed mogelijk na met jouw team.', promptStyle: { scale: 260 } },
    { id: 'plain', type: 'upload', question: 'Take a photo of something blue' },
  ] }) } });
  expect(imported.ok()).toBe(true);
  await page.goto(`${baseURL}/?host=1&edit=${gameId}`);
  await page.getByRole('tab', { name: 'Scene editor' }).click();
  const box = page.locator('.tv-screen [data-text-box-key="promptStyle"]').first();
  const shownSize = () => box.evaluate(element => parseFloat(getComputedStyle(element.querySelector('.canvas-main-text') ?? element).fontSize));
  const lineHeight = () => box.evaluate(element => element.getBoundingClientRect().height / Math.max(1, Math.round(element.offsetHeight / (parseFloat(getComputedStyle(element.querySelector('textarea') ?? element).lineHeight) || 20))));
  const dragTaller = async () => {
    const grip = (await box.locator('.canvas-box-handle.resize.grip-se').boundingBox())!;
    const step = await lineHeight();
    await page.mouse.move(grip.x + 5, grip.y + 5); await page.mouse.down();
    await page.mouse.move(grip.x + 5, grip.y + 5 + step, { steps: 6 }); await page.mouse.up();
  };
  for (const scene of [0, 1]) {
    if (scene) await page.getByRole('button', { name: /Take a photo of something blue/ }).first().click();
    await box.click();
    const before = await shownSize();
    const height = (await box.boundingBox())!.height;
    await dragTaller();
    await page.waitForTimeout(300);
    expect((await box.boundingBox())!.height).toBeGreaterThan(height + 2);
    expect(await shownSize()).toBeGreaterThan(before * .9);
    // And once more, now that it is placed.
    const placed = await shownSize();
    await dragTaller();
    await page.waitForTimeout(300);
    expect(await shownSize()).toBeGreaterThan(placed * .9);
  }
});
