import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { closeRoundsByHand } from './helpers.js';

const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

test('a scene that starts a new round shows the round card on every screen, the host can skip it, and the round leads the label', async ({ page: host, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'The shared screen and phone are separate contexts.');
  test.setTimeout(60_000);
  await host.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(host.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID(); const roomId = randomUUID();
  const games = `${baseURL}/api/host/games`; const headers = { 'x-party-request': '1', origin: baseURL! };
  const text = JSON.stringify({ title: `Rounds ${Date.now()}`, scenes: [
    { id: 'hi', type: 'cutscene', title: 'Welcome', text: 'Here we go' },
    { id: 'q1', type: 'quiz', question: 'Who sang Hello?', answers: ['Adele', 'Abba'], correct: 'Adele', seconds: 30, newRound: 'Music' }] });
  expect((await host.request.post(`${games}/import`, { headers, data: { gameId, text } })).ok()).toBe(true);
  const draft = (await (await host.request.get(`${games}/${gameId}`, { headers })).json()).data;
  expect((await host.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: draft.revision } })).ok()).toBe(true);
  expect((await host.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId: roomId, commandId: randomUUID() } })).ok()).toBe(true);
  await host.goto(`${baseURL}/?room=${roomId}`);
  const code = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  await closeRoundsByHand(host);

  const screenContext = await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' });
  const phoneContext = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  try {
    const screen = await screenContext.newPage(); const phone = await phoneContext.newPage();
    const display = (await (await host.request.post(`${baseURL}/api/rooms/${roomId}/display`, { headers, data: {} })).json()).data.token;
    await screen.goto(`${baseURL}/?room=${roomId}&display=1#access=${display}`);
    await phone.goto(`${baseURL}/?code=${code}`);
    await phone.getByLabel('Your name').fill('Ada');
    await phone.getByRole('button', { name: 'Join', exact: true }).click();
    await expect(host.getByText('Ada · connected', { exact: false })).toBeVisible();
    await host.getByRole('button', { name: 'Start the game' }).click();
    await expect(screen.getByText('Here we go')).toBeVisible();

    // The round's scene: Round 1 · Music on every screen first.
    await host.getByRole('button', { name: 'Next', exact: true }).click();
    const card = (page: typeof host) => page.getByRole('status', { name: 'Round 1 · Music' });
    await expect(card(screen)).toBeVisible(); await expect(card(phone)).toBeVisible();
    await screen.screenshot({ path: test.info().outputPath('screen-card.png') });
    await phone.screenshot({ path: test.info().outputPath('phone-card.png') });
    await host.screenshot({ path: test.info().outputPath('host-card.png') });

    // The host skips it: gone everywhere; the round leads the round's label.
    await host.getByRole('button', { name: 'Skip the round card' }).click();
    await expect(card(screen)).toHaveCount(0); await expect(card(phone)).toHaveCount(0);
    await expect(screen.getByText(/Round 1 ·/).first()).toBeVisible();
    await expect(phone.getByText(/Round 1 ·/).first()).toBeVisible();
    await expect(phone.getByRole('radio', { name: 'Adele' })).toBeVisible();
    await screen.screenshot({ path: test.info().outputPath('screen-round.png') });
  } finally {
    await screenContext.close(); await phoneContext.close();
  }
});

test('the editor marks a scene that starts a new round: its setting and a flag on its flow card', async ({ page, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'Desktop editor.');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID(); const headers = { 'x-party-request': '1', origin: baseURL! };
  const text = JSON.stringify({ title: `Rounds editor ${Date.now()}`, scenes: [
    { id: 'q1', type: 'quiz', question: 'Who sang Hello?', answers: ['Adele', 'Abba'], correct: 'Adele', newRound: 'Music' },
    { id: 'q2', type: 'quiz', question: 'Capital of France?', answers: ['Paris', 'Lyon'], correct: 'Paris' }] });
  expect((await page.request.post(`${baseURL}/api/host/games/import`, { headers, data: { gameId, text } })).ok()).toBe(true);
  await page.goto(`${baseURL}/?edit=${gameId}&view=scene`);
  await expect(page.getByRole('checkbox', { name: 'Starts a new round' })).toBeChecked();
  await expect(page.getByLabel('Round name (optional)')).toHaveValue('Music');
  await page.locator('.scene-props').screenshot({ path: test.info().outputPath('editor-round.png') });
  await page.getByRole('tab', { name: 'Flow' }).click();
  await expect(page.locator('.scene-card .card-round')).toHaveCount(1);
  await page.screenshot({ path: test.info().outputPath('flow-round.png') });
});
