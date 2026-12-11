// before | after for a few baseline pictures: node pair.mjs <before folder> <after folder> <out> <game/style/file.png>…
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs'; import { join } from 'node:path';
import { here } from './paths.mjs';
 const [before, after, out, ...files] = process.argv.slice(2);
const data = path => 'data:image/png;base64,' + readFileSync(path).toString('base64');
const browser = await chromium.launch(); const page = await browser.newPage({ viewport: { width: 1500, height: 700 } });
await page.setContent(`<body style="margin:0;background:#111;color:#fff;font:600 12px system-ui;display:flex;flex-wrap:wrap;gap:12px;padding:6px">${files.map(file => { const h = 600; return `<figure style="margin:0"><figcaption>${file}</figcaption><div style="display:flex;gap:4px"><img height="${file.includes('phone') ? h : 250}" src="${data(join(before, file))}"><img height="${file.includes('phone') ? h : 250}" src="${data(join(after, file))}"></div></figure>`; }).join('')}</body>`);
await page.waitForTimeout(400); await page.screenshot({ path: `${here}view/${out}.jpg`, type: 'jpeg', quality: 75, fullPage: true }); await browser.close();
