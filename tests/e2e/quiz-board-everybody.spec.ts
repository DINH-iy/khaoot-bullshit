import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';

const ownerToken = process.env['LOCAL_OWNER_TOKEN'];
if (!ownerToken || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');
test.use({ actionTimeout: 8_000 });

test('Quiz board where everybody answers: a picture with choices, a typed answer, a corrected one, and the last question', async ({ browser, baseURL }) => {
  test.skip(test.info().project.name === 'android-chrome', 'The phones are emulated in separate contexts below.'); test.setTimeout(100_000);
  const open = async (size: { width: number; height: number }) => (await browser.newContext({ viewport: size })).newPage();
  const shot = async (page: Page, name: string) => { if (process.env['QUIZ_BOARD_SHOTS']) { await page.waitForTimeout(1300); await page.screenshot({ path: `${process.env['QUIZ_BOARD_SHOTS']}/all-${name}.png` }); } };
  const host = await open({ width: 390, height: 844 }); const headers = { origin: baseURL!, 'x-party-request': '1' };
  await host.goto(`${baseURL}/?host=1#owner=${ownerToken}`); await host.locator('.host-choose').waitFor();
  const send = async (method: 'post' | 'put', path: string, data: object) => { const reply = await host.request[method](`${baseURL}${path}`, { headers, data }); expect(reply.ok(), `${path} ${await reply.text()}`).toBe(true); return (await reply.json()).data ?? await reply.json(); };
  const flag = Buffer.from(await host.evaluate(() => { const canvas = document.createElement('canvas'); canvas.width = 300; canvas.height = 200; const draw = canvas.getContext('2d')!; draw.fillStyle = '#fff'; draw.fillRect(0, 0, 300, 200); draw.fillStyle = '#bc002d'; draw.beginPath(); draw.arc(150, 100, 60, 0, 7); draw.fill(); return canvas.toDataURL('image/png').split(',')[1]!; }), 'base64');
  const upload = await host.request.post(`${baseURL}/api/host/media?name=Secret-name-Japan.png`, { headers: { ...headers, 'content-type': 'application/octet-stream' }, data: flag }); expect(upload.ok()).toBe(true); const file = (await upload.json()).data.id as string;
  const gameId = randomUUID(); const sessionId = randomUUID(); const made = await send('post', '/api/host/games', { gameId, title: 'Quiz night', startFrom: null });
  const board = { answering: 'everybody', answerSeconds: 0, rows: [{ right: 100 }, { right: 200 }], last: { category: 'Space', question: 'Which planet is the biggest?', answer: 'Jupiter' }, categories: [{ name: 'Flags', squares: [{ question: 'Whose flag?', answer: 'Japan', wrong: ['Poland', 'Latvia', 'Peru'], media: { id: file, kind: 'image' } }, { question: 'What is sushi wrapped in?', answer: 'Seaweed' }] }] };
  const saved = await send('put', `/api/host/games/${gameId}/draft`, { expectedRevision: made.revision, definition: { ...made.definition, startNodeKey: 'board', edges: [], nodes: [{ key: 'board', stages: [{ key: 'main', kind: 'quizboard', prompt: 'Quiz board', durationMs: null, board }] }] } });
  await send('post', `/api/host/games/${gameId}/publish`, { expectedRevision: saved.revision }); await send('post', '/api/host/rooms', { gameId, sessionId, commandId: randomUUID() });
  await host.setViewportSize({ width: 1440, height: 900 }); await host.goto(`${baseURL}/?room=${sessionId}`);
  const code = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  await host.getByRole('button', { name: 'Open', exact: true }).first().click(); await host.getByRole('button', { name: 'Create display link' }).click();
  const received: string[] = []; const listen = (page: Page) => { page.on('websocket', socket => socket.on('framereceived', frame => received.push(String(frame.payload)))); page.on('response', async reply => { if (/\/api\/rooms\//.test(reply.url()) && /json/.test(reply.headers()['content-type'] ?? '')) received.push(await reply.text().catch(() => '')); }); };
  const screen = await open({ width: 1440, height: 810 }); listen(screen); await screen.goto(new URL((await host.getByRole('link', { name: 'Open shared display' }).getAttribute('href'))!, baseURL).href); await host.keyboard.press('Escape');
  const phones: Page[] = []; for (const name of ['Ada', 'Bo']) { const phone = await open({ width: 390, height: 844 }); phones.push(phone); listen(phone); await phone.goto(`${baseURL}/?code=${code}`); await phone.getByLabel('Your name').fill(name); await phone.getByRole('button', { name: 'Join', exact: true }).click(); await expect(phone.getByRole('button', { name: 'Change my look' })).toBeVisible(); }
  const [ada, bo] = phones as [Page, Page]; await host.getByRole('button', { name: /^Start the game/ }).first().click(); await host.setViewportSize({ width: 390, height: 844 }); const tool = host.locator('.qbq');
  const total = (name: string) => screen.locator('.qb-seat', { hasText: name }).locator('.qb-number');

  // A picture with choices: one chooses right, one wrong. Nothing tells which is right before the host shows it.
  await expect(screen.locator('.qb-square')).toHaveCount(2); await tool.getByRole('button', { name: 'Flags, 100' }).click(); await expect(screen.locator('.qb-clip img')).toBeVisible(); await shot(host, 'host-read');
  await tool.locator('.qbq-go').click(); await expect(screen.locator('.qb-choice')).toHaveCount(4); await shot(screen, 'screen-choices');
  await expect(tool).toContainText('0 of 2 answered'); await shot(host, 'host-everybody'); await ada.getByRole('button', { name: 'Japan' }).click(); await shot(ada, 'phone-choose'); await ada.getByRole('button', { name: /Lock in/ }).click(); await bo.getByRole('button', { name: 'Peru' }).click(); await bo.getByRole('button', { name: /Lock in/ }).click(); await expect(tool).toContainText('Give the points'); // Everybody has answered: the host's list comes by itself.
  const row = (name: string) => tool.locator('.qbq-answers li').filter({ has: host.getByRole('button', { name: `${name}: Right` }) }); await expect(row('Ada').getByRole('button', { name: 'Ada: Right' })).toHaveAttribute('aria-pressed', 'true'); await expect(row('Bo').getByRole('button', { name: 'Bo: Wrong' })).toHaveAttribute('aria-pressed', 'true'); await shot(host, 'host-check');
  const early = received.join(' '); expect(early).not.toMatch(/Secret-name|sushi|Seaweed|Jupiter|planet|rightChoice/); expect(early).not.toContain(file);
  await tool.locator('.qbq-bar, .qbq-go').first().click(); await expect(screen.locator('.qb-inside')).toContainText('Japan'); await expect(total('Ada')).toHaveText('100'); await expect(total('Bo')).toHaveText('−100'); await shot(screen, 'screen-results'); await shot(ada, 'phone-right'); await shot(bo, 'phone-wrong'); await shot(host, 'host-shown');

  // Typing: another word for the same thing is wrong for the app and right for the host.
  await tool.getByRole('button', { name: 'To the board' }).click(); await ada.getByRole('button', { name: 'Flags, 200' }).click(); await expect(screen.locator('.qb-inside')).toContainText('sushi'); await tool.locator('.qbq-go').click();
  await ada.getByRole('textbox').fill('seaweed'); await shot(ada, 'phone-type'); await ada.getByRole('button', { name: /Lock in/ }).click(); await bo.getByRole('textbox').fill('Nori'); await bo.getByRole('button', { name: /Lock in/ }).click(); await expect(tool).toContainText('Give the points');
  await expect(row('Ada').getByRole('button', { name: 'Ada: Right' })).toHaveAttribute('aria-pressed', 'true'); await tool.getByRole('button', { name: 'Bo: Right' }).click(); await expect(tool.getByRole('button', { name: 'Bo: Right' })).toHaveAttribute('aria-pressed', 'true'); await tool.locator('.qbq-bar, .qbq-go').first().click(); await expect(total('Ada')).toHaveText('300'); await expect(total('Bo')).toHaveText('100');

  // The last question: the category and a bet, the question and an answer, and the lowest score opens first.
  await tool.locator('.qbq-bar, .qbq-go').first().click(); await expect(screen.locator('.qb-last')).toContainText('Space'); await shot(screen, 'screen-bet'); await shot(ada, 'phone-bet'); await shot(host, 'host-bet');
  for (const phone of phones) await phone.getByRole('button', { name: /^Bet/ }).last().click(); await expect(tool).toContainText('2 of 2'); expect(received.join(' ')).not.toMatch(/Jupiter|planet/);
  await tool.locator('.qbq-bar, .qbq-go').first().click(); await expect(screen.locator('.qb-last')).toContainText('Which planet'); await ada.getByRole('textbox').fill('Saturn'); await ada.getByRole('button', { name: /Lock in/ }).click(); await bo.getByRole('textbox').fill('Jupiter'); await bo.getByRole('button', { name: /Lock in/ }).click(); await expect(tool).toContainText('2 of 2'); await shot(host, 'host-write');
  await tool.locator('.qbq-bar, .qbq-go').first().click(); await expect(tool.locator('.qbq-who')).toContainText('Bo'); await shot(screen, 'screen-reveal'); await tool.getByRole('button', { name: 'Right', exact: true }).click(); await shot(host, 'host-reveal'); await tool.getByRole('button', { name: 'Next answer' }).click(); await expect(tool.locator('.qbq-who')).toContainText('Ada'); await tool.getByRole('button', { name: 'Wrong', exact: true }).click(); await shot(screen, 'screen-last-end');
  await tool.locator('.qbq-bar').click(); await expect(screen.locator('.res-title')).toHaveText('Bo wins it');
});
