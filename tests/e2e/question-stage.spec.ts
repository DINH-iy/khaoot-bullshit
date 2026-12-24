import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { closeRoundsByHand, dashedCode, goOnAfterClose } from './helpers.js';

// Question rounds (canvas page 17): Save on tap, the answers laid out by their number, and the quiet head on a phone.
const token = process.env['LOCAL_OWNER_TOKEN'];
const choice = (key: string, labels: string[], correct = 0) => ({ key, kind: 'collect', prompt: `Question ${key}`, durationMs: 60_000,
  input: { kind: 'choice', options: labels.map((label, index) => ({ key: `o${index}`, label })) }, scoring: { kind: 'correct-choice', correctChoiceKey: `o${correct}`, awardMilli: '10000' } });

test('a tap saves the answer and another tap changes it; three answers stand under each other and eight are a list', async ({ browser, page: host, baseURL }) => {
  test.setTimeout(90_000);
  const headers = { 'x-party-request': '1', origin: baseURL! }; const games = `${baseURL}/api/host/games`;
  await host.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(host.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID();
  // A new blank game saves on the tap.
  const created = (await (await host.request.post(games, { headers, data: { gameId, title: 'Tap night', startFrom: null } })).json()).data;
  expect(created.definition.room).toMatchObject({ saveOnTap: true });
  const definition = { ...created.definition, startNodeKey: 'quiz', edges: [], nodes: [{ key: 'quiz', stages: [
    choice('one', ['Red', 'Blue', 'Green', 'Gold'], 1), choice('two', ['Yes', 'No', 'Maybe']), choice('three', ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8'])] }] };
  const draft = await host.request.put(`${games}/${gameId}/draft`, { headers, data: { expectedRevision: created.revision, definition } });
  expect(draft.ok(), await draft.text()).toBe(true);
  expect((await host.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: (await draft.json()).data.revision } })).ok()).toBe(true);
  const roomId = randomUUID();
  expect((await host.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId: roomId, commandId: randomUUID() } })).ok()).toBe(true);
  await host.goto(`${baseURL}/?room=${roomId}`);
  const code = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  await closeRoundsByHand(host);

  const context = await browser.newContext({ viewport: { width: 390, height: 844 } }); const phone = await context.newPage();
  phone.setDefaultTimeout(10_000); host.setDefaultTimeout(10_000);
  try {
    await phone.goto(`${baseURL}/?code=${code}`);
    await phone.getByLabel('Your name').fill('Ada');
    await phone.getByRole('button', { name: 'Join', exact: true }).click();
    await expect(phone.getByRole('heading', { name: `Room ${dashedCode(code)}` })).toBeVisible();
    await host.getByRole('button', { name: 'Start the game' }).click();

    // The line at the top instead of the room bar (page 50): Menu, which part this is, the time, React; no Save answer button.
    const head = phone.getByRole('group', { name: 'This round' });
    await expect(head).toContainText('Question 1 of 3 · Tap night');
    await expect(head.getByRole('timer', { name: 'Time left' })).toHaveText(/^0:\d\d$/);
    await expect(head.getByRole('button', { name: 'Menu' })).toBeVisible();
    await expect(head.getByRole('button', { name: 'React' })).toBeVisible();
    await expect(phone.getByRole('navigation', { name: 'Phone menu' })).toHaveCount(0);
    // (The room bar is still there for screen readers, but takes no room on the screen.)
    expect((await phone.locator('.room-bar').boundingBox())!.height).toBeLessThanOrEqual(1);
    await expect(phone.getByRole('button', { name: /^(Save|Send)$/ })).toHaveCount(0);
    // The round's name opens About this round (board 51/25): its part as the title, what to do, the time, who plays, the connection.
    await head.getByRole('button', { name: /About this round$/ }).click();
    const about = phone.getByRole('dialog', { name: 'Question 1 of 3' });
    await expect(about).toBeVisible();
    await expect(about).toContainText('Pick your answer before the time runs out.');
    await expect(about).toContainText('1 player, alone');
    await expect(about.locator('.about-rows dd').last()).toHaveText(/^(Good|Slow) · \d+ ms$|^Measuring…$/);
    await phone.keyboard.press('Escape');
    await expect(about).toHaveCount(0);
    const tiles = phone.locator('.q-tiles');
    await expect(tiles).toHaveAttribute('data-columns', '2');
    // The tiles fill the phone: the four of them take more than half of its height.
    expect((await tiles.boundingBox())!.height).toBeGreaterThan(422);
    // The question is on the shared screen; the phone shows the answers only (Game settings › Show the question on
    // phones, off unless the game turns it on). Screen readers still read it.
    await expect(phone.locator('#stage-heading')).toHaveClass(/visually-hidden/);
    await expect(phone.locator('#stage-heading')).toHaveText('Question one');

    // A tap is the answer; the others dim and the bar says it can still be changed.
    await phone.getByRole('radio', { name: 'Red', exact: true }).check();
    const saved = phone.getByRole('status').filter({ hasText: 'Your answer is in!' });
    await expect(saved).toContainText('1 of 1 answered · you can still change it');
    await expect(phone.getByRole('radio', { name: 'Red', exact: true })).toBeChecked();
    await expect(host.locator('.hr-answered')).toContainText('1 of 1 answered');
    // Another tap changes it, and the phone keeps the changed answer after a reload.
    await phone.getByRole('radio', { name: 'Blue', exact: true }).check();
    await expect(phone.getByRole('radio', { name: 'Blue', exact: true })).toBeChecked();
    await phone.reload();
    await expect(phone.getByRole('radio', { name: 'Blue', exact: true })).toBeChecked();
    await expect(saved).toBeVisible();

    // Closed: the choice stays on the phone but cannot be changed; the answer that counts is the last one (Blue is right).
    await host.getByRole('button', { name: 'Close answers' }).click();
    await expect(phone.getByRole('radio', { name: 'Red', exact: true })).toBeDisabled();
    await expect(saved).not.toContainText('you can still change it');
    await host.getByRole('button', { name: 'Reveal results' }).click();
    await expect(phone.getByText('You earned 10 points this round.')).toBeVisible();

    // Three answers: full width, under each other.
    await host.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(head).toContainText('Question 2 of 3');
    await expect(tiles).toHaveAttribute('data-columns', '1');
    // The host turns Save on tap off in the room: the Save answer button is back for the next answer.
    expect((await host.request.post(`${baseURL}/api/rooms/${roomId}/settings`, { headers, data: { saveOnTap: false } })).ok()).toBe(true);
    await expect(phone.getByRole('button', { name: /^(Save|Send)$/ })).toBeVisible();
    await phone.getByRole('radio', { name: 'Maybe', exact: true }).check();
    await expect(saved).toHaveCount(0);
    await phone.getByRole('button', { name: /^(Save|Send)$/ }).click();
    await expect(saved).toBeVisible();
    await expect(phone.getByRole('radio', { name: 'Yes', exact: true })).toBeDisabled();

    // Eight answers the author left on the standard layout: a list.
    await host.getByRole('button', { name: 'Close answers' }).click();
    await goOnAfterClose(host);
    await expect(head).toContainText('Question 3 of 3');
    await expect(phone.locator('.q-list').getByRole('radio')).toHaveCount(8);
    await expect(tiles).toHaveCount(0);
    expect(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  } finally { await context.close(); }
});

test('Points this round lists what the last round gave each player, most first, instead of the totals', async ({ browser, page: host, baseURL }) => {
  test.setTimeout(90_000);
  const headers = { 'x-party-request': '1', origin: baseURL! }; const games = `${baseURL}/api/host/games`;
  await host.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(host.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID();
  const created = (await (await host.request.post(games, { headers, data: { gameId, title: 'Round points', startFrom: null } })).json()).data;
  const definition = { ...created.definition, startNodeKey: 'quiz', edges: [{ key: 'to-points', from: 'quiz', to: 'points' }], nodes: [
    { key: 'quiz', stages: [choice('one', ['Red', 'Blue'], 1)] },
    { key: 'points', stages: [{ key: 'main', kind: 'scoreboard', prompt: 'Points this round', show: 'players', durationMs: null, round: true }] }] };
  const draft = await host.request.put(`${games}/${gameId}/draft`, { headers, data: { expectedRevision: created.revision, definition } });
  expect(draft.ok(), await draft.text()).toBe(true);
  expect((await host.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: (await draft.json()).data.revision } })).ok()).toBe(true);
  const roomId = randomUUID();
  expect((await host.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId: roomId, commandId: randomUUID() } })).ok()).toBe(true);
  await host.goto(`${baseURL}/?room=${roomId}`);
  const code = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  await closeRoundsByHand(host);
  const contexts = await Promise.all([0, 1].map(() => browser.newContext({ viewport: { width: 390, height: 844 } })));
  try {
    const phones = await Promise.all(contexts.map(context => context.newPage()));
    for (const [phone, name] of [[phones[0]!, 'Ada'], [phones[1]!, 'Ben']] as const) {
      await phone.goto(`${baseURL}/?code=${code}`);
      await phone.getByLabel('Your name').fill(name);
      await phone.getByRole('button', { name: 'Join', exact: true }).click();
      await expect(phone.getByRole('heading', { name: `Room ${dashedCode(code)}` })).toBeVisible();
    }
    await host.getByRole('button', { name: 'Start the game' }).click();
    // Ben answers right (Blue), Ada wrong.
    await phones[0]!.getByRole('radio', { name: 'Red', exact: true }).check();
    await phones[1]!.getByRole('radio', { name: 'Blue', exact: true }).check();
    await expect(host.locator('.hr-answered')).toContainText('2 of 2 answered');
    await host.getByRole('button', { name: 'Close answers' }).click();
    await host.getByRole('button', { name: 'Reveal results' }).click();
    await host.getByRole('button', { name: 'Next', exact: true }).click();
    // The round's points, most first, with a plus; no score corrections here (they change totals).
    // On the host: the scoreboard in the preview of the shared screen (the Scores tab has its own copy).
    const preview = host.getByRole('region', { name: 'Shared screen right now' });
    const rows = preview.locator('.scoreboard-scene ol.sb > li');
    await expect(preview.locator('.scoreboard-scene h2')).toHaveText('Points this round');
    await expect(rows).toHaveCount(2);
    await expect(rows.nth(0)).toContainText('Ben'); await expect(rows.nth(0).locator('.score-points')).toHaveText('+10');
    await expect(rows.nth(1)).toContainText('Ada'); await expect(rows.nth(1).locator('.score-points')).toHaveText('0');
    await expect(host.getByRole('button', { name: 'Correct scores' })).toHaveCount(0);
  } finally { await Promise.all(contexts.map(context => context.close())); }
});

test('a question placed by hand gives way to the results board, and a tap not saved counts when the host closes early', async ({ browser, page: host, baseURL }) => {
  test.setTimeout(90_000);
  const headers = { 'x-party-request': '1', origin: baseURL! }; const games = `${baseURL}/api/host/games`;
  await host.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(host.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID();
  const created = (await (await host.request.post(games, { headers, data: { gameId, title: 'Placed night', startFrom: null } })).json()).data;
  const placed = { ...choice('one', ['1988', '1991', '1994', '1999'], 2), prompt: 'In which year did the song come out?', promptStyle: { lines: 5 }, promptPlacement: { x: 50, y: 16.8, width: 66.7 } };
  const definition = { ...created.definition, room: { ...created.definition.room, saveOnTap: false }, startNodeKey: 'quiz', edges: [], nodes: [{ key: 'quiz', stages: [placed] }] };
  const draft = await host.request.put(`${games}/${gameId}/draft`, { headers, data: { expectedRevision: created.revision, definition } });
  expect(draft.ok(), await draft.text()).toBe(true);
  expect((await host.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: (await draft.json()).data.revision } })).ok()).toBe(true);
  const roomId = randomUUID();
  expect((await host.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId: roomId, commandId: randomUUID() } })).ok()).toBe(true);
  await host.goto(`${baseURL}/?room=${roomId}`);
  const code = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  await closeRoundsByHand(host);

  const context = await browser.newContext({ viewport: { width: 390, height: 844 } }); const phone = await context.newPage();
  phone.setDefaultTimeout(10_000); host.setDefaultTimeout(10_000);
  try {
    await phone.goto(`${baseURL}/?code=${code}`);
    await phone.getByLabel('Your name').fill('Ada');
    await phone.getByRole('button', { name: 'Join', exact: true }).click();
    await expect(phone.getByRole('heading', { name: `Room ${dashedCode(code)}` })).toBeVisible();
    await host.getByRole('button', { name: 'Start the game' }).click();
    // While answering, the slide keeps the author's arrangement: the question where it was placed.
    const frame = host.locator('.hr-screen .room-display');
    await expect(frame.getByRole('heading', { name: 'In which year did the song come out?' })).toBeVisible();
    // It has the board's question size, as on the editor's canvas: 44 of the slide's 1440 units.
    const size = await frame.getByRole('heading', { name: 'In which year did the song come out?' }).evaluate(heading =>
      parseFloat(getComputedStyle(heading).fontSize) / (heading.closest('.room-display') as HTMLElement).offsetWidth * 1440);
    expect(Math.abs(size - 44)).toBeLessThan(1);

    // Tapped, not saved: the Save answer button is still there; the host closes the round first.
    await phone.getByRole('radio', { name: '1994', exact: true }).check();
    await expect(phone.getByRole('button', { name: /^(Save|Send)$/ })).toBeEnabled();
    await host.getByRole('button', { name: 'Close answers' }).click();
    await host.getByRole('button', { name: 'Reveal results' }).click();
    await expect(phone.getByText('You earned 10 points this round.')).toBeVisible();

    // The results board: no room bar with a phase chip, the question once, above the answer tiles (not over them).
    await expect(frame).toHaveClass(/r-screen/);
    await expect(frame.getByText('In which year did the song come out?')).toHaveCount(1);
    const question = frame.getByRole('heading', { name: 'In which year did the song come out?' });
    const tile = frame.locator('.r-tile').first();
    await expect(tile).toBeVisible();
    expect((await question.boundingBox())!.y + (await question.boundingBox())!.height).toBeLessThanOrEqual((await tile.boundingBox())!.y);
  } finally { await context.close(); }
});
