import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

const headersFor = (baseURL: string) => ({ 'x-party-request': '1', origin: baseURL });

// The owner (26 Dec 2026): every sound belongs to a screen and starts when that screen is there, also on the way from one scene to the next.
test('the sound of a scene that starts waits until the way to it is over', async ({ page, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'The host and the shared screen side by side.'); test.setTimeout(90_000);
  await page.goto(`${baseURL}/?host=1#owner=${token}`); await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const headers = headersFor(baseURL!); const gameId = randomUUID(); const sessionId = randomUUID(); const games = `${baseURL}/api/host/games`;
  const text = JSON.stringify({ title: `Start sound ${Date.now()}`, look: { nextScene: { use: 'bus', speed: 'slow' } }, room: { eventCues: { open: 'applause', tick: 'off', end: 'off' } }, scenes: [
    { id: 'a', type: 'quiz', question: 'First?', answers: ['Yes', 'No'], correct: 'Yes', seconds: 60 }] });
  expect((await page.request.post(`${games}/import`, { headers, data: { gameId, text } })).ok()).toBe(true);
  const draft = (await (await page.request.get(`${games}/${gameId}`, { headers })).json()).data;
  expect((await page.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: draft.revision } })).ok()).toBe(true);
  expect((await page.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId, commandId: randomUUID() } })).ok()).toBe(true);
  await page.goto(`${baseURL}/?room=${sessionId}`);
  const pass = (await (await page.request.post(`${baseURL}/api/rooms/${sessionId}/display`, { headers, data: {} })).json()).data.token as string;
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: 'no-preference' });
  try {
    const screen = await context.newPage();
    await screen.addInitScript(() => {
      const seen = { sounds: [] as { at: number; onTheWay: boolean }[], way: 0, there: 0 }; Object.assign(window, { seen });
      const start = AudioBufferSourceNode.prototype.start; const way = () => Boolean(document.querySelector('.ns-layer'));
      AudioBufferSourceNode.prototype.start = function (...args: Parameters<typeof start>) { seen.sounds.push({ at: performance.now(), onTheWay: way() }); return start.apply(this, args); };
      const look = () => { if (way() && !seen.way) seen.way = performance.now(); if (!way() && seen.way && !seen.there) seen.there = performance.now(); requestAnimationFrame(look); }; look();
    });
    await screen.goto(`${baseURL}/?room=${sessionId}&display=1#access=${pass}`); await screen.mouse.click(5, 5);
    await page.getByRole('button', { name: 'Start the game' }).click();
    type Seen = { sounds: { at: number; onTheWay: boolean }[]; way: number; there: number }; const read = () => screen.evaluate(() => (window as never as { seen: Seen }).seen);
    await expect.poll(async () => (await read()).sounds.length, { timeout: 10_000 }).toBeGreaterThan(0);
    const seen = await read(); console.log(`way to the scene 0, scene there ${Math.round(seen.there - seen.way)}, sound ${Math.round(seen.sounds[0]!.at - seen.way)} ms`);
    expect(seen.way).toBeGreaterThan(0); expect(seen.sounds.some(sound => sound.onTheWay)).toBe(false); expect(seen.sounds[0]!.at - seen.there).toBeLessThan(600);
  } finally { await context.close(); }
});

// The owner (26 Dec 2026): Reveal under a drawing scene with one card at a time crashed the editor.
test('the editor shows the reveal of a drawing round one card at a time', async ({ page, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'The editor on a desktop.');
  const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
  await page.goto(`${baseURL}/?host=1#owner=${token}`); await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  await page.setViewportSize({ width: 1700, height: 1100 }); const gameId = randomUUID();
  const text = JSON.stringify({ title: `Cards ${Date.now()}`, scenes: [{ id: 'd', type: 'drawing', question: 'Teken het karakter.', seconds: 60, resultCards: 'manual' }] });
  const made = await page.request.post(`${baseURL}/api/host/games/import`, { headers: headersFor(baseURL!), data: { gameId, text } }); expect(made.ok(), await made.text()).toBe(true);
  await page.goto(`${baseURL}/?edit=${gameId}&view=scene`);
  await page.getByRole('button', { name: 'Drawings', exact: true }).click();
  const canvas = page.getByRole('figure', { name: 'Shared screen' }); await expect(canvas.locator('.canvas-cards .so-card')).toBeVisible(); await expect(canvas.locator('.canvas-cards .canvas-sample-doodle')).toBeVisible();
  if (process.env['REVEAL_SHOT']) await page.screenshot({ path: process.env['REVEAL_SHOT'] });
  expect(errors).toEqual([]);
});
