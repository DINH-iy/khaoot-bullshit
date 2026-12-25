import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { HOST_SCREEN, chooseOption, closeRoundsByHand, expectPhoneScores, openHostFold, openPhoneMenu, openHostTool, dashedCode, openRoomFor, goOnAfterClose } from './helpers.js';

const ownerToken = process.env['LOCAL_OWNER_TOKEN'];
if (!ownerToken || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

test('the start page signs in the local owner on both loopback addresses', async ({ page, baseURL }) => {
  for (const hostname of ['127.0.0.1', 'localhost']) {
    const local = new URL(baseURL!);
    local.hostname = hostname;
    await page.goto(local.href);
    const headers = { origin: local.origin, 'x-party-request': '1', 'sec-fetch-site': 'same-origin' };
    expect((await page.request.get(new URL('/api/host', local).href, { headers })).status()).toBe(401);
    expect((await page.request.post(new URL('/api/host/claim-local', local).href, { headers: { ...headers, 'x-forwarded-for': '192.0.2.1' }, data: {} })).status()).toBe(403);
    expect((await (await page.request.get(new URL('/api/host/access', local).href, { headers })).json()).data).toEqual({ role: null, localSignIn: true });
    expect((await (await page.request.get(new URL('/api/host/access', local).href, { headers: { ...headers, 'x-forwarded-for': '192.0.2.1' } })).json()).data).toEqual({ role: null, localSignIn: false });
    const claiming = page.waitForResponse(new URL('/api/host/claim-local', local).href);
    await page.getByRole('button', { name: 'Sign in as owner' }).click();
    expect((await claiming).ok()).toBe(true);
    await expect(page).toHaveURL(new URL('/?host=1', local).href);
    await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Choose a game' })).toBeVisible();
    expect((await (await page.request.get(new URL('/api/host/access', local).href, { headers })).json()).data).toMatchObject({ role: 'owner', localSignIn: false });
    const cookie = (await page.context().cookies(`${local.origin}/api/host`)).find(item => item.name === 'party_owner');
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.value).not.toBe(ownerToken);
    const forwarded = { ...headers, forwarded: 'for=192.0.2.1' };
    expect((await (await page.request.get(new URL('/api/host/access', local).href, { headers: forwarded })).json()).data).toEqual({ role: null, localSignIn: false });
    expect((await page.request.get(new URL('/api/host/people', local).href, { headers: forwarded })).status()).toBe(401);
  }
});

test('the test bench keeps adding phones in two columns (past four they scroll) and keeps reactions inside a phone', async ({ page, baseURL }) => {
  test.skip(test.info().project.name === 'android-chrome', 'The many-phone bench is exercised on the desktop.');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  await openRoomFor(page, 'Timed quiz');
  await openHostFold(page, 'Shared screen & invite');
  const url = await page.getByRole('link', { name: 'Open test bench ↗' }).getAttribute('href');
  await page.evaluate(() => localStorage.setItem('party_bench_phones', '8'));
  await page.goto(url!);

  // No 4-phone cap (board 29): the stored 8 stay, and one more can be added.
  await expect(page.getByRole('button', { name: 'One phone more' })).toBeEnabled();
  const phones = page.locator('.bench-phone');
  await expect(phones).toHaveCount(8);
  const model = page.getByRole('combobox', { name: 'Phone model' });
  await model.click();
  await page.getByRole('option', { name: 'iPhone SE · 375 × 667', exact: true }).click();
  await expect.poll(() => page.locator('.bench-screen').evaluateAll(screens => screens.every(screen =>
    Math.abs(screen.clientWidth / screen.clientHeight - 375 / 667) < .005 &&
    (screen.firstElementChild as HTMLElement).offsetWidth === 375))).toBe(true);
  await model.click();
  await page.getByRole('option', { name: 'iPhone 14 / 13 · 390 × 844', exact: true }).click();
  const boxes = await phones.evaluateAll(items => items.map(item => item.getBoundingClientRect().toJSON() as DOMRect));
  expect(boxes[0]!.y).toBe(boxes[1]!.y);
  expect(boxes[2]!.y).toBe(boxes[3]!.y);
  expect(boxes[2]!.y).toBeGreaterThan(boxes[0]!.y);
  // Two rows fit; the rest scroll in the phones column, never sideways.
  expect(await page.locator('.bench-phones').evaluate(element => element.scrollWidth <= element.clientWidth && element.scrollHeight > element.clientHeight)).toBe(true);
  await page.evaluate(() => localStorage.setItem('party_bench_phones', '4'));
  await page.reload();
  await expect(phones).toHaveCount(4);

  const first = page.frameLocator('iframe[title="Phone of Player 1"]');
  await first.getByRole('navigation', { name: 'Phone menu' }).getByRole('button', { name: 'React', exact: true }).click();
  const tray = first.getByRole('dialog', { name: 'React', exact: true });
  await expect(tray).toBeVisible();
  expect(await tray.locator('.reaction-grid').last().evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
  await tray.getByRole('button', { name: /TY FOR TUTORIAL/ }).click();
  const host = page.frameLocator('iframe[title="Host screen"]');
  await page.setViewportSize({ width: 1050, height: 900 });
  const manage = host.getByRole('button', { name: 'Manage Player 1', exact: true });
  await manage.click();
  // The lobby's player menu (board LobbyHostRequest): Rename or new photo opens the form in its place, inside the screen.
  const tools = host.getByRole('dialog', { name: 'Manage Player 1' });
  await tools.getByRole('button', { name: 'Rename or new photo' }).click();
  await expect(tools.getByLabel('Display name')).toHaveValue('Player 1');
  expect(await tools.evaluate(item => { const box = item.getBoundingClientRect();
    return box.left >= 0 && box.right <= innerWidth && item.scrollWidth <= item.clientWidth; })).toBe(true);
  const reaction = host.locator('.reactions-overlay .reaction').filter({ hasText: 'TY FOR TUTORIAL' });
  await expect(reaction).toContainText('Player 1');
  expect(await reaction.evaluate(element => {
    const bounds = element.getBoundingClientRect();
    return bounds.left >= 0 && bounds.top >= 0 && bounds.right <= innerWidth && bounds.bottom <= innerHeight;
  })).toBe(true);
});

test('an assigned host phone still answers and can close a round with immediate auto-reveal', async ({ browser, page, baseURL }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  const hostContext = await browser.newContext(HOST_SCREEN);
  const host = await hostContext.newPage();
  try {
    await host.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
    await openRoomFor(host, 'Timed quiz');
    const roomCode = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
    await closeRoundsByHand(host);
    await page.goto(`/?code=${roomCode}`);
    await page.getByLabel('Your name').fill('Playing host');
    await page.getByRole('button', { name: 'Join', exact: true }).click();

    await expect(host.getByText('Playing host · connected', { exact: false })).toBeVisible();
    const phonePicker = host.getByRole('combobox', { name: 'Host phone', exact: true });
    await chooseOption(phonePicker, { label: 'Playing host' });
    const menu = page.getByRole('button', { name: 'Host controls', exact: true });
    const controls = page.getByRole('dialog', { name: 'Host controls' });
    await menu.click();
    await controls.getByLabel('Automatically reveal results').click();
    await expect(controls.getByLabel('Reveal delay in seconds')).toHaveValue('0');
    await controls.getByRole('button', { name: 'Start the game' }).click();

    await page.getByRole('radio', { name: 'Saturn', exact: true }).check();
    await page.getByRole('button', { name: /^(Save|Send)$/ }).click();
    await expect(page.getByText('Your answer is in!')).toBeVisible();
    await menu.click();
    await controls.getByRole('button', { name: 'Close answers' }).click();
    await expect(page.getByRole('region', { name: 'Round results' })).toContainText('Saturn it was');
    // The host's screen shows the shared screen's reveal.
    await expect(host.getByRole('region', { name: 'Shared screen right now' })).toContainText('Playing host knew it');
  } finally { await hostContext.close(); }
});

test('ranked ballots preserve the saved choices and advance result cards on the timer', async ({ browser, page: host, baseURL }) => {
  await host.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  await expect(host.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const headers = { 'x-party-request': '1', origin: baseURL! };
  const gameId = randomUUID();
  const title = 'Ranked answers';
  const draft = await host.request.post('/api/host/games', { headers, data: { gameId, title, startFrom: null } });
  expect(draft.ok()).toBe(true);
  const definition = {
    formatVersion: 1, title, startNodeKey: 'write',
    nodes: [
      { key: 'write', stages: [{ kind: 'collect', key: 'write', prompt: 'Write a joke', durationMs: null, input: { kind: 'text', maxLength: 100 }, scoring: { kind: 'none' } }] },
      { key: 'vote', stages: [{ kind: 'vote', key: 'vote', prompt: 'Rank the jokes', durationMs: null, source: { nodeKey: 'write', stageKey: 'write' }, awardPerVoteMilli: '1000', voteMode: 'ranked', voteLimit: 2, resultCards: 4 }] },
    ],
    edges: [{ key: 'write-to-vote', from: 'write', to: 'vote' }],
  };
  const saved = await host.request.put(`/api/host/games/${gameId}/draft`, { headers, data: { expectedRevision: (await draft.json()).data.revision, definition } });
  expect(saved.ok(), await saved.text()).toBe(true);
  expect((await host.request.post(`/api/host/games/${gameId}/publish`, { headers, data: { expectedRevision: (await saved.json()).data.revision } })).ok()).toBe(true);
  const sessionId = randomUUID();
  expect((await host.request.post('/api/host/rooms', { headers, data: { gameId, sessionId, commandId: randomUUID() } })).ok()).toBe(true);
  await host.goto(`/?room=${sessionId}`);
  const roomCode = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  await closeRoundsByHand(host);

  const contexts = await Promise.all(Array.from({ length: 3 }, () => browser.newContext({ viewport: { width: 375, height: 667 } })));
  try {
    const phones = await Promise.all(contexts.map(context => context.newPage()));
    const ada = phones[0]!; const bo = phones[1]!; const voter = phones[2]!;
    await Promise.all(phones.map(async (phone, i) => {
      await phone.goto(`${baseURL}/?code=${roomCode}`);
      await phone.getByLabel('Your name').fill(['Ada', 'Bo', 'Voter'][i]!);
      await phone.getByRole('button', { name: 'Join', exact: true }).click();
      await expect(phone.getByRole('heading', { name: `Room ${dashedCode(roomCode)}` })).toBeVisible();
    }));
    await host.getByRole('button', { name: 'Start the game' }).click();
    for (const [phone, joke] of [[ada, 'A joke about a seal'], [bo, 'A joke about a crab']] as const) {
      await phone.getByRole('textbox').fill(joke);
      await phone.getByRole('button', { name: /^(Save|Send)$/ }).click();
      await expect(phone.getByText('Your answer is in!')).toBeVisible();
    }
    await host.getByRole('button', { name: 'Close answers' }).click();
    await goOnAfterClose(host);
    await expect(ada.getByRole('checkbox', { name: /a seal/ })).toBeDisabled();
    await voter.getByRole('checkbox', { name: /a crab/ }).check();
    await expect(voter.getByRole('checkbox', { name: /^1\..*a crab/ })).toBeChecked();
    await voter.getByRole('checkbox', { name: /a seal/ }).check();
    await expect(voter.getByRole('checkbox', { name: /^2\..*a seal/ })).toBeChecked();
    await voter.getByRole('button', { name: 'Save my top 2' }).click();
    await expect(voter.locator('.saved-vote-badge')).toHaveCount(2);
    await voter.reload();
    await expect(voter.locator('.saved-vote-badge')).toHaveCount(2);
    await host.getByRole('button', { name: 'Close answers' }).click();
    await host.getByRole('button', { name: 'Reveal results' }).click();

    const results = voter.getByRole('region', { name: 'Round results' });
    // The phone follows the cards on screen (page 40): the most points first, then the next on the timer.
    await expect(results.getByRole('region', { name: 'Bo’s answer is on' })).toContainText('1 of 2');
    await expect(results).toContainText('A joke about a crab');
    await expect(results.getByRole('region', { name: 'Ada’s answer is on' })).toContainText('2 of 2', { timeout: 15_000 });
    await expect(results).toContainText('A joke about a seal');
  } finally { await Promise.all(contexts.map(context => context.close())); }
});

test('owner opens a room from the host menu and stays in control of a timed stage', async ({ browser, page, baseURL }) => {
  test.setTimeout(90_000);
  // A signed-out local browser is sent back to the start page to sign in.
  await page.goto('/?host=1');
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('button', { name: 'Sign in as owner' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open room for Timed quiz' })).toHaveCount(0);

  const hostContext = await browser.newContext(HOST_SCREEN); const host = await hostContext.newPage();
  try {
    await host.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
    await expect(host.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
    await expect(host).not.toHaveURL(/owner=/);
    expect(await host.evaluate(() => document.cookie)).not.toContain('party_');
    expect((await new AxeBuilder({ page: host }).analyze()).violations).toEqual([]);
    await openRoomFor(host, 'Timed quiz');
    await expect(host.getByRole('button', { name: 'Start the game' })).toBeVisible();
    const roomCode = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
    await closeRoundsByHand(host);

    await page.goto(`/?code=${roomCode}`);
    await page.getByLabel('Your name').fill('Phone player');
    await page.getByRole('button', { name: 'Join', exact: true }).click();
    await expect(host.getByText('Phone player · connected', { exact: false })).toBeVisible();
    await host.getByRole('button', { name: 'Start the game' }).click();
    const playerTimer = page.getByRole('timer', { name: 'Time left' });
    // The phone's line shows the time alone (page 50).
    await expect(playerTimer).toHaveText(/^0:(1\d|20)$/);
    await expect(page.getByRole('toolbar', { name: 'Round tools' })).toHaveCount(0);

    await openHostTool(host, 'Set the time');
    await host.getByRole('button', { name: '+1 min' }).click();
    await expect(playerTimer).toHaveText(/^1:\d\d$/);
    await host.locator('.hr-bar').getByRole('button', { name: 'Pause', exact: true }).click();
    await expect(page.locator('.phone-line-clock.is-paused')).toBeVisible();
    await expect(playerTimer).toHaveText(/^1:\d\d$/);
    const frozen = await playerTimer.textContent();
    await page.waitForTimeout(1500);
    await expect(playerTimer).toHaveText(frozen!);
    await host.locator('.hr-bar').getByRole('button', { name: 'Resume', exact: true }).click();
    await expect(page.locator('.phone-line-clock.is-paused')).toHaveCount(0);
    await expect(playerTimer).toHaveText(/^1:\d\d$/);

    await expect(page.locator('fieldset.tiles').getByRole('radio')).toHaveCount(4);
    await page.getByRole('radio', { name: 'Saturn', exact: true }).check();
    await page.getByRole('button', { name: /^(Save|Send)$/ }).click();
    await expect(page.getByText('Your answer is in!')).toBeVisible();
    expect((await new AxeBuilder({ page: host }).analyze()).violations).toEqual([]);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

    // The host overrides the clock; the server then closes the stage by itself.
    await openHostTool(host, 'Set the time');
    await host.getByLabel('Seconds left').fill('1');
    await host.getByRole('dialog', { name: 'Time left' }).getByRole('button', { name: 'Set', exact: true }).click();
    await expect(host.getByRole('button', { name: 'Reveal results' })).toBeVisible();
    await expect(playerTimer).toHaveCount(0);
    await openHostTool(host, 'More');
    await host.getByRole('menuitem', { name: 'Reopen answers for 30 s' }).click();
    await expect(playerTimer).toHaveText(/^0:(2\d|30)$/);
    await expect(page.getByText('Your answer is in!')).toBeVisible();
    await openHostTool(host, 'Set the time');
    await host.getByRole('button', { name: 'Remove the time limit' }).click();
    // No clock runs any more (a narrow phone leaves “No time limit” out, a wide one says it).
    await expect(playerTimer.filter({ hasText: /^\d+:\d\d$/ })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(await host.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

    // Answer styles are set per round: tiles first, then a plain list, then ordering.
    // Already answered (tiles were used above): the saved choice stays on the phone, dimmed and locked.
    await expect(page.locator('fieldset.tiles').getByRole('radio', { name: 'Saturn', exact: true })).toBeDisabled();
    await host.getByRole('button', { name: 'Close answers' }).click();
    // Skipping the reveal is in the host's More menu.
    await expect(host.getByRole('button', { name: 'Reveal results' })).toBeVisible();
    await openHostTool(host, 'More');
    await host.getByRole('menuitem', { name: 'Skip this question' }).click();
    await expect(page.getByRole('radio', { name: 'Pacific', exact: true })).toBeVisible();
    await expect(page.locator('fieldset.tiles')).toHaveCount(0);
    // Moving on revealed round one: the scoreboard now counts the correct Saturn answer.
    await expectPhoneScores(page, ['Phone player (you)10']);
    await page.getByRole('radio', { name: 'Pacific', exact: true }).check();
    await page.getByRole('button', { name: /^(Save|Send)$/ }).click();
    await expect(page.getByText('1 of 1 answered')).toBeVisible();
    await host.getByRole('button', { name: 'Close answers' }).click();
    // Locked but not revealed: no answer, no new points yet.
    await expect(page.getByText('answers are locked')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Round results' })).toHaveCount(0);
    await expectPhoneScores(page, ['Phone player (you)10']);
    await host.getByRole('button', { name: 'Reveal results' }).click();
    const results = page.getByRole('region', { name: 'Round results' });
    await expect(results).toContainText('Pacific it was');
    await expect(results).toContainText('You earned 10 points this round.');
    await expectPhoneScores(page, ['Phone player (you)20']);
    await expect(host.getByRole('button', { name: 'Reopen answers' })).toHaveCount(0);
    // The host fixes a score; the player sees it without any earlier entry being edited.
    await host.getByRole('button', { name: 'Correct scores' }).click();
    await host.getByLabel('Correct score for Phone player (+ or −)').fill('-3');
    await host.getByRole('button', { name: 'Correct score', exact: true }).click();
    await expectPhoneScores(page, ['Phone player (you)17']);
    expect((await new AxeBuilder({ page: host }).analyze()).violations).toEqual([]);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await host.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(page.locator('fieldset.tiles')).toBeVisible();
    await host.getByRole('button', { name: 'Close answers' }).click();
    await goOnAfterClose(host);
    const items = page.locator('.order-list .order-label');
    await expect(items).toHaveCount(4);
    // The grips also work with the keyboard, without a drag gesture: up and down arrow keys (page 53, 29).
    const wanted = ['Mouse', 'Wolf', 'Horse', 'Hippopotamus'];
    const grip = (item: string) => page.getByRole('button', { name: new RegExp(`^Move ${item}, place`) });
    for (let target = 0; target < wanted.length; target++) {
      for (let guard = 0; guard < 4 && (await items.nth(target).textContent()) !== wanted[target]; guard++) { await grip(wanted[target]!).focus(); await page.keyboard.press('ArrowUp'); }
    }
    await expect(items).toHaveText(wanted);
    await expect(grip('Mouse')).toHaveAccessibleName('Move Mouse, place 1: up and down arrow keys');
    await items.nth(1).scrollIntoViewIfNeeded();
    const from = (await items.nth(1).boundingBox())!;
    const to = (await items.nth(0).boundingBox())!;
    const points = [from, to].map(({ x, y, width, height }) => ({ x: Math.round(x + width / 2), y: Math.round(y + height / 2) }));
    if (test.info().project.name === 'android-chrome') {
      const session = await page.context().newCDPSession(page);
      await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [points[0]!] });
      await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [points[1]!] });
      await expect(page.locator('.order-list [data-drop="before"]')).toContainText('Mouse');
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await session.detach();
    } else {
      await page.mouse.move(points[0]!.x, points[0]!.y);
      await page.mouse.down();
      await page.mouse.move(points[1]!.x, points[1]!.y, { steps: 4 });
      await expect(page.locator('.order-list [data-drop="before"]')).toContainText('Mouse');
      await page.mouse.up();
    }
    await expect(items).toHaveText(['Wolf', 'Mouse', 'Horse', 'Hippopotamus']);
    await grip('Mouse').focus(); await page.keyboard.press('ArrowUp');
    await expect(items).toHaveText(wanted);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.getByRole('button', { name: /^(Save|Send)$/ }).click();
    await expect(page.getByText('Your answer is in!')).toBeVisible();
    await page.reload();
    await expect(page.getByText('Your answer is in!')).toBeVisible();

    // The owner goes to the host menu (the p. menu; the room stays open) and can always get back in.
    await host.locator('.hr-bar').getByRole('button', { name: 'Menu' }).click();
    await host.getByRole('menuitem', { name: 'Host menu' }).click();
    await expect(page.getByText('Your answer is in!')).toBeVisible();
    await host.getByRole('button', { name: `Return to room ${dashedCode(roomCode)}` }).click();
    await expect(host.locator('.hr-room-code')).toContainText(dashedCode(roomCode));
    await expect(host.getByRole('button', { name: 'Close answers' })).toBeVisible();
  } finally { await hostContext.close(); }
});

test('the host goes back to the lobby: a fresh room with a new code, and the phone follows by itself', async ({ browser, page, baseURL }) => {
  const hostContext = await browser.newContext(HOST_SCREEN); const host = await hostContext.newPage();
  try {
    await host.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
    await openRoomFor(host, 'Timed quiz');
    const firstCode = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
    await page.goto(`/?code=${firstCode}`);
    await page.getByLabel('Your name').fill('Stays along');
    await page.getByRole('button', { name: 'Join', exact: true }).click();
    await expect(host.getByText('Stays along · connected', { exact: false })).toBeVisible();
    await host.getByRole('button', { name: 'Start the game' }).click();
    await expect(page.getByRole('timer', { name: 'Time left' })).toBeVisible();
    // It asks first, then starts over in a new lobby; the phone moves along with its name.
    await host.getByRole('button', { name: 'Back to lobby…' }).click();
    await host.getByRole('alertdialog', { name: 'Back to the lobby?' }).getByRole('button', { name: 'Yes, back to lobby' }).click();
    await expect(host.getByRole('button', { name: 'Start the game' })).toBeVisible();
    const secondCode = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
    expect(secondCode).not.toBe(firstCode);
    await expect(page.getByRole('heading', { name: `Room ${dashedCode(secondCode)}` })).toBeVisible();
    await expect(host.getByText('Stays along · connected', { exact: false })).toBeVisible();
  } finally { await hostContext.close(); }
});

test('players can save the active look, leave the room, and see host moderation changes', async ({ browser, page, baseURL }) => {
  const hostContext = await browser.newContext(HOST_SCREEN);
  const host = await hostContext.newPage();
  try {
    await host.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
    await openRoomFor(host, 'Timed quiz');
    const code = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
    await openHostFold(host, 'Room settings', 'During the game');
    await host.getByRole('switch', { name: /Players confirm their look/ }).check();
    await host.getByRole('dialog', { name: 'Room settings' }).getByRole('button', { name: 'Close', exact: true }).click();
    await page.goto(`/?code=${code}`);
    await page.getByLabel('Your name').fill('Draw and leave');
    await page.getByRole('button', { name: 'Join', exact: true }).click();
    await expect(page.getByRole('heading', { name: `Room ${dashedCode(code)}` })).toBeVisible();
    const room = page.url();
    const settings = () => page.getByRole('dialog', { name: 'Your look' });
    await page.getByRole('button', { name: 'Change my look' }).click();
    await settings().getByRole('tab', { name: 'Draw', exact: true }).click();
    const pad = settings().getByRole('application');
    await pad.focus();
    await pad.press('Space');
    await pad.press('ArrowRight');
    await pad.press('ArrowDown');
    await pad.press('Space');
    await settings().getByRole('button', { name: 'Save drawing' }).click();
    await expect(settings()).toHaveCount(0);
    await expect(host.locator('.hl-face .avatar-picture path')).not.toHaveCount(0);

    const picture = { name: 'photo.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64') };
    await page.getByRole('button', { name: 'Change my look' }).click();
    await settings().getByRole('tab', { name: 'Photo' }).click();
    await settings().getByLabel('Choose', { exact: true }).setInputFiles(picture);
    await expect(settings().locator('.look-hero img')).toBeVisible();
    await settings().getByRole('tab', { name: 'Character' }).click();
    await settings().getByRole('button', { name: 'Save my look' }).click();
    await expect(host.locator('.hl-face .avatar-picture path')).not.toHaveCount(0);

    await page.getByRole('button', { name: 'Change my look' }).click();
    await settings().getByRole('tab', { name: 'Photo' }).click();
    await settings().getByLabel('Choose', { exact: true }).setInputFiles(picture);
    await expect(settings().locator('.look-hero img')).toBeVisible();
    await settings().getByRole('button', { name: 'Save my look' }).click();
    await expect(host.locator('.hl-face .avatar-picture img')).toBeVisible();

    await host.getByRole('button', { name: 'Manage Draw and leave' }).click();
    await host.getByRole('button', { name: 'Rename or new photo' }).click();
    await host.getByLabel('Display name', { exact: true }).fill('New display name');
    await host.getByRole('button', { name: 'Save name' }).click();
    await expect(host.getByRole('button', { name: 'Manage New display name' })).toBeVisible();
    const oldPhoto = await host.locator('.hl-face .avatar-picture img').getAttribute('src');
    await host.locator('.player-moderation input[type=file]').setInputFiles(picture);
    await host.getByRole('button', { name: 'Replace photo', exact: true }).click();
    await expect(host.locator('.hl-face .avatar-picture img')).not.toHaveAttribute('src', oldPhoto!);

    const menu = await openPhoneMenu(page);
    // The menu's foot (board 51/04): This phone, and Leave in the style's “bad” colour.
    const foot = menu.locator('.menu-foot');
    await expect(foot.getByRole('button', { name: 'This phone' })).toBeVisible();
    const leave = foot.getByRole('button', { name: 'Leave', exact: true });
    const bad = await page.evaluate(() => { const probe = document.createElement('span'); probe.style.color = 'var(--r-bad)'; document.querySelector('.room')!.append(probe);
      const color = getComputedStyle(probe).color; probe.remove(); return color; });
    await expect(leave).toHaveCSS('color', bad);
    await leave.click();
    // The next page of the same sheet (board 51/18): Stay goes back to the menu, Leave goes to the join screen.
    const confirmation = page.getByRole('dialog', { name: 'Leave the room?' });
    await expect(confirmation).toContainText('Come back with the room code');
    await confirmation.getByRole('button', { name: 'Stay' }).click();
    await expect(page).toHaveURL(room);
    await expect(leave).toBeVisible();
    await leave.click();
    await confirmation.getByRole('link', { name: 'Leave', exact: true }).click();
    await expect(page).toHaveURL(new URL('/', baseURL).href);
    await page.goto(room);
    await expect(page.getByRole('heading', { name: `Room ${dashedCode(code)}` })).toBeVisible();
    await openHostFold(host, 'Room settings', 'This room');
    host.once('dialog', dialog => dialog.accept());
    await host.getByRole('button', { name: 'Close room', exact: true }).click();
    await expect(host).toHaveURL(new URL('/', baseURL).href);
    // The phone says what happened (board StRoomGone) and offers the way to another game.
    await expect(page.getByRole('heading', { name: 'This room is closed' })).toBeVisible();
    await page.getByRole('button', { name: 'Join another game' }).click();
    await expect(page).toHaveURL(new URL('/', baseURL).href);
    await expect(page.getByRole('button', { name: 'Join', exact: true })).toBeVisible();
  } finally { await hostContext.close(); }
});

test('the host on a phone (board HostPhone): the game sheet covers the dock, nothing scrolls sideways, and the lobby folds the players into a sheet', async ({ browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'One phone-sized host is enough; it sets its own size.');
  const hostContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const playerContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const host = await hostContext.newPage(); const phone = await playerContext.newPage();
  const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  try {
    await host.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
    await expect(host.getByRole('heading', { name: 'Built-in games' })).toBeAttached();
    // The title shows in the owner bar; the page's own heading stays for screen readers.
    await expect(host.getByRole('heading', { level: 1 })).toHaveCount(1);
    expect(await sideways(host)).toBe(0);
    await host.locator('.host-card').filter({ has: host.locator('.host-cover strong').getByText('Timed quiz', { exact: true }) }).first().click();
    const sheet = host.getByRole('complementary', { name: 'Timed quiz' });
    const open = sheet.getByRole('button', { name: 'Open room', exact: true });
    // Open room is on top: the owner dock does not cover it.
    const box = (await open.boundingBox())!;
    expect(await host.evaluate(([x, y]) => document.elementFromPoint(x!, y!)?.closest('.host-panel') !== null, [box.x + box.width / 2, box.y + box.height / 2])).toBe(true);
    expect((await new AxeBuilder({ page: host }).analyze()).violations).toEqual([]);
    await open.click();
    await expect(host.getByRole('button', { name: 'Start the game' }).first()).toBeVisible();
    const code = (await host.locator('.hl-code-card').innerText()).match(/[A-Z2-9]{3}-[A-Z2-9]{3}/)![0].replace('-', '');
    expect(await sideways(host)).toBe(0);

    await phone.goto(`${baseURL}/?code=${code}`);
    await phone.getByLabel('Your name').fill('Pocket player');
    await phone.getByRole('button', { name: 'Join', exact: true }).click();
    // One row for the players; it opens a sheet with who joined.
    await host.getByRole('button', { name: /^1 player/ }).click();
    await expect(host.getByRole('dialog').getByText('Pocket player', { exact: false })).toBeVisible();
    expect(await sideways(host)).toBe(0);
  } finally { await Promise.all([hostContext.close(), playerContext.close()]); }
});
