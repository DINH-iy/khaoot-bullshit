import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { closeRoundsByHand, openSceneSetting } from './helpers.js';

const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');
const criteria = { Naam: 3, Presentatie: 5, Smaak: 10 };

test('the host gives each judging criterion to its winners, ties included, and the results list them', async ({ page: host, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'Host and phones are separate contexts.');
  test.setTimeout(60_000);
  await host.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(host.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID(); const roomId = randomUUID();
  const games = `${baseURL}/api/host/games`; const headers = { 'x-party-request': '1', origin: baseURL! };
  const text = JSON.stringify({ title: `Cocktails ${Date.now()}`, scenes: [{ id: 'mix', type: 'challenge', question: 'Cocktail ronde', criteria }] });
  expect((await host.request.post(`${games}/import`, { headers, data: { gameId, text } })).ok()).toBe(true);
  const draft = (await (await host.request.get(`${games}/${gameId}`, { headers })).json()).data;
  expect((await host.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: draft.revision } })).ok()).toBe(true);
  expect((await host.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId: roomId, commandId: randomUUID() } })).ok()).toBe(true);
  await host.goto(`${baseURL}/?room=${roomId}`);
  const code = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  await closeRoundsByHand(host);

  const phones = [];
  try {
    for (const name of ['Ada', 'Bo']) {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
      phones.push(context); const phone = await context.newPage();
      await phone.goto(`${baseURL}/?code=${code}`);
      await phone.getByLabel('Your name').fill(name);
      await phone.getByRole('button', { name: 'Join', exact: true }).click();
      await expect(host.getByText(`${name} · connected`, { exact: false })).toBeVisible();
    }
    await host.getByRole('button', { name: 'Start the game' }).click();
    // The categories are on the shared screen (the host's frame draws it) while the challenge runs.
    await expect(host.getByRole('list', { name: 'Judging categories' }).first()).toContainText('Smaak · 10 points');
    await host.getByRole('button', { name: 'Close answers' }).click();

    // The Round tab's categories tool (page 40).
    const panel = host.getByRole('region', { name: 'Judging categories' });
    await expect(panel.getByRole('list', { name: 'Judging categories' })).toContainText('Smaak · 10');
    // Free points are not offered next to the criteria.
    await expect(host.getByRole('region', { name: 'Give points' })).toHaveCount(0);
    // One row per player, a toggle per category on it (board HostRoomClosed's lists).
    const chip = (player: string, criterion: string) => panel.getByRole('group', { name: `Categories for ${player}` }).getByRole('button', { name: new RegExp(`^${criterion} · `) });
    await chip('Ada', 'Naam').click();
    await expect(chip('Ada', 'Naam')).toHaveAttribute('aria-pressed', 'true');
    // A tie on Smaak; Presentatie first given to Bo, then taken back.
    await chip('Ada', 'Smaak').click();
    await expect(chip('Ada', 'Smaak')).toHaveAttribute('aria-pressed', 'true');
    await chip('Bo', 'Smaak').click();
    await expect(chip('Bo', 'Smaak')).toHaveAttribute('aria-pressed', 'true');
    await chip('Bo', 'Presentatie').click();
    await expect(chip('Bo', 'Presentatie')).toHaveAttribute('aria-pressed', 'true');
    await chip('Bo', 'Presentatie').click();
    await expect(chip('Bo', 'Presentatie')).toHaveAttribute('aria-pressed', 'false');
    await panel.screenshot({ path: test.info().outputPath('host-criteria.png') });

    await host.getByRole('button', { name: 'Reveal results' }).click();
    // The challenge's result (page 60): a card per category with who won it; nobody won Presentatie.
    const cards = host.locator('.res');
    for (const [category, points] of [['Naam', '+3'], ['Smaak', '+10']] as const) await expect(cards.locator('.res-card').filter({ hasText: category })).toContainText(points);
    await expect(cards.locator('ol > li').filter({ hasText: 'Ada' })).toContainText('13');
    const ada = await phones[0]!.pages()[0]!;
    // The phone's results (the redesign) name the categories that paid: Ada won Naam and shared Smaak.
    await expect(ada.getByRole('region', { name: 'Round results' })).toContainText('For Naam · Smaak.');
    await ada.screenshot({ path: test.info().outputPath('phone-results.png') });
  } finally {
    for (const context of phones) await context.close();
  }
});

test('the editor sets judging criteria instead of free points', async ({ page, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'Desktop editor.');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID(); const headers = { 'x-party-request': '1', origin: baseURL! };
  const text = JSON.stringify({ title: `Criteria editor ${Date.now()}`, scenes: [{ id: 'mix', type: 'challenge', question: 'Cocktail ronde', maxPoints: 10 }] });
  expect((await page.request.post(`${baseURL}/api/host/games/import`, { headers, data: { gameId, text } })).ok()).toBe(true);
  await page.goto(`${baseURL}/?edit=${gameId}`);
  await page.getByRole('tab', { name: 'Scene editor' }).click();
  const side = page.locator('.scene-props');
  await openSceneSetting(page, 'judging');
  await side.getByRole('radiogroup', { name: 'Judging' }).getByRole('radio', { name: 'Categories' }).click();
  await openSceneSetting(page, 'scene');
  await expect(side.getByRole('radiogroup', { name: 'Most points for one player' })).toHaveCount(0);
  await side.getByRole('textbox', { name: 'Category 1' }).fill('Naam');
  await side.getByRole('spinbutton', { name: 'Points for Naam' }).fill('3');
  await side.getByRole('button', { name: 'Add category' }).click();
  await side.getByRole('textbox', { name: 'Category 2' }).fill('Smaak');
  await side.getByRole('spinbutton', { name: 'Points for Smaak' }).fill('10');
  await side.screenshot({ path: test.info().outputPath('editor-criteria.png') });
  // The saved draft carries them.
  await expect.poll(async () => (await (await page.request.get(`${baseURL}/api/host/games/${gameId}`, { headers })).json()).data.definition.nodes[0].stages[0].criteria?.map((entry: { name: string }) => entry.name)).toEqual(['Naam', 'Smaak']);
  await side.getByRole('button', { name: 'Remove Smaak' }).click();
  await expect(side.getByRole('textbox', { name: 'Category 2' })).toHaveCount(0);
  await expect(side.getByRole('button', { name: 'Remove Naam' })).toBeDisabled();
});

test('a challenge whose question is placed by hand leaves the screen to Who gets a prize?', async ({ page: host, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'Host and phones are separate contexts.');
  test.setTimeout(60_000);
  await host.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(host.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID(); const roomId = randomUUID();
  const games = `${baseURL}/api/host/games`; const headers = { 'x-party-request': '1', origin: baseURL! };
  const text = JSON.stringify({ title: `Diva ${Date.now()}`, scenes: [{ id: 'diva', type: 'challenge', question: 'Een iemand wordt De Diva, de rest stylisten', criteria }] });
  expect((await host.request.post(`${games}/import`, { headers, data: { gameId, text } })).ok()).toBe(true);
  const imported = (await (await host.request.get(`${games}/${gameId}`, { headers })).json()).data;
  // The question placed by hand on the slide, in the middle of the screen (where the prize tiles go).
  const definition = structuredClone(imported.definition);
  definition.nodes[0].stages[0].promptPlacement = { x: 50, y: 42.7, width: 92.2 };
  const draft = await host.request.put(`${games}/${gameId}/draft`, { headers, data: { expectedRevision: imported.revision, definition } });
  expect(draft.ok(), await draft.text()).toBe(true);
  expect((await host.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: (await draft.json()).data.revision } })).ok()).toBe(true);
  expect((await host.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId: roomId, commandId: randomUUID() } })).ok()).toBe(true);
  await host.goto(`${baseURL}/?room=${roomId}`);
  const code = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  await closeRoundsByHand(host);
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  try {
    const phone = await context.newPage();
    await phone.goto(`${baseURL}/?code=${code}`);
    await phone.getByLabel('Your name').fill('Ada');
    await phone.getByRole('button', { name: 'Join', exact: true }).click();
    await expect(host.getByText('Ada · connected', { exact: false })).toBeVisible();
    await host.getByRole('button', { name: 'Start the game' }).click();
    const frame = host.locator('.hr-screen .room-display');
    // While it runs, the question stands where it was placed.
    await expect(frame.locator('.scene-positioned-text-box')).toContainText('De Diva');
    await host.getByRole('button', { name: 'Close answers' }).click();
    // Who gets a prize? (one player: Do you get a prize?) has the screen to itself: the placed question is not drawn over its tiles.
    await expect(frame.getByRole('heading', { name: 'Do you get a prize?' })).toBeVisible();
    await expect(frame.locator('.scene-positioned-text-box')).toHaveCount(0);
  } finally { await context.close(); }
});
