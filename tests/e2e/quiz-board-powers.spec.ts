import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';

const ownerToken = process.env['LOCAL_OWNER_TOKEN'];
if (!ownerToken || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');
test.use({ actionTimeout: 8_000 });

test('Quiz board with power-ups: steal, all in, shield, freeze, bomb and lucky, hidden until their square opens', async ({ browser, baseURL }) => {
  test.skip(test.info().project.name === 'android-chrome', 'The phones are emulated in separate contexts below.'); test.setTimeout(100_000);
  const open = async (size: { width: number; height: number }) => (await browser.newContext({ viewport: size })).newPage();
  const shot = async (page: Page, name: string) => { if (process.env['QUIZ_BOARD_SHOTS']) { await page.waitForTimeout(500); await page.screenshot({ path: `${process.env['QUIZ_BOARD_SHOTS']}/pw-${name}.png` }); } };
  const host = await open({ width: 390, height: 844 }); const headers = { origin: baseURL!, 'x-party-request': '1' };
  await host.goto(`${baseURL}/?host=1#owner=${ownerToken}`); await host.locator('.host-choose').waitFor();
  const send = async (method: 'post' | 'put', path: string, data: object) => { const reply = await host.request[method](`${baseURL}${path}`, { headers, data }); expect(reply.ok(), `${path} ${await reply.text()}`).toBe(true); return (await reply.json()).data ?? await reply.json(); };
  const gameId = randomUUID(); const sessionId = randomUUID(); const made = await send('post', '/api/host/games', { gameId, title: 'Quiz night', startFrom: null });
  const square = (question: string, kind: string) => ({ question, answer: 'Yes', power: { kind } });
  const board = { answerSeconds: 0, rows: [{ right: 100 }, { right: 200 }, { right: 300 }], categories: [{ name: 'Food', squares: [square('Who takes it?', 'steal'), square('How sure?', 'allin'), square('Who is cold?', 'freeze')] }, { name: 'Songs', squares: [square('Who is safe?', 'shield'), square('Who dares?', 'bomb'), { power: { kind: 'lucky' } }] }] };
  const saved = await send('put', `/api/host/games/${gameId}/draft`, { expectedRevision: made.revision, definition: { ...made.definition, startNodeKey: 'board', edges: [], nodes: [{ key: 'board', stages: [{ key: 'main', kind: 'quizboard', prompt: 'Quiz board', durationMs: null, board }] }] } });
  await send('post', `/api/host/games/${gameId}/publish`, { expectedRevision: saved.revision }); await send('post', '/api/host/rooms', { gameId, sessionId, commandId: randomUUID() });
  await host.setViewportSize({ width: 1440, height: 900 }); await host.goto(`${baseURL}/?room=${sessionId}`);
  const code = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  await host.getByRole('button', { name: 'Open', exact: true }).first().click(); await host.getByRole('button', { name: 'Create display link' }).click();
  const received: string[] = []; const listen = (page: Page) => { page.on('websocket', socket => socket.on('framereceived', frame => received.push(String(frame.payload)))); page.on('response', async reply => { if (/\/api\/rooms\//.test(reply.url()) && /json/.test(reply.headers()['content-type'] ?? '')) received.push(await reply.text().catch(() => '')); }); };
  const screen = await open({ width: 1440, height: 810 }); listen(screen); await screen.goto(new URL((await host.getByRole('link', { name: 'Open shared display' }).getAttribute('href'))!, baseURL).href); await host.keyboard.press('Escape');
  const phones: Page[] = []; for (const name of ['Ada', 'Bo', 'Cy']) { const phone = await open({ width: 390, height: 844 }); phones.push(phone); listen(phone); await phone.goto(`${baseURL}/?code=${code}`); await phone.getByLabel('Your name').fill(name); await phone.getByRole('button', { name: 'Join', exact: true }).click(); await expect(phone.getByRole('button', { name: 'Change my look' })).toBeVisible(); }
  const [ada, bo, cy] = phones as [Page, Page, Page]; await host.getByRole('button', { name: /^Start the game/ }).first().click(); await host.setViewportSize({ width: 390, height: 844 }); const tool = host.locator('.qbq'); const go = () => tool.locator('.qbq-go').click();
  const total = (name: string) => screen.locator('.qb-seat', { hasText: name }).locator('.qb-number'); const pick = (name: string) => tool.getByRole('button', { name }).click();
  const answers = async (phone: Page, verdict: 'Right' | 'Wrong') => { await phone.getByRole('button', { name: 'BUZZ' }).click(); await tool.getByRole('button', { name: verdict, exact: true }).click(); };

  // Steal: the square says what it is, and who was right chooses on the phone. What lies under the others is nowhere.
  await expect(screen.locator('.qb-square')).toHaveCount(6); await pick('Food, 100'); await expect(screen.locator('.qb-power')).toContainText('Take the points from somebody'); await shot(screen, 'screen-steal'); await expect(screen.locator('.qb-words')).toContainText('Who takes it?'); await shot(host, 'host-read');
  expect(received.join(' ')).not.toMatch(/allin|freeze|"bomb"|lucky|"shield"/); await go(); await answers(ada, 'Right'); await expect(screen.locator('.qb-right')).toContainText('+100'); await expect(screen.locator('.qb-choosing')).toContainText('Bo'); await shot(host, 'host-choose');
  // Random takes from one of the others; the host turns the answer round and back, and Ada chooses again.
  await expect(tool.getByRole('button', { name: 'Random' })).toBeVisible(); await ada.getByRole('button', { name: 'Random' }).click(); await shot(ada, 'phone-choose'); await ada.getByRole('button', { name: 'Steal 100' }).click(); await expect(screen.locator('.qb-power-head')).toHaveText(/^Ada steals from (Bo|Cy)!$/);
  await tool.getByRole('button', { name: 'Make it wrong' }).click(); await tool.getByRole('button', { name: 'Make it right' }).click(); await ada.getByRole('button', { name: /^Bo/ }).click(); await ada.getByRole('button', { name: 'Steal 100' }).click(); await expect(screen.locator('.qb-power-head')).toHaveText('Ada steals from Bo!'); await expect(total('Ada')).toHaveText('200'); await expect(total('Bo')).toHaveText('−100'); await shot(screen, 'screen-stolen'); await shot(bo, 'phone-stolen');

  // All in: only the picker bets and answers.
  await go(); await pick('Food, 200'); await expect(cy.locator('.qbp')).toContainText('Ada bets'); await expect(ada.getByRole('button', { name: 'Bet 200' })).toBeVisible(); await shot(ada, 'phone-bet'); expect(received.join(' ')).not.toContain('How sure?'); await ada.getByRole('button', { name: 'Bet 200' }).click(); await expect(screen.locator('.qb-allin-bet')).toContainText('200'); await expect(screen.locator('.qb-words')).toContainText('How sure?');
  await shot(cy, 'phone-only'); await go(); await tool.getByRole('button', { name: 'Wrong', exact: true }).click(); await go(); await expect(total('Ada')).toHaveCount(0); await go(); await expect(total('Ada')).toHaveText('0');

  // Shield and freeze: the host chooses for the winner. Bomb: the shield takes the blow, the frozen one sits it out, wrong costs three times 200.
  await pick('Songs, 100'); await go(); await answers(ada, 'Right'); await expect(ada.locator('.qbp')).toContainText('You got a shield!'); await expect.poll(() => ada.locator('.is-shield .qbp-title').last().evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true); await shot(ada, 'phone-shield'); await go(); await expect(screen.locator('.qb-seat', { hasText: 'Ada' }).locator('.qb-badged i')).toBeVisible();
  await pick('Food, 300'); await go(); await answers(ada, 'Right'); await tool.getByRole('button', { name: /^Bo/ }).click(); await tool.getByRole('button', { name: 'Freeze', exact: true }).click(); await expect(screen.locator('.qb-power-head')).toHaveText('Ada freezes Bo!'); await go();
  await pick('Songs, 200'); await expect(bo.locator('.qbp')).toContainText('Frozen!'); await shot(bo, 'phone-frozen'); await go(); await answers(ada, 'Wrong'); await expect(ada.locator('.qbp')).toContainText('Your shield took it'); await shot(screen, 'screen-shielded'); await answers(cy, 'Wrong'); await go(); await go();
  await expect(total('Ada')).toHaveText('400'); await expect(total('Bo')).toHaveText('−100'); await expect(total('Cy')).toHaveText('−600'); await shot(screen, 'screen-board');

  // Lucky needs no question: the picker has the points, and it was the last square.
  await pick('Songs, 300'); await expect(screen.locator('.qb-power')).toContainText('Just take the points!'); await expect(screen.locator('.qb-right')).toContainText('+300'); await shot(host, 'host-lucky'); await go(); await expect(screen.locator('.res-title')).toHaveText('Ada wins it');
});
