import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

// The owner (15 Dec 2026): “Question 4 of 12” on the shared screen when the game asks for it (questions only), and the
// room code in a corner of the shared screen when the host turns it on.
test('the shared screen counts the questions and, when the host turns it on, keeps the room code in a corner', async ({ page, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'The host and the shared screen side by side.');
  test.setTimeout(120_000);
  await page.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const headers = { 'x-party-request': '1', origin: baseURL! };
  const gameId = randomUUID(); const sessionId = randomUUID();
  const text = JSON.stringify({ title: `Counter ${Date.now()}`, questionCounter: true, scenes: [
    { id: 'hi', type: 'intro', title: 'Welcome' },
    { id: 'q1', type: 'quiz', question: 'Capital of Australia?', answers: ['Canberra', 'Sydney'], correct: 'Canberra' },
    { id: 'q2', type: 'quiz', question: 'Capital of Canada?', answers: ['Ottawa', 'Toronto'], correct: 'Ottawa' }] });
  const imported = await page.request.post(`${baseURL}/api/host/games/import`, { headers, data: { gameId, text } }); expect(imported.ok(), await imported.text()).toBe(true);
  const games = `${baseURL}/api/host/games`;
  const draft = (await (await page.request.get(`${games}/${gameId}`, { headers })).json()).data;
  expect(draft.definition.questionCounter).toBe(true);
  expect((await page.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: draft.revision } })).ok()).toBe(true);
  expect((await page.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId, commandId: randomUUID() } })).ok()).toBe(true);
  await page.goto(`${baseURL}/?room=${sessionId}`);
  const code = (await page.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5);
  const pass = (await (await page.request.post(`${baseURL}/api/rooms/${sessionId}/display`, { headers, data: {} })).json()).data.token as string;
  const screenContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  try {
    const screen = await screenContext.newPage();
    await screen.goto(`${baseURL}/?room=${sessionId}&display=1#access=${pass}`);
    const counter = screen.locator('.q-count'); const corner = screen.locator('.code-corner');
    await page.getByRole('button', { name: 'Start the game' }).click();
    // The intro is not a question: no counter, and the code stays off until the host turns it on.
    await expect(screen.getByText('Welcome').first()).toBeVisible();
    await expect(counter).toHaveCount(0); await expect(corner).toHaveCount(0);
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(counter).toContainText('Question 1 of 2');
    await expect(counter).toContainText('1 / 2');
    expect((await page.request.post(`${baseURL}/api/rooms/${sessionId}/settings`, { headers, data: { codeOnScreen: true } })).ok()).toBe(true);
    await expect(corner).toContainText(code);
    await screen.screenshot({ path: '/private/tmp/claude-501/-Users-dinnyvanhuizen-Projects-khaoot-bullshit/39ec3ebf-b0b5-4b93-be63-4aaa6b03ace0/scratchpad/counter-code.png' });
  } finally { await screenContext.close(); }
});
