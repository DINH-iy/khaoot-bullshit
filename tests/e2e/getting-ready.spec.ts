import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';

const ownerToken = process.env['LOCAL_OWNER_TOKEN'];
if (!ownerToken || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

test('Getting ready: phones say how far they are with the map, a failed download still plays, and nothing waits for it', async ({ browser, baseURL }) => {
  test.skip(test.info().project.name === 'android-chrome', 'Two phones are emulated in separate contexts below.');
  test.setTimeout(120_000);
  const open = async (size: { width: number; height: number }) => (await browser.newContext({ viewport: size, reducedMotion: 'reduce' })).newPage();
  const host = await open({ width: 1280, height: 900 }); const headers = { origin: baseURL!, 'x-party-request': '1' };
  await host.goto(`${baseURL}/?host=1#owner=${ownerToken}`); await host.locator('.host-choose').waitFor();
  const send = async (method: 'post' | 'put', path: string, data: object) => { const reply = await host.request[method](`${baseURL}${path}`, { headers, data }); expect(reply.ok(), `${path} ${await reply.text()}`).toBe(true); return (await reply.json()).data; };
  const gameId = randomUUID(); const sessionId = randomUUID();
  const made = await send('post', '/api/host/games', { gameId, title: 'Map night', startFrom: null });
  const definition = { ...made.definition, startNodeKey: 'map', edges: [], nodes: [{ key: 'map', stages: [{ key: 'main', kind: 'minigame', game: 'where-in-the-world', prompt: 'Where is it?', durationMs: 60_000, ready: false,
    settings: { answer: { kind: 'spot', at: { lat: 52.37, lon: 4.9 }, name: 'Amsterdam' } } }] }] };
  const saved = await send('put', `/api/host/games/${gameId}/draft`, { expectedRevision: made.revision, definition });
  await send('post', `/api/host/games/${gameId}/publish`, { expectedRevision: saved.revision });
  await send('post', '/api/host/rooms', { gameId, sessionId, commandId: randomUUID() });
  await host.goto(`${baseURL}/?room=${sessionId}`);
  const code = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  const join = async (name: string, prepare?: (page: Page) => Promise<unknown>) => {
    const phone = await open({ width: 390, height: 844 }); await prepare?.(phone); await phone.goto(`${baseURL}/?code=${code}`);
    await phone.getByLabel('Your name').fill(name); await phone.getByRole('button', { name: 'Join', exact: true }).click();
    await expect(phone.getByRole('button', { name: 'Change my look' })).toBeVisible(); return phone;
  };
  const ada = await join('Ada');
  await expect(host.getByRole('button', { name: 'All phones ready' })).toBeVisible({ timeout: 20_000 });
  // Bo's phone never gets the map's library: a ring, then the simpler map, which counts as ready.
  const bo = await join('Bo', page => page.route(/maplibre-gl-(?!worker).*\.m?js/, route => route.abort()));
  await expect(bo.getByText('Getting the map ready')).toBeVisible(); await expect(bo.locator('.gr-ring')).toBeVisible();
  await expect(host.getByRole('button', { name: '1 of 2 phones ready' })).toBeVisible();
  await expect(bo.getByText('Ready, with a simpler map')).toBeVisible({ timeout: 15_000 });
  await expect(host.getByText('Ready · simpler map')).toBeVisible({ timeout: 15_000 });
  await expect(bo.getByText('Ready, with a simpler map')).toHaveCount(0, { timeout: 8000 });
  await bo.getByRole('region', { name: 'Connection' }).getByRole('button').click();
  await expect(bo.getByRole('button', { name: 'Try again' })).toBeVisible(); await bo.keyboard.press('Escape');
  await host.getByRole('button', { name: /^Start the game/ }).first().click();
  await expect(bo.getByText('With a simpler map')).toBeVisible({ timeout: 10_000 });
  // The same round on both phones: the detailed map for Ada, the simpler one for Bo.
  await expect(ada.locator('.geo-map .geo-map-gl')).toHaveCount(1, { timeout: 20_000 });
  await expect(bo.locator('.geo-map svg path').first()).toBeAttached(); await expect(bo.locator('.geo-map .geo-map-gl')).toHaveCount(0);
});
