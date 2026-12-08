import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const ownerToken = process.env['LOCAL_OWNER_TOKEN'];
if (!ownerToken || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

test('the Simple editor: a person the owner switched it on for makes a game from templates, with only the essentials', async ({ page, browser, baseURL }) => {
  test.skip(test.info().project.name === 'android-chrome', 'Editing is checked on the desktop.');
  await page.setViewportSize({ width: 1440, height: 900 });
  const headers = { 'x-party-request': '1', origin: baseURL! };
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const tag = randomUUID().slice(0, 6);
  const made = (await (await page.request.post(`${baseURL}/api/host/people`, { headers, data: { name: `Oma ${tag}`, canEdit: true } })).json()).data as { id: string; key: string };
  expect((await page.request.post(`${baseURL}/api/host/people/${made.id}/simple-editor`, { headers, data: { simpleEditor: true } })).ok()).toBe(true);

  const context = await browser.newContext({ baseURL, viewport: { width: 1440, height: 900 } }); const editor = await context.newPage();
  try {
    expect((await editor.request.post(`${baseURL}/api/people/claim`, { headers, data: { token: made.key } })).ok()).toBe(true);
    const gameId = randomUUID();
    expect((await editor.request.post(`${baseURL}/api/host/games`, { headers, data: { gameId, title: `Birthday ${tag}`, startFrom: null } })).ok()).toBe(true);
    const definition = async () => (await (await editor.request.get(`${baseURL}/api/host/games/${gameId}`, { headers })).json()).data.definition as { startNodeKey: string; nodes: { key: string; stages: Record<string, unknown>[] }[]; edges: { from: string; to: string }[] };
    await editor.goto(`${baseURL}/?edit=${gameId}`);
    // No Flow, Scene or Look tabs and no Publish: the parts, the TV and one part's words.
    const parts = editor.getByRole('navigation', { name: 'The parts of your game, in the order they play' });
    await expect(parts).toBeVisible();
    await expect(editor.getByRole('tablist', { name: 'Editor view' })).toHaveCount(0);
    await expect(editor.getByRole('button', { name: 'Start a room' })).toBeVisible();
    const before = (await definition()).nodes.length;

    // Add a part: nine templates in plain words; a question arrives filled in with an example.
    await parts.getByRole('button', { name: 'Add a part' }).click();
    const templates = editor.getByRole('dialog', { name: 'What comes next?' });
    await expect(templates.getByRole('button')).toHaveCount(10);   // nine templates and Close
    await templates.getByRole('button', { name: /^Question/ }).click();
    const panel = editor.getByRole('complementary');
    await expect(panel.getByRole('textbox', { name: 'Question', exact: true })).toHaveValue('What is the capital of France?');
    await expect(panel.getByRole('textbox', { name: 'Answer 4' })).toHaveValue('Madrid');
    // Only the essentials: its words, its answers, its time. Points, picture, music and notes are behind More options.
    await expect(panel.getByRole('group', { name: 'Points' })).toHaveCount(0);
    await panel.getByRole('textbox', { name: 'Question', exact: true }).fill('How old is Oma this year?');
    await panel.getByRole('textbox', { name: 'Answer 2' }).fill('82');
    await panel.getByRole('button', { name: 'Make 82 the right answer' }).click();
    await expect(panel.getByRole('button', { name: '82 is the right answer' })).toHaveAttribute('aria-pressed', 'true');
    await panel.getByRole('group', { name: 'Time to answer' }).getByRole('button', { name: '10 s' }).click();
    await panel.getByRole('button', { name: /^More options/ }).click();
    await panel.getByRole('group', { name: 'Points' }).getByRole('button', { name: 'Double' }).click();
    await expect(editor.getByRole('status').filter({ hasText: 'Saved by itself' })).toBeVisible();
    // The same definition the full editor writes: one more scene, linked into the line, with these settings.
    await expect.poll(async () => (await definition()).nodes.length).toBe(before + 1);
    const saved = await definition(); const question = saved.nodes.find(node => node.stages[0]?.['prompt'] === 'How old is Oma this year?')!;
    expect(question.stages[0]).toMatchObject({ kind: 'collect', durationMs: 10_000, scoring: { kind: 'correct-choice', correctChoiceKey: 'b', awardMilli: '20000' } });
    expect(saved.edges.filter(edge => edge.from === question.key || edge.to === question.key).length).toBeGreaterThanOrEqual(1);
    expect((await new AxeBuilder({ page: editor }).analyze()).violations).toEqual([]);

    // Moving a part up changes the order the game plays in; removing it asks first.
    await panel.getByRole('button', { name: 'More for this part' }).click();
    await editor.getByRole('menuitem', { name: 'Move up' }).click();
    await expect.poll(async () => { const now = await definition(); return now.edges.some(edge => edge.from === question.key); }).toBe(true);
    await panel.getByRole('button', { name: 'More for this part' }).click();
    await editor.getByRole('menuitem', { name: 'Remove this part' }).click();
    await editor.getByRole('alertdialog').getByRole('button', { name: 'Remove' }).click();
    await expect.poll(async () => (await definition()).nodes.length).toBe(before);

    // The owner switches it off: the same person gets the full editor again.
    expect((await page.request.post(`${baseURL}/api/host/people/${made.id}/simple-editor`, { headers, data: { simpleEditor: false } })).ok()).toBe(true);
    await editor.reload();
    await expect(editor.getByRole('tablist', { name: 'Editor view' })).toBeVisible();
    await expect(parts).toHaveCount(0);
  } finally { await context.close(); }
});
