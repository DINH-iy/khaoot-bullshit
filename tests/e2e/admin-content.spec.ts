import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const ownerToken = process.env['LOCAL_OWNER_TOKEN'];
if (!ownerToken || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');
const headers = (baseURL: string) => ({ origin: baseURL, 'x-party-request': '1' });

/** A PNG of the given size, drawn in the page (a gradient, so it is a real picture). */
const picture = async (page: Page, width: number, height: number) => Buffer.from(await page.evaluate(([w, h]) => {
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h }); const draw = canvas.getContext('2d')!;
  const fill = draw.createLinearGradient(0, 0, w, h); fill.addColorStop(0, '#3b2a8f'); fill.addColorStop(1, '#db2777'); draw.fillStyle = fill; draw.fillRect(0, 0, w, h);
  return canvas.toDataURL('image/png').split(',')[1]!;
}, [width, height] as const), 'base64');
const calm = (page: Page) => page.waitForFunction(() => document.getAnimations().every(animation => animation.playState !== 'running'));

// Both browser projects share one database: one runs these, so the site's own settings are not changed twice at once.
test.beforeEach(() => { test.skip(test.info().project.name !== 'desktop-chrome', 'The site settings are shared; one project checks them.'); });

test('the owner gives the join screen a picture, a logo and a welcome line, and players see them before typing a code', async ({ browser, page, baseURL }) => {
  expect((await page.request.post(`${baseURL}/api/host/claim`, { headers: headers(baseURL!), data: { token: ownerToken } })).ok()).toBe(true);
  const before = (await (await page.request.get(`${baseURL}/api/host/site-look`, { headers: headers(baseURL!) })).json()).data;
  try {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/?admin=look');
    await expect(page.getByRole('heading', { name: 'Join screen', level: 1 })).toBeVisible();
    await page.getByLabel('Background picture', { exact: true }).setInputFiles({ name: 'party-night.png', mimeType: 'image/png', buffer: await picture(page, 960, 540) });
    await expect(page.locator('.jn-picture-name')).toHaveText('party-night.png · 960 × 540');
    await page.getByLabel('Logo emoji (empty: no logo)').fill('🎉');
    await page.getByLabel('Welcome line').fill('Ready to party?');
    // The phone preview follows before anything is saved.
    await expect(page.locator('.jn-screen')).toContainText('Ready to party?');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByText('Saved: players see it now.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
    await calm(page);
    expect((await new AxeBuilder({ page }).include('.admin-shell').analyze()).violations).toEqual([]);
    await page.getByRole('button', { name: 'More style options' }).click();
    await expect(page.getByRole('region', { name: 'More style options' })).toBeVisible();

    // A player: the welcome line is the heading, with the logo and the picture.
    const player = await browser.newPage();
    try {
      await player.goto(`${baseURL}/`);
      await expect(player.getByRole('heading', { name: 'Ready to party?', level: 1 })).toBeVisible();
      await expect(player.locator('.join-logo.emoji')).toHaveText('🎉');
      await expect(player.locator('.join-page')).toHaveAttribute('style', /api\/media\//);
    } finally { await player.close(); }
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  } finally {
    await page.request.post(`${baseURL}/api/host/site-look`, { headers: headers(baseURL!), data: before });
  }
});

test('the owner gives a minigame a cover picture, chooses what stays in view and goes back to the default', async ({ page, baseURL }) => {
  expect((await page.request.post(`${baseURL}/api/host/claim`, { headers: headers(baseURL!), data: { token: ownerToken } })).ok()).toBe(true);
  const covers = async () => (await (await page.request.get(`${baseURL}/api/site/covers`)).json()).data;
  await page.request.post(`${baseURL}/api/host/minigame-covers`, { headers: headers(baseURL!), data: { game: 'reaction', cover: null } });
  try {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/?admin=minigames');
    await expect(page.getByRole('heading', { name: 'Minigame covers', level: 1 })).toBeVisible();
    await page.getByRole('button', { name: 'Reaction duel' }).click();
    const detail = page.getByRole('complementary', { name: 'Cover of Reaction duel' });
    await expect(detail.getByText('Default', { exact: true })).toBeVisible();
    // Too small for a 16:10 cover: said, and nothing is uploaded.
    await detail.locator('input[type=file]').setInputFiles({ name: 'small.png', mimeType: 'image/png', buffer: await picture(page, 320, 200) });
    await expect(detail.getByRole('alert')).toHaveText('That picture is too small: it needs at least 640 × 400.');
    await detail.locator('input[type=file]').setInputFiles({ name: 'reaction.png', mimeType: 'image/png', buffer: await picture(page, 800, 600) });
    await expect(page.getByText('Reaction duel has your picture now.')).toBeVisible();
    await expect(detail.getByText('Your picture', { exact: true })).toBeVisible();
    expect((await covers()).reaction).toMatchObject({ x: 50, y: 50 });
    // The arrow keys move the picture (as dragging does): what stays in view is saved.
    await detail.getByRole('application').focus();
    await page.keyboard.press('ArrowDown');
    await expect.poll(async () => (await covers()).reaction?.y).toBe(45);
    await page.getByRole('group', { name: 'Show covers' }).getByRole('button', { name: 'Your pictures' }).click();
    await expect(page.getByRole('button', { name: 'Reaction duel' })).toBeVisible();
    await calm(page);
    expect((await new AxeBuilder({ page }).include('.admin-shell').analyze()).violations).toEqual([]);
    await detail.getByRole('button', { name: 'Use default cover' }).click();
    await expect(page.getByText('Reaction duel has its default cover again.')).toBeVisible();
    expect((await covers()).reaction).toBeUndefined();
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  } finally {
    await page.request.post(`${baseURL}/api/host/minigame-covers`, { headers: headers(baseURL!), data: { game: 'reaction', cover: null } });
  }
});
