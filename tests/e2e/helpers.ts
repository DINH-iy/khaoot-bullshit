import { expect, type FrameLocator, type Locator, type Page } from '@playwright/test';

/**
 * The scene panel (canvas page 73): what matters most is open on top, a line opens the rest, and *More* has what is seldom
 * changed. Goes to one setting by its key (setting-list.ts) from wherever the panel is, or to `scene` or `more`.
 */
export async function openSceneSetting(page: Page, key: string): Promise<Locator> {
  const panel = page.locator('.scene-props'); const calm = panel.locator('.calm-panel');
  // Something selected on the canvas has the panel: back to the scene first.
  await expect(calm.or(panel.locator('.item-panel')).first()).toBeVisible(); if (await panel.locator('.item-panel-back').count()) await panel.locator('.item-panel-back').click();
  await expect(calm).toBeVisible();
  for (let step = 0; step < 3 && await calm.getAttribute('data-screen') !== 'scene'; step++) await panel.locator('.calm-head .calm-back').click();
  if (key === 'scene' || await panel.locator(`fieldset[data-setting="${key}"]`).count()) return panel;
  if (key === 'more') { await panel.locator('.calm-more').click(); return panel; }
  const line = panel.locator(`button[data-setting="${key}"]`);
  if (!await line.count()) await panel.locator('.calm-more').click();
  await line.click();
  return panel;
}
/** *View* above the canvas has the grid, *Position* and the *Game preview* (canvas page 73). */
export async function openFromView(page: Page, name: 'Position' | 'Game preview') {
  await page.getByRole('button', { name: 'View', exact: true }).click();
  await page.getByRole('dialog', { name: 'View' }).getByRole('button', { name, exact: true }).click();
}
/** Position floats over the panel until it is closed. */
export async function closePosition(page: Page) {
  const position = page.getByRole('dialog', { name: 'Position' });
  if (await position.count()) { await position.getByRole('combobox', { name: 'Item' }).press('Escape'); await expect(position).toHaveCount(0); }
}
/** Opens the set-up window of the minigame scene that is open in the editor (canvas page 67). */
export async function openSetUp(page: Page): Promise<Locator> {
  await page.getByRole('button', { name: 'All settings', exact: true }).click();
  const window = page.locator('.setup-window[open]'); await expect(window).toBeVisible(); return window;
}
/** Opens one setting in the set-up window and returns its little window. */
export async function openSetting(window: Locator, name: string): Promise<Locator> {
  const button = window.getByRole('group', { name: 'Settings', exact: true }).getByRole('button', { name: new RegExp(`^${name} `) });
  if (await button.getAttribute('aria-expanded') !== 'true') await button.click();
  return window.getByRole('dialog', { name, exact: true });
}

/** The phone keeps everything else behind one Menu button: opens it (if it is not open yet) and returns the menu sheet (canvas page 51). */
export async function openPhoneMenu(page: Page): Promise<Locator> {
  // The menu sheet (board 51/02): you on top, the Scores and Chat cards, the rows, This phone and Leave.
  const menu = page.getByRole('dialog', { name: 'Menu', exact: true });
  // “Menu”: the bar's first button in the lobby, the line's first button during the game (canvas page 50). Right after
  // joining the bar can be drawn again once the phone knows its seat, which drops a menu opened a moment before: try again until it is open.
  const button = page.locator('nav[aria-label="Phone menu"], .phone-line').getByRole('button', { name: /^Menu/ }).first();
  for (let attempt = 0; attempt < 4 && !(await menu.isVisible()); attempt++) {
    await button.click();
    await menu.waitFor({ state: 'visible', timeout: 2500 }).catch(() => undefined);
  }
  return menu;
}

/** Opens a sheet of the host panel by its icon (Room settings, Shared screen & invite, Players, Back to lobby); leaves it open if it already is. */
export async function openHostFold(host: Page, name: string, settingsTab?: 'During the game' | 'Sounds & music' | 'Host tools' | 'While waiting' | 'Joining & invite' | 'This room') {
  const group = host.getByRole('group', { name: 'More' });
  // The old panel (test bench, tryout) has the More icons; the host's own screen (lobby and game) has the top bar.
  await expect(host.locator('[role=group][aria-label="More"], .hr-bar').first()).toBeVisible();
  if (await group.count()) {
    // The lobby: icon tabs beside the start button.
    const tab = group.getByRole('button', { name });
    if (await tab.getAttribute('aria-expanded') !== 'true') {
      // Room settings, Shared screen & invite and Players are popups over the screen: one at a time.
      await closeHostFold(host);
      await tab.click();
    }
  } else {
    // During the game (board HostRoom): Room settings in the top bar, the rest in the p. menu.
    await closeHostFold(host);
    const bar = host.locator('.hr-bar');
    if (name === 'Room settings') await bar.getByRole('button', { name: 'Room settings' }).click();
    else {
      await bar.getByRole('button', { name: 'Menu' }).click();
      await host.getByRole('menu').getByRole('menuitem', { name }).click();
    }
  }
  // Room settings has six short tabs: the one the setting is on.
  if (settingsTab) await host.getByRole('dialog', { name: 'Room settings' }).getByRole('tab', { name: settingsTab }).click();
}
/** Closes the host's popup (room settings, invite, players), if one is open, so the rest of the screen can be used again. */
export async function closeHostFold(host: Page) {
  const dialog = host.locator('.host-dialog');
  if (await dialog.count()) { await host.keyboard.press('Escape'); await expect(dialog).toHaveCount(0); }
}
/** The host's round tools during the game (board HostRoom): the visible bar (beside the screen, or the dock on a phone). */
export function hostTools(host: Page): Locator {
  return host.locator('.hr-tools:visible');
}
/** Opens the time box's Set… popup (Time left) or the More menu of the round tools. */
export async function openHostTool(host: Page, name: 'Set the time' | 'More') {
  const tools = hostTools(host);
  const button = name === 'Set the time' ? tools.getByRole('button', { name: 'Set…', exact: true }) : tools.getByRole('button', { name: 'More', exact: true });
  if (await button.getAttribute('aria-expanded') !== 'true') await button.click();
}
/**
 * After closing answers: go on to the next scene. Where the round has a reveal, the host screen offers *Reveal results*
 * with skipping in the More menu (board HostRoomClosed); elsewhere *Next* is the main button.
 */
export async function goOnAfterClose(host: Page) {
  const next = host.getByRole('button', { name: 'Next', exact: true }); const reveal = host.getByRole('button', { name: 'Reveal results' });
  await expect(next.or(reveal).first()).toBeVisible();
  if (await next.isVisible()) { await next.click(); return; }
  await openHostTool(host, 'More');
  await host.getByRole('menuitem', { name: 'Skip this question' }).click();
}
/** The connection lives behind a dot in the top bar: opens its menu and returns the status line. */
/** A minigame opens with its Ready moment (How to play, “I'm ready”): the host starts it for everyone. */
export async function startMinigame(host: Page | FrameLocator) {
  await host.getByRole('button', { name: /^(Start now|Start the round)$/ }).click({ timeout: 10_000 });
}
export async function connectionStatus(page: Page): Promise<Locator> {
  const dot = page.getByRole('region', { name: 'Connection', exact: true }).getByRole('button', { name: /^Connection:/ });
  if (await dot.getAttribute('aria-expanded') !== 'true') await dot.click();
  return page.getByRole('dialog', { name: /^Connection:/ }).getByRole('status', { name: 'Connection status' });
}
/** For tests about closing rounds by hand: rounds no longer end 3 seconds after everyone answered. */
export async function closeRoundsByHand(host: Page) {
  await openHostFold(host, 'Room settings', 'During the game');
  const setting = host.getByLabel('End a round soon after everyone answered');
  await setting.uncheck(); await expect(setting).not.toBeChecked();
  // Saved on the server too (the room update confirms it).
  await host.waitForTimeout(400);
  await closeHostFold(host);
}
/** Phones keep the scoreboard behind the bottom bar: open it, check what it lists, close it again. */
export async function expectPhoneScores(page: Page, expected: string[] | string, tab?: 'Teams') {
  await (await openPhoneMenu(page)).locator('.menu-card', { hasText: 'Scores' }).click();
  const sheet = page.getByRole('dialog', { name: 'Scores' });
  if (tab) await sheet.getByRole('group', { name: 'Scores' }).getByRole('button', { name: tab }).click();
  // A row reads "<place><name>[ · members]<last round's gain><total>": the place, members and gain are left out of what the tests name.
  const row = (text: string) => { const [, name = text, total = ''] = /^(.*?)(\d+)$/.exec(text) ?? [];
    return new RegExp(`${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\D*?(?:[+−-]\\d+)?${total}`); };
  if (Array.isArray(expected)) await expect(sheet.getByRole('listitem')).toContainText(expected.map(row)); else await expect(sheet).toContainText(row(expected));
  await page.keyboard.press('Escape'); await expect(sheet).toHaveCount(0);
}

/** Opens the shared dropdown and chooses a value from its portaled list. */
export async function chooseOption(control: Locator, option: string | { label: string }) {
  await control.click();
  // The open list is named after its field too: take the field itself.
  const id = await control.and(control.page().getByRole('combobox')).getAttribute('aria-controls');
  expect(id).toBeTruthy();
  const list = control.page().locator(`[id=${JSON.stringify(id)}]`);
  const choice = typeof option === 'string' ? list.locator(`[data-value=${JSON.stringify(option)}]`) : list.getByRole('option', { name: option.label, exact: true });
  await choice.click();
}

/** Changing a built-in style makes a saved style (“My Neon night”, “My Neon night 2”…): tests remove theirs again. */
export async function removeForkedStyles(page: Page, baseURL: string, builtIn: string) {
  const headers = { 'x-party-request': '1', origin: baseURL };
  const styles = (await (await page.request.get(`${baseURL}/api/host/styles`, { headers })).json()).data as { id: string; name: string }[];
  for (const style of styles.filter(entry => entry.name === `My ${builtIn}` || entry.name.startsWith(`My ${builtIn} `)))
    await page.request.post(`${baseURL}/api/host/styles/${style.id}/delete`, { headers, data: {} });
}

/** A room code as the app shows it: KX7Q2M → KX7-Q2M (the dash is only for reading). */
export const dashedCode = (code: string) => `${code.slice(0, 3)}-${code.slice(3)}`;

/** Host menu (canvas pages 12–14): pick the game's card, then Open room in its panel. */
export async function openRoomFor(page: Page, title: string) {
  await page.locator('.host-choose, #my-games').first().waitFor();
  // On “Manage your games” the list has its own Open room button.
  const managed = page.locator('#my-games').getByRole('button', { name: `Open room for ${title}` });
  if (await managed.isVisible()) { await managed.click(); return; }
  await page.locator('.host-card').filter({ has: page.locator('.host-cover strong').getByText(title, { exact: true }) }).first().click();
  await page.getByRole('complementary', { name: title }).getByRole('button', { name: 'Open room', exact: true }).click();
}

/** Minigame Tryout: in the owner bar's p. menu on the host page. */
/** `frame`: what the big frame shows. A tryout opens on the shared screen; most tests drive the host screen. */
export async function openTryout(page: Page, frame: 'host' | 'screen' = 'host') {
  await page.getByRole('button', { name: 'Menu: go to another part of party' }).first().click();
  await page.getByRole('menuitem', { name: 'Minigame Tryout', exact: true }).click();
  if (frame === 'host') await page.getByRole('radiogroup', { name: 'Show in the big frame' }).getByRole('radio', { name: 'Host screen' }).click();
}

/** Your own games to manage (new, import, publish…): Games in the owner bar (#my-games); editors land there directly. */
export async function yourGames(page: Page): Promise<Locator> {
  await page.locator('.host-choose, #my-games').first().waitFor();
  if (!await page.locator('#my-games').isVisible()) await page.evaluate(() => { location.hash = 'my-games'; });
  const list = page.locator('#my-games'); await list.waitFor();
  return list;
}

/** The host's own screen is a laptop, also when the players' project is a phone (the host on a phone has its own test). */
export const HOST_SCREEN = { viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false } as const;

/**
 * Look & feel (the redesign's page): style the whole game, or one scene. A scene is picked in the preview's Scene shown
 * picker (by its `key|index` value, or by its label), then This scene styles it.
 */
export async function styleLookOf(page: Page, target: 'game' | string | { label: string }) {
  const scope = page.getByRole('group', { name: 'Whole game or one scene' });
  if (target === 'game') { await scope.getByRole('button', { name: 'Whole game', exact: true }).click(); return; }
  await chooseOption(page.getByRole('combobox', { name: 'Scene shown' }), target);
  const thisScene = scope.getByRole('button', { name: 'This scene', exact: true });
  if (await thisScene.getAttribute('aria-pressed') !== 'true') await thisScene.click();
}

/** The host's language: the language button in the host's top bar (EN, NL…) opens a menu with every language by name. */
export async function chooseHostLanguage(page: Page, name: string) {
  await page.locator('.owner-lang').first().click();
  await page.getByRole('menuitemradio', { name, exact: true }).click();
}

/**
 * The host ends team making. A *Pick teams* scene goes in three steps (owner, 15 Dec 2026): the teams are made, each
 * team sets itself up (*Next: Set up*, only when the teams name themselves or pick a colour), then the teams
 * are shown (*Next: Final teams*). A round with its own teams
 * still has one button.
 */
export async function confirmTeams(host: Page) {
  const naming = host.getByRole('button', { name: 'Next: Set up' });
  const start = host.getByRole('button', { name: 'Start round with these teams' });
  const show = host.getByRole('button', { name: 'Next: Final teams' });
  await expect(naming.or(start).or(show).first()).toBeVisible();
  if (await naming.isVisible()) {
    await naming.click();
    await show.click();
  } else if (await show.isVisible()) await show.click();
  else await start.click();
}

/** Look & feel › Fonts: picks one of the look's two fonts from its menu (board LookDesktopFonts). */
export async function pickLookFont(page: Page, role: 'titles' | 'body', name: string | RegExp) {
  const menuName = role === 'titles' ? 'Font for titles' : 'Font for body text';
  await page.getByRole('button', { name: new RegExp(`^${menuName}: `) }).click();
  await page.getByRole('list', { name: menuName }).getByRole('button', { name: typeof name === 'string' ? new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}( Added)?$`) : name }).click();
}
