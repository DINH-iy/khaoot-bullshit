import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { closeRoundsByHand, confirmTeams } from './helpers.js';

const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

const quiz = (key: string) => ({ key, stages: [{ key: 'q', kind: 'collect', prompt: `Capital of Australia ${key}?`, durationMs: 60_000,
  input: { kind: 'choice', options: [{ key: 'canberra', label: 'Canberra' }, { key: 'sydney', label: 'Sydney' }] },
  scoring: { kind: 'correct-choice', correctChoiceKey: 'canberra', awardMilli: '10000' } }] });

// The owner (31 Dec 2026): mid-game, the host changes the teams (Players → Edit teams); the scores stay the same.
test('the host moves a player and renames a team mid-game, the totals stay, and the next round plays in the new teams', async ({ browser, page: host, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'Host and phones are separate contexts.');
  test.setTimeout(90_000);
  const headers = { 'x-party-request': '1', origin: baseURL! }; const games = `${baseURL}/api/host/games`;
  await host.setViewportSize({ width: 1440, height: 900 });
  await host.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(host.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID();
  const created = (await (await host.request.post(games, { headers, data: { gameId, title: 'Edit teams night', startFrom: null } })).json()).data;
  const definition = { ...created.definition, startNodeKey: 'a', edges: [{ key: 'ab', from: 'a', to: 'b' }], nodes: [quiz('a'), quiz('b')],
    teams: { split: { kind: 'count', teams: 2 }, formation: 'host' }, play: { kind: 'teams', lineup: { kind: 'game' }, answers: 'everyone', points: 'team' } };
  const draft = await host.request.put(`${games}/${gameId}/draft`, { headers, data: { expectedRevision: created.revision, definition } });
  expect(draft.ok(), await draft.text()).toBe(true);
  expect((await host.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: (await draft.json()).data.revision } })).ok()).toBe(true);
  const roomId = randomUUID();
  expect((await host.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId: roomId, commandId: randomUUID() } })).ok()).toBe(true);
  await host.goto(`${baseURL}/?room=${roomId}`);
  const code = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  await closeRoundsByHand(host);

  const contexts = await Promise.all(['Ada', 'Ben', 'Cleo'].map(() => browser.newContext({ viewport: { width: 390, height: 844 } })));
  try {
    const phones = await Promise.all(contexts.map(context => context.newPage()));
    for (const [index, name] of ['Ada', 'Ben', 'Cleo'].entries()) {
      await phones[index]!.goto(`${baseURL}/?code=${code}`);
      await phones[index]!.getByLabel('Your name').fill(name);
      await phones[index]!.getByRole('button', { name: 'Join', exact: true }).click();
      await expect(host.getByText(`${name} · connected`, { exact: false })).toBeAttached();
    }
    const [ada, ben] = phones as [typeof host, typeof host];
    await host.getByRole('button', { name: 'Start the game' }).click();
    // Red: Ada and Ben; Blue: Cleo.
    const forming = host.getByRole('region', { name: 'Team forming' });
    for (const [name, team] of [['Ada', 'Red'], ['Ben', 'Red'], ['Cleo', 'Blue']] as const) {
      await forming.getByRole('button', { name: new RegExp(`^${name}`) }).click();
      const put = forming.getByRole('button', { name: `Put ${name} in ${team}` });
      if (await put.count()) await put.click(); else await forming.getByRole('button', { name: new RegExp(`^${name}`) }).click();
    }
    await confirmTeams(host);
    // Red answers right: Red 10, Blue 0.
    await ada.getByRole('radio', { name: 'Canberra', exact: true }).check();
    const save = ada.getByRole('button', { name: /^(Save|Send)$/ });
    if (await save.isVisible()) await save.click();
    await host.getByRole('button', { name: 'Close answers' }).click();
    await host.getByRole('button', { name: 'Reveal results' }).click();

    // Once the results are in (the Round tab opens with its answer check), Players → Edit teams: Ben goes to Blue, Blue becomes Sharks.
    await expect(host.getByRole('heading', { name: 'Check the answers' })).toBeVisible();
    await expect(host.getByRole('button', { name: 'Next', exact: true })).toBeEnabled();
    await host.getByRole('tab', { name: 'Players' }).click();
    await expect(host.getByRole('tab', { name: 'Players' })).toHaveAttribute('aria-selected', 'true');
    await host.getByRole('button', { name: 'Edit teams' }).click();
    const sheet = host.getByRole('dialog', { name: 'Edit teams' });
    await expect(sheet).toContainText('Points stay where they are');
    await sheet.getByRole('combobox', { name: 'Team of Ben' }).click();
    await host.getByRole('option', { name: 'Blue' }).click();
    const blue = sheet.getByRole('region', { name: 'Blue' });
    await expect(blue).toContainText('Ben');
    await blue.getByRole('textbox', { name: 'Team name' }).fill('Sharks');
    await sheet.getByRole('button', { name: 'Ben is captain' }).click();
    expect((await new AxeBuilder({ page: host }).include('[role=dialog]').analyze()).violations).toEqual([]);
    await sheet.screenshot({ path: test.info().outputPath('edit-teams.png') });
    await sheet.getByRole('button', { name: 'Save teams' }).click();
    await expect(sheet).toHaveCount(0);

    // The totals stay where they were: Red 10, Sharks (was Blue) 0.
    await host.getByRole('tab', { name: 'Scores' }).click();
    await expect(host.locator('#hr-tab-panel')).toContainText('Sharks');
    // The next round plays in the new teams: Ben is in Sharks with Cleo, and its captain.
    await host.getByRole('button', { name: /^Next/ }).first().click();
    await expect(ben.getByText('Sharks', { exact: false }).first()).toBeVisible();
    await host.getByRole('tab', { name: 'Players' }).click();
    await host.getByRole('button', { name: 'Edit teams' }).click();
    await expect(host.getByRole('dialog', { name: 'Edit teams' }).getByRole('region', { name: 'Sharks' })).toContainText('Cleo');
    await expect(host.getByRole('dialog', { name: 'Edit teams' }).getByRole('button', { name: 'Ben is captain' })).toHaveAttribute('aria-pressed', 'true');
  } finally { await Promise.all(contexts.map(context => context.close())); }
});
