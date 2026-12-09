import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { closeRoundsByHand, dashedCode } from './helpers.js';

// Question rounds (canvas page 17): Save on tap, the answers laid out by their number, and the quiet head on a phone.
const token = process.env['LOCAL_OWNER_TOKEN'];
const choice = (key: string, labels: string[], correct = 0) => ({ key, kind: 'collect', prompt: `Question ${key}`, durationMs: 60_000,
  input: { kind: 'choice', options: labels.map((label, index) => ({ key: `o${index}`, label })) }, scoring: { kind: 'correct-choice', correctChoiceKey: `o${correct}`, awardMilli: '10000' } });

test('a tap saves the answer and another tap changes it; three answers stand under each other and eight are a list', async ({ browser, page: host, baseURL }) => {
  test.setTimeout(90_000);
  const headers = { 'x-party-request': '1', origin: baseURL! }; const games = `${baseURL}/api/host/games`;
  await host.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(host.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID();
  // A new blank game saves on the tap.
  const created = (await (await host.request.post(games, { headers, data: { gameId, title: 'Tap night', startFrom: null } })).json()).data;
  expect(created.definition.room).toMatchObject({ saveOnTap: true });
  const definition = { ...created.definition, startNodeKey: 'quiz', edges: [], nodes: [{ key: 'quiz', stages: [
    choice('one', ['Red', 'Blue', 'Green', 'Gold'], 1), choice('two', ['Yes', 'No', 'Maybe']), choice('three', ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8'])] }] };
  const draft = await host.request.put(`${games}/${gameId}/draft`, { headers, data: { expectedRevision: created.revision, definition } });
  expect(draft.ok(), await draft.text()).toBe(true);
  expect((await host.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: (await draft.json()).data.revision } })).ok()).toBe(true);
  const roomId = randomUUID();
  expect((await host.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId: roomId, commandId: randomUUID() } })).ok()).toBe(true);
  await host.goto(`${baseURL}/?room=${roomId}`);
  const code = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  await closeRoundsByHand(host);

  const context = await browser.newContext({ viewport: { width: 390, height: 844 } }); const phone = await context.newPage();
  phone.setDefaultTimeout(10_000); host.setDefaultTimeout(10_000);
  try {
    await phone.goto(`${baseURL}/?code=${code}`);
    await phone.getByLabel('Your name').fill('Ada');
    await phone.getByRole('button', { name: 'Join', exact: true }).click();
    await expect(phone.getByRole('heading', { name: `Room ${dashedCode(code)}` })).toBeVisible();
    await host.getByRole('button', { name: 'Start the game' }).click();

    // One quiet line instead of the room bar: which part this is, the game, the time; no Save answer button.
    const head = phone.getByRole('group', { name: 'This round' });
    await expect(head).toContainText('Question 1 of 3 · Tap night');
    await expect(head.getByRole('timer', { name: 'Time left' })).toHaveText(/^0:\d\d left$/);
    // (The room bar is still there for screen readers, but takes no room on the screen.)
    expect((await phone.locator('.room-bar').boundingBox())!.height).toBeLessThanOrEqual(1);
    await expect(phone.getByRole('button', { name: 'Save answer' })).toHaveCount(0);
    const tiles = phone.locator('.q-tiles');
    await expect(tiles).toHaveAttribute('data-columns', '2');
    // The tiles fill the phone: the four of them take more than half of its height.
    expect((await tiles.boundingBox())!.height).toBeGreaterThan(422);

    // A tap is the answer; the others dim and the bar says it can still be changed.
    await phone.getByRole('radio', { name: 'Red', exact: true }).check();
    const saved = phone.getByRole('status').filter({ hasText: 'Your answer is in!' });
    await expect(saved).toContainText('1 of 1 answered · you can still change it');
    await expect(phone.getByRole('radio', { name: 'Red', exact: true })).toBeChecked();
    await expect(host.getByText('1 of 1 answered')).toBeVisible();
    // Another tap changes it, and the phone keeps the changed answer after a reload.
    await phone.getByRole('radio', { name: 'Blue', exact: true }).check();
    await expect(phone.getByRole('radio', { name: 'Blue', exact: true })).toBeChecked();
    await phone.reload();
    await expect(phone.getByRole('radio', { name: 'Blue', exact: true })).toBeChecked();
    await expect(saved).toBeVisible();

    // Closed: the choice stays on the phone but cannot be changed; the answer that counts is the last one (Blue is right).
    await host.getByRole('button', { name: 'Close answers' }).click();
    await expect(phone.getByRole('radio', { name: 'Red', exact: true })).toBeDisabled();
    await expect(saved).not.toContainText('you can still change it');
    await host.getByRole('button', { name: 'Reveal results' }).click();
    await expect(phone.getByText('You earned 10 points this round.')).toBeVisible();

    // Three answers: full width, under each other.
    await host.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(head).toContainText('Question 2 of 3');
    await expect(tiles).toHaveAttribute('data-columns', '1');
    // The host turns Save on tap off in the room: the Save answer button is back for the next answer.
    expect((await host.request.post(`${baseURL}/api/rooms/${roomId}/settings`, { headers, data: { saveOnTap: false } })).ok()).toBe(true);
    await expect(phone.getByRole('button', { name: 'Save answer' })).toBeVisible();
    await phone.getByRole('radio', { name: 'Maybe', exact: true }).check();
    await expect(saved).toHaveCount(0);
    await phone.getByRole('button', { name: 'Save answer' }).click();
    await expect(saved).toBeVisible();
    await expect(phone.getByRole('radio', { name: 'Yes', exact: true })).toBeDisabled();

    // Eight answers the author left on the standard layout: a list.
    await host.getByRole('button', { name: 'Close answers' }).click();
    await host.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(head).toContainText('Question 3 of 3');
    await expect(phone.locator('.q-list').getByRole('radio')).toHaveCount(8);
    await expect(tiles).toHaveCount(0);
    expect(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  } finally { await context.close(); }
});
