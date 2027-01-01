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
