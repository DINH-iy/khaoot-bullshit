import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { closeRoundsByHand, openHostTool, openRoomFor, goOnAfterClose, startMinigame, confirmTeams } from './helpers.js';

const ownerToken = process.env['LOCAL_OWNER_TOKEN'];
if (!ownerToken || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

/** Draws on the first drawing pad of a page: a path of points given on the pad's 0–1 square. */
async function draw(page: Page, points: [number, number][], steps = 2) {
  const pad = page.locator('.drawing-surface').first(); await pad.scrollIntoViewIfNeeded();
  const box = (await pad.boundingBox())!;
  const at = ([x, y]: [number, number]) => [box.x + x * box.width, box.y + y * box.height] as const;
  await page.mouse.move(...at(points[0]!)); await page.mouse.down();
  for (const point of points.slice(1)) await page.mouse.move(...at(point), { steps });
  await page.mouse.up();
}
const oval = Array.from({ length: 9 }, (_, index) => { const angle = index / 8 * 2 * Math.PI; return [0.54 + 0.35 * Math.cos(angle), 0.435 + 0.275 * Math.sin(angle)] as [number, number]; });

test('players draw blind and vote, draw the roundest circle, and pass the pencil in teams', async ({ browser, baseURL }) => {
  test.skip(test.info().project.name === 'android-chrome', 'Two phones are emulated in separate contexts below.');
  test.setTimeout(150_000);
  const open = async (size: { width: number; height: number }) => (await browser.newContext({ viewport: size, reducedMotion: 'reduce' })).newPage();
  const host = await open({ width: 1280, height: 900 });
  await host.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  await openRoomFor(host, 'Draw party');
  const code = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  await closeRoundsByHand(host);
  const phones: Page[] = [];
  for (const name of ['Ada', 'Bo']) {
    const phone = await open({ width: 390, height: 844 }); await phone.goto(`${baseURL}/?code=${code}`);
    await phone.getByLabel('Your name').fill(name); await phone.getByRole('button', { name: 'Join', exact: true }).click();
    await expect(phone.getByRole('button', { name: 'Change my look' })).toBeVisible(); phones.push(phone);
  }
  const [ada, bo] = phones as [Page, Page];

  // A drawn picture as Ada's look; the host can take it away again.
  await ada.getByRole('button', { name: 'Change my look' }).click();
  const builder = ada.getByRole('dialog', { name: 'Your look' });
  await builder.getByRole('tab', { name: 'Draw' }).click();
  await draw(ada, [[0.3, 0.3], [0.7, 0.3], [0.7, 0.7], [0.3, 0.7], [0.3, 0.3]]);
  // The persistent save button uses the drawing in one step.
  await builder.getByRole('button', { name: 'Save drawing' }).click();
  await expect(builder).toHaveCount(0);
  await expect(host.locator('.hl-face .avatar-picture')).toHaveCount(1);
  await expect(host.locator('.hl-face .avatar-picture path')).not.toHaveCount(0);
  // The lobby row's ••• has the player's tools (board LobbyHostRequest).
  await host.getByRole('button', { name: 'Manage Ada' }).click();
  await host.getByRole('button', { name: 'Remove picture', exact: true }).click();
  await expect(host.locator('.hl-face .avatar-picture')).toHaveCount(0);

  // Blind drawing: the strokes stay hidden until sent; “Send drawing” is pinned under the pad (board QPhone_drawing),
  // still on screen with it on a small phone.
  await ada.setViewportSize({ width: 375, height: 667 });
  await host.getByRole('button', { name: 'Start the game' }).click();
  for (const phone of phones) {
    await expect(phone.getByText('Drawing blind', { exact: false })).toBeVisible();
    await draw(phone, [[0.2, 0.2], [0.8, 0.3], [0.5, 0.8]]);
    await expect(phone.locator('.drawing-surface path')).toHaveCount(0);
    const submit = phone.getByRole('button', { name: 'Send my drawing' });
    const button = (await submit.boundingBox())!; const paper = (await phone.locator('.drawing-answer .drawing-surface').boundingBox())!;
    expect(button.y).toBeGreaterThan(paper.y + paper.height); expect(button.y + button.height).toBeLessThanOrEqual(phone.viewportSize()!.height);
    await submit.click();
    await expect(phone.getByText('Your answer is in!')).toBeVisible();
  }
  expect((await new AxeBuilder({ page: ada }).analyze()).violations).toEqual([]);
  await host.getByRole('button', { name: 'Close answers' }).click();
  await goOnAfterClose(host);
  await ada.getByRole('radio', { name: /^Entry \d$/ }).first().check();
  await ada.getByRole('button', { name: /^Vote for \d+$/ }).click();
  await host.getByRole('button', { name: 'Close answers' }).click();
  await host.getByRole('button', { name: 'Reveal results' }).click();
  // A revealed vote on pictures opens on its winner (page 41).
  await expect(host.getByRole('region', { name: 'Most votes' }).getByRole('img', { name: /Drawn by (Ada|Bo)/ })).toBeVisible();

  // Next goes from the winner to the wall; the next Next moves on.
  await host.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(host.getByRole('region', { name: 'Most votes' })).toHaveCount(0);
  // The doodle to finish is skipped; then the roundest circle.
  await host.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(ada.locator('.drawing-surface path')).not.toHaveCount(0); // the doodle is under the pad
  await host.getByRole('button', { name: 'Close answers' }).click();
  await expect(host.getByRole('button', { name: 'Reveal results' })).toBeVisible();
  await openHostTool(host, 'More');
  await host.getByRole('menuitem', { name: 'Skip this question' }).click();
  await startMinigame(host);
  await expect(ada.getByText('Draw one circle, in one go')).toBeVisible({ timeout: 10_000 });
  // A quick oval can arrive as fewer than 12 pointer samples.
  await draw(ada, oval, 1);
  const roundness = ada.getByRole('status').filter({ hasText: /\d+\.\d% round/ });
  await expect(roundness).toBeVisible();
  expect(Number.parseFloat((await roundness.textContent())!.match(/(\d+\.\d)% round/)![1]!)).toBeGreaterThan(60);
  await host.getByRole('button', { name: 'Close answers' }).click();
  await host.getByRole('button', { name: 'Reveal results' }).click();
  await expect(host.locator('.res .res-title')).toHaveText('Ada drew the roundest');
  await expect(host.locator('.res .res-card svg path').first()).toBeVisible();

  // Pass the pencil: two teams of one; each draws its turn, then votes for the other team.
  await host.getByRole('button', { name: 'Next', exact: true }).click();
  await confirmTeams(host);
  await startMinigame(host);
  for (const phone of phones) await expect(phone.getByText('Your turn! Add to the drawing')).toBeVisible({ timeout: 10_000 });
  await draw(ada, [[0.1, 0.9], [0.9, 0.9], [0.5, 0.2], [0.1, 0.9]]);
  // Live: the shared screen shows Ada's stroke before her turn is sent.
  await expect(host.locator('.mg-relay-screen .drawing-view path')).toHaveCount(1);
  await ada.getByRole('button', { name: 'Send my drawing' }).click();
  // Bo draws with the keyboard: pen down, move, pen up.
  const pad = bo.getByRole('application', { name: "Your team's drawing, your turn" });
  await pad.focus(); await bo.keyboard.press('Space');
  for (let step = 0; step < 6; step++) await bo.keyboard.press('Shift+ArrowRight');
  for (let step = 0; step < 4; step++) await bo.keyboard.press('Shift+ArrowDown');
  await bo.keyboard.press('Enter');
  await expect(bo.locator('.drawing-surface path')).toHaveCount(1);
  await expect(host.locator('.mg-relay-screen .drawing-view path')).toHaveCount(2);
  // Bo's strokes are sent by themselves when the turn ends; then both vote.
  for (const phone of phones) await expect(phone.getByRole('group', { name: 'Vote for the best drawing' })).toBeVisible({ timeout: 25_000 });
  for (const phone of phones) { await phone.getByRole('radio').first().check(); await phone.getByRole('button', { name: 'Save vote' }).click(); await expect(phone.getByText('Your vote is in!')).toBeVisible(); }
  await host.getByRole('button', { name: 'Close answers' }).click();
  await host.getByRole('button', { name: 'Reveal results' }).click();
  // Each team's picture in a frame of its own (page 60), and what every member got in the ranking.
  const results = host.getByRole('region', { name: 'Round results' });
  const pictures = results.getByRole('img', { name: /^(Red|Blue)$/ });
  await expect(results.locator('ol > li').first()).toContainText(/\d+ points/);
  await expect(pictures).toHaveCount(2);
  await expect(pictures.first().locator('path')).not.toHaveCount(0);
  expect((await new AxeBuilder({ page: host }).analyze()).violations).toEqual([]);
});
