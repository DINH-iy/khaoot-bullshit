import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

const names = ['Famous actors', 'Food', 'Famous actors and actresses of the past', 'Wereldgeschiedenis', 'Songs from the summer of 1999', 'Donaudampfschifffahrtsgesellschaftskapit', 'WWWWWWWWWWWWWWWWWWWW WWWWWWWWWWWWWWWWWWW', 'TV'];

for (const count of [1, 5, 8]) test(`Jeopardy: every category name fits its box, ${count} across`, async ({ page, baseURL }) => {
  test.skip(test.info().project.name === 'android-chrome', 'The shared screen, drawn on the editor’s canvas.');
  await page.setViewportSize({ width: 1440, height: 900 }); await page.goto(`${baseURL}/?host=1#owner=${token}`); await page.locator('.host-choose').waitFor();
  const headers = { origin: baseURL!, 'x-party-request': '1' }; const gameId = randomUUID(); const path = `${baseURL}/api/host/games`;
  const made = (await (await page.request.post(path, { headers, data: { gameId, title: 'Long names', startFrom: null } })).json()).data;
  const board = { rows: [100, 200, 300].map(right => ({ right })), categories: names.slice(count === 1 ? 2 : 0, count === 1 ? 3 : count).map(name => ({ name, squares: [{ question: 'Who?', answer: 'Me' }, null, null] })) };
  const saved = await page.request.put(`${path}/${gameId}/draft`, { headers, data: { expectedRevision: made.revision, definition: { ...made.definition, startNodeKey: 'board', edges: [], nodes: [{ key: 'board', stages: [{ key: 'main', kind: 'quizboard', prompt: 'Jeopardy', durationMs: null, board }] }] } } });
  expect(saved.ok(), await saved.text()).toBe(true); await page.goto(`${baseURL}/?host=1&edit=${gameId}`); await page.getByRole('tab', { name: 'Scene editor' }).click();
  const heads = page.getByRole('figure', { name: 'Shared screen' }).locator('.qb-category'); await expect(heads).toHaveCount(count); await page.evaluate(() => document.fonts.ready.then(() => undefined)); await page.waitForTimeout(300);
  if (process.env['QUIZ_BOARD_SHOTS']) await page.screenshot({ path: `${process.env['QUIZ_BOARD_SHOTS']}/titles-${count}.png` });
  const found = await heads.evaluateAll(all => all.map(head => {
    const words = head.querySelector('b')!; const range = document.createRange(); range.selectNodeContents(words); const text = range.getBoundingClientRect(); const box = head.getBoundingClientRect();
    return { name: words.textContent, dots: getComputedStyle(words).textOverflow === 'ellipsis', inside: text.left >= box.left && text.right <= box.right && text.top >= box.top - 1 && text.bottom <= box.bottom + 1 };
  }));
  expect(found.map(head => head.name)).toEqual(board.categories.map(category => category.name));
  expect(found.filter(head => head.dots || !head.inside)).toEqual([]);
});
