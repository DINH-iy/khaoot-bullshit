import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';

const ownerToken = process.env['LOCAL_OWNER_TOKEN'];
if (!ownerToken || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

test.use({ actionTimeout: 8_000 });

test('Quiz board: pick, buzz, wrong and right, a changed decision, nobody knows, and the result', async ({ browser, baseURL }) => {
  test.skip(test.info().project.name === 'android-chrome', 'The phones are emulated in separate contexts below.');
  test.setTimeout(100_000);
  const open = async (size: { width: number; height: number }, extra = {}) => (await browser.newContext({ viewport: size, ...extra })).newPage();
  const shot = async (page: Page, name: string) => { if (process.env['QUIZ_BOARD_SHOTS']) await page.screenshot({ path: `${process.env['QUIZ_BOARD_SHOTS']}/${name}.png` }); };
  const host = await open({ width: 1440, height: 900 }); const headers = { origin: baseURL!, 'x-party-request': '1' };
  await host.goto(`${baseURL}/?host=1#owner=${ownerToken}`); await host.locator('.host-choose').waitFor();
  const send = async (method: 'post' | 'put', path: string, data: object) => { const reply = await host.request[method](`${baseURL}${path}`, { headers, data }); expect(reply.ok(), `${path} ${await reply.text()}`).toBe(true); return (await reply.json()).data ?? await reply.json(); };
  const gameId = randomUUID(); const sessionId = randomUUID();
  const made = await send('post', '/api/host/games', { gameId, title: 'Quiz night', startFrom: null });
  const board = { rows: [{ right: 100 }, { right: 300, wrong: 200 }], answerSeconds: 5, categories: [
    { name: 'Animals', squares: [{ question: 'Which animal barks?', answer: 'Dog' }, { question: 'Which animal has three hearts?', answer: 'Octopus' }] },
    { name: 'Food', squares: [{ question: 'What is sushi wrapped in?', answer: 'Seaweed' }, null] }] };
  const definition = { ...made.definition, startNodeKey: 'board', edges: [], nodes: [{ key: 'board', stages: [{ key: 'main', kind: 'quizboard', prompt: 'Quiz board', durationMs: null, board }] }] };
  const saved = await send('put', `/api/host/games/${gameId}/draft`, { expectedRevision: made.revision, definition });
  await send('post', `/api/host/games/${gameId}/publish`, { expectedRevision: saved.revision });
  await send('post', '/api/host/rooms', { gameId, sessionId, commandId: randomUUID() });
  await host.goto(`${baseURL}/?room=${sessionId}`);
  const code = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  await host.getByRole('button', { name: 'Open', exact: true }).first().click(); await host.getByRole('button', { name: 'Create display link' }).click();
  const screen = await open({ width: 1440, height: 810 }); const received: string[] = []; screen.on('websocket', socket => socket.on('framereceived', frame => received.push(String(frame.payload))));
  await screen.goto(new URL((await host.getByRole('link', { name: 'Open shared display' }).getAttribute('href'))!, baseURL).href); await host.keyboard.press('Escape');
  const phones = new Map<string, Page>();
  for (const name of ['Ada', 'Bo', 'Cleo']) {
    const phone = await open({ width: 390, height: 844 }); phones.set(name, phone); phone.on('websocket', socket => socket.on('framereceived', frame => received.push(String(frame.payload))));
    await phone.goto(`${baseURL}/?code=${code}`); await phone.getByLabel('Your name').fill(name); await phone.getByRole('button', { name: 'Join', exact: true }).click(); await expect(phone.getByRole('button', { name: 'Change my look' })).toBeVisible();
  }
  await host.getByRole('button', { name: /^Start the game/ }).first().click();
  const main = host.locator('.hr-primary:visible'); const tool = host.locator('.qbq');
  const total = (name: string) => screen.locator('.qb-seat', { hasText: name }).locator('.qb-number');

  // The first picker is drawn: exactly one phone has the board, and picks the 300 square.
  await expect(screen.locator('.qb-square')).toHaveCount(3);
  await expect.poll(async () => (await Promise.all([...phones.values()].map(phone => phone.locator('.qbp-grid').count()))).filter(Boolean).length).toBe(1);
  let picker = ''; for (const [name, phone] of phones) if (await phone.locator('.qbp-grid').count()) picker = name;
  for (const name of phones.keys()) await expect(total(name)).toHaveText('0');
  await expect(screen.getByText(`${picker} picks`).first()).toBeVisible(); await shot(screen, 'screen-board'); await shot(phones.get(picker)!, 'phone-pick'); await shot(host, 'host-board');
  await phones.get(picker)!.getByRole('button', { name: 'Animals, 300' }).click();

  // The question is on every screen, the buzzers wait for the host, and the answer is only with the host.
  await expect(screen.locator('.qb-inside')).toContainText('three hearts'); const others = [...phones.keys()].filter(name => name !== picker); const [first, second] = others as [string, string];
  for (const phone of phones.values()) await expect(phone.locator('.qbp-buzzer')).toContainText('Wait');
  await expect(tool).toContainText('Octopus'); await shot(screen, 'screen-read'); await shot(host, 'host-read');
  await expect(main).toContainText('Open buzzers'); await main.click();
  for (const phone of phones.values()) await expect(phone.locator('.qbp-buzzer')).toHaveText('BUZZ'); await shot(screen, 'screen-open'); await shot(phones.get(first)!, 'phone-open');
  await phones.get(first)!.locator('.qbp-buzzer').click();
  await expect(phones.get(first)!.getByText('You’re first!')).toBeVisible(); await expect(phones.get(second)!.getByText(`${first} was first`)).toBeVisible(); await expect(screen.locator('.qb-first')).toContainText(first);
  await shot(screen, 'screen-first'); await shot(phones.get(first)!, 'phone-first'); await shot(host, 'host-judge');
  // Wrong: the row's own lose points, out for this question, and the others may try.
  await tool.getByRole('button', { name: 'Wrong' }).click();
  await expect(phones.get(first)!.locator('.qbp-title')).toHaveText('−200'); await expect(screen.getByText('Who else?').first()).toBeVisible(); await expect(phones.get(second)!.locator('.qbp-buzzer')).toHaveText('BUZZ'); await shot(screen, 'screen-wrong');
  await phones.get(second)!.locator('.qbp-buzzer').click(); await expect(screen.locator('.qb-first')).toContainText(second);
  expect(received.join(' ')).not.toMatch(/Octopus|Seaweed|barks/);
  await main.click(); // Right
  await expect(screen.locator('.qb-inside')).toContainText('Octopus'); await expect(screen.locator('.qb-inside')).toContainText('+300'); await expect(phones.get(second)!.getByText('You pick next')).toBeVisible();
  await expect(total(first)).toHaveText('−200'); await expect(total(second)).toHaveText('300'); await shot(screen, 'screen-right'); await shot(phones.get(second)!, 'phone-right'); await shot(host, 'host-right');
  await main.click(); await expect(phones.get(second)!.getByText('Your pick!')).toBeVisible(); await expect(screen.locator('.qb-square.is-done')).toHaveCount(1);

  // The host was too quick: right becomes wrong, the points and the turn go back; and right again.
  await tool.getByRole('button', { name: 'Make it wrong' }).click(); await expect(total(second)).toHaveText('−200'); await expect(phones.get(picker)!.getByText('Your pick!')).toBeVisible();
  await tool.getByRole('button', { name: 'Make it right' }).click(); await expect(total(second)).toHaveText('300');

  // The host picks for somebody, on a phone-sized host screen; back to the board gives the square back.
  await host.setViewportSize({ width: 390, height: 844 }); await tool.getByRole('button', { name: 'Animals, 100' }).click(); await expect(screen.locator('.qb-inside')).toContainText('barks'); await expect(tool.getByText('Dog')).toBeVisible(); await expect(tool.getByRole('button', { name: 'Back to the board' })).toBeInViewport(); await shot(host, 'host-phone-read');
  await tool.getByRole('button', { name: 'Back to the board' }).click(); await expect(screen.locator('.qb-square:not(.is-done)')).toHaveCount(2); await expect(tool.getByRole('button', { name: 'Animals, 100' })).toBeEnabled(); await host.waitForTimeout(400); await shot(host, 'host-phone-board');
  // Nobody knows: the answer, no points, and the same player picks.
  await tool.getByRole('button', { name: 'Animals, 100' }).click(); await tool.getByRole('button', { name: 'Open buzzers' }).click(); await expect(tool.getByText('Nobody?')).toBeVisible({ timeout: 9000 }); await shot(host, 'host-phone-nobody');
  await tool.getByRole('button', { name: 'Show answer' }).click(); await expect(screen.locator('.qb-inside')).toContainText('Dog'); await shot(screen, 'screen-nobody'); await tool.getByRole('button', { name: 'To the board' }).click(); await expect(phones.get(second)!.getByText('Your pick!')).toBeVisible();

  // The last square, with a judged answer on the host's phone, ends the scene with its result.
  await phones.get(second)!.getByRole('button', { name: 'Food, 100' }).click(); await tool.getByRole('button', { name: 'Open buzzers' }).click(); await phones.get(first)!.locator('.qbp-buzzer').click();
  await expect(tool.getByRole('button', { name: 'Right' })).toBeVisible(); await shot(host, 'host-phone-judge'); await tool.getByRole('button', { name: 'Right' }).click(); await tool.getByRole('button', { name: 'To the result' }).click();
  await expect(screen.locator('.res-title')).toHaveText(`${second} wins it`); await expect(phones.get(first)!.locator('.qbp')).toHaveCount(0); await expect(phones.get(second)!.locator('.qbp')).toHaveCount(0); if (process.env['QUIZ_BOARD_SHOTS']) await screen.waitForTimeout(3000); await shot(screen, 'screen-result'); await shot(phones.get(first)!, 'phone-result'); await shot(phones.get(second)!, 'phone-result-won');
  await expect(phones.get(first)!.locator('.room-main')).toContainText('−100');
});

test('Quiz board without a shared screen: the answer is covered until the host holds the eye', async ({ browser, baseURL }) => {
  test.skip(test.info().project.name === 'android-chrome', 'The host screen is a computer.');
  const host = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage(); const headers = { origin: baseURL!, 'x-party-request': '1' };
  await host.goto(`${baseURL}/?host=1#owner=${ownerToken}`); await host.locator('.host-choose').waitFor();
  const send = async (method: 'post' | 'put', path: string, data: object) => { const reply = await host.request[method](`${baseURL}${path}`, { headers, data }); expect(reply.ok(), `${path} ${await reply.text()}`).toBe(true); return (await reply.json()).data ?? await reply.json(); };
  const gameId = randomUUID(); const sessionId = randomUUID(); const made = await send('post', '/api/host/games', { gameId, title: 'Quiz night', startFrom: null });
  const definition = { ...made.definition, startNodeKey: 'board', edges: [], nodes: [{ key: 'board', stages: [{ key: 'main', kind: 'quizboard', prompt: 'Quiz board', durationMs: null, board: { rows: [{ right: 100 }], categories: [{ name: 'Animals', squares: [{ question: 'Which animal barks?', answer: 'Dog' }] }] } }] }] };
  const saved = await send('put', `/api/host/games/${gameId}/draft`, { expectedRevision: made.revision, definition }); await send('post', `/api/host/games/${gameId}/publish`, { expectedRevision: saved.revision });
  await send('post', '/api/host/rooms', { gameId, sessionId, commandId: randomUUID() }); await host.goto(`${baseURL}/?room=${sessionId}`);
  const code = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  const phone = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage(); await phone.goto(`${baseURL}/?code=${code}`); await phone.getByLabel('Your name').fill('Ada'); await phone.getByRole('button', { name: 'Join', exact: true }).click(); await expect(phone.getByRole('button', { name: 'Change my look' })).toBeVisible();
  await host.getByRole('button', { name: /^Start the game/ }).first().click(); await phone.getByRole('button', { name: 'Animals, 100' }).click();
  const tool = host.locator('.qbq'); const eye = tool.getByRole('button', { name: 'Hold to see it' }); await expect(eye).toBeVisible(); await expect(host.locator('body')).not.toContainText('Dog');
  await eye.hover(); await host.mouse.down(); await expect(tool.getByText('Dog')).toBeVisible(); await host.mouse.up(); await expect(tool.getByText('Dog')).toHaveCount(0);
  // End the board from More, in the middle of a question: the scene shows its result.
  await host.getByRole('button', { name: /^More/ }).first().click(); await host.getByRole('menuitem', { name: 'End the board' }).click(); await expect(host.locator('.hr-screen .res-title')).toHaveText('No winner this time');
});
