import { randomUUID } from 'node:crypto';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { closeRoundsByHand } from './helpers.js';

const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

async function open(host: Page, baseURL: string, title: string, scenes: object[]) {
  await host.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(host.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID(); const roomId = randomUUID();
  const games = `${baseURL}/api/host/games`; const headers = { 'x-party-request': '1', origin: baseURL };
  expect((await host.request.post(`${games}/import`, { headers, data: { gameId, text: JSON.stringify({ title, scenes }) } })).ok()).toBe(true);
  const draft = (await (await host.request.get(`${games}/${gameId}`, { headers })).json()).data;
  expect((await host.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: draft.revision } })).ok()).toBe(true);
  expect((await host.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId: roomId, commandId: randomUUID() } })).ok()).toBe(true);
  await host.goto(`${baseURL}/?room=${roomId}`);
  const code = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  await closeRoundsByHand(host);
  const display = (await (await host.request.post(`${baseURL}/api/rooms/${roomId}/display`, { headers, data: {} })).json()).data.token;
  return { gameId, roomId, code, display, headers };
}

async function join(browser: Browser, baseURL: string, host: Page, code: string, names: string[]) {
  const pages: Page[] = [];
  for (const name of names) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    const phone = await context.newPage(); pages.push(phone);
    await phone.goto(`${baseURL}/?code=${code}`);
    await phone.getByLabel('Your name').fill(name);
    await phone.getByRole('button', { name: 'Join', exact: true }).click();
    await expect(host.getByText(`${name} · connected`, { exact: false })).toBeVisible();
  }
  return pages;
}


test('Quiz about a player: a card asks about one player, the others pick their answer, the host reveals and moves on', async ({ page: host, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'Host, screen and phones are separate contexts.');
  test.setTimeout(120_000);
  const room = await open(host, baseURL!, `About ${Date.now()}`, [
    { id: 'food', type: 'writing', question: 'Your favourite food?' },
    { id: 'quiz', type: 'quiz-about-players', from: 'food', choices: 3 }]);
  const screenContext = await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' });
  const phones = await join(browser, baseURL!, host, room.code, ['Ada', 'Bo', 'Cy']);
  const names = ['Ada', 'Bo', 'Cy']; const foods = ['Sushi', 'Pancakes', 'Chili con carne'];
  try {
    const screen = await screenContext.newPage();
    await screen.goto(`${baseURL}/?room=${room.roomId}&display=1#access=${room.display}`);
    await host.getByRole('button', { name: 'Start the game' }).click();
    for (const [index, phone] of phones.entries()) {
      await phone.getByRole('textbox').first().fill(foods[index]!);
      await phone.getByRole('button', { name: /Send|Save|Submit|Lock in/ }).first().click();
    }
    await expect(host.getByText('3 of 3 answered').first()).toBeVisible();
    await host.getByRole('button', { name: /^Close answers/ }).click();
    await host.getByRole('button', { name: /^Next/ }).click();

    const board = screen.locator('.card-board.about-player');
    for (let card = 0; card < 3; card++) {
      await expect(board.locator('.s-count')).toHaveText(`${card + 1} of 3`);
      for (const phone of phones) await expect(phone.getByText(`${card + 1} of 3`, { exact: true })).toBeVisible();
      let subject = -1;
      await expect.poll(async () => { for (const [index, phone] of phones.entries()) if (await phone.getByText('This one is about you').isVisible()) subject = index; return subject; }).toBeGreaterThanOrEqual(0);
      await expect(board).toContainText(`About ${names[subject]}`);
      await expect(board).toContainText('Your favourite food?');
      await expect(board.locator('.about-options li')).toHaveCount(3);
      const [first, second] = [0, 1, 2].filter(index => index !== subject).map(index => phones[index]!) as [Page, Page];
      await expect(first.getByRole('radio')).toHaveCount(3);
      if (card === 0) {
        await screen.screenshot({ path: test.info().outputPath('screen-card.png') });
        await phones[subject]!.screenshot({ path: test.info().outputPath('phone-own.png') });
      }
      await first.getByRole('radio', { name: foods[subject] }).check();
      if (card === 0) await first.screenshot({ path: test.info().outputPath('phone-pick.png') });
      await first.getByRole('button', { name: 'Lock in' }).click();
      const wrong = foods.find((food, index) => index !== subject && food !== undefined)!;
      await second.getByRole('radio', { name: wrong }).check();
      await second.getByRole('button', { name: 'Lock in' }).click();
      await expect(board).toContainText('2 of 2 answered');
      await host.getByRole('button', { name: /^Close answers/ }).click();
      await host.getByRole('button', { name: /^Reveal results/ }).click();
      // The shared screen opens the right answer with who knew it; of the wrong one only the number (page 60).
      const result = screen.locator('.res');
      await expect(result.locator('.res-tile:not(.is-wrong)')).toContainText(foods[subject]!);
      await expect(result.locator('.res-title')).toHaveText(`${names[phones.indexOf(first)]} knows ${names[subject]}`);
      // The phones' result (53/15, 53/16): right or wrong with the answer's tile; the person it is about, how many knew them.
      await expect(first.locator('.r-verdict-title')).toHaveText('Correct!');
      await expect(second.locator('.r-verdict-title')).toHaveText('Not this time');
      await expect(second.locator('.r-chip.is-wrong')).toContainText(wrong);
      await expect(phones[subject]!.locator('.r-verdict-title')).toHaveText('1 player knew you');
      if (card === 0) { await screen.screenshot({ path: test.info().outputPath('screen-revealed.png') }); await first.screenshot({ path: test.info().outputPath('phone-result.png') }); }
      await host.getByRole('button', { name: card < 2 ? /^Next card/ : /^Next/ }).click();
    }
  } finally {
    await screenContext.close(); for (const phone of phones) await phone.context().close().catch(() => undefined);
  }
});

test('the editor sets a quiz about a player: its rounds, answers from before the game and options per card', async ({ page, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'Desktop editor.');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID(); const headers = { 'x-party-request': '1', origin: baseURL! };
  const text = JSON.stringify({ title: `About editor ${Date.now()}`, scenes: [
    { id: 'food', type: 'writing', question: 'Your favourite food?' }, { id: 'pic', type: 'drawing', question: 'Draw a cat' },
    { id: 'quiz', type: 'quiz-about-players', title: 'Know them', from: 'food' }] });
  expect((await page.request.post(`${baseURL}/api/host/games/import`, { headers, data: { gameId, text } })).ok()).toBe(true);
  await page.goto(`${baseURL}/?edit=${gameId}`);
  await page.getByRole('group', { name: /^Quiz about a player: Know them/ }).click();
  await page.getByRole('tab', { name: 'Scene editor' }).click();
  const side = page.locator('.scene-props');
  const from = side.getByRole('group', { name: 'Answers from' });
  await expect(from.getByRole('checkbox', { name: 'Your favourite food?' })).toBeChecked();
  // Only writing rounds are asked about.
  await expect(from.getByRole('checkbox', { name: 'Draw a cat' })).toHaveCount(0);
  await from.getByRole('checkbox', { name: 'Before the game' }).check();
  await side.getByRole('radiogroup', { name: 'Answers to pick from' }).getByRole('radio', { name: '3', exact: true }).click();
  await side.screenshot({ path: test.info().outputPath('editor-about.png') });
  await expect.poll(async () => (await (await page.request.get(`${baseURL}/api/host/games/${gameId}`, { headers })).json()).data.definition.nodes[2].stages[0])
    .toMatchObject({ kind: 'aboutplayer', beforeGame: true, choices: 3, sources: [{ nodeKey: 'food' }] });
});
