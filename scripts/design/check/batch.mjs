import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);
// Board vs app for many boards at once: npm run design:compare -- <manifest.json> [only…] (a manifest from scripts/design/manifests or .local/design-check).
// Manifest entries: { board, on: 'main'|'types'|'simple'|'page', path?, view?, scene?, dark?, do?: [actions] }
// `frame: [x, y, w, h]` and `name`: one frame of a board sheet (page 37's boards hold many screens); the app is shot at the
// frame's size and the results are written under `name`.
// Writes board | app | difference to .local/design-check/compare/<Board>.png, a small board | app pair to .local/design-check/view/<Board>.jpg, and results.json.
import { chromium } from '@playwright/test';
import { readFileSync, readdirSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'; import { join } from 'node:path';
import { redesign, work, base, here, statePath, manifestPath, gameId as gameFile } from './paths.mjs';

const root = redesign; const out = join(work, 'compare');
// Boards of both canvases (page 41 and later are in the second one).
const canvas = { ...JSON.parse(readFileSync(join(root, 'canvas-src/canvas.json'), 'utf8')).boards, ...JSON.parse(readFileSync(join(root, 'canvas-src/canvas-part2.json'), 'utf8')).boards };
const games = { main: gameFile('main'), types: gameFile('types'), ed: gameFile('ed') };
const [file, ...only] = process.argv.slice(2); const manifest = JSON.parse(readFileSync(manifestPath(file), 'utf8')).filter(entry => !only.length || only.includes(entry.board) || only.includes(entry.name));
mkdirSync(out, { recursive: true }); const results = existsSync(here + 'results.json') ? JSON.parse(readFileSync(here + 'results.json', 'utf8')) : {};
// GL=1: WebGL through SwiftShader, so maps draw (MapLibre) in headless Chromium.
const browser = await chromium.launch({ args: [...(process.env.AUTOPLAY ? ['--autoplay-policy=no-user-gesture-required'] : []), ...(process.env.GL ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [])] });
const sheetPage = await browser.newPage();
async function act(page, action) {
  const [kind, ...value] = action.split(':'); const arg = value.join(':');
  if (kind === 'click' && arg === 'Start the game') await page.locator('.hl-start:visible, .host-phone-controls button.primary, button.primary.big').first().click({ timeout: 6000 });
  else if (kind === 'click') await page.getByRole('button', { name: arg, exact: true }).first().click({ timeout: 6000 });
  else if (kind === 'key') await page.keyboard.press(arg);
  else if (kind === 'tab') await page.getByRole('tab', { name: arg }).first().click({ timeout: 6000 });
  else if (kind === 'css') await page.locator(arg).first().click({ timeout: 6000 });
  else if (kind === 'shift') await page.locator(arg).first().click({ modifiers: ['Shift'], timeout: 6000 });
  else if (kind === 'right') await page.locator(arg).first().click({ button: 'right', timeout: 6000 });
  else if (kind === 'label') await page.getByLabel(arg).first().click({ timeout: 6000 });
  else if (kind === 'item') await page.getByRole('menuitem', { name: arg }).first().click({ timeout: 6000 });
  else if (kind === 'text') await page.getByText(arg, { exact: true }).first().click({ timeout: 6000 });
  else if (kind === 'hover') await page.locator(arg).first().hover({ timeout: 6000 });
  else if (kind === 'type') await page.keyboard.type(arg, { delay: 25 });
  else if (kind === 'eval') await page.evaluate(arg);
  // `probe:<expression>`: prints what it gives (to find which rule wins on a screen).
  else if (kind === 'probe') console.log('PROBE', JSON.stringify(await page.evaluate(arg)));
  // `clock:<ISO time>`: the page's clock stands still at that moment (boards whose fixture times say “42 min”, “today 21:20”).
  else if (kind === 'clock') await page.clock.setFixedTime(new Date(arg));
  // `drag:<selector>|dx|dy`: presses on the element and moves by dx, dy without letting go (a board caught mid-drag).
  else if (kind === 'drag') { const [selector, dx, dy] = arg.split('|'); const box = await page.locator(selector).first().boundingBox({ timeout: 6000 });
    const x = box.x + box.width / 2, y = box.y + box.height / 2; await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + Number(dx), y + Number(dy), { steps: 6 }); }
  // Check-copy only (nothing in the app): drop this page's connection, make files fail or hang, close the room as the host.
  else if (kind === 'offline') await page.context().setOffline(arg !== 'off');
  else if (kind === 'block') await page.context().route(arg, route => route.abort());
  else if (kind === 'stall') await page.context().route(arg, () => {});
  // `fixture:<url glob>|<file in manifests/fixtures>`: that request answers with the file (numbers the check copy cannot make, such as a season of finished games).
  else if (kind === 'fixture') { const [glob, file] = arg.split('|'); const body = readFileSync(join(import.meta.dirname, '../manifests/fixtures', file), 'utf8'); await page.context().route(glob, route => route.fulfill({ contentType: 'application/json', body })); }
  else if (kind === 'closeRoom') { const id = new URL(lastHost.url()).searchParams.get('room'); const r = await lastHost.request.post(`${base}/api/rooms/${id}/close`, { headers: { origin: base, 'x-party-request': '1' }, data: {} }); if (!r.ok()) throw new Error('close ' + r.status()); }
  // Check-copy only: another phone takes over this player's seat (board StDenied); the seat must be away first (`offline`).
  else if (kind === 'takeSeat') { const other = await browser.newContext(); const h = { origin: base, 'x-party-request': '1' };
    const seats = (await (await other.request.get(`${base}/api/rooms/seats/${lastCode}`, { headers: h })).json()).data.seats; const seat = seats.find(entry => entry.displayName === arg);
    const r = await other.request.post(`${base}/api/rooms/reclaim`, { headers: h, data: { roomCode: lastCode, playerId: seat.id, requestId: crypto.randomUUID() } }); console.log('reclaim', r.status(), (await r.text()).slice(0, 160)); }
  // `tap:<selector>|fx|fy`: a tap at that share of the element's width and height (a map: drop a pin there).
  else if (kind === 'tap') { const [selector, fx, fy] = arg.split('|'); const box = await page.locator(selector).first().boundingBox({ timeout: 6000 }); await page.mouse.click(box.x + box.width * Number(fx), box.y + box.height * Number(fy)); }
  else if (kind === 'wait') await page.waitForTimeout(Number(arg));
  // `hold:on`: the host's game commands stop reaching the server (the slow-connection boards); `hold:off` lets them through again.
  else if (kind === 'hold') holding = arg === 'on';
  await page.waitForTimeout(450);
}
// A small picture for upload rounds (a 64×40 orange PNG).
const PNG = (() => { const { deflateSync } = require('node:zlib'); const w = 320, h = 200; const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = 245; raw[o + 1] = 120 + Math.round(60 * x / w); raw[o + 2] = 60 + Math.round(120 * y / h); }
  const crc = buf => { let c, k = -1; for (const byte of buf) { c = (k ^ byte) & 255; for (let i = 0; i < 8; i++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; k = (k >>> 8) ^ c; } return (k ^ -1) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type), data]); const sum = Buffer.alloc(4); sum.writeUInt32BE(crc(body)); return Buffer.concat([len, body, sum]); };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]); })();
const NAMES = ['Mila', 'Joris', 'Sam', 'Noor', 'Daan', 'Lisa', 'Ahmed', 'Eva', 'Tom', 'Kim', 'Robin', 'Lotte'];
// A room on the check copy: the owner hosts, N players join; `as` says whose screen the board shows (host, tv, phone).
async function room(entry, page, context, w) {
  for (const step of entry.before ?? []) await act(page, step);
  const { randomUUID } = await import('node:crypto'); const headers = { origin: base, 'x-party-request': '1' }; const sessionId = randomUUID();
  const owner = entry.as === 'host' ? context : await browser.newContext({ storageState: statePath, viewport: { width: 1440, height: 900 } });
  const host = entry.as === 'host' ? page : await owner.newPage();
  // `make`: a new game in the Studio look (a blank game starts in it) with the rounds the question boards show (canvas page 17).
  const gameId = entry.make ? await makeGame(host, headers, entry.make, randomUUID) : null;
  const made = await host.request.post(`${base}/api/host/rooms`, { headers, data: { sessionId, commandId: randomUUID(), ...(gameId ? { gameId } : { gameKey: entry.game ?? 'friday-night-chaos' }) } }); if (!made.ok()) throw new Error('room ' + made.status());
  if (process.env.WSLOG) host.on('websocket', ws => { ws.on('framesent', f => { const s = String(f.payload); if (s.includes('command')) console.log('ws>', s.replace(/.*"type":/, '').slice(0, 120)); }); ws.on('framereceived', f => { const s = String(f.payload); if (/"ok":false|error|INVALID|DENIED|ack|reject|fail/.test(s)) console.log('ws<', s.slice(0, 400)); }); });
  await host.goto(`${base}/?room=${sessionId}`); await host.waitForTimeout(1200);
  const code = (await host.locator('.room-code, .hr-bar h1').first().innerText()).replace('Room ', '').replace('-', '');
  lastCode = code; const count = entry.players ?? 4; let mine = null; others = [];
  for (let index = 0; index < count; index++) {
    const own = entry.as === 'phone' && index === 0; const phone = own ? page : await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
    await phone.goto(`${base}/?code=${code}`); await phone.getByLabel('Your name').fill(NAMES[index % NAMES.length] + (index >= NAMES.length ? ' ' + index : '')); await phone.getByRole('button', { name: 'Join', exact: true }).click(); await phone.waitForTimeout(200); if (own) mine = phone; else others.push(phone);
  }
  // `display`: a shared screen is connected too (the host's clip controls need one).
  if (entry.display && entry.as !== 'tv') { const link = await host.request.post(`${base}/api/rooms/${sessionId}/display`, { headers, data: {} }); const token = (await link.json()).data.token; const tv = await (await browser.newContext({ viewport: { width: 1440, height: 810 } })).newPage(); for (const step of entry.tvBefore ?? []) await act(tv, step); await tv.goto(`${base}/?room=${sessionId}&display=1#access=${token}`); lastTv = tv; }
  if (entry.as === 'tv') { const link = await host.request.post(`${base}/api/rooms/${sessionId}/display`, { headers, data: {} }); const token = (await link.json()).data.token; await page.goto(`${base}/?room=${sessionId}&display=1#access=${token}`); }
  await host.waitForTimeout(700);
  for (const step of entry.host ?? []) await act(host, step);
  await page.waitForTimeout(900); lastHost = host; if (process.env.HOSTSHOT) await host.screenshot({ path: here + 'view/host.png' });
}
let lastCode = ''; let lastHost = null; let others = []; let lastTv = null; let holding = false;
// `hold` entries: the host page's socket goes through here, so its game commands can be held back on cue.
async function holdable(page) {
  await page.routeWebSocket(/socket\.io/, ws => { const server = ws.connectToServer();
    ws.onMessage(message => { if (holding && String(message).includes('"room.command"')) return; server.send(message); });
    server.onMessage(message => ws.send(message)); });
}
const YEARS = ['1979', '1982', '1984', '1987', '1991', '1995']; const BEATLES = ['John Lennon', 'Paul McCartney', 'George Harrison', 'Ringo Starr', 'Pete Best', 'Mick Jagger', 'Stuart Sutcliffe', 'Brian Epstein'];
const ROUNDS = {
  tiles: n => ({ prompt: 'Which year did “Thriller” come out?', input: { kind: 'choice', options: YEARS.slice(0, n).map((label, i) => ({ key: 'a' + i, label })) }, scoring: { kind: 'correct-choice', correctChoiceKey: 'a1', awardMilli: '10000' } }),
  list: () => ({ prompt: 'Which of these was not a Beatle?', input: { kind: 'choice', options: BEATLES.map((label, i) => ({ key: 'a' + i, label })) }, scoring: { kind: 'correct-choice', correctChoiceKey: 'a5', awardMilli: '10000' } }),
  drawing: () => ({ prompt: 'Draw a cat on a skateboard', input: { kind: 'drawing', maxStrokes: 200 }, scoring: { kind: 'none' } }),
  text: () => ({ prompt: 'Finish it: My boss walks in and…', input: { kind: 'text', maxLength: 240 }, scoring: { kind: 'none' } }),
  number: () => ({ prompt: 'How tall is the Eiffel Tower?', input: { kind: 'number', min: 0, max: 1000, step: 10, unit: 'm' }, scoring: { kind: 'closest-number', answer: 330, awardMilli: '10000' } }),
  order: () => ({ prompt: 'Oldest to newest: which came out first?', input: { kind: 'order', items: ['Thriller', 'Bohemian Rhapsody', 'Smells Like Teen Spirit', 'Hey Jude', 'Rolling in the Deep'].map((label, i) => ({ key: 'i' + i, label })) }, scoring: { kind: 'none' } }),
};
async function uploadMedia(host, headers, name, spec) {
  const [kind, arg] = spec.split(':'); let data; let file;
  if (kind === 'wav') { const rate = 8000, n = rate * Number(arg), b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
    for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(i / rate * 2 * Math.PI * 440) * 3000), 44 + i * 2); data = b; file = name + '.wav'; }
  else {
    const scratch = await host.context().newPage(); await scratch.goto(base + '/?host=1');
    data = Buffer.from(await scratch.evaluate(async ([kind, arg]) => {
      const c = document.createElement('canvas'); c.width = 640; c.height = 360; const x = c.getContext('2d');
      const paint = t => { const g = x.createLinearGradient(0, 0, 640, 360); g.addColorStop(0, kind === 'png' ? arg : '#1b1840'); g.addColorStop(1, kind === 'png' ? '#1e3a8a' : `hsl(${300 + t * 8} 70% 45%)`); x.fillStyle = g; x.fillRect(0, 0, 640, 360); };
      if (kind === 'png') { paint(0); const blob = await new Promise(done => c.toBlob(done, 'image/png')); return [...new Uint8Array(await blob.arrayBuffer())]; }
      const recorder = new MediaRecorder(c.captureStream(15), { mimeType: 'video/webm' }); const parts = []; recorder.ondataavailable = e => parts.push(e.data);
      recorder.start(); const start = performance.now();
      await new Promise(done => { const tick = () => { const t = (performance.now() - start) / 1000; paint(t); if (t < Number(arg)) requestAnimationFrame(tick); else done(); }; tick(); });
      recorder.stop(); await new Promise(done => { recorder.onstop = done; });
      return [...new Uint8Array(await new Blob(parts, { type: 'video/webm' }).arrayBuffer())];
    }, [kind, arg]));
    await scratch.close(); file = name + (kind === 'png' ? '.png' : '.webm');
  }
  const r = await host.request.post(`${base}/api/host/media?name=${encodeURIComponent(file)}`, { headers: { ...headers, 'content-type': 'application/octet-stream' }, data });
  if (!r.ok()) throw new Error('media ' + await r.text()); return (await r.json()).data.id;
}
async function makeGame(host, headers, make, randomUUID) {
  const gameId = randomUUID(); const games = `${base}/api/host/games`;
  // `text`: a game in the short text form (teams, a wheel, awards…), imported and put in the Studio look.
  if (make.text) {
    // `media`: { "$name": "png:#1E3A8A" | "wav:<seconds>" | "webm:<seconds>" } uploaded first; "$name" in the text becomes the file's id.
    let text = JSON.stringify(make.text);
    for (const [key, spec] of Object.entries(make.media ?? {})) text = text.split(JSON.stringify(key)).join(JSON.stringify(await uploadMedia(host, headers, key.slice(1), spec)));
    const imported = await host.request.post(`${games}/import`, { headers, data: { gameId, text } }); if (!imported.ok()) throw new Error('import ' + await imported.text());
    const got = (await (await host.request.get(`${games}/${gameId}`, { headers })).json()).data;
    const studio = { ...got.definition, presentation: { ...(got.definition.presentation ?? {}), theme: { preset: make.preset ?? 'studio' } }, room: { ...(got.definition.room ?? {}), autoClose: false } };
    const saved = await host.request.put(`${games}/${gameId}/draft`, { headers, data: { expectedRevision: got.revision, definition: studio } }); if (!saved.ok()) throw new Error('draft ' + await saved.text());
    const out = await host.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: (await saved.json()).data.revision } }); if (!out.ok()) throw new Error('publish ' + JSON.stringify((await (await host.request.get(`${games}/${gameId}`, { headers })).json()).data?.issues ?? []).slice(0, 300));
    return gameId;
  }
  const created = (await (await host.request.post(games, { headers, data: { gameId, title: make.title ?? 'Music Mayhem', startFrom: null, copyOf: null } })).json()).data;
  const round = ROUNDS[make.kind ?? 'tiles'](make.answers ?? 4); const parts = make.parts ?? 1;
  // `stages`: the scene's stages as they are (an upload round and a vote on it, page 41); the vote's source is node `q`.
  const stages = make.stages ?? Array.from({ length: parts }, (_, i) => ({ key: 'p' + (i + 1), kind: 'collect', durationMs: 20000, ...round, ...(make.cards ? { resultCards: make.cards } : {}) }));
  // `then: 'scoreboard'`: a scoreboard scene after the rounds.
  const board = make.then === 'scoreboard' ? [{ key: 'sb', stages: [{ key: 'main', kind: 'scoreboard', prompt: 'Scoreboard', show: 'players', durationMs: null }] }] : [];
  const definition = { ...created.definition, ...(make.getReady ? { getReadySeconds: make.getReady } : {}), ...(make.preset ? { presentation: { ...(created.definition.presentation ?? {}), theme: { preset: make.preset } } } : {}), startNodeKey: 'q', edges: board.length ? [{ key: 'e1', from: 'q', to: 'sb' }] : [], nodes: [{ key: 'q', stages }, ...board], room: { saveOnTap: make.saveOnTap !== false, autoClose: false } };
  const draft = await host.request.put(`${games}/${gameId}/draft`, { headers, data: { expectedRevision: created.revision, definition } }); if (!draft.ok()) throw new Error('draft ' + await draft.text());
  const published = await host.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: (await draft.json()).data.revision } }); if (!published.ok()) throw new Error('publish ' + await published.text());
  return gameId;
}
for (const entry of manifest) {
  // A page's single view (`views/<name>` of a page folder) needs a `frame` for its size.
  // `board: "<page>/<view>"`: one screen of a page at its real size (boards/<page>/views/<view>.jpg, its size in the page's views.json).
  const pageView = entry.board.includes('/') ? (([page, view]) => { const list = join(root, 'boards', page, 'views.json'); return existsSync(list) ? { ...JSON.parse(readFileSync(list, 'utf8'))[view], page, view } : null; })(entry.board.split('/')) : null;
  const board = pageView ?? canvas[entry.board + '.dc.html'] ?? (entry.frame ? {} : null); if (!board) { console.log(entry.board, 'NO BOARD'); continue; }
  // `size: [w, h]`: the app at another size than the board (other phones, sideways); the picture is then only for looking at.
  const [fx, fy] = entry.frame ?? [0, 0]; const { w, h } = entry.size ? { w: entry.size[0], h: entry.size[1] } : entry.frame ? { w: entry.frame[2], h: entry.frame[3] } : board; const label = entry.name ?? (pageView ? pageView.view : entry.board);
  // `viewport: [w, h]` + `clip: [x, y]`: the app runs at another size and only the board frame's size at x, y is compared (a side panel).
  const context = await browser.newContext({ viewport: { width: entry.viewport?.[0] ?? w, height: entry.viewport?.[1] ?? h }, storageState: entry.anonymous || (entry.on === 'room' && entry.as !== 'host') ? undefined : statePath, colorScheme: entry.dark ? 'dark' : 'light', hasTouch: (entry.viewport?.[0] ?? w) < 700 });
  const page = await context.newPage(); let note = '';
  try {
    holding = false; if (entry.hold) await holdable(page);
    if (entry.on === 'room') { await room(entry, page, context, w); } else {
    // `on: "made"`: the game in `make` (as for rooms) opened in the editor, on the `view` (standard: the Scene editor).
    const madeId = entry.on === 'made' ? await makeGame(page, { origin: base, 'x-party-request': '1' }, entry.make, (await import('node:crypto')).randomUUID) : null;
    const url = madeId ? `${base}/?edit=${madeId}&view=${entry.view ?? 'scene'}` : entry.on === 'page' ? base + entry.path : entry.on === 'simple' ? `${base}/?edit=${games[entry.game ?? 'types']}&simple=1` : `${base}/?edit=${games[entry.on]}&view=${entry.view ?? 'flow'}`;
    for (const step of entry.pre ?? []) await act(page, step);
    await page.goto(url); await page.waitForTimeout(1300);
    if (entry.scene !== undefined) { if ((entry.viewport?.[0] ?? w) < 700) { for (let i = 0; i < entry.scene; i++) await page.getByRole('button', { name: 'Next scene' }).click(); } else await page.locator('.scene-row').nth(entry.scene).click(); await page.waitForTimeout(400); }
    }
    // `answer`: how many of the other phones answer first (their first answer, or a short text).
    const TEXTS = ['…pretends to be very interested in the printer', '…asks if I’ve seen the new spreadsheet', '…and I yell “Bingo!” for no reason', '…walks out again. Coward.', '…with a cake. It’s not my birthday.', '…brings a dog to the meeting', '…sings the fire alarm test', '…orders pizza for one'];
    const writers = [...others.slice(0, entry.answer ?? 0), ...(entry.as === 'phone' && entry.writeMine ? [page] : [])];
    for (const [index, phone] of writers.entries()) { const text = phone === page ? '…I minimise 14 tabs of holiday homes' : TEXTS[index % TEXTS.length]; const tile = phone.locator('.q-tiles .tile, .q-list .q-row').first(); if (await tile.count()) await tile.click({ timeout: 4000 }).catch(() => {});
      else if (await phone.locator('.drawing-answer .drawing-surface').count()) { const pad = await phone.locator('.drawing-answer .drawing-surface').first().boundingBox();
        if (pad) { await phone.mouse.move(pad.x + pad.width * .2, pad.y + pad.height * .3); await phone.mouse.down(); for (let i = 1; i <= 8; i++) await phone.mouse.move(pad.x + pad.width * (.2 + i * .07), pad.y + pad.height * (.3 + (i % 2) * .3)); await phone.mouse.up(); }
        await phone.locator('.drawing-send, .drawing-submit').first().click({ timeout: 2000 }).catch(() => {}); continue; }
      else if (await phone.locator('input[type=file]').count()) { await phone.locator('input[type=file]').last().setInputFiles({ name: 'snap.png', mimeType: 'image/png', buffer: PNG }).catch(() => {}); await phone.waitForTimeout(3500); }
      else { await phone.locator('form textarea').fill(text).catch(() => {}); } await phone.locator('form button.primary, form button[type=submit]').first().click({ timeout: 1500 }).catch(() => {}); }
    if (process.env.OTHER && others[0]) await others[0].screenshot({ path: here + 'view/other.png' });
    // `rounds`: whole rounds played before the picture: per round the other phones' taps, then `mine` (this phone's tap, when it is a phone), then the host closes, reveals and goes on.
    for (const [number, round] of (entry.rounds ?? []).entries()) {
      for (const [index, pick] of round.entries()) { if (others[index] && pick >= 0) { await others[index].locator('.q-tiles .tile, .q-list .q-row').nth(pick).click({ timeout: 4000 }).catch(() => {}); await others[index].waitForTimeout(120); } }
      if (entry.as === 'phone' && entry.mine) await page.locator('.q-tiles .tile').nth(entry.mine[number]).click({ timeout: 4000 }).catch(() => {});
      for (const step of ['click:Close answers', 'wait:500', 'click:Reveal results', 'wait:700', 'click:Next', 'wait:900']) await act(lastHost, step);
    }
    // `picks`: which answer each of the other phones taps, in this order (the first to answer is the fastest).
    for (const [index, pick] of (entry.picks ?? []).entries()) { if (others[index]) { await others[index].locator('.q-tiles .tile, .q-list .q-row').nth(pick).click({ timeout: 4000 }).catch(() => {}); await others[index].waitForTimeout(150); } }
    // `chat`: [phone, text] in order; phone -1 is this phone, else one of the others. Each opens the chat from the dock's menu and sends.
    for (const [index, text] of entry.chat ?? []) { const phone = index < 0 ? page : others[index]; if (!phone) continue;
      if (!(await phone.getByRole('dialog', { name: 'Chat', exact: true }).count())) { await phone.getByLabel('Menu', { exact: true }).first().click({ timeout: 4000 }).catch(() => {}); await phone.locator('.menu-card', { hasText: 'Chat' }).first().click({ timeout: 4000 }).catch(() => {}); }
      await phone.locator('.chat-line input:not([type=file])').fill(text).catch(() => {}); await phone.locator('.chat-send:enabled').waitFor({ timeout: 5000 }).catch(() => {}); await phone.locator('.chat-send').click({ timeout: 3000 }).catch(() => {}); await phone.waitForTimeout(300); }
    for (const action of entry.do ?? []) await act(page, action);
    // `steps`: in order, "host|<act>", "me|<act>" or "others|tap:<n>" (every other phone taps answer n and saves); "o0|<act>" acts on the first other phone ("o1|" the second…), "rest|tap:<n>" on the others but that one.
    for (const step of entry.steps ?? []) { const [who, ...rest] = step.split('|'); const action = rest.join('|');
      // "others|mash:<n>": the other phones tap a tap race's pad at once, n taps for the first and fewer for each next one.
      if (who === 'others' && action.startsWith('mash:')) { const most = Number(action.split(':')[1]); await Promise.all(others.map(async (phone, index) => { const pad = phone.locator('.tap-pad').first(); for (let tap = 0; tap < Math.max(1, most - index * 3); tap++) await pad.click({ timeout: 2000 }).catch(() => {}); })); }
      // "others|taps:0,0,1": each other phone in turn taps its own answer (-1 leaves it unanswered), the first being the fastest.
      else if (who === 'others' && action.startsWith('taps:')) { for (const [index, pick] of action.slice(5).split(',').map(Number).entries()) { const phone = others[index]; if (!phone || pick < 0) continue;
        await phone.locator('.q-tiles .tile, .q-list .q-row').nth(pick).click({ timeout: 3000 }).catch(() => {}); await phone.locator('form button.primary').first().click({ timeout: 1000 }).catch(() => {}); await phone.waitForTimeout(250); } }
      else if (who === 'others' || who === 'rest') { for (const phone of who === 'rest' ? others.slice(1) : others) { await phone.locator('.q-tiles .tile, .q-list .q-row').nth(Number(action.split(':')[1])).click({ timeout: 3000 }).catch(() => {}); await phone.locator('form button.primary').first().click({ timeout: 1000 }).catch(() => {}); } }
      else await act(who === 'host' ? lastHost : /^o\d+$/.test(who) ? others[Number(who.slice(1))] : page, action); }
    for (const step of entry.after ?? []) await act(lastHost, step);
    // `vote`: after the host's steps the other phones vote for the first answer they may choose, then the host goes on with `finish`.
    if (entry.vote) { for (const phone of others) { await phone.locator('.ballot input:enabled').first().check({ timeout: 3000 }).catch(() => {}); await phone.locator('.ballot-submit').first().click({ timeout: 2000 }).catch(() => {}); }
      for (const step of entry.finish ?? []) await act(lastHost, step); }
    for (const action of entry.then ?? []) await act(page, action);
    if (entry.after) await page.waitForTimeout(1200);
  } catch (error) { note = String(error.message).split('\n')[0].slice(0, 140); }
  if (process.env.PROBE) console.log(JSON.stringify(await page.evaluate(sel => [...document.querySelectorAll(sel)].map(el => { const b = el.getBoundingClientRect(); const c = getComputedStyle(el); return `${el.tagName}.${String(el.className).slice(0, 40)} ${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.width)}x${Math.round(b.height)} ${c.display} ${c.fontSize} g${c.flexGrow} mt${c.marginTop}`; }), process.env.PROBE), null, 1));
  const raw = await page.screenshot({ clip: { x: entry.clip?.[0] ?? 0, y: entry.clip?.[1] ?? 0, width: w, height: h } }); const shot = raw.toString('base64'); if (process.env.FULL) writeFileSync(`${here}view/${label}.app.png`, raw); await context.close();
  const folder = pageView ? null : readdirSync(join(root, 'boards')).find(dir => existsSync(join(root, 'boards', dir, entry.board + '.jpg')));
  let image = readFileSync(pageView ? join(root, 'boards', pageView.page, 'views', pageView.view + '.jpg') : join(root, 'boards', folder, entry.board + '.jpg')).toString('base64');
  if (entry.frame) { await sheetPage.setViewportSize({ width: w, height: h });
    image = await sheetPage.evaluate(async ({ image, fx, fy, w, h }) => { const img = new Image(); await new Promise(done => { img.onload = done; img.src = 'data:image/jpeg;base64,' + image; });
      const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(img, fx, fy, w, h, 0, 0, w, h); return c.toDataURL('image/jpeg', .95).split(',')[1]; }, { image, fx, fy, w, h }); }
  await sheetPage.setViewportSize({ width: w * 3 + 80, height: h + 60 });
  await sheetPage.setContent(`<body style="margin:0;background:#2a2a30;font:600 14px system-ui;color:#fff"><div style="display:flex;gap:20px;padding:20px">${['Board', 'App', 'Difference'].map((label, i) => `<figure style="margin:0"><figcaption style="height:20px">${label}</figcaption><canvas id="c${i}" width="${w}" height="${h}"></canvas></figure>`).join('')}</div></body>`);
  const share = await sheetPage.evaluate(async ({ image, shot, w, h }) => {
    const load = src => new Promise(done => { const img = new Image(); img.onload = () => done(img); img.src = src; });
    const [a, b] = await Promise.all([load('data:image/jpeg;base64,' + image), load('data:image/png;base64,' + shot)]);
    const ctx = i => document.getElementById('c' + i).getContext('2d'); ctx(0).drawImage(a, 0, 0, w, h); ctx(1).drawImage(b, 0, 0, w, h);
    const da = ctx(0).getImageData(0, 0, w, h), db = ctx(1).getImageData(0, 0, w, h), o = ctx(2).createImageData(w, h); let differ = 0;
    for (let p = 0; p < da.data.length; p += 4) { const delta = Math.abs(da.data[p] - db.data[p]) + Math.abs(da.data[p + 1] - db.data[p + 1]) + Math.abs(da.data[p + 2] - db.data[p + 2]); const grey = (db.data[p] + db.data[p + 1] + db.data[p + 2]) / 3 * .35;
      if (delta > 40) { differ++; o.data.set([255, 0, 170, 255], p); } else o.data.set([grey, grey, grey, 255], p); }
    ctx(2).putImageData(o, 0, 0); return differ / (w * h);
  }, { image, shot, w, h });
  await sheetPage.screenshot({ path: join(out, label + '.png'), fullPage: true });
  // A small pair to look at: board | app.
  const scale = w > 700 ? 780 / w : 1; const pw = Math.round(w * scale), ph = Math.round(h * scale);
  await sheetPage.setViewportSize({ width: pw * 2 + 12, height: ph });
  await sheetPage.setContent(`<body style="margin:0;background:#000;display:flex;gap:12px"><img src="data:image/jpeg;base64,${image}" width="${pw}" height="${ph}"><img src="data:image/png;base64,${shot}" width="${pw}" height="${ph}"></body>`);
  await sheetPage.waitForTimeout(150); await sheetPage.screenshot({ path: `${here}view/${label}.jpg`, type: 'jpeg', quality: 72 });
  results[label] = { differ: Math.round(share * 1000) / 10, note }; console.log(label, `${(share * 100).toFixed(1)}%`, note);
}
writeFileSync(here + 'results.json', JSON.stringify(results, null, 1)); await browser.close();
