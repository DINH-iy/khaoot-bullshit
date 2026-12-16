import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { closeRoundsByHand } from './helpers.js';

const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

test('a Round scene introduces its round on every screen and moves on by itself; the final round waits for the host', async ({ page: host, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'The shared screen and phone are separate contexts.');
  test.setTimeout(60_000);
  await host.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(host.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID(); const roomId = randomUUID();
  const games = `${baseURL}/api/host/games`; const headers = { 'x-party-request': '1', origin: baseURL! };
  const text = JSON.stringify({ title: `Rounds ${Date.now()}`, scenes: [
    { id: 'r1', type: 'round', name: 'Music', text: 'Sing along', seconds: 3 },
    { id: 'q1', type: 'quiz', question: 'Who sang Hello?', answers: ['Adele', 'Abba'], correct: 'Adele', seconds: 30 },
    { id: 'r2', type: 'round', final: true, text: 'Last chance', auto: false },
    { id: 'q2', type: 'quiz', question: 'Capital of France?', answers: ['Paris', 'Lyon'], correct: 'Paris', seconds: 30 }] });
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

    // Round 1 · Music: the round graphic is the scene on every screen.
    for (const page of [screen, phone]) {
      await expect(page.locator('.round-intro').getByRole('heading', { name: 'Round 1' })).toBeVisible();
      await expect(page.locator('.round-intro')).toContainText('Music'); await expect(page.locator('.round-intro')).toContainText('Sing along');
    }
    await screen.screenshot({ path: test.info().outputPath('screen-round.png') });
    await phone.screenshot({ path: test.info().outputPath('phone-round.png') });
    await host.screenshot({ path: test.info().outputPath('host-round.png') });
    // It moves on by itself; the question plays in round 1.
    await expect(phone.getByRole('radio', { name: 'Adele' })).toBeVisible({ timeout: 10_000 });
    await expect(screen.getByText(/Round 1 ·/).first()).toBeVisible();

    // The final round: "The final round" instead of a number, and it waits for the host.
    await host.getByRole('button', { name: 'Close answers' }).click();
    await host.getByRole('button', { name: 'Reveal results' }).click();
    await host.getByRole('button', { name: 'Next', exact: true }).click();
    for (const page of [screen, phone]) await expect(page.locator('.round-intro').getByRole('heading', { name: 'The final round' })).toBeVisible();
    await screen.screenshot({ path: test.info().outputPath('screen-final.png') });
    await phone.waitForTimeout(6000);
    await expect(phone.locator('.round-intro')).toBeVisible();
    await host.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(phone.getByRole('radio', { name: 'Paris' })).toBeVisible();
    // Its scenes say so in their label.
    await expect(screen.getByText('Final round', { exact: true }).first()).toBeVisible();
  } finally {
    await screenContext.close(); await phoneContext.close();
  }
});

test('the editor adds a Round scene with its own settings, and shows its round graphic on the canvas and the phone', async ({ page, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'Desktop editor.');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID(); const headers = { 'x-party-request': '1', origin: baseURL! };
  const text = JSON.stringify({ title: `Rounds editor ${Date.now()}`, scenes: [
    { id: 'r1', type: 'round', name: 'Music' },
    { id: 'q1', type: 'quiz', question: 'Who sang Hello?', answers: ['Adele', 'Abba'], correct: 'Adele' }] });
  expect((await page.request.post(`${baseURL}/api/host/games/import`, { headers, data: { gameId, text } })).ok()).toBe(true);
  await page.goto(`${baseURL}/?edit=${gameId}&view=scene`);
  const round = page.getByRole('region', { name: 'Round' }).or(page.locator('section[aria-label="Round"]'));
  // The panel's field and the one on the graphic itself (edited in place) show the same name.
  await expect(page.getByLabel('Round name (optional)')).toHaveCount(2);
  for (const field of await page.getByLabel('Round name (optional)').all()) await expect(field).toHaveValue('Music');
  // Its own tabs: Round, Design, Moving on (owner, 13 Dec 2026).
  await expect.poll(() => page.getByRole('tablist', { name: 'Settings for this scene' }).getByRole('tab').evaluateAll(tabs => tabs.map(tab => tab.getAttribute('aria-label')))).toEqual(['Round', 'Design', 'Moving on', 'Music', 'Notes']);
  const shows = page.getByRole('group', { name: 'The graphic shows' });
  await expect(shows.getByRole('button', { name: 'Round number' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.tv-screen .round-intro')).toContainText('Music');
  await page.screenshot({ path: test.info().outputPath('editor-round.png') });
  await page.getByRole('button', { name: 'Phone', exact: true }).click();
  await expect(page.locator('.phone-screen .round-intro')).toContainText('Music');
  await page.locator('.phone-screen').screenshot({ path: test.info().outputPath('editor-round-phone.png') });
  await page.getByRole('button', { name: 'Shared screen', exact: true }).click();
  // The final round: the graphic says so.
  await shows.getByRole('button', { name: 'The final round' }).click();
  await expect(page.locator('.tv-screen .round-intro')).toContainText('The final round');
  // Back to the number: the choice never greys out or unticks anything else.
  await shows.getByRole('button', { name: 'Round number' }).click();
  await expect(page.locator('.tv-screen .round-intro')).not.toContainText('The final round');
  await shows.getByRole('button', { name: 'The final round' }).click();
  // The round chip on the round's scenes: on unless the author switches it off (owner, 14 Dec 2026).
  const chip = page.getByRole('switch', { name: 'Show the round chip' });
  await expect(chip).toHaveAttribute('aria-checked', 'true');
  await chip.click();
  await expect(chip).toHaveAttribute('aria-checked', 'false');
  await expect(page.getByText('The scenes of this round show their own label without the round.')).toBeVisible();
  const sceneTabs = page.getByRole('tablist', { name: 'Settings for this scene' });
  await sceneTabs.getByRole('tab', { name: 'Design' }).click();
  await expect(page.getByRole('group', { name: 'Look' }).getByRole('button', { name: 'Round graphic' })).toHaveAttribute('aria-pressed', 'true');
  await sceneTabs.getByRole('tab', { name: 'Moving on' }).click();
  await expect(page.getByRole('group', { name: 'Moves on' })).toBeVisible();
  await sceneTabs.getByRole('tab', { name: 'Round' }).click();
  await round.first().screenshot({ path: test.info().outputPath('editor-round-panel.png') });
  await page.getByRole('tab', { name: 'Flow' }).click();
  await expect(page.locator('.scene-card').filter({ hasText: 'Final round' })).toHaveCount(1);
  await page.screenshot({ path: test.info().outputPath('flow-round.png') });
});
