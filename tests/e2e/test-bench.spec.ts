import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';

// The test bench (step 8.4, boards Bench_4 and Bench_2dark): no 4-phone cap, the shared phone model, and question
// navigation (previous, next, any question) decided by the server, with points replaced when a question is played again.
const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

const question = (key: string, prompt: string) => ({ key, stages: [{ key: 'main', kind: 'collect', prompt, durationMs: 120_000,
  input: { kind: 'choice', options: [{ key: 'a', label: `${prompt} yes` }, { key: 'b', label: `${prompt} no` }] },
  scoring: { kind: 'correct-choice', correctChoiceKey: 'a', awardMilli: '10000' } }] });
const definition = { formatVersion: 2, title: 'Bench navigation', startNodeKey: 'one', room: { saveOnTap: true, autoClose: false },
  edges: [{ key: 'e1', from: 'one', to: 'two' }, { key: 'e2', from: 'two', to: 'three' }],
  nodes: [question('one', 'First pick'), question('two', 'Second pick'), question('three', 'Third pick')] };

/** A practice room of a new game, opened on the bench with `phones` phones of `device`. */
async function openBench(page: Page, baseURL: string, phones: number, device = 'iphone-13', query = '') {
  await page.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID(); const headers = { 'x-party-request': '1', origin: baseURL }; const url = `${baseURL}/api/host/games`;
  const draft = (await (await page.request.post(url, { headers, data: { gameId, title: definition.title, startFrom: 'timed-quiz' } })).json()).data;
  const saved = await page.request.put(`${url}/${gameId}/draft`, { headers, data: { expectedRevision: draft.revision, definition } });
  expect(saved.ok()).toBe(true);
  const rehearsal = await page.request.post(`${url}/${gameId}/rehearse`, { headers, data: { expectedRevision: (await saved.json()).data.revision, startNodeKey: null, sessionId: randomUUID(), commandId: randomUUID() } });
  const sessionId = (await rehearsal.json()).data.sessionId as string;
  await page.evaluate(([count, model]) => { localStorage.setItem('party_bench_phones', count!); localStorage.setItem('party-phone-device', model!); }, [String(phones), device]);
  await page.goto(`${baseURL}/?bench=${sessionId}&fromEditor=${gameId}${query}`);
  return { sessionId, headers };
}
/** Each player's points as the room shows them (revealed rounds only), by name. */
async function points(page: Page, baseURL: string, sessionId: string, headers: Record<string, string>) {
  const snapshot = (await (await page.request.get(`${baseURL}/api/rooms/${sessionId}`, { headers })).json()).data as { players: { id: string; displayName: string }[]; view: { standings: { playerId: string; amountMilli: string }[] } };
  return Object.fromEntries(snapshot.players.map(player => [player.displayName, snapshot.view.standings.find(row => row.playerId === player.id)?.amountMilli ?? '0']));
}

test('the bench keeps adding phones past four (they scroll) in the chosen phone model, and reloads any phone', async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openBench(page, baseURL!, 6, 'iphone-se');
  const phones = page.locator('.bench-phone');
  await expect(phones).toHaveCount(6);
  await page.getByRole('button', { name: 'One phone more' }).click();
  await expect(phones).toHaveCount(7);
  await expect(page.getByText('7 phones', { exact: true })).toBeVisible();
  // Every phone is an iPhone SE at its own size and shape, scaled as a whole.
  await expect(page.getByRole('combobox', { name: 'Phone model' })).toContainText('iPhone SE · 375 × 667');
  await expect.poll(() => page.locator('.bench-screen').evaluateAll(screens => screens.every(screen => {
    const frame = screen.firstElementChild as HTMLIFrameElement;
    return Math.abs(screen.clientWidth / screen.clientHeight - 375 / 667) < .01 && frame.offsetWidth === 375 && frame.offsetHeight === 667;
  }))).toBe(true);
  // Two rows fit; the rest scroll in the phones column.
  const column = page.locator('.bench-phones');
  expect(await column.evaluate(element => element.scrollHeight > element.clientHeight && element.scrollWidth <= element.clientWidth)).toBe(true);
  // The seventh phone joins like the others and can be reloaded on its own.
  const seventh = page.frameLocator('iframe[title="Phone of Player 7"]');
  await expect(seventh.getByText(/You’re in, Player 7|You're in, Player 7/)).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Reload Player 7' }).click();
  await expect(seventh.getByText(/You’re in, Player 7|You're in, Player 7/)).toBeVisible({ timeout: 20_000 });
  // The count is kept for the next visit.
  await page.reload();
  await expect(phones).toHaveCount(7);
});

test('Try this question opens straight at the question: phones are already in, nothing shows the lobby, and they can answer', async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  // A phone that ever shows the lobby's “You’re in” fails the test.
  await page.addInitScript(() => {
    new MutationObserver(() => { if (/You’re in, Player|You're in, Player/.test(document.body?.innerText ?? '')) (window.top as Window & { sawLobby?: boolean }).sawLobby = true; })
      .observe(document, { subtree: true, childList: true, characterData: true });
  });
  const { sessionId, headers } = await openBench(page, baseURL!, 2, 'iphone-13', '&start=1&at=two&atStage=main');
  const phone = page.frameLocator('iframe[title="Phone of Player 2"]');
  await expect(page.locator('.bench-nav-pick')).toHaveText(/Question 2 of 3/, { timeout: 20_000 });
  const tile = phone.locator('.tile').filter({ hasText: 'Second pick yes' });
  await tile.click();
  await expect(tile).toHaveAttribute('data-on', 'true');
  const snapshot = (await (await page.request.get(`${baseURL}/api/rooms/${sessionId}`, { headers })).json()).data as { players: { displayName: string }[] };
  expect(snapshot.players.map(player => player.displayName).sort()).toEqual(['Player 1', 'Player 2']);
  expect(await page.evaluate(() => (window as Window & { sawLobby?: boolean }).sawLobby ?? false)).toBe(false);
  // The bench's list names each question by its text (the bench bar is outside the host screen).
  await page.locator('.bench-nav-pick').click();
  await expect(page.getByRole('dialog', { name: 'Go to a question' }).getByRole('button', { name: /^3\s*Third pick/ })).toBeVisible();
});

test('next, previous, any question from the list or the running order; leaving pays out, playing again replaces points', async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const { sessionId, headers } = await openBench(page, baseURL!, 2);
  const host = page.frameLocator('iframe[title="Host screen"]');
  const phone = page.frameLocator('iframe[title="Phone of Player 1"]');
  await expect(phone.getByText(/You’re in, Player 1|You're in, Player 1/)).toBeVisible({ timeout: 20_000 });
  const pick = page.locator('.bench-nav-pick');
  await expect(pick).toHaveText(/Not started/);
  await expect(page.getByRole('button', { name: 'Previous question' })).toBeDisabled();

  // From the lobby, Next starts at question 1; Next again goes on (phones follow by themselves).
  await page.getByRole('button', { name: 'Start at question 1' }).click();
  await expect(pick).toHaveText(/Question 1 of 3/);
  await expect(phone.locator('.tile').filter({ hasText: 'First pick yes' })).toBeVisible();
  await page.getByRole('button', { name: 'Next question' }).click();
  await expect(pick).toHaveText(/Question 2 of 3/);
  await expect(phone.locator('.tile').filter({ hasText: 'Second pick yes' })).toBeVisible();

  // Keys on the bench: Shift + ← goes back.
  await page.locator('.bench-title').click();
  await page.keyboard.press('Shift+ArrowLeft');
  await expect(pick).toHaveText(/Question 1 of 3/);

  // Play question 1: a right answer, closed and revealed by the host.
  await phone.locator('.tile').filter({ hasText: 'First pick yes' }).click();
  await host.getByRole('button', { name: 'Close answers' }).click();
  await host.getByRole('button', { name: 'Reveal results' }).click();
  await expect.poll(() => points(page, baseURL!, sessionId, headers)).toMatchObject({ 'Player 1': '10000' });

  // Jump to question 3 from the list and answer it right.
  await pick.click();
  const list = page.getByRole('dialog', { name: 'Go to a question' });
  await list.getByRole('button', { name: /^3(?!\d)/ }).click();
  await expect(pick).toHaveText(/Question 3 of 3/);
  await phone.locator('.tile').filter({ hasText: 'Third pick yes' }).click();
  // Back to question 1 by clicking it in the host screen's running order: leaving question 3 reveals it and gives its
  // points (as Next does); question 1's earlier points go, and its answer is cleared.
  await host.locator('.hr-order-go').first().click();
  await expect(pick).toHaveText(/Question 1 of 3/);
  await expect.poll(() => points(page, baseURL!, sessionId, headers)).toMatchObject({ 'Player 1': '10000' });
  const tile = phone.locator('.tile').filter({ hasText: 'First pick yes' });
  await expect(tile).toBeVisible();
  await expect(tile).not.toHaveAttribute('data-on', 'true');

  // Answered again: question 1 counts once, not twice (10 for question 3, 10 for question 1).
  await tile.click();
  await host.getByRole('button', { name: 'Close answers' }).click();
  await host.getByRole('button', { name: 'Reveal results' }).click();
  await expect.poll(() => points(page, baseURL!, sessionId, headers)).toMatchObject({ 'Player 1': '20000' });
});
