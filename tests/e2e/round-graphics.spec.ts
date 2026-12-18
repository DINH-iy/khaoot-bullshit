import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

// The round graphics (owner, 13 and 14 Dec 2026): besides the turning beams, Spotlight & curtain, Number slam, Neon sign,
// Film countdown, Christmas, New Year's Eve and Birthday. Each is picked in the Round scene's Design tab and plays on the shared screen. GRAPHIC_SHOTS=<folder> saves
// a picture of each, mid-way and at rest.
const graphics = ['beams', 'spotlight', 'slam', 'neon', 'film', 'christmas', 'newyear', 'birthday', 'warp', 'vinyl', 'arcade', 'jungle', 'swamp', 'orbit', 'premiere', 'panels', 'horizon', 'romania', 'elf', 'snowglobe'] as const;
const names = { beams: 'Beams', spotlight: 'Spotlight & curtain', slam: 'Number slam', neon: 'Neon sign', film: 'Film countdown', christmas: 'Christmas', newyear: 'New Year’s Eve', birthday: 'Birthday', warp: 'Warp drive', vinyl: 'Vinyl drop', arcade: 'Game round', jungle: 'Jungle', swamp: 'Shrek’s swamp', orbit: 'Earth orbit', premiere: 'Golden premiere', panels: 'Comic rush', horizon: 'World premiere', romania: 'Romania', elf: 'Christmas elf', snowglobe: 'Christmas Shrek' } as const;

test('each round graphic plays on the shared screen and is picked in the editor', async ({ page: host, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'The host and the shared screen are separate contexts.');
  test.setTimeout(150_000);
  await host.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(host.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID(); const roomId = randomUUID();
  const games = `${baseURL}/api/host/games`; const headers = { 'x-party-request': '1', origin: baseURL! };
  const scenes = graphics.map((graphic, index) => ({ id: `r${index}`, type: 'round', name: names[graphic], auto: false, ...(graphic === 'beams' ? {} : { graphic }) }));
  expect((await host.request.post(`${games}/import`, { headers, data: { gameId, text: JSON.stringify({ title: `Round graphics ${Date.now()}`, scenes }) } })).ok()).toBe(true);

  // The editor: the Design tab lists the graphics as cards; picking one redraws the canvas.
  await host.goto(`${baseURL}/?edit=${gameId}&view=scene`);
  const sceneTabs = host.getByRole('tablist', { name: 'Settings for this scene' });
  await sceneTabs.getByRole('tab', { name: 'Design' }).click();
  const pick = host.getByRole('group', { name: 'Graphic' });
  await expect(pick.getByRole('button')).toHaveCount(graphics.length);
  await expect(pick.getByRole('button', { name: /^Beams/ })).toHaveAttribute('aria-pressed', 'true');
  await pick.getByRole('button', { name: /^Film countdown/ }).click();
  // Picking a graphic plays its entrance once over it on the canvas: the graphic shows (twice while it plays).
  await expect(host.locator('.tv-screen .round-intro.round-g-film').first()).toBeVisible();
  const shots = process.env['GRAPHIC_SHOTS'];
  if (shots) await host.screenshot({ path: `${shots}/editor-film.png` });
  await pick.getByRole('button', { name: /^Earth orbit/ }).click();
  await expect(host.locator('.tv-screen .round-g-orbit .orbit-satellite').first()).toBeVisible();
  await host.emulateMedia({ reducedMotion: 'no-preference' });
  await pick.getByRole('button', { name: /^Shrek/ }).click();
  const swamp = host.locator('.canvas-replay .round-g-swamp');
  for (const replay of [false, true]) {
    if (replay) {
      await host.locator('.canvas-play-graphic').click();
      await expect(swamp).toHaveCount(0);
      await host.locator('.canvas-play-graphic').click();
    }
    await expect(swamp).toHaveCSS('opacity', '1');
    await expect(swamp.locator('.bog-ground')).toHaveCSS('opacity', '0');
    await expect(swamp.locator('.bog-climbing-body')).toHaveCSS('opacity', '1');
    await expect(swamp.locator('.bog-ground')).toHaveCSS('opacity', '1');
  }
  await host.emulateMedia({ reducedMotion: 'reduce' });
  await pick.getByRole('button', { name: /^Christmas Shrek/ }).click();
  await expect(host.locator('.tv-screen .round-g-snowglobe .crystal-face').first()).toBeVisible();
  await pick.getByRole('button', { name: /^Christmas elf/ }).click();
  await expect(host.locator('.tv-screen .round-g-elf .elf-head').first()).toBeVisible();
  await pick.getByRole('button', { name: /^Romania/ }).click();
  await expect(host.locator('.tv-screen .ro-granny').first()).toBeAttached();
  await pick.getByRole('button', { name: /^Beams/ }).click();
  await expect(host.locator('.tv-screen .round-intro.round-g-beams').first()).toBeVisible();

  await expect(host.getByRole('status').filter({ hasText: 'All changes saved' })).toBeVisible({ timeout: 10_000 });
  const draft = (await (await host.request.get(`${games}/${gameId}`, { headers })).json()).data;
  expect((await host.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: draft.revision } })).ok()).toBe(true);
  expect((await host.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId: roomId, commandId: randomUUID() } })).ok()).toBe(true);
  await host.goto(`${baseURL}/?room=${roomId}`);
  const screenContext = await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: 'no-preference' });
  try {
    const screen = await screenContext.newPage();
    const pass = (await (await host.request.post(`${baseURL}/api/rooms/${roomId}/display`, { headers, data: {} })).json()).data.token;
    await screen.goto(`${baseURL}/?room=${roomId}&display=1#access=${pass}`);
    await host.getByRole('button', { name: 'Start the game' }).click();
    const step = host.locator('.hr-primary:visible').first();
    for (const [index, graphic] of graphics.entries()) {
      if (index) await step.click();
      const intro = screen.locator(`.round-intro.round-g-${graphic}`);
      await intro.waitFor({ state: 'attached', timeout: 10000 });
      await expect(intro).toContainText(names[graphic]);
      await expect(intro).toBeVisible();
      if (graphic === 'swamp') {
        await expect(intro.locator('.bog-ground')).toHaveCSS('opacity', '0');
        await expect(intro.locator('.bog-climbing-body')).toHaveCSS('opacity', '1');
      }
      if (graphic === 'swamp' || graphic === 'snowglobe') {
        await expect(intro.locator('.bog-digits')).toHaveAttribute('aria-label', String(index + 1));
      }
      else await expect(intro.locator('.round-card-number')).toHaveText(String(index + 1));
      for (const [width, height] of [[600, 810], [1680, 720], [1280, 720]] as const) {
        await screen.setViewportSize({ width, height });
        const bounds = await intro.boundingBox();
        expect(Math.abs(bounds!.width - bounds!.height * 16 / 9)).toBeLessThan(2);
      }
      if (shots) for (const at of [0, 1, 2]) { await screen.screenshot({ path: `${shots}/${graphic}-mid${at}.png` }); await screen.waitForTimeout(250); }
      if (graphic === 'snowglobe') {
        await expect(intro.locator('.crystal-face')).toHaveCSS('opacity', '0');
        await expect(intro.locator('.crystal-face')).toHaveCSS('opacity', '1');
        await expect(intro.locator('.round-board')).toHaveCSS('opacity', '1');
      } else await screen.waitForTimeout(3600);
      if (shots) await screen.screenshot({ path: `${shots}/${graphic}-rest.png` });
      // At rest the number is fully there (the film's waits for its countdown).
      await expect.poll(() => intro.locator('.round-card-number').evaluate(element => Number(getComputedStyle(element).opacity))).toBe(1);
    }
  } finally {
    await screenContext.close();
  }
});
