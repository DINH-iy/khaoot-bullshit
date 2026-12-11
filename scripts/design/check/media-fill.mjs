// Fills the check copy's media library with the files board SceneMedia shows (pictures, a GIF, a video, songs).
import { chromium } from '@playwright/test';
import { base, statePath } from './paths.mjs';

const browser = await chromium.launch(); const context = await browser.newContext({ storageState: statePath }); const page = await context.newPage();
await page.goto(base + '/?host=1'); const headers = { origin: base, 'x-party-request': '1', 'content-type': 'application/octet-stream' };
const png = colour => page.evaluate(async colour => { const c = document.createElement('canvas'); c.width = 320; c.height = 200; const x = c.getContext('2d'); x.fillStyle = colour; x.fillRect(0, 0, 320, 200); x.fillStyle = '#fff'; x.beginPath(); x.arc(160, 100, 22, 0, 7); x.fill();
  const blob = await new Promise(done => c.toBlob(done, 'image/png')); return [...new Uint8Array(await blob.arrayBuffer())]; }, colour);
const wav = seconds => { const rate = 8000, n = rate * seconds, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(i / rate * 2 * Math.PI * 440) * 9000 * Math.abs(Math.sin(i / rate * 3))), 44 + i * 2); return b; };
const gif = Buffer.from('R0lGODlhAQABAIAAAJ0XTQAAACH5BAAAAAAALAAAAAABAAEAAAICRAEAOw==', 'base64');
const files = [['record.png', Buffer.from(await png('#2A2340'))], ['stage-lights.png', Buffer.from(await png('#1E3A8A'))], ['opening.mp4', Buffer.from('0000ftypisom')], ['dance.gif', gif],
  ['Intro riff.wav', wav(3)], ['Quiz bed upbeat.wav', wav(5)], ['podium.png', Buffer.from(await png('#78350F'))], ['Tick-tock.wav', wav(2)]];
for (const [name, data] of files) { const r = await page.request.post(`${base}/api/host/media?name=${encodeURIComponent(name)}`, { headers, data }); console.log(name, r.status()); }
await browser.close();
