import { randomUUID } from 'node:crypto';
import { expect, test, type Browser, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { closeRoundsByHand, confirmTeams } from './helpers.js';

const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');
const picture = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');

/** A picture round with Ada's and Bob's phones and a shared screen, played up to its results. `send`: who uploads. */
async function pictureRound(host: Page, browser: Browser, baseURL: string, scene: object, send: string[]) {
  await host.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(host.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID(); const roomId = randomUUID();
  const games = `${baseURL}/api/host/games`; const headers = { 'x-party-request': '1', origin: baseURL };
  const scenes = [{ id: 'p', type: 'upload', question: 'Show us your pet', accept: ['pictures'], ...scene }, { id: 'end', type: 'cutscene', title: 'Thanks' }];
  expect((await host.request.post(`${games}/import`, { headers, data: { gameId, text: JSON.stringify({ title: `Pets ${Date.now()}`, scenes }) } })).ok()).toBe(true);
  const draft = (await (await host.request.get(`${games}/${gameId}`, { headers })).json()).data;
  expect((await host.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: draft.revision } })).ok()).toBe(true);
  expect((await host.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId: roomId, commandId: randomUUID() } })).ok()).toBe(true);
  await host.goto(`${baseURL}/?room=${roomId}`);
  const code = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  await closeRoundsByHand(host);
  const contexts = [await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' })];
  const pass = (await (await host.request.post(`${baseURL}/api/rooms/${roomId}/display`, { headers, data: {} })).json()).data.token;
  await (await contexts[0]!.newPage()).goto(`${baseURL}/?room=${roomId}&display=1#access=${pass}`);
  const phones: Record<string, Page> = {};
  for (const name of ['Ada', 'Bob']) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' }); contexts.push(context);
    const phone = phones[name] = await context.newPage(); await phone.goto(`${baseURL}/?code=${code}`);
    await phone.getByLabel('Your name').fill(name); await phone.getByRole('button', { name: 'Join', exact: true }).click();
    await expect(host.getByText(`${name} · connected`, { exact: false })).toBeVisible();
  }
  await host.getByRole('button', { name: 'Start the game' }).click();
  for (const name of send) {
    await phones[name]!.locator('input[type=file]').first().setInputFiles({ name: 'pet.png', mimeType: 'image/png', buffer: picture });
    await phones[name]!.getByRole('button', { name: /^(Save|Send)$/ }).click();
    await expect(phones[name]!.getByText('Your answer is in!')).toBeVisible();
  }
  await host.getByRole('button', { name: 'Close answers' }).click();
  await host.getByRole('button', { name: 'Reveal results' }).click();
  return { ada: phones['Ada']!, bob: phones['Bob']!, close: () => Promise.all(contexts.map(context => context.close())) };
}

test('a picture round shows each phone its own upload first, with its points and place', async ({ page: host, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'Host, shared screen and phones are separate contexts.');
  test.setTimeout(90_000);
  const { ada, bob, close } = await pictureRound(host, browser, baseURL!, { maxPoints: 10 }, ['Ada', 'Bob']);
  try {
    // The host gives Ada 10 points; each phone shows its own picture big, its points and its place (as RPhone_right).
    // The Round tab's uploads tool (page 40): pick Ada's tile, type the points, Enter gives them.
    const judge = host.locator('.rt-tool');
    await judge.getByRole('button', { name: /^\d+: Ada$/ }).click();
    await judge.getByLabel('Points for Ada').fill('10');
    await judge.getByLabel('Points for Ada').press('Enter');
    const mine = ada.locator('.r-upload');
    await expect(mine.getByRole('img', { name: 'Your picture' })).toBeVisible();
    // The points as a sticker on the picture's corner (page 53, 22).
    await expect(mine.locator('.r-sticker')).toHaveText('+10');
    await expect(mine.locator('.place-card')).toContainText('1st');
    await expect(bob.locator('.r-upload')).toContainText('No points this time');
    // Bob's place card: second, Ada 10 ahead.
    await expect(bob.locator('.place-card')).toContainText('2nd');
    await expect(bob.locator('.place-card .pc-by')).toHaveText('10');
    // With a shared screen the others' pictures are there, not folded under yours (page 53: your result is the whole phone).
    await expect(bob.locator('details.r-more')).toHaveCount(0);
    for (const phone of [ada, bob]) {
      await expect(phone.getByText('Your answer is in!')).toHaveCount(0);
      await expect(phone.getByText('Watch the shared screen.')).toHaveCount(0);
      await expect(phone.getByText('Points this round', { exact: true })).toHaveCount(0);
    }
    expect((await new AxeBuilder({ page: bob }).analyze()).violations).toEqual([]);
  } finally { await close(); }
});

test('a picture round without uploads says so plainly on the phones', async ({ page: host, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'Host, shared screen and phones are separate contexts.');
  test.setTimeout(90_000);
  const { ada, bob, close } = await pictureRound(host, browser, baseURL!, {}, ['Ada']);
  try {
    // Ada's was the only one: no fold of everyone's pictures. Bob sent nothing.
    await expect(ada.locator('.r-upload')).toContainText('Yours was the only one.');
    await expect(ada.locator('details.r-more')).toHaveCount(0);
    await expect(bob.locator('.r-upload')).toContainText('You didn’t send anything');
    await expect(bob.locator('.r-upload')).toContainText('See what the others sent on the shared screen.');
    await expect(bob.getByText('Nobody uploaded anything.')).toHaveCount(0);
  } finally { await close(); }
});

// The owner (31 Dec 2026): in a team photo round the host's place buttons gave nothing (they named the player, and the
// points went nowhere). They name the team and give it the place's points.
test('a team photo round gives the place\'s points to the photographer\'s team', async ({ page: host, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'Host and phones are separate contexts.');
  test.setTimeout(90_000);
  const headers = { 'x-party-request': '1', origin: baseURL! }; const games = `${baseURL}/api/host/games`;
  await host.setViewportSize({ width: 1440, height: 900 });
  await host.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(host.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID();
  const created = (await (await host.request.post(games, { headers, data: { gameId, title: 'Team photos', startFrom: null } })).json()).data;
  const photo = { key: 'pose', stages: [{ key: 'main', kind: 'collect', prompt: 'Strike a pose!', durationMs: 90_000, input: { kind: 'media', accept: ['image'] },
    play: { kind: 'teams', lineup: { kind: 'game' }, answers: 'everyone', points: 'team' },
    scoring: { kind: 'judged', places: { kind: 'list', pointsMilli: ['10000', '6000', '3000'] }, maxAwardMilli: '10000' } }] };
  const definition = { ...created.definition, startNodeKey: 'pose', edges: [], nodes: [photo], teams: { split: { kind: 'count', teams: 2 }, formation: 'host' } };
  const draft = await host.request.put(`${games}/${gameId}/draft`, { headers, data: { expectedRevision: created.revision, definition } });
  expect(draft.ok(), await draft.text()).toBe(true);
  expect((await host.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: (await draft.json()).data.revision } })).ok()).toBe(true);
  const roomId = randomUUID();
  expect((await host.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId: roomId, commandId: randomUUID() } })).ok()).toBe(true);
  await host.goto(`${baseURL}/?room=${roomId}`);
  const code = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  await closeRoundsByHand(host);
  const contexts = await Promise.all(['Ada', 'Bob'].map(() => browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' })));
  try {
    const phones = await Promise.all(contexts.map(context => context.newPage()));
    for (const [index, name] of ['Ada', 'Bob'].entries()) {
      await phones[index]!.goto(`${baseURL}/?code=${code}`);
      await phones[index]!.getByLabel('Your name').fill(name); await phones[index]!.getByRole('button', { name: 'Join', exact: true }).click();
      await expect(host.getByText(`${name} · connected`, { exact: false })).toBeAttached();
    }
    await host.getByRole('button', { name: 'Start the game' }).click();
    // Red: Ada, Blue: Bob.
    const forming = host.getByRole('region', { name: 'Team forming' });
    for (const [name, team] of [['Ada', 'Red'], ['Bob', 'Blue']] as const) {
      await forming.getByRole('button', { name: new RegExp(`^${name}`) }).click();
      const put = forming.getByRole('button', { name: `Put ${name} in ${team}` });
      if (await put.count()) await put.click(); else await forming.getByRole('button', { name: new RegExp(`^${name}`) }).click();
    }
    await confirmTeams(host);
    for (const phone of phones) {
      await phone.locator('input[type=file]').first().setInputFiles({ name: 'pose.png', mimeType: 'image/png', buffer: picture });
      await phone.getByRole('button', { name: /^(Save|Send)$/ }).click();
      await expect(phone.getByText('Your answer is in!')).toBeVisible();
    }
    await host.getByRole('button', { name: 'Close answers' }).click();
    await host.getByRole('button', { name: 'Reveal results' }).click();
    // The photo on screen is Ada's or Bob's: its points are for that one's team, by name.
    const tool = host.locator('.rt-tool');
    const label = tool.locator('.rt-now-points-label');
    await expect(label).toHaveText(/^Points for (Red|Blue)$/);
    const team = (await label.textContent())!.replace('Points for ', '');
    await tool.getByRole('button', { name: /^1st/ }).click();
    await host.getByRole('tab', { name: 'Scores' }).click();
    await expect(host.locator('#hr-tab-panel')).toContainText(team);
    await expect.poll(async () => (await host.locator('#hr-tab-panel').textContent()) ?? '').toMatch(new RegExp(`${team}[^0-9]*10`));
  } finally { await Promise.all(contexts.map(context => context.close())); }
});
