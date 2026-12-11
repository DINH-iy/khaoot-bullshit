// The 15 built-in styles, before | after, for one moment of one game: node presets-sheet.mjs <before folder> <after folder> <game> <file.png> [out name]
import { chromium } from '@playwright/test';
import { readFileSync, readdirSync, mkdirSync } from 'node:fs'; import { join } from 'node:path';
import { here } from './paths.mjs';
 const [before, after, game, file, out = `${game}-${file.replace('.png', '')}`] = process.argv.slice(2);
const styles = readdirSync(join(before, game)).filter(name => !name.startsWith('.') && !name.startsWith('saved-')).sort();
const phone = file.includes('phone'); const w = phone ? 150 : 400; const h = phone ? 325 : 225; const columns = phone ? 5 : 3;
const data = path => 'data:image/png;base64,' + readFileSync(path).toString('base64');
const browser = await chromium.launch(); const page = await browser.newPage({ viewport: { width: columns * (w * 2 + 14) + 12, height: 800 } });
await page.setContent(`<body style="margin:0;background:#111;color:#fff;font:600 12px system-ui;display:grid;grid-template-columns:repeat(${columns},max-content);gap:8px 10px;padding:6px">${styles.map(style =>
  `<figure style="margin:0"><figcaption>${style}</figcaption><div style="display:flex;gap:4px"><img width="${w}" height="${h}" src="${data(join(before, game, style, file))}"><img width="${w}" height="${h}" src="${data(join(after, game, style, file))}"></div></figure>`).join('')}</body>`);
await page.waitForTimeout(400); mkdirSync(here + 'view/presets', { recursive: true });
await page.screenshot({ path: `${here}view/presets/${out}.jpg`, type: 'jpeg', quality: 72, fullPage: true }); await browser.close(); console.log(out);
