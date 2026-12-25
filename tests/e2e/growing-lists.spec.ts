import { randomUUID } from 'node:crypto';
import { expect, request, test } from '@playwright/test';
import { closeHostFold, closeRoundsByHand, openHostFold } from './helpers.js';

const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

// No hard limits (ui/growing-lists.ts): a room of 40 shows a wall of names, a searchable host list and a two-column scoreboard.
test('a room of 40: name wall newest first, host search and filter, two-column scoreboard with “and N more”', async ({ browser, page: host, baseURL }, info) => {
  test.skip(info.project.name !== 'desktop-chrome', 'Shared screen and host are desktop views.');
  test.setTimeout(120_000);
  const headers = { 'x-party-request': '1', origin: baseURL! };
  await host.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(host.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const roomId = randomUUID();
  const gameId = randomUUID();
  const created = (await (await host.request.post(`${baseURL}/api/host/games`, { headers, data: { gameId, title: 'Big room', startFrom: 'first-reliable-game' } })).json()).data;
  expect((await host.request.post(`${baseURL}/api/host/games/${gameId}/publish`, { headers, data: { expectedRevision: created.revision } })).ok()).toBe(true);
  expect((await host.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId: roomId, commandId: randomUUID() } })).ok()).toBe(true);
  await host.setViewportSize({ width: 1440, height: 900 });
  await host.goto(`${baseURL}/?room=${roomId}`);
  const code = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  await closeRoundsByHand(host);
  await openHostFold(host, 'Shared screen');
  await host.getByRole('button', { name: 'Create display link' }).click();
  const href = (await host.getByRole('link', { name: 'Open shared display' }).getAttribute('href'))!;
  await closeHostFold(host);

  // 40 players join (each with its own request context, as separate phones would).
  const names = Array.from({ length: 40 }, (_, i) => i === 39 ? 'Zoë Last' : i === 7 ? 'Nóor' : `Player ${String(i + 1).padStart(2, '0')}`);
  for (const displayName of names) {
    const phone = await request.newContext({ baseURL: baseURL! });
    expect((await phone.post('/api/rooms/join', { headers, data: { roomCode: code, joinId: randomUUID(), displayName } })).ok()).toBe(true);
    await phone.dispose();
  }

  const screenContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  try {
    const screen = await screenContext.newPage();
    await screen.goto(href);
    // Past 30: a wall of name chips, newest first; all 40 fit under 48, so no “and N more” yet.
    const wall = screen.getByRole('list', { name: 'Players who joined' });
    await expect(wall.getByRole('listitem')).toHaveCount(40);
    await expect(wall.getByRole('listitem').first()).toHaveText('Zoë Last');
    await expect(screen.getByText('Newest first', { exact: true })).toBeInViewport({ ratio: 1 });
    expect(await screen.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (process.env['DRAW_SHOTS']) await screen.screenshot({ path: `${process.env['DRAW_SHOTS']}/lobby-40-screen.png` });

    // The host's list: search ignores accents; the filter shows who is reconnecting (none of these phones has a connection).
    // In the lobby the host's list is on the page.
    const list = host.getByRole('region', { name: 'Players · 40' });
    const search = list.getByRole('searchbox', { name: 'Find a player' });
    await search.fill('noor');
    await expect(list.locator('.hl-players > .hl-row')).toHaveCount(1);
    await expect(list.locator('.hl-players > .hl-row')).toContainText('Nóor');
    await search.fill('');
    await list.getByRole('button', { name: /^Reconnecting \d+$/ }).click();
    await expect(list.locator('.hl-players > .hl-row')).toHaveCount(40);
    if (process.env['DRAW_SHOTS']) await host.screenshot({ path: `${process.env['DRAW_SHOTS']}/lobby-40-host.png` });
    await search.fill('nobody here');
    await expect(list.getByRole('status').filter({ hasText: 'No player matches “nobody here”.' })).toBeVisible();

    // Play to the end: the final scoreboard on the shared screen has everybody (page 60), or the old two columns at the finale.
    const next = host.locator('.hl-body .hl-start, .hr-desk-tools .hr-primary');
    for (let step = 0; step < 30 && await next.isVisible(); step++) { await next.click(); await host.waitForTimeout(300); }
    const scores = screen.locator('ol.scoreboard.scoreboard-two');
    await expect(scores.getByRole('listitem')).toHaveCount(16);
    await expect(screen.getByText('and 24 more · everyone sees their own place on their phone')).toBeVisible();
    if (process.env['DRAW_SHOTS']) await screen.screenshot({ path: `${process.env['DRAW_SHOTS']}/scores-40-screen.png` });
  } finally { await screenContext.close(); }
});
