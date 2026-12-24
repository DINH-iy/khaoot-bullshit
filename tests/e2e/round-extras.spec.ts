import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { closeRoundsByHand, dashedCode } from './helpers.js';

// Redesign step 4 on a real phone: the Get ready countdown before an answer round (board MPhone_ready) and the
// number round (board QPhone_number). The rules themselves are covered by the server tests (get-ready, number-round).
const token = process.env['LOCAL_OWNER_TOKEN'];

test('a phone counts down Get ready, then guesses a number that the host sees answered', async ({ browser, page: host, baseURL }) => {
  test.setTimeout(90_000);
  const headers = { 'x-party-request': '1', origin: baseURL! }; const games = `${baseURL}/api/host/games`;
  await host.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(host.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID();
  const created = (await (await host.request.post(games, { headers, data: { gameId, title: 'Guess night', startFrom: null } })).json()).data;
  const definition = { ...created.definition, getReadySeconds: 3, startNodeKey: 'q', edges: [], nodes: [{ key: 'q', stages: [{
    key: 'main', kind: 'collect', prompt: 'How tall is the Eiffel Tower?', durationMs: 60_000, input: { kind: 'number', min: 0, max: 1000, step: 10, unit: 'm' },
    scoring: { kind: 'closest-number', answer: 330, awardMilli: '10000' } }] }] };
  const draft = await host.request.put(`${games}/${gameId}/draft`, { headers, data: { expectedRevision: created.revision, definition } });
  expect(draft.ok(), await draft.text()).toBe(true);
  expect((await host.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: (await draft.json()).data.revision } })).ok()).toBe(true);
  const roomId = randomUUID();
  expect((await host.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId: roomId, commandId: randomUUID() } })).ok()).toBe(true);
  await host.goto(`${baseURL}/?room=${roomId}`);
  const code = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  await closeRoundsByHand(host);

  const context = await browser.newContext({ viewport: { width: 390, height: 844 } }); const phone = await context.newPage();
  phone.setDefaultTimeout(10_000);
  try {
    await phone.goto(`${baseURL}/?code=${code}`);
    await phone.getByLabel('Your name').fill('Ada');
    await phone.getByRole('button', { name: 'Join', exact: true }).click();
    await expect(phone.getByRole('heading', { name: `Room ${dashedCode(code)}` })).toBeVisible();
    await host.getByRole('button', { name: 'Start the game' }).click();

    // First the countdown, with no way to answer yet; then the guess.
    await expect(phone.locator('.get-ready.is-phone')).toContainText('Guess the number');
    await expect(phone.locator('.room-grid')).toHaveAttribute('inert', '');
    await expect(phone.locator('.room-grid')).not.toHaveAttribute('inert');
    const guess = phone.getByRole('group', { name: 'Your guess' });
    await expect(guess).toBeVisible();
    await guess.getByRole('button', { name: /^Type your guess/ }).click();
    await guess.getByRole('textbox').fill('330');
    await guess.getByRole('textbox').press('Enter');
    await expect(guess.getByRole('button', { name: /^Type your guess: 330/ })).toBeVisible();
    await phone.getByRole('button', { name: /Save|Submit|Lock in/ }).first().click();
    await expect(host.getByText('1 of 1 answered').first()).toBeVisible();
  } finally { await context.close(); }
});
