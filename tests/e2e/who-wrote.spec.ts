import { randomUUID } from 'node:crypto';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { closeRoundsByHand, openSceneSetting } from './helpers.js';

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

const library = async (host: Page, baseURL: string, headers: Record<string, string>) =>
  (await (await host.request.get(`${baseURL}/api/host/media`, { headers })).json()).data.items as { id: string; kind: string; name: string; answers?: number }[];

test('Who wrote this?: a card at a time, the writer sits out, the others guess, the host reveals and moves on', async ({ page: host, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'Host, screen and phones are separate contexts.');
  test.setTimeout(120_000);
  const title = `Who wrote ${Date.now()}`;
  const room = await open(host, baseURL!, title, [
    { id: 'joke', type: 'writing', question: 'Your best joke' },
    { id: 'guess', type: 'who-wrote-this', from: 'joke' }]);
  const screenContext = await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' });
  const phones = await join(browser, baseURL!, host, room.code, ['Ada', 'Bo', 'Cy']);
  const names = ['Ada', 'Bo', 'Cy']; const jokes = ['Knock knock', 'A pun walks into a bar', 'Dad joke'];
  try {
    const screen = await screenContext.newPage();
    await screen.goto(`${baseURL}/?room=${room.roomId}&display=1#access=${room.display}`);
    await host.getByRole('button', { name: 'Start the game' }).click();
    for (const [index, phone] of phones.entries()) {
      await phone.getByRole('textbox').first().fill(jokes[index]!);
      await phone.getByRole('button', { name: /Send|Save|Submit|Lock in/ }).first().click();
    }
    await expect(host.getByText('3 of 3 answered').first()).toBeVisible();
    await host.getByRole('button', { name: /^Close answers/ }).click();
    await host.getByRole('button', { name: /^Next/ }).click();

    const board = screen.locator('.card-board.who-wrote');
    for (let card = 0; card < 3; card++) {
      await expect(board.locator('.s-count')).toHaveText(`${card + 1} of 3`);
      // The writer sits their own card out (the card on screen is theirs); the others pick from the other writers.
      for (const phone of phones) await expect(phone.getByText(`${card + 1} of 3`, { exact: true })).toBeVisible();
      let author = -1;
      await expect.poll(async () => { for (const [index, phone] of phones.entries()) if (await phone.getByText('This one is yours').isVisible()) author = index; return author; }).toBeGreaterThanOrEqual(0);
      await expect(board).toContainText(jokes[author]!);
      const guessers = [0, 1, 2].filter(index => index !== author);
      const first = phones[guessers[0]!]!;
      await expect(first.getByRole('radio')).toHaveCount(2);
      await expect(first.getByRole('radio', { name: names[guessers[0]!] })).toHaveCount(0);
      if (card === 0) {
        await screen.screenshot({ path: test.info().outputPath('screen-card.png') });
        await phones[author]!.screenshot({ path: test.info().outputPath('phone-own.png') });
      }
      await first.getByRole('radio', { name: names[author] }).check();
      if (card === 0) await first.screenshot({ path: test.info().outputPath('phone-pick.png') });
      await first.getByRole('button', { name: `Guess ${names[author]}` }).click();
      const second = phones[guessers[1]!]!;
      await second.getByRole('radio', { name: names[guessers[0]!] }).check();
      await second.getByRole('button', { name: `Guess ${names[guessers[0]!]}` }).click();
      await expect(board).toContainText('2 of 2 guessed');
      await host.getByRole('button', { name: /^Close answers/ }).click();
      await host.getByRole('button', { name: /^Reveal results/ }).click();
      // The shared screen names the writer, large, with who guessed right (page 60).
      await expect(screen.locator('.res .res-title')).toHaveText(`It was ${names[author]}!`);
      await expect(screen.locator('.res')).toContainText(names[guessers[0]!]!);
      // The phones' result (step 10.9): right or wrong, the writer's face and name; a wrong guess's face crossed out.
      await expect(first.locator('.r-verdict-title')).toHaveText('Correct!');
      await expect(first.locator('.r-verdict-sub')).toHaveText(`Written by ${names[author]}`);
      await expect(second.locator('.r-verdict-title')).toHaveText('Not this time');
      await expect(second.locator('.ww-face.is-wrong')).toHaveText(names[guessers[0]!]!);
      await expect(phones[author]!.locator('.r-verdict-title')).toHaveText('You fooled 1 player');
      if (card === 0) { await screen.screenshot({ path: test.info().outputPath('screen-revealed.png') }); await first.screenshot({ path: test.info().outputPath('phone-result.png') }); }
      await host.getByRole('button', { name: card < 2 ? /^Next card/ : /^Next/ }).click();
    }
    // The round's results go to the media library as a spreadsheet.
    await expect.poll(async () => (await library(host, baseURL!, room.headers)).some(item => item.kind === 'sheet' && item.name.includes(title))).toBe(true);
  } finally {
    await screenContext.close(); for (const phone of phones) await phone.context().close();
  }
});

test('answers given before the game: the host uploads an Excel file, it is kept in the library, and its cards play', async ({ page: host, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'Host and phones are separate contexts.');
  test.setTimeout(120_000);
  const room = await open(host, baseURL!, `Before ${Date.now()}`, [{ id: 'guess', type: 'who-wrote-this', beforeGame: true }]);
  const phones = await join(browser, baseURL!, host, room.code, ['Ada', 'Bo']);
  const [ada, bo] = phones as [Page, Page];
  const sheetName = `answers-${Date.now()}.xlsx`;
  try {
    await expect(host.getByText('No answers from before the game yet')).toBeVisible();
    await host.getByRole('button', { name: 'Upload', exact: true }).click();
    const dialog = host.getByRole('dialog', { name: 'Room settings' });
    const panel = dialog.locator('.before-answers');
    await expect(panel.getByRole('heading', { name: 'Answers from before the game' })).toBeVisible();
    const buffer = (await import('node:fs')).readFileSync('tests/e2e/fixtures/answers-before.xlsx');
    await panel.locator('input[type=file]').setInputFiles({ name: sheetName, mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer });
    await expect(panel.getByRole('status')).toContainText('Loaded 2 answers from 2 people.');
    await expect(panel.getByRole('status')).toContainText('kept in the media library');
    await expect(panel.locator('.before-answers-names li', { hasText: 'Ada' })).toContainText('playing');
    await expect(panel.locator('.before-answers-names li', { hasText: 'Zoë' })).toContainText(/not in the room/i);
    await panel.screenshot({ path: test.info().outputPath('host-before-answers.png') });
    // Kept in the library with its answers; the room can pick it again from there.
    const kept = (await library(host, baseURL!, room.headers)).find(item => item.name === sheetName);
    expect(kept).toMatchObject({ kind: 'sheet', answers: 2 });
    await panel.getByRole('button', { name: 'From the library' }).click();
    await expect(panel.locator('.before-answers-library li', { hasText: sheetName })).toBeVisible();
    await panel.locator('.before-answers-library li', { hasText: sheetName }).getByRole('button', { name: 'Use' }).click();
    await expect(panel.getByRole('status')).toContainText(`Answers from “${sheetName}” are in the room.`);
    await host.keyboard.press('Escape');

    await host.getByRole('button', { name: 'Start the game' }).click();
    for (let card = 0; card < 2; card++) {
      for (const phone of phones) await expect(phone.getByText(`${card + 1} of 2`, { exact: true })).toBeVisible();
      await expect(bo.getByText('Your secret talent')).toBeVisible();
      // Ada's own answer (her name is in the file) is hers to sit out; Zoë's she guesses.
      await expect(ada.getByText('This one is yours').or(ada.getByRole('radio', { name: 'Zoë' }))).toBeVisible();
      const own = await ada.getByText('This one is yours').isVisible();
      // Bo picks from Ada (a player) and Zoë (in the file, not in the room).
      await expect(bo.getByRole('radio', { name: 'Ada' })).toBeVisible();
      await expect(bo.getByRole('radio', { name: 'Zoë' })).toBeVisible();
      if (card === 0) await bo.screenshot({ path: test.info().outputPath('phone-before-card.png') });
      await bo.getByRole('radio', { name: 'Zoë' }).check();
      await bo.getByRole('button', { name: 'Guess Zoë' }).click();
      if (!own) { await ada.getByRole('radio', { name: 'Zoë' }).check(); await ada.getByRole('button', { name: 'Guess Zoë' }).click(); }
      await host.getByRole('button', { name: /^Close answers/ }).click();
      await host.getByRole('button', { name: /^Reveal results/ }).click();
      await host.getByRole('button', { name: card < 1 ? /^Next card/ : /^Next/ }).click();
    }
  } finally { for (const phone of phones) await phone.context().close().catch(() => undefined); }
});

test('the editor attaches a library spreadsheet of answers to Who wrote this?', async ({ page, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'Desktop editor.');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const headers = { 'x-party-request': '1', origin: baseURL! };
  const csv = Buffer.from('Name,Secret talent\nZoë,Juggling\nSam,Whistling\n');
  const sheetName = `editor-answers-${Date.now()}.csv`;
  const added = await page.request.post(`${baseURL}/api/host/media/sheet`, { headers, data: { file: { name: sheetName, data: csv.toString('base64') },
    entries: [{ name: 'Zoë', question: 'Secret talent', text: 'Juggling' }, { name: 'Sam', question: 'Secret talent', text: 'Whistling' }] } });
  expect(added.ok()).toBe(true);
  const sheetId = (await added.json()).data.id as string;
  const gameId = randomUUID();
  const text = JSON.stringify({ title: `Sheet editor ${Date.now()}`, scenes: [{ id: 'guess', type: 'who-wrote-this', title: 'Guess them', beforeGame: true }] });
  expect((await page.request.post(`${baseURL}/api/host/games/import`, { headers, data: { gameId, text } })).ok()).toBe(true);
  await page.goto(`${baseURL}/?edit=${gameId}`);
  await page.getByRole('group', { name: /^Who wrote this\?: Guess them/ }).click();
  await page.getByRole('tab', { name: 'Scene editor' }).click();
  const side = page.locator('.scene-props');
  await openSceneSetting(page, 'file');
  const field = side.locator('.answers-sheet');
  await expect(field).toContainText('None: the host uploads the answers in the room');
  await field.getByRole('button', { name: 'Choose' }).click();
  const dialog = page.getByRole('dialog', { name: 'Spreadsheet of answers' });
  await dialog.getByRole('button', { name: new RegExp(sheetName) }).first().click();
  await dialog.screenshot({ path: test.info().outputPath('editor-library-sheet.png') });
  await dialog.getByRole('button', { name: 'Use this', exact: true }).click();
  await expect(field).toContainText(`${sheetName} · 2 answers`);
  await side.screenshot({ path: test.info().outputPath('editor-sheet-field.png') });
  await expect.poll(async () => (await (await page.request.get(`${baseURL}/api/host/games/${gameId}`, { headers })).json()).data.definition.nodes[0].stages[0])
    .toMatchObject({ kind: 'whowrote', beforeGame: true, answersFile: sheetId });
});
