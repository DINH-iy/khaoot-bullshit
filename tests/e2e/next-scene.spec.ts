import { randomUUID } from 'node:crypto';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { closeRoundsByHand } from './helpers.js';

const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

// To the next scene (canvas page 66) in a real room: lobby, scenes and awards on the shared screen, a second screen that
// asks for less motion, the host and a phone. NEXT_SCENE_SHOTS=<folder> saves pictures of the way.
const shots = process.env['NEXT_SCENE_SHOTS'];
const quiz = (id: string, extra: object = {}) => ({ id, type: 'quiz', question: `Secret question ${id}?`, answers: ['Canberra', 'Sydney'], correct: 'Canberra', seconds: 60, ...extra });
/** Remembers every animation the page shows, and what the page's parts were. */
const watch = (page: Page) => page.addInitScript(() => {
  const seen: { faces: number; walking: number }[] = []; Object.assign(window, { seen });
  new MutationObserver(() => { const layer = document.querySelectorAll('.ns-layer'); const last = seen.at(-1);
    if (layer.length && !(window as { on?: boolean }).on) { (window as { on?: boolean }).on = true; seen.push({ faces: 0, walking: 0 }); }
    else if (!layer.length) (window as { on?: boolean }).on = false;
    if (layer.length && last) { last.faces = Math.max(last.faces, document.querySelectorAll('.ns-layer .ns-face').length); }
  }).observe(document, { childList: true, subtree: true });
});
const plays = (page: Page) => page.evaluate(() => (window as unknown as { seen: unknown[] }).seen.length);

async function room(host: Page, baseURL: string, look: object, scenes: object[]) {
  await host.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(host.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID(); const roomId = randomUUID(); const headers = { 'x-party-request': '1', origin: baseURL }; const games = `${baseURL}/api/host/games`;
  const made = await host.request.post(`${games}/import`, { headers, data: { gameId, text: JSON.stringify({ title: `Next scene ${Date.now()}`, look, scenes }) } });
  expect(made.ok(), await made.text()).toBe(true);
  const draft = (await (await host.request.get(`${games}/${gameId}`, { headers })).json()).data;
  expect((await host.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: draft.revision } })).ok()).toBe(true);
  expect((await host.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId: roomId, commandId: randomUUID() } })).ok()).toBe(true);
  const display = (await (await host.request.post(`${baseURL}/api/rooms/${roomId}/display`, { headers, data: {} })).json()).data.token as string;
  await host.goto(`${baseURL}/?room=${roomId}`);
  const code = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  await closeRoundsByHand(host);
  return { roomId, code, screenUrl: `${baseURL}/?room=${roomId}&display=1#access=${display}` };
}

test('one animation between scenes, the same everywhere: Next up, Another, Skip, reload, Undo, less motion, phones', async ({ page: host, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'Host, screens and phones are separate contexts.');
  test.setTimeout(150_000);
  const errors: string[] = []; const listen = (page: Page) => page.on('pageerror', error => errors.push(error.message));
  await host.setViewportSize({ width: 1440, height: 900 }); listen(host);
  const contexts: BrowserContext[] = [];
  try {
    const { code, screenUrl } = await room(host, baseURL!, { theme: { preset: 'paper-night' }, nextScene: { use: 'surprise', speed: 'slow' } },
      [quiz('q1'), quiz('q2', { look: { nextScene: { use: 'bus' } } }), { id: 'r', type: 'round', name: 'Finale', graphic: 'film', auto: false }, quiz('q3')]);
    const open = async (options: Parameters<typeof browser.newContext>[0]) => { const context = await browser.newContext(options); contexts.push(context); const page = await context.newPage(); listen(page); await watch(page); return page; };
    const screen = await open({ viewport: { width: 1280, height: 720 }, reducedMotion: 'no-preference' }); await screen.goto(screenUrl);
    const calm = await open({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' }); await calm.goto(screenUrl);
    const phones: Page[] = [];
    for (const name of ['Ada', 'Bo']) {
      const phone = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'no-preference' }); phones.push(phone);
      await phone.goto(`${baseURL}/?code=${code}`); await phone.getByLabel('Your name').fill(name); await phone.getByRole('button', { name: 'Join', exact: true }).click();
      await expect(host.getByText(`${name} · connected`, { exact: false })).toBeVisible();
    }
    const layer = screen.locator('.ns-layer').first();
    const answerAll = async () => {
      for (const phone of phones) { await phone.getByRole('radio', { name: /Canberra/ }).click(); await phone.getByRole('button', { name: 'Save' }).click(); }
      await expect(host.getByText('2 of 2 answered').first()).toBeVisible();
    };
    const reveal = async () => { await host.getByRole('button', { name: /^Close answers/ }).click(); await host.getByRole('button', { name: /^Reveal results/ }).click(); };

    // From the lobby to the first scene; the scene's own time stands still until it is there.
    await host.getByRole('button', { name: 'Start the game' }).click();
    await expect(layer).toBeAttached(); await expect(host.getByRole('button', { name: /^Skip/ })).toBeVisible();
    if (shots) await screen.screenshot({ path: `${shots}/first.png` });
    await expect(screen.locator('.ns-layer')).toHaveCount(0); await expect(screen.getByRole('heading', { name: 'Secret question q1?' }).last()).toBeVisible();
    expect(await plays(screen)).toBe(1); expect(await plays(calm)).toBe(1);
    await answerAll(); await reveal();

    // The scene that comes has an animation of its own: nothing is left to chance, so there is nothing to say about it.
    const up = host.getByRole('group', { name: 'Next up' }); await expect(host.getByRole('button', { name: /^Next/ })).toBeVisible(); await expect(up).toHaveCount(0);
    await host.getByRole('button', { name: /^Next/ }).click();
    await expect(screen.locator('.ns-bus')).toBeAttached(); await expect(calm.locator('.ns-bus')).toHaveCount(0);
    await screen.waitForTimeout(1100); if (shots) { await screen.screenshot({ path: `${shots}/bus.png` }); await host.screenshot({ path: `${shots}/on-the-way.png` }); }
    // Only this room's players sit in it.
    await expect(screen.locator('.ns-bus .ns-face')).toHaveCount(2);
    // Skip: every screen goes straight to the scene.
    await host.getByRole('button', { name: /^Skip/ }).click();
    await expect(screen.locator('.ns-layer')).toHaveCount(0, { timeout: 700 });
    await expect(screen.getByRole('heading', { name: 'Secret question q2?' }).last()).toBeVisible(); await expect(host.getByRole('button', { name: /^Close answers/ })).toBeVisible();

    // A reload is late: it plays nothing.
    await screen.reload(); await expect(screen.getByRole('heading', { name: 'Secret question q2?' }).last()).toBeVisible(); expect(await plays(screen)).toBe(0);
    await answerAll(); await reveal();
    // A round with its own graphic keeps its own entrance: nothing comes with it, and nothing is said about it.
    await expect(host.getByRole('button', { name: /^Next/ })).toBeVisible(); await expect(up).toHaveCount(0);
    await host.getByRole('button', { name: /^Next/ }).click();
    await expect(screen.locator('.round-g-film').first()).toBeVisible(); expect(await plays(screen)).toBe(0);
    // Undo goes back without one.
    await host.getByRole('button', { name: 'Undo' }).click(); await expect(screen.locator('.round-g-film')).toHaveCount(0); expect(await plays(screen)).toBe(0);
    await host.getByRole('button', { name: /^Next/ }).click(); await expect(screen.locator('.round-g-film').first()).toBeVisible();
    await host.getByRole('button', { name: /^Next/ }).click(); await expect(screen.getByRole('heading', { name: 'Secret question q3?' }).last()).toBeVisible();
    await expect(screen.locator('.ns-layer')).toHaveCount(0); expect(await plays(screen)).toBe(1);
    await answerAll(); await reveal();

    // To the awards, with Surprise me: the host alone sees what comes, Another says a different one, and one plays.
    await expect(up).toBeVisible(); await expect(up).toContainText('The awards'); await expect(screen.getByText('Next up')).toHaveCount(0); await expect(phones[0]!.getByText('Next up')).toHaveCount(0);
    if (shots) await host.screenshot({ path: `${shots}/next-up.png` }); const before = await up.locator('.ns-card-name b').textContent();
    await up.getByRole('button', { name: 'Another' }).click(); await expect(up.locator('.ns-card-name b')).not.toHaveText(before!);
    await host.getByRole('button', { name: /^Next|^Finish|^To the awards/ }).first().click();
    await expect(layer).toBeAttached(); await expect(screen.locator('.ns-layer')).toHaveCount(0); expect(await plays(screen)).toBe(2);
    expect(await plays(phones[0]!)).toBe(0);
    // Nothing of the way stays on the page.
    expect(await screen.locator('.room.room-display').count()).toBe(1);
    expect(errors).toEqual([]);
  } finally { for (const context of contexts) await context.close(); }
});

test('a game without a choice moves on as before', async ({ page: host, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'Host and screen are separate contexts.');
  test.setTimeout(90_000);
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: 'no-preference' });
  try {
    const { screenUrl } = await room(host, baseURL!, { theme: { preset: 'party' } }, [quiz('q1'), quiz('q2')]);
    const screen = await context.newPage(); await watch(screen); await screen.goto(screenUrl);
    await host.getByRole('button', { name: 'Start the game' }).click(); await expect(screen.getByRole('heading', { name: 'Secret question q1?' }).last()).toBeVisible();
    await expect(host.getByRole('button', { name: /^Skip$/ })).toHaveCount(0); await expect(host.getByRole('group', { name: 'Next up' })).toHaveCount(0); expect(await plays(screen)).toBe(0);
  } finally { await context.close(); }
});

test('Look › Animations: Surprise me with one left out, and back to as before', async ({ page, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'A desktop editor.');
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${token}`); await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID(); const headers = { 'x-party-request': '1', origin: baseURL! }; const games = `${baseURL}/api/host/games`;
  expect((await page.request.post(`${games}/import`, { headers, data: { gameId, text: JSON.stringify({ title: `Ways ${Date.now()}`, scenes: [quiz('q1'), quiz('q2')] }) } })).ok()).toBe(true);
  const look = async () => (await (await page.request.get(`${games}/${gameId}`, { headers })).json()).data.definition.presentation?.nextScene;
  await page.goto(`${baseURL}/?edit=${gameId}&view=look`);
  await page.getByRole('tab', { name: 'Animations' }).click();
  // The small pictures stand still until somebody points at one; with less motion always.
  const walking = (target: Page) => target.evaluate(() => document.getAnimations().filter(animation => animation instanceof CSSAnimation && animation.animationName === 'ns-walk').length);
  expect(await walking(page)).toBe(0); await page.locator('[data-key="walk"]').first().hover(); expect(await walking(page)).toBe(0);
  await page.emulateMedia({ reducedMotion: 'no-preference' }); await page.mouse.move(700, 20); expect(await walking(page)).toBe(0);
  await page.locator('[data-key="walk"]').first().hover(); await expect.poll(() => walking(page)).toBeGreaterThan(0);
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.mouse.move(700, 20);
  // This text says nothing about it: the game moves on as before, until the maker chooses.
  const choices = page.getByRole('radiogroup', { name: 'To the next scene' });
  await expect(choices.getByRole('radio')).toHaveCount(13); await expect(choices.getByRole('radio', { checked: true })).toHaveCount(0);
  expect(await look()).toBeUndefined();
  await choices.getByRole('radio', { name: 'Surprise me' }).click();
  const out = page.getByRole('group', { name: 'Surprise me: tap one to leave it out' }); await out.getByRole('checkbox', { name: 'The bus' }).click();
  await expect(page.getByText('11 of 12')).toBeVisible();
  if (shots) await page.screenshot({ path: `${shots}/editor.png` });
  await expect.poll(async () => (await look())?.from?.length, { timeout: 10_000 }).toBe(11);
  await page.getByRole('button', { name: 'As before' }).click();
  await expect.poll(look, { timeout: 10_000 }).toBeUndefined();
});
