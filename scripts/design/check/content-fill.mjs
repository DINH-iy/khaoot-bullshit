// Fills the check copy with what the admin Content boards show: board Adm_feedback's seven reports (who, on what, when,
// their status), the first with a picture and the device's last two minutes; board Adm_packs' chip amounts and sets.
import { chromium } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { base, headers, statePath } from './paths.mjs';
import { checkDatabase } from './db.mjs';

const browser = await chromium.launch(); const page = await (await browser.newContext({ storageState: statePath })).newPage();
const call = async (path, data, method = 'POST') => (await page.request.fetch(base + path, { method: data === undefined ? 'GET' : method, headers, ...(data === undefined ? {} : { data }) })).json();
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const HOUR = 3_600_000, DAY = 24 * HOUR;
const today = hour => { const at = new Date(); at.setHours(hour, 14, 0, 0); return Math.max(0, Date.now() - at.getTime()); };
// [name, kind, title, details, browser, status, how long ago, picture]
const reports = [
  ['Mila', 'bug', 'Buzzer froze after the countdown', 'After 3-2-1 the button stayed grey on my phone. The TV already showed the answers. Reloading fixed it.', IPHONE, 'new', today(21), true],
  ['Joris', 'feature', 'Let us pick our own team colours', 'Our team always ends up purple.', ANDROID, 'new', today(20) + 12 * 60_000, false],
  ['Sam', 'bug', 'Song cut off during the reveal', 'The music stopped halfway.', CHROME, 'planned', DAY + HOUR, false],
  ['Noor', 'feature', 'Roulette with your own chip amount', 'Let me type how much I bet.', CHROME, 'in_progress', DAY + 3 * HOUR, false],
  ['Eva', 'bug', 'Name with emoji shows as boxes on TV', 'My name 🦊 Eva shows as two boxes on the TV.', IPHONE, 'new', 3 * DAY, false],
  ['Daan', 'feature', 'Dark mode for the join screen', 'At night the white screen is bright.', IPHONE, 'done', 8 * DAY, false],
  ['Oma Riet', 'bug', 'Could not upload a .heic photo', 'The photo from my iPad did not work.', IPHONE, 'done', 9 * DAY, true],
];
const existing = new Set(((await call('/api/host/feedback')).data?.items ?? []).map(item => item.title));
// A 1 × 1 PNG: the board only shows the attachment's quiet box.
const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const db = await checkDatabase();
for (const [index, [name, kind, title, details, agent, status, ago, picture]] of reports.entries()) {
  if (existing.has(title)) continue;
  const id = randomUUID();
  const context = { page: '/?room=…', screen: index === 0 ? 'room' : 'start page', viewport: { width: 390, height: 844 }, userAgent: agent, elements: [] };
  const sent = await call('/api/feedback', { id, kind, title, details, reporterName: name, context, ...(picture ? { attachment: png } : {}) });
  if (!sent.ok) { console.log(title, sent.error); continue; }
  if (status !== 'new') await call(`/api/host/feedback/${id}`, { status }, 'PUT');
  const at = new Date(Date.now() - ago);
  await db.query('UPDATE feedback_items SET "createdAt" = $2 WHERE id = $1', [id, at]);
  // The first report's last two minutes, as the reporter's phone sends them.
  if (index === 0) await call('/api/diagnostics', { id, reason: 'feedback', summary: 'Sent with a feedback report', sessionId: null, lobbyId: null, playerId: null,
    device: { id: 'mila0001', role: 'player', userAgent: agent, viewport: { width: 390, height: 844 } }, stats: { heartbeat: null, requests: null, longTasks: null, reconnects: 0 },
    events: [{ at: at.getTime() - 90_000, kind: 'tap', screen: 'room', what: 'Buzz (button)' }, { at: at.getTime() - 60_000, kind: 'connection', screen: 'room', what: 'reconnected' }] });
}
// Chips & packs: Party Beasts with the board's eight cards (common 54 %, rare 24 %, epic 16 %, legendary 6 % make 18 / 12 / 8 / 6 % a card).
const packs = (await call('/api/host/packs')).data;
await call('/api/host/packs/economy', { ...packs.economy, startChips: 1000, earn: { ...packs.economy.earn, played: 25 } });
const sets = [['Party Beasts', 200, true, { common: 54, rare: 24, epic: 16, legendary: 6 }, [['🦊', 'Fox', 'common'], ['🐸', 'Frog', 'common'], ['🐼', 'Panda', 'common'], ['🦉', 'Owl', 'rare'], ['🐙', 'Octopus', 'rare'], ['🦄', 'Unicorn', 'epic'], ['🐺', 'Wolf', 'epic'], ['🐲', 'Dragon', 'legendary']]],
  ['Snack Attack', 150, true, { common: 70, rare: 22, epic: 7, legendary: 1 }, [['🍕', 'Pizza', 'common'], ['🍩', 'Donut', 'rare']]],
  ['Space Junk', 300, false, { common: 70, rare: 22, epic: 7, legendary: 1 }, [['🚀', 'Rocket', 'common'], ['🛰️', 'Satellite', 'rare']]],
  ['Spooky (new set)', 100, false, { common: 70, rare: 22, epic: 7, legendary: 1 }, []]];
for (const [name, price, active, chances, cards] of sets) {
  if (packs.sets.some(set => set.name === name)) continue;
  const made = (await call('/api/host/packs/sets', { name, price, active, onSale: false, salePercent: 50, chances, godPackOdds: 500 })).data.sets.find(set => set.name === name);
  for (const [emoji, card, rarity] of cards) await call(`/api/host/packs/sets/${made.id}/items`, { name: card, emoji, rarity, flavor: '' });
}
// Join screen: the board's party-night.jpg (1920 × 1080, purple to pink), the 🎉 logo and “Ready to party?”.
const look = (await call('/api/host/site-look')).data ?? {};
if (!look.backgroundId) {
  await page.goto(base + '/');
  const jpg = Buffer.from(await page.evaluate(() => { const canvas = Object.assign(document.createElement('canvas'), { width: 1920, height: 1080 }); const draw = canvas.getContext('2d');
    const fill = draw.createLinearGradient(0, 0, 1920, 1080); fill.addColorStop(0, '#3b2a8f'); fill.addColorStop(.5, '#7c3aed'); fill.addColorStop(1, '#db2777');
    draw.fillStyle = fill; draw.fillRect(0, 0, 1920, 1080); return canvas.toDataURL('image/jpeg', .9).split(',')[1]; }), 'base64');
  const picture = await (await page.request.fetch(`${base}/api/host/media?name=party-night.jpg`, { method: 'POST', headers: { ...headers, 'content-type': 'application/octet-stream' }, data: jpg })).json();
  await call('/api/host/site-look', { ...look, backgroundId: picture.data.id, logoEmoji: '🎉', welcome: 'Ready to party?' });
}
// Minigame covers: Tap race with the board's own picture (TAP! on yellow and black stripes), the rest drawn.
if (!(await call('/api/site/covers')).data?.['tap-race']) {
  await page.goto(base + '/');
  const tap = Buffer.from(await page.evaluate(async () => { const canvas = Object.assign(document.createElement('canvas'), { width: 1280, height: 800 }); const draw = canvas.getContext('2d');
    draw.fillStyle = '#facc15'; draw.fillRect(0, 0, 1280, 800); draw.fillStyle = '#18181b';
    for (let x = -800; x < 1280; x += 120) { draw.beginPath(); draw.moveTo(x, 800); draw.lineTo(x + 60, 800); draw.lineTo(x + 860, 0); draw.lineTo(x + 800, 0); draw.fill(); }
    draw.save(); draw.translate(640, 400); draw.rotate(-.06); draw.fillStyle = '#18181b'; draw.beginPath(); draw.roundRect(-500, -270, 1000, 540, 40); draw.fill();
    draw.fillStyle = '#7c3aed'; draw.beginPath(); draw.roundRect(-470, -240, 940, 480, 30); draw.fill();
    draw.font = '900 300px system-ui, sans-serif'; draw.textAlign = 'center'; draw.textBaseline = 'middle'; draw.lineWidth = 28; draw.strokeStyle = '#18181b'; draw.strokeText('TAP!', 0, 10);
    draw.fillStyle = '#fff'; draw.fillText('TAP!', 0, 10); draw.restore(); return canvas.toDataURL('image/png').split(',')[1]; }), 'base64');
  const cover = await (await page.request.fetch(`${base}/api/host/media?name=tap-race.png`, { method: 'POST', headers: { ...headers, 'content-type': 'application/octet-stream' }, data: tap })).json();
  await call('/api/host/minigame-covers', { game: 'tap-race', cover: { mediaId: cover.data.id, x: 50, y: 50 } });
}
console.log('feedback:', ((await call('/api/host/feedback')).data?.items ?? []).length);
await db.end(); await browser.close();
