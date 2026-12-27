import { randomUUID } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { closeRoundsByHand } from './helpers.js';

const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

test('placeholders are filled in on every screen: a random player the same everywhere, and each phone its own name', async ({ page: host, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'The shared screen and phone are separate contexts.');
  test.setTimeout(60_000);
  await host.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(host.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID(); const roomId = randomUUID();
  const games = `${baseURL}/api/host/games`; const headers = { 'x-party-request': '1', origin: baseURL! };
  const text = JSON.stringify({ title: `Placeholders ${Date.now()}`, fields: { fruits: ['apple', 'banana'] }, scenes: [
    { id: 'hi', type: 'cutscene', title: '{player} sings first!', text: 'Good luck, {me}. Roll: {pick:red|blue}' },
    { id: 'eat', type: 'cutscene', title: '{everyone:A} eat a {fruits}', text: '{players | count} playing' }] });
  expect((await host.request.post(`${games}/import`, { headers, data: { gameId, text } })).ok()).toBe(true);
  const draft = (await (await host.request.get(`${games}/${gameId}`, { headers })).json()).data;
  expect((await host.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: draft.revision } })).ok()).toBe(true);
  expect((await host.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId: roomId, commandId: randomUUID() } })).ok()).toBe(true);
  await host.goto(`${baseURL}/?room=${roomId}`);
  const code = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  await closeRoundsByHand(host);

  const screenContext = await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' });
  const phoneContext = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  try {
    const screen = await screenContext.newPage(); const phone = await phoneContext.newPage();
    const display = (await (await host.request.post(`${baseURL}/api/rooms/${roomId}/display`, { headers, data: {} })).json()).data.token;
    await screen.goto(`${baseURL}/?room=${roomId}&display=1#access=${display}`);
    await phone.goto(`${baseURL}/?code=${code}`);
    await phone.getByLabel('Your name').fill('Ada');
    await phone.getByRole('button', { name: 'Join', exact: true }).click();
    await expect(host.getByText('Ada · connected', { exact: false })).toBeVisible();
    await host.getByRole('button', { name: 'Start the game' }).click();

    // The only player is the random one; the shared screen speaks to everyone, the phone to Ada.
    await expect(screen.getByText('Ada sings first!').first()).toBeVisible();
    await expect(phone.getByText('Ada sings first!').first()).toBeVisible();
    await expect(screen.getByText(/Good luck, everyone\. Roll: (red|blue)/).first()).toBeVisible();
    await expect(phone.getByText(/Good luck, Ada\. Roll: (red|blue)/).first()).toBeVisible();
    // The pick is made once: the same colour on both.
    const rolled = (await screen.getByText(/Roll: (red|blue)/).first().textContent())!.match(/red|blue/)![0];
    await expect(phone.getByText(new RegExp(`Roll: ${rolled}`)).first()).toBeVisible();
    await expect(screen.getByText(/\{player\}|\{me\}/)).toHaveCount(0);
    await screen.screenshot({ path: test.info().outputPath('screen-filled.png') });
    await phone.screenshot({ path: test.info().outputPath('phone-filled.png') });

    // The game's own field and a chain: Ada is the one whose name starts with A.
    await host.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(screen.getByText(/^Ada eat a (apple|banana)$/).first()).toBeVisible();
    await expect(screen.getByText('1 playing').first()).toBeVisible();
    await screen.screenshot({ path: test.info().outputPath('screen-fields.png') });
  } finally {
    await screenContext.close(); await phoneContext.close();
  }
});

test('the editor tints placeholders and suggests them while typing {', async ({ page, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'Desktop editor.');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID(); const headers = { 'x-party-request': '1', origin: baseURL! };
  const text = JSON.stringify({ title: `Placeholders editor ${Date.now()}`, fields: { fruits: ['apple', 'banana'] }, scenes: [
    { id: 'q1', type: 'quiz', question: 'What does {player} drink?', answers: ['Beer', 'Wine'], correct: 'Beer' }] });
  expect((await page.request.post(`${baseURL}/api/host/games/import`, { headers, data: { gameId, text } })).ok()).toBe(true);
  await page.goto(`${baseURL}/?edit=${gameId}&view=scene`);
  const canvas = page.locator('.scene-stage .scene-canvas');
  await expect(canvas.locator('.placeholder-token', { hasText: '{player}' })).toBeVisible();
  await page.locator('.scene-stage').screenshot({ path: test.info().outputPath('editor-tinted.png') });

  // Typing { in the question lists the placeholders; Enter puts the chosen one in.
  const question = canvas.locator('textarea.canvas-prompt');
  await question.click(); await question.press('End');
  await question.pressSequentially(' with {le');
  const menu = page.getByRole('dialog', { name: 'Filled in by the room' });
  await expect(menu.getByRole('button', { name: /First place.*\{leader\}/ })).toBeVisible();
  await expect(menu.getByRole('button', { name: /\{player\}/ })).toHaveCount(0);
  await page.screenshot({ path: test.info().outputPath('editor-suggest.png') });
  await question.press('Enter');
  await expect(menu).toHaveCount(0);
  await expect(question).toHaveValue('What does {player} drink? with {leader}');
  // Still tinted while written in.
  await expect(canvas.locator('.placeholder-token', { hasText: '{leader}' })).toBeVisible();
  await page.locator('.scene-stage').screenshot({ path: test.info().outputPath('editor-live.png') });

  // The { } button in the text's toolbar opens the same menu, with its tabs; the cursor stays in the text.
  await page.getByRole('button', { name: 'Filled in by the room' }).click();
  await expect(menu.getByRole('tab')).toHaveCount(6);
  await menu.getByRole('tab', { name: 'Scores' }).click();
  await menu.getByRole('button', { name: 'Place: one more' }).click();
  await expect(menu.getByRole('button', { name: /\{place:3\}/ })).toBeVisible();
  await expect(question).toHaveValue('What does {player} drink? with {leader}'); await expect(question).toBeFocused();
  await page.waitForTimeout(400);
  await page.screenshot({ path: test.info().outputPath('editor-menu.png') });
  // Nothing in it is cut off or scrolls sideways, and it is inside the window.
  expect(await menu.evaluate(element => { const box = element.getBoundingClientRect(); const body = element.querySelector('.fill-body')!;
    return box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight && body.scrollWidth <= body.clientWidth; })).toBe(true);
  expect((await new AxeBuilder({ page }).include('.fill-menu').analyze()).violations.map(entry => entry.id)).toEqual([]);
  await question.press('ArrowRight'); await question.press('ArrowRight');
  await menu.getByRole('button', { name: /Roll a dice/ }).click();
  await expect(question).toHaveValue(/\{dice\}/);

  // Custom makes a chain; tapping it in the text opens it again as it was, and another choice replaces it.
  await question.press('End'); await question.pressSequentially(' {');
  await menu.getByRole('tab', { name: 'Custom' }).click();
  await menu.getByRole('button', { name: 'Points', exact: true }).click(); await menu.getByRole('button', { name: '2', exact: true }).click();
  await menu.getByRole('button', { name: 'Insert', exact: true }).click();
  await expect(question).toHaveValue(/ \{players \| points>=10 \| pick:2 \| list\}$/);
  const chain = canvas.locator('.placeholder-token', { hasText: 'points>=10' });
  // At its start: the text's own resize handle can lie over the middle.
  await chain.click({ position: { x: 14, y: 12 }, force: true });
  await expect(menu.getByRole('button', { name: 'Points', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(menu.getByRole('button', { name: '2', exact: true })).toHaveAttribute('aria-pressed', 'true');
  expect((await new AxeBuilder({ page }).include('.fill-menu').analyze()).violations.map(entry => entry.id)).toEqual([]);
  await menu.getByRole('button', { name: '1', exact: true }).click(); await menu.getByRole('button', { name: 'Insert', exact: true }).click();
  await expect(question).toHaveValue(/ \{players \| points>=10\}$/);
  await question.press('ControlOrMeta+z');
  await expect(question).toHaveValue(/ \{players \| points>=10 \| pick:2 \| list\}$/);
  // Back to how it was.
  await question.fill((await question.inputValue()).replace(/ \{players.*$/, ''));

  // The game's own field is suggested and tinted like the others.
  await question.press('End'); await question.pressSequentially(' {fr');
  await expect(menu.getByRole('button', { name: /Fruits.*\{fruits\}/ })).toBeVisible();
  await question.press('Enter');
  await expect(canvas.locator('.placeholder-token', { hasText: '{fruits}' })).toBeVisible();

  // A won:/lost: step naming no scene is pointed out under the texts.
  await question.press('End'); await question.pressSequentially(' {players | lost:Karoke}'); await question.press('Escape');
  const warning = page.getByText('No scene called “karoke”');
  await expect(warning).toBeVisible();
  await warning.scrollIntoViewIfNeeded();
  await page.screenshot({ path: test.info().outputPath('editor-unknown-game.png') });

  // Example: the scene as a made-up room would show it, what each placeholder became tinted; off again to edit.
  await page.getByRole('button', { name: 'Example' }).click();
  const stage = page.locator('.scene-stage');
  await expect(stage.getByText('What does Bo drink? with Anna4 apple —')).toBeVisible();
  await expect(stage.locator('.placeholder-token', { hasText: 'Bo' })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'Example room' })).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('editor-example.png') });
  // On the phone too: the phone model picker beside it, the phone is Bo's ({me} is his name).
  await page.getByRole('button', { name: 'Phone', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Example' })).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(300);
  await page.screenshot({ path: test.info().outputPath('editor-example-phone.png') });
  await page.getByRole('button', { name: 'Shared screen', exact: true }).click();
  await page.getByRole('button', { name: 'Example' }).click();
  await expect(question).toBeVisible();

  // Game settings → Fields: the field, its values one per line.
  await page.getByRole('button', { name: 'Game menu' }).click(); await page.getByRole('menuitem', { name: 'Game settings' }).click();
  await page.locator('.game-settings-panel').getByRole('tab', { name: 'Fields' }).click();
  await expect(page.getByRole('textbox', { name: 'Name', exact: true })).toHaveValue('fruits');
  await expect(page.getByRole('textbox', { name: /^Values, one per line/ })).toHaveValue('apple\nbanana');
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('player');
  await expect(page.getByText('This name is already a placeholder or another field: choose another.')).toBeVisible();
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('fruits');
  await page.waitForTimeout(800);
  await page.screenshot({ path: test.info().outputPath('settings-fields.png') });
});
