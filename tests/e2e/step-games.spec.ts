import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { closeRoundsByHand, openRoomFor, startMinigame, confirmTeams } from './helpers.js';

const ownerToken = process.env['LOCAL_OWNER_TOKEN'];
if (!ownerToken || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

test('Bar games: teams drive the bus by voting on each guess, then everyone picks left or right in secret', async ({ browser, baseURL }) => {
  test.skip(test.info().project.name === 'android-chrome', 'Two phones are emulated in separate contexts below.');
  test.setTimeout(150_000);
  const open = async (size: { width: number; height: number }) => (await browser.newContext({ viewport: size, reducedMotion: 'reduce' })).newPage();
  const host = await open({ width: 1280, height: 900 });
  await host.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  await openRoomFor(host, 'Bar games');
  const code = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  await closeRoundsByHand(host);
  const phones: Page[] = [];
  for (const name of ['Ada', 'Bo']) {
    const phone = await open({ width: 390, height: 844 }); await phone.goto(`${baseURL}/?code=${code}`);
    await phone.getByLabel('Your name').fill(name); await phone.getByRole('button', { name: 'Join', exact: true }).click();
    await expect(phone.getByRole('button', { name: 'Change my look' })).toBeVisible(); phones.push(phone);
  }
  const [ada, bo] = phones as [Page, Page];

  // The intro, then two random teams (one player each, so each is also its team's captain).
  await host.getByRole('button', { name: 'Start the game' }).click();
  await host.getByRole('button', { name: 'Next', exact: true }).click();
  await confirmTeams(host);
  await host.getByRole('button', { name: 'Next', exact: true }).click();

  // Drive the bus explains itself first: the phones say they are ready, then the host starts the round.
  for (const phone of phones) {
    await expect(phone.getByRole('region', { name: 'How it works' })).toContainText(/red or black/);
    await phone.getByRole('button', { name: /^(Got it!|Ready)$/ }).click();
    await expect(phone.getByRole('button', { name: 'You’re ready' })).toBeVisible();
  }
  // The host reads it out loud and sees who is ready.
  await expect(host.getByRole('region', { name: 'Read it out loud' })).toContainText(/red or black/);
  await expect(host.getByText('2 of 2 ready', { exact: true }).first()).toBeVisible();
  await host.getByRole('button', { name: 'Start the round' }).click();

  // Drive the bus: each team votes on its guess; a vote of everyone in the team decides at once.
  for (const phone of phones) await expect(phone.getByText('Red or black?', { exact: true })).toBeVisible({ timeout: 15_000 });
  await expect(ada.getByText(/Team vote/)).toBeVisible();
  expect((await new AxeBuilder({ page: ada }).analyze()).violations).toEqual([]);
  const guesses = [['Red', 'Black'], ['Higher', 'Lower'], ['Inside', 'Outside'], [/Hearts/, /Spades/]] as const;
  for (const [round, [forAda, forBo]] of guesses.entries()) {
    if (round === 3) {
      // Round 4 offers Rainbow exactly when the three turned cards are three different suits (the cards are dealt at random).
      const suits = (await ada.locator('.bus-cards.big .bus-card:not(.down), .bus-table .bus-card:not(.down)').evaluateAll(cards => cards.map(card => card.getAttribute('aria-label') ?? '')))
        .map(name => name.match(/of (\w+)/)?.[1]);
      await expect(ada.getByRole('button', { name: 'Rainbow' })).toHaveCount(new Set(suits).size === 3 ? 1 : 0);
    }
    await ada.getByRole('button', { name: forAda }).click(); await bo.getByRole('button', { name: forBo }).click();
    // Each guessed card is turned on the phone (and only then).
    await expect(ada.locator('.bus-cards.big .bus-card:not(.down), .bus-table .bus-card:not(.down)')).toHaveCount(round + 1);
  }
  // The game kit's Done (board MgPhoneWait): “Done! 7 sips”, the team's cards, who is still playing.
  for (const phone of phones) await expect(phone.locator('.mg-done-title')).toHaveText(/^Done! \d+ sips?$/);
  // The shared screen (here: the host) shows a row of cards per team (board MgTv_bus, each team its own bus).
  await expect(host.locator('.bus-screen > li')).toHaveCount(2);
  await expect(host.locator('.bus-screen > li.is-done')).toHaveCount(2);
  await expect(host.locator('.bus-screen > li').first().locator('.bus-card:not(.down)')).toHaveCount(4);
  await host.getByRole('button', { name: 'Close answers' }).click();
  await host.getByRole('button', { name: 'Reveal results' }).click();
  await expect(host.getByRole('region', { name: 'Round results' })).toContainText(/sips?/);
  const phoneResults = ada.getByRole('region', { name: 'Round results' });
  await expect(phoneResults.getByRole('heading', { name: 'Results', exact: true })).toHaveCount(0);
  await expect(phoneResults.locator('.bus-card')).toHaveCount(4);
  await expect(phoneResults).toContainText('Team sips');
  await expect(phoneResults.locator('.res-phone')).toHaveCount(0);
  await expect(host.getByRole('region', { name: 'Round results' }).locator('.res-play-card')).toHaveCount(8);

  // Left or right: alone, in secret. Ada and Bo pick differently: a tie, nobody wins.
  await host.getByRole('button', { name: 'Next', exact: true }).click();
  await startMinigame(host);
  for (const phone of phones) await expect(phone.getByText('What do most people pick?')).toBeVisible({ timeout: 15_000 });
  await ada.getByRole('button', { name: /Left/ }).click(); await bo.getByRole('button', { name: /Right/ }).click();
  await expect(ada.getByRole('status').filter({ hasText: 'Your choice is in.' })).toBeVisible();
  // Before the reveal nobody sees what the others chose.
  // The shared screen (board MgTv_majority): both sides with “?” and only who has picked.
  await expect(host.locator('.majority-screen')).not.toContainText(/Left|Right/);
  await expect(host.locator('.majority-screen-line')).toContainText('2 of 2 have picked');
  await host.getByRole('button', { name: 'Close answers' }).click();
  await host.getByRole('button', { name: 'Reveal results' }).click();
  await expect(host.getByRole('region', { name: 'Round results' })).toContainText(/Left/);
  await expect(phoneResults).toContainText('Tie');
});
