import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { closeRoundsByHand } from './helpers.js';

const ownerToken = process.env['LOCAL_OWNER_TOKEN'];
if (!ownerToken || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

test('the host counts a wrong answer as correct after the reveal, and the player sees it with the points', async ({ browser, baseURL }) => {
  test.skip(test.info().project.name === 'android-chrome', 'Hosted on the desktop.');
  const headers = { 'x-party-request': '1', origin: baseURL! };
  const contexts = await Promise.all([browser.newContext(), browser.newContext(), browser.newContext({ viewport: { width: 390, height: 844 } })]);
  const [host, ada, ben] = await Promise.all(contexts.map(context => context.newPage())) as [Page, Page, Page];
  try {
    await host.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
    await expect(host.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
    const gameId = randomUUID(); const roomId = randomUUID(); const games = `${baseURL}/api/host/games`;
    const text = JSON.stringify({ title: `Verdicts ${gameId.slice(0, 6)}`, scenes: [
      { id: 'q1', type: 'quiz', question: 'Capital of Australia?', answers: ['Canberra', 'Sidney'], correct: 'Canberra' }] });
    expect((await host.request.post(`${games}/import`, { headers, data: { gameId, text } })).ok()).toBe(true);
    const draft = (await (await host.request.get(`${games}/${gameId}`, { headers })).json()).data;
    expect((await host.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: draft.revision } })).ok()).toBe(true);
    expect((await host.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId: roomId, commandId: randomUUID() } })).ok()).toBe(true);
    await host.goto(`${baseURL}/?room=${roomId}`);
    const code = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
    await closeRoundsByHand(host);
    for (const [phone, name] of [[ada, 'Ada'], [ben, 'Ben']] as const) {
      await phone.goto(`${baseURL}/?code=${code}`);
      await phone.getByLabel('Your name').fill(name);
      await phone.getByRole('button', { name: 'Join', exact: true }).click();
      await expect(host.getByText(`${name} · connected`, { exact: false })).toBeVisible();
    }
    await host.getByRole('button', { name: 'Start the game' }).click();
    for (const [phone, answer] of [[ada, 'Canberra'], [ben, 'Sidney']] as const) {
      await phone.getByRole('radio', { name: answer, exact: true }).check();
      // An imported game keeps the Save answer button unless it says "saveOnTap": true.
      await phone.getByRole('button', { name: 'Save answer' }).click();
    }
    await expect(host.locator('.hr-answered')).toContainText('2 of 2 answered');
    await host.getByRole('button', { name: 'Close answers' }).click();
    await host.getByRole('button', { name: 'Reveal results' }).click();

    // "Sidney" was meant as Sydney… and the question was disputed: the host counts Ben's answer as correct.
    // The Round tab opens on its own with the checks (page 40).
    await expect(host.getByRole('tab', { name: /^Round/ })).toHaveAttribute('aria-selected', 'true');
    const checks = host.getByRole('region', { name: 'Check the answers' });
    const benRow = checks.locator('.rt-check', { hasText: 'Ben' });
    await expect(benRow.locator('.rt-verdict')).toHaveClass(/is-wrong/);
    await checks.getByRole('group', { name: 'Check the answers' }).getByRole('button', { name: 'Wrong 1' }).click();
    await expect(checks.locator('.rt-check')).toHaveCount(1);
    await checks.getByRole('button', { name: 'Count the answer from Ben as correct' }).click();
    // Counted as correct, Ben leaves the Wrong list; All shows him again.
    await expect(checks.locator('.rt-check')).toHaveCount(0);
    await checks.getByRole('group', { name: 'Check the answers' }).getByRole('button', { name: /^All/ }).click();
    await expect(benRow.locator('.rt-verdict')).toHaveClass(/is-right/);
    await expect(benRow).toContainText('counted by you');
    await expect(ben.getByText('The host counted your answer as correct.')).toBeVisible();
    // The phone's verdict follows the host: wrong became right, with the points.
    await expect(ben.locator('.r-verdict-title')).toHaveText('Correct!');
    await expect(ben.locator('.r-verdict-points')).toHaveText('+10');
    expect((await new AxeBuilder({ page: host }).include('.rt-tool').analyze()).violations).toEqual([]);
    if (process.env['TEAM_SHOTS']) { await checks.screenshot({ path: `${process.env['TEAM_SHOTS']}/answer-checks.png` }); await ben.screenshot({ path: `${process.env['TEAM_SHOTS']}/phone-verdict.png` }); }
    // Undo: back to the round's own scoring.
    await checks.getByRole('button', { name: 'Undo your change for Ben' }).click();
    await expect(benRow.locator('.rt-verdict')).toHaveClass(/is-wrong/);
    await expect(ben.getByText('The host counted your answer as correct.')).toHaveCount(0);
    await expect(ben.locator('.r-verdict-title')).toHaveText('Not this time');
    await expect(ben.locator('.r-verdict-points')).toHaveText('+0');
  } finally { for (const context of contexts) await context.close().catch(() => undefined); }
});
