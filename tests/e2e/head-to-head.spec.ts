import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { openPhoneMenu } from './helpers.js';

const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

test.use({ actionTimeout: 10_000 });

// Pages 51–52 (step 10.7): a chess challenge between two phones ends in an agreed draw, the one who asks gets a rematch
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
  const form = ada.getByRole('dialog', { name: 'Challenge', exact: true });
  await form.getByRole('group', { name: 'Who' }).getByRole('button', { name: 'Bo', exact: true }).click();
  await form.getByRole('button', { name: 'Chess', exact: true }).click();
  await form.getByRole('button', { name: 'Challenge Bo' }).click();
  const incoming = await challenges(bo);
  // Play on Bo's row accepts and opens the match; on Ada's it opens it.
  await incoming.getByRole('button', { name: 'Play', exact: true }).click();
  await outgoing.getByRole('button', { name: 'Play', exact: true }).click();

  // The match line (page 52): you against them, the ring on whose move it is; Ada plays white and moves first.
  await expect(outgoing.getByRole('group', { name: 'Ada vs Bo' })).toContainText('White');
  await expect(outgoing.locator('.h2h-turn.mine')).toHaveText('Your move');
  await expect(incoming.locator('.h2h-turn')).toHaveText('Ada is thinking…');
  // Ada offers a draw from ⋯; she cannot take her own offer, Bo can.
  await outgoing.getByRole('button', { name: 'More' }).click();
  await ada.getByRole('dialog', { name: 'Chess with Bo' }).getByRole('button', { name: 'Offer a draw' }).click();
  await outgoing.getByRole('button', { name: 'More' }).click();
  await expect(ada.getByRole('dialog', { name: 'Chess with Bo' }).getByRole('button', { name: 'Draw offered · take back' })).toHaveAttribute('aria-pressed', 'true');
  await ada.keyboard.press('Escape');
  await expect(ada.getByRole('dialog', { name: 'Chess with Bo' })).toBeHidden();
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
  await incoming.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(incoming.locator('.h2h-turn')).toHaveText('Ada is thinking…');

  // Giving up asks first: Keep playing changes nothing; Give up ends it and Ada wins.
  await incoming.getByRole('button', { name: 'More' }).click();
  await bo.getByRole('dialog', { name: 'Chess with Ada' }).getByRole('button', { name: 'Give up', exact: true }).click();
  const sheet = bo.getByRole('dialog', { name: 'Give up?' });
  await expect(sheet).toContainText('Ada wins the match. You can’t undo this.');
  await sheet.getByRole('button', { name: 'Keep playing' }).click();
  await expect(sheet).toBeHidden();
  await incoming.getByRole('button', { name: 'More' }).click();
  await bo.getByRole('dialog', { name: 'Chess with Ada' }).getByRole('button', { name: 'Give up', exact: true }).click();
  await sheet.getByRole('button', { name: 'Give up', exact: true }).click();
  await expect(incoming.locator('.h2h-end-title')).toHaveText('Ada wins!');
  await expect(incoming.locator('.h2h-end-line')).toHaveText('You gave up');
  await outgoing.getByRole('button', { name: 'Result: Chess with Bo' }).first().click();
  await expect(outgoing.locator('.h2h-end-title')).toHaveText('You win!');
  await expect(outgoing.locator('.h2h-end-line')).toHaveText('Bo gave up');
});
