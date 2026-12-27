import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { chooseOption, openHostTool, openPhoneMenu, openRoomFor, yourGames, goOnAfterClose, openSceneSetting } from './helpers.js';

const ownerToken = process.env['LOCAL_OWNER_TOKEN'];
if (!ownerToken || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

test('a wheel of fortune picks the challenge, players vote for a break, and the game ends with awards', async ({ page, baseURL, browser }) => {
  test.skip(test.info().project.name === 'android-chrome', 'The editor part is desktop first; the phone is a separate context below.');
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  const name = `Wheel night ${Date.now()}`;
  await (await yourGames(page)).getByRole('button', { name: 'Import from text' }).click();
  const section = page.getByRole('dialog', { name: 'Import a game from text' });
  await section.getByLabel('Game text').fill(JSON.stringify({ title: name, awards: ['winner', 'mostCorrect'],
    wheels: [{ title: 'Forfeits', entries: ['Sing a song', 'Tell a joke', 'Do a dance'], removePicked: true, spinSeconds: 2 }],
    scenes: [
      { id: 'dare', type: 'challenge', question: 'Do what the wheel says!', maxPoints: 5, spin: 'Forfeits' },
      { id: 'q1', type: 'quiz', question: 'Capital of France?', answers: ['Paris', 'Lyon'], correct: 'Paris', seconds: 60 },
    ] }));
  await section.getByRole('button', { name: 'Import' }).click();
  // The editor shows how long the game takes, and the wheel can be changed there.
  await expect(page.locator('.editor-header .bar-state')).toContainText(/about \d+ min/);
  // The wheels belong to the whole game (Game settings); the scene that spins one says which.
  await page.getByRole('button', { name: 'Game menu' }).click(); await page.getByRole('menuitem', { name: 'Game settings' }).click();
  await page.locator('.game-settings-panel').getByRole('tab', { name: 'Wheels' }).click();
  await expect(page.getByLabel('Entry 1 of Forfeits', { exact: true })).toHaveValue('Sing a song');
  const wheelSounds = page.getByRole('group', { name: 'Sounds for all wheels' });
  await expect(wheelSounds.getByLabel('Wheel click', { exact: true })).toHaveAttribute('value', 'percussion');
  await expect(wheelSounds.getByLabel('Wheel win', { exact: true })).toHaveAttribute('value', 'off');
  await chooseOption(wheelSounds.getByLabel('Wheel win', { exact: true }), 'ding');
  // A test spin shows the real wheel in the game's look and lands on one of its entries; nothing is saved.
  await page.locator('.game-settings-panel').getByRole('button', { name: 'Test spin…' }).click();
  const spinTest = page.getByRole('dialog', { name: 'Test spin: Forfeits' });
  await expect(spinTest.locator('.wheel-label')).toHaveCount(3);
  await page.evaluate(() => {
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (frames, options) {
      if (this.matches('.wheel-pointer')) performance.mark('pointer-bounce');
      return animate.call(this, frames, options);
    };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.context instanceof AudioContext && this.buffer && Math.abs(this.buffer.duration - .1) < .001) performance.mark('wheel-click');
      return start.apply(this, args);
    };
  });
  await spinTest.getByRole('button', { name: 'Spin' }).click();
  await expect(spinTest.getByRole('status')).toHaveText(/^(Sing a song|Tell a joke|Do a dance)$/, { timeout: 8000 });
  expect(await page.evaluate(() => performance.getEntriesByName('wheel-click').length)).toBe(0);
  // Clicking the wheel turns it; clicking again while it turns gives it a boost; it still lands on an entry.
  // (With motion allowed: for less motion the wheel stops at once, as above.)
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await spinTest.locator('.wheel-hit').click();
  await expect(spinTest.getByRole('button', { name: 'Boost' })).toBeVisible();
  await spinTest.locator('.wheel-hit').click();
  await expect(spinTest.getByRole('status')).toHaveText('Boost…');
  await expect(spinTest.locator('.wheel-light')).toHaveCount(0);
  await expect(spinTest.getByRole('status')).toHaveText(/^(Sing a song|Tell a joke|Do a dance)$/, { timeout: 15000 });
  const clicks = await page.evaluate(() => performance.getEntriesByName('wheel-click').map(mark => mark.startTime));
  expect(clicks.length).toBeGreaterThan(5);
  expect(await page.evaluate(() => performance.getEntriesByName('pointer-bounce').length)).toBeGreaterThanOrEqual(clicks.length);
  await expect(spinTest.locator('.wheel-label[data-winner]')).toHaveText(await spinTest.getByRole('status').innerText());
  expect(clicks.at(-1)! - clicks.at(-3)!).toBeGreaterThan(clicks[3]! - clicks[1]!);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect((await new AxeBuilder({ page }).include('.wheel-test').analyze()).violations).toEqual([]);
  await spinTest.getByRole('button', { name: 'Close' }).click();
  // Its own slice colours instead of the game's answer colours.
  await page.locator('.game-settings-panel').getByRole('group', { name: 'Slice colours' }).getByRole('button', { name: 'Its own colours' }).click();
  await expect(page.getByLabel('Slice colour 1 of Forfeits')).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).click();
  await page.getByRole('tab', { name: 'Scene editor' }).click();
  await openSceneSetting(page, 'wheel');
  await expect(page.getByRole('radiogroup', { name: 'Wheel' }).getByRole('radio', { name: 'Forfeits' })).toHaveAttribute('aria-checked', 'true');
  // How long the result stays in the corner: until the host clears it, unless the scene says otherwise.
  await expect(page.getByRole('radiogroup', { name: 'After a spin' }).getByRole('radio', { name: 'Until you clear it' })).toHaveAttribute('aria-checked', 'true');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.locator('.bar-publish').click(); await page.getByRole('button', { name: /^Publish v\d+$/ }).click();
  await expect(page.getByRole('button', { name: /^Play v\d+$/ })).toBeEnabled(); await page.keyboard.press('Escape');
  await page.goto(`${baseURL}/?host=1`);
  await openRoomFor(page, name);
  const roomCode = (await page.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');

  const phone = await (await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })).newPage();
  await phone.goto(`${baseURL}/?code=${roomCode}`);
  await phone.getByLabel('Your name').fill('Wim'); await phone.getByRole('button', { name: 'Join', exact: true }).click();
  await page.getByRole('button', { name: 'Start the game' }).click();

  const roomId = new URL(page.url()).searchParams.get('room');
  const headers = { 'x-party-request': '1', origin: baseURL! };
  const display = (await (await page.request.post(`${baseURL}/api/rooms/${roomId}/display`, { headers, data: {} })).json()).data.token;
  const screen = await browser.newPage({ reducedMotion: 'no-preference' });
  await screen.goto(`${baseURL}/?room=${roomId}&display=1#access=${display}`);
  await screen.locator('.room-display').first().waitFor();
  await screen.mouse.click(12, 12);
  await screen.evaluate(() => {
    const set = AudioParam.prototype.setValueAtTime;
    AudioParam.prototype.setValueAtTime = function (value, time) {
      if (value === 1318.51) performance.mark('wheel-ding');
      return set.call(this, value, time);
    };
  });
  // The host spins: every screen shows the wheel, then the result stays as a small note.
  await page.getByRole('button', { name: 'Spin the wheel' }).click();
  await expect(phone.getByRole('status', { name: /^Forfeits: (Sing a song|Tell a joke|Do a dance)$/ })).toBeVisible({ timeout: 8000 });
  await expect(screen.locator('.wheel-result.shown')).toBeVisible();
  await expect(screen.locator('.wheel-light')).toBeVisible();
  await expect(screen.locator('.wheel-label[data-winner]')).toHaveText(await screen.locator('.wheel-result.shown').innerText());
  await expect(screen.locator('.wheel-confetti i').first()).toBeAttached();
  await expect.poll(() => screen.evaluate(() => performance.getEntriesByName('wheel-ding').length)).toBe(1);
  await screen.close();
  await expect(phone.locator('.wheel-badge')).toContainText(/Now: (Sing a song|Tell a joke|Do a dance)/);
  // The wheel stays on every screen until the host closes it; the result stays as the note.
  await page.getByRole('button', { name: 'Close the wheel' }).click();
  await expect(phone.locator('.wheel-badge')).toContainText(/Now: /);

  // The only player votes for a break: the game pauses with a break screen until the host continues.
  await (await openPhoneMenu(phone)).getByRole('button', { name: 'Ask', exact: true }).click();
  await expect(phone.getByRole('dialog', { name: 'Smoke break!' })).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Smoke break!' })).toBeVisible();
  await page.getByRole('button', { name: 'Continue the game' }).click();
  await expect(phone.getByRole('dialog', { name: 'Smoke break!' })).toHaveCount(0);
  // Ask stays in the menu (*Take back*, board 51/02): close it to answer again.
  await phone.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Close answers' }).click();
  await goOnAfterClose(page);
  // The note stays on the next scene until the host clears it.
  await expect(phone.locator('.wheel-badge')).toContainText(/Now: /);
  await openHostTool(page, 'More');
  await page.getByRole('menuitem', { name: 'Clear the wheel note' }).click();
  await expect(phone.locator('.wheel-badge')).toHaveCount(0);
  await phone.getByRole('radio', { name: 'Paris', exact: true }).check();
  // An imported game keeps the Save answer button unless it says "saveOnTap": true.
  await phone.getByRole('button', { name: /^(Save|Send)$/ }).click();
  await expect(page.getByRole('button', { name: 'Reveal results' })).toBeVisible({ timeout: 8000 }); // closed by itself: everyone answered
  await page.getByRole('button', { name: 'Reveal results' }).click();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  const awards = phone.getByRole('region', { name: 'The awards' });
  // The phone starts with its own result (page 53, 28); Awards at its foot shows the awards on the phone.
  await expect(awards).toContainText('Nice game, Wim');
  await awards.getByRole('button', { name: 'Awards', exact: true }).click();
  await expect(awards.getByRole('button', { name: 'Awards', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(awards).toContainText('Wim');
  // Two awards: one dot each, stepped through by hand on a phone (auto-play is off there until chosen).
  await expect(awards.getByRole('group', { name: 'Awards' }).getByRole('button')).toHaveCount(2);
  await expect(awards.getByRole('button', { name: '▶ Auto-play' })).toHaveAttribute('aria-pressed', 'false');
  await awards.getByRole('button', { name: 'Next award' }).click();
  await expect(awards).toContainText('2 / 2');
  expect((await new AxeBuilder({ page: phone }).analyze()).violations).toEqual([]);

});

test('the host leads the end awards on the shared screen: stop them moving on, step back and on, seconds per award', async ({ page, baseURL, browser }) => {
  test.skip(test.info().project.name === 'android-chrome', 'The host screen is desktop first; the phone is a separate context below.');
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  const name = `Award night ${Date.now()}`;
  await (await yourGames(page)).getByRole('button', { name: 'Import from text' }).click();
  const section = page.getByRole('dialog', { name: 'Import a game from text' });
  // The game's own pace: 8 seconds per award.
  await section.getByLabel('Game text').fill(JSON.stringify({ title: name, awards: ['winner', 'mostCorrect'], awardSeconds: 8,
    scenes: [{ id: 'q1', type: 'quiz', question: 'Capital of France?', answers: ['Paris', 'Lyon'], correct: 'Paris', seconds: 60 }] }));
  await section.getByRole('button', { name: 'Import' }).click();
  await page.locator('.bar-publish').click(); await page.getByRole('button', { name: /^Publish v\d+$/ }).click();
  await expect(page.getByRole('button', { name: /^Play v\d+$/ })).toBeEnabled(); await page.keyboard.press('Escape');
  await page.goto(`${baseURL}/?host=1`);
  await openRoomFor(page, name);
  const roomCode = (await page.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  const phone = await (await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })).newPage();
  await phone.goto(`${baseURL}/?code=${roomCode}`);
  await phone.getByLabel('Your name').fill('Wim'); await phone.getByRole('button', { name: 'Join', exact: true }).click();
  await page.getByRole('button', { name: 'Start the game' }).click();
  await phone.getByRole('radio', { name: 'Paris', exact: true }).check();
  await phone.getByRole('button', { name: /^(Save|Send)$/ }).click();
  await expect(page.getByRole('button', { name: 'Reveal results' })).toBeVisible({ timeout: 8000 });
  await page.getByRole('button', { name: 'Reveal results' }).click();
  await expect(phone.locator('.celebration-points')).toHaveText('+10');
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  // The points pop keeps its number when the game ends while it shows.
  await expect(page.getByRole('region', { name: 'End awards' })).toBeVisible();
  expect(await phone.locator('.celebration-points').allTextContents()).not.toContain('+');

  const controls = page.getByRole('region', { name: 'End awards' });
  const onScreen = page.locator('.hr-screen .finale-dots li[aria-current=true]');
  const shown = controls.locator('.hr-awards-now strong');
  const auto = controls.getByRole('switch', { name: 'Move on by itself' });
  await expect(auto).toHaveAttribute('aria-checked', 'true');
  await expect(controls).toContainText('8 s');
  await auto.click();
  await expect(auto).toHaveAttribute('aria-checked', 'false');
  await expect(controls.getByRole('button', { name: 'Longer per award' })).toBeDisabled();
  const first = (await shown.textContent())!;
  await expect(onScreen).toHaveText(first);
  // The winner's slide is the podium, also in the host's picture of the shared screen (board RTv_finale).
  expect(first).toBe('Winner');
  await expect(page.locator('.hr-screen .finale-podium')).toContainText('Wim');
  // The phone: its own result and the awards, no list of final scores.
  await expect(phone.getByRole('region', { name: /^The awards/ })).toContainText('You came 1st!');
  await expect(phone.getByRole('region', { name: 'Final scores' })).toHaveCount(0);
  await controls.getByRole('button', { name: 'Next award' }).click();
  await expect(shown).not.toHaveText(first);
  await expect(onScreen).toHaveText((await shown.textContent())!);
  await controls.getByRole('button', { name: 'Previous award' }).click();
  await expect(onScreen).toHaveText(first);
  // Moving on again, a second longer each; the phone still steps through on its own.
  await auto.click();
  await expect(auto).toHaveAttribute('aria-checked', 'true');
  await controls.getByRole('button', { name: 'Longer per award' }).click();
  await expect(controls).toContainText('9 s');
  await phone.getByRole('region', { name: 'The awards' }).getByRole('button', { name: 'Awards', exact: true }).click();
  await expect(phone.getByRole('region', { name: 'The awards' }).getByRole('button', { name: 'Next award' })).toBeVisible();
  expect((await new AxeBuilder({ page }).include('.hr-awards').analyze()).violations).toEqual([]);
});

test('a game without awards ends with the podium alone', async ({ page, baseURL, browser }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'Host, shared screen and phone are separate contexts.');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  const name = `Podium night ${Date.now()}`;
  await (await yourGames(page)).getByRole('button', { name: 'Import from text' }).click();
  const section = page.getByRole('dialog', { name: 'Import a game from text' });
  await section.getByLabel('Game text').fill(JSON.stringify({ title: name, awards: [],
    scenes: [{ id: 'q1', type: 'quiz', question: 'Capital of France?', answers: ['Paris', 'Lyon'], correct: 'Paris', seconds: 60 }] }));
  await section.getByRole('button', { name: 'Import' }).click();
  await page.locator('.bar-publish').click(); await page.getByRole('button', { name: /^Publish v\d+$/ }).click();
  await expect(page.getByRole('button', { name: /^Play v\d+$/ })).toBeEnabled(); await page.keyboard.press('Escape');
  await page.goto(`${baseURL}/?host=1`);
  await openRoomFor(page, name);
  const roomCode = (await page.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  const phones = [];
  for (const player of ['Wim', 'Ada']) {
    const phone = await (await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })).newPage();
    await phone.goto(`${baseURL}/?code=${roomCode}`);
    await phone.getByLabel('Your name').fill(player); await phone.getByRole('button', { name: 'Join', exact: true }).click();
    phones.push(phone);
  }
  const [wim, ada] = phones as [typeof page, typeof page];
  await page.getByRole('button', { name: 'Start the game' }).click();
  await wim.getByRole('radio', { name: 'Paris', exact: true }).check();
  await wim.getByRole('button', { name: /^(Save|Send)$/ }).click();
  await page.getByRole('button', { name: 'Close answers' }).click();
  await page.getByRole('button', { name: 'Reveal results' }).click();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  // The shared screen (here the host's picture of it): the podium, first in the middle; no award controls, no score list.
  const podium = page.locator('.hr-screen .finale-podium');
  await expect(podium.locator('li[data-place="1"]')).toContainText('Wim');
  await expect(podium.locator('li[data-place="2"]')).toContainText('Ada');
  await expect(page.getByRole('region', { name: 'End awards' })).toHaveCount(0);
  await expect(page.locator('.hr-screen .finale-dots')).toHaveCount(0);
  // Each phone: its own place, no award slides, the scores behind Scores in the dock.
  await expect(wim.getByRole('region', { name: 'The podium' })).toContainText('You came 1st!');
  await expect(ada.getByRole('region', { name: 'The podium' })).toContainText('You came 2nd!');
  await expect(ada.locator('.finale-slide')).toHaveCount(0);
  await expect(ada.getByRole('region', { name: 'Final scores' })).toHaveCount(0);
  expect((await new AxeBuilder({ page: ada }).analyze()).violations).toEqual([]);
});
