import { randomUUID } from 'node:crypto';
import { expect, test, type Locator, type Page } from '@playwright/test';

const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

// Setting up a new scene step by step (canvas page 71), with the steps on as in the app. Every other browser test has them off.
test.use({ storageState: { cookies: [], origins: [] } });

/** A game with two questions, open in the scene editor at the first. */
async function openGame(page: Page, baseURL: string, view: 'scene' | 'flow' = 'scene') {
  await page.goto(`${baseURL}/?host=1#owner=${token}`);
  await page.locator('.host-choose, #my-games').first().waitFor();
  const gameId = randomUUID(); const headers = { 'x-party-request': '1', origin: baseURL }; const games = `${baseURL}/api/host/games`;
  const scenes = ['first', 'second'].map(id => ({ id, type: 'quiz', question: `The ${id} question?`, answers: ['Yes', 'No'], correct: 'Yes', seconds: 60 }));
  const made = await page.request.post(`${games}/import`, { headers, data: { gameId, text: JSON.stringify({ title: `Step by step ${Date.now()}`, scenes }) } });
  expect(made.ok(), await made.text()).toBe(true);
  await page.goto(`${baseURL}/?edit=${gameId}&view=${view}&scene=first`);
  /** The scenes as they are saved, in the order of the arrows. */
  const saved = async () => {
    const { definition } = (await (await page.request.get(`${games}/${gameId}`, { headers })).json()).data as { definition: { startNodeKey: string; nodes: { key: string; stages: { type: string; prompt?: string }[] }[]; edges: { from: string; to: string }[] } };
    const order: string[] = []; let key: string | undefined = definition.startNodeKey;
    while (key && order.length < 20) { const stage = definition.nodes.find(node => node.key === key)?.stages[0]; order.push(stage?.prompt ?? stage?.type ?? '?'); key = definition.edges.find(edge => edge.from === key)?.to; }
    return order;
  };
  return { saved };
}
async function addScene(page: Page, search: string, name: string): Promise<Locator> {
  await page.locator('.scene-add-after').first().click();
  await page.locator('.picker-search').fill(search);
  await page.locator('.picker-item', { hasText: name }).first().click();
  const steps = page.locator('.walk-window'); await expect(steps).toBeVisible(); return steps;
}
/** Presses the main button until the steps say the scene is ready. */
async function toTheEnd(steps: Locator) {
  for (let step = 0; step < 9 && await steps.getAttribute('data-step') !== 'done'; step++) await steps.locator('.walk-foot .is-main').click();
  await expect(steps).toHaveAttribute('data-step', 'done');
}
const undo = (page: Page) => page.getByRole('button', { name: /^Undo/ }).first();

test('a new question goes step by step with the keyboard, and the whole visit is one step in Undo', async ({ page, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'The phone has its own test.');
  const { saved } = await openGame(page, baseURL!);
  await expect(undo(page)).toBeDisabled();
  const steps = await addScene(page, 'quiz', 'Quiz question');
  // The words that came with it are selected: typing replaces them, Enter goes on.
  await page.keyboard.type('Which planet is the biggest?'); await page.keyboard.press('Enter');
  await expect(steps).toHaveAttribute('data-step', 'answers');
  const answers = steps.locator('.calm-line-input'); await answers.nth(0).fill('Mars'); await answers.nth(1).fill('Jupiter');
  // Enter in a list is for the list; with Ctrl it goes on.
  await page.keyboard.press('Control+Enter'); await expect(steps).not.toHaveAttribute('data-step', 'answers');
  await toTheEnd(steps);
  await expect(steps.getByRole('heading', { name: 'Your question is ready!' })).toBeVisible();
  await page.keyboard.press('Escape'); await expect(steps).toHaveCount(0);
  await expect.poll(saved).toEqual(['The first question?', 'Which planet is the biggest?', 'The second question?']);
  await undo(page).click();
  await expect(undo(page)).toBeDisabled();
  await expect.poll(saved).toEqual(['The first question?', 'The second question?']);
});

test('from the map, the ready screen of a question and of a Jeopardy board opens the new scene', async ({ page, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'The phone has its own test.');
  await openGame(page, baseURL!, 'flow'); const steps = page.locator('.walk-window'); const flow = page.locator('.flow-add').first();
  const add = async (search: string, name: string) => { await flow.click(); await page.locator('.picker-search').fill(search); await page.locator('.picker-item', { hasText: name }).first().click(); await expect(steps).toBeVisible(); };
  await add('quiz', 'Quiz question'); await page.keyboard.type('Which planet is the biggest?'); await toTheEnd(steps);
  await expect(steps.getByRole('button', { name: 'Back to the map' })).toBeVisible();
  await steps.screenshot({ path: test.info().outputPath('ready.png') });
  await steps.getByRole('button', { name: 'To the scene' }).click(); await expect(steps).toHaveCount(0);
  await expect(page.locator('.scene-props textarea').first()).toHaveValue('Which planet is the biggest?');
  await page.keyboard.press('Escape'); await page.goto(page.url().replace('view=scene', 'view=flow')); await add('jeopardy', 'Jeopardy');
  const board = page.locator('.qbe-window[open]');
  for (let step = 0; step < 9 && !await board.isVisible(); step++) { await steps.locator('.walk-foot .is-main').click(); await page.waitForTimeout(200); }
  await board.getByRole('button', { name: 'Done', exact: true }).click(); await expect(steps).toHaveAttribute('data-step', 'done');
  await steps.getByRole('button', { name: 'To the scene' }).click(); await expect(steps).toHaveCount(0); await expect(page.locator('.scene-props')).toContainText('Jeopardy');
});

test('Everybody votes adds the vote after the round, Add another goes on, and each scene is one Undo', async ({ page, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'The phone has its own test.');
  const { saved } = await openGame(page, baseURL!);
  const steps = await addScene(page, 'writing', 'Writing');
  await page.keyboard.type('Round one'); await page.keyboard.press('Enter');
  const votes = steps.getByRole('radio', { name: /^Everybody votes/ });
  // Chosen twice, it is still one vote.
  await votes.click(); await expect(votes).toHaveAttribute('aria-checked', 'true'); await votes.click();
  await toTheEnd(steps);
  await steps.getByRole('button', { name: 'Add another round' }).click();
  await expect(steps).not.toHaveAttribute('data-step', 'done');
  await page.keyboard.type('Round two'); await page.keyboard.press('Escape'); await expect(steps).toHaveCount(0);
  await expect.poll(async () => (await saved()).filter(name => name.startsWith('Round') || name.startsWith('The'))).toEqual(['The first question?', 'Round one', 'Round two', 'The second question?']);
  expect(await saved()).toHaveLength(5);
  await undo(page).click(); await expect.poll(async () => (await saved()).length).toBe(4);
  await undo(page).click(); await expect.poll(saved).toEqual(['The first question?', 'The second question?']);
  await expect(undo(page)).toBeDisabled();
});

test('closing a scene with nothing written asks once, and the steps can be switched off and opened again', async ({ page, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'The phone has its own test.');
  const { saved } = await openGame(page, baseURL!);
  let steps = await addScene(page, 'quiz', 'Quiz question');
  await page.keyboard.press('Escape');
  const ask = page.getByRole('alertdialog', { name: 'Keep it?' }); await expect(ask).toBeVisible();
  await ask.getByRole('button').last().click();
  await expect(steps).toHaveCount(0); await expect(undo(page)).toBeDisabled(); expect(await saved()).toHaveLength(2);
  steps = await addScene(page, 'quiz', 'Quiz question');
  const always = steps.getByRole('switch', { name: 'Always go through the steps' });
  // The knob stands 3px from the edges of its track, at the right when on and at the left when off.
  const knob = () => always.evaluate(track => { const style = getComputedStyle(track, '::after'); const size = parseFloat(style.width); const left = parseFloat(style.left) + (style.transform === 'none' ? 0 : new DOMMatrix(style.transform).m41);
    return { left, right: track.clientWidth - left - size, top: parseFloat(style.top), bottom: track.clientHeight - parseFloat(style.top) - parseFloat(style.height) }; });
  await expect.poll(knob).toEqual({ left: 21, right: 3, top: 3, bottom: 3 });
  await always.screenshot({ path: test.info().outputPath('switch-on.png') });
  await always.click(); await expect.poll(knob).toEqual({ left: 3, right: 21, top: 3, bottom: 3 });
  await page.keyboard.press('Escape'); await ask.getByRole('button').first().click(); await expect(steps).toHaveCount(0);
  // Off: the next new scene opens as it is, also after a reload.
  await expect.poll(async () => (await saved()).length).toBe(3); await page.reload();
  await page.locator('.scene-add-after').first().click(); await page.locator('.picker-search').fill('quiz'); await page.locator('.picker-item', { hasText: 'Quiz question' }).first().click();
  await expect.poll(async () => (await saved()).length).toBe(4); await expect(steps).toHaveCount(0);
  // More opens them for a scene that is there, where nothing is asked.
  await page.getByRole('button', { name: 'More', exact: true }).first().click();
  await page.getByRole('button', { name: 'Go through the steps again' }).click(); await expect(steps).toBeVisible();
  await page.keyboard.press('Escape'); await expect(steps).toHaveCount(0); await expect(ask).toHaveCount(0);
});

test('on a small phone every step fits and the buttons stay in reach', async ({ page, baseURL }) => {
  test.skip(test.info().project.name !== 'android-chrome', 'Phone only.');
  await page.setViewportSize({ width: 320, height: 640 });
  await openGame(page, baseURL!);
  await page.locator('.scene-switch button').nth(1).click();
  const steps = await addScene(page, 'quiz', 'Quiz question');
  for (let step = 0; step < 9 && await steps.getAttribute('data-step') !== 'done'; step++) {
    const wide = await steps.locator('.walk-body').evaluate(body => body.scrollWidth - body.clientWidth); expect(wide).toBeLessThanOrEqual(1);
    const button = steps.locator('.walk-foot .is-main'); await expect(button).toBeInViewport({ ratio: 1 });
    expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await button.click();
  }
  await expect(steps).toHaveAttribute('data-step', 'done');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test('Add a part opens at its line in More, in view, and only then does the scene have a row of parts', async ({ page, baseURL }, testInfo) => {
  if (testInfo.project.name === 'android-chrome') await page.setViewportSize({ width: 320, height: 640 }); else await page.setViewportSize({ width: 1440, height: 800 });
  await openGame(page, baseURL!);
  await page.locator('.scene-props .calm-more').click();
  const line = page.locator('.scene-props [data-setting="part"]'); const menu = page.locator('.floating-menu'); await line.click();
  await expect(menu).toBeVisible(); await expect(page.locator('.part-strip')).toHaveCount(0);
  const [at, box, view] = [(await line.boundingBox())!, (await menu.boundingBox())!, page.viewportSize()!];
  // Against its line, above or under it, and inside the window.
  expect(Math.min(Math.abs(box.y - at.y - at.height), Math.abs(at.y - box.y - box.height))).toBeLessThanOrEqual(12);
  expect(box.x).toBeLessThan(at.x + at.width); expect(box.x + box.width).toBeGreaterThan(at.x);
  expect(box.x).toBeGreaterThanOrEqual(0); expect(box.x + box.width).toBeLessThanOrEqual(view.width); expect(box.y).toBeGreaterThanOrEqual(0); expect(box.y + box.height).toBeLessThanOrEqual(view.height);
  await page.screenshot({ path: testInfo.outputPath('add-a-part.png') });
  await line.click(); await expect(menu).toHaveCount(0);
  await line.click(); await page.keyboard.press('Escape'); await expect(menu).toHaveCount(0); await expect(line).toBeFocused();
  await line.click(); await menu.getByRole('menuitem', { name: /^Quiz question/ }).click();
  await expect(menu).toHaveCount(0); await expect(page.locator('.part-strip [role=tab]')).toHaveCount(2);
});

test('Recently used keeps map games apart, and leaves nothing behind in the other categories', async ({ page, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'The phone shows one long list.');
  await page.addInitScript(() => localStorage.setItem('party.editor.recentScenes', JSON.stringify(['minigame:where-in-the-world:flag', 'minigame:where-in-the-world:border', 'minigame:where-in-the-world'])));
  await openGame(page, baseURL!); await page.locator('.scene-add-after').first().click();
  const items = page.locator('.picker-item'); const category = (name: string) => page.locator('.picker-categories').getByRole('tab', { name, exact: true });
  await category('Rounds').click(); const rounds = await items.allTextContents();
  for (let visit = 0; visit < 3; visit++) {
    await category('Recently used').click(); await expect(items).toHaveCount(3); expect(new Set(await items.locator('strong').allTextContents()).size).toBe(3);
    await category('Rounds').click(); await expect(items).toHaveText(rounds);
  }
});
