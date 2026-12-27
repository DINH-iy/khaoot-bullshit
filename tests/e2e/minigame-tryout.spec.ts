import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { MINIGAME_KEYS, SAMPLE_GRAPH_QUESTION, TRYOUT_GAME_KEYS } from '@party/contracts';
import { chooseOption, openHostFold, dashedCode, openRoomFor, openTryout, startMinigame } from './helpers.js';

const ownerToken = process.env['LOCAL_OWNER_TOKEN'];
if (!ownerToken || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

test('Tryout switches and replays minigames without rejoining the phones or replacing the original room', async ({ page, request, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'The bench is exercised on the desktop.');
  await page.setViewportSize({ width: 1440, height: 900 });
  const denied = await request.post('/api/host/minigame-tryout', {
    headers: { 'x-party-request': '1', origin: baseURL! }, data: { sessionId: randomUUID(), commandId: randomUUID() },
  });
  expect(denied.status()).toBe(401);

  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  await openRoomFor(page, 'Timed quiz');
  const originalRoom = await page.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent();
  await openHostFold(page, 'Shared screen & invite');
  const benchHref = await page.getByRole('link', { name: 'Open test bench ↗' }).getAttribute('href');
  await page.goto(benchHref!);

  await expect(page.getByRole('button', { name: 'Minigame Tryout', exact: true })).toHaveCount(0);
  await page.goto('/?host=1');
  await openTryout(page);
  const panel = page.getByRole('region', { name: 'Minigame Tryout' });
  const picker = panel.getByRole('combobox', { name: 'Minigame' });
  const play = panel.getByRole('button', { name: 'Play selected' });
  const replay = panel.getByRole('button', { name: 'Replay' });
  await picker.click();
  await expect(page.getByRole('listbox').getByRole('option')).toHaveCount(TRYOUT_GAME_KEYS.length);
  await picker.press('Escape');
  const host = page.frameLocator('iframe[title="Host screen"]');
  const phone = page.frameLocator('iframe[title="Phone of Player 1"]');
  const phoneFrame = page.locator('iframe[title="Phone of Player 1"]');
  const joinedUrl = await phoneFrame.getAttribute('src');

  await chooseOption(picker, 'heads-or-tails');
  await play.click();
  await startMinigame(host);
  // The guess can change until the flip, so the phone keeps the coins, Heads marked.
  await phone.getByRole('button', { name: 'Heads', exact: true }).click();
  await expect(phone.getByRole('button', { name: 'Heads', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await replay.click();
  await expect(phone.getByRole('button', { name: 'Heads', exact: true })).toHaveCount(0);
  await startMinigame(host);
  await expect(phone.getByRole('button', { name: 'Heads', exact: true })).toBeEnabled();

  await chooseOption(picker, 'relay-drawing');
  await play.click();
  await expect(host.getByRole('button', { name: /start.*teams/i })).toBeVisible();
  await expect(phoneFrame).toHaveAttribute('src', joinedUrl!);
  await expect(panel.getByText('Current round: Pass the pencil')).toBeVisible();
  await page.reload();
  await expect(panel.getByText('Current round: Pass the pencil')).toBeVisible();

  await page.goto(benchHref!);
  await expect(panel).toHaveCount(0);
  await expect(host.getByRole('heading', { name: originalRoom! })).toBeVisible();
  await expect(host.getByRole('button', { name: 'Start the game' })).toBeEnabled();
});

test('the Host menu bar can open a tryout bench directly', async ({ page, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'The bench is exercised on the desktop.');
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  await expect(page.getByRole('main').getByRole('button', { name: 'Minigame Tryout', exact: true })).toHaveCount(0);
  await openTryout(page);
  await expect(page).toHaveURL(/\?bench=/);
  await expect(page.getByRole('region', { name: 'Minigame Tryout' }).getByRole('button', { name: 'Play selected' })).toBeEnabled();
  await expect(page.getByRole('link', { name: 'Back to host menu' })).toBeVisible();
  const host = page.frameLocator('iframe[title="Host screen"]');
  const code = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  await host.getByRole('button', { name: 'Leave room', exact: true }).click();
  await host.getByRole('alertdialog', { name: 'Leave the room?' }).getByRole('link', { name: 'OK, leave' }).click();
  await expect(page).toHaveURL(/\?host=1$/);
  await expect(page.getByRole('button', { name: `Return to room ${dashedCode(code)}` })).toBeVisible();
});

test('a tryout shows the shared screen (boards Tryout_tap, Tryout_pool): the strip starts the round, which shows its results by itself', async ({ page, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'The bench is exercised on the desktop.');
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  await page.evaluate(() => localStorage.setItem('party_bench_phones', '1'));
  await openTryout(page, 'screen');
  await expect(page.getByRole('heading', { name: 'Minigame tryout', level: 1 })).toBeVisible();
  const panel = page.getByRole('region', { name: 'Minigame tryout' });
  const screen = page.frameLocator('iframe[title="Shared screen"]');
  const phone = page.frameLocator('iframe[title="Phone of Player 1"]');
  await expect(page.locator('iframe[title="Host screen"]')).toHaveCount(0);
  expect((await new AxeBuilder({ page }).include('.bench-tryout').analyze()).violations).toEqual([]);

  await chooseOption(panel.getByRole('combobox', { name: 'Minigame' }), 'tap-race');
  await panel.getByRole('button', { name: 'Play selected' }).click();
  await expect(panel.getByText('Current round: Tap race')).toBeVisible();
  // The host's step waits in the strip while the frame shows the TV.
  await panel.getByRole('button', { name: 'Start now' }).click();
  await expect(panel.getByRole('button', { name: 'Start now' })).toHaveCount(0);
  await expect(screen.getByText('Minigame · Tap race').first()).toBeVisible();
  const pad = phone.locator('.mg-tap-race .mg-pad').first();
  await expect(pad).toBeVisible({ timeout: 15_000 });
  for (let tap = 0; tap < 5; tap++) await pad.click();
  // Time is up: the round closes and reveals by itself (no Close answers in a tryout).
  await expect(phone.locator('.mg-personal-result')).toBeVisible({ timeout: 30_000 });

  // 8-ball on one phone is free play; the balls and the start are in the strip.
  await chooseOption(panel.getByRole('combobox', { name: 'Minigame' }), 'eight-ball');
  await expect(panel.getByText('One phone: free play, just you at the table.')).toBeVisible();
  await expect(panel.getByRole('radio', { name: 'Arcade' })).toHaveAttribute('aria-checked', 'true');
  await panel.getByRole('radio', { name: 'Real' }).click();
  await panel.getByRole('button', { name: 'Free play' }).click();
  await expect(screen.getByRole('img', { name: 'Pool table' })).toBeVisible();

  // The switch brings the host screen back, and the bench remembers it.
  await page.getByRole('radiogroup', { name: 'Show in the big frame' }).getByRole('radio', { name: 'Host screen' }).click();
  await expect(page.frameLocator('iframe[title="Host screen"]').getByRole('img', { name: 'Pool table' })).toBeVisible();
  await page.reload();
  await expect(page.locator('iframe[title="Host screen"]')).toBeVisible();
});

test('every hosted minigame opens and reveals a compact phone result in the bench', async ({ page, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'The bench is exercised on the desktop.');
  test.setTimeout(220_000);
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  await openTryout(page);
  const panel = page.getByRole('region', { name: 'Minigame Tryout' });
  const picker = panel.getByRole('combobox', { name: 'Minigame' });
  const host = page.frameLocator('iframe[title="Host screen"]');
  const phone = page.frameLocator('iframe[title="Phone of Player 1"]');
  await expect(picker).toBeVisible();
  await page.addStyleTag({ content: 'iframe[title="Phone of Player 1"] { width: 320px; height: 568px; }' });
  await expect.poll(() => phone.locator('body').evaluate(() => [innerWidth, innerHeight])).toEqual([320, 568]);
  const playSurface: Record<typeof MINIGAME_KEYS[number], string> = {
    reaction: '.reaction-pad', 'clap-beat': '.clap-pad', 'tap-race': '.mg-tap-race .mg-pad', 'speed-run': '.speed-pad',
    'stop-clock': '.mg-stop-clock', 'lucky-doors': '.door-picks', 'perfect-circle': '.drawing-pad', 'cut-the-line': '.mg-cut-line',
    'match-the-angle': '.mg-match-angle', 'count-the-dots': '.mg-dot-form', 'draw-the-graph': '.graph-phone',
    'heads-or-tails': '.mg-coin-phone .play-pair', 'red-or-black-roulette': '.roulette-table',
    'relay-drawing': '.mg-relay', 'brick-rally': '.brick-rally', bus: '.bus-picks', majority: '.step-majority .play-pair', hangman: '.hangman-keys', 'draw-together': '.dt-step, .dt-phone',
    // Two bench phones are too few for Undercover: it says so (the three-phone game is tested below).
    undercover: '.uc-few', 'where-in-the-world': '.geo-phone:not(.geo-phone-result)',
  };
  const overflow = (node: Element) => ({
    horizontal: node.scrollWidth - node.clientWidth,
    // No bar at the bottom during the game (page 50): the game ends above the screen's edge.
    underMenu: Math.max(0, Math.ceil(node.getBoundingClientRect().bottom - window.innerHeight)),
  });
  for (const game of MINIGAME_KEYS) {
    await picker.click();
    // The option's text, without the ✓ the chosen one has.
    const name = (await page.getByRole('listbox').locator(`[role=option][data-value="${game}"]`).textContent())!.replace('✓', '').trim();
    await picker.press('Escape');
    const selected = panel.getByText(`Current round: ${name}`, { exact: true });
    const stale = panel.getByRole('status').filter({ hasText: 'The room changed just before your action arrived' });
    const play = panel.getByRole('button', { name: 'Play selected' });
    await chooseOption(picker, game);
    await play.click();
    // The embedded host and the outer picker receive the reveal update separately.
    await expect(selected.or(stale).first()).toBeVisible();
    if (!await selected.isVisible()) {
      await chooseOption(picker, game);
      await play.click();
    }
    await expect(selected).toBeVisible();
    const title = game === 'draw-the-graph' ? SAMPLE_GRAPH_QUESTION : name!;
    for (const frame of [host, phone]) {
      const heading = frame.locator('#stage-heading');
      // Team games show a team setup title before the actual round starts.
      if (game === 'relay-drawing' || game === 'bus' || game === 'draw-together') await expect(heading).toBeVisible();
      else await expect(heading).toHaveText(title);
      const card = frame.locator('.kind-minigame');
      expect(await card.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
    }
    if (game === 'relay-drawing' || game === 'bus' || game === 'draw-together') {
      await host.getByRole('button', { name: /start.*teams/i }).click();
    }
    await startMinigame(host);
    const active = phone.locator(playSurface[game]).first();
    await expect(active).toBeVisible();
    expect(await active.evaluate(overflow), `${game} play controls`).toEqual({ horizontal: 0, underMenu: 0 });
    // It has steps of its own instead of answers that close; the whole round is in draw-together.spec.ts.
    if (game === 'draw-together') continue;
    await host.getByRole('button', { name: 'Close answers', exact: true }).click();
    await expect(active).toHaveCount(0);
    const result = phone.locator('.mg-personal-result, .dot-told, .geo-phone-result');
    await expect(result).toBeVisible();
    expect(await result.evaluate(overflow), `${game} result`).toEqual({ horizontal: 0, underMenu: 0 });
    await expect(phone.locator('.res-phone')).toHaveCount(0);
    await expect(phone.getByText('Points this round', { exact: true })).toHaveCount(0);
  }
});

test('8-ball pool starts at the table and can be rotated and replayed in place', async ({ page, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'The bench is exercised on the desktop.');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  await openTryout(page);
  const panel = page.getByRole('region', { name: 'Minigame Tryout' });
  const picker = panel.getByRole('combobox', { name: 'Minigame' });
  const play = panel.getByRole('button', { name: 'Play selected' });
  const host = page.frameLocator('iframe[title="Host screen"]');
  const first = page.frameLocator('iframe[title="Phone of Player 1"]');
  const second = page.frameLocator('iframe[title="Phone of Player 2"]');
  await chooseOption(picker, 'eight-ball');
  await play.click();
  await expect(panel.getByText('Current round: 8-ball pool')).toBeVisible();
  const table = (frame: typeof host) => frame.getByRole('img', { name: 'Pool table' });
  for (const frame of [host, first, second]) await expect(table(frame)).toHaveAttribute('data-shot', '0');
  await expect(host.getByRole('button', { name: 'Close voting' })).toHaveCount(0);

  const firstFrame = page.locator('iframe[title="Phone of Player 1"]');
  const joinedUrl = await firstFrame.getAttribute('src');
  await page.getByRole('button', { name: 'Landscape for Player 1' }).click();
  await expect.poll(() => first.locator('body').evaluate(() => [innerWidth, innerHeight])).toEqual([844, 390]);
  const shoot = await first.getByRole('button', { name: 'Shoot', exact: true }).isEnabled()
    ? first.getByRole('button', { name: 'Shoot', exact: true }) : second.getByRole('button', { name: 'Shoot', exact: true });
  await shoot.click();
  await expect(table(host)).toHaveAttribute('data-shot', '1');
  await panel.getByRole('button', { name: 'Replay' }).click();
  for (const frame of [host, first, second]) await expect(table(frame)).toHaveAttribute('data-shot', '0');
  await expect(firstFrame).toHaveAttribute('src', joinedUrl!);
  await page.getByRole('button', { name: 'Landscape for Player 1' }).click();
  await expect.poll(() => first.locator('body').evaluate(() => [innerWidth, innerHeight])).toEqual([390, 844]);
});

test('8-ball free play lets one phone shoot for both sides in landscape', async ({ page, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome' && test.info().project.name !== 'desktop-firefox', 'The bench is exercised on the desktop.');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  // Start with one seat so a second phone cannot join while the bench opens.
  await page.evaluate(() => localStorage.setItem('party_bench_phones', '1'));
  await openTryout(page);
  const panel = page.getByRole('region', { name: 'Minigame Tryout' });
  await chooseOption(panel.getByRole('combobox', { name: 'Minigame' }), 'eight-ball');
  // The balls are picked in the strip; a custom ball's values are under More 8-ball options.
  await panel.getByRole('radio', { name: 'Custom' }).click();
  await panel.getByRole('button', { name: 'More 8-ball options' }).click();
  const resistance = panel.getByRole('spinbutton', { name: 'Rolling resistance' });
  await resistance.fill('0.025');
  await resistance.press('Tab');
  await expect(resistance).toHaveValue('0.025');
  await panel.getByRole('button', { name: 'Free play' }).click();
  const phone = page.frameLocator('iframe[title="Phone of Player 1"]');
  const host = page.frameLocator('iframe[title="Host screen"]');
  const hostTable = host.getByRole('img', { name: 'Pool table' });
  await phone.getByRole('button', { name: 'Rotate table', exact: true }).click();
  const landscape = phone.getByRole('dialog', { name: 'Pool table' });
  const shoot = landscape.getByRole('button', { name: 'Shoot', exact: true });
  const aim = landscape.getByRole('slider', { name: 'Aim' });
  await expect(landscape.getByRole('status').filter({ hasText: /Side A/ })).toBeVisible();
  await expect(landscape.getByText('Break shot', { exact: true })).toBeVisible();
  const assist = landscape.getByRole('button', { name: 'Aim assist' });
  await expect(assist).toHaveAttribute('aria-pressed', 'true');
  await assist.click();
  await expect(assist).toHaveAttribute('aria-pressed', 'false');
  // Aim away from the rack so the other side takes the next shot.
  for (let turn = 0; turn < 36; turn++) await aim.press('PageUp');
  await aim.press('ArrowRight');
  await expect(aim).toHaveAttribute('aria-valuenow', '180.25');
  const power = landscape.getByRole('slider', { name: 'Power' });
  for (let step = 0; step < 7; step++) await power.press('ArrowDown');
  await expect(power).toHaveAttribute('aria-valuenow', '40');
  await landscape.getByRole('button', { name: 'Spin', exact: true }).click();
  await landscape.getByRole('button', { name: 'Cue-ball contact' }).press('ArrowUp');
  await expect(landscape.locator('output')).toContainText('height 10');
  await landscape.getByRole('button', { name: 'Done', exact: true }).click();
  await shoot.click();
  await expect(hostTable).toHaveAttribute('data-shot', '1');
  await expect(landscape.getByRole('status').filter({ hasText: /Side B/ })).toBeVisible();
  await shoot.click();
  await expect(hostTable).toHaveAttribute('data-shot', '2');
  await landscape.getByRole('button', { name: 'Exit landscape' }).click();
  await panel.getByRole('button', { name: 'Replay' }).click();
  await expect(hostTable).toHaveAttribute('data-shot', '0');
  await expect(phone.getByRole('button', { name: 'Shoot', exact: true })).toBeEnabled();
  await expect(phone.getByRole('button', { name: 'Aim assist' })).toHaveAttribute('aria-pressed', 'false');
  await chooseOption(panel.getByRole('combobox', { name: 'Starting side' }), 'right');
  await panel.getByRole('button', { name: 'Replay' }).click();
  await expect(phone.getByRole('slider', { name: 'Aim' })).toHaveAttribute('aria-valuenow', '180');
});

test('Galgje: the phone guesses letters of a hidden word; the host screen sees only the gallows and how many letters were found', async ({ page, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'The bench is exercised on the desktop.');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  await openTryout(page);
  const panel = page.getByRole('region', { name: 'Minigame Tryout' });
  await chooseOption(panel.getByRole('combobox', { name: 'Minigame' }), 'hangman');
  await panel.getByRole('button', { name: 'Play selected' }).click();
  const phone = page.frameLocator('iframe[title="Phone of Player 1"]');
  const host = page.frameLocator('iframe[title="Host screen"]');
  await startMinigame(host);
  await expect(phone.getByRole('group', { name: 'Pick a letter.' })).toBeVisible({ timeout: 15_000 });
  for (const letter of ['E', 'A', 'Q']) await phone.getByRole('button', { name: `Letter ${letter}`, exact: true }).click();
  // A guessed letter is greyed on the keyboard; the phone shows its word tiles and the gallows.
  await expect(phone.getByRole('button', { name: 'Letter E', exact: true })).toBeDisabled();
  await expect(phone.getByRole('img', { name: /^Gallows: \d of 7 wrong$/ })).toBeVisible();
  await expect(phone.locator('.hangman-word')).toBeVisible();
  // The host screen (board MgTv_hangman): a card per player with its lives and wrong count, never the letters.
  await expect(host.locator('.hangman-card-state').first()).toHaveText(/^\d+ wrong$/);
  await expect(host.locator('.hangman-word')).toHaveCount(0);
  await expect(host.getByText(/^Everyone has the same word · \d+ letters$/)).toBeVisible();
  if (process.env['TEAM_SHOTS']) { await page.waitForTimeout(800); await page.screenshot({ path: `${process.env['TEAM_SHOTS']}/hangman-bench.png` }); }
  // Guessing the whole word: a wrong word costs a life and is listed with the wrong letters.
  const before = Number((await phone.getByRole('img', { name: /^Gallows:/ }).getAttribute('aria-label'))!.match(/(\d+) of/)![1]);
  await phone.getByRole('button', { name: 'I know the word' }).click();
  await phone.getByLabel('The whole word').fill('Zzzzz');
  await phone.getByRole('button', { name: 'Guess', exact: true }).click();
  await expect(phone.getByLabel('Wrong words: ZZZZZ')).toBeVisible();
  await expect(phone.getByRole('img', { name: `Gallows: ${before + 1} of 7 wrong` })).toBeVisible();
});

test('Undercover: three phones each see their own word, give clues in turn and vote; the host can always move on', async ({ page, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'The bench is exercised on the desktop.');
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  await openTryout(page);
  await page.getByRole('button', { name: 'One phone more' }).click();
  await expect(page.locator('iframe[title="Phone of Player 3"]')).toBeVisible();
  // The third phone joins by itself before the game is dealt.
  await expect(page.frameLocator('iframe[title="Host screen"]').getByText('3 players', { exact: false }).first()).toBeVisible({ timeout: 15_000 }).catch(() => page.waitForTimeout(3000));
  const panel = page.getByRole('region', { name: 'Minigame Tryout' });
  await chooseOption(panel.getByRole('combobox', { name: 'Minigame' }), 'undercover');
  await panel.getByRole('button', { name: 'Play selected' }).click();
  const phones = [1, 2, 3].map(number => page.frameLocator(`iframe[title="Phone of Player ${number}"]`));
  const host = page.frameLocator('iframe[title="Host screen"]');
  await startMinigame(host);
  // Each phone hides its word until tapped; the host screen never has one.
  for (const phone of phones) {
    await phone.getByRole('button', { name: 'Show my word' }).click({ timeout: 15_000 });
    await expect(phone.locator('.uc-word-text')).toHaveText(/\S/);
  }
  await expect(host.locator('.uc-word')).toHaveCount(0);
  await expect(host.getByRole('button', { name: 'Skip' })).toBeVisible();
  // Clues in turn: whoever's turn it is taps that they gave theirs.
  for (let tries = 0; tries < 40 && !await phones[0]!.getByText(/Vote someone out/).count(); tries++) {
    for (const phone of phones) {
      const button = phone.getByRole('button', { name: 'I said it' });
      if (await button.count()) { await button.click(); await expect(button).toHaveCount(0); break; }
    }
    await page.waitForTimeout(250);
  }
  await expect(phones[0]!.getByText(/Vote someone out/)).toBeVisible();
  await phones[0]!.getByRole('button', { name: /^Player 2/ }).click();
  await expect(phones[0]!.getByText('You voted for Player 2.', { exact: false })).toBeVisible();
  await expect(host.getByText('1 of 3 voted', { exact: false })).toBeVisible();
  if (process.env['TEAM_SHOTS']) { await page.waitForTimeout(500); await page.screenshot({ path: `${process.env['TEAM_SHOTS']}/undercover-bench.png` }); }
  // The host counts the votes now: Player 2 is out and their role shows to everyone. With three players that decides the game.
  await host.getByRole('button', { name: 'Skip' }).click();
  await expect(phones[2]!.getByText(/Player 2 is out: (Civilian|Undercover)/)).toBeVisible();
  await expect(phones[2]!.getByText(/The (civilians|impostors) win!/)).toBeVisible();
});

test('the host keeps own Hangman words and Undercover pairs for the room in a dialog (board Rm_words), only for a game that plays them', async ({ page, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'The bench is exercised on the desktop.');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  // A quiz plays neither: no Your words (owner, 21 Dec 2026).
  await openRoomFor(page, 'Timed quiz');
  await openHostFold(page, 'Room settings', 'Host tools');
  await expect(page.getByText('Your words for this room')).toHaveCount(0);
  // A game with Hangman and Undercover.
  const headers = { 'x-party-request': '1', origin: baseURL! }; const games = `${baseURL}/api/host/games`;
  const gameId = randomUUID(); const roomId = randomUUID();
  const text = JSON.stringify({ title: `Words ${gameId.slice(0, 6)}`, scenes: [
    { id: 'guess', type: 'minigame', question: 'Guess the word', game: 'hangman', next: 'odd' }, { id: 'odd', type: 'minigame', question: 'Who is odd?', game: 'undercover' }] });
  expect((await page.request.post(`${games}/import`, { headers, data: { gameId, text } })).ok()).toBe(true);
  const draft = (await (await page.request.get(`${games}/${gameId}`, { headers })).json()).data;
  expect((await page.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: draft.revision } })).ok()).toBe(true);
  expect((await page.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId: roomId, commandId: randomUUID() } })).ok()).toBe(true);
  await page.goto(`${baseURL}/?room=${roomId}`);
  await openHostFold(page, 'Room settings', 'Host tools');
  const row = page.locator('.room-row', { hasText: 'Your words for this room' });
  await expect(row).toContainText('The game’s own words play.');
  await row.getByRole('button', { name: 'Edit…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Your words for this room' });
  const words = dialog.getByRole('list', { name: 'Hangman words' }).getByRole('listitem');
  const field = dialog.getByRole('textbox', { name: 'Add a Hangman word' });
  // Typed with commas, each word becomes a chip; one that cannot be played is skipped and said so.
  await field.fill('pizza, karaoke,');
  await expect(words).toHaveCount(2);
  await field.fill('q'); await field.press('Enter');
  await expect(dialog).toContainText('1 word skipped: too short');
  await dialog.getByRole('button', { name: 'Remove karaoke' }).click();
  await field.fill('quiz'); await field.press('Enter');
  await expect(words).toHaveText(['pizza', 'quiz']);
  await dialog.getByLabel('Pair 1: the first word').fill('zon'); await dialog.getByLabel('Pair 1: the second word').fill('maan');
  await dialog.getByRole('button', { name: 'Add a pair' }).click();
  await dialog.getByLabel('Pair 2: the first word').fill('only');
  await expect(dialog).toContainText('1 pair skipped: two different words needed');
  expect((await new AxeBuilder({ page }).include('.rw-dialog').analyze()).violations).toEqual([]);
  if (process.env['TEAM_SHOTS']) await page.screenshot({ path: `${process.env['TEAM_SHOTS']}/room-words.png` });
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(row).toContainText('In use: 2 Hangman words · 1 Undercover pairs');
  // Open again: the saved words, in use next round; Clear all and Save go back to the game's own.
  await row.getByRole('button', { name: 'Edit…' }).click();
  await expect(words).toHaveText(['pizza', 'quiz']);
  await expect(dialog).toContainText('In use next round');
  await dialog.getByRole('button', { name: 'Clear all' }).click();
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(row).toContainText('The game’s own words play.');
});
