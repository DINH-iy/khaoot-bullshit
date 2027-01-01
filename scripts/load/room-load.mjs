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

const { values: options } = parseArgs({ options: {
  url: { type: 'string', default: 'http://127.0.0.1:4173' },
  origin: { type: 'string' }, // The server's PUBLIC_ORIGIN, when --url is another address of it (the Pi's local port behind a tunnel).
  'owner-token': { type: 'string' },
  phones: { type: 'string', default: '40' },
  questions: { type: 'string', default: '3' },
  game: { type: 'string', default: 'mix' },
  'burst-ms': { type: 'string', default: '1500' },
  drop: { type: 'string', default: '10' },
  polling: { type: 'boolean', default: false }, // Start with polling and upgrade (the web app before 1 Jan 2027); the app now starts on a WebSocket.
  json: { type: 'boolean', default: false },
  help: { type: 'boolean', default: false },
} });
if (options.help) {
  console.log('npm run load:room -- [--url http://127.0.0.1:4173] [--origin https://party.example] [--owner-token …] [--phones 40] [--questions 3] [--burst-ms 1500] [--game mix|quiz] [--drop 10] [--polling] [--json]');
  process.exit(0);
}
const num = (name, min, max) => { const value = Number(options[name]); if (!Number.isInteger(value) || value < min || value > max) throw new Error(`--${name} must be a whole number from ${min} to ${max}.`); return value; };
const phoneCount = num('phones', 1, 500); const questions = num('questions', 1, 50); const burstMs = num('burst-ms', 0, 60000); const dropCount = Math.min(num('drop', 0, 500), phoneCount);
if (!['mix', 'quiz'].includes(options.game)) throw new Error('--game must be mix (a game night with every kind of scene) or quiz (--questions choice questions).');
const mix = options.game === 'mix';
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
  join: [], answer: [], answerCodes: {}, hostCommand: [], hostDuringBurst: [], hostCodes: {}, conflicts: 0,
  noticeToShown: [], nextToAllShown: [], nextToShown: [], sceneMissing: 0,
  sync: { player: [], host: [], display: [] }, syncBytes: { player: [], host: [], display: [] }, syncCodes: {},
  heartbeat: [], reconnect: [], reconnectSynced: [], reconnectFailed: 0, errors: {},
  // --game mix: each kind of scene on its own (answers, how long Next took to reach every phone).
  scenes: new Map(),
};
const sceneStats = label => { if (!stats.scenes.has(label)) stats.scenes.set(label, { answer: [], codes: {}, next: [], scenes: 0 }); return stats.scenes.get(label); };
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
      if (measuring) { stats.sync[role].push(ms); stats.syncBytes[role].push(Buffer.byteLength(JSON.stringify(reply))); }
      failures = 0; clearTimeout(retry); self.syncedAt = performance.now(); lastSynced = Date.now();
      // Like the app: a read never takes the screen back to an older revision.
      if (!self.snapshot || reply.data.view.revision >= self.snapshot.view.revision) { self.snapshot = reply.data; self.view = reply.data.view; }
      const stageId = self.view.stage?.id; if (stageId && !self.shown.has(stageId)) self.shown.set(stageId, performance.now());
      for (const waiter of [...waiters]) waiter();
    } catch (error) {
      if (!self.stopped) { count(stats.syncCodes, error.message); clearTimeout(retry); retry = setTimeout(request, Math.min(3000, 500 * 2 ** Math.min(failures++, 3))); }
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
  // As use-room.ts: more time on an open question, the new end put into the view.
  socket.on('room.clock', input => {
    if (typeof input?.revision !== 'number' || !self.view || input.revision <= self.view.revision) return;
    if (input.revision !== self.view.revision + 1 || self.view.stage?.id !== input.stageRunId) { request(); return; }
    self.view = { ...self.view, revision: input.revision, stage: { ...self.view.stage, deadlineAt: input.deadlineAt, pausedRemainingMs: input.pausedRemainingMs } };
    for (const waiter of [...waiters]) waiter();
  });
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
async function command(device, body, { host = false } = {}) {
  let input = { formatVersion: 1, sessionId: device.view.sessionId, commandId: randomUUID(), ...body, ...(host ? { expectedRevision: device.view.revision } : {}) };
  for (let attempt = 0, conflicts = 0; ; attempt++) {
    try { const { reply } = await emitReply(device.socket, 'room.command', input); if (reply.data.revision > (device.view?.revision ?? -1)) void device.sync(); return reply.data; }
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
const phoneAddress = index => `10.77.${Math.floor(index / 250)}.${(index % 250) + 1}`;

async function run() {
  log(`Game-night load test against ${base} (origin ${origin}) from ${os.hostname()} (${os.arch()}, ${os.cpus().length} cores)`);
  log(`${phoneCount} phones, ${mix ? 'a mixed game night' : `${questions} questions`}, answers within ${burstMs} ms, ${dropCount} phones dropped, ${options.polling ? 'polling then WebSocket (the older app)' : 'WebSocket first, polling if blocked (like the app)'}, phones read ${phoneDelay.min}–${phoneDelay.min + phoneDelay.range} ms after a change`);
  // The owner signs in, imports the quiz and opens a practice room of it (the editor's Game preview).
  await http('/api/host/claim', { token: ownerToken }, { jar: owner });
  const gameId = randomUUID(); const title = `Load test ${new Date().toISOString().slice(0, 16)}`;
  const game = mix ? mixedGame({ title, seconds: 60 }) : { text: JSON.stringify(quizDefinition({ questions, durationMs: 60_000, title }).definition), labelOf: () => 'quiz' };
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
    const device = screen(name, role, socket, sessionId); cleanup.screens.push(device); return device;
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
      await hostPress(type === 'session.start' && press > 0 ? 'stage.advance' : type, type === 'session.start' && press === 0 ? {} : { stageRunId: host.view.stage.id }).catch(() => undefined);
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
  if (mix) { await playMixed(stageId, { host, phones, changeScene, hostPress, setBurst: open => { burstOpen = open; } }); return { roomCode, phones: phones.length }; }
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
  const input = stage.kind === 'collect' ? stage.input : null;
  if (input?.kind === 'choice') return { kind: 'choice', choiceKey: pick(input.options).key };
  if (input?.kind === 'number') { const step = input.step ?? 1; return { kind: 'number', value: input.min + step * Math.floor(Math.random() * (Math.floor((input.max - input.min) / step) + 1)) }; }
  if (input?.kind === 'text') return { kind: 'text', text: `Load test answer from ${device.name}` };
  if (input?.kind === 'order' && input.items?.length) return { kind: 'order', keys: input.items.map(item => item.key).sort(() => Math.random() - 0.5) };
  return null;
}
async function playMixed(firstStageId, { host, phones, changeScene, hostPress, setBurst }) {
  let stageId = firstStageId; let dropped = false;
  for (let scene = 1; stageId && !stopping && scene <= 40; scene++) {
    const label = labelFor(host.view); const table = sceneStats(label); table.scenes++;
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
    await Promise.all(answering.map(device => device.until(view => view.stage?.id === stageId, 5000).catch(() => undefined)));
    const values = answering.map(device => [device, answerFor(device)]).filter(([, value]) => value);
    if (values.length) {
      setBurst(true);
      const addTime = host.view.stage?.deadlineAt ? sleep(burstMs / 2).then(() => hostPress('stage.timer', { stageRunId: stageId, change: { kind: 'add', ms: 10_000 } }).catch(() => undefined)) : Promise.resolve();
      await Promise.all(values.map(async ([device, value]) => {
        await sleep(Math.random() * burstMs); const start = performance.now();
        try { await command(device, { type: 'submission.submit', stageRunId: stageId, value }); const ms = performance.now() - start; stats.answer.push(ms); table.answer.push(ms); count(stats.answerCodes, 'ok'); count(table.codes, 'ok'); }
        catch (error) { count(stats.answerCodes, error.message); count(table.codes, error.message); }
      }));
      await addTime; setBurst(false);
    }
    await sleep(300);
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
  options: { game: options.game, phones: phoneCount, questions, burstMs, drop: dropCount, transports: options.polling ? 'polling+websocket' : 'websocket+polling', phoneReadDelayMs: [phoneDelay.min, phoneDelay.min + phoneDelay.range] },
  room: outcome?.roomCode ?? null, joined: outcome?.phones ?? stats.join.length, failure,
  joinMs: spread(stats.join),
  answerMs: spread(stats.answer), answerFailures: Object.fromEntries(answerErrors),
  hostCommandMs: spread(stats.hostCommand), hostDuringAnswersMs: spread(stats.hostDuringBurst), hostFailures: stats.hostCodes, revisionConflictsRetried: stats.conflicts,
  sceneChange: { nextToPhoneMs: spread(stats.nextToShown), nextToAllPhonesMs: spread(stats.nextToAllShown), noticeToSyncedMs: spread(stats.noticeToShown), phonesThatMissedIt: stats.sceneMissing },
  syncMs: Object.fromEntries(Object.entries(stats.sync).map(([role, values]) => [role, spread(values)])),
  syncKb: Object.fromEntries(Object.entries(stats.syncBytes).map(([role, values]) => [role, spread(values, value => Math.round(value / 102.4) / 10)])), syncFailures: stats.syncCodes, progressNotices: stats.progress ?? 0, ownProgressNotices: stats.ownProgress ?? 0,
  heartbeatMs: spread(stats.heartbeat),
  reconnect: { dropped: dropCount, connectedMs: spread(stats.reconnect), syncedMs: spread(stats.reconnectSynced), failed: stats.reconnectFailed },
  otherErrors: stats.errors,
  game: options.game,
  byScene: Object.fromEntries([...stats.scenes].map(([label, table]) => [label, { scenes: table.scenes, answerMs: spread(table.answer), answerCodes: table.codes, nextToAllPhonesMs: spread(table.next) }])),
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
  row('Heartbeat ms', ms(result.heartbeatMs));
  row(`Reconnect (${dropCount} dropped): connected ms`, ms(result.reconnect.connectedMs), `${result.reconnect.failed} did not come back`);
  row('Reconnect: room read ms', ms(result.reconnect.syncedMs), 'includes the 0.25–0.75 s reconnect wait');
  if (Object.keys(result.otherErrors).length) row('Other errors', codes(result.otherErrors));
  if (mix) {
    console.log(`\n${'By scene'.padEnd(38)} ${'answer p50 / p95 / max'.padEnd(22)} Next → every phone p50 / max; answers`);
    for (const [label, table] of Object.entries(result.byScene)) {
      const next = table.nextToAllPhonesMs.count ? `${table.nextToAllPhonesMs.p50} / ${table.nextToAllPhonesMs.max}` : '–';
      row(`${label}${table.scenes > 1 ? ` (${table.scenes})` : ''}`, ms(table.answerMs), `${next}; ${codes(table.answerCodes) === 'none' ? 'no answers' : codes(table.answerCodes)}`);
    }
  }
  if (failure) console.log(`\nThe run stopped early: ${failure}`);
}
process.exitCode = failure ? 1 : 0;
