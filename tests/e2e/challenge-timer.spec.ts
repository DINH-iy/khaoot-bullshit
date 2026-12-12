import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { closeRoundsByHand, hostTools, openHostTool } from './helpers.js';

const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

test('a challenge shows its clock on the shared screen and phones, also once the host gives it time or adds some', async ({ page: host, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'The shared screen and phone are separate contexts.');
  test.setTimeout(60_000);
  await host.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(host.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID(); const roomId = randomUUID();
  const games = `${baseURL}/api/host/games`; const headers = { 'x-party-request': '1', origin: baseURL! };
  const text = JSON.stringify({ title: `Challenge clock ${Date.now()}`, scenes: [
    { id: 'wrap', type: 'challenge', question: 'Wrap a present with one hand!', maxPoints: 3 }, { id: 'timed', type: 'challenge', question: 'Sing a song!', maxPoints: 3, seconds: 60 }] });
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

    // No timer yet: the phone says so, the shared screen shows no clock.
    await expect(phone.getByText('No timer')).toBeVisible();
    await expect(screen.getByRole('timer')).toHaveCount(0);

    // The host gives it 45 seconds: the clock appears everywhere.
    await openHostTool(host, 'Set the time');
    const pop = host.getByRole('dialog', { name: 'Time left' });
    await pop.getByLabel('Seconds').fill('45');
    await pop.getByRole('button', { name: 'Set', exact: true }).click();
    await expect(hostTools(host).getByRole('timer')).toHaveText(/0:4\d/);
    await expect(screen.getByRole('timer').first()).toBeVisible();
    await expect(phone.getByRole('timer')).toHaveText(/0:4\d left/);
    await expect(phone.getByText('No timer')).toHaveCount(0);

    // Adding time keeps it there.
    await hostTools(host).getByRole('button', { name: /^\+/ }).first().click();
    await expect(screen.getByRole('timer').first()).toBeVisible();
    await expect(phone.getByRole('timer')).toHaveText(/left/);

    // A challenge with its own time shows it from the start; adding time keeps it on the shared screen.
    await host.getByRole('button', { name: 'Close answers' }).click();
    await host.getByRole('button', { name: 'Next', exact: true }).or(host.getByRole('button', { name: 'Reveal results' })).first().click();
    const next = host.getByRole('button', { name: 'Next', exact: true });
    if (!(await phone.getByText('Sing a song!').first().isVisible())) await next.click();
    await expect(phone.getByText('Sing a song!').first()).toBeVisible();
    await expect(phone.getByRole('timer')).toHaveText(/0:[56]\d left/);
    await expect(screen.getByRole('timer').first()).toBeVisible();
    await hostTools(host).getByRole('button', { name: /^\+/ }).first().click();
    await expect(phone.getByRole('timer')).toHaveText(/1:\d\d left/);
    await expect(screen.getByRole('timer').first()).toBeVisible();
  } finally {
    await screenContext.close(); await phoneContext.close();
  }
});

test('a challenge clock the host starts waits for Start the clock, then shows big on the shared screen', async ({ page: host, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'The shared screen and phone are separate contexts.');
  test.setTimeout(60_000);
  await host.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(host.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID(); const roomId = randomUUID();
  const games = `${baseURL}/api/host/games`; const headers = { 'x-party-request': '1', origin: baseURL! };
  const text = JSON.stringify({ title: `Host clock ${Date.now()}`, scenes: [{ id: 'sing', type: 'challenge', question: 'Sing a song!', maxPoints: 3, seconds: 60, clockStart: 'host' }] });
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

    // Waiting: the shared screen shows the time it will start with, everyone hears the host starts it.
    await expect(screen.locator('.challenge-clock[data-waiting]')).toHaveText(/1:00/);
    await expect(phone.getByText('The clock starts when the host says go')).toBeVisible();
    await screen.screenshot({ path: test.info().outputPath('screen-waiting.png') });
    await host.getByRole('button', { name: /Start the clock · 1:00/ }).click();

    // Running: big on the shared screen, the waiting line gone.
    await expect(screen.locator('.challenge-clock:not([data-waiting])')).toHaveText(/0:[56]\d/);
    await expect(phone.getByText('The clock starts when the host says go')).toHaveCount(0);
    await expect(phone.getByRole('timer')).toHaveText(/left/);
    await screen.screenshot({ path: test.info().outputPath('screen-running.png') });
  } finally {
    await screenContext.close(); await phoneContext.close();
  }
});
