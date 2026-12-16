import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import { closeHostFold, closeRoundsByHand, openHostFold, pickLookFont, styleLookOf } from './helpers.js';

const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');
const fixture = fileURLToPath(new URL('./fixtures/Tiny5.woff2', import.meta.url));
test.use({ actionTimeout: 10000 });

test('an uploaded font reaches every room screen and a scene can override the game font', async ({ page: host, browser, baseURL }, info) => {
  test.skip(info.project.name !== 'desktop-chrome', 'The editor and three room views are exercised together.');
  await host.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(host.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID();
  const roomId = randomUUID();
  const games = `${baseURL}/api/host/games`;
  const headers = { 'x-party-request': '1', origin: baseURL! };
  const draft = (await (await host.request.post(games, { headers, data: { gameId, title: 'Font night', startFrom: null } })).json()).data;
  const definition = { formatVersion: 2, title: 'Font night', startNodeKey: 'intro', edges: [],
    nodes: [{ key: 'intro', stages: [{ key: 'main', kind: 'info', title: 'A new typeface', prompt: 'Welcome to font night.', durationMs: null }] }] };
  expect((await host.request.put(`${games}/${gameId}/draft`, { headers, data: { expectedRevision: draft.revision, definition } })).ok()).toBe(true);
  await host.goto(`${baseURL}/?edit=${gameId}&view=look`);
  await styleLookOf(host, 'game');
  await host.getByRole('tab', { name: 'Fonts', exact: true }).click();
  // The look's fonts are two pickers; adding a font is at the bottom of their menu (board LookDesktopFonts).
  const bodyMenu = host.getByRole('button', { name: /^Font for body text: / });
  await bodyMenu.click();
  await host.getByRole('button', { name: 'Google Fonts link…' }).click();
  await host.getByLabel('Google Fonts link').fill('https://example.com/fonts/Inter');
  await host.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(host.getByRole('alert').filter({ hasText: 'Google Fonts link for one font family' })).toBeVisible();
  await host.getByLabel('Upload font', { exact: true }).setInputFiles(fixture);
  await expect(host.getByRole('status').filter({ hasText: 'Tiny5 is ready' })).toBeVisible();
  await host.getByLabel('Upload font', { exact: true }).setInputFiles(fixture);
  await expect(host.getByRole('status').filter({ hasText: 'Tiny5 is already in the shared library' })).toBeVisible();
  await host.keyboard.press('Escape');
  const fonts = (await (await host.request.get(`${baseURL}/api/host/fonts`, { headers })).json()).data as { id: string; name: string }[];
  expect(fonts.filter(font => font.name === 'Tiny5')).toHaveLength(1);
  const asset = fonts.find(font => font.name === 'Tiny5')!;
  await pickLookFont(host, 'body', 'Tiny5');
  await pickLookFont(host, 'titles', 'Tiny5');
  const family = `party-font-${asset.id}`;

  // A scene follows the game's fonts until it picks its own.
  await styleLookOf(host, 'intro|0');
  await expect(bodyMenu).toHaveAccessibleName('Font for body text: Tiny5');
  await expect(host.getByRole('button', { name: /^Font for titles: / })).toHaveAccessibleName('Font for titles: Tiny5');
  await pickLookFont(host, 'body', 'Classic serif');
  await pickLookFont(host, 'body', 'Inherited · Tiny5');
  await bodyMenu.click();
  await expect(host.getByRole('button', { name: 'Inherited · Tiny5' })).toHaveAttribute('aria-pressed', 'true');
  await host.keyboard.press('Escape');
  await pickLookFont(host, 'body', 'Classic serif');
  const getDraft = async () => (await (await host.request.get(`${games}/${gameId}`, { headers })).json()).data;
  await expect.poll(async () => (await getDraft()).definition).toMatchObject({
    presentation: { theme: { font: asset, headingFont: asset } },
    nodes: [{ stages: [{ presentation: { theme: { font: 'serif' } } }] }],
  });

  const saved = await getDraft();
  expect((await host.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: saved.revision } })).ok()).toBe(true);
  expect((await host.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId: roomId, commandId: randomUUID() } })).ok()).toBe(true);
  await host.goto(`${baseURL}/?room=${roomId}`);
  const code = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  await closeRoundsByHand(host);
  await openHostFold(host, 'Shared screen');
  await host.getByRole('button', { name: 'Create display link' }).click();
  const href = (await host.getByRole('link', { name: 'Open shared display' }).getAttribute('href'))!;
  await closeHostFold(host);
  const display = await host.context().newPage();
  const phone = await browser.newPage({ viewport: { width: 390, height: 667 }, isMobile: true, hasTouch: true });
  const loaded = (page: Page) => page.evaluate(name => [...document.fonts].some(face => face.family === name && face.status === 'loaded'), family);
  try {
    await display.goto(href);
    await phone.goto(`${baseURL}/?code=${code}`);
    await phone.getByLabel('Your name').fill('Ada');
    await phone.getByRole('button', { name: 'Join', exact: true }).click();
    await expect(phone.getByRole('button', { name: /^(Menu|More)/ })).toBeVisible();
    // The game's look (and font) is on the shared screen and the phones; the host's own page uses the app's (owner, 10 Dec 2026).
    for (const screen of [display, phone]) {
      await expect.poll(() => loaded(screen)).toBe(true);
      await expect(screen.locator('main.room')).toHaveCSS('--r-font', new RegExp(family));
    }
    await host.getByRole('button', { name: 'Start the game' }).click();
    for (const screen of [display, phone]) {
      await expect(screen.locator('main.room')).toHaveCSS('--r-font', /Georgia/);
      await expect(screen.locator('main.room')).toHaveCSS('--r-heading-font', new RegExp(family));
    }
  } finally {
    await Promise.all([display.close(), phone.close()]);
  }
});

test('a shared font can be removed once no look uses it', async ({ page: host, baseURL }, info) => {
  test.skip(info.project.name !== 'desktop-chrome', 'Library management is an editor task.');
  await host.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(host.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const headers = { 'x-party-request': '1', origin: baseURL! };
  // A minimal TrueType header of its own, so the font is not shared with the other font test.
  const bytes = Buffer.alloc(60); bytes.writeUInt32BE(0x00010000, 0); bytes.writeUInt16BE(2, 4); Buffer.from(randomUUID()).copy(bytes, 44, 0, 15);
  const spare = (await (await host.request.post(`${baseURL}/api/host/fonts?name=Spare%20font.ttf`, { headers: { ...headers, 'content-type': 'application/octet-stream' }, data: bytes })).json()).data as { id: string; name: string };
  const gameId = randomUUID();
  const games = `${baseURL}/api/host/games`;
  expect((await host.request.post(games, { headers, data: { gameId, title: "Spare fonts", startFrom: null } })).ok()).toBe(true);
  await host.goto(`${baseURL}/?edit=${gameId}&view=look`);
  await styleLookOf(host, 'game');
  await host.getByRole('tab', { name: 'Fonts', exact: true }).click();
  await pickLookFont(host, 'body', 'Spare font');
  // Each added font has a red remove in the font menu, off while a look uses it.
  const bodyMenu = host.getByRole('button', { name: /^Font for body text: / });
  await bodyMenu.click();
  const removeSpare = host.getByRole('button', { name: 'Remove Spare font from the shared fonts' });
  await expect(removeSpare).toBeDisabled();
  await host.keyboard.press('Escape');
  await pickLookFont(host, 'body', 'Classic serif');
  await expect.poll(async () => JSON.stringify((await (await host.request.get(`${games}/${gameId}`, { headers })).json()).data.definition)).not.toContain(spare.id);
  await bodyMenu.click();
  await removeSpare.click();
  await host.getByRole('alertdialog').getByRole('button', { name: 'Remove font' }).click();
  await expect(host.getByRole('status').filter({ hasText: 'Spare font was removed from the shared fonts.' })).toBeVisible();
  await expect(removeSpare).toHaveCount(0);
  expect(((await (await host.request.get(`${baseURL}/api/host/fonts`, { headers })).json()).data as { id: string }[]).map(font => font.id)).not.toContain(spare.id);
});
