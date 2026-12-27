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



test('Most likely to…: a statement per card, everyone votes for another player, the host reveals the room\'s pick and moves on', async ({ page: host, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'Host, screen and phones are separate contexts.');
  test.setTimeout(120_000);
  const room = await open(host, baseURL!, `Likely ${Date.now()}`, [
    { id: 'dares', type: 'writing', question: 'Who is most likely to…' },
    { id: 'likely', type: 'most-likely-to', statements: ['forget their keys'], from: 'dares' }]);
  const screenContext = await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' });
  const phones = await join(browser, baseURL!, host, room.code, ['Ada', 'Bo', 'Cy']);
  const written = ['sing in the shower', 'eat the last slice', 'miss the train'];
  try {
    const screen = await screenContext.newPage();
    await screen.goto(`${baseURL}/?room=${room.roomId}&display=1#access=${room.display}`);
    await host.getByRole('button', { name: 'Start the game' }).click();
    for (const [index, phone] of phones.entries()) {
      await phone.getByRole('textbox').first().fill(written[index]!);
      await phone.getByRole('button', { name: /Send|Save|Submit|Lock in/ }).first().click();
    }
    await expect(host.getByText('3 of 3 answered').first()).toBeVisible();
    await host.getByRole('button', { name: /^Close answers/ }).click();
    await host.getByRole('button', { name: /^Next/ }).click();

    const board = screen.locator('.card-board.most-likely');
    const [ada, bo, cy] = phones as [Page, Page, Page];
    const seen: string[] = [];
    for (let card = 0; card < 4; card++) {
      await expect(board.locator('.s-count')).toHaveText(`${card + 1} of 4`);
      for (const phone of phones) await expect(phone.getByText(`${card + 1} of 4`, { exact: true })).toBeVisible();
      const statement = (await board.locator('.likely-statement').textContent())!;
      seen.push(statement);
      // Nobody can vote for themselves.
      await expect(ada.getByRole('radio')).toHaveCount(2);
      await expect(ada.getByRole('radio', { name: 'Ada' })).toHaveCount(0);
      // Ada and Bo vote Cy, Cy votes Bo: Cy is the room's pick, so Ada and Bo score.
      await ada.getByRole('radio', { name: 'Cy' }).check();
      if (card === 0) { await screen.screenshot({ path: test.info().outputPath('screen-card.png') }); await ada.screenshot({ path: test.info().outputPath('phone-pick.png') }); }
      await ada.getByRole('button', { name: 'Vote Cy' }).click();
      await bo.getByRole('radio', { name: 'Cy' }).check(); await bo.getByRole('button', { name: 'Vote Cy' }).click();
      await cy.getByRole('radio', { name: 'Bo' }).check(); await cy.getByRole('button', { name: 'Vote Bo' }).click();
      await expect(board).toContainText('3 of 3 voted');
      await host.getByRole('button', { name: /^Close answers/ }).click();
      await host.getByRole('button', { name: /^Reveal results/ }).click();
      // The shared screen names the room's pick, with who voted for them (page 60).
      await expect(screen.locator('.res .res-title')).toContainText('Cy');
      await expect(screen.locator('.res')).toContainText('Ada');
      // The phones' result (53/23): the room's pick crowned, the votes as bars; voting with the room is the right one.
      await expect(ada.locator('.r-verdict-title')).toHaveText('The room picked: Cy');
      await expect(ada.locator('.r-result')).toHaveClass(/is-right/);
      await expect(cy.locator('.r-result')).toHaveClass(/is-none/);
      await expect(cy.locator('.likely-bars li')).toHaveCount(2);
      if (card === 0) { await screen.screenshot({ path: test.info().outputPath('screen-revealed.png') }); await ada.screenshot({ path: test.info().outputPath('phone-result.png') }); }
      await host.getByRole('button', { name: card < 3 ? /^Next card/ : /^Next/ }).click();
    }
    // The author's statement first, then the players' statements in any order.
    expect(seen[0]).toBe('forget their keys');
    expect(seen.slice(1).sort()).toEqual([...written].sort());
  } finally {
    await screenContext.close(); for (const phone of phones) await phone.context().close().catch(() => undefined);
  }
});

test('the editor sets Most likely to…: its statements, writing rounds and shuffle', async ({ page, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'Desktop editor.');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID(); const headers = { 'x-party-request': '1', origin: baseURL! };
  const text = JSON.stringify({ title: `Likely editor ${Date.now()}`, scenes: [
    { id: 'dares', type: 'writing', question: 'Who is most likely to…' }, { id: 'pic', type: 'drawing', question: 'Draw a cat' },
    { id: 'likely', type: 'most-likely-to', title: 'Most likely', statements: ['forget their keys'] }] });
  expect((await page.request.post(`${baseURL}/api/host/games/import`, { headers, data: { gameId, text } })).ok()).toBe(true);
  await page.goto(`${baseURL}/?edit=${gameId}`);
  await page.getByRole('group', { name: /^Most likely to…: Most likely/ }).click();
  await page.getByRole('tab', { name: 'Scene editor' }).click();
  const side = page.locator('.scene-props');
  const statements = side.getByRole('group', { name: 'Who is most likely to…' });
  await expect(statements.getByRole('textbox')).toHaveValue('forget their keys');
  // Enter goes on to a new line.
  await statements.getByRole('textbox').press('Enter');
  await statements.getByRole('textbox', { name: 'Line 2' }).fill('win the lottery');
  await side.getByRole('switch', { name: 'Mix them up' }).click();
  await openSceneSetting(page, 'fromPlayers');
  const from = side.getByRole('group', { name: 'Also the statements players write in:' });
  await expect(from.getByRole('checkbox', { name: 'Draw a cat' })).toHaveCount(0);
  await from.getByRole('checkbox', { name: 'Who is most likely to…' }).check();
  await side.screenshot({ path: test.info().outputPath('editor-likely.png') });
  await expect.poll(async () => (await (await page.request.get(`${baseURL}/api/host/games/${gameId}`, { headers })).json()).data.definition.nodes[2].stages[0])
    .toMatchObject({ kind: 'mostlikely', statements: ['forget their keys', 'win the lottery'], shuffle: true, sources: [{ nodeKey: 'dares' }] });
});
