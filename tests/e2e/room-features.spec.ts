import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { closeHostFold, openHostFold, openPhoneMenu, openRoomFor } from './helpers.js';

const ownerToken = process.env['LOCAL_OWNER_TOKEN'];
if (!ownerToken || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

test('the host keeps scores secret, players react on the big screen, and a round ends once everyone answered', async ({ page, baseURL, browser }) => {
  test.setTimeout(90_000);
  const hostContext = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' }); const host = await hostContext.newPage();
  try {
    await host.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
    await expect(host.getByText('about', { exact: false }).first()).toBeVisible();
    await expect(host.getByRole('heading', { name: 'Choose a game' })).toBeVisible();
    expect((await new AxeBuilder({ page: host }).analyze()).violations).toEqual([]);
    await openRoomFor(host, 'Timed quiz');
    const roomCode = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
    await openHostFold(host, 'Room settings', 'During the game');
    await host.getByLabel('Players see the scores during the game').uncheck();

    await page.goto(`/?code=${roomCode}`);
    await page.getByLabel('Your name').fill('Rea');
    await page.getByRole('button', { name: 'Join', exact: true }).click();
    const dock = await openPhoneMenu(page);
    await expect(dock.getByRole('button', { name: 'Players', exact: true })).toBeVisible();
    await expect(dock.getByRole('button', { name: 'Scores', exact: true })).toHaveCount(0); // scores are secret

    // A reaction from the phone floats up on the host screen.
    await (await openPhoneMenu(page)).getByRole('button', { name: 'React' }).click();
    await page.getByRole('dialog', { name: 'Send a reaction' }).getByRole('button', { name: 'Send 🔥' }).click();
    await expect(host.locator('.reactions-overlay')).toContainText('🔥');
    // The soundboard under the reactions: the sound plays on the host's screen (no shared screen here), which names who played it.
    await page.getByRole('dialog', { name: 'Send a reaction' }).getByRole('button', { name: 'Sounds', exact: true }).click();
    await page.getByRole('dialog', { name: 'Send a reaction' }).getByRole('button', { name: 'Play Air horn on the shared screen' }).click();
    await expect(host.getByRole('status').filter({ hasText: '🔊 Rea: Air horn' })).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Send a reaction' }).getByText(/Next sound in \d+ s/)).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Send a reaction' }).getByRole('button', { name: 'Play Fanfare on the shared screen' })).toBeDisabled();
    if (process.env['TEAM_SHOTS']) await page.screenshot({ path: `${process.env['TEAM_SHOTS']}/soundboard-phone.png` });
    await page.getByRole('dialog', { name: 'Send a reaction' }).getByRole('button', { name: 'Close' }).click();
    // The host blocks a reaction: it disappears from the phone.
    await host.getByText('Allowed reactions', { exact: true }).click();
    await host.getByRole('button', { name: '🔥, allowed' }).click();
    await (await openPhoneMenu(page)).getByRole('button', { name: 'React' }).click();
    await expect(page.getByRole('button', { name: 'Send 🔥' })).toHaveCount(0);
    await page.keyboard.press('Escape');

    // The only player answers: the round ends about 3 seconds later, without waiting for its 20 seconds.
    await closeHostFold(host);
    await host.getByRole('button', { name: 'Start the game' }).click();
    // A question round: the phone shows the round's own quiet line (the game, the time) instead of the room bar.
    await expect(page.getByRole('group', { name: 'This round' })).toContainText('left');
    await page.locator('fieldset').getByRole('radio').first().check();
    await page.getByRole('button', { name: 'Save answer', exact: true }).click();
    await expect(host.getByRole('button', { name: 'Reveal results' })).toBeVisible({ timeout: 6000 });
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    // Secret scores: the host still sees them; the phone gets none until the end.
    await host.getByRole('button', { name: 'Reveal results' }).click();
    await expect(host.getByRole('heading', { name: 'Scoreboard' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Scoreboard' })).toHaveCount(0);
    // Allowed again: the phone gets the scoreboard button and an overlay, no scrolling.
    await openHostFold(host, 'Room settings', 'During the game');
    await host.getByLabel('Players see the scores during the game').check();
    await (await openPhoneMenu(page)).getByRole('button', { name: 'Scores', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Scoreboard' })).toContainText('Rea');
  } finally { await hostContext.close(); }
});
