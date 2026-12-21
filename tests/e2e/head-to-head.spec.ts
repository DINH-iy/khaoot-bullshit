import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { openPhoneMenu } from './helpers.js';

const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

test.use({ actionTimeout: 10_000 });

// Page 24 (step 5.5): a chess challenge between two phones ends in an agreed draw, the one who asks gets a rematch
// (a new invitation to the other), and giving up asks first on a sheet.
test('a chess challenge: offer and take a draw, ask for a rematch, give up from the sheet', async ({ page: host, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'Two phones in separate contexts.');
  test.setTimeout(90_000);
  await host.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(host.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const roomId = randomUUID(); const headers = { 'x-party-request': '1', origin: baseURL! };
  expect((await host.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameKey: 'timed-quiz', sessionId: roomId, commandId: randomUUID() } })).ok()).toBe(true);
  await host.goto(`${baseURL}/?room=${roomId}`);
  const code = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  const join = async (name: string) => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
    await page.goto(`${baseURL}/?code=${code}`);
    await page.getByLabel('Your name').fill(name);
    await page.getByRole('button', { name: 'Join', exact: true }).click();
    await expect(page.getByRole('navigation', { name: 'Phone menu' }).getByRole('button', { name: /^(Menu|More)/ })).toBeVisible();
    return page;
  };
  const ada = await join('Ada'), bo = await join('Bo');
  const challenges = async (page: typeof ada) => {
    await (await openPhoneMenu(page)).getByRole('button', { name: /^Challenge/ }).click();
    return page.getByRole('dialog', { name: 'Challenges' });
  };
  const outgoing = await challenges(ada);
  await outgoing.getByRole('button', { name: 'Challenge someone' }).click();
  await outgoing.getByRole('group', { name: 'Who' }).getByRole('button', { name: 'Bo', exact: true }).click();
  await outgoing.getByRole('button', { name: 'Chess', exact: true }).click();
  await outgoing.getByRole('button', { name: 'Send challenge' }).click();
  const incoming = await challenges(bo);
  await incoming.getByRole('button', { name: 'Accept' }).click();
  await outgoing.getByRole('button', { name: 'Open', exact: true }).click();

  // The frame: the game, you against them, your move in green; Ada plays white.
  await expect(outgoing.locator('.h2h-game')).toContainText('Chess');
  await expect(outgoing.getByRole('group', { name: 'Ada vs Bo' })).toContainText('white');
  await expect(outgoing.locator('.h2h-turn.mine')).toHaveText('Your move');
  // Ada offers a draw; she cannot take her own offer, Bo can.
  await outgoing.getByRole('button', { name: 'Offer a draw' }).click();
  await expect(outgoing.getByRole('button', { name: 'Draw offered · take back' })).toHaveAttribute('aria-pressed', 'true');
  await expect(incoming.getByRole('alert')).toContainText('Ada offers a draw');
  await incoming.getByRole('button', { name: 'Accept the draw' }).click();
  for (const sheet of [outgoing, incoming]) {
    await expect(sheet.locator('.h2h-end-title')).toHaveText('A draw!');
    await expect(sheet.locator('.h2h-end-line')).toHaveText('Draw agreed');
    await expect(sheet.getByRole('img', { name: /^Replay, move/ })).toBeVisible();
  }

  // Rematch: a new invitation from the one who asks; it waits in the list for Bo's answer.
  await outgoing.getByRole('button', { name: 'Rematch' }).click();
  await expect(outgoing.getByRole('button', { name: 'Take back' })).toBeVisible();
  await incoming.getByRole('button', { name: 'All challenges', exact: true }).click();
  await incoming.getByRole('button', { name: 'Accept' }).click();
  await expect(incoming.locator('.h2h-turn')).toHaveText('Ada’s move');

  // Giving up asks first: Keep playing changes nothing; Yes, give up ends it and Ada wins.
  await incoming.getByRole('button', { name: 'Give up', exact: true }).click();
  const sheet = bo.getByRole('alertdialog', { name: 'Give up against Ada?' });
  await expect(sheet).toContainText('Ada wins the match. You can’t undo this.');
  await sheet.getByRole('button', { name: 'Keep playing' }).click();
  await expect(sheet).toBeHidden();
  await incoming.getByRole('button', { name: 'Give up', exact: true }).click();
  await sheet.getByRole('button', { name: 'Yes, give up' }).click();
  await expect(incoming.locator('.h2h-end-title')).toHaveText('Ada wins!');
  await expect(incoming.locator('.h2h-end-line')).toHaveText('You gave up');
  await outgoing.getByRole('button', { name: 'Result and replay' }).first().click();
  await expect(outgoing.locator('.h2h-end-title')).toHaveText('You win!');
  await expect(outgoing.locator('.h2h-end-line')).toHaveText('Bo gave up');
});
