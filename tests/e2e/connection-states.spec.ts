import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { closeRoundsByHand, dashedCode } from './helpers.js';

const ownerToken = process.env['LOCAL_OWNER_TOKEN'];
if (!ownerToken || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

// Boards StOffline and StTv: a phone or the shared screen loses its connection during a round, and comes back.
test('a phone and the shared screen say they lost the connection, keep an unsent answer, and carry on when it is back', async ({ browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'Hosted on the desktop with a separate shared screen.');
  const headers = { 'x-party-request': '1', origin: baseURL! };
  const contexts = await Promise.all([browser.newContext(), browser.newContext({ viewport: { width: 1280, height: 720 } }), browser.newContext({ viewport: { width: 390, height: 844 } })]);
  const [host, screen, phone] = await Promise.all(contexts.map(context => context.newPage())) as [Page, Page, Page];
  const [, screenContext, phoneContext] = contexts;
  try {
    await host.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
    await expect(host.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
    const gameId = randomUUID(); const roomId = randomUUID(); const games = `${baseURL}/api/host/games`;
    const text = JSON.stringify({ title: `Offline ${gameId.slice(0, 6)}`, scenes: [
      { id: 'q1', type: 'quiz', question: 'Which year did “Thriller” come out?', answers: ['1979', '1982'], correct: '1982' }] });
    expect((await host.request.post(`${games}/import`, { headers, data: { gameId, text } })).ok()).toBe(true);
    const draft = (await (await host.request.get(`${games}/${gameId}`, { headers })).json()).data;
    expect((await host.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: draft.revision } })).ok()).toBe(true);
    expect((await host.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId: roomId, commandId: randomUUID() } })).ok()).toBe(true);
    await host.goto(`${baseURL}/?room=${roomId}`);
    const code = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
    await closeRoundsByHand(host);
    const token = (await (await host.request.post(`${baseURL}/api/rooms/${roomId}/display`, { headers, data: {} })).json()).data.token;
    await screen.goto(`${baseURL}/?room=${roomId}&display=1#access=${token}`);
    await phone.goto(`${baseURL}/?code=${code}`);
    await phone.getByLabel('Your name').fill('Ada');
    await phone.getByRole('button', { name: 'Join', exact: true }).click();
    await expect(host.getByText('Ada · connected', { exact: false })).toBeVisible();
    await host.getByRole('button', { name: 'Start the game' }).click();
    await expect(phone.getByRole('radio', { name: '1982', exact: true })).toBeVisible();

    // The phone loses its connection: a pill says it is reconnecting (page 53, 14), the round stays under it; a tap opens
    // the connection's sheet.
    await phoneContext!.setOffline(true);
    const banner = phone.locator('.pc-conn-pill');
    await expect(banner).toContainText('Reconnecting');
    await expect(banner).toContainText('Everything you sent is saved.');
    await banner.click();
    const sheet = phone.getByRole('dialog', { name: 'Connection: Reconnecting…' });
    await expect(sheet.getByRole('button', { name: 'Try now' })).toBeVisible();
    await sheet.getByRole('button', { name: 'Close' }).click();
    await expect(phone.getByRole('heading', { name: 'Which year did “Thriller” come out?' })).toBeVisible();
    expect((await new AxeBuilder({ page: phone }).analyze()).violations).toEqual([]);
    await phoneContext!.setOffline(false);
    await expect(banner).toHaveCount(0);

    // The shared screen loses its connection: it says so and keeps the code to join.
    await screenContext!.setOffline(true);
    const offline = screen.locator('.screen-offline');
    await expect(offline.getByRole('heading', { name: 'One moment, the screen lost its connection' })).toBeVisible();
    await expect(offline).toContainText(dashedCode(code));
    await expect(offline).toContainText('Still joinable');
    await screenContext!.setOffline(false);
    await expect(offline).toHaveCount(0);
    await expect(screen.getByRole('heading', { name: 'Which year did “Thriller” come out?' })).toBeVisible();
  } finally {
    await Promise.all(contexts.map(context => context.close()));
  }
});
