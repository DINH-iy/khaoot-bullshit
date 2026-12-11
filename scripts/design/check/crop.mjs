// A 1:1 crop of board | app for looking at details: node crop.mjs <Board> <x> <y> <w> <h>   (needs FULL=1 on the batch run first, for view/<Board>.app.png)
import { chromium } from '@playwright/test';
import { readFileSync, readdirSync, existsSync } from 'node:fs'; import { join } from 'node:path';
import { redesign, here } from './paths.mjs';
const root = redesign;
const [board, x, y, w, h] = process.argv.slice(2).map((v, i) => i ? Number(v) : v);
const folder = readdirSync(join(root, 'boards')).find(dir => existsSync(join(root, 'boards', dir, board + '.jpg')));
const a = readFileSync(join(root, 'boards', folder, board + '.jpg')).toString('base64'); const b = readFileSync(`${here}view/${board}.app.png`).toString('base64');
const browser = await chromium.launch(); const page = await browser.newPage({ viewport: { width: w * 2 + 12, height: h } });
const cell = src => `<div style="width:${w}px;height:${h}px;overflow:hidden;position:relative"><img src="${src}" style="position:absolute;left:${-x}px;top:${-y}px"></div>`;
await page.setContent(`<body style="margin:0;background:#000;display:flex;gap:12px">${cell('data:image/jpeg;base64,' + a)}${cell('data:image/png;base64,' + b)}</body>`);
await page.waitForTimeout(200); await page.screenshot({ path: `${here}view/${board}.crop.jpg`, type: 'jpeg', quality: 80 }); await browser.close();
