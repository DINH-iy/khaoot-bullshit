// Jeopardy (the quiz board) for the game-night load test: the host picks squares and opens them; with buzzers every
// phone taps the moment it sees them open (after a human 150–600 ms), with everybody answering each phone picks a
// choice. Every phone runs in this one process, on one clock, so whether the first tap to leave also answered can be
// checked: that is the buzzers' fairness under load (server rooms/arrival-order.ts).

const delay = ms => new Promise(done => setTimeout(done, ms));
const between = (low, high) => low + Math.random() * (high - low);

const rows = points => points.map((value, index) => `${value} Load question ${index + 1} = Answer ${index + 1}`).join('\n');
const choices = points => points.map((value, index) => `${value} Load question ${index + 1} = Right ${index + 1} | Wrong A | Wrong B | Wrong C`).join('\n');
/** Two boards: the first to buzz answers, and everybody answers on their phone. */
export function boardScenes() {
  return [
    { id: 'board', type: 'quiz-board', title: 'Mixed board: buzzers', answerSeconds: 5, board: `Space\n${rows([100, 200, 300])}\nFood\n${rows([100, 200, 300])}` },
    { id: 'board-all', type: 'quiz-board', title: 'Mixed board: everybody', answering: 'everybody', answerSeconds: 20, board: `Space\n${choices([100, 200])}\nFood\n${choices([100, 200])}` },
  ];
}
export const boardLabels = [['Mixed board: buzzers', 'jeopardy (buzzers)'], ['Mixed board: everybody', 'jeopardy (everybody)']];

const boardOf = device => { const stage = device.view?.stage; return stage?.kind === 'quizboard' ? stage.quizBoard ?? null : null; };
const me = device => device.snapshot?.selfPlayerId;

/**
 * Plays a whole board, as the host and the phones would, then leaves it to end by itself. `stats.board` gets: how long
 * a buzz took to be confirmed, from Open to a phone seeing the buzzers open, and per question whether the first tap won.
 */
export async function playBoard(host, phones, stageRunId, helpers, stats, squares = 4) {
  const note = (label, code) => helpers.note?.(label, code);
  const press = async (type, body) => { try { await helpers.command(host, { type, stageRunId, ...body }, type === 'stage.close' ? { host: true } : undefined); note(`host ${type}`, 'ok'); } catch (error) { note(`host ${type}`, error.message); throw error; } };
  const seen = view => view.stage?.id !== stageRunId || view.stage.status !== 'ACTIVE';
  for (let played = 0; played < 40; played++) {
    await host.fresh(); const board = boardOf(host);
    if (!board || seen(host.view) || board.phase === 'end') return;
    const turn = board.turn;
    if (board.phase === 'board') {
      const free = board.squares.filter(square => square.state === 'free');
      if (!free.length || played >= squares * 4) { await press('stage.close', {}).catch(() => undefined); return; }
      await press('quizBoard.pickFor', { after: turn, place: { category: free[0].category, row: free[0].row } }).catch(() => undefined);
      continue;
    }
    if (board.phase === 'read') {
      const opened = performance.now();
      await press('quizBoard.open', { turn }).catch(() => undefined);
      if (board.answering === 'everybody') await answerAll(phones, stageRunId, turn + 0, helpers, stats, opened);
      else await buzzAll(phones, stageRunId, turn, helpers, stats, opened);
      continue;
    }
    if (board.phase === 'answer' && board.question?.buzz) {
      // The first try of a question is wrong, so the others may buzz again; the second one is right.
      const right = board.question.out.length > 0;
      await press('quizBoard.judge', { turn, playerId: board.question.buzz.playerId, right }).catch(() => undefined);
      if (!right) { const opened = performance.now(); await buzzAll(phones, stageRunId, turn, helpers, stats, opened, board.question.out.length + 1); }
      continue;
    }
    if (board.phase === 'open') { await delay(500); await host.fresh(); if (boardOf(host)?.phase === 'open') await press('quizBoard.show', { turn }).catch(() => undefined); continue; }
    if (board.phase === 'everybody') { await press('quizBoard.step', { turn, from: 'everybody' }).catch(() => undefined); continue; }
    if (board.phase === 'check') { await press('quizBoard.step', { turn, from: 'check' }).catch(() => undefined); continue; }
    if (board.phase === 'shown') { await press('quizBoard.next', { turn }).catch(() => undefined); continue; }
    // A power-up's bet or choice: the host's show answer moves it on, or the board is closed.
    await press('stage.close', {}).catch(() => undefined); return;
  }
}

/** Every phone that may buzz taps once it sees the buzzers open; afterwards the one who answers is checked against who tapped first. */
async function buzzAll(phones, stageRunId, turn, helpers, stats, opened, round = 1) {
  const sent = [];
  await Promise.all(phones.map(async device => {
    const open = await device.until(view => { const board = boardOf(device); return view.stage?.id !== stageRunId || (board?.turn === turn && board.phase !== 'read') || device.boardNow?.turn === turn; }, 8000).catch(() => null);
    const board = boardOf(device);
    if (!open || (board && board.question?.out.includes(board.mine?.seat ?? me(device)))) return;
    if (round === 1) stats.board.seenOpen.push(performance.now() - opened);
    await delay(between(150, 600));
    const at = performance.now(); sent.push({ playerId: me(device), at });
    try { await helpers.command(device, { type: 'quizBoard.buzz', stageRunId, turn }); stats.board.buzz.push(performance.now() - at); helpers.note?.('buzz', 'ok'); }
    catch (error) { helpers.note?.('buzz', error.message); }
  }));
  // Who answers now, against the order the taps left in (this process's one clock).
  const judge = phones[0]; await judge.fresh();
  const winner = boardOf(judge)?.question?.buzz?.playerId;
  const order = [...sent].sort((a, b) => a.at - b.at); const place = order.findIndex(entry => entry.playerId === winner);
  if (winner && place >= 0) { stats.board.questions++; if (place === 0) stats.board.firstWon++; else { stats.board.overtaken.push(Math.round(order.find(entry => entry.playerId === winner).at - order[0].at)); } }
}

/** Everybody answers: each phone picks a choice once it may. */
async function answerAll(phones, stageRunId, turn, helpers, stats, opened) {
  await Promise.all(phones.map(async device => {
    const ready = await device.until(view => view.stage?.id !== stageRunId || (boardOf(device)?.turn === turn && boardOf(device)?.phase === 'everybody' && Boolean(boardOf(device)?.question?.choices)), 10_000).catch(() => null);
    const board = boardOf(device); if (!ready || board?.phase !== 'everybody') return;
    stats.board.seenOpen.push(performance.now() - opened);
    await delay(between(1000, 5000));
    const at = performance.now();
    try { await helpers.command(device, { type: 'quizBoard.answer', stageRunId, turn, answer: { choice: Math.floor(Math.random() * board.question.choices.length) } }); stats.board.answer.push(performance.now() - at); helpers.note?.('board answer', 'ok'); }
    catch (error) { helpers.note?.('board answer', error.message); }
  }));
}
