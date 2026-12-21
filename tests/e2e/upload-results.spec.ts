import { randomUUID } from 'node:crypto';
import { expect, test, type Browser, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { closeRoundsByHand } from './helpers.js';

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
    await phones[name]!.getByRole('button', { name: 'Save answer', exact: true }).click();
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
    await expect(mine.locator('.r-verdict-points')).toHaveText('+10');
    await expect(mine.locator('.r-place')).toContainText('1st');
    await expect(bob.locator('.r-upload')).toContainText('No points for this one.');
    await expect(bob.locator('.r-place')).toContainText('10 behind Ada');
    // The others' pictures fold under it, with their points; no leftover lines from before the reveal.
    const everyone = bob.locator('details.r-more');
    await expect(everyone.locator('summary')).toHaveText('What everyone sent');
    await everyone.locator('summary').click();
    await expect(everyone.getByRole('img', { name: 'Upload from Ada' })).toBeVisible();
    await expect(everyone.locator('.gallery li', { hasText: 'Ada' })).toContainText('+10');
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
