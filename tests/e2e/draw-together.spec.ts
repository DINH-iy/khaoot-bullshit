import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';

const ownerToken = process.env['LOCAL_OWNER_TOKEN'];
if (!ownerToken || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

test('Draw together: two teams draw in secret, guess, the host decides, and the drawings move in the gallery', async ({ browser, baseURL }) => {
  test.skip(test.info().project.name === 'android-chrome', 'Four phones are emulated in separate contexts below.');
  test.setTimeout(100_000);
  const open = async (size: { width: number; height: number }) => (await browser.newContext({ viewport: size })).newPage();
  const host = await open({ width: 1440, height: 900 }); const headers = { origin: baseURL!, 'x-party-request': '1' };
  await host.goto(`${baseURL}/?host=1#owner=${ownerToken}`); await host.locator('.host-choose').waitFor();
  const send = async (method: 'post' | 'put', path: string, data: object) => { const reply = await host.request[method](`${baseURL}${path}`, { headers, data }); expect(reply.ok(), `${path} ${await reply.text()}`).toBe(true); return (await reply.json()).data; };
  const gameId = randomUUID(); const sessionId = randomUUID(); const ideas = ['A penguin misses the bus', 'Grandma wins the lottery', 'The cat is the boss', 'A snowman on holiday'];
  const made = await send('post', '/api/host/games', { gameId, title: 'Drawing night', startFrom: null });
  const settings = { way: 'paper', sees: 'everything', moving: true, scenes: 1, drawSeconds: 120, choices: 2, guessSeconds: 60, decides: 'host', linesUp: false, points: { gotIt: 10, close: 5, drawersGotIt: 5, drawersClose: 2, bet: 2, linesUp: 3 }, ideas, fill: false };
  const definition = { ...made.definition, startNodeKey: 'draw', edges: [], nodes: [{ key: 'draw', stages: [{ key: 'main', kind: 'minigame', game: 'draw-together', prompt: 'Draw together', durationMs: null, ready: false, settings,
    play: { kind: 'teams', lineup: { kind: 'round', form: { split: { kind: 'count', teams: 2 }, formation: 'random' } }, answers: 'everyone', points: 'members' } }] }] };
  const saved = await send('put', `/api/host/games/${gameId}/draft`, { expectedRevision: made.revision, definition });
  await send('post', `/api/host/games/${gameId}/publish`, { expectedRevision: saved.revision });
  await send('post', '/api/host/rooms', { gameId, sessionId, commandId: randomUUID() });
  await host.goto(`${baseURL}/?room=${sessionId}`);
  const code = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  await host.getByRole('button', { name: 'Open', exact: true }).first().click(); await host.getByRole('button', { name: 'Create display link' }).click();
  const screen = await open({ width: 1440, height: 810 }); await screen.goto(new URL((await host.getByRole('link', { name: 'Open shared display' }).getAttribute('href'))!, baseURL).href); await host.keyboard.press('Escape');
  const phones: Page[] = [];
  for (const name of ['Ada', 'Bo', 'Cleo', 'Dan']) { const phone = await open({ width: 390, height: 844 }); phones.push(phone); await phone.goto(`${baseURL}/?code=${code}`);
    await phone.getByLabel('Your name').fill(name); await phone.getByRole('button', { name: 'Join', exact: true }).click(); await expect(phone.getByRole('button', { name: 'Change my look' })).toBeVisible(); }
  await host.getByRole('button', { name: /^Start the game/ }).first().click(); const main = host.locator('.hr-primary:visible');
  await expect(main).toContainText('Start round with these teams'); await main.click();

  // Everyone picks; the ideas are nowhere on the shared screen, not even in its page.
  for (const phone of phones) await phone.locator('.dt-ideas > button').first().click();
  // Nobody taps Ready: when that moment is over the paper opens, and stays open.
  for (const phone of phones) await expect(phone.getByRole('button', { name: 'Ready', exact: true })).toBeVisible();
  const drawn: string[] = [];
  for (const phone of phones) { const paper = phone.locator('.dt-surface'); await paper.waitFor(); drawn.push((await phone.locator('.dt-idea').innerText()).trim());
    const box = (await phone.locator('.dt-mine').boundingBox())!; const x = box.x + box.width * .3; const y = box.y + box.height * .4;
    await phone.mouse.move(x, y); await phone.mouse.down(); await phone.mouse.move(x + 60, y + 40, { steps: 6 }); await phone.mouse.up(); await expect(phone.getByRole('button', { name: 'Undo' })).toBeEnabled(); }
  expect(new Set(drawn).size).toBe(2); const shown = await screen.locator('body').innerHTML(); for (const idea of ideas) expect(shown).not.toContain(idea);
  for (const phone of phones) await phone.getByRole('button', { name: 'Done', exact: true }).click();

  // Each drawing: the other team guesses, the host decides, the answer comes.
  for (const last of [false, true]) {
    if (!last) { await expect(main).toContainText(/Show the drawings/); await main.click(); }
    await screen.locator('.play-sheet .dt-paper').first().waitFor(); await expect(screen.getByRole('heading', { name: 'What is this?' })).toBeVisible();
    await expect.poll(async () => (await Promise.all(phones.map(phone => phone.locator('.dt-input input').count()))).filter(Boolean).length).toBe(2);
    const guessers: Page[] = []; for (const phone of phones) if (await phone.locator('.dt-input input').count()) guessers.push(phone);
    for (const [at, phone] of guessers.entries()) { await phone.locator('.dt-input input').fill(['A bus trip', 'A long walk'][at]!); await phone.getByRole('button', { name: 'Send' }).click(); }
    for (const phone of guessers) await phone.locator('.dt-guesses > button').first().click();
    await expect(main).toContainText('Show the answer'); await expect(main).toBeDisabled(); await expect(host.locator('.dth-verdicts')).toBeVisible();
    await host.keyboard.press(last ? '3' : '1'); await expect(main).toBeEnabled(); await main.click();
    await expect(guessers[0]!.locator('.dt-verdict')).toBeVisible(); await main.click();
  }
  await expect(screen.locator('.dt-screen')).toContainText('+10'); await expect(screen.locator('.dt-screen')).toContainText('+5');

  // The gallery keeps every scene, with who drew it.
  await expect(main).toContainText(/Next|End|Finish/); await main.click(); await host.goto(`${baseURL}/?gallery=${sessionId}`);
  const tiles = host.locator('.gg-media.kind-drawing'); await expect(tiles).toHaveCount(2); await tiles.first().locator('.gg-open').click();
  await expect(host.locator('.gg-light .gg-film .dt-paper')).toBeVisible(); await expect(host.getByText(/^Drawn by /)).toBeVisible();
});
