import { randomUUID } from 'node:crypto';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { closeRoundsByHand } from './helpers.js';

const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

// The current round on every scene (owner, 13 Dec 2026): during a round the shared screen says which round it is,
// top left, on every kind of scene, not only on questions. ROUND_SHOTS=<folder> saves a picture of each scene.
const scenes = [
  { id: 'r1', type: 'round', name: 'Trivia' },
  { id: 'story', type: 'cutscene', title: 'Halfway there', text: 'Grab a drink, the next one is harder.' },
  { id: 'q1', type: 'quiz', question: 'Capital of Australia?', answers: ['Canberra', 'Sydney'], correct: 'Canberra' },
  { id: 'joke', type: 'writing', question: 'Write a joke' },
  { id: 'best', type: 'vote', votesOn: 'joke', question: 'Funniest?' },
  { id: 'wrap', type: 'challenge', question: 'Wrap a present with one hand!' },
  { id: 'scores', type: 'scoreboard', title: 'Scores so far', show: 'players' },
  { id: 'teams', type: 'pick-teams', title: 'Pick your teams', teams: 2, how: 'random' },
] as const;

/** Imports and publishes the game, opens its room on the host, a shared screen and Ada's phone, and starts it. */
async function playRoom(host: Page, browser: Browser, baseURL: string, gameScenes: readonly object[]) {
  await host.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(host.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID(); const roomId = randomUUID();
  const games = `${baseURL}/api/host/games`; const headers = { 'x-party-request': '1', origin: baseURL };
  expect((await host.request.post(`${games}/import`, { headers, data: { gameId, text: JSON.stringify({ title: `Round chip ${Date.now()}`, scenes: gameScenes }) } })).ok()).toBe(true);
  const draft = (await (await host.request.get(`${games}/${gameId}`, { headers })).json()).data;
  expect((await host.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: draft.revision } })).ok()).toBe(true);
  expect((await host.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId: roomId, commandId: randomUUID() } })).ok()).toBe(true);
  await host.goto(`${baseURL}/?room=${roomId}`);
  const code = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  await closeRoundsByHand(host);
  const screenContext = await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' });
  const phoneContext = await browser.newContext({ viewport: { width: 393, height: 852 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  const close = async () => { await screenContext.close(); await phoneContext.close(); };
  const screen = await screenContext.newPage(); const phone = await phoneContext.newPage();
  const pass = (await (await host.request.post(`${baseURL}/api/rooms/${roomId}/display`, { headers, data: {} })).json()).data.token;
  await screen.goto(`${baseURL}/?room=${roomId}&display=1#access=${pass}`);
  await phone.goto(`${baseURL}/?code=${code}`);
  await phone.getByLabel('Your name').fill('Ada');
  await phone.getByRole('button', { name: 'Join', exact: true }).click();
  await expect(host.getByText('Ada · connected', { exact: false })).toBeVisible();
  await host.getByRole('button', { name: 'Start the game' }).click();
  // The host's one step button (its shortcut key is a <kbd> inside, so its text starts with the step).
  return { screen, step: host.locator('.hr-primary:visible').first(), close };
}

test('the shared screen says which round it is on every scene of the round', async ({ page: host, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'Host, shared screen and phone are separate contexts.');
  test.setTimeout(120_000);
  const { screen, step, close } = await playRoom(host, browser, baseURL!, scenes);
  const shots = process.env['ROUND_SHOTS'];
  const missing: string[] = [];
  try {
    // Each scene after the Round scene, every state it shows (open, closed, revealed), until Next moves on.
    let at = 0; let state = 0;
    await step.click(); // the Round scene → the first scene after it
    for (let move = 0; move < 30 && at < scenes.length - 1; move++) {
      await screen.waitForTimeout(900);
      const name = `${String(at + 1).padStart(2, '0')}-${scenes[at + 1]!.id}-${state}`;
      if (shots) await screen.screenshot({ path: `${shots}/${name}.png` });
      if (!(await screen.getByText(/Round 1 · Trivia/).first().isVisible())) missing.push(name);
      const label = (await step.textContent())?.trim() ?? '';
      if (/^Next/.test(label)) { at++; state = 0; } else state++;
      if (at >= scenes.length - 1) break;
      await step.click();
    }
    expect(missing, 'scenes whose shared screen does not say the round').toEqual([]);
  } finally {
    await close();
  }
});

test('a Round scene can leave the round chip out of its scenes', async ({ page: host, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'Host, shared screen and phone are separate contexts.');
  test.setTimeout(90_000);
  const { screen, step, close } = await playRoom(host, browser, baseURL!, [
    { id: 'r1', type: 'round', name: 'Trivia', chip: false },
    { id: 'story', type: 'cutscene', title: 'Halfway there', text: 'Grab a drink.' },
    { id: 'scores', type: 'scoreboard', title: 'Scores so far', show: 'players' }]);
  try {
    await step.click();
    await expect(screen.getByText('Halfway there').first()).toBeVisible();
    await expect(screen.getByText(/Round 1/)).toHaveCount(0);
    await step.click();
    // The scoreboard's chip falls back to the game's title.
    await expect(screen.locator('.q-screen-chip')).toHaveText(/^Round chip \d+$/);
    await expect(screen.getByText(/Round 1/)).toHaveCount(0);
  } finally {
    await close();
  }
});
