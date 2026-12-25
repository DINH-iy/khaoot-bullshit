// Many screens in one picture: node scripts/design/check/sheet.mjs <out.jpg> <columns> <width> <url>… (each url may start with "Label=")
// `SIZE=390x844` for phones, `SIGNED_IN=1` as the check copy's owner, `SCHEME=light` or `dark` for the app's own colours, `WAIT=ms` after each page is loaded. The pages are taken six at a time.
import { chromium } from '@playwright/test'; import { statePath } from './paths.mjs';
const [out, columns, width, ...entries] = process.argv.slice(2);
const [w, h] = (process.env.SIZE ?? '1440x810').split('x').map(Number); const wait = Number(process.env.WAIT ?? 900);
const list = entries.map(entry => { const at = entry.indexOf('=http'); return at < 0 ? { label: entry.split('?').pop(), url: entry } : { label: entry.slice(0, at), url: entry.slice(at + 1) }; });
const browser = await chromium.launch(); const context = await browser.newContext({ viewport: { width: w, height: h }, ...(process.env.SIGNED_IN ? { storageState: statePath } : {}), ...(process.env.SCHEME ? { colorScheme: process.env.SCHEME } : {}) }); const shots = [];
const queue = list.map((item, index) => ({ ...item, index }));
await Promise.all(Array.from({ length: 6 }, async () => { const page = await context.newPage(); page.on('pageerror', error => console.log('error:', error.message.slice(0, 200)));
  for (let item = queue.shift(); item; item = queue.shift()) { await page.goto(item.url, { waitUntil: 'load' }); await page.waitForTimeout(wait); shots[item.index] = (await page.screenshot({ type: 'jpeg', quality: 80 })).toString('base64'); } }));
const tw = Number(width); const th = Math.round(tw * h / w); const cols = Number(columns);
const sheet = await browser.newPage({ viewport: { width: cols * (tw + 10) + 10, height: 600 } });
await sheet.setContent(`<body style="margin:0;padding:10px;background:#777;font:600 13px system-ui;color:#fff;display:grid;grid-template-columns:repeat(${cols},${tw}px);gap:10px">${list.map((item, i) => `<figure style="margin:0"><figcaption>${item.label}</figcaption><img width="${tw}" height="${th}" src="data:image/jpeg;base64,${shots[i]}"></figure>`).join('')}</body>`);
await sheet.waitForTimeout(300); await sheet.screenshot({ path: out, type: 'jpeg', quality: 80, fullPage: true }); await browser.close(); console.log(out, list.length);
