// Puts several view/<Board>.jpg pairs in one picture (phones side by side, desktops under each other): node strip.mjs <out> <Board…>
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { here } from './paths.mjs';
 const [out, ...names] = process.argv.slice(2);
const browser = await chromium.launch(); const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
await page.setContent(`<body style="margin:0;background:#111;color:#fff;font:600 13px system-ui;display:flex;flex-wrap:wrap;gap:10px;padding:6px;width:1588px">${names.map(name => `<figure style="margin:0"><figcaption>${name}</figcaption><img src="data:image/jpeg;base64,${readFileSync(`${here}view/${name}.jpg`).toString('base64')}" style="display:block;max-width:1580px"></figure>`).join('')}</body>`);
await page.waitForTimeout(300); await page.screenshot({ path: `${here}view/_${out}.jpg`, type: 'jpeg', quality: 70, fullPage: true }); await browser.close();
