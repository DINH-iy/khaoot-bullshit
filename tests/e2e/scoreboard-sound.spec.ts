import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

// The owner (15 Dec 2026): a drumroll before a scoreboard, only where the author wants it (here the final one): the
// scoreboard waits until the drumroll has built up, then its rows come in. A scoreboard without it shows at once.
test('a drumroll before the final scoreboard holds it, a scoreboard without one shows at once, the end screen waits for the sound before it', async ({ page, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'The host, the shared screen and a phone side by side.');
  test.setTimeout(120_000);
  await page.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const headers = { 'x-party-request': '1', origin: baseURL! };
  const gameId = randomUUID(); const sessionId = randomUUID();
  const text = JSON.stringify({ title: `Drumroll ${Date.now()}`, room: { eventCues: { finale: 'drumroll', winner: 'tada' } }, scenes: [
    { id: 'q1', type: 'quiz', question: 'Capital of Australia?', answers: ['Canberra', 'Sydney'], correct: 'Canberra', after: { scores: true }, next: 'final' },
    { id: 'final', type: 'scoreboard', title: 'Final scores', music: { mode: 'keep', cues: { scores: 'drumroll' } } }] });
  expect((await page.request.post(`${baseURL}/api/host/games/import`, { headers, data: { gameId, text } })).ok()).toBe(true);
  const games = `${baseURL}/api/host/games`;
  const draft = (await (await page.request.get(`${games}/${gameId}`, { headers })).json()).data;
  const published = await page.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: draft.revision } }); expect(published.ok(), await published.text()).toBe(true);
  expect((await page.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId, commandId: randomUUID() } })).ok()).toBe(true);
  await page.goto(`${baseURL}/?room=${sessionId}`);
  const code = (await page.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  const pass = (await (await page.request.post(`${baseURL}/api/rooms/${sessionId}/display`, { headers, data: {} })).json()).data.token as string;
  const screenContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const phoneContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  try {
    const screen = await screenContext.newPage(); const phone = await phoneContext.newPage();
    // When the drum came and went, and when the screen's sounds started.
    await screen.addInitScript(() => {
      const seen = { sounds: [] as number[], from: 0, to: 0 }; Object.assign(window, { seen });
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args: Parameters<typeof start>) { seen.sounds.push(performance.now()); return start.apply(this, args); };
      const look = () => { const drum = document.querySelector('.score-hold'); if (drum && !seen.from) seen.from = performance.now(); if (!drum && seen.from && !seen.to) seen.to = performance.now(); requestAnimationFrame(look); }; look();
    });
    await screen.goto(`${baseURL}/?room=${sessionId}&display=1#access=${pass}`);
    await screen.mouse.click(5, 5);
    const clear = () => screen.evaluate(() => { Object.assign((window as never as { seen: object }).seen, { sounds: [], from: 0, to: 0 }); });
    // The roll starts once the drum is on the screen, and the drum goes when the roll is done (its crash, 1.55 s on).
    const rolled = async (what: string) => {
      const { sounds, from, to } = await screen.evaluate(() => (window as never as { seen: { sounds: number[]; from: number; to: number } }).seen);
      console.log(`${what}: drum 0, roll ${Math.round(sounds[0]! - from)}, drum gone ${Math.round(to - from)} ms`);
      expect(from).toBeGreaterThan(0); expect(sounds[0]!).toBeGreaterThanOrEqual(from);
      expect(to - sounds[0]!).toBeGreaterThan(1450); expect(to - sounds[0]!).toBeLessThan(2100);
    };
    await phone.goto(`${baseURL}/?code=${code}`);
    await phone.getByLabel('Your name').fill('Rea');
    await phone.getByRole('button', { name: 'Join', exact: true }).click();
    await page.getByRole('button', { name: 'Start the game' }).click();
    await page.getByRole('button', { name: 'Close answers' }).click();
    await page.getByRole('button', { name: 'Reveal results' }).click();
    const hold = screen.locator('.score-hold');
    // The Scoreboard step after the reveal: the game sets no sound for it, so it shows at once.
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(screen.locator('.res .res-title')).toHaveText('Nobody has points yet');
    await expect(hold).toHaveCount(0);
    // The final Scoreboard scene has its own drumroll: the shared screen and the phone wait for it, then the rows come in.
    await clear();
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(hold).toBeVisible();
    await expect(hold).toContainText('And the scores are…');
    await expect(phone.locator('.score-hold')).toBeVisible();
    await expect(screen.locator('.res')).toHaveCount(0);
    await expect(hold).toHaveCount(0, { timeout: 4000 });
    await expect(screen.locator('.res .res-title')).toHaveText('Nobody has points yet');
    await rolled('scoreboard'); await clear();
    // The game ends: the end screen waits for the sound before it, then the podium comes (with the Winner sound).
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(hold).toContainText('And the winner is…');
    await expect(screen.locator('section.finale')).toHaveCount(0);
    await expect(hold).toHaveCount(0, { timeout: 4000 });
    await expect(screen.locator('section.finale')).toBeVisible();
    await rolled('end screen');
  } finally { await screenContext.close(); await phoneContext.close(); }
});
