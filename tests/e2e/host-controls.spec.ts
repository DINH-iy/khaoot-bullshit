import { expect, test, type Browser, type Page } from '@playwright/test';
import { closeRoundsByHand, openRoomFor } from './helpers.js';

// The host's controls during a game (canvas page 16, step 6.3): Undo toasts, a slow connection, and the app's colours.
const ownerToken = process.env['LOCAL_OWNER_TOKEN'];
if (!ownerToken || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');
test.beforeEach(() => { test.skip(test.info().project.name !== 'desktop-chrome', 'The host’s screen is checked on the desktop.'); });

/**
 * The host page's socket, with two switches: `commands` drops the host's game commands on their way to the server;
 * `replies` lets them through but drops the server's answers (the action happens, its confirmation never arrives).
 * `ids` lists the commandId of every command sent while either switch is on.
 */
async function holdable(page: Page) {
  const hold = { commands: false, replies: false, ids: [] as string[] };
  await page.routeWebSocket(/socket\.io/, ws => {
    const server = ws.connectToServer();
    ws.onMessage(message => {
      const text = String(message);
      if (text.includes('"room.command"') && (hold.commands || hold.replies)) {
        hold.ids.push(/"commandId":"([^"]+)"/.exec(text)?.[1] ?? '');
        if (hold.commands) return;
      }
      server.send(message);
    });
    // Socket.IO answers a request with an ack packet (“43…”).
    server.onMessage(message => { if (hold.replies && String(message).startsWith('43')) return; ws.send(message); });
  });
  return hold;
}

/** The owner opens Timed quiz, one phone joins and answers the first question. */
async function playing(browser: Browser, baseURL: string, { dark = false, hold = false } = {}) {
  const hostContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: dark ? 'dark' : 'light' });
  const host = await hostContext.newPage();
  const held = hold ? await holdable(host) : null;
  await host.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  await openRoomFor(host, 'Timed quiz');
  await expect(host.getByRole('button', { name: 'Start the game' })).toBeVisible();
  const code = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  await closeRoundsByHand(host);
  const phoneContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const phone = await phoneContext.newPage();
  await phone.goto(`${baseURL}/?code=${code}`);
  await phone.getByLabel('Your name').fill('Mila');
  await phone.getByRole('button', { name: 'Join', exact: true }).click();
  await expect(host.getByText('Mila', { exact: true }).first()).toBeVisible();
  return { host, phone, held, close: async () => { await hostContext.close(); await phoneContext.close(); } };
}
async function answerFirst(host: Page, phone: Page) {
  await host.getByRole('button', { name: 'Start the game' }).click();
  await phone.getByRole('radio', { name: 'Saturn', exact: true }).check();
  await phone.getByRole('button', { name: /^(Save|Send)$/ }).click();
  await expect(phone.getByText('Your answer is in!')).toBeVisible();
  await expect(host.locator('.hr-answered strong', { hasText: '1 of 1 answered' })).toBeVisible();
}
// The host's toasts are the app's toast stack (ui/toasts.tsx), bottom right on a desktop.
const toast = (host: Page) => host.locator('.ui-toast-stack');
const heading = (host: Page) => host.locator('.hr-heading');
const nowRow = (host: Page) => host.locator('.hr-order-row.is-now .hr-order-num');

test('Undo takes back Close answers, Reveal and Next; the points and the phones go back with it', async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const { host, phone, close } = await playing(browser, baseURL!);
  try {
    await answerFirst(host, phone);
    const timer = phone.getByRole('timer', { name: 'Time left' });
    await expect(timer).toBeVisible();
    // The host's scores are in the Room panel's Scores tab; a reveal turns the panel to Round (Check the answers).
    const showScores = () => host.getByRole('complementary', { name: 'Room' }).getByRole('tab', { name: 'Scores' }).click();
    const points = host.locator('.hr-scores .score-points').first();

    // Close answers → “Answers closed · Undo”; the phone stops taking answers. Undo: the round is open again, on the phone too.
    await host.getByRole('button', { name: 'Close answers' }).click();
    await expect(heading(host)).toHaveText('Answers are closed');
    await expect(toast(host).getByRole('status').filter({ hasText: 'Answers closed' })).toBeVisible();
    await expect(timer).toHaveCount(0);
    await toast(host).getByRole('button', { name: 'Undo' }).click();
    await expect(host.getByRole('button', { name: 'Close answers' })).toBeVisible();
    await expect(timer).toBeVisible();
    await expect(toast(host).getByRole('button', { name: 'Undo' })).toHaveCount(0);

    // Reveal → its points show; Undo takes them back (new ledger entries) and the answer is hidden again.
    await host.getByRole('button', { name: 'Close answers' }).click();
    await host.getByRole('button', { name: 'Reveal results' }).click();
    await expect(heading(host)).toHaveText('The answer is revealed');
    await showScores(); await expect(points).not.toHaveText('0');
    await toast(host).getByRole('status').filter({ hasText: 'Answer revealed' }).getByRole('button', { name: 'Undo' }).click();
    await expect(heading(host)).toHaveText('Answers are closed');
    await showScores(); await expect(points).toHaveText('0');
    await expect(host.getByRole('button', { name: 'Reveal results' })).toBeVisible();

    // Next → the second question on the phone; Undo → back on the first, revealed again as it was.
    await host.getByRole('button', { name: 'Reveal results' }).click();
    await showScores(); await expect(points).not.toHaveText('0');
    await host.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(nowRow(host)).toHaveText('2');
    await expect(phone.getByRole('radio', { name: 'Saturn', exact: true })).toHaveCount(0);
    await toast(host).getByRole('status').filter({ hasText: 'Moved on' }).getByRole('button', { name: 'Undo' }).click();
    await expect(nowRow(host)).toHaveText('1');
    await expect(heading(host)).toHaveText('The answer is revealed');
    await expect(host.getByRole('button', { name: 'Next', exact: true })).toBeVisible();
    await expect(phone.getByText('Saturn').first()).toBeVisible();

    // The toast offers Undo for a few seconds only, then leaves by itself.
    await host.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(toast(host).getByRole('button', { name: 'Undo' })).toBeVisible();
    await expect(toast(host).getByRole('button', { name: 'Undo' })).toHaveCount(0, { timeout: 9000 });
    await expect(nowRow(host)).toHaveText('2');

    // A live setting changed in the Settings tab: “Saved”.
    await host.getByRole('tab', { name: 'Settings' }).click();
    await host.getByRole('switch', { name: 'Soundboard' }).click();
    await expect(toast(host).getByRole('status').filter({ hasText: 'Saved' })).toBeVisible();
  } finally { await close(); }
});

test('a step the server does not confirm says “Not confirmed yet”, is sent again with the same id, and happens once', async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const { host, phone, held, close } = await playing(browser, baseURL!, { hold: true });
  try {
    await answerFirst(host, phone);
    // The commands do not reach the server: the button keeps the action and says so; the toast and the bar too.
    held!.commands = true;
    await host.getByRole('button', { name: 'Close answers' }).click();
    const waiting = host.locator('.hr-desk-tools .hr-primary');
    await expect(waiting).toHaveText('Not confirmed yet');
    await expect(waiting).toHaveAttribute('aria-busy', 'true');
    await expect(toast(host).getByText('Not confirmed yet. Your action is kept while we reconnect.')).toBeVisible();
    await expect(host.locator('.hr-title-state')).toContainText('Slow connection · retrying');
    // It goes again by itself, with the same command id.
    await expect.poll(() => held!.ids.length, { timeout: 15_000 }).toBeGreaterThan(1);
    expect(new Set(held!.ids).size).toBe(1);
    // The connection is back: the next try is confirmed and everything clears.
    held!.commands = false; held!.ids.length = 0;
    await expect(host.getByRole('button', { name: 'Reveal results' })).toBeVisible({ timeout: 15_000 });
    await expect(toast(host).getByText('Not confirmed yet. Your action is kept while we reconnect.')).toHaveCount(0);
    await expect(host.locator('.hr-title-state')).toContainText('Connected · playing');

    // Reveal, then Next whose confirmation is lost on the way back: the server did it, the screen does not know yet.
    await host.getByRole('button', { name: 'Reveal results' }).click();
    await expect(heading(host)).toHaveText('The answer is revealed');
    await expect(toast(host).getByRole('button', { name: 'Undo' })).toHaveCount(0, { timeout: 9000 });
    held!.replies = true;
    await host.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(waiting).toHaveText('Not confirmed yet');
    await expect.poll(() => held!.ids.length, { timeout: 15_000 }).toBeGreaterThan(1);
    expect(new Set(held!.ids).size).toBe(1);
    held!.replies = false;
    // Sent again with the same id, the server answers with its first receipt: one Next, the second question (not the third).
    await expect(nowRow(host)).toHaveText('2', { timeout: 15_000 });
    await expect(waiting).not.toHaveText('Not confirmed yet');
    await expect(host.locator('.hr-order-row.is-done')).toHaveCount(1);
    await expect(host.locator('.room-toasts [role=alert]')).toHaveCount(0);
  } finally { await close(); }
});

test('the host’s screens wear the app’s colours, light or dark; the shared screen in the frame and the phones keep the game’s look', async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const background = (page: Page, selector: string) => page.locator(selector).first().evaluate(element => getComputedStyle(element).backgroundColor);
  const gameColour = (page: Page, selector: string) => page.locator(selector).first().evaluate(element => getComputedStyle(element).getPropertyValue('--r-bg1').trim());
  for (const [dark, appBg] of [[false, 'rgb(246, 246, 247)'], [true, 'rgb(19, 19, 22)']] as const) {
    const { host, phone, close } = await playing(browser, baseURL!, { dark });
    try {
      // The host lobby: the app's background, not the game's.
      await expect.poll(() => background(host, '.room.hr-app')).toBe(appBg);
      const phoneLook = await gameColour(phone, 'main.room');
      expect(phoneLook).toMatch(/^#|^rgb/);
      // During the game (no shared screen connected: the host's own screen is still the host screen).
      await answerFirst(host, phone);
      await expect(host.getByRole('button', { name: 'Close answers' })).toBeVisible();
      await expect.poll(() => background(host, '.room.hr-app')).toBe(appBg);
      await expect(host.locator('.hr-screen')).toBeVisible();
      // The frame shows the shared screen in the game's look, the same as the phone's.
      expect(await gameColour(host, '.hr-screen .room-display')).toBe(phoneLook);
      expect(await phone.locator('main.room').first().evaluate(element => element.classList.contains('hr-app'))).toBe(false);
      expect(await gameColour(phone, 'main.room')).toBe(phoneLook);
    } finally { await close(); }
  }
});
