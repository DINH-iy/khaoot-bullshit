import { randomUUID } from 'node:crypto';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { chooseOption, closeRoundsByHand } from './helpers.js';

const ownerToken = process.env['LOCAL_OWNER_TOKEN'];
if (!ownerToken || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

// The scene canvas (step 7.3, board SceneCanvas): selecting, typing, long texts and putting things back.
const LONG_QUESTION = 'Welke onderwijsinstelling werd in 2004 de grootste fusie van middelbaar beroepsonderwijs in Nederland, en waar zit hun hoofdkantoor?';
const LONG_ANSWER = 'Mars, de rode planeet met de hoogste vulkaan van het hele zonnestelsel en twee kleine manen';
const LONG_ANSWERS = ['Scutos/Abstede groep', 'Amarantis Onderwijsgroep ROC', 'Scutos Onderwijs MBO', 'Deltion College'];

async function importQuiz(page: Page, baseURL: string, question: string, answers: string[]) {
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID();
  const headers = { 'x-party-request': '1', origin: baseURL };
  const text = JSON.stringify({ title: `Canvas ${gameId.slice(0, 6)}`, scenes: [{ type: 'quiz', question, answers, correct: answers[1], seconds: 60 }] });
  expect((await page.request.post(`${baseURL}/api/host/games/import`, { headers, data: { gameId, text } })).ok()).toBe(true);
  return { gameId, headers };
}

/** The inner box lies inside the outer one (a pixel of rounding allowed). */
async function expectInside(inner: Locator, outer: Locator) {
  const a = (await inner.boundingBox())!; const b = (await outer.boundingBox())!;
  expect(a.x).toBeGreaterThanOrEqual(b.x - 1);
  expect(a.y).toBeGreaterThanOrEqual(b.y - 1);
  expect(a.x + a.width).toBeLessThanOrEqual(b.x + b.width + 1);
  expect(a.y + a.height).toBeLessThanOrEqual(b.y + b.height + 1);
}
/** Its text is not cut off or running out: nothing overflows the box or a drawn part of it (the editor's text field). The
 * letters of a font taller than its line reach a little under the last line: that is no line too many. */
async function expectTextFits(element: Locator) {
  const spill = await element.evaluate(box => [box, ...[...box.children].filter(part => part.clientWidth > 0)]
    .map(part => Math.max(part.scrollWidth - part.clientWidth, part.scrollHeight - part.clientHeight - Math.ceil(parseFloat(getComputedStyle(part).fontSize) * .12))));
  for (const amount of spill) expect(amount).toBeLessThanOrEqual(1);
}
async function expectApart(first: Locator, second: Locator) {
  const a = (await first.boundingBox())!; const b = (await second.boundingBox())!;
  const overlap = a.x < b.x + b.width - 1 && b.x < a.x + a.width - 1 && a.y < b.y + b.height - 1 && b.y < a.y + a.height - 1;
  expect(overlap).toBe(false);
}

test('selecting a text and typing in it does not move it; a click elsewhere and Escape deselect', async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const { gameId } = await importQuiz(page, baseURL!, 'Which planet has rings?', ['Saturn', 'Mercury', 'Venus', 'Mars']);
  await page.goto(`${baseURL}/?edit=${gameId}&view=scene`);
  const canvas = page.locator('.scene-canvas');
  const question = canvas.locator('.canvas-box-frame[data-text-box-key="promptStyle"]');
  await expect(question).toBeVisible();
  // Nothing is selected when the scene opens.
  await expect(canvas.locator('.canvas-box-frame[data-selected]')).toHaveCount(0);
  const before = (await question.boundingBox())!;

  await question.locator('textarea').click();
  await expect(question).toHaveAttribute('data-selected', 'true');
  // The caret to the end (End does not move it in a Mac's Firefox, where Cmd+→ does).
  await question.locator('textarea').evaluate((field: HTMLTextAreaElement) => field.setSelectionRange(field.value.length, field.value.length));
  await page.keyboard.type(' And which has the most moons?');
  // A click on an empty spot of the stage: nothing selected, and the question still where it was.
  const stage = (await page.locator('.scene-stage').boundingBox())!;
  await page.mouse.click(stage.x + 12, stage.y + stage.height - 12);
  await expect(canvas.locator('.canvas-box-frame[data-selected]')).toHaveCount(0);
  const after = (await question.boundingBox())!;
  expect(after.x).toBeCloseTo(before.x, 0);
  expect(after.width).toBeCloseTo(before.width, 0);
  await expect(canvas.locator('.scene-positioned-text-box:not(:has([data-text-box-key="chip"]))')).toHaveCount(0);
  await expect(question.locator('textarea')).toHaveValue('Which planet has rings? And which has the most moons?');

  // Escape leaves the text (the box stays selected, its handles take the keys), a second Escape deselects.
  await question.locator('textarea').click();
  await page.keyboard.press('Escape');
  await expect(question.getByRole('button', { name: /^Move/ })).toBeFocused();
  await expect(question).toHaveAttribute('data-selected', 'true');
  await page.keyboard.press('Escape');
  await expect(canvas.locator('.canvas-box-frame[data-selected]')).toHaveCount(0);
  // No tooltip over the text from the handles.
  await expect(canvas.locator('.canvas-box-handle[title]')).toHaveCount(0);
});

test('a long question and long answers stay inside their boxes on the canvas and the shared screen', async ({ browser, page, baseURL }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const { gameId, headers } = await importQuiz(page, baseURL!, LONG_QUESTION, LONG_ANSWERS);
  await page.goto(`${baseURL}/?edit=${gameId}&view=scene`);
  const canvas = page.locator('.scene-canvas');
  const slide = canvas.locator('.tv-screen');
  const question = canvas.locator('.canvas-box-frame[data-text-box-key="promptStyle"]');
  await expect(question).toBeVisible();
  await expectInside(question, slide);
  await expectTextFits(question.locator('.canvas-text-box'));
  // The question does not run onto the media place, the clock or the answers.
  await expectApart(question, canvas.locator('.canvas-media-drop'));
  await expectApart(question, slide.locator('> .timer, > .canvas-countdown').first());
  const answers = canvas.locator('li.canvas-answer');
  await expect(answers).toHaveCount(4);
  for (let index = 0; index < 4; index++) {
    const answer = answers.nth(index);
    await expectInside(answer.locator('.canvas-answer-text'), answer);
    await expectTextFits(answer.locator('.canvas-answer-text'));
    await expectApart(question, answer);
  }
  // One answer stays one card: its words are not split over two columns.
  await expect(answers.nth(1).locator('textarea')).toHaveValue('Amarantis Onderwijsgroep ROC');
  // Past the length that reads well the question's count turns amber; the text is still accepted (owner, 11 Dec 2026).
  const counter = page.locator('.scene-props .length-counter').first();
  await expect(counter).toHaveText(`May get small on the screen${LONG_QUESTION.length}/120`);
  await expect(counter).toHaveAttribute('data-over');
  // An answer the canvas has to shrink below 70 % gets an amber mark and a line in the scene's problems; shorter, both go.
  const longest = answers.nth(3).locator('textarea');
  await longest.fill(`Deltion College ${'in Zwolle aan de IJssel '.repeat(8)}`.trim());
  await expect(canvas.locator('li.canvas-answer[data-small]')).toHaveCount(1);
  await expect(page.locator('.canvas-problem')).toContainText('The answers get small on the screen');
  await longest.fill('Deltion College');
  await expect(canvas.locator('[data-small]')).toHaveCount(0);
  await expect(page.locator('.canvas-problem')).toHaveCount(0);

  // The room's shared screen fits the same texts the same way.
  const draft = (await (await page.request.get(`${baseURL}/api/host/games/${gameId}`, { headers })).json()).data;
  expect((await page.request.post(`${baseURL}/api/host/games/${gameId}/publish`, { headers, data: { expectedRevision: draft.revision } })).ok()).toBe(true);
  const roomId = randomUUID();
  expect((await page.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId: roomId, commandId: randomUUID() } })).ok()).toBe(true);
  await page.goto(`${baseURL}/?room=${roomId}`);
  await closeRoundsByHand(page);
  const token = (await (await page.request.post(`${baseURL}/api/rooms/${roomId}/display`, { headers, data: {} })).json()).data.token;
  const screenContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  try {
    const screen = await screenContext.newPage();
    await screen.goto(`${baseURL}/?room=${roomId}&display=1#access=${token}`);
    await page.getByRole('button', { name: 'Start the game' }).click();
    const heading = screen.locator('#stage-heading');
    await expect(heading).toContainText('Welke onderwijsinstelling');
    const cards = screen.locator('.options-board li');
    await expect(cards).toHaveCount(4);
    await expectTextFits(heading);
    for (let index = 0; index < 4; index++) {
      await expectTextFits(cards.nth(index));
      await expectApart(heading, cards.nth(index));
    }
  } finally { await screenContext.close(); }
});

test('Suggest a fit lets a question that gets small keep its size, in one step that Undo takes back', async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const { gameId } = await importQuiz(page, baseURL!, LONG_QUESTION, ['Saturn', 'Mercury', 'Venus', 'Mars']);
  await page.goto(`${baseURL}/?edit=${gameId}&view=scene`);
  const canvas = page.locator('.scene-canvas');
  const question = canvas.locator('.canvas-box-frame[data-text-box-key="promptStyle"]');
  await question.locator('textarea').click();
  // Kept on one line, the long question has to shrink a lot: the amber mark and a line under the canvas, with the button.
  const toolbar = page.getByRole('toolbar', { name: 'Question tools' });
  await toolbar.getByRole('button', { name: 'More text options' }).click();
  await chooseOption(toolbar.locator('.canvas-tool-more label', { hasText: 'Wrapping' }).getByRole('combobox'), 'none');
  await expect(question).toHaveAttribute('data-small');
  await expect(toolbar.getByRole('button', { name: 'Suggest a fit' })).toBeVisible();
  const problem = page.locator('.canvas-problem');
  await expect(problem).toContainText('gets small on the screen');
  await problem.getByRole('button', { name: 'Suggest a fit' }).click();
  const done = page.getByRole('status').filter({ hasText: /^Fits now, with a line more/ });
  await expect(done).toBeVisible();
  await expect(question).not.toHaveAttribute('data-small');
  await expect(problem).toHaveCount(0);
  // One Undo puts the single line (and the warning) back.
  await done.getByRole('button', { name: 'Undo' }).click();
  await expect(question).toHaveAttribute('data-small');
  await expect(problem).toContainText('gets small on the screen');

  // The answers share one size: an answer placed by hand in a small box makes them all small; bigger boxes fix that.
  await page.keyboard.press('Control+z');
  await expect(question).not.toHaveAttribute('data-small');
  const answer = canvas.locator('li.canvas-answer').nth(3);
  await answer.locator('textarea').fill(LONG_ANSWER);
  await page.getByRole('toolbar', { name: 'Answer 4 tools' }).getByRole('button', { name: 'Place freely' }).click();
  // Its size in Position, under View, which opens on the selected answer.
  await page.getByRole('button', { name: 'View', exact: true }).click();
  await page.getByRole('dialog', { name: 'View' }).getByRole('button', { name: 'Position', exact: true }).click();
  const side = page.getByRole('dialog', { name: 'Position' });
  await expect(side.getByRole('combobox', { name: 'Item' })).toHaveText('Answer 4');
  for (const [name, value] of [['Answer width (%)', '20'], ['Minimum answer height (%)', '9']] as const) {
    const field = side.getByRole('spinbutton', { name, exact: true });
    await field.fill(value); await field.press('Enter');
  }
  await page.keyboard.press('Escape'); await expect(side).toHaveCount(0);
  await expect(canvas.locator('li.canvas-answer[data-small]')).toHaveCount(1);
  await expect(problem).toContainText('The answers get small on the screen');
  await problem.getByRole('button', { name: 'Suggest a fit' }).click();
  await expect(page.getByRole('status').filter({ hasText: /^Fits now, with bigger answer boxes/ })).toBeVisible();
  await expect(canvas.locator('li.canvas-answer[data-small]')).toHaveCount(0);
  await expect(problem).toHaveCount(0);
});

test('a text with letters past the edge of the slide gets a warning, and Suggest a fit moves it back', async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const headers = { 'x-party-request': '1', origin: baseURL! };
  const open = async (promptPlacement: object, promptStyle: object, question = 'Which planet has rings?') => {
    const gameId = randomUUID();
    const imported = await page.request.post(`${baseURL}/api/host/games/import`, { headers, data: { gameId, text: JSON.stringify({ title: 'Off the slide',
      scenes: [{ type: 'quiz', question, answers: ['Saturn', 'Mercury'], correct: 'Saturn', seconds: 60, promptPlacement, promptStyle }] }) } });
    expect(imported.ok()).toBe(true);
    await page.goto(`${baseURL}/?edit=${gameId}&view=scene`); await expect(page.locator('.scene-canvas .canvas-box-frame[data-text-box-key="promptStyle"]')).toBeVisible();
  };
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const text = page.locator('.scene-canvas .canvas-box-frame[data-text-box-key="promptStyle"]'); const problem = page.locator('.canvas-problem');
  // Only its empty box sticks out: nothing is lost, so nothing is said.
  await open({ x: 90, y: 40, width: 50 }, { align: 'left' }, 'Hi');
  await page.waitForTimeout(500); await expect(problem).toHaveCount(0); await expect(text).not.toHaveAttribute('data-small');
  // Its letters do.
  await open({ x: 95, y: 40, width: 40 }, {});
  await expect(problem).toContainText('runs off the slide'); await expect(text).toHaveAttribute('data-small');
  await problem.getByRole('button', { name: 'Suggest a fit' }).click();
  const done = page.getByRole('status').filter({ hasText: /^Fits now, with the text back on the slide/ });
  await expect(done).toBeVisible(); await expect(problem).toHaveCount(0); await expect(text).not.toHaveAttribute('data-small');
  await done.getByRole('button', { name: 'Undo' }).click();
  await expect(problem).toContainText('runs off the slide');
  // Far too big for the slide: made to fit, also from low on it.
  await open({ x: 50, y: 95, width: 90 }, { scale: 400 }, 'Take a photo of something blue and hold it up for everybody to see');
  await expect(problem).toContainText('runs off the slide');
  await problem.getByRole('button', { name: 'Suggest a fit' }).click();
  await expect(problem).not.toContainText('Question runs off');
  await expect.poll(() => text.evaluate(element => { const slide = element.closest('.tv-screen')!.getBoundingClientRect(); const own = element.getBoundingClientRect(); return own.top >= slide.top - 1 && own.bottom <= slide.bottom + 1; })).toBe(true);
  // Still so large that it pushes the answers off the slide: that is said too, and marked on them.
  await expect(problem).toContainText('The answers run off the slide');
  await expect(page.locator('.scene-canvas li.canvas-answer[data-small]')).toHaveCount(2);
});

test('Reset position and Reset layout put moved items back, and Undo brings them back', async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const { gameId } = await importQuiz(page, baseURL!, 'Which planet has rings?', ['Saturn', 'Mercury', 'Venus', 'Mars']);
  await page.goto(`${baseURL}/?edit=${gameId}&view=scene`);
  const canvas = page.locator('.scene-canvas');
  const mercury = canvas.locator('[data-canvas-answer-key]').filter({ has: page.locator('textarea[aria-label="Answer option 2"]') });

  // Select the answer, leave its text with Escape, nudge it with the arrow keys: it gets a place of its own.
  await mercury.locator('textarea').click();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Shift+ArrowUp');
  await expect(mercury).toHaveClass(/scene-positioned-answer/);
  const toolbar = page.getByRole('toolbar', { name: 'Answer 2 tools' });
  await toolbar.getByRole('button', { name: 'Reset position: Answer 2' }).click();
  await expect(mercury).not.toHaveClass(/scene-positioned-answer/);
  await expect(mercury.locator('textarea')).toHaveValue('Mercury');
  const toast = page.getByRole('status').filter({ hasText: 'Answer 2 is back in its place' });
  await toast.getByRole('button', { name: 'Undo' }).click();
  await expect(mercury).toHaveClass(/scene-positioned-answer/);

  // Move the question too, then Reset layout from the canvas's right-click menu: everything back, the words kept.
  const question = canvas.locator('.canvas-box-frame[data-text-box-key="promptStyle"]');
  await question.locator('textarea').click();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Shift+ArrowDown');
  await expect(canvas.locator('.scene-positioned-text-box:not(:has([data-text-box-key="chip"]))')).toHaveCount(1);
  const slide = (await canvas.locator('.tv-screen').boundingBox())!;
  await page.mouse.click(slide.x + slide.width - 8, slide.y + slide.height / 2, { button: 'right' });
  await page.getByRole('menuitem', { name: 'Reset layout' }).click();
  await expect(canvas.locator('.scene-positioned-text-box:not(:has([data-text-box-key="chip"]))')).toHaveCount(0);
  await expect(canvas.locator('.scene-positioned-answer')).toHaveCount(0);
  await expect(page.getByRole('status').filter({ hasText: 'The layout of this scene is reset' })).toBeVisible();
  await expect(canvas.locator('.canvas-prompt')).toHaveValue('Which planet has rings?');

  // Ctrl/⌘ + Z undoes it like any other change.
  await page.locator('.scene-stage').click({ position: { x: 8, y: 8 } });
  await page.keyboard.press('ControlOrMeta+z');
  await expect(canvas.locator('.scene-positioned-text-box:not(:has([data-text-box-key="chip"]))')).toHaveCount(1);
  await expect(canvas.locator('.scene-positioned-answer')).toHaveCount(1);

  // The command menu has it too.
  await page.keyboard.press('ControlOrMeta+k');
  await page.keyboard.type('Reset layout');
  await page.keyboard.press('Enter');
  await expect(canvas.locator('.scene-positioned-text-box:not(:has([data-text-box-key="chip"]))')).toHaveCount(0);
  await expect(canvas.locator('.scene-positioned-answer')).toHaveCount(0);
});

test('moving one answer leaves an answer moved before it where it was', async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const { gameId } = await importQuiz(page, baseURL!, 'Which planet has rings?', ['Saturn', 'Mercury', 'Venus', 'Mars']);
  await page.goto(`${baseURL}/?edit=${gameId}&view=scene`);
  const canvas = page.locator('.scene-canvas');
  const answer = (number: number) => canvas.locator('[data-canvas-answer-key]').filter({ has: page.locator(`textarea[aria-label="Answer option ${number}"]`) });
  const nudge = async (number: number, key: string) => {
    await answer(number).locator('textarea').click();
    await page.keyboard.press('Escape');
    await page.keyboard.press(key);
    await expect(answer(number)).toHaveClass(/scene-positioned-answer/);
  };
  // Answer D down, then answer B (above it) up: D stays where it was put.
  await nudge(4, 'Shift+ArrowDown');
  await page.waitForTimeout(300);
  const before = (await answer(4).boundingBox())!;
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  await nudge(2, 'Shift+ArrowUp');
  await page.waitForTimeout(300);
  const after = (await answer(4).boundingBox())!;
  expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(1);
  expect(Math.abs(after.x - before.x)).toBeLessThanOrEqual(1);
});
