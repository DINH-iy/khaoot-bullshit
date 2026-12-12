import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { closeRoundsByHand } from './helpers.js';

const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

async function open(host: Page, baseURL: string, scenes: object[]) {
  await host.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(host.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID(); const roomId = randomUUID();
  const games = `${baseURL}/api/host/games`; const headers = { 'x-party-request': '1', origin: baseURL };
  expect((await host.request.post(`${games}/import`, { headers, data: { gameId, text: JSON.stringify({ title: `Answers ${Date.now()}`, scenes }) } })).ok()).toBe(true);
  const draft = (await (await host.request.get(`${games}/${gameId}`, { headers })).json()).data;
  expect((await host.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: draft.revision } })).ok()).toBe(true);
  expect((await host.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId: roomId, commandId: randomUUID() } })).ok()).toBe(true);
  await host.goto(`${baseURL}/?room=${roomId}`);
  const code = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  await closeRoundsByHand(host);
  const display = (await (await host.request.post(`${baseURL}/api/rooms/${roomId}/display`, { headers, data: {} })).json()).data.token;
  return { gameId, roomId, code, display, headers };
}

test('Show answers: one card at a time, the host shows a name, skips a card, and the screen and phones follow', async ({ page: host, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'Host, screen and phones are separate contexts.');
  test.setTimeout(90_000);
  const room = await open(host, baseURL!, [
    { id: 'joke', type: 'writing', question: 'Your best joke' },
    { id: 'again', type: 'show-answers', title: 'Your jokes', from: 'joke' }]);
  const screenContext = await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' });
  const phones = [];
  try {
    const screen = await screenContext.newPage();
    await screen.goto(`${baseURL}/?room=${room.roomId}&display=1#access=${room.display}`);
    for (const name of ['Ada', 'Bo']) {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
      phones.push(context); const phone = await context.newPage();
      await phone.goto(`${baseURL}/?code=${room.code}`);
      await phone.getByLabel('Your name').fill(name);
      await phone.getByRole('button', { name: 'Join', exact: true }).click();
      await expect(host.getByText(`${name} · connected`, { exact: false })).toBeVisible();
    }
    const [ada, bo] = phones.map(context => context.pages()[0]!) as [Page, Page];
    await host.getByRole('button', { name: 'Start the game' }).click();
    for (const [phone, joke] of [[ada, 'Knock knock'], [bo, 'A pun walks into a bar']] as const) {
      await phone.getByRole('textbox').first().fill(joke);
      await phone.getByRole('button', { name: /Send|Save|Submit|Lock in/ }).first().click();
    }
    await expect(host.getByText('2 of 2 answered').first()).toBeVisible();
    await host.getByRole('button', { name: /^Close answers/ }).click();
    await host.getByRole('button', { name: /^Reveal results/ }).click();
    await host.getByRole('button', { name: /^Next/ }).click();

    // The first card, without a name.
    const board = screen.getByRole('region', { name: 'Answers' });
    await expect(board).toContainText('Knock knock');
    await expect(board).toContainText('Who wrote this?');
    await expect(board.getByRole('status')).toHaveText('1 of 2');
    await expect(ada.getByText('Knock knock')).toBeVisible();
    await screen.screenshot({ path: test.info().outputPath('screen-card.png') });
    const list = host.getByRole('region', { name: 'Answers on screen' });
    await list.getByRole('button', { name: 'Show the name on answer 1' }).click();
    await expect(board).toContainText('Ada');
    await expect(bo.getByText('Ada', { exact: true }).first()).toBeVisible();
    await host.locator('.answers-host').screenshot({ path: test.info().outputPath('host-list.png') });
    await ada.screenshot({ path: test.info().outputPath('phone-card.png') });

    // The big button moves on to the next card; skipping it takes it off every screen and back to the first.
    await host.getByRole('button', { name: /^Next answer/ }).click();
    await expect(board).toContainText('A pun walks into a bar');
    await expect(board.getByRole('status')).toHaveText('2 of 2');
    await expect(host.getByRole('button', { name: /^Next answer/ })).toHaveCount(0);
    await list.getByRole('button', { name: 'Skip answer 2' }).click();
    await expect(board).toContainText('Knock knock');
    await expect(board.getByRole('status')).toHaveText('1 of 1');
    await expect(screen.getByText('A pun walks into a bar')).toHaveCount(0);
    await list.getByRole('button', { name: 'Bring back answer 2' }).click();
    await expect(board.getByRole('status')).toHaveText('1 of 2');
  } finally {
    await screenContext.close(); for (const context of phones) await context.close();
  }
});

test('the editor sets which rounds Show answers takes, the layout and the names', async ({ page, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'Desktop editor.');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID(); const headers = { 'x-party-request': '1', origin: baseURL! };
  const text = JSON.stringify({ title: `Answers editor ${Date.now()}`, scenes: [
    { id: 'joke', type: 'writing', question: 'Your best joke' }, { id: 'pic', type: 'drawing', question: 'Draw a cat' },
    { id: 'again', type: 'show-answers', title: 'Your jokes', from: 'joke' }] });
  expect((await page.request.post(`${baseURL}/api/host/games/import`, { headers, data: { gameId, text } })).ok()).toBe(true);
  await page.goto(`${baseURL}/?edit=${gameId}`);
  await page.getByRole('group', { name: /^Show answers: Your jokes/ }).click();
  await page.getByRole('tab', { name: 'Scene editor' }).click();
  const side = page.locator('.scene-props');
  const from = side.getByRole('group', { name: 'Answers from' });
  await expect(from.getByRole('checkbox', { name: 'Your best joke' })).toBeChecked();
  await from.getByRole('checkbox', { name: 'Draw a cat' }).check();
  await side.getByRole('group', { name: 'Show them' }).getByRole('button', { name: 'All at once' }).click();
  await side.getByRole('group', { name: 'Who wrote each' }).getByRole('button', { name: 'Always shown' }).click();
  await side.screenshot({ path: test.info().outputPath('editor-answers.png') });
  await expect.poll(async () => (await (await page.request.get(`${baseURL}/api/host/games/${gameId}`, { headers })).json()).data.definition.nodes[2].stages[0])
    .toMatchObject({ layout: 'all', names: 'shown', sources: [{ nodeKey: 'joke' }, { nodeKey: 'pic' }] });
});

test('Show answers all at once with names: every card on the shared screen, each with who wrote it', async ({ page: host, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'Host, screen and phones are separate contexts.');
  test.setTimeout(90_000);
  const room = await open(host, baseURL!, [
    { id: 'joke', type: 'writing', question: 'Your best joke' },
    { id: 'again', type: 'show-answers', title: 'All your jokes', from: 'joke', layout: 'all', names: 'shown' }]);
  const screenContext = await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' });
  const phoneContext = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  try {
    const screen = await screenContext.newPage(); const phone = await phoneContext.newPage();
    await screen.goto(`${baseURL}/?room=${room.roomId}&display=1#access=${room.display}`);
    await phone.goto(`${baseURL}/?code=${room.code}`);
    await phone.getByLabel('Your name').fill('Ada');
    await phone.getByRole('button', { name: 'Join', exact: true }).click();
    await expect(host.getByText('Ada · connected', { exact: false })).toBeVisible();
    await host.getByRole('button', { name: 'Start the game' }).click();
    await phone.getByRole('textbox').first().fill('Why did the chicken cross the road?');
    await phone.getByRole('button', { name: /Send|Save|Submit|Lock in/ }).first().click();
    await host.getByRole('button', { name: /^Close answers/ }).click();
    await host.getByRole('button', { name: /^Reveal results/ }).click();
    await host.getByRole('button', { name: /^Next/ }).click();
    const wall = screen.getByRole('region', { name: 'Answers' });
    await expect(wall).toContainText('Why did the chicken cross the road?');
    await expect(wall).toContainText('Ada');
    // Everything is on screen at once: the big button goes straight on to the next scene.
    await expect(host.getByRole('button', { name: /^Next answer/ })).toHaveCount(0);
    await screen.screenshot({ path: test.info().outputPath('screen-all.png') });
  } finally { await screenContext.close(); await phoneContext.close(); }
});
