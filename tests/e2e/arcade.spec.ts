import { yourGames } from './helpers.js';
import { randomUUID } from 'node:crypto';
import { HEAD_TO_HEAD_KEYS, MINIGAME_KEYS } from '@party/contracts';
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

if (process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E environment required');

/** The lobby keeps its lists in sheets: the invite link sits behind the Invite players button. */
async function inviteLink(page: Page) {
  await page.getByRole('button', { name: 'Invite players' }).click();
  const sheet = page.getByRole('dialog', { name: 'Invite players' });
  // The link shows without http:// (board Arc_invite); its address is the whole link.
  const link = (await sheet.getByRole('link').getAttribute('href'))!;
  await sheet.getByRole('button', { name: 'Close' }).click();
  return link;
}
/** The leader taps the game tile and picks a game from the grid. */
async function pickGame(page: Page, name: string) {
  await page.getByRole('button', { name: /Change$/ }).click();
  await page.getByRole('dialog', { name: 'Choose a game' }).getByRole('button', { name, exact: true }).click();
}
async function openScores(page: Page) {
  await page.getByRole('button', { name: /Scores$/ }).click();
  return page.getByRole('dialog', { name: 'Scores' });
}

test('an Arcade lobby can require a password, and its leader can remove it', async ({ browser, page, baseURL }) => {
  await page.goto('/?arcade');
  // Join with a code: a hosted game's room code, on the join screen (owner, 21 Dec).
  await page.getByRole('button', { name: 'Join with a code' }).click();
  await expect(page.getByRole('button', { name: 'Join', exact: true })).toBeVisible();
  await page.goto('/?arcade');
  await page.getByRole('button', { name: 'Open a lobby' }).click();
  await page.getByLabel('Your name').fill('Lobby leader');
  const title = `Password lobby ${randomUUID().slice(0, 6)}`;
  await page.getByLabel('Lobby name').fill(title);
  await page.getByLabel('Password', { exact: true }).fill('game night');
  await page.getByRole('button', { name: 'Open the lobby' }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  const url = await inviteLink(page);
  expect(url).toMatch(/\?arcade=[a-f0-9-]{36}$/);
  const context = await browser.newContext({ baseURL });
  const friend = await context.newPage();
  try {
    await friend.goto(url);
    // A lobby with a password does not say who is in it before you join (owner, 21 Dec).
    await expect(friend.getByText('Needs a password', { exact: true })).toBeVisible();
    await expect(friend.getByText(/Lobby leader/)).toHaveCount(0);
    await friend.getByLabel('Your name').fill('Friend');
    const key = friend.getByLabel('Lobby password', { exact: true });
    await key.fill('incorrect');
    await friend.getByRole('button', { name: 'Join the lobby' }).click();
    await expect(friend.getByRole('alert')).toContainText('That password is not right. Ask the leader for it.');
    await expect(key).toHaveAttribute('aria-invalid', 'true');
    await key.fill('game night');
    await friend.getByRole('button', { name: 'Join the lobby' }).click();
    await expect(friend.getByRole('button', { name: 'Players 2' })).toBeVisible();
    await page.getByRole('button', { name: 'Lobby settings' }).click();
    const settings = page.getByRole('dialog', { name: 'Lobby settings' });
    // A password set shows as dots in the field (board Arc_lobbySettings).
    await expect(settings.getByLabel('Password', { exact: true })).toHaveAttribute('placeholder', '••••••');
    await settings.getByRole('button', { name: 'Remove password' }).click();
    await expect(settings.getByRole('status').filter({ hasText: 'Lobby password removed' })).toBeVisible();
    await settings.getByRole('button', { name: 'Close' }).click();
    await page.getByRole('button', { name: 'Invite players' }).click();
    await expect(page.getByRole('dialog', { name: 'Invite players' }).getByText('Share the password', { exact: false })).toHaveCount(0);
  } finally { await context.close(); }
});

test('the arcade: a guest opens a lobby, friends join by link, the leader locks it and runs a round, and everyone is back with the totals', async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const phone = async () => { const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' }); return { context, page: await context.newPage() }; };
  const [ann, bo, cy] = await Promise.all([phone(), phone(), phone()]);
  try {
    // From the start page into the arcade, and a lobby of one's own.
    await ann.page.goto(`${baseURL}/`);
    // The join screen links to the arcade (at the foot on a phone, in the top bar on a laptop; board JoinPhone / JoinDesktop).
    await ann.page.getByRole('link', { name: 'Arcade', exact: true }).click();
    await expect(ann.page.getByRole('heading', { name: 'Arcade', level: 1 })).toBeVisible();
    expect((await new AxeBuilder({ page: ann.page }).analyze()).violations).toEqual([]);
    await ann.page.getByRole('button', { name: 'Open a lobby' }).click();
    await ann.page.getByLabel('Your name').fill('Ann');
    // The sheet on its own (the page's heading is behind it).
    expect((await new AxeBuilder({ page: ann.page }).include('.bottom-sheet').disableRules(['page-has-heading-one']).analyze()).violations).toEqual([]);
    // A name of its own per run: lobbies of other runs (the other browser project) may still be listed.
    const title = `Ann's lobby ${randomUUID().slice(0, 6)}`;
    await ann.page.getByLabel('Lobby name').fill(title);
    await ann.page.getByRole('button', { name: 'Open the lobby' }).click();
    await expect(ann.page.getByRole('heading', { name: title })).toBeVisible();
    const link = await inviteLink(ann.page);
    expect(link).toMatch(/\/\?arcade=[0-9a-f-]{36}$/);

    // Bo follows the link; Cy finds the lobby on the arcade page.
    await bo.page.goto(link);
    await bo.page.getByLabel('Your name').fill('Bo');
    await bo.page.getByRole('button', { name: 'Join the lobby' }).click();
    // Bo sees the leader's picker read-only: Ann's choice, no way to change it or start the round.
    await expect(bo.page.getByText('Ann is choosing', { exact: false })).toBeVisible();
    await expect(bo.page.getByRole('button', { name: /Change$/ })).toHaveCount(0);
    await expect(bo.page.getByRole('button', { name: /^Play / })).toHaveCount(0);
    await expect(bo.page.getByRole('status').filter({ hasText: 'Waiting for Ann to start' })).toBeVisible();
    // The players sit behind the avatar button in the bar.
    await ann.page.getByRole('button', { name: 'Players 2' }).click();
    await expect(ann.page.getByRole('dialog', { name: 'Players (2)' })).toContainText('Bo');
    await ann.page.keyboard.press('Escape');

    // Locked: Cy cannot get in until Ann unlocks.
    const lockSwitch = async () => {
      await ann.page.getByRole('button', { name: 'Lobby settings' }).click();
      await ann.page.getByRole('switch', { name: /Lock the lobby/ }).click();
      await ann.page.keyboard.press('Escape');
    };
    await lockSwitch();
    await cy.page.goto(`${baseURL}/?arcade`);
    const card = cy.page.getByRole('listitem').filter({ hasText: title });
    await expect(card).toContainText('Locked');
    await expect(card.getByRole('button')).toHaveCount(0);
    await expect(ann.page.getByText('Locked', { exact: true })).toBeVisible();
    await lockSwitch();
    await expect(card.getByRole('button', { name: 'Join' })).toBeEnabled({ timeout: 10_000 });
    await card.getByRole('button', { name: 'Join' }).click();
    await cy.page.getByLabel('Your name').fill('Cy');
    await cy.page.getByRole('button', { name: 'Join the lobby' }).click();
    await expect(ann.page.getByRole('button', { name: 'Players 3' })).toBeVisible();
    expect((await new AxeBuilder({ page: ann.page }).analyze()).violations).toEqual([]);

    // Ann picks Left or right, and the others see her choice change (the lobby checks in every few seconds).
    await pickGame(ann.page, 'Left or right');
    await expect(bo.page.getByRole('form', { name: 'Next round' })).toContainText('Left or right', { timeout: 10_000 });
    // Every phone goes into the round by itself.
    await ann.page.getByRole('button', { name: 'Play Left or right' }).click();
    const players: Page[] = [ann.page, bo.page, cy.page];
    for (const page of players) await expect(page.getByRole('button', { name: /^(Got it!|Ready)$/ })).toBeVisible({ timeout: 15_000 });
    await expect(bo.page.getByRole('button', { name: 'Leader', exact: true })).toHaveCount(0);
    for (const page of players) await page.getByRole('button', { name: /^(Got it!|Ready)$/ }).click();
    await ann.page.getByRole('button', { name: /^Start \(3 of 3 ready\)$/ }).click();
    // While everyone plays, the leader's tools wait in the ☆ Leader menu of the round bar (the how-to-play head has its own until the round starts).
    await expect(ann.page.getByRole('region', { name: 'How it works' })).toHaveCount(0);
    await ann.page.getByRole('button', { name: 'Leader', exact: true }).click();
    await expect(ann.page.getByRole('button', { name: 'End now and count the results' })).toBeVisible({ timeout: 15_000 });
    await ann.page.keyboard.press('Escape');
    await ann.page.getByRole('button', { name: /Left/ }).click({ timeout: 15_000 });
    await bo.page.getByRole('button', { name: /Left/ }).click({ timeout: 15_000 });
    await cy.page.getByRole('button', { name: /Right/ }).click({ timeout: 15_000 });
    // Everyone answered: the round closes by itself a moment later.
    await ann.page.getByRole('button', { name: 'Show the results' }).click();
    await expect(bo.page.getByText(/Waiting for the leader to go back to the lobby/)).toBeVisible();
    // No screen watches an arcade round: every phone shows everyone's results under its own.
    for (const page of players) {
      const results = page.getByRole('region', { name: 'Round results' });
      await expect(results.getByRole('list', { name: 'Places' })).toBeVisible();
      for (const name of ['Ann', 'Bo', 'Cy']) await expect(results.getByRole('listitem').filter({ hasText: name })).toHaveCount(1);
    }
    await ann.page.getByRole('button', { name: 'Back to the lobby' }).click();

    // Everyone is back in the lobby with the round's results and the running total.
    for (const page of players) {
      // Wait for the lobby: the round page has the phone dock's own Scores button until then.
      await expect(page.getByRole('region', { name: 'Rounds played' })).toBeVisible({ timeout: 15_000 });
      const totals = (await openScores(page)).getByRole('region', { name: 'Total in this lobby' });
      await expect(totals.getByRole('listitem').first()).toContainText(/(Ann|Bo).*10 pts.*1 win/);
    }
    await expect(cy.page.getByRole('dialog', { name: 'Scores' }).getByRole('region', { name: /Round 1: Left or right/ })).toContainText('Cy');
    // Without opening Scores, the lobby shows the round's top three.
    await cy.page.keyboard.press('Escape');
    await expect(cy.page.getByRole('article', { name: /Round 1: Left or right/ }).getByRole('listitem')).toHaveCount(3);
    await cy.page.screenshot({ path: test.info().outputPath('lobby-after-round.png') });
  } finally { await Promise.all([ann, bo, cy].map(entry => entry.context.close())); }
});

test('the arcade wears the join screen look the owner chose in admin', async ({ browser, page, baseURL }) => {
  const ownerToken = process.env['LOCAL_OWNER_TOKEN'];
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  await expect((await yourGames(page))).toBeVisible();
  const save = (look: unknown) => page.evaluate(async body => (await fetch('/api/host/site-look', { method: 'POST', headers: { 'x-party-request': '1', 'content-type': 'application/json' }, body: JSON.stringify(body) })).json(), look);
  expect(await save({ theme: { colors: { background: '#123456', accent: '#ff5500' } } })).toMatchObject({ ok: true });
  const guest = await browser.newContext({ viewport: { width: 390, height: 844 } });
  try {
    const arcade = await guest.newPage(); await arcade.goto(`${baseURL}/?arcade`);
    const main = arcade.locator('main.arcade');
    await expect(main).toHaveAttribute('style', /--r-bg1:\s*#123456/);
    await expect(main).toHaveAttribute('style', /--r-accent:\s*#ff5500/);
  } finally { await guest.close(); await save({}); }
});

test('Arcade publishes the full game catalog and plays a pool duel and a TV-only dots round', async ({ page: leader, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'Uses separate browser sessions for players and the TV.');
  test.setTimeout(90_000);
  const guest = await browser.newContext({ baseURL, reducedMotion: 'reduce' });
  const tvContext = await browser.newContext({ baseURL, reducedMotion: 'reduce' });
  try {
    const friend = await guest.newPage();
    await leader.goto('/?arcade');
    await leader.getByRole('button', { name: 'Open a lobby' }).click(); await leader.getByLabel('Your name').fill('Alex');
    await leader.getByRole('button', { name: 'Open the lobby' }).click();
    await friend.goto(await inviteLink(leader));
    await friend.getByLabel('Your name').fill('Jo');
    await friend.getByRole('button', { name: 'Join the lobby' }).click();
    await expect(leader.getByRole('button', { name: 'Players 2' })).toBeVisible();
    await leader.getByRole('button', { name: /Change$/ }).click();
    const choices = leader.getByRole('dialog', { name: 'Choose a game' });
    // Where in the world? has a group of its own, one button per way to play it.
    await expect(choices.getByRole('group', { name: 'Minigames' }).getByRole('button')).toHaveCount(MINIGAME_KEYS.length - 1);
    await expect(choices.getByRole('group', { name: 'Head-to-head' }).getByRole('button')).toHaveCount(HEAD_TO_HEAD_KEYS.length);
    await choices.getByRole('button', { name: '8-ball pool', exact: true }).click();
    await leader.getByRole('button', { name: 'Play 8-ball pool' }).click();
    // How it works comes first, once: both say they are ready.
    for (const page of [leader, friend]) await page.getByRole('button', { name: 'Ready', exact: true }).click({ timeout: 15_000 });
    await leader.getByRole('button', { name: 'Start duel' }).click();
    await expect(friend.getByRole('img', { name: 'Pool table' })).toBeVisible();
    await friend.getByRole('button', { name: 'Give up', exact: true }).click();
    await friend.getByRole('dialog', { name: 'Give up?' }).getByRole('button', { name: 'Give up', exact: true }).click();
    // The duel's end shows first, then the result page with both players and the winner.
    await expect(friend.getByRole('heading', { name: 'You came 2nd' })).toBeVisible({ timeout: 15_000 });
    await expect(leader.getByRole('heading', { name: 'You won!' })).toBeVisible();
    await leader.getByRole('button', { name: 'Back to the lobby' }).last().click();
    // Wait for the lobby: the round page has the phone dock's own Scores button until then.
    await expect(leader.getByRole('region', { name: 'Rounds played' })).toBeVisible();
    await expect((await openScores(leader)).getByRole('region', { name: 'Round 1: 8-ball pool' })).toContainText(/1\. Alex/);
    await leader.keyboard.press('Escape');

    await pickGame(leader, 'Count the Dots');
    await leader.getByRole('button', { name: 'Play Count the Dots' }).click();
    await expect(friend.getByRole('button', { name: /^(Got it!|Ready)$/ })).toBeVisible();
    const displayRoute = `${new URL(friend.url()).origin}/api/arcade/rounds/${new URL(friend.url()).searchParams.get('room')}/display`;
    const denied = await friend.request.post(displayRoute, { headers: { 'x-party-request': '1', origin: baseURL! }, data: {} });
    expect(denied.ok()).toBe(false);
    // The shared screen is set up from the leader's menu in the round bar.
    await leader.getByRole('button', { name: 'Leader', exact: true }).click();
    await leader.getByRole('button', { name: 'Show on a TV or laptop' }).click();
    const screen = await tvContext.newPage();
    await screen.goto((await leader.getByRole('link', { name: 'Open the screen' }).getAttribute('href'))!);
    await leader.keyboard.press('Escape');
    await friend.getByRole('button', { name: /^(Got it!|Ready)$/ }).click();
    await leader.getByRole('button', { name: /^(Got it!|Ready)$/ }).click();
    await leader.getByRole('button', { name: 'Start (2 of 2 ready)' }).click();
    const board = screen.getByRole('img', { name: 'Dot pattern' });
    await expect(board).toBeVisible();
    await expect(friend.getByRole('img', { name: 'Dot pattern' })).toHaveCount(0);
    await expect(leader.getByRole('img', { name: 'Dot pattern' })).toHaveCount(0);
    const guess = friend.getByRole('textbox', { name: 'How many dots?' });
    await guess.fill(String(await board.locator('span').count()));
    await guess.press('Enter');
    await expect(friend.getByText(/Guess saved/)).toBeVisible();
  } finally { await Promise.all([guest.close(), tvContext.close()]); }
});

test('the leader picks a graph from the library, and Play again starts the same game anew for everyone', async ({ browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'Two phones are emulated in separate contexts below.');
  test.setTimeout(120_000);
  const phone = async () => (await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })).newPage();
  const ann = await phone(); const bo = await phone();
  try {
    await ann.goto(`${baseURL}/?arcade`); await ann.getByRole('button', { name: 'Open a lobby' }).click(); await ann.getByLabel('Your name').fill('Ann');
    await ann.getByRole('button', { name: 'Open the lobby' }).click();
    await bo.goto(await inviteLink(ann)); await bo.getByLabel('Your name').fill('Bo'); await bo.getByRole('button', { name: 'Join the lobby' }).click();
    await expect(ann.getByRole('button', { name: 'Players 2' })).toBeVisible({ timeout: 10_000 });

    // Draw the Graph: random from all collections, or one chart (questions only; the answers stay on the server).
    await pickGame(ann, 'Draw the Graph');
    await ann.getByRole('button', { name: /^Graph: Random from all collections/ }).click();
    const sheet = ann.getByRole('dialog', { name: 'Choose a graph' });
    await expect(sheet.getByRole('group', { name: 'Built in' }).getByRole('button', { name: /fictional library/ })).toBeVisible();
    await sheet.getByRole('button', { name: /^Random from all collections/ }).click();
    await expect(bo.getByRole('form', { name: 'Next round' })).toContainText('Random from all collections', { timeout: 10_000 });

    await ann.getByRole('button', { name: 'Play Draw the Graph' }).click();
    for (const page of [ann, bo]) await page.getByRole('button', { name: /^(Got it!|Ready)$/ }).click({ timeout: 15_000 });
    await ann.getByRole('button', { name: /^Start \(2 of 2 ready\)$/ }).click();
    await expect(ann.getByRole('region', { name: 'How it works' })).toHaveCount(0);
    await ann.getByRole('button', { name: 'Leader', exact: true }).click();
    await ann.getByRole('button', { name: 'End now and count the results' }).click({ timeout: 15_000 });
    await ann.getByRole('button', { name: 'Show the results' }).click();

    // Play again: both phones go through the lobby straight into round 2, a new room.
    const first = new URL(ann.url()).searchParams.get('room');
    await ann.getByRole('button', { name: 'Play again' }).click();
    // The same game again starts at once: everyone has just read how it works.
    for (const page of [ann, bo]) {
      await expect.poll(() => new URL(page.url()).searchParams.get('room'), { timeout: 20_000 }).not.toBe(first);
      await expect(page.getByRole('region', { name: /fictional library/ })).toBeVisible({ timeout: 20_000 });
      await expect(page.getByRole('button', { name: /^(Got it!|Ready)$/ })).toHaveCount(0);
    }
  } finally { await Promise.all([ann.context().close(), bo.context().close()]); }
});

test("the leader sets a game's own settings; the others see them read-only", async ({ browser, page, baseURL }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/?arcade');
  await page.getByRole('button', { name: 'Open a lobby' }).click(); await page.getByLabel('Your name').fill('Setter');
  await page.getByRole('button', { name: 'Open the lobby' }).click();
  await pickGame(page, 'Stop the clock');
  await page.getByRole('button', { name: /^Game settings .*Stop the clock$/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Stop the clock settings' });
  await sheet.getByRole('button', { name: 'More round time' }).click();
  await sheet.getByRole('button', { name: 'More stop at' }).click();
  await expect(sheet.getByRole('group', { name: 'Stop at' }).locator('output')).toHaveText('10.5 s');
  await page.screenshot({ path: 'test-results/arcade-settings-360.png' });
  await sheet.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByRole('button', { name: /^Game settings .*Stop the clock$/ })).toContainText('35 s · Own settings');
  await page.screenshot({ path: 'test-results/arcade-pick-360.png' });
  const url = await inviteLink(page);
  const context = await browser.newContext({ baseURL, viewport: { width: 360, height: 740 } });
  const friend = await context.newPage();
  try {
    await friend.goto(url);
    await friend.getByLabel('Your name').fill('Watcher');
    await friend.getByRole('button', { name: 'Join the lobby' }).click();
    await friend.getByRole('button', { name: /^Game settings .*Stop the clock$/ }).click();
    const seen = friend.getByRole('dialog', { name: 'Stop the clock settings' });
    await expect(seen.getByRole('group', { name: 'Stop at' }).locator('output')).toHaveText('10.5 s');
    await expect(seen.getByRole('button', { name: 'More stop at' })).toBeDisabled();
  } finally { await context.close(); }
  // The round starts (that it plays with these settings is checked against the database in the server tests).
  await page.getByRole('button', { name: /^Play Stop the clock/ }).click();
  await expect(page.getByRole('button', { name: 'Ready', exact: true })).toBeVisible();
  await expect(page.getByText('Stop at 10.50')).toBeVisible();
});

test('Galgje and Undercover play in an arcade lobby of three phones, run by the leader without a host', async ({ browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'Three phones are emulated in separate contexts below.');
  test.setTimeout(150_000);
  const phone = async () => (await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })).newPage();
  const [ann, bo, cy] = [await phone(), await phone(), await phone()] as [Page, Page, Page];
  try {
    await ann.goto('/?arcade'); await ann.getByRole('button', { name: 'Open a lobby' }).click(); await ann.getByLabel('Your name').fill('Ann');
    await ann.getByRole('button', { name: 'Open the lobby' }).click();
    const link = await inviteLink(ann);
    for (const [page, name] of [[bo, 'Bo'], [cy, 'Cy']] as const) { await page.goto(link); await page.getByLabel('Your name').fill(name); await page.getByRole('button', { name: 'Join the lobby' }).click(); }
    await expect(ann.getByRole('button', { name: 'Players 3' })).toBeVisible({ timeout: 10_000 });

    // Galgje: everyone guesses on their own phone; the leader ends the round and shows the word.
    await pickGame(ann, 'Hangman');
    await ann.getByRole('button', { name: 'Play Hangman' }).click();
    for (const page of [ann, bo, cy]) await page.getByRole('button', { name: /^(Got it!|Ready)$/ }).click({ timeout: 15_000 });
    await ann.getByRole('button', { name: /^Start \(3 of 3 ready\)$/ }).click();
    for (const page of [ann, bo, cy]) await page.getByRole('button', { name: 'Letter E', exact: true }).click({ timeout: 15_000 });
    await expect(bo.getByRole('img', { name: /^Gallows: [01] of 7 wrong$/ }).first()).toBeVisible();
    await ann.getByRole('button', { name: 'Leader', exact: true }).click();
    await ann.getByRole('button', { name: 'End now and count the results' }).click();
    await ann.getByRole('button', { name: 'Show the results' }).click();
    await expect(cy.getByText('The word was').first()).toBeVisible();
    // A few seconds later every phone lists what everyone did: each player's letters.
    const hangmanResults = cy.getByRole('region', { name: 'Round results' });
    await expect(hangmanResults).toBeVisible({ timeout: 15_000 });
    await expect(hangmanResults.getByText(/tried E/)).toHaveCount(3);
    if (process.env['ARCADE_SHOTS']) await cy.screenshot({ path: `${process.env['ARCADE_SHOTS']}/hangman-result.png` });
    await ann.getByRole('button', { name: 'Back to the lobby' }).last().click();

    // Undercover: each phone its own word; clues in turn; everyone votes; with three players one vote decides.
    await expect(ann.getByRole('button', { name: /Change$/ })).toBeVisible({ timeout: 15_000 });
    await pickGame(ann, 'Undercover');
    await ann.getByRole('button', { name: 'Play Undercover' }).click();
    for (const page of [ann, bo, cy]) await page.getByRole('button', { name: /^(Got it!|Ready)$/ }).click({ timeout: 15_000 });
    await ann.getByRole('button', { name: /^Start \(3 of 3 ready\)$/ }).click();
    for (const page of [ann, bo, cy]) { await page.getByRole('button', { name: 'Show my word' }).click({ timeout: 15_000 }); await expect(page.locator('.uc-word-text')).toHaveText(/\S/); }
    for (let tries = 0; tries < 40 && !await ann.getByText(/Vote someone out/).count(); tries++) {
      for (const page of [ann, bo, cy]) { const button = page.getByRole('button', { name: 'I said it' }); if (await button.count()) { await button.click(); await expect(button).toHaveCount(0); break; } }
      await ann.waitForTimeout(250);
    }
    await ann.getByRole('button', { name: /^Bo/ }).click();
    await bo.getByRole('button', { name: /^Ann/ }).click();
    await cy.getByRole('button', { name: /^Bo/ }).click();
    await expect(cy.getByText(/The (civilians|impostors) win!/)).toBeVisible();
    // The round closes by itself once decided; the leader shows the results with both words.
    await ann.getByRole('button', { name: 'Show the results' }).click({ timeout: 15_000 });
    await expect(bo.getByText(/The words: /)).toBeVisible();
    // Then everyone's role, word and last vote.
    const undercoverResults = bo.getByRole('region', { name: 'Round results' });
    await expect(undercoverResults).toBeVisible({ timeout: 15_000 });
    await expect(undercoverResults.getByRole('listitem').filter({ has: bo.getByText('Cy', { exact: true }) })).toContainText('voted Bo');
    await expect(undercoverResults.getByRole('listitem').filter({ has: bo.getByText('Bo (you)', { exact: true }) })).toContainText(/(Civilian|Undercover) · “[^”]+” · voted Ann/);
    if (process.env['ARCADE_SHOTS']) await bo.screenshot({ path: `${process.env['ARCADE_SHOTS']}/undercover-result.png` });
  } finally { await Promise.all([ann, bo, cy].map(page => page.context().close())); }
});

test('Play alone starts any minigame in a lobby of one, kept out of the open lobbies; the leaderboards have a page of their own (page 26)', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  try {
    const page = await context.newPage();
    await page.goto(`${baseURL}/?arcade`);
    // The leaderboards: Most wins and Best results, then back.
    await page.getByRole('button', { name: 'Leaderboards' }).click();
    await expect(page).toHaveURL(/\?arcade=leaderboards$/);
    await expect(page.getByRole('heading', { name: 'Leaderboards', level: 1 })).toBeVisible();
    await expect(page.getByText(/Only people who play with a personal key are on these/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Most wins' })).toHaveAttribute('aria-pressed', 'true');
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.getByRole('button', { name: 'Back to the arcade' }).click();
    await expect(page.getByRole('heading', { name: 'Arcade', level: 1 })).toBeVisible();

    // Play alone: every minigame; those that need teams or more players cannot be picked.
    await page.getByRole('button', { name: 'Play alone' }).click();
    const sheet = page.getByRole('dialog', { name: 'Play alone' });
    await expect(sheet.getByText('Minigames · 20')).toBeVisible();
    await expect(sheet.getByRole('button', { name: /^Pass the pencil/ })).toBeDisabled();
    await expect(sheet.getByRole('button', { name: /^Undercover/ })).toBeDisabled();
    await expect(sheet.getByRole('button', { name: /^Drive the bus/ })).toBeEnabled();
    expect((await new AxeBuilder({ page }).include('.bottom-sheet').disableRules(['page-has-heading-one']).analyze()).violations).toEqual([]);
    await sheet.getByRole('button', { name: 'Tap race', exact: true }).click();
    // Straight into the round's room, as the only player.
    await expect(page).toHaveURL(/\?room=[0-9a-f-]{36}$/, { timeout: 15_000 });
    // The lobby behind it is not listed for anyone else.
    const other = await browser.newContext();
    try {
      const lobbies = await (await other.request.get(`${baseURL}/api/arcade`, { headers: { 'x-party-request': '1' } })).json();
      expect(lobbies.data.lobbies.some((lobby: { title: string }) => lobby.title.endsWith('plays alone'))).toBe(false);
    } finally { await other.close(); }
  } finally { await context.close(); }
});

test('a round on a laptop is one column in the middle, and the leader menu opens under its button', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ viewport: { width: 1600, height: 900 } });
  try {
    const page = await context.newPage();
    await page.goto(`${baseURL}/?arcade`);
    await page.getByRole('button', { name: 'Play alone' }).click();
    await page.getByRole('dialog', { name: 'Play alone' }).getByRole('button', { name: /^Reaction/ }).first().click();
    const ready = page.getByRole('button', { name: 'Ready', exact: true });
    await expect(ready).toBeVisible({ timeout: 15_000 });
    const box = (await ready.boundingBox())!;
    expect(box.width).toBeLessThanOrEqual(560);
    expect(Math.abs(box.x + box.width / 2 - 800)).toBeLessThan(12);
    for (const width of [1600, 390, 360, 320]) {
      await page.setViewportSize({ width, height: 800 });
      const button = page.getByRole('button', { name: 'Leader', exact: true });
      await button.click();
      const menu = page.getByRole('dialog', { name: 'Leader tools' });
      await expect(menu).toBeVisible();
      if (process.env['ARCADE_SHOTS']) await page.screenshot({ path: `${process.env['ARCADE_SHOTS']}/w${width}.png` });
      const pill = (await button.boundingBox())!; const panel = (await menu.boundingBox())!;
      expect(panel.y).toBeGreaterThanOrEqual(pill.y + pill.height);
      expect(panel.y - pill.y - pill.height).toBeLessThan(24);
      expect(panel.x).toBeGreaterThanOrEqual(0);
      expect(panel.x + panel.width).toBeLessThanOrEqual(width);
      await page.keyboard.press('Escape');
      await expect(menu).toHaveCount(0);
    }
  } finally { await context.close(); }
});

test("after a game's own reveal every phone gets the result page with everyone's answer", async ({ browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'Two phone contexts are created for this round.');
  test.setTimeout(90_000);
  const phone = async () => { const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' }); return { context, page: await context.newPage() }; };
  const [ann, bo] = await Promise.all([phone(), phone()]);
  try {
    await ann.page.goto('/?arcade');
    await ann.page.getByRole('button', { name: 'Open a lobby' }).click(); await ann.page.getByLabel('Your name').fill('Ann');
    await ann.page.getByRole('button', { name: 'Open the lobby' }).click();
    await bo.page.goto(await inviteLink(ann.page));
    await bo.page.getByLabel('Your name').fill('Bo');
    await bo.page.getByRole('button', { name: 'Join the lobby' }).click();
    await expect(ann.page.getByRole('button', { name: 'Players 2' })).toBeVisible();
    await pickGame(ann.page, 'Heads or Tails');
    await ann.page.getByRole('button', { name: 'Play Heads or Tails' }).click();
    await Promise.all([ann.page, bo.page].map(page => page.getByRole('button', { name: /^(Got it!|Ready)$/ }).click()));
    await ann.page.getByRole('button', { name: 'Start (2 of 2 ready)' }).click();
    await ann.page.getByRole('button', { name: 'Heads', exact: true }).click();
    await bo.page.getByRole('button', { name: 'Tails', exact: true }).click();
    // The leader ends the round early from the leader menu: the coin is flipped at once.
    await ann.page.getByRole('button', { name: 'Leader', exact: true }).click();
    await ann.page.getByRole('button', { name: 'End now and count the results' }).click();
    // The coin first, on its own…
    await expect(bo.page.locator('.mg-personal-result')).toBeVisible();
    await expect(bo.page.getByText('Round 1 · Heads or Tails')).toHaveCount(0);
    // …then each phone lists what everyone picked (the arcade's result page).
    for (const { page } of [ann, bo]) {
      await expect(page.getByText('Round 1 · Heads or Tails')).toBeVisible({ timeout: 15_000 });
      const results = page.getByRole('region', { name: 'Round results' });
      await expect(results.getByRole('listitem').filter({ hasText: 'Ann' })).toContainText('Heads');
      await expect(results.getByRole('listitem').filter({ hasText: 'Bo' })).toContainText('Tails');
    }
    await bo.page.screenshot({ path: test.info().outputPath('coin-result.png') });
  } finally { await Promise.all([ann.context.close(), bo.context.close()]); }
});
