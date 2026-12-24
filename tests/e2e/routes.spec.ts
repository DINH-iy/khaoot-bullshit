import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { closeRoundsByHand, openRoomFor, goOnAfterClose } from './helpers.js';

const ownerToken = process.env['LOCAL_OWNER_TOKEN'];
if (!ownerToken || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

test('the party votes on a route, the host announces it, and both routes rejoin at the finale', async ({ browser, baseURL }) => {
  const contexts = await Promise.all(Array.from({ length: 5 }, () => browser.newContext()));
  const [host, ada, ben, cleo, late] = await Promise.all(contexts.map(context => context.newPage())) as [Page, Page, Page, Page, Page];
  try {
    await host.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
    await openRoomFor(host, 'Friday Night Chaos');
    const roomCode = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
    await closeRoundsByHand(host);
    for (const [phone, name] of [[ada, 'Ada'], [ben, 'Ben'], [cleo, 'Cleo']] as const) {
      await phone.goto(`${baseURL}/?code=${roomCode}`);
      await phone.getByLabel('Your name').fill(name);
      await phone.getByRole('button', { name: 'Join', exact: true }).click();
      await expect(host.getByText(`${name} · connected`, { exact: false })).toBeVisible();
    }
    await host.getByRole('button', { name: 'Start the game' }).click();
    // Opening cutscene: shown everywhere, no answers; the host simply continues.
    await expect(ada.getByRole('heading', { name: 'FRIDAY NIGHT.' })).toBeVisible();
    await expect(ada.getByText('Welcome to Friday Night Chaos!', { exact: false })).toBeVisible();
    await expect(ada.getByRole('button', { name: /^(Save|Send)$/ })).toHaveCount(0);
    await expect(host.getByRole('button', { name: 'Close answers' })).toHaveCount(0);
    expect((await new AxeBuilder({ page: ada }).analyze()).violations).toEqual([]);
    await host.getByRole('button', { name: 'Next', exact: true }).click();
    await host.getByRole('button', { name: 'Close answers' }).click();
    await goOnAfterClose(host);

    // The vote: tiles on the phones; the host sees live counts, phones do not (this game shows counts at the announcement).
    await expect(ada.getByRole('heading', { name: 'Choose your challenge!' })).toBeVisible();
    // Pausing does not tell eligible voters they joined too late.
    await host.getByRole('button', { name: 'Pause', exact: true }).click();
    await expect(ada.getByText('paused', { exact: false }).first()).toBeVisible();
    await expect(ada.getByText('You joined after voting opened')).toHaveCount(0);
    await host.locator('.hr-bar').getByRole('button', { name: 'Resume', exact: true }).click();
    await expect(host.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
    // Each route tile shows its direction as an arrow icon (not a text character).
    await expect(ada.locator('.route-tiles .route-arrow svg.mark-icon')).toHaveCount(2);
    for (const [phone, label] of [[ada, 'Physical'], [ben, 'Physical'], [cleo, 'Music']] as const) {
      await phone.getByRole('radio', { name: label, exact: true }).check();
      await phone.getByRole('button', { name: 'Save vote', exact: true }).click();
      await expect(phone.getByText('Your vote is in!')).toBeVisible();
      // The chosen route stays on the phone, marked (board SPhone_route, saved).
      await expect(phone.getByRole('radio', { name: label, exact: true })).toBeChecked();
    }
    await cleo.reload();
    await expect(cleo.getByText('Your vote is in!')).toBeVisible();
    await expect(cleo.getByRole('radio', { name: 'Music', exact: true })).toBeChecked();
    await expect(host.locator('.saved-vote-badge')).toHaveCount(0);
    const hostRoute = host.getByRole('region', { name: 'Route choice' });
    // The host sees the count in the head and the votes on the routes (board STv_route).
    const hostScreen = host.getByRole('region', { name: 'Shared screen right now' });
    await expect(hostScreen).toContainText('3 of 3 voted');
    await expect(hostScreen.locator('.options-board.route li', { hasText: 'Physical' })).toContainText('2 votes · 67%');
    await expect(ada.getByRole('region', { name: 'Route choice' })).not.toContainText('Physical · ');
    // A player who joins during the vote does not vote on it.
    await late.goto(`${baseURL}/?code=${roomCode}`);
    await late.getByLabel('Your name').fill('Late');
    await late.getByRole('button', { name: 'Join', exact: true }).click();
    await expect(late.getByText('You joined after voting opened')).toBeVisible();
    expect((await new AxeBuilder({ page: ada }).analyze()).violations).toEqual([]);
    expect((await new AxeBuilder({ page: host }).analyze()).violations).toEqual([]);

    await expect(ada.getByText('answers are locked')).toHaveCount(0);
    await host.getByRole('button', { name: 'Close answers' }).click();
    await expect(hostRoute).toContainText('The party goes: Physical (by vote). Reveal to announce it.');
    await expect(ada.getByText('Voting has closed. The host announces the route.')).toBeVisible();
    await host.getByRole('button', { name: 'Announce the route' }).click();
    await expect(cleo.locator('.route-saved-vote')).toContainText('Music');
    await expect(ada.getByRole('region', { name: 'Route choice' })).toContainText('The party goes: Physical (by vote).');
    await expect(ada.getByRole('region', { name: 'Route choice' })).toContainText('Physical · 2 votes');
    await host.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(ada.getByRole('heading', { name: /^Living Sculpture/ })).toBeVisible();
    await host.getByRole('button', { name: 'Close answers' }).click();
    await goOnAfterClose(host);
    await expect(ben.getByRole('heading', { name: /^Shared finale/ })).toBeVisible();
    await host.getByRole('button', { name: 'Close answers' }).click();
    await goOnAfterClose(host);
    // Results scene: the standings take centre stage with the scene's heading.
    await expect(ben.getByRole('heading', { name: 'Results: both routes finish here' })).toBeVisible();
    await expect(ben.getByRole('region', { name: 'Results: both routes finish here' })).toContainText('Ben (you)');
    expect((await new AxeBuilder({ page: ben }).analyze()).violations).toEqual([]);
    await host.getByRole('button', { name: 'Next', exact: true }).click();
    // The end: the phone shows its own result (with the awards, or the podium alone); the final scores are behind Scores in the dock.
    await expect(ben.getByRole('region', { name: /^The (awards|podium)/ })).toContainText(/You came \d/);
    await expect(ben.getByRole('region', { name: 'Final scores' })).toHaveCount(0);
    expect(await ada.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  } finally { for (const context of contexts) await context.close().catch(() => undefined); }
});
