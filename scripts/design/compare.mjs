// Puts a redesign board next to the real app screen, at the board's own size, and measures how different they are.
// Usage: npm run design:compare -- <board> <app url> [--wait ms] [--dark] [--signed-in]
//    or: npm run design:compare -- <manifest.json> [Board…]   boards that need a sign-in, a room or a menu opened, on the check copy
//        (npm run design:check -- start, then setup; manifests in scripts/design/manifests, see check/batch.mjs)
//   <board>    a board name from docs/design/redesign/BOARDS.md, e.g. DockRound (folder optional: 21-phone-dock/DockRound),
//              or one screen of a big board: 46-editor-map-games/06-configure-minigame-settings
//   <app url>  the screen in the running app, e.g. "http://127.0.0.1:5173/?room=…" (start it with npm run dev)
// Writes test-results/design-compare/<board>.png: board | app | difference, and prints the share of pixels that differ.
import { chromium } from '@playwright/test';
import { readFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';

if (process.argv[2]?.endsWith('.json')) {
  process.exit(spawnSync(process.execPath, [join(import.meta.dirname, 'check/batch.mjs'), ...process.argv.slice(2)], { stdio: 'inherit' }).status ?? 1);
}

const root = resolve(import.meta.dirname, '../../docs/design/redesign');
const args = process.argv.slice(2);
const flag = (name, fallback) => { const at = args.indexOf(name); if (at < 0) return fallback; const [value] = args.splice(at, 2).slice(1); return value; };
const wait = Number(flag('--wait', '800'));
const dark = args.includes('--dark'); if (dark) args.splice(args.indexOf('--dark'), 1);
// --signed-in: use the check copy's owner sign-in (npm run design:check -- setup writes it).
const signedIn = args.includes('--signed-in'); if (signedIn) args.splice(args.indexOf('--signed-in'), 1);
const [boardArg, url] = args;
if (!boardArg || !url) { console.error('Usage: npm run design:compare -- <board> <app url> [--wait ms] [--dark]'); process.exit(1); }

const name = boardArg.split('/').pop().replace(/\.(jpg|dc\.html)$/, '');
const canvas = JSON.parse(readFileSync(join(root, 'canvas-src/canvas.json'), 'utf8'));
// A single screen of a big board, such as 46-editor-map-games/02-the-scene…: its size is in the page's views.json.
const page = boardArg.includes('/') ? boardArg.split('/')[0] : '';
const viewList = page && join(root, 'boards', page, 'views.json');
const view = viewList && existsSync(viewList) ? JSON.parse(readFileSync(viewList, 'utf8'))[name] : undefined;
const board = view ?? canvas.boards[name + '.dc.html'];
if (!board) { console.error(`No board called ${name}. See docs/design/redesign/BOARDS.md.`); process.exit(1); }
const folder = view ? join(page, 'views') : readdirSync(join(root, 'boards')).find(dir => existsSync(join(root, 'boards', dir, name + '.jpg')));
if (!folder || !existsSync(join(root, 'boards', folder, name + '.jpg'))) { console.error(`${name}'s picture is not in boards/: finished pages are removed once built. Get it back with: git checkout redesign-boards -- docs/design/redesign/boards (pages 41 to 58: redesign-boards-2)`); process.exit(1); }
const image = readFileSync(join(root, 'boards', folder, name + '.jpg')).toString('base64');
const { w, h } = board;

const browser = await chromium.launch();
try {
  const storageState = signedIn ? (await import('./check/paths.mjs')).statePath : undefined;
  const app = await (await browser.newContext({ viewport: { width: w, height: h }, colorScheme: dark ? 'dark' : 'light', storageState })).newPage();
  await app.goto(url, { waitUntil: 'networkidle' });
  await app.waitForTimeout(wait);
  const shot = (await app.screenshot({ clip: { x: 0, y: 0, width: w, height: h } })).toString('base64');

  const sheet = await browser.newPage({ viewport: { width: w * 3 + 80, height: h + 60 } });
  await sheet.setContent(`<body style="margin:0;background:#2a2a30;font:600 14px system-ui;color:#fff">
    <div style="display:flex;gap:20px;padding:20px">${['Board', 'App', 'Difference'].map((label, i) => `<figure style="margin:0">
      <figcaption style="height:20px">${label}</figcaption><canvas id="c${i}" width="${w}" height="${h}"></canvas></figure>`).join('')}</div></body>`);
  const share = await sheet.evaluate(async ({ image, shot, w, h }) => {
    const load = src => new Promise(done => { const img = new Image(); img.onload = () => done(img); img.src = src; });
    const [a, b] = await Promise.all([load('data:image/jpeg;base64,' + image), load('data:image/png;base64,' + shot)]);
    const ctx = i => document.getElementById('c' + i).getContext('2d');
    ctx(0).drawImage(a, 0, 0, w, h); ctx(1).drawImage(b, 0, 0, w, h);
    const da = ctx(0).getImageData(0, 0, w, h), db = ctx(1).getImageData(0, 0, w, h), out = ctx(2).createImageData(w, h);
    let differ = 0;
    for (let p = 0; p < da.data.length; p += 4) {
      const delta = Math.abs(da.data[p] - db.data[p]) + Math.abs(da.data[p + 1] - db.data[p + 1]) + Math.abs(da.data[p + 2] - db.data[p + 2]);
      const grey = (db.data[p] + db.data[p + 1] + db.data[p + 2]) / 3 * .35;
      // JPEG noise stays below ~40; anything above is a real difference, shown in magenta over a faded copy of the app.
      if (delta > 40) { differ++; out.data.set([255, 0, 170, 255], p); } else out.data.set([grey, grey, grey, 255], p);
    }
    ctx(2).putImageData(out, 0, 0);
    return differ / (w * h);
  }, { image, shot, w, h });
  const dir = resolve('test-results/design-compare'); mkdirSync(dir, { recursive: true });
  const file = join(dir, name + '.png');
  await sheet.screenshot({ path: file, fullPage: true });
  console.log(`${name} (${w}×${h}): ${(share * 100).toFixed(1)}% of pixels differ → ${file}`);
} finally {
  await browser.close();
}
