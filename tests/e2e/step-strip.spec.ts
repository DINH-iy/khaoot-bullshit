import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

// Boards ST_editor, SceneBarBoard, SceneBarOverflow and SceneRoadmap (page 37): the row under the Scene editor's canvas adds steps before and after a scene from a menu with
// pictures (the one under the pointer shows on the canvas), a step's settings are in the panel, and Remove step can be undone.
test('the Scene editor adds, sets and removes steps before and after a scene from the strip under the canvas', async ({ page, baseURL }) => {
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
  const strip = page.getByRole('group', { name: 'Steps before and after the scene' });
  await expect(strip).toBeVisible();
  // Nothing before or after yet: each side is a big dashed slot (board SceneBarBoard).
  await expect(strip.getByRole('button', { name: 'Add a step before the question' })).toHaveCSS('width', '150px');
  await expect(strip.getByText('Nothing before or after', { exact: false })).toBeVisible();

  // + after the reveal: the menu lists the four steps in their order; the one under the pointer shows on the canvas.
  await strip.getByRole('button', { name: 'Add a step after the reveal' }).click();
  const menu = page.getByRole('menu', { name: 'Add after the reveal' });
  await expect(menu.getByRole('menuitem')).toHaveText([/Who got it right/, /Points this round/, /Scoreboard/, /Leader/, /Your own slide/]);
  await menu.getByRole('menuitem', { name: /Leader/ }).hover();
  await expect(page.getByText('Preview · Leader · not added yet')).toBeVisible();
  await menu.getByRole('menuitem', { name: /Who got it right/ }).click();
  await expect(menu).toHaveCount(0);

  // The new step is chosen: the canvas shows it and the panel has its settings.
  const right = strip.getByRole('button', { name: 'Who got it right', exact: true });
  await expect(right).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Step after the scene · Who got it right · sample players')).toBeVisible();
  const props = page.locator('.scene-props');
  await expect(props.getByText('Step · after the reveal')).toBeVisible();
  await props.getByRole('button', { name: 'Most points' }).click();
  await expect(props.getByRole('button', { name: 'Most points' })).toHaveAttribute('aria-pressed', 'true');

  // A title card before the question, with its own big text.
  await strip.getByRole('button', { name: 'Add a step before the question' }).click();
  await page.getByRole('menu', { name: 'Add before the question' }).getByRole('menuitem', { name: /Title card/ }).click();
  await props.getByLabel('Big text').fill('Music round');
  await expect(page.getByRole('status').filter({ hasText: 'All changes saved' })).toBeVisible({ timeout: 10_000 });
  const saved = (await (await page.request.get(`${baseURL}/api/host/games/${gameId}`, { headers })).json()).data.definition.nodes[0].stages[0];
  expect(saved.before).toEqual({ title: { text: 'Music round' } });
  expect(saved.after).toEqual({ right: { order: 'points' } });

  // Remove step, then Undo brings it back.
  await props.getByRole('button', { name: 'Remove step' }).click();
  await expect(strip.getByRole('button', { name: 'Title card', exact: true })).toHaveCount(0);
  await page.locator('.ui-toast-stack').getByRole('button', { name: 'Undo' }).click();
  await expect(strip.getByRole('button', { name: 'Title card', exact: true })).toBeVisible();
  // The scene's tile goes back to the scene and its own panel.
  await strip.getByRole('button', { name: /Which year/ }).click();
  await expect(props.getByText('Step · after the reveal')).toHaveCount(0);

  // The scene list's roadmap (board SceneRoadmap): the selected scene opens into its steps; a step there selects it.
  const road = page.locator('.scene-list .scene-road-step');
  await expect(road).toHaveText([/Title card/, /Who got it right/]);
  await road.filter({ hasText: 'Title card' }).click();
  await expect(strip.getByRole('button', { name: 'Title card', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Fold its steps' }).click();
  await expect(road).toHaveCount(0);

  // Too narrow for every thumbnail (board SceneBarOverflow): each side is a stack that opens its steps in order.
  await page.setViewportSize({ width: 1060, height: 900 });
  const stack = strip.getByRole('button', { name: 'After the reveal · 1 step' }).first();
  await expect(stack).toBeVisible();
  await stack.click();
  const side = page.getByRole('dialog', { name: 'After the reveal' });
  await expect(side.getByRole('button', { name: /^\d+ Who got it right$/ })).toBeVisible();
  await expect(side.getByRole('button', { name: 'Add a step after the reveal' })).toBeVisible();
});
