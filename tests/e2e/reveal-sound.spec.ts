import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

// The owner (26 Dec 2026): with Applause at the reveal, the room heard clapping for seconds before a map's result came.
// The result shows at once, and the clapping starts when it stands.
test('applause at the reveal starts once a map’s result is on the screen, and holds nothing back', async ({ page, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'The host and the shared screen side by side.');
  test.setTimeout(90_000);
  await page.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const headers = { 'x-party-request': '1', origin: baseURL! }; const gameId = randomUUID(); const sessionId = randomUUID(); const games = `${baseURL}/api/host/games`;
  const text = JSON.stringify({ title: `Applause ${Date.now()}`, room: { eventCues: { reveal: 'applause', end: 'off' } }, scenes: [
    { id: 'm', type: 'minigame', game: 'where-in-the-world', question: 'Where is this?', seconds: 60, points: [10, 6, 3], settings: { answer: { kind: 'spot', at: { lat: 48.8566, lon: 2.3522 }, name: 'Paris' } } }] });
  expect((await page.request.post(`${games}/import`, { headers, data: { gameId, text } })).ok()).toBe(true);
  const draft = (await (await page.request.get(`${games}/${gameId}`, { headers })).json()).data;
  const published = await page.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: draft.revision } }); expect(published.ok(), await published.text()).toBe(true);
  expect((await page.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId, commandId: randomUUID() } })).ok()).toBe(true);
  await page.goto(`${baseURL}/?room=${sessionId}`);
  const pass = (await (await page.request.post(`${baseURL}/api/rooms/${sessionId}/display`, { headers, data: {} })).json()).data.token as string;
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  try {
    const screen = await context.newPage();
    // Every sound the screen starts, and the moment the result and its map stand.
    await screen.addInitScript(() => {
      const seen = { sounds: [] as number[], shown: 0, revealed: 0 }; Object.assign(window, { seen });
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args: Parameters<typeof start>) { seen.sounds.push(performance.now()); return start.apply(this, args); };
      const look = () => { if (!seen.shown && document.querySelector('.geo-reveal .geo-map:not([data-coming])')) seen.shown = performance.now(); requestAnimationFrame(look); }; look();
    });
    await screen.goto(`${baseURL}/?room=${sessionId}&display=1#access=${pass}`);
    await screen.mouse.click(5, 5);
    await page.getByRole('button', { name: 'Start the game' }).click();
    await page.getByRole('button', { name: 'Start now' }).click();
    await page.getByRole('button', { name: 'Close answers' }).click({ timeout: 15_000 });
    const reveal = page.getByRole('button', { name: 'Reveal results' }); await expect(reveal).toBeEnabled(); await screen.waitForTimeout(1500);
    const from = await screen.evaluate(() => { const { seen } = window as never as { seen: { sounds: number[] } }; seen.sounds.length = 0; return performance.now(); });
    await reveal.click();
    await expect.poll(() => screen.evaluate(() => (window as never as { seen: { sounds: number[] } }).seen.sounds.length), { timeout: 10_000 }).toBeGreaterThan(0);
    const seen = await screen.evaluate(() => (window as never as { seen: { sounds: number[]; shown: number } }).seen);
    test.info().annotations.push({ type: 'ms after Reveal', description: `result ${Math.round(seen.shown - from)}, sound ${Math.round(seen.sounds[0]! - from)}` });
    console.log(`ms after Reveal: result ${Math.round(seen.shown - from)}, sound ${Math.round(seen.sounds[0]! - from)}`);
    expect(seen.shown).toBeGreaterThan(0); expect(seen.sounds[0]!).toBeGreaterThanOrEqual(seen.shown);
    expect(seen.sounds[0]! - seen.shown).toBeLessThan(600);
  } finally { await context.close(); }
});
