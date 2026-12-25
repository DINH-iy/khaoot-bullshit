// Plays real rooms on the check copy (npm run design:check -- start, then setup) and pictures the shared screen, a phone and the host after
// every step of the host's big button: node scripts/design/check/evening.mjs <out.jpg> <preset> <scenes> [players=4] [teams=0]
//   <scenes>: names from SCENES below, commas between scenes; "/" starts another room that plays at the same time.
// `GL=1` draws the globe (slow: one room at a time). It stops by itself after BUDGET seconds (45) and keeps what it has. `HOST=1`: the host's screen too. `EVERY=1`: also a picture 350 ms after closing (the stamp).
import { chromium } from '@playwright/test'; import { randomUUID } from 'node:crypto';
import { base, headers, statePath } from './paths.mjs';
const [out, preset, scenes, players = '4', teams = '0'] = process.argv.slice(2);
const mini = (game, settings, more = {}) => ({ type: 'minigame', game, question: 'Ready to play?', seconds: 30, points: [10, 6, 3], ...(settings ? { settings } : {}), ...more });
const SCENES = {
  quiz: { type: 'quiz', question: 'Capital of Australia?', answers: ['Canberra', 'Sydney', 'Melbourne', 'Perth'], correct: 'Canberra', seconds: 30 }, poll: { type: 'poll', question: 'What do we eat tonight?', answers: ['Pizza', 'Fries', 'Sushi'], seconds: 30 },
  number: { type: 'number', question: 'When did people first walk on the Moon?', answer: 1969, min: 1900, max: 2000, seconds: 30 }, order: { type: 'order', question: 'From the Sun outwards', items: ['Mercury', 'Venus', 'Earth', 'Mars'], seconds: 30 },
  writing: { type: 'writing', question: 'Why did you miss the bus?', seconds: 60 }, vote: { type: 'vote', question: 'Best excuse?', votesOn: 'writing', pointsPerVote: 5, seconds: 40 }, drawing: { type: 'drawing', question: 'Draw a cat', maxPoints: 10, seconds: 60 },
  challenge: { type: 'challenge', question: 'Build a tower of cups', maxPoints: 10, seconds: 60 }, info: { type: 'cutscene', title: 'Welcome!', text: 'Grab your phone.' }, scores: { type: 'scoreboard', title: 'Scores', show: 'players' },
  tap: mini('tap-race'), reaction: mini('reaction'), clock: mini('stop-clock'), clap: mini('clap-beat'), speed: mini('speed-run'), brick: mini('brick-rally'), doors: mini('lucky-doors'), circle: mini('perfect-circle'), cut: mini('cut-the-line'), angle: mini('match-the-angle'),
  dots: mini('count-the-dots'), graph: mini('draw-the-graph'), coin: mini('heads-or-tails'), roulette: mini('red-or-black-roulette'), bus: mini('bus'), majority: mini('majority'), hangman: mini('hangman'), undercover: mini('undercover'),
  map: mini('where-in-the-world', { answer: { kind: 'spot', at: { lat: 48.8566, lon: 2.3522 }, name: 'Paris, France' } }), flag: mini('where-in-the-world', { play: 'flag', answer: { kind: 'spot', at: { lat: 52.52, lon: 13.4 }, name: 'Germany' }, draw: { pack: 'countries', level: 'easy', count: 1 } }),
};
const until = Date.now() + 1000 * Number(process.env.BUDGET ?? 45); const NAMES = ['Mila', 'Joris', 'Sam', 'Noor', 'Daan', 'Lisa', 'Ahmed', 'Eva', 'Tom', 'Kim', 'Robin', 'Lotte'];
const browser = await chromium.launch(process.env.GL ? { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } : {}); const reduced = process.env.REDUCED ? { reducedMotion: 'reduce' } : {};
const problems = []; const watch = (page, who) => (page.setDefaultTimeout(6000), page.on('pageerror', error => problems.push(`${who}: ${error.message.slice(0, 160)}`)));
async function play(list, shots) {
  const owner = await browser.newContext({ storageState: statePath, viewport: { width: 1440, height: 900 }, colorScheme: 'dark', ...reduced }); const host = await owner.newPage(); watch(host, 'host');
  const api = async (path, data, method = 'post') => { const r = await host.request[method](base + path, { headers, ...(data === undefined ? {} : { data }) }); const body = await r.json(); if (!r.ok()) throw new Error(path + ' ' + JSON.stringify(body).slice(0, 300)); return body.data; };
  const gameId = randomUUID(); await api('/api/host/games/import', { gameId, text: JSON.stringify({ title: 'Friday game night', look: { theme: { preset } }, ...(process.env.AUTO ? { autoRevealSeconds: Number(process.env.AUTO) } : {}), scenes: list.map(name => ({ id: name, ...SCENES[name] })) }) });
  const got = await api(`/api/host/games/${gameId}`, undefined, 'get'); await api(`/api/host/games/${gameId}/publish`, { expectedRevision: got.revision }).catch(async error => { throw new Error(error.message + JSON.stringify(got.issues ?? []).slice(0, 400)); });
  const sessionId = randomUUID(); await api('/api/host/rooms', { sessionId, commandId: randomUUID(), gameId });
  await host.goto(`${base}/?room=${sessionId}`); const code = (await api('/api/host', undefined, 'get')).rooms.find(room => room.sessionId === sessionId).roomCode;
  const { token } = await api(`/api/rooms/${sessionId}/display`, {}); const tv = await (await browser.newContext({ viewport: { width: 1440, height: 810 }, ...reduced })).newPage(); watch(tv, 'tv'); await tv.goto(`${base}/?room=${sessionId}&display=1#access=${token}`);
  const phones = []; for (let index = 0; index < Number(players); index++) { const phone = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, ...reduced })).newPage(); watch(phone, 'phone'); await phone.goto(`${base}/?code=${code}`);
    if (!index) shots.push({ label: 'join', phone: await phone.waitForTimeout(700).then(() => phone.screenshot({ type: 'jpeg' })) }); await phone.getByLabel('Your name').fill(NAMES[index % 12] + (index > 11 ? ` ${index}` : '')); await phone.getByRole('button', { name: 'Join', exact: true }).click(); phones.push(phone); }
  await host.waitForTimeout(900); const shoot = async label => { if (process.env.LOG) console.log(`${((Date.now() - until) / 1000).toFixed(1)} ${list[0]}: ${label}`); const [a, b, c] = await Promise.all([tv.screenshot({ type: 'jpeg' }), phones[0]?.screenshot({ type: 'jpeg' }), process.env.HOST ? host.screenshot({ type: 'jpeg' }) : null]); shots.push({ label, tv: a, phone: b, host: c }); };
  await shoot('lobby'); if (process.env.TONE) { await api(`/api/rooms/${sessionId}/settings`, { paperTone: process.env.TONE }); await host.waitForTimeout(800); await shoot(`lobby → ${process.env.TONE}`); }
  for (let step = 0; step < 40 && Date.now() < until; step++) { const button = host.locator('.hl-start:visible, .hr-primary:visible').first(); if (!await button.count()) { await host.waitForTimeout(1000); if (!await button.count()) break; }
    const label = (await button.innerText()).replace(/\s+/g, ' '); await button.click({ timeout: 4000 }).catch(() => {});
    if (process.env.EVERY && /Close/.test(label)) { await host.waitForTimeout(350); await shoot(`${label} +0.35 s`); }
    await host.waitForTimeout(/Start now/.test(label) ? 5200 : 1700); await shoot(label);
    // The phones answer what they can: the first tiles, a text, the main button of a form.
    if (/^(Close|Start the clock)/.test(await host.locator('.hr-primary:visible').first().innerText({ timeout: 800 }).catch(() => ''))) { await Promise.all(phones.map(async (phone, index) => { const tiles = phone.locator('.q-tiles .tile, .q-list .q-row, .mg-pad, .tap-pad, .ballot-entry'); const count = await tiles.count(); if (count) await tiles.nth(index % 3 % count).click({ timeout: 900 }).catch(() => {});
      await phone.locator('form textarea').fill(`Because of reason ${index + 1}`, { timeout: 300 }).catch(() => {}); await phone.locator('form button.primary, form button[type=submit], button.stop, .ballot-submit').first().click({ timeout: 400 }).catch(() => {}); })); await host.waitForTimeout(300); await shoot('answered'); }
    if (/finished/i.test(await host.locator('.hr-heading').first().innerText().catch(() => ''))) break; }
}
const rooms = await Promise.all(scenes.split('/').map(async list => { const shots = []; let failed = '';
  await Promise.race([play(list.split(','), shots).catch(error => { failed = `: ${error.message.slice(0, 400)}`; }), new Promise(done => setTimeout(done, until - Date.now() + 4000))]); return { name: list + failed, shots: [...shots] }; }));
const src = shot => `data:image/jpeg;base64,${shot.toString('base64')}`; const sheet = await browser.newPage({ viewport: { width: 1900, height: 700 } });
await sheet.setContent(`<body style="margin:0;padding:8px;background:#777;font:600 12px system-ui;color:#fff">${rooms.map(room => `<h3 style="margin:6px 0">${room.name}</h3><div style="display:flex;flex-wrap:wrap;gap:10px">${room.shots.map(shot => `<figure style="margin:0"><figcaption>${shot.label}</figcaption>${shot.tv ? `<img height="190" src="${src(shot.tv)}">` : ''} ${shot.phone ? `<img height="190" src="${src(shot.phone)}">` : ''} ${shot.host ? `<img height="190" src="${src(shot.host)}">` : ''}</figure>`).join('')}</div>`).join('')}</body>`);
await sheet.waitForTimeout(400); await sheet.screenshot({ path: out, type: 'jpeg', quality: 82, fullPage: true }); await browser.close(); console.log(out, rooms.map(room => `${room.name.slice(0, 300)} (${room.shots.length})`).join(' | '), [...new Set(problems)].join('\n'));
