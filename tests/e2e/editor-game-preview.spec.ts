import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

// Game preview (owner, 13 Dec 2026): the editor's canvas shows the real game, a practice room of the draft with one
// phone in it, at the scene picked. Picking another scene takes the room there; a change is offered as Refresh.
test('the editor shows the real game at the picked scene, on the shared screen and on a phone', async ({ page, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'A desktop editor.');
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID();
  const headers = { 'x-party-request': '1', origin: baseURL! };
  const text = JSON.stringify({ title: `Game preview ${Date.now()}`, scenes: [
    { id: 'q1', type: 'quiz', question: 'Capital of Australia?', answers: ['Canberra', 'Sydney'], correct: 'Canberra' },
    { id: 'q2', type: 'quiz', question: 'Largest ocean on Earth?', answers: ['Pacific', 'Atlantic'], correct: 'Pacific', seconds: 60 }] });
  expect((await page.request.post(`${baseURL}/api/host/games/import`, { headers, data: { gameId, text } })).ok()).toBe(true);
  await page.goto(`${baseURL}/?edit=${gameId}&view=scene`);
  await page.locator('.scene-list').getByText('Capital of Australia?').first().click();

  // Snap to grid folds to its icon while it is off.
  const grid = page.getByRole('group', { name: 'Snap to grid' });
  await expect(grid.getByRole('button', { name: 'Medium' })).toBeHidden();
  if (process.env['PREVIEW_SHOTS']) await page.locator('.scene-canvas-tools').screenshot({ path: `${process.env['PREVIEW_SHOTS']}/grid-folded.png` });
  await grid.getByRole('button', { name: 'Snap to grid' }).click();
  if (process.env['PREVIEW_SHOTS']) { await page.waitForTimeout(400); await page.locator('.scene-canvas-tools').screenshot({ path: `${process.env['PREVIEW_SHOTS']}/grid-open.png` }); }
  await grid.getByRole('button', { name: 'Medium' }).click();
  await expect(grid.getByRole('button', { name: 'Medium' })).toHaveAttribute('aria-pressed', 'true');
  await grid.getByRole('button', { name: 'Off' }).click();
  await expect(grid.getByRole('button', { name: 'Medium' })).toBeHidden();

  await page.getByRole('button', { name: 'Game preview' }).click();
  const screen = page.frameLocator('iframe[title="Shared screen of the game preview"]');
  if (process.env['PREVIEW_SHOTS']) { await page.waitForTimeout(3000); await page.screenshot({ path: `${process.env['PREVIEW_SHOTS']}/preview-screen.png` }); }
  await expect(screen.getByText('Capital of Australia?').first()).toBeVisible({ timeout: 20_000 });
  // The phone is a player already, with the question's answers to tap.
  await page.getByRole('button', { name: 'Phone', exact: true }).first().click();
  const phone = page.frameLocator('iframe[title="Phone of the game preview"]');
  await expect(phone.locator('body')).toContainText('Canberra', { timeout: 20_000 });

  // Another scene: the room goes there (no new room).
  await page.locator('.scene-list').getByText('Largest ocean on Earth?').first().click();
  await expect(phone.locator('body')).toContainText('Pacific', { timeout: 20_000 });
  await page.getByRole('button', { name: 'Shared screen', exact: true }).first().click();
  await expect(screen.getByText('Largest ocean on Earth?').first()).toBeVisible();
  await expect(page.getByText('The real game, at this scene.')).toBeVisible();

  // Sound (owner, 14 Dec 2026): off at first; the frames hold every sound until it is turned on.
  const sound = page.getByRole('button', { name: 'Sound', exact: true });
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  const screenFrame = page.frame({ url: /display=1/ })!;
  // A new audio element (the page holds it once it notices it) and a new audio context.
  const heard = () => screenFrame.evaluate(async () => { const element = document.body.appendChild(document.createElement('audio'));
    await new Promise(done => setTimeout(done, 50)); const muted = element.muted; element.remove();
    const context = new AudioContext(); await new Promise(done => setTimeout(done, 50)); const state = context.state; void context.close(); return { muted, state }; });
  await expect.poll(async () => (await heard()).muted).toBe(true);
  expect((await heard()).state).toBe('suspended');
  await sound.click();
  await expect(sound).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(async () => (await heard()).muted).toBe(false);
  await sound.click();
  await expect(sound).toHaveAttribute('aria-pressed', 'false');

  // The host's own button steps through the scene; Next takes the room on, and the editor goes along.
  const hostBar = page.getByRole('group', { name: 'Host' });
  await page.locator('.scene-list').getByText('Capital of Australia?').first().click();
  await expect(screen.getByText('Capital of Australia?').first()).toBeVisible({ timeout: 20_000 });
  await hostBar.getByRole('button', { name: 'Close answers' }).click();
  await hostBar.getByRole('button', { name: 'Reveal results' }).click();
  await expect(hostBar.getByRole('button', { name: 'Next', exact: true })).toBeVisible();
  if (process.env['PREVIEW_SHOTS']) { await page.waitForTimeout(1500); await page.screenshot({ path: `${process.env['PREVIEW_SHOTS']}/preview-host.png` }); }
  await hostBar.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(screen.getByText('Largest ocean on Earth?').first()).toBeVisible();
  await expect(page.getByRole('complementary').getByRole('textbox', { name: /^Question/ })).toHaveValue('Largest ocean on Earth?');
  // Play again starts the scene on screen afresh: its answers open again.
  await hostBar.getByRole('button', { name: 'Close answers' }).click();
  await hostBar.getByRole('button', { name: 'Play this scene again' }).click();
  await expect(hostBar.getByRole('button', { name: 'Close answers' })).toBeVisible();

  // The host's other controls (owner, 14 Dec 2026): pause, more time or no limit, skip, points.
  await hostBar.getByRole('button', { name: 'Pause', exact: true }).click();
  await hostBar.getByRole('button', { name: 'Resume' }).click();
  await expect(hostBar.getByRole('button', { name: 'Close answers' })).toBeVisible();
  await hostBar.getByRole('button', { name: /^\+\d/ }).click();
  await hostBar.getByRole('button', { name: 'No limit' }).click();
  await expect(hostBar.getByRole('button', { name: 'No limit' })).toBeHidden();
  await hostBar.getByRole('button', { name: 'Close answers' }).click();
  await hostBar.getByRole('button', { name: 'Skip', exact: true }).click();
  await expect(hostBar.getByText('The game is over.')).toBeVisible();
  await hostBar.getByRole('button', { name: 'Points' }).click();
  const points = page.getByRole('dialog', { name: 'Points' });
  await points.getByRole('spinbutton').fill('5');
  await points.getByRole('button', { name: 'Correct score' }).click();
  await expect(points).toBeHidden();
  await hostBar.getByRole('button', { name: 'Points' }).click();
  await expect(points).toContainText('· 5');
  await points.getByRole('button', { name: 'Cancel' }).click();

  // Try this scene, the test bench or Rehearse replace the game's one practice room (owner, 14 Dec 2026: the preview then
  // showed the join page): the preview follows into the new room.
  const draft = (await (await page.request.get(`${baseURL}/api/host/games/${gameId}`, { headers })).json()).data;
  expect((await page.request.post(`${baseURL}/api/host/games/${gameId}/rehearse`, { headers, data: { expectedRevision: draft.revision, startNodeKey: null, sessionId: randomUUID(), commandId: randomUUID() } })).ok()).toBe(true);
  await page.locator('.scene-list').getByText('Capital of Australia?').first().click();
  await expect(screen.getByText('Capital of Australia?').first()).toBeVisible({ timeout: 20_000 });
  await expect(hostBar.getByRole('button', { name: 'Close answers' })).toBeVisible();
  await expect(hostBar.getByRole('alert')).toHaveCount(0);

  // Off again: the editable canvas is back.
  await page.getByRole('button', { name: 'Game preview' }).click();
  await expect(page.locator('iframe[title="Shared screen of the game preview"]')).toHaveCount(0);
  await expect(page.locator('.tv-screen').first()).toContainText('Capital of Australia?');
});
