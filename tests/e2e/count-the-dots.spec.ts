import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { chooseOption, closeHostFold, closeRoundsByHand, openHostFold, openSetting, openSetUp, dashedCode, startMinigame } from './helpers.js';

const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

test('Count the Dots shows one pattern on both displays and accepts a guess while the dots are visible', async ({ page: host, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'The phone uses a separate narrow touch context.');
  await host.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(host.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID();
  const roomId = randomUUID();
  const games = `${baseURL}/api/host/games`;
  const headers = { 'x-party-request': '1', origin: baseURL! };
  const draft = (await (await host.request.post(games, { headers, data: { gameId, title: 'Dot night', startFrom: 'timed-quiz' } })).json()).data;
  const definition = {
    formatVersion: 2, title: 'Dot night', startNodeKey: 'dots', edges: [],
    nodes: [{ key: 'dots', stages: [{ key: 'main', kind: 'minigame', prompt: 'Count carefully', game: 'count-the-dots',
      durationMs: 12_000, countdownSeconds: 1, settings: { viewSeconds: 6 } }] }],
  };
  expect((await host.request.put(`${games}/${gameId}/draft`, { headers, data: { expectedRevision: draft.revision, definition } })).ok()).toBe(true);
  await host.goto(`${baseURL}/?edit=${gameId}&view=scene`);
  const configure = host.getByRole('button', { name: 'All settings', exact: true });
  let configuration = await openSetUp(host);
  await expect((await openSetting(configuration, 'You see them')).getByLabel('Reveal easing')).toHaveAttribute('value', 'ease-in');
  await host.keyboard.press('Escape');
  await expect(configuration.getByRole('button', { name: 'You see them 6 s' })).toBeFocused();
  // Another game: the wall, with this game chosen; closing it comes back.
  await configuration.getByRole('button', { name: 'Another game' }).first().click();
  const wall = host.getByRole('dialog', { name: 'Which minigame?' });
  await expect(wall.getByRole('button', { name: 'Count the Dots' })).toHaveAttribute('aria-pressed', 'true');
  await wall.getByRole('button', { name: 'Close' }).click();
  await expect(host.getByRole('dialog', { name: 'Count the Dots' })).toBeVisible();
  await configuration.getByRole('button', { name: 'Another game' }).first().click();
  await wall.getByRole('searchbox', { name: 'Search' }).fill('speed run');
  await wall.getByRole('button', { name: 'Speed run' }).click();
  await (await openSetting(configuration, 'Course')).getByRole('button', { name: 'Customize course' }).click();
  const tile = configuration.locator('.phone-screen .speed-run-board > span').nth(4);
  await expect(tile).toHaveClass(/wall/);
  // The course opens in a dialog of its own over the set-up window.
  const course = host.getByRole('dialog', { name: 'Obstacle course' });
  await course.getByRole('button', { name: 'Row 1, column 5' }).click();
  await course.getByRole('button', { name: 'Apply course' }).click();
  await expect(tile).not.toHaveClass(/wall/);
  const desktop = host.viewportSize()!;
  // On a phone: the shared screen above the phone, two buttons a row, and a setting in a sheet from below.
  await host.setViewportSize({ width: 360, height: 640 });
  await expect(configuration.getByRole('button', { name: 'Done', exact: true }).first()).toBeInViewport({ ratio: 1 });
  await host.setViewportSize(desktop);
  // Escape closes the setting that is open, not the window. Cancel throws everything away.
  await host.keyboard.press('Escape');
  await expect(configuration.getByRole('dialog', { name: 'Course' })).toHaveCount(0);
  await configuration.getByRole('button', { name: 'Cancel', exact: true }).last().click();
  await expect(configure).toBeFocused();
  configuration = await openSetUp(host);
  await expect(configuration.getByRole('heading', { name: 'Count the Dots' })).toBeVisible();
  const view = await openSetting(configuration, 'You see them');
  await chooseOption(view.getByLabel('Reveal easing'), 'ease-in-out');
  await expect(view.getByRole('textbox', { name: 'Dot viewing time' })).toHaveValue('6');
  await expect((await openSetting(configuration, 'Time')).getByRole('textbox', { name: 'Guessing time' })).toHaveValue('12');
  const dots = await openSetting(configuration, 'Dots');
  const dotCountOptions = dots.getByRole('group', { name: 'Dot count' });
  await dotCountOptions.getByRole('button', { name: 'Random range' }).click();
  const minimum = dots.getByRole('spinbutton', { name: 'Minimum' });
  // The standard random range (owner, 14 Dec 2026: 20–120 so the dots stay loose).
  await expect(minimum).toHaveValue('20');
  await expect(dots.getByRole('spinbutton', { name: 'Maximum' })).toHaveValue('120');
  await minimum.fill('1');
  await expect(minimum).toHaveValue('1');
  await dotCountOptions.getByRole('button', { name: 'Exact' }).click();
  const dotCount = dots.getByRole('spinbutton', { name: 'Dot count' });
  await expect(dotCount).toHaveAttribute('max', '500');
  await dotCount.fill('1');
  await expect(dotCount).toHaveValue('1');
  await dotCount.fill('500');
  await expect(dotCount).toHaveValue('500');
  await dotCount.fill('501');
  await expect(dotCount).toHaveValue('500');
  await dotCount.fill('100');
  await (await openSetting(configuration, 'On top of each other')).getByRole('switch', { name: 'Allow slight overlap' }).click();
  await configuration.getByRole('button', { name: 'Done', exact: true }).click();
  const readDraft = async () => (await (await host.request.get(`${games}/${gameId}`, { headers })).json()).data;
  await expect.poll(async () => (await readDraft()).definition.nodes[0].stages[0].settings).toMatchObject({
    viewSeconds: 6, count: { mode: 'exact', value: 100 }, allowOverlap: true, revealEasing: 'ease-in-out',
  });
  const saved = await readDraft();
  await host.getByRole('button', { name: 'Try this scene' }).click();
  const practice = host.getByRole('dialog', { name: 'Preview' });
  const practiceBoard = practice.locator('.tv-screen').getByRole('img', { name: 'Dot pattern' });
  await expect(practiceBoard).toBeVisible();
  const practiceCount = 100;
  await expect(practiceBoard.locator('span')).toHaveCount(practiceCount);
  const practiceGuess = practice.getByRole('textbox', { name: 'How many dots?' });
  await expect(practiceGuess).toBeVisible();
  await expect(practiceBoard).toBeVisible();
  await practiceGuess.fill(String(practiceCount));
  await practiceGuess.press('Enter');
  await expect(practice.getByRole('status')).toHaveText(`${practiceCount} dots`);
  await expect(practice.locator('.practice-result')).toHaveText(`${practiceCount} · 0 off`);

  expect((await host.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: saved.revision } })).ok()).toBe(true);
  expect((await host.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId: roomId, commandId: randomUUID() } })).ok()).toBe(true);
  await host.goto(`${baseURL}/?room=${roomId}`);
  const code = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  await closeRoundsByHand(host);
  await openHostFold(host, 'Shared screen');
  await host.getByRole('button', { name: 'Create display link' }).click();
  const href = (await host.getByRole('link', { name: 'Open shared display' }).getAttribute('href'))!;
  await closeHostFold(host);
  const display = await host.context().newPage();
  await host.setViewportSize({ width: 1024, height: 600 });
  await display.setViewportSize({ width: 960, height: 540 });
  await host.emulateMedia({ reducedMotion: 'no-preference' });
  await display.emulateMedia({ reducedMotion: 'no-preference' });
  const mobile = await browser.newContext({ viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  try {
    await display.goto(href);
    await expect(display.getByRole('heading', { name: `Room ${dashedCode(code)}` })).toBeVisible();
    const phone = await mobile.newPage();
    await phone.goto(`${baseURL}/?code=${code}`);
    await phone.getByLabel('Your name').fill('Ada');
    await phone.getByRole('button', { name: 'Join', exact: true }).click();
    await expect(host.getByText('Ada', { exact: true }).first()).toBeVisible();
    await host.getByRole('button', { name: 'Start the game' }).click();
    await startMinigame(host);

    const board = (page: typeof host) => page.getByRole('img', { name: 'Dot pattern' });
    const guess = phone.getByRole('textbox', { name: 'How many dots?' });
    await expect(board(host)).toBeVisible();
    await expect(board(display)).toBeVisible();
    await expect(board(phone)).toHaveCount(0);
    await expect(board(host)).toBeInViewport({ ratio: 1 });
    await expect(board(display)).toBeInViewport({ ratio: 1 });
    await expect(guess).toBeEnabled();
    await expect(guess).toHaveAttribute('inputmode', 'numeric');
    const positions = (page: typeof host) => board(page).locator('span[aria-hidden="true"]').evaluateAll(dots => dots.map(dot => dot.getAttribute('style')));
    const dots = await positions(host);
    expect(dots).toHaveLength(100);
    expect(await positions(display)).toEqual(dots);

    await guess.fill(String(dots.length - 1));
    await phone.getByRole('button', { name: /^Lock in/ }).tap();
    await expect(phone.getByText(`Guess saved: ${dots.length - 1}`, { exact: true })).toBeVisible();
    await expect(board(display)).toBeVisible();
    await expect(phone.getByText('Actual count', { exact: true })).toHaveCount(0);
    await expect(board(display)).toHaveCount(0);
    await expect(board(host)).toHaveCount(0);
    await host.getByRole('button', { name: 'Close answers' }).click();
    const progress = await Promise.all([host, display].map(page => page.evaluateHandle(() => {
      const history: number[] = [];
      const observer = new MutationObserver(() => {
        const reveal = document.querySelector('.mg-dot-reveal');
        if (!reveal) return;
        const count = reveal.querySelectorAll('.mg-dot-board > span').length;
        if (history.at(-1) !== count) history.push(count);
        if (reveal.querySelector('[role=status]')) observer.disconnect();
      });
      observer.observe(document.body, { childList: true, subtree: true });
      return history;
    })));
    await host.getByRole('button', { name: 'Reveal results' }).click();
    await expect(display.locator('.mg-dot-reveal')).toBeVisible();
    // The count goes first, in the same screen: no name and no guess is there yet.
    await expect(display.locator('.res ol > li')).toHaveCount(0);
    for (const page of [host, display]) await expect(board(page)).toBeInViewport({ ratio: 1 });
    // Then everyone stands on the line (page 60), with their own guess.
    for (const page of [host, display]) await expect(page.locator('.res .res-title')).toHaveText('Ada was closest');
    for (const history of progress) {
      const counts = await history.jsonValue();
      expect(counts[0]).toBe(0);
      expect(counts.at(-1)).toBe(dots.length);
      expect(counts.length).toBeGreaterThan(2);
      expect(counts.every((count, index) => index === 0 || count > counts[index - 1]!)).toBe(true);
    }
    await expect(display.locator('.res ol > li').first()).toContainText(String(dots.length - 1));
    const phoneResult = phone.getByRole('region', { name: 'Results', exact: true });
    await expect(phoneResult.getByText('Actual count', { exact: true })).toBeVisible();
    await expect(phoneResult.getByText(String(dots.length), { exact: true })).toBeVisible();
    await expect(phoneResult.getByRole('status')).toContainText('1 off');
    await expect(phoneResult.getByText('Points this round', { exact: true })).toHaveCount(0);
    await expect(board(phone)).toHaveCount(0);
  } finally {
    await mobile.close();
    await display.close();
  }
});
