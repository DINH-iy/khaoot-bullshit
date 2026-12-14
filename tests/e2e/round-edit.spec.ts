import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

// The round graphic edited in place (owner, 13 Dec 2026): its texts are written on the graphic, its parts move, size and
// turn like text boxes (the first move fixes the others where they stood), the room draws them where they were put, and
// Make it my own turns the graphic into ordinary text boxes. EDIT_SHOTS=<folder> saves pictures.
test('the round graphic is edited in place and can be made into text boxes', async ({ page, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'The editor canvas is a desktop screen.');
  test.setTimeout(120_000);
  const shots = process.env['EDIT_SHOTS'];
  await page.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID(); const games = `${baseURL}/api/host/games`; const headers = { 'x-party-request': '1', origin: baseURL! };
  expect((await page.request.post(`${games}/import`, { headers, data: { gameId, text: JSON.stringify({ title: `Round edit ${Date.now()}`, scenes: [
    { id: 'r1', type: 'round', name: 'Music', graphic: 'neon', auto: false },
    { id: 'q1', type: 'quiz', question: 'Who sang Hello?', answers: ['Adele', 'Abba'], correct: 'Adele' }] }) } })).ok()).toBe(true);
  const saved = async () => (await (await page.request.get(`${games}/${gameId}`, { headers })).json()).data.definition.nodes[0].stages[0];

  await page.goto(`${baseURL}/?edit=${gameId}&view=scene`);
  const slide = page.locator('.scene-canvas .tv-screen');
  await expect(slide.locator('.round-intro.round-g-neon.is-editing')).toBeVisible();

  // Written on the graphic: the round's name, its title and its text.
  const name = slide.getByRole('textbox', { name: 'Round name (optional)' });
  await name.fill('Pop hits');
  // Selected on the graphic, the part's own panel: its size and the way back (no text settings: it is written in place).
  await expect(page.getByRole('button', { name: 'Back to the graphic’s place' })).toBeDisabled();
  await expect(page.getByRole('group', { name: 'Size' })).toContainText('100%');
  await slide.getByRole('textbox', { name: 'Title' }).fill('Next up');
  await slide.getByRole('textbox', { name: 'Text on every screen' }).fill('Turn it up!');
  await expect.poll(async () => { const stage = await saved(); return [stage.title, stage.prompt, stage.newRound.name]; }).toEqual(['Next up', 'Turn it up!', 'Pop hits']);

  // The number moves (its handle, by keys) and grows; the other parts stay where they stood.
  const before = await slide.locator('[data-text-box-key="round:name"]').boundingBox();
  await slide.locator('[data-text-box-key="round:number"]').click({ position: { x: 5, y: 5 } });
  const move = slide.getByRole('button', { name: 'Move Round number' }).first();
  await move.focus();
  for (let step = 0; step < 4; step++) await move.press('Shift+ArrowLeft');
  await expect.poll(async () => (await saved()).newRound.parts?.number?.x ?? 50).toBeLessThan(45);
  const parts = (await saved()).newRound.parts;
  expect(Object.keys(parts).sort()).toEqual(['name', 'number', 'text', 'title']);
  const after = await slide.locator('[data-text-box-key="round:name"]').boundingBox();
  expect(Math.abs(after!.y - before!.y)).toBeLessThan(3);
  const resize = slide.getByRole('button', { name: 'Resize Round number' }).first();
  await resize.focus(); await resize.press('Shift+ArrowRight'); await resize.press('Shift+ArrowRight');
  await expect.poll(async () => (await saved()).newRound.parts.number.scale ?? 1).toBeGreaterThan(1);
  const grown = (await saved()).newRound.parts.number.scale;
  await page.getByRole('group', { name: 'Size' }).getByRole('button', { name: 'Larger' }).click();
  await expect.poll(async () => (await saved()).newRound.parts.number.scale).toBeGreaterThan(grown);
  await expect(page.getByRole('button', { name: 'Back to the graphic’s place' })).toBeEnabled();
  if (shots) await page.screenshot({ path: `${shots}/editor-moved.png` });

  // The room draws the parts where they were put.
  const draft = (await (await page.request.get(`${games}/${gameId}`, { headers })).json()).data;
  expect((await page.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: draft.revision } })).ok()).toBe(true);
  const roomId = randomUUID();
  expect((await page.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId: roomId, commandId: randomUUID() } })).ok()).toBe(true);
  const screenContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  try {
    await page.goto(`${baseURL}/?room=${roomId}`);
    const screen = await screenContext.newPage();
    const pass = (await (await page.request.post(`${baseURL}/api/rooms/${roomId}/display`, { headers, data: {} })).json()).data.token;
    await screen.goto(`${baseURL}/?room=${roomId}&display=1#access=${pass}`);
    await page.getByRole('button', { name: 'Start the game' }).click();
    const number = screen.locator('.round-intro .round-part-place .round-card-number');
    await expect(number).toHaveText('1');
    await expect(screen.locator('.round-intro')).toContainText('Pop hits');
    await expect(screen.getByRole('heading', { name: /Next up 1 · Pop hits/ })).toBeAttached();
    const box = await number.boundingBox();
    expect(box!.x + box!.width / 2).toBeLessThan(640 - 20);
    if (shots) { await screen.waitForTimeout(2500); await screen.screenshot({ path: `${shots}/room-moved.png` }); }
  } finally {
    await screenContext.close();
  }

  // Make it my own: ordinary text boxes in the same places, the number and name still following the round.
  await page.goto(`${baseURL}/?edit=${gameId}&view=scene`);
  await page.getByRole('tablist', { name: 'Settings for this scene' }).getByRole('tab', { name: 'Design' }).click();
  await page.getByRole('button', { name: 'Make it my own' }).click();
  await expect.poll(async () => (await saved()).newRound.style).toBe('own');
  const own = await saved();
  expect(own.newRound.parts).toBeUndefined();
  expect(own.textBoxes.map((entry: { text: string }) => entry.text)).toEqual(['{round}', '{roundName}']);
  expect(own.titlePlacement).toBeDefined(); expect(own.promptPlacement).toBeDefined();
  await expect(slide.locator('.round-intro')).toHaveCount(0);
  // The graphic's background stays behind the slide (owner, 14 Dec 2026), until its switch takes it away.
  expect(own.newRound.backdrop).toBe(true);
  await expect(slide.locator('.round-backdrop.round-g-neon')).toBeVisible();
  if (shots) await page.screenshot({ path: `${shots}/editor-own-backdrop.png` });
  const keep = page.getByRole('switch', { name: 'Keep the graphic’s background' });
  await expect(keep).toHaveAttribute('aria-checked', 'true');
  await keep.click();
  await expect(slide.locator('.round-backdrop')).toHaveCount(0);
  await expect.poll(async () => (await saved()).newRound.backdrop).toBeUndefined();
});
