import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';

const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

function wav(seconds: number): Buffer {
  const samples = Math.round(44100 * seconds); const data = Buffer.alloc(samples * 2); const header = Buffer.alloc(44);
  header.write('RIFF', 0); header.writeUInt32LE(36 + data.length, 4); header.write('WAVE', 8); header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22); header.writeUInt32LE(44100, 24); header.writeUInt32LE(88200, 28); header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34);
  header.write('data', 36); header.writeUInt32LE(data.length, 40);
  for (let byte = 0; byte < data.length; byte += 2) data.writeInt16LE(Math.round(Math.sin(byte / 2 / 44100 * 440 * 2 * Math.PI) * 8000), byte);
  return Buffer.concat([header, data]);
}

// The owner (15 Dec 2026): the lobby music stayed silent on the test bench. Its host screen is a frame, and a browser lets
// a frame play sound once that frame or the page around it was touched; the music now starts on a touch anywhere on the
// bench (its bar, a phone), not only inside the small host screen.
test('the test bench plays the lobby music after a click anywhere on the bench', async ({ page, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'The bench is a desktop page.');
  test.setTimeout(90_000);
  await page.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const headers = { 'x-party-request': '1', origin: baseURL! };
  const song = (await (await page.request.post(`${baseURL}/api/host/media?name=Lobby song`, { headers: { ...headers, 'content-type': 'application/octet-stream' }, data: wav(20) })).json()).data.id as string;
  const gameId = randomUUID(); const sessionId = randomUUID(); const games = `${baseURL}/api/host/games`;
  const created = (await (await page.request.post(games, { headers, data: { gameId, title: 'Bench music', startFrom: 'timed-quiz' } })).json()).data;
  const saved = await page.request.put(`${games}/${gameId}/draft`, { headers, data: { expectedRevision: created.revision, definition: { ...created.definition, music: { tracks: [{ id: song, kind: 'audio' }] } } } });
  expect((await page.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: (await saved.json()).data.revision } })).ok()).toBe(true);
  expect((await page.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId, commandId: randomUUID() } })).ok()).toBe(true);

  // Chrome's rule, which the test browser does not apply by itself: a frame plays once it or a page around it was touched.
  await page.addInitScript(() => {
    const mark = () => { for (let frame: Window = window; ; frame = frame.parent) { (frame as unknown as { touched: boolean }).touched = true; if (frame === frame.parent) break; } };
    for (const event of ['pointerdown', 'keydown']) document.addEventListener(event, mark, { capture: true });
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
      for (let frame: Window = window; ; frame = frame.parent) { if ((frame as unknown as { touched?: boolean }).touched) return play.call(this); if (frame === frame.parent) break; }
      return Promise.reject(new DOMException('Not allowed', 'NotAllowedError'));
    };
  });
  await page.setViewportSize({ width: 1600, height: 1000 });
  const music = (bench: Page) => bench.frameLocator('iframe[title="Host screen"]').locator(`audio[src$="/api/media/${song}"]`);
  const paused = (bench: Page) => music(bench).evaluate(element => (element as HTMLAudioElement).paused);

  // Nobody touched the bench yet: the browser holds the sound.
  await page.goto(`${baseURL}/?bench=${sessionId}`);
  await expect(music(page)).toHaveCount(1, { timeout: 20_000 });
  await expect.poll(() => paused(page)).toBe(true);
  // A click on the bench's own bar starts it.
  await page.locator('header').first().click({ position: { x: 5, y: 5 } });
  await expect.poll(() => paused(page)).toBe(false);

  // Opened again: a click on one of the bench's phones starts it as well.
  await page.reload();
  await expect(music(page)).toHaveCount(1, { timeout: 20_000 });
  await expect.poll(() => paused(page)).toBe(true);
  await page.frameLocator('iframe[name="party-seat-1"]').locator('body').click({ position: { x: 20, y: 300 } });
  await expect.poll(() => paused(page), { timeout: 5000 }).toBe(false);
});

test('wheel scene keeps its wheel after closing and plays an uploaded win cue on the bench and shared screen', async ({page, browser, baseURL}) => {
  test.skip(test.info().project.name !== 'desktop-chrome');
  test.setTimeout(80000);
  await page.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const headers = { 'x-party-request': '1', origin: baseURL! };
  const upload = await page.request.post(`${baseURL}/api/host/media?name=Applause.wav`, {
    headers: { ...headers, 'content-type': 'application/octet-stream' }, data: wav(1.75),
  });
  const song = (await upload.json()).data.id;
  const gameId = randomUUID(); const sessionId = randomUUID(); const games = `${baseURL}/api/host/games`;
  const text = JSON.stringify({ title: 'Wheel test', wheels: [{ title: 'Rad', entries: ['A', 'B', 'C'], spinSeconds: 2 }],
    room: { eventCues: { wheelWin: {kind: 'media', label: 'Applause', id: song} } },
    scenes: [{ id: 'start', type: 'info', title: 'Rad van fortuin!', text: 'Wie moet er drinken?', spin: 'Rad', auto: false }] });
  expect((await page.request.post(`${games}/import`, {headers, data: {gameId, text}})).ok()).toBe(true);
  const draft = (await (await page.request.get(`${games}/${gameId}`, {headers})).json()).data;
  expect(draft.definition.room.eventCues.wheelWin.id).toBe(song);
  expect((await page.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: draft.revision } })).ok()).toBe(true);
  expect((await page.request.post(`${baseURL}/api/host/rooms`, { headers, data: {gameId, sessionId, commandId: randomUUID()} })).ok()).toBe(true);
  const observe = (id: string) => {
    // A new HTML player started by the landing timer may be denied in a frame.
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (this.src.endsWith(id)) return Promise.reject(new DOMException('Blocked', 'NotAllowedError'));
      return play.call(this);
    };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.context instanceof AudioContext && this.buffer?.duration === 1.75) performance.mark('win-playing');
      return start.apply(this, args);
    };
  };
  await page.addInitScript(observe, song);
  await page.setViewportSize({width:1600,height:1000});
  await page.goto(`${baseURL}/?bench=${sessionId}`);
  const host = page.frameLocator('iframe[title="Host screen"]');
  await host.getByRole('button',{name:'Start the game'}).click({timeout:15000});
  const wheel = host.locator('.room-wheel-still');
  await expect(wheel).toBeVisible();
  await host.getByRole('button',{name:'Spin the wheel'}).click();
  await expect(host.locator('.wheel-result.shown')).toBeVisible();
  const count = () => performance.getEntriesByName('win-playing').length;
  await expect.poll(() => host.locator('body').evaluate(count)).toBe(1);
  await host.getByRole('button',{name:'Close the wheel'}).click();
  await expect(wheel).toBeVisible();
  const display = (await (await page.request.post(`${baseURL}/api/rooms/${sessionId}/display`, {headers,data:{}})).json()).data.token;
  const screen = await browser.newPage({ reducedMotion:'no-preference' });
  await screen.addInitScript(observe, song);
  await screen.goto(`${baseURL}/?room=${sessionId}&display=1#access=${display}`);
  await screen.locator('.room-display').first().waitFor();
  await screen.mouse.click(12,12);
  await expect(screen.locator('.room-wheel-still')).toBeVisible();
  await host.getByRole('button',{name:'Spin again'}).click();
  await expect(screen.locator('.wheel-result.shown')).toBeVisible();
  await expect.poll(() => screen.evaluate(count)).toBe(1);
  expect(await host.locator('body').evaluate(count)).toBe(1);
  await screen.close();
});
