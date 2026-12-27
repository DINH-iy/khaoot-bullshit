import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { openSceneSetting } from './helpers.js';

const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

test.use({ actionTimeout: 8_000 });
const shot = async (page: Page, name: string) => { if (process.env['QUIZ_BOARD_SHOTS']) { await page.waitForTimeout(500); await page.screenshot({ path: `${process.env['QUIZ_BOARD_SHOTS']}/${name}.png` }); } };
const board = { rows: [100, 200, 300, 400, 500].map(right => ({ right })), categories: [
  { name: 'Food', squares: [['Which fruit is in guacamole?', 'Avocado'], ['What is sushi rolled in?', 'Nori'], ['Which nut is in marzipan?', 'Almond'], ['What is tofu made of?', 'Soy beans'], ['Which spice costs the most?', 'Saffron']] },
  { name: 'Animals', squares: [['What is a baby kangaroo called?', 'Joey'], ['How many legs does a spider have?', 'Eight'], ['Which animal has three hearts?', 'Octopus'], ['What do koalas eat?', 'Eucalyptus'], null] },
  { name: 'Flags', squares: [['Whose flag is a red circle on white?', 'Japan'], ['Whose flag is green, white and red?', 'Italy'], ['Whose flag is blue over yellow?', 'Ukraine'], ['Whose flag is white over red?', 'Poland'], ['Whose flag is black, yellow and red?', 'Belgium']] },
  { name: 'Songs', squares: [['Who sang Thriller?', 'Michael Jackson'], ['Who sang Hello?', 'Adele'], ['Who sang Waterloo?', 'ABBA'], ['Who sang Halo?', 'Beyoncé'], null] },
  { name: 'Movies', squares: [['Who is Simba’s father?', 'Mufasa'], ['Which pill does Neo take?', 'The red one'], ['Which city is Ratatouille set in?', 'Paris'], null, null] },
].map(category => ({ ...category, squares: category.squares.map(square => square && { question: square[0], answer: square[1] }) })) };

async function editor(page: Page, baseURL: string, withBoard: boolean) {
  await page.goto(`${baseURL}/?host=1#owner=${token}`); await page.locator('.host-choose').waitFor();
  const headers = { origin: baseURL, 'x-party-request': '1' }; const gameId = randomUUID(); const path = `${baseURL}/api/host/games`;
  const made = (await (await page.request.post(path, { headers, data: { gameId, title: 'Friday game night', startFrom: null } })).json()).data;
  const nodes = withBoard ? [{ key: 'board', stages: [{ key: 'main', kind: 'quizboard', prompt: 'Quiz board', durationMs: null, board }] }] : made.definition.nodes;
  const saved = await page.request.put(`${path}/${gameId}/draft`, { headers, data: { expectedRevision: made.revision, definition: { ...made.definition, ...(withBoard ? { startNodeKey: 'board', edges: [] } : {}), nodes } } });
  expect(saved.ok(), await saved.text()).toBe(true); await page.goto(`${baseURL}/?host=1&edit=${gameId}`); await page.getByRole('tab', { name: 'Scene editor' }).click();
  // What the server has, once everything typed is saved.
  return async () => { const reply = await page.request.get(`${path}/${gameId}`, { headers }); const { data } = await reply.json(); return data.definition.nodes.at(-1).stages[0].board as typeof board; };
}

test('Quiz board in the editor: a square on the canvas, points, the big window, dragging and pasting', async ({ page, baseURL }) => {
  test.skip(test.info().project.name === 'android-chrome', 'The desktop editor.'); test.setTimeout(100_000);
  await page.setViewportSize({ width: 1440, height: 900 }); if (process.env['QUIZ_BOARD_SHOTS']) await page.emulateMedia({ colorScheme: 'dark' }); const saved = await editor(page, baseURL!, true); const panel = page.locator('.scene-props'); const canvas = page.getByRole('figure', { name: 'Shared screen' }).locator('.qbe-screen');
  await expect(canvas.locator('.qbe-square')).toHaveCount(25); await expect(panel.getByRole('heading', { name: 'Jeopardy' })).toBeVisible(); await shot(page, 'the-scene');

  // A click on a square opens that question, on the canvas and in the panel; Enter goes on to the answer and the square below.
  await canvas.getByRole('button', { name: 'Animals, 300' }).click(); await expect(canvas.locator('.qb-inside')).toContainText('three hearts'); await expect(panel.getByRole('textbox', { name: 'Answer', exact: true })).toHaveValue('Octopus'); await shot(page, 'click-a-square');
  await expect(panel.getByRole('textbox', { name: 'Question', exact: true })).toBeFocused(); await page.keyboard.press('Enter'); await expect(panel.getByRole('textbox', { name: 'Answer', exact: true })).toBeFocused(); await expect(canvas.locator('.qb-inside')).toContainText('Octopus'); await shot(page, 'the-answer');
  await page.keyboard.press('Enter'); await expect(panel.getByRole('textbox', { name: 'Question', exact: true })).toHaveValue('What do koalas eat?');
  await panel.getByRole('button', { name: 'Next square' }).click(); await expect(panel.getByRole('textbox', { name: 'Question', exact: true })).toHaveValue(/white over red/);
  await canvas.getByRole('textbox', { name: 'Question' }).fill('Which flag is white over red?'); await expect(panel.getByRole('textbox', { name: 'Question', exact: true })).toHaveValue('Which flag is white over red?');
  await panel.getByRole('button', { name: 'Board', exact: true }).click(); await expect(canvas.locator('.qbe-square')).toHaveCount(25);
  // The line under the scene: Board, Question, Answer.
  const strip = page.getByRole('group', { name: 'What the room sees, in order' }); await strip.getByRole('button', { name: 'Answer', exact: true }).click(); await expect(canvas.locator('.qb-inside')).toContainText('Avocado'); await strip.getByRole('button', { name: 'Board', exact: true }).click();

  // Wrong follows right until it gets a number of its own.
  await openSceneSetting(page, 'rowPoints'); await panel.getByLabel('Row 5, points for right').fill('1000'); await expect(panel.getByLabel('Row 5, points lost for wrong')).toHaveValue('−1000'); await panel.getByLabel('Row 5, points lost for wrong').fill('0'); await expect(canvas.locator('.qb-square').filter({ hasText: '1000' })).toHaveCount(5);

  // The big window.
  await openSceneSetting(page, 'scene'); await panel.getByRole('button', { name: 'Fill in the board' }).click(); const window = page.locator('dialog.qbe-window'); await expect(window.locator('.qbe-count')).toHaveText('21 of 25'); await shot(page, 'window');
  const cell = (name: string) => window.getByRole('button', { name: new RegExp(`^${name}:`) });
  await cell('Animals, 300').click(); await expect(window.getByRole('dialog', { name: 'Animals, 300' })).toBeVisible(); await shot(page, 'tap-a-square');
  await cell('Animals, 1000').click(); await expect(window.getByRole('textbox', { name: 'Question', exact: true })).toBeFocused(); await page.keyboard.type('Which bird cannot fly backwards?'); await page.keyboard.press('Enter'); await page.keyboard.type('None of them'); await page.keyboard.press('Enter');
  await expect(window.getByRole('dialog', { name: 'Flags, 100' })).toBeVisible(); await expect(window.locator('.qbe-count')).toHaveText('22 of 25'); await page.keyboard.press('Escape'); await expect(window.getByRole('dialog')).toHaveCount(0); await expect(window).toBeVisible();
  // Dragging swaps two squares; Alt and an arrow do the same from the keyboard.
  await cell('Food, 100').dragTo(cell('Movies, 200')); await expect(cell('Food, 100')).toContainText('Neo'); await expect(cell('Movies, 200')).toContainText('guacamole'); await expect(window.getByRole('dialog')).toHaveCount(0);
  await cell('Food, 100').focus(); await page.keyboard.press('Alt+ArrowDown'); await expect(cell('Food, 200')).toContainText('Neo'); await expect(cell('Food, 200')).toBeFocused();
  // A category and a row more, and gone again; a filled one asks first.
  await window.getByRole('button', { name: 'Add a category' }).click(); await window.getByLabel('Name of category 6').fill('Space'); await window.getByRole('button', { name: 'Add a row' }).click(); await expect(window.locator('.qbe-cell')).toHaveCount(36); await shot(page, 'six-by-six');
  await window.getByLabel('Name of category 6').focus(); await window.getByRole('button', { name: 'Remove Space' }).click(); await window.getByRole('button', { name: 'Remove row 6' }).click(); await expect(window.locator('.qbe-cell')).toHaveCount(25);
  await window.getByRole('button', { name: 'Remove row 1' }).click(); await expect(window.getByRole('alertdialog')).toContainText('5 filled squares'); await page.keyboard.press('Escape'); await expect(window.locator('.qbe-cell')).toHaveCount(25);

  // Pasting shows what it found, and replaces only what is ticked.
  await window.getByRole('button', { name: 'Paste questions' }).click(); const paste = window.getByRole('dialog', { name: 'Paste questions' }); await shot(page, 'paste-empty');
  await paste.getByRole('textbox').fill('Movies\n400 Which ship sinks in 1997? = Titanic\n1000 Who made Jaws? = Steven Spielberg\nFood\n300 Which nut is in pesto? = Pine nut\n400\nOops'); await shot(page, 'paste');
  await expect(paste.locator('.qbe-found-row')).toHaveCount(3); await expect(paste.getByText('Line 6: no question on it')).toBeVisible(); await paste.getByRole('button', { name: 'Put on the board' }).click();
  await expect(cell('Movies, 400')).toContainText('Which ship'); await expect(cell('Food, 300')).toContainText('marzipan');
  await window.getByRole('button', { name: 'Paste questions' }).click(); await paste.getByRole('textbox').fill('Food\n300 Which nut is in pesto? = Pine nut'); await expect(paste.getByRole('button', { name: 'Put on the board' })).toBeDisabled(); await paste.getByRole('checkbox').check(); await paste.getByRole('button', { name: 'Put on the board' }).click(); await expect(cell('Food, 300')).toContainText('pesto');
  await window.getByRole('button', { name: /^Time to answer/ }).click(); await shot(page, 'time-to-answer'); await page.keyboard.press('Escape'); await expect(window).toBeVisible();
  await window.getByRole('button', { name: 'Done', exact: true }).click(); await expect(window).toHaveCount(0);
  await expect.poll(async () => { const now = await saved(); return [now.rows[4], now.categories[4]!.squares[4], now.categories[0]!.squares[2]]; }, { timeout: 15_000 }).toEqual([{ right: 1000, wrong: 0 }, { question: 'Who made Jaws?', answer: 'Steven Spielberg' }, { question: 'Which nut is in pesto?', answer: 'Pine nut' }]);

  // Try it plays this board on the test bench, in a tab of its own; the window stays as it was.
  await panel.getByRole('button', { name: 'Fill in the board' }).click(); const tab = page.waitForEvent('popup'); await window.getByRole('button', { name: 'Try it' }).click(); const bench = await tab; await bench.setViewportSize({ width: 1440, height: 900 });
  await expect(bench.frameLocator('iframe').first().locator('body')).toBeVisible({ timeout: 20_000 }); await expect.poll(async () => (await Promise.all(bench.frames().map(frame => frame.locator('.qbp-grid').count().catch(() => 0)))).some(Boolean), { timeout: 30_000 }).toBe(true); await shot(bench, 'try-it'); await expect(window).toBeVisible();
});

test('Quiz board: added from the scene picker it is empty and says so, and a phone fills it in one category at a time', async ({ page, baseURL }) => {
  test.skip(test.info().project.name === 'android-chrome', 'Emulated below.'); test.setTimeout(80_000);
  await page.setViewportSize({ width: 1440, height: 900 }); if (process.env['QUIZ_BOARD_SHOTS']) await page.emulateMedia({ colorScheme: 'dark' }); const saved = await editor(page, baseURL!, false);
  await page.getByRole('button', { name: 'Add after this' }).click(); const choice = page.getByRole('menuitem', { name: /^Jeopardy/ }).first(); const tab = page.getByRole('tab', { name: 'Rounds', exact: true }); if (await tab.count()) await tab.click(); await choice.hover(); await shot(page, 'add-the-scene'); await choice.click();
  await expect(page.locator('.qbe-square.is-empty')).toHaveCount(25); await expect(page.getByText('This Jeopardy board has no questions yet. Fill in at least one square.').first()).toBeVisible(); await shot(page, 'empty');
  await page.setViewportSize({ width: 390, height: 844 }); await shot(page, 'phone-editor'); await page.getByRole('button', { name: 'Fill in the board' }).click();
  const window = page.locator('dialog.qbe-window'); await expect(window.locator('.qbe-cell')).toHaveCount(5); await shot(page, 'phone-window'); await window.getByRole('button', { name: 'Next category' }).click(); await window.getByLabel('Name of category 2').fill('Songs'); await window.getByRole('button', { name: /^Songs, 100:/ }).click(); await shot(page, 'phone-square');
  await page.keyboard.type('Who sang Halo?'); await page.keyboard.press('Enter'); await page.keyboard.type('Beyoncé'); await page.keyboard.press('Enter'); await expect(window.getByRole('dialog', { name: 'Songs, 200' })).toBeVisible(); await window.getByRole('button', { name: 'Close' }).click(); await window.getByRole('button', { name: 'Done', exact: true }).click();
  await expect.poll(async () => (await saved()).categories[1], { timeout: 15_000 }).toMatchObject({ name: 'Songs', squares: [{ question: 'Who sang Halo?', answer: 'Beyoncé' }, null, null, null, null] });
});

test('Quiz board: a picture and a sound in a square, wrong answers to choose from, and the last question', async ({ page, baseURL }) => {
  test.skip(test.info().project.name === 'android-chrome', 'The desktop editor.'); test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 }); if (process.env['QUIZ_BOARD_SHOTS']) await page.emulateMedia({ colorScheme: 'dark' }); const saved = await editor(page, baseURL!, true); const panel = page.locator('.scene-props'); const canvas = page.getByRole('figure', { name: 'Shared screen' }).locator('.qbe-screen');
  const headers = { origin: baseURL!, 'x-party-request': '1', 'content-type': 'application/octet-stream' };
  const flag = Buffer.from(await page.evaluate(async () => { const canvas = document.createElement('canvas'); canvas.width = 300; canvas.height = 200; const draw = canvas.getContext('2d')!; draw.fillStyle = '#fff'; draw.fillRect(0, 0, 300, 200); draw.fillStyle = '#bc002d'; draw.beginPath(); draw.arc(150, 100, 60, 0, 7); draw.fill(); return canvas.toDataURL('image/png').split(',')[1]!; }), 'base64');
  const wav = Buffer.alloc(44 + 16_000); wav.write('RIFF', 0); wav.writeUInt32LE(16_036, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(16_000, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(16_000, 40);
  const files: string[] = []; for (const [name, data] of [['Red circle.png', flag], ['Thriller.wav', wav]] as const) { const reply = await page.request.post(`${baseURL}/api/host/media?name=${encodeURIComponent(name)}`, { headers, data }); expect(reply.ok(), await reply.text()).toBe(true); files.push((await reply.json()).data.id); }
  const choose = async (kind: 'Picture' | 'Sound', name: RegExp) => { const library = page.getByRole('dialog', { name: kind, exact: true }); await expect(library).toBeVisible(); await library.getByRole('button', { name }).first().click(); await library.getByRole('button', { name: /^Use this/ }).click(); await expect(library).toHaveCount(0); };

  // A picture instead of words, from the panel; the canvas shows it, and typing over it still works.
  await canvas.getByRole('button', { name: 'Flags, 100' }).click(); await panel.getByRole('button', { name: 'Picture' }).click(); await choose('Picture', /Red circle/); await expect(canvas.locator('.qb-clip img')).toBeVisible(); await expect(panel.getByRole('button', { name: 'Picture' })).toHaveAttribute('aria-pressed', 'true'); await shot(page, 'square-picture');
  await panel.getByRole('button', { name: 'Board', exact: true }).click(); await openSceneSetting(page, 'answering'); await panel.getByRole('button', { name: 'Everybody answers' }).click(); await shot(page, 'panel-everybody'); await openSceneSetting(page, 'scene');

  // In the big window: Escape in the library closes only the library; a sound shows as a sound; three wrong answers.
  await panel.getByRole('button', { name: 'Fill in the board' }).click(); const window = page.locator('dialog.qbe-window'); const cell = (name: string) => window.getByRole('button', { name: new RegExp(`^${name}:`) }); const popup = window.getByRole('dialog', { name: 'Songs, 100', exact: true });
  await expect(cell('Flags, 100').locator('img')).toBeVisible(); await cell('Songs, 100').click(); await popup.getByRole('button', { name: 'Sound' }).click(); await expect(page.getByRole('dialog', { name: 'Sound', exact: true })).toBeVisible(); await shot(page, 'library-in-window'); await page.keyboard.press('Escape'); await expect(page.getByRole('dialog', { name: 'Sound', exact: true })).toHaveCount(0); await expect(popup).toBeVisible();
  await popup.getByRole('button', { name: 'Sound' }).click(); await choose('Sound', /Thriller/); await expect(popup).toBeVisible(); await popup.getByRole('textbox', { name: 'Answer', exact: true }).click(); await page.keyboard.press('Enter'); await page.keyboard.type('Prince'); await page.keyboard.press('Enter'); await page.keyboard.type('Madonna'); await shot(page, 'square-everybody'); await page.keyboard.press('Enter'); await page.keyboard.press('Enter'); await expect(window.getByRole('dialog', { name: 'Songs, 200' })).toBeVisible(); await page.keyboard.press('Escape'); await expect(cell('Songs, 100').locator('.qbe-sound')).toBeVisible();
  await window.getByRole('button', { name: /^Answering/ }).click(); await shot(page, 'how-they-answer'); await window.getByRole('button', { name: /^First to buzz/ }).click(); await expect(window.getByRole('button', { name: /^Time to answer/ })).toContainText('5 s'); await window.getByRole('button', { name: /^Everybody answers/ }).click(); await expect(window.getByRole('button', { name: /^Time to answer/ })).toContainText('20 s'); await page.keyboard.press('Escape');
  await window.getByRole('button', { name: /^Last question/ }).click(); const last = window.getByRole('dialog', { name: 'Last question' }); await last.getByRole('switch').click(); await last.getByRole('textbox', { name: /^Category/ }).fill('Space'); await expect(window.getByText('The last question is still empty', { exact: false })).toBeVisible(); await last.getByRole('textbox', { name: 'Question', exact: true }).fill('Which planet is the biggest?'); await last.getByRole('textbox', { name: 'Answer', exact: true }).fill('Jupiter'); await shot(page, 'last-question'); await expect(window.getByText('The last question is still empty', { exact: false })).toHaveCount(0);
  await page.keyboard.press('Escape'); await shot(page, 'window-media'); await window.getByRole('button', { name: 'Done', exact: true }).click(); await canvas.getByRole('button', { name: 'Songs, 100' }).click(); await expect(canvas.locator('.qb-choice')).toHaveCount(3); await shot(page, 'canvas-choices');
  await expect.poll(async () => { const now = await saved() as unknown as { answering?: string; last?: object; categories: { squares: object[] }[] }; return { answering: now.answering, last: now.last, flag: now.categories[2]!.squares[0], song: now.categories[3]!.squares[0] }; }, { timeout: 15_000 }).toMatchObject({ answering: 'everybody', last: { category: 'Space', question: 'Which planet is the biggest?', answer: 'Jupiter' }, flag: { answer: 'Japan', media: { id: files[0], kind: 'image' } }, song: { answer: 'Michael Jackson', wrong: ['Prince', 'Madonna'], media: { id: files[1], kind: 'audio' } } });
});

test('Quiz board: a power-up under a square, your own, and letting the app hide them', async ({ page, baseURL }) => {
  test.skip(test.info().project.name === 'android-chrome', 'The big window is a computer page; its phone form is tested above.');
  await page.setViewportSize({ width: 1440, height: 900 }); if (process.env['QUIZ_BOARD_SHOTS']) await page.emulateMedia({ colorScheme: 'dark' }); const saved = await editor(page, baseURL!, true); const panel = page.locator('.scene-props'); const canvas = page.getByRole('figure', { name: 'Shared screen' }).locator('.qbe-screen');
  await expect(panel.getByRole('button', { name: 'Power-ups None' })).toBeVisible(); await canvas.getByRole('button', { name: 'Animals, 300' }).click(); const tiles = panel.getByRole('group', { name: 'Power-up' }); await expect(tiles.getByRole('button')).toHaveCount(10);
  await tiles.getByRole('button', { name: 'Steal' }).click(); await expect(tiles.getByRole('button', { name: 'Steal' })).toHaveAttribute('aria-pressed', 'true'); await expect(panel.getByText('Right? Take the points from somebody. Hidden until the square opens.')).toBeVisible(); await expect(canvas).not.toContainText('Steal'); await shot(page, 'power-panel');
  await panel.getByRole('button', { name: 'Board', exact: true }).click(); await panel.getByRole('button', { name: 'Fill in the board' }).click(); const window = page.locator('dialog.qbe-window'); const cell = (name: string) => window.getByRole('button', { name: new RegExp(`^${name}:`) });
  await expect(cell('Animals, 300').locator('.qbe-badge')).toBeVisible(); await cell('Food, 500').click(); const popup = window.getByRole('dialog', { name: 'Food, 500', exact: true }); await popup.getByRole('button', { name: 'Your own' }).click(); await popup.getByLabel('Name of your own').fill('Sing it!'); await popup.getByLabel('What to do').fill('Sing the answer'); await shot(page, 'power-square'); await page.keyboard.press('Escape');
  const setting = window.locator('[data-setting="powers"]'); await expect(setting).toContainText('2 hidden'); await setting.click(); await window.getByRole('button', { name: 'Surprise me' }).click(); await expect(setting).toContainText('4 hidden'); await expect(window.locator('.qbe-badge')).toHaveCount(0);
  await window.getByRole('group', { name: 'Which ones' }).getByRole('button', { name: 'Bomb' }).click(); await window.getByRole('button', { name: 'Increase' }).or(window.locator('.qbe-power .ui-stepper button').last()).first().click(); await expect(setting).toContainText('5 hidden'); await shot(page, 'power-surprise');
  // What was chosen by hand is still there; with everybody answering only four can be chosen.
  await window.getByRole('button', { name: 'I choose' }).click(); await expect(setting).toContainText('2 hidden'); await page.keyboard.press('Escape'); await window.locator('[data-setting="answering"]').click(); await window.getByRole('button', { name: /^Everybody answers/ }).click(); await expect(setting).toContainText('1 hidden');
  await page.keyboard.press('Escape'); await cell('Animals, 300').click(); await expect(window.getByRole('group', { name: 'Power-up' }).getByRole('button')).toHaveCount(4); await expect(window.getByText(/only Double, Bomb, Lucky and Your own work/)).toBeVisible(); await shot(page, 'power-everybody');
  await expect.poll(async () => JSON.stringify(await saved())).toMatch(/"surprise":\{[^}]*"count":5/); const kept = JSON.stringify(await saved()); expect(kept).toContain('"power":{"kind":"own","name":"Sing it!","text":"Sing the answer"}'); expect(kept).toContain('"power":{"kind":"steal"}');
});
