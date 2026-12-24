import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { closeRoundsByHand } from './helpers.js';

const ownerToken = process.env['LOCAL_OWNER_TOKEN'];
if (!ownerToken || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

/** A quiet WAV of `seconds` (8 kHz mono). */
function quietWav(seconds: number): Buffer {
  const rate = 8000; const samples = rate * seconds; const buffer = Buffer.alloc(44 + samples * 2);
  buffer.write('RIFF', 0); buffer.writeUInt32LE(36 + samples * 2, 4); buffer.write('WAVEfmt ', 8); buffer.writeUInt32LE(16, 16); buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22); buffer.writeUInt32LE(rate, 24); buffer.writeUInt32LE(rate * 2, 28); buffer.writeUInt16LE(2, 32); buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36); buffer.writeUInt32LE(samples * 2, 40);
  return buffer;
}

// Boards MHost, MTv_paused, MPhone_music: the song plays on the shared screen; the host runs it from the clip controls, which follow the screen.
test('the host runs the song on the shared screen from the clip controls, and the phone answers while it plays', async ({ browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'Hosted on the desktop with a separate shared screen.');
  const headers = { 'x-party-request': '1', origin: baseURL! };
  const contexts = await Promise.all([browser.newContext(), browser.newContext({ viewport: { width: 1280, height: 720 } }), browser.newContext({ viewport: { width: 390, height: 844 } })]);
  const [host, screen, phone] = await Promise.all(contexts.map(context => context.newPage())) as [Page, Page, Page];
  try {
    await host.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
    await expect(host.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
    const song = (await (await host.request.post(`${baseURL}/api/host/media?name=Clip%20song.wav`, {
      headers: { ...headers, 'content-type': 'application/octet-stream' }, data: quietWav(30) })).json()).data;
    const gameId = randomUUID(); const roomId = randomUUID(); const games = `${baseURL}/api/host/games`;
    const text = JSON.stringify({ title: `Clips ${gameId.slice(0, 6)}`, scenes: [
      { id: 'song', type: 'quiz', question: 'Who sings this?', answers: ['Adele', 'Duffy'], correct: 'Adele', media: { id: song.id, kind: 'audio' } }] });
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

    // Only the shared screen plays the song; the phone answers with a small speaker in its top line (step 10.9).
    const audio = screen.locator('.stage-media.audio audio');
    await expect(audio).toHaveJSProperty('paused', false);
    await expect(phone.getByRole('img', { name: 'A song plays on the shared screen' })).toBeVisible();
    await expect(phone.locator('audio')).toHaveCount(0);
    await expect(phone.getByRole('radio', { name: 'Adele', exact: true })).toBeVisible();

    // The host's clip controls follow the screen: its time, then Pause, +10 s, Replay and Skip.
    const clip = host.getByRole('region', { name: 'On the screen now' });
    await expect(clip.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
    await expect(clip.getByRole('progressbar')).toHaveAttribute('aria-valuemax', '30');
    await clip.getByRole('button', { name: 'Pause', exact: true }).click();
    await expect(audio).toHaveJSProperty('paused', true);
    await expect(screen.locator('.clip-overlay')).toHaveText('Paused by the host');
    await expect(clip.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
    const before = await audio.evaluate(element => (element as HTMLAudioElement).currentTime);
    await clip.getByRole('button', { name: 'Skip 10 seconds' }).click();
    await expect.poll(() => audio.evaluate(element => (element as HTMLAudioElement).currentTime)).toBeGreaterThanOrEqual(before + 9.5);
    await clip.getByRole('button', { name: 'Replay' }).click();
    await expect(audio).toHaveJSProperty('paused', false);
    await expect(screen.locator('.clip-overlay')).toHaveCount(0);
    await clip.getByRole('button', { name: 'Skip the clip, show the question' }).click();
    await expect(screen.locator('.stage-media.audio')).toHaveCount(0);
    await expect(clip).toContainText('The clip was skipped. The question stays.');
    await expect(screen.getByRole('heading', { name: 'Who sings this?' })).toBeVisible();
  } finally {
    await Promise.all(contexts.map(context => context.close()));
  }
});
