// Board check for page 30 (minigame tryout): opens a tryout on the check copy as its owner and puts it next to
// Tryout_tap (Tap race on 4 phones) and Tryout_pool (8-ball free play on 1 phone). Run after `npm run design:check -- start`.
// Usage: node scripts/design/check/tryout.mjs [Tryout_tap|Tryout_pool]
import { chromium } from '@playwright/test';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { base, headers, redesign, statePath, work } from './paths.mjs';

const only = process.argv[2];
const browser = await chromium.launch();
const shots = {};
const W = 1440, H = 900;
try {
  for (const [board, phones] of [['Tryout_tap', 4], ['Tryout_pool', 1]]) {
    if (only && only !== board) continue;
    const context = await browser.newContext({ storageState: statePath, viewport: { width: W, height: H } });
    const page = await context.newPage();
    const opened = await page.request.post(`${base}/api/host/minigame-tryout`, { headers, data: { sessionId: randomUUID(), commandId: randomUUID() } });
    const sessionId = (await opened.json()).data.sessionId;
    await page.goto(`${base}/?host`);
    await page.evaluate(count => { localStorage.setItem('party_bench_phones', String(count)); localStorage.setItem('party-phone-device', 'iphone-16'); localStorage.setItem('party.theme', 'light'); }, phones);
    await page.goto(`${base}/?bench=${sessionId}`);
    const bar = page.getByRole('region', { name: 'Minigame tryout' });
    await bar.waitFor({ timeout: 20_000 });
    await page.waitForTimeout(6000);
    const pick = async name => {
      const combo = bar.getByRole('combobox', { name: 'Minigame' });
      if (await combo.evaluate(el => el.tagName === 'SELECT')) await combo.selectOption({ label: name });
      else { await combo.click(); await page.getByRole('option', { name, exact: true }).click(); }
    };
    if (board === 'Tryout_tap') {
      await pick('Tap race');
      await bar.getByRole('button', { name: /Play selected/ }).click();
      await page.waitForTimeout(1500);
      // The round waits for the host's Start the round, in the strip.
      await bar.getByRole('button', { name: 'Start the round' }).click({ timeout: 3000 }).catch(() => {});
      await page.waitForTimeout(4500);
      // Each phone taps its "Got it!" when the game explains itself first.
      for (const frame of page.frames()) await frame.getByRole('button', { name: 'Got it!' }).click({ timeout: 1500 }).catch(() => {});
      // Every phone taps for a while, so the race shows on the screen.
      const pads = page.frames().map(frame => frame.locator('.mg-tap-race .mg-pad').first());
      for (let round = 0; round < 25; round++) await Promise.all(pads.map(pad => pad.click({ timeout: 300 }).catch(() => {})));
    } else {
      await pick('8-ball pool');
      await bar.getByRole('button', { name: /Free play/ }).first().click();
      await page.waitForTimeout(7000);
    }
    await page.screenshot({ path: join(work, `app-${board}.png`) }); shots[board] = `app-${board}.png`;
    await context.close();
  }
} finally { await browser.close(); }

// Each next to its board (board over app), with the share of pixels that differ, in .local/design-check/view/<board>.jpg.
const sheet = await (await chromium.launch()).newPage({ viewport: { width: W, height: H * 2 + 12 } });
for (const [board, file] of Object.entries(shots)) {
  const folder = readdirSync(join(redesign, 'boards')).find(dir => existsSync(join(redesign, 'boards', dir, board + '.jpg')));
  const a = readFileSync(join(redesign, 'boards', folder, board + '.jpg')).toString('base64'); const b = readFileSync(join(work, file)).toString('base64');
  await sheet.setContent(`<body style="margin:0;background:#000;display:flex;flex-direction:column;gap:12px"><canvas id="a" width="${W}" height="${H}"></canvas><canvas id="b" width="${W}" height="${H}"></canvas></body>`);
  const share = await sheet.evaluate(async ({ a, b, W, H }) => {
    const load = src => new Promise(done => { const img = new Image(); img.onload = () => done(img); img.src = src; });
    const [x, y] = await Promise.all([load('data:image/jpeg;base64,' + a), load('data:image/png;base64,' + b)]);
    const ca = document.getElementById('a').getContext('2d'), cb = document.getElementById('b').getContext('2d'); ca.drawImage(x, 0, 0, W, H); cb.drawImage(y, 0, 0, W, H);
    const da = ca.getImageData(0, 0, W, H).data, db = cb.getImageData(0, 0, W, H).data; let n = 0;
    for (let p = 0; p < da.length; p += 4) if (Math.abs(da[p] - db[p]) + Math.abs(da[p + 1] - db[p + 1]) + Math.abs(da[p + 2] - db[p + 2]) > 40) n++;
    return n / (W * H);
  }, { a, b, W, H });
  await sheet.screenshot({ path: join(work, 'view', board + '.jpg'), type: 'jpeg', quality: 80 });
  console.log(`${board} ${(share * 100).toFixed(1)}%`);
}
await sheet.context().browser().close();
