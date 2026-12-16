import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

test('teams name themselves on their phones once the teams are made, and the host can rename them', async ({ page: host, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'The host and phone are separate contexts.');
  test.setTimeout(60_000);
  await host.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(host.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID(); const roomId = randomUUID();
  const games = `${baseURL}/api/host/games`; const headers = { 'x-party-request': '1', origin: baseURL! };
  const text = JSON.stringify({ title: `Team names ${Date.now()}`, scenes: [
    { id: 'teams', type: 'pick-teams', title: 'Pick your teams', teams: 2, how: 'players', naming: 'teams', follow: true },
    { id: 'quiz', type: 'quiz', question: 'Capital of Australia?', answers: ['Canberra', 'Sydney'], correct: 'Canberra' }] });
  expect((await host.request.post(`${games}/import`, { headers, data: { gameId, text } })).ok()).toBe(true);
  const draft = (await (await host.request.get(`${games}/${gameId}`, { headers })).json()).data;
  expect((await host.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: draft.revision } })).ok()).toBe(true);
  expect((await host.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId: roomId, commandId: randomUUID() } })).ok()).toBe(true);
  await host.goto(`${baseURL}/?room=${roomId}`);
  const code = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');

  const phoneContext = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  try {
    const phone = await phoneContext.newPage();
    await phone.goto(`${baseURL}/?code=${code}`);
    await phone.getByLabel('Your name').fill('Ada');
    await phone.getByRole('button', { name: 'Join', exact: true }).click();
    await expect(host.getByText('Ada · connected', { exact: false })).toBeVisible();
    await host.getByRole('button', { name: 'Start the game' }).click();

    // Ada joins Red and types the team's name; the host sees it.
    await phone.getByRole('button', { name: /Red/ }).first().click();
    // Names are typed in the scene's second step, Set up (owner, 16 Dec 2026).
    await host.getByRole('button', { name: 'Next: name the teams' }).click();
    const ours = phone.getByLabel('Your team’s name');
    await ours.fill('Sharks'); await ours.press('Enter');
    await expect(host.getByLabel('Name of team Sharks')).toHaveValue('Sharks');
    await phone.screenshot({ path: test.info().outputPath('phone-name.png') });

    // The host renames Blue.
    const blue = host.getByLabel('Name of team Blue');
    await blue.fill('Jets'); await blue.press('Enter');
    await expect(host.getByLabel('Name of team Jets')).toHaveValue('Jets');
    // Set up shows each phone its own team only: Ada still sees Sharks.
    await expect(phone.getByText('Sharks', { exact: true }).first()).toBeVisible();
    await host.screenshot({ path: test.info().outputPath('host-names.png') });
  } finally {
    await phoneContext.close();
  }
});
