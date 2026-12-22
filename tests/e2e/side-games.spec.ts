import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { HOST_SCREEN, closeHostFold, openHostFold, openPhoneMenu, openRoomFor } from './helpers.js';

const ownerToken = process.env['LOCAL_OWNER_TOKEN'];
if (!ownerToken || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

test('a person’s phone joins as them, plays side games, and the game pauses them when a round starts', async ({ browser, page, baseURL }) => {
  // Both browser projects share one database: each makes its own person.
  const name = `Dinny ${test.info().project.name.split('-')[0]}`;
  const ownerContext = await browser.newContext(HOST_SCREEN); const host = await ownerContext.newPage();
  try {
    await host.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
    await expect(host.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
    await host.goto(`${baseURL}/?admin=people`);
    await host.getByRole('button', { name: 'Add person' }).click();
    const add = host.getByRole('dialog', { name: 'Add a person' });
    await add.getByLabel('Name', { exact: true }).fill(name);
    await add.getByRole('button', { name: 'Add person' }).click();
    // The key is shown once, with its sign-in link behind Copy link.
    const shown = host.getByRole('dialog', { name: `${name}’s personal key` });
    await expect(shown).toBeVisible();
    await host.waitForFunction(() => document.getAnimations().every(animation => animation.playState !== 'running'));
    expect((await new AxeBuilder({ page: host }).include('.ui-dialog').analyze()).violations).toEqual([]);
    const keyText = (await shown.locator('.aui-key').textContent())!;
    expect(keyText).toMatch(/^[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/);
    const link = `${baseURL}/#person=${keyText}`;
    await shown.getByRole('button', { name: 'Done' }).click();
    // Their page keeps the key masked until Show key.
    await host.getByRole('row', { name: new RegExp(name) }).click();
    await host.getByRole('button', { name: 'Show key' }).click();
    await expect(host.locator('.person-key')).toHaveText(keyText);

    await host.goto(`${baseURL}/?host=1`);
    await openRoomFor(host, 'Timed quiz');
    const roomCode = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
    // Side games are on and chips off in a new room; the host switches chips on in the lobby.
    await openHostFold(host, 'Room settings', 'While waiting');
    await expect(host.getByRole('dialog', { name: 'Room settings' }).getByRole('switch', { name: 'Side games', exact: true })).toHaveAttribute('aria-checked', 'true');
    const chips = host.getByRole('dialog', { name: 'Room settings' }).getByRole('switch', { name: 'Play with chips', exact: true });
    await expect(chips).toHaveAttribute('aria-checked', 'false');
    await chips.click(); await expect(chips).toHaveAttribute('aria-checked', 'true');
    await closeHostFold(host);

    // The phone opens its personal link once; the key leaves the address bar at once.
    await page.goto(link);
    await expect(page.getByRole('heading', { name: `This phone now plays as ${name}` })).toBeVisible();
    await expect(page).not.toHaveURL(/person=/);
    await page.getByRole('button', { name: 'Join a game' }).click();
    await page.getByLabel('Room code').fill(roomCode);
    await expect(page.getByText(`Playing as ${name}`)).toBeVisible();
    let releaseChallenges!: () => void;
    const challengeGate = new Promise<void>(resolve => { releaseChallenges = resolve; });
    await page.route('**/api/rooms/*/side/challenges', async route => {
      await challengeGate;
      await route.continue();
    }, { times: 1 });
    // A phone that is someone joins under that name (“Join as …”, canvas page 06).
    await page.getByRole('button', { name: `Join as ${name}`, exact: true }).click();
    await expect(host.getByText(`${name} · connected`, { exact: false })).toBeVisible();

    await (await openPhoneMenu(page)).getByRole('button', { name: 'Challenge', exact: true }).click();
    const challenges = page.getByRole('dialog', { name: 'Challenges' });
    await expect(challenges.getByRole('button', { name: 'Challenge someone' })).toBeVisible();
    await expect(challenges.getByRole('region', { name: 'Your challenges' })).toHaveAttribute('aria-busy', 'true');
    releaseChallenges();
    await expect(challenges.getByText(/^None yet/)).toBeVisible();
    await challenges.getByRole('button', { name: 'Close' }).click();
    // In the lobby the side games open from Your games (board LobbyPhone).
    await page.getByRole('button', { name: /^All \d+ games/ }).click();
    const sheet = page.getByRole('dialog', { name: 'Side games' });
    await expect(sheet.getByRole('button', { name: /Spin/ })).toHaveCount(0);
    await sheet.getByRole('button', { name: 'Slot machine', exact: true }).click();
    // Everyone starts with 200 chips (more are earned by playing).
    await expect(sheet.getByTitle('200 chips')).toBeVisible();
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await sheet.getByRole('button', { name: 'Spin for 10 chips' }).click();
    const reels = sheet.locator('.reel-strip.landing');
    await expect(reels).toHaveCount(3);
    expect(await reels.evaluateAll(elements => elements.map(element => getComputedStyle(element).animationDuration)))
      .toEqual(['0.95s', '1.45s', '1.96s']);
    await expect(sheet.getByRole('status').filter({ hasText: /You win|No luck/ })).toBeVisible();
    expect((await new AxeBuilder({ page }).include('.side-page').analyze()).violations).toEqual([]);
    // One button names the game being played and opens all games.
    await sheet.getByRole('button', { name: /choose another game/ }).click();
    await sheet.getByRole('list', { name: 'Side games' }).getByRole('button', { name: 'Leaderboard' }).click();
    await expect(sheet.getByRole('row', { name: new RegExp(name) }).first()).toContainText('10');

    // The host starts the game: the round needs the player, so the side game steps aside.
    await host.getByRole('button', { name: 'Start the game' }).click();
    await expect(sheet).toHaveCount(0);
    await expect(page.getByText('Round started: your side game is paused')).toBeVisible();
    // Opened during the round, the side game shows where it was, paused and locked (board Side_paused).
    await (await openPhoneMenu(page)).getByRole('button', { name: 'Side games', exact: true }).click();
    const paused = page.getByRole('dialog', { name: /^Side games/ });
    await expect(paused.getByRole('status').filter({ hasText: 'Paused: the game needs you right now. Your bet is kept.' })).toBeVisible();
    await expect(paused.locator('[role=region][inert]')).toHaveCount(1);
  } finally { await ownerContext.close(); }
});
