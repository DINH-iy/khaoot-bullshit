// Game-night load test: one room on a server that is already running (the Pi, or this machine), played the way a real
// evening goes. One host, one shared screen and --phones phones connect over Socket.IO like the web app
// (apps/web/src/room/use-room.ts); the host plays --questions choice questions, everyone answers within --burst-ms, and
// the host presses Close, Reveal and Next. Then --drop phones lose their connection at once and come back.
// It measures answers, host commands, scene changes, room reads (room.sync) and reconnects. See docs/testing/load-test.md.
//
// It needs owner access to that server (LOCAL_OWNER_TOKEN, from --owner-token, LOAD_OWNER_TOKEN or the .env on this
// machine): it imports a small quiz into Your games, opens a practice room of it, and removes both at the end.
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import os from 'node:os';
import { parseArgs } from 'node:util';
import { loadLocalEnvironment } from '../database/environment.mjs';
import { connectRoom, cookieJar, emitReply, mixedGame, quizDefinition, request, sleep, spread } from './client.mjs';
import { driveHost, minigameLabels, minigameScenes, playMinigame as playGame } from './minigames.mjs';
import { boardLabels, boardScenes, playBoard } from './quiz-board.mjs';

const { values: options } = parseArgs({ options: {
  url: { type: 'string', default: 'http://127.0.0.1:4173' },
  origin: { type: 'string' }, // The server's PUBLIC_ORIGIN, when --url is another address of it (the Pi's local port behind a tunnel).
  'owner-token': { type: 'string' },
  phones: { type: 'string', default: '40' },
  questions: { type: 'string', default: '3' },
  game: { type: 'string', default: 'mix' },
  'burst-ms': { type: 'string', default: '1500' },
  drop: { type: 'string', default: '10' },
  'upload-mbps': { type: 'string', default: '4' }, // A phone's upload speed on Wi-Fi through the tunnel; 0: as fast as this machine can.
  'one-address': { type: 'boolean', default: false }, // Every phone from one address, as at a party on one Wi-Fi router behind Cloudflare.
  polling: { type: 'boolean', default: false }, // Start with polling and upgrade (the web app before 1 Jan 2027); the app now starts on a WebSocket.
  json: { type: 'boolean', default: false },
  help: { type: 'boolean', default: false },
} });
if (options.help) {
  console.log('npm run load:room -- [--url http://127.0.0.1:4173] [--origin https://party.example] [--owner-token …] [--phones 40] [--questions 3] [--burst-ms 1500] [--game mix|minigames|all|quiz] [--drop 10] [--upload-mbps 4] [--one-address] [--polling] [--json]');
  process.exit(0);
}
const num = (name, min, max) => { const value = Number(options[name]); if (!Number.isInteger(value) || value < min || value > max) throw new Error(`--${name} must be a whole number from ${min} to ${max}.`); return value; };
const uploadMbps = num('upload-mbps', 0, 1000); const phoneCount = num('phones', 1, 500); const questions = num('questions', 1, 50); const burstMs = num('burst-ms', 0, 60000); const dropCount = Math.min(num('drop', 0, 500), phoneCount);
if (!['mix', 'minigames', 'all', 'quiz', 'board'].includes(options.game)) throw new Error('--game must be mix (a game night with every kind of scene), minigames (every minigame), all (both), board (Jeopardy: buzzers and everybody answers) or quiz (--questions choice questions).');
const mix = options.game !== 'quiz';
const base = options.url.replace(/\/+$/, ''); const origin = options.origin ?? new URL(base).origin;
loadLocalEnvironment();
const ownerToken = options['owner-token'] ?? process.env.LOAD_OWNER_TOKEN ?? process.env.LOCAL_OWNER_TOKEN;
if (!ownerToken) throw new Error('Owner access is needed to open a practice room: pass --owner-token (the server\'s LOCAL_OWNER_TOKEN) or set LOAD_OWNER_TOKEN.');
const log = (...parts) => console.error(...parts);

// How long a phone waits after a change notice before it reads the room: the web app's own figure, read from its source
// so the test follows it when it changes (use-room.ts PHONE_SPREAD_MS). The host and the shared screen read at once, then at most every 150 ms.
const phoneDelay = (() => {
  try {
    const source = readFileSync(new URL('../../apps/web/src/room/use-room.ts', import.meta.url), 'utf8');
    const found = /PHONE_SPREAD_MS = \[(\d+), (\d+)\]/.exec(source);
    if (found) return { min: Number(found[1]), range: Number(found[2]) - Number(found[1]) };
  } catch { /* fall back below */ }
  return { min: 100, range: 200 };
})();

// ---------- Measurements ----------
const stats = {
  join: [], answer: [], answerCodes: {}, hostCommand: [], hostDuringBurst: [], hostCodes: {}, conflicts: 0, play: {},
  noticeToShown: [], nextToAllShown: [], nextToShown: [], sceneMissing: 0,
  sync: { player: [], host: [], display: [] }, syncBytes: { player: [], host: [], display: [] }, syncCodes: {},
  heartbeat: [], reconnect: [], reconnectSynced: [], reconnectFailed: 0, errors: {},
  // --game mix: each kind of scene on its own (answers, how long Next took to reach every phone).
  scenes: new Map(),
  // Pictures and drawings: sending them (as the app does; a refusal as busy is tried again by hand, as a player would) and loading them.
  // Jeopardy: a buzz's confirmation, from Open to a phone seeing the buzzers open, and whether the first tap answered.
  board: { buzz: [], answer: [], seenOpen: [], questions: 0, firstWon: 0, overtaken: [] },
  upload: [], uploadCodes: {}, uploadRetries: 0, liveTaps: 0, raceBars: 0, gameNotes: {}, pictures: [], pictureBytes: 0, pictureCodes: {},
};
const sceneStats = label => { if (!stats.scenes.has(label)) stats.scenes.set(label, { answer: [], codes: {}, next: [], scenes: 0, sync: [], syncFailed: 0 }); return stats.scenes.get(label); };
const count = (table, code) => { table[code] = (table[code] ?? 0) + 1; };
let measuring = false; // Lobby traffic (joining) is not part of the room-read figures.

// ---------- A screen that behaves like use-room.ts ----------
function screen(name, role, socket, sessionId) {
  const self = { name, role, socket, view: null, snapshot: null, noticesAt: [], shown: new Map(), stopped: false, connectedAt: performance.now(), syncedAt: 0 };
  let syncing = false; let again = false; let debounce; let retry; let failures = 0; const waiters = new Set();
  let firstAsk; let lastScreenSync = 0; let lastSynced = 0;
  const sync = async () => {
    if (self.stopped || !socket.connected) return; if (syncing) { again = true; return; } syncing = true;
    try {
      const { reply, ms } = await emitReply(socket, 'room.sync', { sessionId });
      if (measuring) { stats.sync[role].push(ms); stats.syncBytes[role].push(Buffer.byteLength(JSON.stringify(reply))); if (stats.scene && role === 'player') sceneStats(stats.scene).sync.push(ms); }
      failures = 0; clearTimeout(retry); self.syncedAt = performance.now(); lastSynced = Date.now();
      // Like the app: a read never takes the screen back to an older revision.
      if (!self.snapshot || reply.data.view.revision >= self.snapshot.view.revision) { self.snapshot = reply.data; self.view = reply.data.view; }
      const stageId = self.view.stage?.id; if (stageId && !self.shown.has(stageId)) self.shown.set(stageId, performance.now());
      for (const waiter of [...waiters]) waiter();
    } catch (error) {
      if (!self.stopped) { count(stats.syncCodes, `${role} ${error.message}`); if (measuring && stats.scene) sceneStats(stats.scene).syncFailed++; clearTimeout(retry); retry = setTimeout(request, Math.min(3000, 500 * 2 ** Math.min(failures++, 3))); }
    } finally { syncing = false; if (again) { again = false; request(); } }
  };
  // As use-room.ts requestSync: a phone after a random wait, never later than 1 s after the first change it heard of;
  // the host and the shared screen at once, then at most every 150 ms.
  function request() {
    const now = Date.now();
    if (role === 'player') {
      firstAsk ??= now; clearTimeout(debounce);
      const wait = Math.min(phoneDelay.min + Math.floor(Math.random() * phoneDelay.range), Math.max(0, firstAsk + 1000 - now));
      debounce = setTimeout(() => { debounce = undefined; firstAsk = undefined; void sync(); }, wait); return;
    }
    if (debounce) return;
    const go = () => { debounce = undefined; lastScreenSync = Date.now(); void sync(); };
    const wait = Math.max(0, lastScreenSync + 150 - now); if (wait === 0) go(); else debounce = setTimeout(go, wait);
  }
  const heartbeat = async () => {
    if (!socket.connected) return;
    try { const { reply, ms } = await emitReply(socket, 'room.heartbeat', { nonce: String(Date.now()), revision: true }); if (measuring) stats.heartbeat.push(ms); return reply.data.revision; }
    catch (error) { if (!self.stopped) count(stats.errors, `heartbeat ${error.message}`); }
  };
  socket.on('connect', () => { self.connectedAt = performance.now(); void sync(); void heartbeat(); });
  socket.on('room.changed', input => {
    if (typeof input?.revision !== 'number' || input.revision <= (self.view?.revision ?? -1)) return;
    self.noticesAt.push(performance.now()); if (self.noticesAt.length > 50) self.noticesAt.shift();
    request();
  });
  // As use-room.ts: somebody else's answer to an open question, put into the view this screen has.
  socket.on('room.progress', input => {
    if (typeof input?.revision !== 'number' || !self.view || input.revision <= self.view.revision) return;
    if (input.revision !== self.view.revision + 1 || self.view.stage?.id !== input.stageRunId) { request(); return; }
    if (measuring) stats.progress = (stats.progress ?? 0) + 1;
    self.view = { ...self.view, revision: input.revision, stage: { ...self.view.stage, submittedCount: input.submittedCount, ...(self.view.stage.answeredIds ? { answeredIds: input.answeredIds } : {}) } };
    for (const waiter of [...waiters]) waiter();
  });
  // As use-room.ts: this phone's own answer, told just before its confirmation: no room read after it.
  socket.on('room.own-progress', input => {
    if (typeof input?.revision !== 'number' || !self.view || input.revision !== self.view.revision + 1 || self.view.stage?.id !== input.stageRunId) return;
    if (measuring) stats.ownProgress = (stats.ownProgress ?? 0) + 1;
    self.view = { ...self.view, revision: input.revision, ownSubmission: input.ownSubmission, stage: { ...self.view.stage, submittedCount: input.submittedCount, ...(self.view.stage.answeredIds ? { answeredIds: input.answeredIds } : {}) } };
    for (const waiter of [...waiters]) waiter();
  });
  // As use-room.ts: this phone's answer confirmed from the room in memory (server game/answer-desk.ts), before it is written.
  socket.on('room.own-answer', input => {
    if (!self.view || self.view.stage?.id !== input?.stageRunId) return;
    if (measuring) stats.ownAnswers = (stats.ownAnswers ?? 0) + 1;
    self.view = { ...self.view, ownSubmission: input.ownSubmission };
    for (const waiter of [...waiters]) waiter();
  });
  // As use-room.ts: such an answer refused after all when it was written.
  socket.on('room.answer-refused', input => {
    if (measuring) count(stats.errors, `answer refused after it was confirmed ${input?.code}`);
    if (self.view?.ownSubmission?.id === input?.submissionId) self.view = { ...self.view, ownSubmission: null };
    request();
  });
  // As quiz-board/live.ts: the buzzers open, or who was first, told before the room is read.
  socket.on('quiz-board.now', input => { self.boardNow = input; for (const waiter of [...waiters]) waiter(); });
  // As use-room.ts: more time on an open question, the new end put into the view.
  socket.on('room.clock', input => {
    if (typeof input?.revision !== 'number' || !self.view || input.revision <= self.view.revision) return;
    if (input.revision !== self.view.revision + 1 || self.view.stage?.id !== input.stageRunId) { request(); return; }
    self.view = { ...self.view, revision: input.revision, stage: { ...self.view.stage, deadlineAt: input.deadlineAt, pausedRemainingMs: input.pausedRemainingMs } };
    for (const waiter of [...waiters]) waiter();
  });
  // As use-room.ts: a move that changed only one part of its round's play (Draw together, a step game, a quiz board).
  socket.on('room.play', input => {
    if (typeof input?.revision !== 'number' || !self.view || input.revision <= self.view.revision) return;
    const stage = self.view.stage;
    if (self.view.revision < (input.from ?? input.revision) - 1 || stage?.id !== input.stageRunId || (input.part !== 'quizBoard' && !stage.minigame)) { request(); return; }
    if (measuring) stats.play[input.part] = (stats.play[input.part] ?? 0) + 1;
    const timed = input.clock ? { ...stage, deadlineAt: input.clock.deadlineAt, pausedRemainingMs: input.clock.pausedRemainingMs } : stage;
    self.view = { ...self.view, revision: input.revision, stage: input.part === 'quizBoard' ? { ...timed, quizBoard: input.quizBoard } : { ...timed, minigame: { ...stage.minigame, [input.part]: input[input.part] } } };
    for (const waiter of [...waiters]) waiter();
  });
  // A tap race's bars (every screen, at most four a second).
  socket.on('minigame.progress', () => { if (measuring) stats.raceBars++; });
  socket.on('presence.changed', request);
  socket.on('room.ping', (_input, ack) => { if (typeof ack === 'function') ack(); });
  // As use-room.ts: read the room only when the heartbeat says this screen is behind, or once a minute.
  const interval = setInterval(() => { void heartbeat().then(revision => {
    if (revision === undefined || revision > (self.view?.revision ?? -1) || Date.now() - lastSynced >= 60_000) request();
  }); }, 10000);
  void sync(); void heartbeat();
  self.until = (check, ms = 30000) => new Promise((resolve, reject) => {
    if (self.view && check(self.view)) { resolve(self.view); return; }
    const waiter = () => { if (self.view && check(self.view)) { done(); resolve(self.view); } };
    const timer = setTimeout(() => { done(); reject(new Error('STUCK')); }, ms);
    const done = () => { clearTimeout(timer); waiters.delete(waiter); };
    waiters.add(waiter);
  });
  self.sync = sync;
  self.fresh = async () => { while (syncing) await sleep(10); await sync(); return self.view; };
  self.stop = () => { self.stopped = true; clearInterval(interval); clearTimeout(debounce); clearTimeout(retry); socket.disconnect(); };
  return self;
}

// A command as use-room.ts sends it: not answered in time, sent again with the same id (the server answers a repeat
// with its first receipt); a host command one revision late (answers move the revision on) goes again against the new one.
const untilRevision = (device, revision, ms) => new Promise(resolve => {
  const start = Date.now();
  const check = () => { if ((device.view?.revision ?? -1) >= revision) resolve(true); else if (Date.now() - start >= ms) resolve(false); else setTimeout(check, 50); };
  check();
});
async function command(device, body, { host = false } = {}) {
  let input = { formatVersion: 1, sessionId: device.view.sessionId, commandId: randomUUID(), ...body, ...(host ? { expectedRevision: device.view.revision } : {}) };
  for (let attempt = 0, conflicts = 0; ; attempt++) {
    try {
      const { reply } = await emitReply(device.socket, 'room.command', input);
      // As use-room.ts: a phone's own play move waits up to 800 ms for its notice (room.play) before it reads the room.
      if (reply.data.revision > (device.view?.revision ?? -1)) {
        if (device.snapshot?.role === 'player' && (body.type === 'together.act' || body.type === 'minigame.move' || body.type.startsWith('quizBoard.'))) void untilRevision(device, reply.data.revision, 800).then(shown => { if (!shown) void device.sync(); });
        else void device.sync();
      }
      return reply.data;
    }
    catch (error) {
      if (error.message === 'REVISION_CONFLICT' && host && conflicts++ < 3) { stats.conflicts++; await device.fresh(); input = { ...input, commandId: randomUUID(), expectedRevision: device.view.revision }; continue; }
      if ((error.message === 'TIMEOUT' || error.message === 'RATE_LIMITED') && attempt < 4) { await sleep(Math.min(5000, 1000 * 2 ** attempt)); continue; }
      throw error;
    }
  }
}

// ---------- Setting up the room ----------
const owner = cookieJar(); const cleanup = { gameId: null, sessionId: null, screens: [] };
let stopping = false; process.once('SIGINT', () => { stopping = true; log('\nStopping after cleanup…'); });
const httpTimes = [];
async function http(path, body, { jar, address, method } = {}) {
  const start = performance.now();
  try { return (await request(base, path, { body, jar, origin, address, method })).data; }
  catch (error) {
    if (error.message === 'ORIGIN_REJECTED') throw new Error(`The server refused origin ${origin}. Pass --origin with the server's PUBLIC_ORIGIN.`);
    if (error.message === 'AUTH_UNAVAILABLE') throw new Error('The server has no owner access (LOCAL_OWNER_TOKEN unset, or NODE_ENV=production). This test needs it to open a practice room.');
    throw error;
  } finally { httpTimes.push(performance.now() - start); }
}
const phoneAddress = index => options['one-address'] ? '10.77.0.1' : `10.77.${Math.floor(index / 250)}.${(index % 250) + 1}`;

async function run() {
  log(`Game-night load test against ${base} (origin ${origin}) from ${os.hostname()} (${os.arch()}, ${os.cpus().length} cores)`);
  log(`${phoneCount} phones, ${mix ? 'a mixed game night' : `${questions} questions`}, answers within ${burstMs} ms, ${dropCount} phones dropped, ${options.polling ? 'polling then WebSocket (the older app)' : 'WebSocket first, polling if blocked (like the app)'}, phones read ${phoneDelay.min}–${phoneDelay.min + phoneDelay.range} ms after a change`);
  // The owner signs in, imports the quiz and opens a practice room of it (the editor's Game preview).
  await http('/api/host/claim', { token: ownerToken }, { jar: owner });
  const gameId = randomUUID(); const title = `Load test ${new Date().toISOString().slice(0, 16)}`;
  const game = mix ? gameNight(title) : { text: JSON.stringify(quizDefinition({ questions, durationMs: 60_000, title }).definition), labelOf: () => 'quiz' };
  labelOf = game.labelOf;
  const draft = await http('/api/host/games/import', { gameId, text: game.text }, { jar: owner }); cleanup.gameId = gameId;
  const sessionId = randomUUID();
  await http(`/api/host/games/${gameId}/rehearse`, { expectedRevision: draft.revision, startNodeKey: null, sessionId, commandId: randomUUID(), by: `load-${randomUUID().slice(0, 8)}` }, { jar: owner });
  cleanup.sessionId = sessionId;
  const roomCode = (await http(`/api/rooms/${sessionId}`, undefined, { jar: owner, method: 'GET' })).roomCode;
  // The shared screen: the host hands out its link, the TV claims it.
  const { token } = await http(`/api/rooms/${sessionId}/display`, {}, { jar: owner });
  const tv = cookieJar(); await http(`/api/rooms/${sessionId}/claim`, { token }, { jar: tv });
  const transports = options.polling ? undefined : ['websocket', 'polling'];
  const open = async (name, role, jar, address) => {
    const socket = await connectRoom(base, sessionId, { cookie: jar.header(), display: role === 'display', origin, address, transports, reconnect: true });
    const device = screen(name, role, socket, sessionId); device.jar = jar; device.address = address; cleanup.screens.push(device); return device;
  };
  const host = await open('host', 'host', owner); const display = await open('display', 'display', tv);
  log(`Room ${roomCode} open; phones joining…`);

  // Phones join four at a time, a little apart, like people scanning the code.
  const phones = []; let next = 0;
  await Promise.all(Array.from({ length: Math.min(4, phoneCount) }, async () => {
    while (next < phoneCount && !stopping) {
      const index = next++; const jar = cookieJar(); const start = performance.now();
      try {
        await http('/api/rooms/join', { roomCode, displayName: `Load ${index + 1}`, joinId: randomUUID() }, { jar, address: phoneAddress(index) });
        phones.push(await open(`phone ${index + 1}`, 'player', jar, phoneAddress(index))); stats.join.push(performance.now() - start);
      } catch (error) { count(stats.errors, `join ${error.message}`); }
      await sleep(100 + Math.random() * 200);
    }
  }));
  await Promise.all([host, display, ...phones].map(device => device.until(view => view.status === 'LOBBY', 10000).catch(() => count(stats.errors, 'lobby STUCK'))));
  log(`${phones.length} of ${phoneCount} phones in the lobby.`);
  if (stopping) return { roomCode, phones: phones.length };
  await sleep(2000); measuring = true;

  // Start or Next: the host presses it (again, while the scene still has steps to show), and every phone must show the new scene.
  const changeScene = async (type, fromStageId) => {
    let pressedAt = 0;
    for (let press = 0; press < 8; press++) {
      pressedAt = performance.now();
      // A refusal is not the end: the room may have moved on by itself (a Who wrote this? card, a timer); the host looks again.
      await hostPress(type === 'session.start' && press > 0 ? 'stage.advance' : type, type === 'session.start' && press === 0 ? {} : { stageRunId: host.view.stage.id }).catch(error => { if (process.env.LOAD_DEBUG) log(`  press ${press} ${error.message} at r${host.view.revision} ${host.view.stage?.kind} ${host.view.stage?.status} step ${JSON.stringify(host.view.stage?.step ?? null)}`); });
      await host.fresh();
      if (host.view.status === 'FINISHED' || (host.view.stage && host.view.stage.id !== fromStageId && !isBefore(host.view))) break;
      if (host.view.stage && isBefore(host.view)) { await hostPress('stage.skipSteps', { stageRunId: host.view.stage.id }).catch(() => undefined); await host.fresh(); if (!isBefore(host.view)) break; }
    }
    if (host.view.status === 'FINISHED') return null;
    const stageId = host.view.stage.id;
    const results = await Promise.all(phones.map(async device => {
      try {
        await device.until(view => view.stage?.id === stageId && view.stage.status === 'ACTIVE');
        const shownAt = device.shown.get(stageId) ?? performance.now(); stats.nextToShown.push(shownAt - pressedAt);
        const notice = device.noticesAt.find(at => at >= pressedAt); if (notice !== undefined) stats.noticeToShown.push(shownAt - notice);
        return shownAt;
      } catch { stats.sceneMissing++; return null; }
    }));
    const shown = results.filter(value => value !== null); if (shown.length) stats.nextToAllShown.push(Math.max(...shown) - pressedAt);
    return stageId;
  };
  const isBefore = view => view.stage?.step?.side === 'before';
  let burstOpen = false;
  async function hostPress(type, extra) {
    const start = performance.now();
    try { const receipt = await command(host, { type, ...extra }, { host: true }); const ms = performance.now() - start; stats.hostCommand.push(ms); if (burstOpen) stats.hostDuringBurst.push(ms); return receipt; }
    catch (error) { count(stats.hostCodes, `${type} ${error.message}`); throw error; }
  }

  let stageId = await changeScene('session.start', null);
  if (mix) { await playMixed(stageId, { host, display, phones, changeScene, hostPress, setBurst: open => { burstOpen = open; } }); return { roomCode, phones: phones.length }; }
  for (let question = 1; question <= questions && stageId && !stopping; question++) {
    log(`Question ${question}: every phone shows it; answering…`);
    // Everyone answers within the burst; halfway through, the host adds 10 s to the clock (a host command while answers arrive).
    burstOpen = true;
    const addTime = sleep(burstMs / 2).then(() => hostPress('stage.timer', { stageRunId: stageId, change: { kind: 'add', ms: 10_000 } }).catch(() => undefined));
    await Promise.all(phones.map(async device => {
      await sleep(Math.random() * burstMs); const start = performance.now();
      try { await command(device, { type: 'submission.submit', stageRunId: stageId, value: { kind: 'choice', choiceKey: 'abcd'[Math.floor(Math.random() * 4)] } }); stats.answer.push(performance.now() - start); count(stats.answerCodes, 'ok'); }
      catch (error) { count(stats.answerCodes, error.message); }
    }));
    await addTime; burstOpen = false;
    await sleep(300); // The host glances at the screen.
    await host.fresh();
    if (host.view.stage?.id === stageId && host.view.stage.status === 'ACTIVE') await hostPress('stage.close', { stageRunId: stageId }).catch(() => undefined);
    await host.fresh();
    await hostPress('stage.reveal', { stageRunId: stageId }).catch(() => undefined);
    await sleep(500);
    // The last question: the drop test runs before the game ends, while phones still show the room.
    if (question === questions && dropCount) await dropPhones(phones.slice(0, dropCount));
    stageId = await changeScene('stage.advance', stageId);
  }
  await Promise.all(phones.map(device => device.until(view => view.status === 'FINISHED', 15000).catch(() => undefined)));
  return { roomCode, phones: phones.length };
}

// ---------- --game mix: every scene in order, as people play it ----------
let labelOf = () => null;
// The game night: the mixed game, every minigame (minigames.mjs), or the one after the other.
function gameNight(title) {
  const mixed = mixedGame({ title, seconds: 60 }); const night = JSON.parse(mixed.text);
  const labels = [...minigameLabels, ...boardLabels];
  const labelOf = prompt => labels.find(([start]) => typeof prompt === 'string' && prompt.startsWith(start))?.[1] ?? mixed.labelOf(prompt);
  if (options.game === 'mix') night.scenes = [...night.scenes, ...boardScenes()];
  else if (options.game === 'board') night.scenes = boardScenes();
  else { const games = minigameScenes(60, { phones: phoneCount, ...(options.game === 'minigames' ? { skip: [] } : {}) }); night.scenes = options.game === 'all' ? [...night.scenes, ...boardScenes(), ...games] : games; }
  return { text: JSON.stringify(night), labelOf };
}
// What minigames.mjs needs to play a round as the app does.
const gameHelpers = { command: (device, body, extra) => command(device, body, extra), sleep, base, origin, note: (label, code) => { if (measuring) count(stats.gameNotes, `${label} ${code}`); } };
const labelFor = view => view?.stage ? labelOf(view.stage.prompt) ?? view.stage.kind : 'end';
const pick = list => list[Math.floor(Math.random() * list.length)];
// What a phone answers on the scene it shows, as a player would (null: nothing for this phone to answer there).
function answerFor(device) {
  const stage = device.view?.stage; if (!stage || stage.status !== 'ACTIVE') return null;
  const me = device.snapshot?.selfPlayerId; const others = (device.snapshot?.players ?? []).filter(player => player.id !== me);
  if (stage.kind === 'vote') { const options = (stage.ballot ?? []).filter(entry => !entry.own); return options.length ? { kind: 'vote', submissionId: pick(options).submissionId } : null; }
  if (stage.kind === 'mostlikely') return others.length ? { kind: 'likely', playerId: pick(others).id } : null;
  if (stage.kind === 'whowrote') { const card = stage.whoWrote; const names = (card?.candidates ?? []).filter(id => id !== me); return card && !card.own && names.length ? { kind: 'author', playerId: pick(names) } : null; }
  if (stage.kind === 'aboutplayer') { const card = stage.aboutPlayer; return card && !card.own ? { kind: 'pick', index: Math.floor(Math.random() * card.options.length) } : null; }
  // A minigame is played from its start (after the countdown): `at` is when its result goes, `taps` a tap race's live counts.
  if (stage.kind === 'minigame' && stage.minigame?.startsAt) {
    // The mixed game's own three (client.mjs); every other one is played by minigames.mjs.
    if (!/^Mixed (tap race|coin|map):/.test(stage.prompt ?? '')) return { play: true };
    const start = Date.parse(stage.minigame.startsAt); const game = stage.minigame.game;
    if (game === 'tap-race') return { minigame: { at: start + stage.minigame.settings.seconds * 1000, taps: start, value: { kind: 'minigame', value: 0 } } };
    if (game === 'heads-or-tails') return { minigame: { at: start + 300 + Math.random() * 4000, value: { kind: 'minigame', value: Math.round(Math.random()) } } };
    if (game === 'where-in-the-world') return { minigame: { at: start + 2000 + Math.random() * 8000, value: { kind: 'minigame', value: 0, pin: { lat: 40 + Math.random() * 15, lon: -5 + Math.random() * 20 } } } };
    return null;
  }
  const input = stage.kind === 'collect' ? stage.input : null;
  if (input?.kind === 'media') return { kind: 'media', upload: true };
  if (input?.kind === 'drawing') return { kind: 'drawing', upload: true };
  if (input?.kind === 'choice') return { kind: 'choice', choiceKey: pick(input.options).key };
  if (input?.kind === 'number') { const step = input.step ?? 1; return { kind: 'number', value: input.min + step * Math.floor(Math.random() * (Math.floor((input.max - input.min) / step) + 1)) }; }
  if (input?.kind === 'text') return { kind: 'text', text: `Load test answer from ${device.name}` };
  if (input?.kind === 'order' && input.items?.length) return { kind: 'order', keys: input.items.map(item => item.key).sort(() => Math.random() - 0.5) };
  return null;
}
// A photo as the app sends it (redrawn on the phone at 1600 px, JPEG quality 0.85: about 350 KB), and a drawing of
// 30 strokes. Only the first bytes of a picture are checked by the server, so the rest can be any bytes.
const PHOTO = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]), Buffer.from(Array.from({ length: 350 * 1024 }, () => Math.floor(Math.random() * 256))), Buffer.from([0xff, 0xd9])]);
// The small copy the app makes of it (480 px, about 40 KB).
const SMALL_PHOTO = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(40 * 1024 - 4, 0x5a)]);
const DRAWING = { v: 1, strokes: Array.from({ length: 30 }, (_, index) => ({ c: index % 10, w: 6, p: Array.from({ length: 80 }, (_, at) => (at * 7 + index * 13) % 1000) })) };
// A photo sent at a phone's speed: the server holds its upload slot until the last byte is in.
const paced = bytes => {
  if (!uploadMbps) return { body: bytes };
  const chunk = 16 * 1024; const chunkMs = chunk * 8 / (uploadMbps * 1000); let at = 0;
  return { duplex: 'half', body: new ReadableStream({ async pull(controller) {
    if (at >= bytes.length) { controller.close(); return; }
    await sleep(chunkMs); controller.enqueue(bytes.subarray(at, at + chunk)); at += chunk;
  } }) };
};
async function sendFile(device, kind) {
  const sessionId = device.view.sessionId;
  for (let attempt = 0; ; attempt++) {
    const start = performance.now();
    const headers = { origin, 'x-party-request': '1', cookie: device.jar.header(), ...(device.address ? { 'cf-connecting-ip': device.address } : {}), 'content-type': kind === 'media' ? 'image/jpeg' : 'application/json' };
    const response = await fetch(`${base}/api/rooms/${sessionId}/${kind === 'media' ? 'assets' : 'drawings'}`, { method: 'POST', headers, ...(kind === 'media' ? paced(PHOTO) : { body: JSON.stringify({ purpose: 'answer', drawing: DRAWING }) }), signal: AbortSignal.timeout(115_000) });
    const reply = await response.json().catch(() => ({ ok: false, error: { code: `HTTP_${response.status}` } }));
    if (reply.ok) {
      stats.upload.push(performance.now() - start); count(stats.uploadCodes, 'ok');
      // As the app: the photo's small copy for the vote's tiles, sent after it.
      if (kind === 'media') await fetch(`${base}/api/rooms/${sessionId}/assets/${reply.data.assetId}/small`, { method: 'POST', headers: { ...headers, 'content-type': 'image/jpeg' }, body: SMALL_PHOTO, signal: AbortSignal.timeout(60_000) })
        .then(response => count(stats.uploadCodes, response.ok ? 'small ok' : `small HTTP_${response.status}`), error => count(stats.uploadCodes, `small ${error.message}`));
      return reply.data.assetId;
    }
    const code = reply.error?.code ?? 'INVALID_REPLY'; count(stats.uploadCodes, code);
    // The app shows "busy" and the player taps again a moment later.
    if (code === 'RATE_LIMITED' && attempt < 5) { stats.uploadRetries++; await sleep(1500 + Math.random() * 1500); continue; }
    throw new Error(code);
  }
}
// A minigame as a phone plays it. A tap race: the count goes to the server every 250 ms while it grows (use-room's
// minigame.taps), and the result when time is up (every phone at about the same moment). Other games: the result at `at`.
async function playMinigame(device, stageRunId, { at, taps, value }) {
  if (taps !== undefined) {
    await sleep(Math.max(0, taps - Date.now())); let count = 0;
    while (Date.now() < at - 50) { count += 3 + Math.floor(Math.random() * 4); device.socket.emit('minigame.taps', { stageRunId, count }); stats.liveTaps++; await sleep(250); }
    value = { ...value, value: count };
  }
  // A phone's own little delay: the network and its clock.
  await sleep(Math.max(0, at - Date.now()) + Math.random() * 150);
  return value;
}
// Loading the pictures of a vote as the screens do: every entry on the host's and the shared screen, the first six on a phone (the rest load as it scrolls).
async function lookAtPictures(host, phones, screens) {
  const ballot = (await host.until(view => Boolean(view.stage), 5000).catch(() => null))?.stage?.ballot ?? [];
  const files = ballot.filter(entry => entry.content.kind !== 'text').map(entry => entry.content.assetId);
  const kinds = new Map(ballot.map(entry => [entry.content.assetId, entry.content.kind]));
  if (!files.length) return;
  const load = async (device, assetId) => {
    const start = performance.now();
    try {
      // As the app's vote tiles (vote.tsx): a photo's small copy; a drawing as it is.
      const response = await fetch(`${base}/api/rooms/${device.view.sessionId}/assets/${assetId}${kinds.get(assetId) === 'media' ? '?size=small' : ''}`, { headers: { origin, cookie: device.jar.header(), ...(device.address ? { 'cf-connecting-ip': device.address } : {}) }, signal: AbortSignal.timeout(30_000) });
      const bytes = (await response.arrayBuffer()).byteLength;
      if (!response.ok) { count(stats.pictureCodes, `HTTP_${response.status}`); return; }
      stats.pictures.push(performance.now() - start); stats.pictureBytes += bytes; count(stats.pictureCodes, 'ok');
    } catch (error) { count(stats.pictureCodes, error.name === 'TimeoutError' ? 'TIMEOUT' : `${error.message}${error.cause?.code ? ` ${error.cause.code}` : ''}`); }
  };
  // A browser loads six at a time from one server.
  const browse = async (device, list) => { for (let at = 0; at < list.length; at += 6) await Promise.all(list.slice(at, at + 6).map(assetId => load(device, assetId))); };
  await Promise.all([...screens.map(device => browse(device, files)), ...phones.map(device => browse(device, files.slice(0, 6)))]);
}
async function playMixed(firstStageId, { host, display, phones, changeScene, hostPress, setBurst }) {
  const screens = [host, display];
  let stageId = firstStageId; let dropped = false;
  for (let scene = 1; stageId && !stopping && scene <= 200; scene++) {
    const label = labelFor(host.view); const table = sceneStats(label); table.scenes++; stats.scene = label;
    if (scene > 1 && stats.nextToAllShown.length) table.next.push(stats.nextToAllShown.at(-1));
    log(`Scene ${scene}: ${label}`);
    // Pick teams: the host shuffles everyone into the teams and confirms them (captains are picked at random).
    if (host.view.stage?.kind === 'teams') {
      await hostPress('teams.shuffle', { stageRunId: stageId }).catch(() => undefined); await host.fresh();
      await hostPress('teams.confirm', { stageRunId: stageId }).catch(() => undefined); await host.fresh();
    }
    // A team round with captains: only the captains answer, for their team.
    const captains = new Set([...(host.view.teamStandings ?? []), ...(host.view.stage?.teams?.teams ?? [])].map(team => team.captainId).filter(Boolean));
    const answering = label.includes('captains') ? phones.filter(device => captains.has(device.snapshot?.selfPlayerId)) : phones;
    // Jeopardy: the host plays the board through with the phones, and it ends by itself.
    if (host.view.stage?.kind === 'quizboard') { setBurst(true); await playBoard(host, phones, stageId, gameHelpers, stats).catch(error => count(table.codes, `board ${error.message}`)); setBurst(false); }
    // A minigame is answered once it plays (after its countdown has a start time).
    const playing = view => view.stage?.id === stageId && (view.stage.kind !== 'minigame' || Boolean(view.stage.minigame?.startsAt));
    await Promise.all(answering.map(device => device.until(playing, 20000).catch(() => undefined)));
    const values = answering.map(device => [device, answerFor(device)]).filter(([, value]) => value);
    // A vote on pictures or drawings: the shared screen and the host load every entry, each phone the first screenful.
    const looking = lookAtPictures(host, phones, screens);
    if (values.length) {
      setBurst(true);
      // The host presses what a minigame needs (Draw together, Undercover) while the phones play.
      const hosting = host.view.stage?.kind === 'minigame' ? driveHost(host, host.view.stage, gameHelpers).catch(error => count(table.codes, `host ${error.message}`)) : Promise.resolve();
      // +10 s while answers come in, except in a minigame (it moves Draw together's step clock).
      const addTime = host.view.stage?.deadlineAt && host.view.stage.kind !== 'minigame' ? sleep(burstMs / 2).then(() => hostPress('stage.timer', { stageRunId: stageId, change: { kind: 'add', ms: 10_000 } }).catch(() => undefined)) : Promise.resolve();
      await Promise.all(values.map(async ([device, chosen]) => { let value = chosen;
        if (value.play) { value = await playGame(device, device.view.stage, gameHelpers).catch(error => { count(table.codes, `play ${error.message}`); return null; }); if (!value) return; }
        else if (value.minigame) value = await playMinigame(device, stageId, value.minigame);
        else await sleep(Math.random() * burstMs);
        // A picture or a drawing is sent first, as the app does; the answer then names it.
        if (value.upload) { const assetId = await sendFile(device, value.kind).catch(error => { count(table.codes, `upload ${error.message}`); return null; }); if (!assetId) return; value = value.kind === 'media' ? { kind: 'media', assetId } : { kind: 'drawing', assetId }; }
        const start = performance.now();
        try { await command(device, { type: 'submission.submit', stageRunId: stageId, value }); const ms = performance.now() - start; stats.answer.push(ms); table.answer.push(ms); count(stats.answerCodes, 'ok'); count(table.codes, 'ok'); }
        catch (error) { count(stats.answerCodes, error.message); count(table.codes, error.message); }
      }));
      await addTime; await hosting; setBurst(false);
    }
    await looking;
    await sleep(300);
    // A minigame ends by its own clock (the server's timer closes it); Close is not offered while it plays.
    if (host.view.stage?.kind === 'minigame') {
      const end = Date.parse(host.view.stage.deadlineAt ?? '') || Date.now();
      await host.until(view => view.stage?.id !== stageId || view.stage.status !== 'ACTIVE', Math.max(0, end - Date.now()) + 8000).catch(() => undefined);
    }
    await host.fresh();
    if (host.view.stage?.id === stageId && host.view.stage.status === 'ACTIVE' && values.length) await hostPress('stage.close', { stageRunId: stageId }).catch(() => undefined);
    await host.fresh();
    if (values.length) await hostPress('stage.reveal', { stageRunId: stageId }).catch(() => undefined);
    await sleep(500);
    // Wi-Fi drops once, on the scoreboard, while the phones still show the room.
    if (label === 'scoreboard' && dropCount && !dropped) { dropped = true; await dropPhones(phones.slice(0, dropCount)); }
    stageId = await changeScene('stage.advance', stageId);
  }
  await Promise.all(phones.map(device => device.until(view => view.status === 'FINISHED', 15000).catch(() => undefined)));
}

// Wi-Fi drops on several phones at once: their connections close, they come back by themselves (the app's
// reconnection settings) and read the room. Timed from the drop until connected, and until the room is read again.
async function dropPhones(devices) {
  log(`Dropping ${devices.length} phones at once…`);
  const droppedAt = performance.now();
  await Promise.all(devices.map(async device => {
    device.socket.io.engine.close();
    try {
      await new Promise((resolve, reject) => { const timer = setTimeout(() => reject(new Error('STUCK')), 30000); device.socket.once('connect', () => { clearTimeout(timer); resolve(); }); });
      stats.reconnect.push(device.connectedAt - droppedAt);
      // The first room read after the connection is back.
      const limit = performance.now() + 30000;
      while (device.syncedAt < device.connectedAt) { if (performance.now() > limit) throw new Error('STUCK'); await sleep(10); }
      stats.reconnectSynced.push(device.syncedAt - droppedAt);
    } catch { stats.reconnectFailed++; }
  }));
}

async function clean() {
  for (const device of cleanup.screens) device.stop();
  if (cleanup.sessionId) await request(base, `/api/host/rooms/${cleanup.sessionId}/close`, { body: {}, jar: owner, origin }).catch(error => log(`Could not close the test room (${error.message}); close it from the host menu.`));
  if (cleanup.gameId) await request(base, `/api/host/games/${cleanup.gameId}/archive`, { body: {}, jar: owner, origin }).catch(error => log(`Could not remove the imported quiz (${error.message}); remove it from Your games.`));
}

// ---------- Main ----------
const startedAt = new Date(); let outcome; let failure = null;
try { outcome = await run(); }
catch (error) { failure = error.message; }
finally { await clean(); }

const answerErrors = Object.entries(stats.answerCodes).filter(([code]) => code !== 'ok');
const result = {
  checkedAt: startedAt.toISOString(), target: base, origin, client: { hostname: os.hostname(), arch: os.arch(), cores: os.cpus().length, node: process.version },
  options: { game: options.game, phones: phoneCount, questions, burstMs, drop: dropCount, oneAddress: options['one-address'], uploadMbps, transports: options.polling ? 'polling+websocket' : 'websocket+polling', phoneReadDelayMs: [phoneDelay.min, phoneDelay.min + phoneDelay.range] },
  room: outcome?.roomCode ?? null, joined: outcome?.phones ?? stats.join.length, failure,
  joinMs: spread(stats.join),
  answerMs: spread(stats.answer), answerFailures: Object.fromEntries(answerErrors),
  hostCommandMs: spread(stats.hostCommand), hostDuringAnswersMs: spread(stats.hostDuringBurst), hostFailures: stats.hostCodes, revisionConflictsRetried: stats.conflicts,
  sceneChange: { nextToPhoneMs: spread(stats.nextToShown), nextToAllPhonesMs: spread(stats.nextToAllShown), noticeToSyncedMs: spread(stats.noticeToShown), phonesThatMissedIt: stats.sceneMissing },
  syncMs: Object.fromEntries(Object.entries(stats.sync).map(([role, values]) => [role, spread(values)])),
  syncKb: Object.fromEntries(Object.entries(stats.syncBytes).map(([role, values]) => [role, spread(values, value => Math.round(value / 102.4) / 10)])), syncFailures: stats.syncCodes, progressNotices: stats.progress ?? 0, ownProgressNotices: stats.ownProgress ?? 0, ownAnswers: stats.ownAnswers ?? 0, playNotices: stats.play,
  heartbeatMs: spread(stats.heartbeat),
  reconnect: { dropped: dropCount, connectedMs: spread(stats.reconnect), syncedMs: spread(stats.reconnectSynced), failed: stats.reconnectFailed },
  otherErrors: stats.errors,
  uploadMs: spread(stats.upload), uploadCodes: stats.uploadCodes, uploadRetries: stats.uploadRetries,
  liveTaps: stats.liveTaps, raceBars: stats.raceBars, gameNotes: stats.gameNotes,
  board: { buzzMs: spread(stats.board.buzz), answerMs: spread(stats.board.answer), seenOpenMs: spread(stats.board.seenOpen), questions: stats.board.questions, firstWon: stats.board.firstWon, overtakenByMs: stats.board.overtaken },
  pictureMs: spread(stats.pictures), pictureMb: Math.round(stats.pictureBytes / 1024 / 102.4) / 10, pictureCodes: stats.pictureCodes,
  game: options.game,
  byScene: Object.fromEntries([...stats.scenes].map(([label, table]) => [label, { scenes: table.scenes, answerMs: spread(table.answer), answerCodes: table.codes, nextToAllPhonesMs: spread(table.next), phoneSyncMs: spread(table.sync), phoneSyncFailed: table.syncFailed }])),
};

if (options.json) console.log(JSON.stringify(result, null, 2));
else {
  const row = (label, value, note = '') => console.log(`${label.padEnd(38)} ${String(value).padEnd(22)} ${note}`);
  const ms = s => s.count ? `${s.p50} / ${s.p95} / ${s.max}` : '–';
  const kb = s => s.count ? `${s.p50} / ${s.p95} / ${s.max}` : '–';
  const codes = table => Object.entries(table).map(([code, n]) => `${code} ×${n}`).join(', ') || 'none';
  console.log(`\nGame night against ${base}: ${result.joined}/${phoneCount} phones, ${mix ? 'a mixed game night' : `${questions} questions`}, burst ${burstMs} ms`);
  console.log(`Measured from ${result.client.hostname}; times include the network between it and the server.\n`);
  console.log(`${'What'.padEnd(38)} ${'p50 / p95 / max'.padEnd(22)} Notes`);
  row('Joining (join + connect) ms', ms(result.joinMs), `${result.joinMs.count} phones`);
  row('Answer confirmed ms', ms(result.answerMs), `${result.answerMs.count} ok; failures: ${codes(result.answerFailures)}`);
  row('Host command ms (all)', ms(result.hostCommandMs), `failures: ${codes(result.hostFailures)}`);
  row('Host command during answers ms', ms(result.hostDuringAnswersMs), `${result.revisionConflictsRetried} revision conflicts re-sent`);
  row('Next → a phone shows it ms', ms(result.sceneChange.nextToPhoneMs), `${result.sceneChange.phonesThatMissedIt} times a phone never showed it`);
  row('Next → every phone shows it ms', ms(result.sceneChange.nextToAllPhonesMs), `per scene change`);
  row('Change notice → synced ms', ms(result.sceneChange.noticeToSyncedMs), `includes the phone's ${phoneDelay.min}–${phoneDelay.min + phoneDelay.range} ms wait`);
  for (const role of ['player', 'host', 'display']) row(`room.sync ${role} ms`, ms(result.syncMs[role]), `size KB ${kb(result.syncKb[role])}`);
  row('room.sync failures', codes(result.syncFailures));
  row('Answers told as a count only', String(result.progressNotices), 'phones that put somebody else\'s answer into their view without reading the room');
  row('Own answers told back', String(result.ownProgressNotices), 'phones that put their own answer into their view without reading the room');
  row('Answers confirmed from memory', String(result.ownAnswers), 'written behind them, with the room\'s other answers (server game/answer-desk.ts)');
  row('Play notices', `Draw together ${result.playNotices.together ?? 0} · step games ${result.playNotices.steps ?? 0} · quiz board ${result.playNotices.quizBoard ?? 0}`, 'a phone\'s own part of the round, no room read (server minigames/shared/notice.ts)');
  row('Heartbeat ms', ms(result.heartbeatMs));
  row(`Reconnect (${dropCount} dropped): connected ms`, ms(result.reconnect.connectedMs), `${result.reconnect.failed} did not come back`);
  row('Reconnect: room read ms', ms(result.reconnect.syncedMs), 'includes the 0.25–0.75 s reconnect wait');
  if (result.uploadMs.count || Object.keys(result.uploadCodes).length) row('Picture or drawing sent ms', ms(result.uploadMs), `${codes(result.uploadCodes)}; ${result.uploadRetries} tried again after "busy"`);
  if (result.pictureMs.count || Object.keys(result.pictureCodes).length) row('Picture loaded ms', ms(result.pictureMs), `${result.pictureMb} MB; ${codes(result.pictureCodes)}`);
  if (result.board.buzzMs.count || result.board.answerMs.count) {
    row('Jeopardy: Open → phone sees it ms', ms(result.board.seenOpenMs), 'until a phone may buzz or answer');
    row('Jeopardy: buzz confirmed ms', ms(result.board.buzzMs), `${result.board.firstWon} of ${result.board.questions} times the first tap answered${result.board.overtakenByMs.length ? `; otherwise it came ${result.board.overtakenByMs.join(', ')} ms after the first` : ''}`);
    if (result.board.answerMs.count) row('Jeopardy: everybody\'s answer confirmed ms', ms(result.board.answerMs), '');
  }
  if (result.liveTaps) row('Tap race: live counts sent', String(result.liveTaps), `${result.raceBars} race-bar updates received on all screens`);
  if (Object.keys(result.gameNotes).length) row('Minigames: moves, live events', Object.values(result.gameNotes).reduce((a, b) => a + b, 0).toString(), Object.entries(result.gameNotes).map(([key, n]) => `${key} ×${n}`).join(', '));
  if (Object.keys(result.otherErrors).length) row('Other errors', codes(result.otherErrors));
  if (mix) {
    console.log(`\n${'By scene'.padEnd(38)} ${'answer p50 / p95 / max'.padEnd(22)} Next → every phone p50 / max; answers; phone room reads p95, failed`);
    for (const [label, table] of Object.entries(result.byScene)) {
      const next = table.nextToAllPhonesMs.count ? `${table.nextToAllPhonesMs.p50} / ${table.nextToAllPhonesMs.max}` : '–';
      const reads = table.phoneSyncMs.count ? `; reads ${table.phoneSyncMs.p95} ms${table.phoneSyncFailed ? `, ${table.phoneSyncFailed} failed` : ''}` : '';
      row(`${label}${table.scenes > 1 ? ` (${table.scenes})` : ''}`, ms(table.answerMs), `${next}; ${codes(table.answerCodes) === 'none' ? 'no answers' : codes(table.answerCodes)}${reads}`);
    }
  }
  if (failure) console.log(`\nThe run stopped early: ${failure}`);
}
process.exitCode = failure ? 1 : 0;
