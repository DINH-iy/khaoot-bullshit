// Every minigame in the game-night load test (room-load.mjs --game mix): the scenes, in the app's own import format
// (docs/guides/importing-games.md), and how a phone plays each one, sending what the web app sends and when
// (apps/web/src/minigames/<game>/, apps/web/src/room/use-room.ts), within the server's checks (apps/server/src/minigames/,
// apps/server/src/game/commands.ts). A few games need the host to go on (driveHost).
//
// Helper interface (what the caller passes as `helpers`):
//   command(device, body)   sends a room.command as use-room.ts does (formatVersion, sessionId, commandId added; no
//                           expectedRevision) and resolves with the receipt, or rejects with the server's error code.
//   sleep(ms)               a promise that resolves after ms.
//   base, origin            the server's address and its PUBLIC_ORIGIN (for uploading drawings, as the app does).
//   note(label, code)       optional: counts an outcome for the report (extra commands, live events, uploads).
// A device is room-load.mjs's screen(): `.socket` (socket.io client), `.view` (the room view; its stage in `.view.stage`),
// `.snapshot` (selfPlayerId, players), `.jar.header()`, `.address`, `.until(check, ms)` (resolves with the view once
// check(view) is true, rejects STUCK after ms) and `.fresh()` (reads the room now).
//
// playMinigame(device, stage, helpers) plays the round on one phone from its start (it waits for the countdown) and
// resolves with the value to send as submission.submit, or null when the game is played by its own commands
// (step games, Pass the pencil's turns, Draw together, Undercover) and nothing is left to send.
// driveHost(host, stage, helpers) presses what the host must press while such a round runs; it resolves once the round
// needs nothing more from the host (at once for games that need nothing). Close and Reveal are left to the caller,
// after both have finished: Close on a running Draw together ends it.
import { BRICK_CONTROLS, CLAP_END_MS, GRAPH_SAMPLES, SPEED_RUN_COURSE, SPEED_RUN_FINISH, SPEED_RUN_START, brickControl, brickElapsed, clapBeats, raceOptions, startBrickRun, tickBrickRun } from '@party/contracts';

const pick = list => list[Math.floor(Math.random() * list.length)];
const between = (min, max) => min + Math.random() * (max - min);
const whole = (min, max) => Math.floor(between(min, max + 1));
const delay = ms => new Promise(done => setTimeout(done, Math.max(0, ms)));
const until = (time, sleep = delay) => sleep(time - Date.now());
const noteOf = helpers => (label, code) => helpers.note?.(label, code);

// Brick Rally on a small map of four bricks: a paddle that follows the ball clears it in 9–30 s about half the time,
// so both results are sent (a clear, and a field not cleared when time is up).
const BRICK_MAP = Array.from({ length: 24 }, (_, y) => y === 10 ? `${'.'.repeat(14)}####${'.'.repeat(14)}` : '.'.repeat(32));

/**
 * One scene per minigame, played by the phones alone apart from what driveHost does. Prompts start with "Mixed …"
 * (see minigameLabels). The team games come after their own Pick teams scene (teams of about five, drawn at random),
 * then the teams end. `phones`: how many phones play (for the number of teams). `skip`: games the caller has already
 * (by default the three in client.mjs mixedGame).
 */
export function minigameScenes(seconds = 30, { phones = 40, skip = ['tap-race', 'heads-or-tails', 'where-in-the-world'] } = {}) {
  const short = Math.min(30, seconds);
  const scene = (game, question, extra = {}) => ({ id: `mg-${game}`, type: 'minigame', game, question, ready: false, seconds: short, ...extra });
  const solo = [
    scene('reaction', 'Mixed reaction: tap at GO!', { settings: { minWaitMs: 1500, maxWaitMs: 4000 }, seconds: 15 }),
    scene('tap-race', 'Mixed taps: tap as fast as you can!', { settings: { seconds: 8 }, seconds: 20 }),
    scene('clap-beat', 'Mixed clap: clap on the beat', { seconds: 15 }),
    scene('stop-clock', 'Mixed stop clock: stop at 5 seconds', { settings: { targetMs: 5000, visibleMs: 2000 }, seconds: 15 }),
    scene('speed-run', 'Mixed speed run: reach the flag', { seconds: 20 }),
    scene('brick-rally', 'Mixed brick rally: clear the bricks', { settings: { map: BRICK_MAP }, seconds: 35 }),
    scene('perfect-circle', 'Mixed circle: draw a perfect circle', { settings: { seconds: 8 }, seconds: 15 }),
    scene('cut-the-line', 'Mixed cut: cut the line', { seconds: 15 }),
    scene('match-the-angle', 'Mixed angle: match the angle', { seconds: 15 }),
    scene('count-the-dots', 'Mixed dots: how many dots?', { settings: { viewSeconds: 3 }, seconds: 12 }),
    scene('draw-the-graph', 'Mixed graph: draw the rest of the graph', { seconds: 20 }),
    scene('heads-or-tails', 'Mixed heads or tails: pick a side', { points: [10], seconds: 15 }),
    scene('red-or-black-roulette', 'Mixed roulette: place your bets', { seconds: 20 }),
    scene('lucky-doors', 'Mixed doors: pick a door', { settings: { doorsMilli: ['0', '5000', '10000'] }, seconds: 15 }),
    scene('majority', 'Mixed majority: left or right?', { seconds: 15 }),
    scene('where-in-the-world', 'Mixed globe: where is Rome?', { settings: { answer: { kind: 'spot', at: { lat: 41.9028, lon: 12.4964 }, name: 'Rome, Italy' }, clue: 'name' }, scoring: { kind: 'halve', distance: 1500, points: 10 } }),
    scene('hangman', 'Mixed hangman: guess the word', { lives: 10, wordLanguage: 'en', seconds: 45 }),
    // Clues one after the other: about a second a player per round, a few rounds.
    scene('undercover', 'Mixed undercover: who has another word?', { undercovers: 1, mrWhite: true, turnSeconds: 10, voteSeconds: 15, wordLanguage: 'en', seconds: 300 }),
  ];
  const teams = Math.min(12, Math.max(2, Math.round(phones / 5)));
  const team = [
    // Pass the pencil: as many turns as the biggest team has players, 5 s each, then 10 s to vote.
    scene('relay-drawing', 'Mixed pencil: draw a dragon together', { settings: { secondsPerTurn: 5, voteSeconds: 10 }, seconds: 90 }),
    // Draw together: one still scene of 15 s, 20 s to guess each team's drawing; the teams that drew decide.
    { id: 'mg-draw-together', type: 'minigame', game: 'draw-together', question: 'Mixed together: draw it as a team', ready: false, moving: false, scenes: 1, drawSeconds: 15, guessSeconds: 20, choices: 2, decides: 'drawers' },
    scene('bus', 'Mixed bus: drive the bus', { seconds: 120 }),
  ];
  const kept = list => list.filter(entry => !skip.includes(entry.game));
  const teamScenes = kept(team);
  return [...kept(solo), ...(teamScenes.length ? [{ id: 'mg-teams', type: 'pick-teams', title: 'Mixed minigame teams', teams, how: 'random', follow: true }, ...teamScenes, { id: 'mg-alone', type: 'end-teams' }] : [])];
}
/** [prompt start, label] for the report; put them before client.mjs's own labels. */
export const minigameLabels = [['Mixed reaction', 'reaction'], ['Mixed taps', 'tap race (all)'], ['Mixed clap', 'clap the beat'], ['Mixed stop clock', 'stop the clock'], ['Mixed speed run', 'speed run'],
  ['Mixed brick rally', 'brick rally'], ['Mixed circle', 'perfect circle'], ['Mixed cut', 'cut the line'], ['Mixed angle', 'match the angle'], ['Mixed dots', 'count the dots'], ['Mixed graph', 'draw the graph'],
  ['Mixed heads or tails', 'heads or tails (all)'], ['Mixed roulette', 'roulette'], ['Mixed doors', 'lucky doors'], ['Mixed majority', 'left or right'], ['Mixed globe', 'where in the world (all)'], ['Mixed hangman', 'hangman'],
  ['Mixed undercover', 'undercover'], ['Mixed minigame teams', 'minigame teams'], ['Mixed pencil', 'pass the pencil'], ['Mixed together', 'draw together'], ['Mixed bus', 'drive the bus']];

/** What the host must press in each game, for the caller that drives the host itself instead of driveHost. */
export function hostSteps(game) {
  if (game === 'draw-together') return ['together.act next (phase answer, show) after each answer: the round stays on it until the host goes on', 'together.act next (phase, turn, show) when a step is stuck past its time'];
  if (game === 'undercover') return ['undercover.act next (round) when a clue, vote or guess is past its time (players may too)'];
  return [];
}

// ---------- Reading the view ----------
const minigameOf = device => device.view?.stage?.minigame ?? null;
const running = (device, stageRunId) => device.view?.stage?.id === stageRunId && device.view.stage.status === 'ACTIVE';
const me = device => device.snapshot?.selfPlayerId;
/** Waits until check(view) holds, or ms pass (then resolves with the view anyway). */
const viewWhen = (device, check, ms) => device.until(check, ms).catch(() => device.view);
/** Waits for the next change of the room this phone hears of (or ms). */
const nextChange = (device, ms = 3000) => { const revision = device.view?.revision ?? -1; return viewWhen(device, view => view.revision > revision, ms); };
const mySide = device => {
  const stage = device.view?.stage; const self = me(device);
  return stage?.minigame?.steps?.sides.find(side => side.playerId === self || (side.teamId !== null && stage.teams?.teams.find(team => team.teamId === side.teamId)?.memberIds.includes(self))) ?? null;
};

// A drawing as the app sends it: a few strokes inside a box (whole numbers, 0–1000).
function scribble(box = { x: 0, y: 0, w: 1000, h: 1000 }, strokes = whole(3, 8)) {
  const inside = (value, from, size) => Math.round(Math.min(from + size - 1, Math.max(from + 1, value)));
  return { v: 1, strokes: Array.from({ length: strokes }, () => {
    let x = between(box.x, box.x + box.w); let y = between(box.y, box.y + box.h);
    const p = []; for (let at = 0; at < whole(10, 40); at++) { x += between(-25, 25); y += between(-25, 25); p.push(inside(x, box.x, box.w), inside(y, box.y, box.h)); }
    return { c: whole(0, 9), w: pick([4, 10, 22]), p };
  }) };
}
async function uploadDrawing(device, helpers, body) {
  const headers = { origin: helpers.origin, 'x-party-request': '1', cookie: device.jar.header(), 'content-type': 'application/json', ...(device.address ? { 'cf-connecting-ip': device.address } : {}) };
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(`${helpers.base}/api/rooms/${device.view.sessionId}/drawings`, { method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(30_000) });
    const reply = await response.json().catch(() => ({ ok: false, error: { code: `HTTP_${response.status}` } }));
    if (reply.ok) { noteOf(helpers)(`upload ${body.purpose}`, 'ok'); return reply.data.assetId; }
    const code = reply.error?.code ?? 'INVALID_REPLY'; noteOf(helpers)(`upload ${body.purpose}`, code);
    if (code === 'RATE_LIMITED' && attempt < 3) { await (helpers.sleep ?? delay)(1000 + Math.random() * 1000); continue; }
    throw new Error(code);
  }
}
/** A command whose refusal is counted, not thrown: the phone simply carries on (as a player tapping again would). */
async function tryCommand(device, helpers, label, body) {
  try { const receipt = await helpers.command(device, body); noteOf(helpers)(label, 'ok'); return receipt; }
  catch (error) { noteOf(helpers)(label, error.message); return null; }
}

// ---------- Playing ----------
export async function playMinigame(device, stage, helpers) {
  const sleep = helpers.sleep ?? delay;
  const stageRunId = stage.id;
  // Teams being made: play starts once they are set.
  const view = await viewWhen(device, current => current.stage?.id !== stageRunId || Boolean(current.stage.minigame?.startsAt), 60_000);
  const minigame = view.stage?.id === stageRunId ? view.stage.minigame : null;
  if (!minigame?.startsAt) return null;
  const game = minigame.game; const settings = minigame.settings ?? {}; const start = Date.parse(minigame.startsAt);
  const player = PLAYERS[game];
  if (!player) return null;
  // Every game but a team step game begins after the countdown; a player looks a moment before acting.
  await until(start, sleep);
  return player({ device, stageRunId, minigame, settings, start, helpers, sleep, note: noteOf(helpers) });
}

const PLAYERS = {
  // GO is never in the view in advance: it comes as 'minigame.go' (and in the view once it has shown).
  async reaction({ device, stageRunId, settings, start, sleep }) {
    const goAt = await new Promise(resolve => {
      const shown = minigameOf(device)?.goAt; if (shown && device.view.stage.id === stageRunId) { resolve(Date.parse(shown)); return; }
      const timer = setTimeout(() => { device.socket.off('minigame.go', heard); resolve(null); }, (settings.maxWaitMs ?? 6000) + 5000 - (Date.now() - start));
      function heard(data) { if (data?.stageRunId !== stageRunId) return; clearTimeout(timer); device.socket.off('minigame.go', heard); resolve(Date.parse(data.goAt)); }
      device.socket.on('minigame.go', heard);
    });
    if (goAt === null) return { kind: 'minigame', value: 0, early: true };
    // One phone in twenty taps too early (it jumps the gun, before GO shows).
    if (Math.random() < 0.05) return { kind: 'minigame', value: 0, early: true };
    const reacted = whole(180, 450); await until(Math.max(goAt, Date.now()) + reacted, sleep);
    return { kind: 'minigame', value: reacted };
  },
  // The count goes to the server every 250 ms while it grows (use-room's minigame.taps), the result when time is up.
  async 'tap-race'({ device, stageRunId, settings, start, sleep, note }) {
    const end = start + settings.seconds * 1000; let count = 0;
    while (Date.now() < end - 50) { count += whole(3, 6); device.socket.emit('minigame.taps', { stageRunId, count }); note('live taps', 'sent'); await sleep(250); }
    await until(end + Math.random() * 150, sleep);
    return { kind: 'minigame', value: count };
  },
  async 'clap-beat'({ settings, start, sleep }) {
    const beats = clapBeats(settings.pace, start).at.map((_, index) => index).filter(() => Math.random() < 0.75);
    // The round is over for every phone at the same moment; the result is sent then.
    await until(start + CLAP_END_MS + whole(50, 300), sleep);
    return { kind: 'minigame', value: beats.length, beats };
  },
  async 'stop-clock'({ settings, start, sleep }) {
    const stopped = Math.max(500, settings.targetMs + whole(-600, 600));
    await until(start + stopped, sleep);
    return { kind: 'minigame', value: stopped };
  },
  // Arrow by arrow along the shortest way to the flag (the scene's own course or the built-in one).
  async 'speed-run'({ device, stageRunId, settings, helpers, sleep }) {
    const course = settings.course ?? SPEED_RUN_COURSE;
    const from = new Map([[SPEED_RUN_START, null]]); const queue = [SPEED_RUN_START];
    for (const cell of queue) for (const move of raceOptions(course, cell)) if (!from.has(move.cell)) { from.set(move.cell, { cell, direction: move.direction }); queue.push(move.cell); }
    const moves = []; for (let cell = SPEED_RUN_FINISH; from.get(cell); cell = from.get(cell).cell) moves.unshift(from.get(cell).direction);
    for (const [step, option] of moves.entries()) {
      await sleep(between(120, 320));
      if (!running(device, stageRunId)) break;
      if (!await tryCommand(device, helpers, 'minigame.move', { type: 'minigame.move', stageRunId, step, option })) break;
    }
    return null;
  },
  // A paddle that follows the ball, aiming a little off each time; the trace is sent once it is cleared and that much
  // time has passed, else shortly before the scene's time is up (a field not cleared).
  async 'brick-rally'({ device, stageRunId, settings, start, sleep, note }) {
    const map = settings.map ?? null; if (!map) return null;
    const deadline = Date.parse(device.view.stage.deadlineAt ?? new Date(start + 30_000).toISOString()) - 2500;
    const run = startBrickRun(map, settings.lives); let trace = ''; let aim = 0; let falling = false;
    const limit = Math.max(1, Math.floor((deadline - start) * 60 / 1000));
    while (run.remaining && (run.livesLeft ?? 1) > 0 && trace.length < limit) {
      const ball = run.balls[0];
      if (ball && ball.vy > 0 && !falling) aim = between(-30, 30); falling = Boolean(ball && ball.vy > 0);
      const control = brickControl(ball ? ball.x + aim : 160); trace += BRICK_CONTROLS[control]; tickBrickRun(run, control);
    }
    if (!run.remaining) { note('brick rally', 'cleared'); await until(start + brickElapsed(trace.length) + 50, sleep); return { kind: 'minigame', value: 0, brickTrace: trace }; }
    // Not cleared: the run as far as it got when time is up, no further than the time that passed.
    note('brick rally', 'not cleared');
    await until(deadline, sleep);
    const played = trace.slice(0, Math.max(1, Math.min(trace.length, Math.floor((Date.now() - start) * 60 / 1000) - 6)));
    return running(device, stageRunId) ? { kind: 'minigame', value: 0, early: true, brickTrace: played } : null;
  },
  // One stroke drawn in about two seconds, thinned as the app does (at most 400 points).
  async 'perfect-circle'({ sleep }) {
    await sleep(between(600, 1500));
    const points = whole(120, 200); const radius = whole(200, 380); const wobble = between(0, 40); const stroke = [];
    for (let at = 0; at <= points; at++) { const angle = at / points * 2 * Math.PI; const r = radius + between(-wobble, wobble); stroke.push(Math.round(500 + r * Math.cos(angle)), Math.round(500 + r * Math.sin(angle))); }
    await sleep(between(1200, 2500));
    return { kind: 'minigame', value: 0, stroke };
  },
  async 'cut-the-line'({ minigame, sleep }) {
    await sleep(between(1500, 7000));
    const target = typeof minigame.cutTarget === 'number' ? minigame.cutTarget : 50;
    return { kind: 'minigame', value: Math.round(Math.min(1000, Math.max(0, target * 10 + between(-120, 120)))) };
  },
  async 'match-the-angle'({ minigame, sleep }) {
    await sleep(between(1500, 7000));
    const target = (minigame.angleTarget ?? 90) * 10;
    return { kind: 'minigame', value: (Math.round(target + between(-150, 150)) + 3600) % 3600 };
  },
  // The dots show on the shared screen; the count is typed once they are gone.
  async 'count-the-dots'({ minigame, start, sleep }) {
    await until((minigame.dots?.guessAt ? Date.parse(minigame.dots.guessAt) : start + 5000) + between(800, 4000), sleep);
    return { kind: 'minigame', value: whole(20, 120) };
  },
  async 'draw-the-graph'({ sleep }) {
    await sleep(between(2500, 8000));
    let level = between(300, 700);
    return { kind: 'minigame', value: 0, graphLine: Array.from({ length: GRAPH_SAMPLES }, () => Math.round(level = Math.min(1000, Math.max(0, level + between(-60, 60))))) };
  },
  async 'heads-or-tails'({ sleep }) {
    await sleep(between(300, 4300));
    return { kind: 'minigame', value: Math.round(Math.random()) };
  },
  // A colour or odd/even, sometimes with a number too; every phone may bet up to its points (or the round's floor).
  async 'red-or-black-roulette'({ sleep }) {
    await sleep(between(1500, 8000));
    const bets = [{ guess: pick(['red', 'black', 'odd', 'even', 'low', 'high']), bet: pick([1, 5, 10]) }];
    if (Math.random() < 0.5) bets.push({ guess: whole(0, 36), bet: pick([1, 5]) });
    return { kind: 'minigame', value: bets.reduce((sum, entry) => sum + entry.bet, 0), bets };
  },
  async 'where-in-the-world'({ sleep }) {
    await sleep(between(2000, 10_000));
    return { kind: 'minigame', value: 0, pin: { lat: 35 + Math.random() * 20, lon: -5 + Math.random() * 25 } };
  },
  'lucky-doors': oneMove, majority: oneMove,
  // A letter at a time, the most common letters first, until the word is found or the gallows is finished.
  async hangman({ device, stageRunId, helpers, sleep }) {
    const letters = 'etaoinsrhldcumfpgwybvkxjqz'.split('');
    for (let step = 0; step < letters.length; step++) {
      await sleep(between(300, 800));
      const side = mySide(device);
      if (!running(device, stageRunId) || (side && side.options === null)) break;
      try { await helpers.command(device, { type: 'minigame.move', stageRunId, step, option: letters[step] }); noteOf(helpers)('minigame.move', 'ok'); }
      catch (error) { noteOf(helpers)('minigame.move', error.message); break; }
    }
    return null;
  },
  // A team game: anyone in the team may tap, so teammates race for each card; a tap that lost waits for the next card.
  async bus({ device, stageRunId, helpers, sleep }) {
    for (let guard = 0; guard < 40 && running(device, stageRunId); guard++) {
      const side = mySide(device); if (!side) { await nextChange(device); continue; }
      if (side.options === null) break;
      await sleep(between(400, 2500));
      const now = mySide(device); if (!now || now.step !== side.step || now.options === null) continue;
      try { await helpers.command(device, { type: 'minigame.move', stageRunId, step: now.step, option: pick(now.options.filter(option => option !== 'rainbow')) }); noteOf(helpers)('minigame.move', 'ok'); }
      catch (error) { noteOf(helpers)('minigame.move', error.message === 'ALREADY_SUBMITTED' || error.message === 'INVALID_SUBMISSION' ? 'teammate was first' : error.message); }
      await viewWhen(device, () => (mySide(device)?.step ?? 99) > now.step || mySide(device)?.options === null, 5000);
    }
    return null;
  },
  'relay-drawing': relay, 'draw-together': together, undercover,
};

// Lucky doors and Left or right: one choice, as soon as the side offers it.
async function oneMove({ device, stageRunId, helpers, sleep }) {
  await sleep(between(800, 5000));
  const side = mySide(device); if (!side?.options?.length) return null;
  await tryCommand(device, helpers, 'minigame.move', { type: 'minigame.move', stageRunId, step: side.step, option: pick(side.options) });
  return null;
}

// Pass the pencil: in its turn the drawer's strokes go out live ('drawing.stroke', at most ~12 a second), the turn's
// drawing is uploaded and handed in (minigame.part) as the turn ends; after the last turn everyone votes for another team.
async function relay({ device, stageRunId, minigame, helpers, sleep, note }) {
  const plan = minigame.relay; const self = me(device); if (!plan) return null;
  const mine = plan.teams.find(team => team.drawers.includes(self)); if (!mine) return null;
  const turnMs = Number(minigame.settings.secondsPerTurn) * 1000; const start = Date.parse(minigame.startsAt);
  for (let turn = 0; turn < plan.turns; turn++) {
    if (mine.drawers[turn % mine.drawers.length] !== self) continue;
    const from = start + turn * turnMs; const to = from + turnMs;
    await until(from + 200, sleep); if (!running(device, stageRunId)) return null;
    const drawing = scribble(undefined, whole(2, 4));
    for (const [strokeId, stroke] of drawing.strokes.entries()) {
      for (let points = 4; points <= stroke.p.length && Date.now() < to - 1500; points += 8) {
        device.socket.volatile.emit('drawing.stroke', { stageRunId, turn, strokeId, stroke: { ...stroke, p: stroke.p.slice(0, points) }, count: strokeId + 1 }); note('live strokes', 'sent');
        await sleep(100);
      }
    }
    await until(to - 900, sleep);
    try { const assetId = await uploadDrawing(device, helpers, { purpose: 'part', drawing }); await tryCommand(device, helpers, 'minigame.part', { type: 'minigame.part', stageRunId, turn, assetId }); }
    catch { /* counted by uploadDrawing */ }
  }
  const voteAt = plan.voteAt ? Date.parse(plan.voteAt) : start + plan.turns * turnMs;
  await until(voteAt + between(1000, 5000), sleep);
  const others = plan.teams.filter(team => team !== mine);
  return others.length && running(device, stageRunId) ? { kind: 'minigame', value: 0, teamId: pick(others).teamId } : null;
}

// Draw together, step by step as the phone shows it: pick an idea, ready, draw your part (live lines, then the picture
// uploaded and Done), guess the other teams' drawings and choose among your team's guesses, bet on your own, and judge
// the guesses of your own drawing (the scenes set the drawers to decide).
async function together({ device, stageRunId, helpers, sleep, note }) {
  const act = (label, extra) => tryCommand(device, helpers, `together.act ${label}`, { type: 'together.act', stageRunId, action: label, ...extra });
  const done = new Set(); const self = me(device); const started = Date.now();
  for (let guard = 0; guard < 400 && running(device, stageRunId); guard++) {
    const table = minigameOf(device)?.together; if (!table) { await nextChange(device); continue; }
    const own = table.own; const key = `${table.phase}:${table.turn}:${table.show}`;
    if (process.env.MG_DEBUG && !done.has('dbg' + key)) { done.add('dbg' + key); console.error('DBG phase', key, Date.now() - started, self.slice(0, 6), JSON.stringify(table.teams.map(team => team.away.length)), JSON.stringify(device.snapshot.players.map(p => p.connected ?? p.online ?? p.status))); }
    if (table.phase === 'end' || table.phase === 'blocked') break;
    if (table.phase === 'pick' && own?.ideas.length && !own.picks.some(entry => entry.playerId === self) && !done.has(key)) {
      done.add(key); await sleep(between(500, 3000)); await act('pick', { idea: whole(0, own.ideas.length - 1) });
    } else if (table.phase === 'ready' && own && !own.ready && !done.has(key)) {
      done.add(key); await sleep(between(300, 1500)); await act('ready', { turn: table.turn });
    } else if (table.phase === 'draw' && !done.has(key)) {
      done.add(key); if (process.env.MG_DEBUG) console.error('DBG draw seen', Date.now() - started, self.slice(0, 6));
      const parts = (table.teams.find(team => team.members.includes(self))?.parts ?? []).filter(part => (part.by ?? part.playerId) === self && !part.done);
      for (const part of parts) {
        const drawing = scribble(part, whole(2, 5)); const drawEnd = Date.now() + between(3000, 8000);
        for (const [strokeId, stroke] of drawing.strokes.entries()) {
          for (let points = 4; points <= stroke.p.length && Date.now() < drawEnd; points += 8) {
            device.socket.volatile.emit('together.stroke', { stageRunId, turn: table.turn, paper: part.paper, part: part.part, frame: 0, strokeId, stroke: { ...stroke, p: stroke.p.slice(0, points) }, count: strokeId + 1 }); note('live lines', 'sent');
            await sleep(100);
          }
        }
        try { const assetId = await uploadDrawing(device, helpers, { purpose: 'part', drawing, together: { turn: table.turn, paper: part.paper, part: part.part } }); await act('done', { turn: table.turn, paper: part.paper, part: part.part, assets: [assetId] }); }
        catch (error) { if (process.env.MG_DEBUG) console.error('DBG upload', error.message, Date.now() - started, JSON.stringify(minigameOf(device)?.together?.phase), JSON.stringify(part), table.turn); }
      }
    } else if (table.phase === 'guess' && own) {
      if (own.drew) { if (own.bet === null && !done.has(`bet:${key}`)) { done.add(`bet:${key}`); await sleep(between(500, 3000)); await act('bet', { show: table.show, yes: Math.random() < 0.6 }); } }
      else if (!own.guesses.some(entry => entry.playerId === self) && !done.has(`guess:${key}`)) {
        done.add(`guess:${key}`); await sleep(between(1500, 6000)); await act('guess', { show: table.show, text: pick(['A cat', 'A dragon', 'A penguin on a bus', 'Grandma', 'A party', 'Something funny']) });
      } else {
        // Everyone in the team wrote, and the guesses differ: the team chooses one.
        const team = table.teams.find(entry => entry.members.includes(self)); const here = (team?.members ?? []).filter(id => !team.away.includes(id));
        const differ = new Set(own.guesses.map(entry => entry.text.toLowerCase())).size > 1;
        const voting = differ && (own.guesses.length >= here.length || (table.voteAt && Date.now() >= Date.parse(table.voteAt)));
        if (voting && !own.votes.some(entry => entry.playerId === self) && !done.has(`vote:${key}`)) { done.add(`vote:${key}`); await sleep(between(500, 2000)); await act('vote', { show: table.show, playerId: pick(own.guesses).playerId }); }
      }
    } else if (table.phase === 'judge' && own?.drew) {
      for (const sent of (table.sent ?? []).filter(entry => entry.text !== null)) {
        if (own.verdicts.some(entry => entry.playerId === self && entry.teamId === sent.teamId) || done.has(`verdict:${key}:${sent.teamId}`)) continue;
        done.add(`verdict:${key}:${sent.teamId}`); await sleep(between(500, 2000)); await act('verdict', { show: table.show, teamId: sent.teamId, verdict: pick(['got', 'close', 'no']) });
      }
    }
    await nextChange(device, 2000);
  }
  return null;
}

// Undercover: clues are said out loud, so a phone only taps Done when it is its turn; the votes are where the load is.
// Players here vote as a table that listened well: for whoever has the word most others do not have (the test knows
// every phone's own word), else for the first player still in. A voted-out Mr. White guesses the word.
const words = new Map(); // stageRunId → Map(playerId → own word, null for Mr. White)
async function undercover({ device, stageRunId, helpers, sleep }) {
  const act = (action, extra) => tryCommand(device, helpers, `undercover.act ${action}`, { type: 'undercover.act', stageRunId, action, ...extra });
  const self = me(device); const done = new Set();
  const table = words.get(stageRunId) ?? new Map(); words.set(stageRunId, table);
  for (let guard = 0; guard < 2000 && running(device, stageRunId); guard++) {
    const game = minigameOf(device)?.undercover; if (!game) { await nextChange(device); continue; }
    const view = game.view; if (game.own) table.set(self, game.own.word);
    if (view.phase === 'done') break;
    const key = `${view.phase}:${view.round}:${view.speakerId ?? ''}:${view.runoff?.join() ?? ''}`;
    const active = view.order.filter(id => !view.out.some(entry => entry.playerId === id));
    if (view.phase === 'clues' && view.speakerId === self && !done.has(key)) { done.add(key); await sleep(between(300, 900)); await act('clued', { round: view.round }); }
    else if (view.phase === 'vote' && active.includes(self) && !view.voters.includes(self) && !done.has(key)) {
      done.add(key); await sleep(between(500, 3000));
      const choices = (view.runoff ?? active).filter(id => id !== self);
      const counts = new Map(); for (const id of active) { const word = table.get(id); if (word) counts.set(word, (counts.get(word) ?? 0) + 1); }
      const common = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
      const odd = common ? choices.find(id => table.has(id) && table.get(id) !== common) : undefined;
      if (choices.length) await act('vote', { round: view.round, playerId: odd ?? choices[0] });
    } else if (view.phase === 'guess' && view.guesserId === self && !done.has(key)) {
      done.add(key); await sleep(between(1000, 3000));
      const counts = new Map(); for (const word of table.values()) if (word) counts.set(word, (counts.get(word) ?? 0) + 1);
      await act('guess', { round: view.round, guess: Math.random() < 0.5 ? [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'banana' : 'banana' });
    }
    await nextChange(device, 2000);
  }
  return null;
}

// ---------- The host ----------
export async function driveHost(host, stage, helpers) {
  const game = stage.minigame?.game; const stageRunId = stage.id; const sleep = helpers.sleep ?? delay;
  if (game !== 'draw-together' && game !== 'undercover') return;
  const act = (type, label, extra) => tryCommand(host, helpers, `host ${label}`, { type, stageRunId, ...extra });
  const started = Date.now(); let pressed = '';
  while (running(host, stageRunId) && Date.now() - started < 15 * 60_000) {
    if (game === 'draw-together') {
      const table = minigameOf(host)?.together;
      if (table) {
        const key = `${table.phase}:${table.turn}:${table.show}`;
        if (table.phase === 'end') break;
        // The answer stays up until the host goes on; a step that ran over its time (by 8 s) is moved on too.
        const late = host.view.stage.deadlineAt && Date.now() > Date.parse(host.view.stage.deadlineAt) + 8000;
        if ((table.phase === 'answer' || table.phase === 'blocked' || late) && pressed !== key) {
          pressed = key; if (table.phase === 'answer') await sleep(2000);
          await act('together.act', `together next (${table.phase})`, { action: 'next', phase: table.phase, turn: table.turn, show: table.show });
        }
      }
    } else {
      const view = minigameOf(host)?.undercover?.view;
      if (view) {
        if (view.phase === 'done') break;
        const endsAt = view.phase === 'clues' ? view.turnEndsAt : view.phase === 'vote' ? view.voteEndsAt : view.guessEndsAt;
        const key = `${view.phase}:${view.round}:${view.speakerId ?? ''}:${endsAt ?? ''}`;
        if (endsAt && Date.now() > Date.parse(endsAt) + 3000 && pressed !== key) { pressed = key; await act('undercover.act', 'undercover next', { action: 'next', round: view.round }); }
      }
    }
    await nextChange(host, 1000);
  }
}
