import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

// The line under the scene (canvas page 72): what the room sees, in order. Its two + add a step before or after the scene, a
// step's settings are in the panel, and Remove can be undone. The scene list still has the roadmap (page 37).
test('the Scene editor adds, sets and removes steps before and after a scene in the line under the scene', async ({ page, baseURL }) => {
  test.skip(test.info().project.name === 'android-chrome', 'The desktop editor.');
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const headers = { 'x-party-request': '1', origin: baseURL! };
  const gameId = randomUUID();
  const text = JSON.stringify({ title: `Steps ${Date.now()}`, scenes: [{ id: 'q1', type: 'quiz', question: 'Which year did “Thriller” come out?', answers: ['1979', '1982'], correct: '1982' }] });
  expect((await page.request.post(`${baseURL}/api/host/games/import`, { headers, data: { gameId, text } })).ok()).toBe(true);
  await page.goto(`${baseURL}/?host=1&edit=${gameId}`);
  await page.getByRole('tab', { name: 'Scene editor' }).click();
  const strip = page.getByRole('group', { name: 'What the room sees, in order' });
  await expect(strip).toBeVisible();
  const names = () => strip.getByRole('button').evaluateAll(steps => steps.map(step => step.getAttribute('aria-label')));
  await expect.poll(names).toEqual(['Add before it', 'Question', 'Answer', 'Add after it']);

  // + after it: the menu lists the steps in their order.
  await strip.getByRole('button', { name: 'Add after it' }).click();
  const menu = page.getByRole('menu', { name: 'Add after it' });
  await expect(menu.getByRole('menuitem')).toHaveText([/Who got it right/, /Points/, /Scoreboard/, /Leader/, /Your own slide/]);
  await menu.getByRole('menuitem', { name: /Who got it right/ }).click();
  await expect(menu).toHaveCount(0);

  // Adding stays with the scene; choosing the new step shows it on the canvas, with its settings in the panel.
  const right = strip.getByRole('button', { name: 'Who got it right', exact: true });
  await expect(right).toHaveAttribute('aria-pressed', 'false');
  await right.click();
  await expect(right).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Step after the scene · Who got it right · sample players')).toBeVisible();
  const props = page.locator('.scene-props');
  await expect(props.getByRole('heading', { name: 'Who got it right' })).toBeVisible();
  await props.getByRole('radio', { name: 'Most points' }).click();
  await expect(props.getByRole('radio', { name: 'Most points' })).toHaveAttribute('aria-checked', 'true');

  // A title card before the question, with its own big text.
  await strip.getByRole('button', { name: 'Add before it' }).click();
  await page.getByRole('menu', { name: 'Add before it' }).getByRole('menuitem', { name: /Title card/ }).click();
  await strip.getByRole('button', { name: 'Title card', exact: true }).click();
  await props.getByLabel('Big text').fill('Music round');
  await expect(page.getByRole('status').filter({ hasText: 'All changes saved' })).toBeVisible({ timeout: 10_000 });
  const saved = (await (await page.request.get(`${baseURL}/api/host/games/${gameId}`, { headers })).json()).data.definition.nodes[0].stages[0];
  expect(saved.before).toEqual({ title: { text: 'Music round' } });
  expect(saved.after).toEqual({ right: { order: 'points' } });

  // Remove, then Undo brings it back.
  await props.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(strip.getByRole('button', { name: 'Title card', exact: true })).toHaveCount(0);
  await page.locator('.ui-toast-stack').getByRole('button', { name: 'Undo' }).click();
  await expect(strip.getByRole('button', { name: 'Title card', exact: true })).toBeVisible();
  // Question goes back to the scene and its own panel.
  await strip.getByRole('button', { name: 'Question', exact: true }).click();
  await expect(props.locator('.calm-panel')).toBeVisible();

  // The answer is edited like a scene of its own: a text added there sits on the results screen, not on the question.
  await strip.getByRole('button', { name: 'Answer', exact: true }).click();
  await expect(props.getByRole('heading', { name: 'Answer' })).toBeVisible();
  await props.getByRole('group', { name: 'Add your own' }).getByRole('button', { name: 'Text' }).click();
  const canvas = page.locator('.scene-canvas .tv-screen');
  await expect(canvas.getByText('Your own text').locator('visible=true').first()).toBeVisible();
  await strip.getByRole('button', { name: 'Question', exact: true }).click();
  await expect(canvas.getByText('Your own text').locator('visible=true')).toHaveCount(0);
  await strip.getByRole('button', { name: 'Answer', exact: true }).click();
  await expect(canvas.getByText('Your own text').locator('visible=true').first()).toBeVisible();
  await strip.getByRole('button', { name: 'Question', exact: true }).click();

  // The scene list's roadmap (board SceneRoadmap): the selected scene opens into its steps; a step there selects it.
  const road = page.locator('.scene-list .scene-road-step');
  await expect(road).toHaveText([/Title card/, /Who got it right/]);
  await road.filter({ hasText: 'Title card' }).click();
  await expect(strip.getByRole('button', { name: 'Title card', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Fold its steps' }).click();
  await expect(road).toHaveCount(0);

  // As many own slides as wanted (owner, 16 Dec 2026): the + offers the next one, and each is a step of its own.
  for (let slide = 0; slide < 2; slide++) {
    await strip.getByRole('button', { name: 'Add after it' }).click();
    await page.getByRole('menu', { name: 'Add after it' }).getByRole('menuitem', { name: /^Your own slide/ }).click();
  }
  await strip.getByRole('button', { name: 'Your own slide 2', exact: true }).click();
  await expect(props.getByRole('heading', { name: 'Your own slide 2' })).toBeVisible();
  await props.getByRole('group', { name: 'Add your own' }).getByRole('button', { name: 'Text' }).click();
  await expect.poll(names).toEqual(['Add before it', 'Title card', 'Question', 'Answer', 'Who got it right', 'Your own slide', 'Your own slide 2', 'Add after it']);
  await expect(page.getByRole('status').filter({ hasText: 'All changes saved' })).toBeVisible({ timeout: 10_000 });
  const slides = (await (await page.request.get(`${baseURL}/api/host/games/${gameId}`, { headers })).json()).data.definition.nodes[0].stages[0].after.custom;
  expect(slides).toHaveLength(2);
  expect(slides[0]).toBe(true);
  expect(slides[1].textBoxes).toHaveLength(1);
});
