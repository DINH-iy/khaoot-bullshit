import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { closeRoundsByHand } from './helpers.js';

const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

const story = 'Long ago, three friends found a map under the floor of an old bakery.';

test('On phones keeps a scene’s text on the shared screen: only the title, or Look at the screen', async ({ page: host, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'The shared screen and phone are separate contexts.');
  test.setTimeout(60_000);
  await host.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(host.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID(); const roomId = randomUUID();
  const games = `${baseURL}/api/host/games`; const headers = { 'x-party-request': '1', origin: baseURL! };
  const text = JSON.stringify({ title: `On phones ${Date.now()}`, scenes: [
    { id: 'story', type: 'cutscene', title: 'The map', text: story, phones: 'title' },
    { id: 'quiz', type: 'quiz', question: 'Where was the map?', answers: ['Bakery', 'Library'], correct: 'Bakery', phones: 'nothing' }] });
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

    // Only the title: the phone has the title, the story stays on the shared screen.
    await expect(screen.getByText(story)).toBeVisible();
    await expect(phone.getByText('The map', { exact: true }).first()).toBeVisible();
    await expect(phone.getByText(story)).toHaveCount(0);
    await expect(phone.getByText('Look at the screen')).toHaveCount(0);

    // Nothing: the phone says to look at the screen and still has the answers.
    await host.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(screen.getByText('Where was the map?').first()).toBeVisible();
    await expect(phone.getByText('Look at the screen')).toBeVisible();
    await expect(phone.getByRole('radio', { name: 'Bakery' })).toBeVisible();
    await phone.screenshot({ path: test.info().outputPath('phone-nothing.png') });
  } finally {
    await screenContext.close(); await phoneContext.close();
  }

  // The editor: the scene's On phones setting, its phone preview, and the canvas grid.
  await host.setViewportSize({ width: 1440, height: 900 });
  await host.goto(`${baseURL}/?edit=${gameId}&view=scene`);
  const props = host.locator('.scene-props');
  await expect(props.getByRole('group', { name: 'Phones show' }).getByRole('button', { name: 'Only the title' })).toHaveAttribute('aria-pressed', 'true');
  await host.getByRole('button', { name: 'Snap to grid' }).click();
  await host.getByRole('group', { name: 'Snap to grid' }).getByRole('button', { name: 'Medium' }).click();
  await expect(host.locator('.scene-stage[data-grid="24"]')).toHaveCount(1);
  await host.screenshot({ path: test.info().outputPath('editor-grid.png') });
  await host.getByRole('button', { name: 'Phone', exact: true }).click();
  await expect(host.locator('.phone-screen').getByText(story)).toHaveCount(0);
  await host.screenshot({ path: test.info().outputPath('editor-phone.png') });
});
