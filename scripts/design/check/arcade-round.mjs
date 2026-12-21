// Board check for page 28 (arcade round): a lobby of six phones plays Tap race on the check copy, and the leader's
// and a player's phone are put next to Arc_round, Arc_result and Arc_resultWait. Run after `npm run design:check -- start`.
// Usage: node scripts/design/check/arcade-round.mjs
import { chromium } from '@playwright/test';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { base, redesign, work } from './paths.mjs';

const browser = await chromium.launch();
const phone = async () => (await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'dark', hasTouch: true })).newPage();
const shots = {};
try {
  const lead = await phone();
  await lead.goto(`${base}/?arcade`);
  await lead.getByRole('button', { name: 'Open a lobby' }).click();
  await lead.getByLabel('Your name').fill('Dinny');
  await lead.getByLabel('Lobby name').fill('Friday arcade');
  await lead.getByRole('button', { name: 'Open the lobby' }).click();
  await lead.getByRole('button', { name: 'Invite players' }).click();
  const link = (await lead.getByRole('dialog', { name: 'Invite players' }).getByRole('link').textContent()).trim();
  await lead.keyboard.press('Escape');
  const others = [];
  for (const name of ['Mila', 'Joris', 'Noor', 'Eva', 'Tom']) {
    const page = await phone(); await page.goto(link);
    await page.getByLabel('Your name').fill(name); await page.getByRole('button', { name: 'Join the lobby' }).click();
    await page.getByRole('status').filter({ hasText: /Waiting for/ }).waitFor(); others.push(page);
  }
  await lead.getByRole('button', { name: /Change$/ }).click();
  await lead.getByRole('dialog', { name: 'Choose a game' }).getByRole('button', { name: 'Tap race', exact: true }).click();
  await lead.waitForTimeout(3000);
  await lead.getByRole('button', { name: 'Play Tap race' }).click();
  const all = [lead, ...others];
  for (const page of all) await page.getByRole('button', { name: 'Got it!' }).click({ timeout: 20_000 });
  await lead.getByRole('button', { name: /^Start \(/ }).click();
  await lead.waitForTimeout(4500);
  // Everyone taps a different number of times (about a third of the board's 92, 100, 81…); Tom taps nothing.
  const taps = [37, 40, 32, 26, 23, 0];
  const tap = (page, count) => { const pad = page.locator('.tap-pad').first(); return (async () => { for (let i = 0; i < count; i++) await pad.click({ timeout: 3000 }).catch(() => {}); })(); };
  // The leader opens the tools halfway through, as on the board.
  await tap(lead, 12);
  await lead.getByRole('button', { name: 'Leader', exact: true }).click();
  await lead.waitForTimeout(400);
  if (process.env.DEBUG_MENU) console.log(await lead.evaluate(() => { const p = document.querySelector('.ar-leader .popover-panel'); const b = document.querySelector('.ar-leader .popover-button'); let n = p, chain = []; while (n) { const cs = getComputedStyle(n); if (cs.overflow !== 'visible' || cs.zIndex !== 'auto' || cs.transform !== 'none' || cs.contain !== 'none') chain.push(`${n.className}|${cs.overflow}|z${cs.zIndex}|${cs.transform}|${cs.contain}`); n = n.parentElement; } return JSON.stringify({ expanded: b?.getAttribute('aria-expanded'), rect: p?.getBoundingClientRect(), chain }); }));
  await lead.screenshot({ path: join(work, 'app-Arc_round.png') }); shots.Arc_round = 'app-Arc_round.png';
  await lead.keyboard.press('Escape');
  await Promise.all(all.map((page, index) => tap(page, index ? taps[index] : taps[0] - 12)));
  await lead.waitForTimeout(12_000);
  await lead.getByRole('button', { name: 'Show the results' }).click({ timeout: 10_000 }).catch(() => {});
  // The points burst fades first.
  await lead.waitForTimeout(9000);
  await lead.screenshot({ path: join(work, 'app-Arc_result.png') }); shots.Arc_result = 'app-Arc_result.png';
  await others[0].screenshot({ path: join(work, 'app-Arc_resultWait.png') }); shots.Arc_resultWait = 'app-Arc_resultWait.png';
} finally { await browser.close(); }
// Each next to its board (board | app), with the share of pixels that differ, in .local/design-check/view/<board>.jpg.
const sheet = await (await chromium.launch()).newPage({ viewport: { width: 820, height: 864 } });
for (const [board, file] of Object.entries(shots)) {
  const folder = readdirSync(join(redesign, 'boards')).find(dir => existsSync(join(redesign, 'boards', dir, board + '.jpg')));
  const a = readFileSync(join(redesign, 'boards', folder, board + '.jpg')).toString('base64'); const b = readFileSync(join(work, file)).toString('base64');
  await sheet.setContent(`<body style="margin:0;background:#000;display:flex;gap:12px"><canvas id="a" width="390" height="844"></canvas><canvas id="b" width="390" height="844"></canvas></body>`);
  const share = await sheet.evaluate(async ({ a, b }) => {
    const load = src => new Promise(done => { const img = new Image(); img.onload = () => done(img); img.src = src; });
    const [x, y] = await Promise.all([load('data:image/jpeg;base64,' + a), load('data:image/png;base64,' + b)]);
    const ca = document.getElementById('a').getContext('2d'), cb = document.getElementById('b').getContext('2d'); ca.drawImage(x, 0, 0, 390, 844); cb.drawImage(y, 0, 0, 390, 844);
    const da = ca.getImageData(0, 0, 390, 844).data, db = cb.getImageData(0, 0, 390, 844).data; let n = 0;
    for (let p = 0; p < da.length; p += 4) if (Math.abs(da[p] - db[p]) + Math.abs(da[p + 1] - db[p + 1]) + Math.abs(da[p + 2] - db[p + 2]) > 40) n++;
    return n / (390 * 844);
  }, { a, b });
  await sheet.screenshot({ path: join(work, 'view', board + '.jpg'), type: 'jpeg', quality: 80 });
  console.log(`${board} ${(share * 100).toFixed(1)}%`);
}
await sheet.context().browser().close();
