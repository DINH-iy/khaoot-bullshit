import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { closeHostFold, closeRoundsByHand, openHostFold, dashedCode } from './helpers.js';

/**
 * Baseline screenshots for the redesign (docs/design/redesign/BUILD_PLAN.md, step 0): every built-in game in the saved
 * custom look (and any built-in style asked for), the shared screen and a phone at each step the host takes. Later steps rerun this and compare.
 * Opt-in: BASELINE_SHOTS=<folder> BASELINE_STYLE_FILE=<styles.json> npm run test:e2e -- redesign-baseline --project=desktop-chrome [--workers=4]
 * Optional: BASELINE_GAMES=timed-quiz,draw-party  BASELINE_PRESETS=mbou,party (built-in styles, default none)
 */
const out = process.env['BASELINE_SHOTS'];
const token = process.env['LOCAL_OWNER_TOKEN'];
const GAMES = ['timed-quiz', 'friday-night-chaos', 'team-party', 'minigame-madness', 'bar-games', 'draw-party', 'picture-party', 'first-reliable-game'];
const pick = (all: string[], filter?: string) => filter ? all.filter(entry => filter.split(',').includes(entry)) : all;
const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/**
 * The styles: built-in presets by key (BASELINE_PRESETS, default none) plus saved styles from
 * BASELINE_STYLE_FILE, the JSON of GET /api/host/styles on the hosted app (everyone's saved styles).
 */
type Style = { key: string; theme: Record<string, unknown> };
const STYLES: Style[] = [
  ...(process.env['BASELINE_PRESETS'] ?? '').split(',').filter(Boolean).map(preset => ({ key: preset, theme: { preset } })),
  ...(() => {
    const file = process.env['BASELINE_STYLE_FILE']; if (!file) return [];
    const parsed = JSON.parse(readFileSync(file, 'utf8')) as { data?: unknown } | unknown[];
    const list = (Array.isArray(parsed) ? parsed : parsed.data) as { name: string; theme: Record<string, unknown> }[];
    return list.map(style => ({ key: `saved-${slug(style.name)}`, theme: style.theme }));
  })(),
];
const MAX_STEPS = 60;

/** The phone answers what it can, so the closed and revealed moments show an answer: the first choice, or a short text. */
async function answer(phone: Page) {
  // Teams the players pick themselves: join the first team, so the host can start the round.
  const join = phone.locator('button.team-join:enabled').first();
  if (await join.isVisible().catch(() => false)) await join.click({ timeout: 2000 }).catch(() => {});
  const submit = phone.locator('form button.primary').first();
  if (!(await submit.isVisible().catch(() => false))) return;
  const radio = phone.getByRole('radio').first();
  if (await radio.isVisible().catch(() => false)) await radio.check({ timeout: 2000 }).catch(() => {});
  const text = phone.locator('form textarea, form input[type=text]').first();
  if (await text.isVisible().catch(() => false)) await text.fill('Baseline', { timeout: 2000 }).catch(() => {});
  if (await submit.isEnabled().catch(() => false)) await submit.click({ timeout: 2000 }).catch(() => {});
}

for (const game of pick(GAMES, process.env['BASELINE_GAMES'])) for (const { key: style, theme } of STYLES) {
  test(`baseline: ${game} in ${style}`, async ({ browser, page: host, baseURL }, info) => {
    test.skip(!out || info.project.name !== 'desktop-chrome', 'Baseline screenshots are opt-in (BASELINE_SHOTS).');
    test.setTimeout(300_000);
    const folder = join(out!, game, style); await mkdir(folder, { recursive: true });
    const headers = { 'x-party-request': '1', origin: baseURL! };
    const games = `${baseURL}/api/host/games`;

    // A copy of the built-in game with the style, published.
    await host.goto(`${baseURL}/?host=1#owner=${token}`);
    await expect(host.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
    const gameId = randomUUID();
    const created = (await (await host.request.post(games, { headers, data: { gameId, title: `Baseline ${game} ${style}`, startFrom: game } })).json()).data;
    // A font given as { google: 'Jost' } is imported the way the Look panel does it (Google Fonts link), then used by id.
    const font = async (value: unknown) => {
      if (!value || typeof value !== 'object' || !('google' in value)) return value;
      const url = `https://fonts.google.com/specimen/${String(value.google).replace(/ /g, '+')}`;
      const response = await host.request.post(`${baseURL}/api/host/fonts/google`, { headers, data: { url } });
      expect(response.ok(), `importing ${url}: ${await response.text()}`).toBe(true);
      const { id, name } = (await response.json()).data as { id: string; name: string };
      return { id, name };
    };
    const look = { ...theme, ...('font' in theme ? { font: await font(theme['font']) } : {}), ...('headingFont' in theme ? { headingFont: await font(theme['headingFont']) } : {}) };
    const definition = { ...created.definition, presentation: { ...created.definition.presentation, theme: look } };
    const draft = await host.request.put(`${games}/${gameId}/draft`, { headers, data: { expectedRevision: created.revision, definition } });
    expect(draft.ok(), `saving the styled copy: ${await draft.text()}`).toBe(true);
    const saved = (await draft.json()).data;
    expect((await host.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: saved.revision } })).ok()).toBe(true);
    const roomId = randomUUID();
    expect((await host.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId: roomId, commandId: randomUUID() } })).ok()).toBe(true);

    await host.setViewportSize({ width: 1280, height: 800 });
    await host.goto(`${baseURL}/?room=${roomId}`);
    const code = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
    await closeRoundsByHand(host);
    await openHostFold(host, 'Shared screen');
    await host.getByRole('button', { name: 'Create display link' }).click();
    const href = (await host.getByRole('link', { name: 'Open shared display' }).getAttribute('href'))!;
    await closeHostFold(host);

    const screenContext = await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' });
    const phoneContext = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
    try {
      const screen = await screenContext.newPage(); const phone = await phoneContext.newPage();
      await screen.goto(href);
      await expect(screen.getByRole('heading', { name: `Room ${dashedCode(code)}` })).toBeVisible();
      await phone.goto(`${baseURL}/?code=${code}`);
      await phone.getByLabel('Your name').fill('Baseline');
      let n = 0;
      const shot = async (moment: string) => {
        await host.waitForTimeout(900);
        const name = `${String(n++).padStart(2, '0')}-${moment.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`;
        // What changes on every run (room code, QR, clocks, the player's random look) is masked, so a later run can be compared pixel for pixel.
        const mask = (page: Page) => [page.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }), page.getByRole('timer'), page.locator('.join-qr img'), page.getByText(code, { exact: true }),
          page.getByText(`${code.slice(0, 3)}-${code.slice(3)}`, { exact: true }), page.locator('.avatar')];
        await screen.screenshot({ path: join(folder, `${name}-screen.png`), animations: 'disabled', caret: 'hide', mask: mask(screen) });
        await phone.screenshot({ path: join(folder, `${name}-phone.png`), animations: 'disabled', caret: 'hide', mask: mask(phone) });
      };
      await shot('join');
      await phone.getByRole('button', { name: 'Join', exact: true }).click();
      await expect(host.getByText('Baseline', { exact: true }).first()).toBeVisible();
      await shot('lobby');

      // Take the host's one big next step until the game ends (or nothing moves any more).
      const next = host.locator('button.primary.big');
      let previous = ''; let repeats = 0;
      for (let step = 0; step < MAX_STEPS && repeats < 8; step++) {
        if (!(await next.isVisible().catch(() => false))) {
          await answer(phone); await host.waitForTimeout(1500);
          if (!(await next.isVisible().catch(() => false))) break;
        }
        if (await next.isDisabled().catch(() => false)) await answer(phone);
        await expect(next).toBeEnabled({ timeout: 10_000 }).catch(() => {});
        if (await next.isDisabled().catch(() => false)) break; // stuck: the shots so far show where
        const label = (await next.textContent())?.trim() ?? 'next';
        repeats = label === previous ? repeats + 1 : 0; previous = label;
        await next.click();
        await expect(next).not.toHaveText(label, { timeout: 5000 }).catch(() => {});
        const after = await next.isVisible().catch(() => false) ? (await next.textContent())?.trim() ?? '' : 'end';
        await shot(`${label}-then-${after}`);
        await answer(phone);
      }
      await shot('final');
    } finally { await screenContext.close(); await phoneContext.close(); }
  });
}
