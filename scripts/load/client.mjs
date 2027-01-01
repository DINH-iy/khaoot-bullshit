// What the load tests share: talking to the server the way the web app does (HTTP with the app's origin and
// x-party-request headers, Socket.IO with the room cookie), retrying only what a real phone would retry,
// and the quiz the simulated rooms play. Used by scripts/ops/load.mjs and scripts/load/room-load.mjs.
import { io } from 'socket.io-client';

export const sleep = ms => new Promise(done => setTimeout(done, ms));
export const percentile = (values, p) => { if (!values.length) return null; const sorted = [...values].sort((a, b) => a - b); return sorted[Math.min(sorted.length - 1, Math.ceil(p / 100 * sorted.length) - 1)]; };
export const spread = (values, round = value => Math.round(value)) => {
  const pick = p => { const value = percentile(values, p); return value === null ? null : round(value); };
  return { count: values.length, p50: pick(50), p95: pick(95), max: pick(100) };
};

/** A browser's cookies for one origin: name=value pairs, updated from every Set-Cookie. */
export function cookieJar() {
  const cookies = new Map();
  return {
    take(response) { for (const line of response.headers.getSetCookie()) { const [pair] = line.split(';'); const at = pair.indexOf('='); if (at > 0) cookies.set(pair.slice(0, at).trim(), pair.slice(at + 1)); } },
    header() { return [...cookies].map(([name, value]) => `${name}=${value}`).join('; '); },
  };
}

/**
 * One HTTP call as the web app makes it. A RATE_LIMITED refusal is retried with a growing wait (a real phone's
 * user would tap again); every other refusal throws its error code. `address` is sent as CF-Connecting-IP: a server
 * behind a local Cloudflare tunnel with TRUST_CLOUDFLARE_LOCAL=true then counts each simulated phone on its own, as it
 * does real phones; any other server ignores it.
 */
export async function request(base, path, { method = 'POST', body, origin = new URL(base).origin, address, jar, cookie, retries = 8, timeoutMs = 10000 } = {}) {
  for (let attempt = 0; ; attempt++) {
    const headers = { origin, 'x-party-request': '1', ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...(address ? { 'cf-connecting-ip': address } : {}) };
    const sent = jar?.header() || cookie; if (sent) headers.cookie = sent;
    const response = await fetch(base + path, { method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(timeoutMs) });
    jar?.take(response);
    let reply; try { reply = await response.json(); } catch { throw new Error(`HTTP_${response.status}`); }
    if (reply.ok) return { data: reply.data, cookie: response.headers.getSetCookie().map(value => value.split(';')[0]).join('; ') };
    if (reply.error?.code !== 'RATE_LIMITED' || attempt >= retries) throw new Error(reply.error?.code ?? `HTTP_${response.status}`);
    await sleep(Math.min(8000, 500 * 2 ** attempt));
  }
}

/**
 * A room connection. `reconnect: true` is the web app's own setup (use-room.ts: automatic reconnection, 0.5–5 s
 * apart, 8 s connect timeout, polling first and then WebSocket unless `transports` says otherwise; with `transports`, the next is tried when one fails).
 */
export async function connectRoom(base, sessionId, { cookie, display = false, origin = new URL(base).origin, address, transports, reconnect = false, retries = 6 } = {}) {
  for (let attempt = 0; ; attempt++) {
    const socket = io(base, { autoConnect: false, forceNew: true, auth: { sessionId, ...(display ? { display: true } : {}) },
      extraHeaders: { Origin: origin, ...(cookie ? { Cookie: cookie } : {}), ...(address ? { 'cf-connecting-ip': address } : {}) }, ...(transports ? { transports, tryAllTransports: true } : {}), timeout: 8000,
      ...(reconnect ? { reconnectionAttempts: Infinity, reconnectionDelay: 500, reconnectionDelayMax: 5000 } : { reconnection: false }) });
    try { await new Promise((resolve, reject) => { socket.once('connect', resolve); socket.once('connect_error', reject); socket.connect(); }); socket.off('connect_error'); return socket; }
    catch (error) { socket.disconnect(); if (error.data?.code !== 'RATE_LIMITED' || attempt >= retries) throw new Error(error.data?.code ?? 'CONNECT_FAILED'); await sleep(Math.min(8000, 500 * 2 ** attempt)); }
  }
}

/** An acknowledged socket event, as the web app sends it (5 s to answer). Rejects with the server's error code or TIMEOUT. */
export function emit(socket, event, data, timeoutMs = 5000) {
  return emitReply(socket, event, data, timeoutMs).then(({ reply }) => reply.data);
}
/** The same, with the whole reply (for its size) and how long it took. */
export function emitReply(socket, event, data, timeoutMs = 5000) {
  const start = performance.now();
  return new Promise((resolve, reject) => socket.timeout(timeoutMs).emit(event, data, (error, reply) => {
    const ms = performance.now() - start;
    if (error) reject(Object.assign(new Error('TIMEOUT'), { ms }));
    else if (!reply?.ok) reject(Object.assign(new Error(reply?.error?.code ?? 'INVALID_REPLY'), { ms }));
    else resolve({ reply, ms });
  }));
}

/**
 * The quiz the simulated rooms play: `questions` choice questions (options a–d, a is right). `textEvery`: every
 * n-th question asks for a written answer instead. `durationMs`: each question's clock (null: no clock).
 */
export function quizDefinition({ questions, textEvery = 0, durationMs = null, title = 'Load test quiz' }) {
  const kinds = Array.from({ length: questions }, (_, i) => (textEvery && i % textEvery === textEvery - 1 ? 'text' : 'choice'));
  const definition = {
    formatVersion: 1, title, startNodeKey: 'q1',
    nodes: kinds.map((kind, i) => ({ key: `q${i + 1}`, stages: [kind === 'choice'
      ? { key: 'answer', kind: 'collect', prompt: `Load test question ${i + 1}`, durationMs,
        input: { kind: 'choice', options: ['a', 'b', 'c', 'd'].map(key => ({ key, label: `Option ${key.toUpperCase()}` })) },
        scoring: { kind: 'correct-choice', correctChoiceKey: 'a', awardMilli: '10000' } }
      : { key: 'answer', kind: 'collect', prompt: `Load test excuse ${i + 1}`, durationMs, input: { kind: 'text', maxLength: 240 }, scoring: { kind: 'none' } }] })),
    edges: kinds.slice(1).map((_, i) => ({ key: `e${i + 1}`, from: `q${i + 1}`, to: `q${i + 2}` })),
  };
  return { definition, kindOf: nodeKey => kinds[Number(nodeKey.slice(1)) - 1] };
}

/**
 * A game night with the scene types that work differently on the server, in the app's own import format
 * (docs/guides/importing-games.md): a round intro, a quiz, a poll, a number guess, an order question, a writing round
 * and a vote on it, a photo upload and a drawing round with a vote on each, another writing round and Who wrote this? on it, Most likely to…, a team quiz where only the captains answer, a scoreboard and a
 * quiz with points by speed. `labelOf(prompt)`: the scene type a screen's question belongs to, for the report.
 */
export function mixedGame({ title = 'Load test game night', seconds = 60 } = {}) {
  const scenes = [
    { id: 'intro', type: 'round', name: 'Round 1', title: 'Load test round' },
    { id: 'quiz', type: 'quiz', question: 'Mixed quiz: which planet is largest?', answers: ['Jupiter', 'Mars', 'Venus', 'Earth'], correct: 'Jupiter', seconds },
    { id: 'poll', type: 'poll', question: 'Mixed poll: pizza or pasta?', answers: ['Pizza', 'Pasta', 'Both'], seconds },
    { id: 'number', type: 'number', question: 'Mixed number: in which year did people land on the moon?', answer: 1969, min: 1900, max: 2025, seconds },
    { id: 'order', type: 'order', question: 'Mixed order: smallest to largest', items: ['Mouse', 'Cat', 'Horse', 'Whale'], seconds },
    { id: 'excuse', type: 'writing', question: 'Mixed writing: your best excuse for being late', seconds },
    { id: 'vote', type: 'vote', question: 'Mixed vote: the best excuse', votesOn: 'excuse', pointsPerVote: 5, seconds },
    { id: 'photo', type: 'upload', question: 'Mixed upload: your best photo', accept: ['pictures'], seconds },
    { id: 'photo-vote', type: 'vote', question: 'Mixed photo vote: the best photo', votesOn: 'photo', pointsPerVote: 5, seconds },
    { id: 'doodle', type: 'drawing', question: 'Mixed drawing: draw a cat', seconds },
    { id: 'doodle-vote', type: 'vote', question: 'Mixed drawing vote: the best cat', votesOn: 'doodle', pointsPerVote: 5, seconds },
    { id: 'holiday', type: 'writing', question: 'Mixed writing: your dream holiday', seconds },
    { id: 'who', type: 'who-wrote-this', from: ['holiday'], seconds },
    { id: 'likely', type: 'most-likely-to', statements: ['Mixed likely: forget their keys', 'Mixed likely: win this game'], seconds },
    { id: 'teams', type: 'pick-teams', title: 'Mixed teams', teams: 2, captains: true, follow: true },
    { id: 'team-quiz', type: 'quiz', question: 'Mixed team quiz: which is the longest river?', answers: ['Nile', 'Amazon', 'Danube'], correct: 'Nile', seconds },
    { id: 'alone', type: 'end-teams' },
    { id: 'scores', type: 'scoreboard', title: 'Mixed scores', show: 'players' },
    { id: 'speed', type: 'quiz', question: 'Mixed speed quiz: 7 × 8?', answers: ['56', '54', '64'], correct: '56', places: [10, 6, 3], seconds },
    // Minigames: a tap race (live tap counts 4 times a second, then every result at the same moment), a coin and a map pin.
    { id: 'taps', type: 'minigame', game: 'tap-race', ready: false, question: 'Mixed tap race: tap as fast as you can!', settings: { seconds: 10 }, points: [10, 6, 3], seconds: 30 },
    { id: 'coin', type: 'minigame', game: 'heads-or-tails', ready: false, question: 'Mixed coin: heads or tails?', points: [10], seconds: 20 },
    { id: 'map', type: 'minigame', game: 'where-in-the-world', ready: false, question: 'Mixed map: where is Paris?', seconds: 30, settings: { answer: { kind: 'spot', at: { lat: 48.8566, lon: 2.3522 }, name: 'Paris, France' }, clue: 'name' }, scoring: { kind: 'halve', distance: 1500, points: 10 } },
  ];
  const labels = [['Mixed quiz', 'quiz'], ['Mixed poll', 'poll'], ['Mixed number', 'number'], ['Mixed order', 'order'], ['Mixed writing', 'writing'],
    ['Mixed upload', 'photo upload'], ['Mixed photo vote', 'photo vote'], ['Mixed drawing vote', 'drawing vote'], ['Mixed drawing', 'drawing'], ['Mixed vote', 'vote'], ['Mixed likely', 'most likely'], ['Mixed tap race', 'tap race'], ['Mixed coin', 'heads or tails'], ['Mixed map', 'where in the world'], ['Mixed team quiz', 'team quiz (captains)'], ['Mixed speed quiz', 'speed quiz']];
  const labelOf = prompt => labels.find(([start]) => typeof prompt === 'string' && prompt.startsWith(start))?.[1] ?? null;
  return { text: JSON.stringify({ title, scenes }), labelOf };
}
