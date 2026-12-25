import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { closeRoundsByHand } from './helpers.js';

const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

// The small moments of a scene on the shared screen (canvas page 65), in a real room with the host, a screen and two phones:
// 3-2-1, who got it right, the points, a leader only when somebody new leads, a new round, and 3-2-1 before a minigame.
test('3-2-1, who got it right, the points, a new leader and a new round play on the shared screen', async ({ page: host, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'Host, screen and phones are separate contexts.');
  test.setTimeout(120_000);
  const headers = { 'x-party-request': '1', origin: baseURL! }; const games = `${baseURL}/api/host/games`;
  await host.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(host.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID(); const sessionId = randomUUID();
  const created = (await (await host.request.post(games, { headers, data: { gameId, title: 'Friday game night', startFrom: null } })).json()).data;
  const quiz = (key: string, extra: object = {}) => ({ key, kind: 'collect', prompt: 'Capital of Australia?', durationMs: 60_000, input: { kind: 'choice', options: [{ key: 'canberra', label: 'Canberra' }, { key: 'sydney', label: 'Sydney' }] },
    scoring: { kind: 'correct-choice', correctChoiceKey: 'canberra', awardMilli: '10000' }, after: { right: true, points: true, leader: { when: 'new' } }, ...extra });
  const definition = { ...created.definition, getReadySeconds: 3, startNodeKey: 'q', edges: [], nodes: [{ key: 'q', stages: [quiz('one'), quiz('two', { newRound: { name: 'Music' } }),
    { key: 'three', kind: 'minigame', prompt: 'Doors', durationMs: 60_000, game: 'lucky-doors' }] }] };
  const draft = await host.request.put(`${games}/${gameId}/draft`, { headers, data: { expectedRevision: created.revision, definition } });
  expect(draft.ok(), await draft.text()).toBe(true);
  expect((await host.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: (await draft.json()).data.revision } })).ok()).toBe(true);
  expect((await host.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId, commandId: randomUUID() } })).ok()).toBe(true);
  await host.goto(`${baseURL}/?room=${sessionId}`);
  const code = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  await closeRoundsByHand(host);
  const pass = (await (await host.request.post(`${baseURL}/api/rooms/${sessionId}/display`, { headers, data: {} })).json()).data.token as string;
  const contexts = [await browser.newContext({ viewport: { width: 1440, height: 810 }, reducedMotion: 'reduce' })];
  const screen = await contexts[0]!.newPage(); host.setDefaultTimeout(10_000); screen.setDefaultTimeout(10_000); const phones: Page[] = [];
  const shot = (name: string) => screen.screenshot({ path: test.info().outputPath(`${name}.png`) });
  const next = () => host.getByRole('button', { name: /^Next/ }).first().click();
  try {
    await screen.goto(`${baseURL}/?room=${sessionId}&display=1#access=${pass}`);
    for (const name of ['Mila', 'Joris']) {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' }); contexts.push(context);
      const phone = await context.newPage(); phone.setDefaultTimeout(10_000); phones.push(phone);
      await phone.goto(`${baseURL}/?code=${code}`); await phone.getByLabel('Your name').fill(name); await phone.getByRole('button', { name: 'Join', exact: true }).click();
      await expect(host.getByText(`${name} · connected`, { exact: false })).toBeVisible();
    }
    await host.getByRole('button', { name: 'Start the game' }).click();
    // 3-2-1 covers the question: its answers cannot be read yet, and everybody is in it.
    const count = screen.locator('.sm-over .is-count');
    await expect(count).toBeVisible(); await expect(count).toContainText(/[123]/); await expect(count).toContainText('Mila'); await expect(count).toContainText('Joris');
    await shot('count'); await expect(count).toHaveCount(0);
    const play = async () => {
      for (const [index, phone] of phones.entries()) await phone.getByRole('radio', { name: index ? /Sydney/ : /Canberra/ }).click();
      await expect(host.getByText('2 of 2 answered').first()).toBeVisible(); await shot('playing');
      await host.getByRole('button', { name: /^Close answers/ }).click(); await host.getByRole('button', { name: /^Reveal/ }).click();
      await expect(screen.locator('.res .res-tile').first()).toBeVisible(); await next();
      await expect(screen.getByRole('heading', { name: 'Mila knew it!' })).toBeVisible(); await shot('right'); await next();
      await expect(screen.getByRole('heading', { name: 'Points!' })).toBeVisible(); await shot('points'); await next();
    };
    await play();
    await expect(screen.getByRole('heading', { name: 'Mila takes the lead!' })).toBeVisible(); await expect(screen.locator('.sm')).toContainText('10 behind'); await shot('leader');
    await next();
    // An older game's new round: its number and name over everything, then 3-2-1.
    await expect(screen.locator('.sm-over .sm-number')).toBeVisible(); await expect(screen.locator('.sm-over')).toContainText('Music'); await shot('round');
    await expect(screen.locator('.sm-over .is-count')).toBeVisible(); await expect(screen.locator('.sm-over')).toHaveCount(0);
    // Mila still leads: after the points the next scene opens, without a leader screen.
    await play();
    await expect(screen.getByRole('heading', { name: /the lead|Still/ })).toHaveCount(0);
    await host.getByRole('button', { name: /^Start now/ }).first().click();
    await expect(screen.locator('.sm.is-count')).toBeVisible(); await expect(screen.locator('.sm.is-count')).toContainText('Joris'); await shot('count-minigame');
    await expect(screen.locator('.sm.is-count')).toHaveCount(0); await shot('minigame');
  } finally { for (const context of contexts) await context.close(); }
});
