import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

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

// The owner's review (13 Dec 2026): the lobby music starts without hunting for a button, switching it off fades it out,
// and a new volume glides there instead of jumping.
test('the lobby music starts on the first touch, fades out when switched off and glides to a new volume', async ({ page, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'The host and the shared screen open side by side.');
  test.setTimeout(60_000);
  await page.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const headers = { 'x-party-request': '1', origin: baseURL! };
  const song = (await (await page.request.post(`${baseURL}/api/host/media?name=Lobby song`, { headers: { ...headers, 'content-type': 'application/octet-stream' }, data: wav(20) })).json()).data.id as string;
  const gameId = randomUUID(); const sessionId = randomUUID(); const games = `${baseURL}/api/host/games`;
  const created = (await (await page.request.post(games, { headers, data: { gameId, title: 'Lobby music', startFrom: 'timed-quiz' } })).json()).data;
  const definition = { ...created.definition, music: { tracks: [{ id: song, kind: 'audio' }] } };
  const saved = await page.request.put(`${games}/${gameId}/draft`, { headers, data: { expectedRevision: created.revision, definition } });
  expect(saved.ok()).toBe(true);
  expect((await page.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: (await saved.json()).data.revision } })).ok()).toBe(true);
  expect((await page.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId, commandId: randomUUID() } })).ok()).toBe(true);
  await page.goto(`${baseURL}/?room=${sessionId}`);
  const pass = (await (await page.request.post(`${baseURL}/api/rooms/${sessionId}/display`, { headers, data: {} })).json()).data.token as string;
  const settings = (values: object) => page.request.post(`${baseURL}/api/rooms/${sessionId}/settings`, { headers, data: values });

  const screenContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  try {
    const screen = await screenContext.newPage();
    // As a fresh tab of a real browser: no sound until someone touched the page (Playwright's own page counts as touched).
    await screen.addInitScript(() => {
      let touched = false;
      for (const event of ['pointerdown', 'keydown']) document.addEventListener(event, () => { touched = true; }, { capture: true });
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) { return touched ? play.call(this) : Promise.reject(new DOMException('Not allowed', 'NotAllowedError')); };
    });
    await screen.goto(`${baseURL}/?room=${sessionId}&display=1#access=${pass}`);
    const audio = screen.locator(`audio[src="/api/media/${song}"]`);
    const state = () => audio.evaluate(element => { const a = element as HTMLAudioElement; return { paused: a.paused, volume: Math.round(a.volume * 100) }; });
    await expect(audio).toHaveCount(1);
    // Blocked until someone touches the screen: then it starts by itself, wherever the tap was (not only on Start music).
    await expect(screen.getByRole('button', { name: 'Start the music' })).toBeVisible();
    // While the browser holds the song, the host's clock stays at the start and says why (owner, 14 Dec 2026: it ran
    // 0 → 1 and jumped back to 0, again and again).
    await page.getByRole('listitem').filter({ hasText: /^Music (plays|is off)/ }).getByRole('button', { name: 'Change' }).click();
    await expect(page.locator('.host-music-panel').getByRole('status')).toHaveText('The browser holds the sound until someone clicks on the shared screen.');
    const heldBar = page.locator('.host-music-panel').getByRole('slider', { name: 'Track position' });
    for (let sample = 0; sample < 8; sample++) { expect(Number(await heldBar.inputValue())).toBeLessThan(0.2); await page.waitForTimeout(200); }
    await page.keyboard.press('Escape');
    await screen.mouse.click(40, 360);
    await expect.poll(async () => (await state()).paused).toBe(false);
    await expect(screen.getByRole('button', { name: 'Start the music' })).toHaveCount(0);
    await expect.poll(async () => (await state()).volume).toBeGreaterThan(50);

    // The host's position slider moves on smoothly between the screen's reports (about once a second), not in jumps.
    await page.getByRole('listitem').filter({ hasText: /^Music (plays|is off)/ }).getByRole('button', { name: 'Change' }).click();
    const bar = page.locator('.host-music-panel').getByRole('slider', { name: 'Track position' });
    await expect(bar).toBeVisible();
    const seen = new Set<string>();
    for (let sample = 0; sample < 10; sample++) { seen.add(await bar.inputValue()); await page.waitForTimeout(100); }
    expect(seen.size, `positions seen: ${[...seen].join(', ')}`).toBeGreaterThanOrEqual(5);

    // A new volume glides there: in between on the way.
    const levels: number[] = [];
    expect((await settings({ musicVolume: 10 })).ok()).toBe(true);
    await expect.poll(async () => { const { volume } = await state(); levels.push(volume); return volume; }, { intervals: [20] }).toBeLessThanOrEqual(12);
    expect(levels.some(level => level > 15 && level < 60), `volumes seen: ${levels.join(', ')}`).toBe(true);

    // Switched off: it fades out, then pauses (it is not cut off).
    expect((await settings({ musicVolume: 80 })).ok()).toBe(true);
    await expect.poll(async () => (await state()).volume).toBeGreaterThan(70);
    const fading: { paused: boolean; volume: number }[] = [];
    expect((await settings({ music: false })).ok()).toBe(true);
    await expect.poll(async () => { const now = await state(); fading.push(now); return now.paused; }, { intervals: [20] }).toBe(true);
    expect(fading.some(now => !now.paused && now.volume > 5 && now.volume < 70), `while fading: ${JSON.stringify(fading)}`).toBe(true);
    // On again: back in from silence.
    expect((await settings({ music: true })).ok()).toBe(true);
    await expect.poll(async () => (await state()).paused).toBe(false);
    await expect.poll(async () => (await state()).volume).toBeGreaterThan(70);
  } finally {
    await screenContext.close();
  }
});
