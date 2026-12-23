import { randomInt } from 'node:crypto';
import {
  battleOutcome, defaultTeamColor, landOf, nextBattleKind, ownedRegions, startCountries, teamAnswer, territoryCandidates, territoryMap, stepSettings,
  TERRITORY_POINTS, TERRITORY_SECONDS, type BattleAnswer, type BattleKind, type BattleOutcome, type BattleValue, type TerritoryRegion, type TerritorySettings,
  type TerritoryStep, type TerritoryView,
} from '@party/contracts';
import type { GameSession, StageRun } from '../../generated/prisma/client.js';
import type { Transaction } from '../model.js';
import type { GameDefinition, StageDefinition } from '../definition.js';
import { allStages } from '../graph.js';
import { requireGame } from '../errors.js';
import { route, teamContext, type Award, type TeamContext } from '../teams/teams.js';
import { timerColumns } from '../timing.js';
import { questionsFor, type BattleQuestion } from './questions.js';

/**
 * Territory on the server (page 44 item 7, page 48 boards 15–19). Who owns what lives in the room's state
 * (`state.territory`), so it lasts the whole game; what a Territory step is doing lives in that scene's run
 * (`presentation.territory`): the team that moves, the countries it may take, votes and guesses, and a battle's question
 * with its answer, which never leaves the server before the question is decided (territoryView). A running pick or
 * question has the scene's own deadline (`timed`), so a pause freezes it and the deadline scanner ends it.
 */
// `moves`: how often each team moved (taking turns: whose turn it is in the team); `tiebreak`: the team that won the
// game's tie question.
export interface TerritoryRoom { owners: Record<string, string>; rounds: number; turn: number; bonuses: string[]; used: string[]; lineupId?: string; points?: TeamContext['points']; ended?: true;
  moves?: Record<string, number>; tiebreak?: string }
interface Asked { id: string; kind: BattleKind; order?: number[] }
interface Battle {
  attacker: string; defender: string; number: number; asked: Asked; picks: Record<string, BattleValue>; locked: Record<string, BattleValue>;
  history: { id: string; kind: BattleKind; outcome: BattleOutcome }[]; misses: Record<string, number>; winnerGuesses: Record<string, string>;
  outcome?: BattleOutcome; answers?: { teamId: string; value: BattleValue | null }[]; winner?: string;
}
export interface TerritoryRun {
  round: number; phase: 'pick' | 'battle' | 'result' | 'tiebreak' | 'end'; mover: string | null; why?: TerritoryView['why'];
  candidates: string[]; battles: boolean; seconds: number; heading?: string;
  votes: Record<string, string>; guesses: Record<string, string>; target?: string | null; taken?: 'free' | 'battle' | 'none';
  battle?: Battle; bonus?: { teamId: string; region: TerritoryRegion }[]; end?: NonNullable<TerritoryView['end']>; timed?: true | undefined;
  // Taking turns: who picks (and answers a battle) for each team now, and who picks for the moving team next time.
  pickers?: Record<string, string>; nextPicker?: string | null;
  tiebreak?: Tiebreak;
  // When the step reached its present phase (a new question counts as new): the arcade moves on a few seconds later.
  at?: string;
}
interface Tiebreak { teams: string[]; country: string; asked: Asked; picks: Record<string, BattleValue>; locked: Record<string, BattleValue>; answers?: { teamId: string; value: BattleValue | null }[]; winner?: string }
type Outcome = { run: TerritoryRun; room: TerritoryRoom; awards: Award[]; timerMs: number | null };

export const territoryOn = (definition: GameDefinition): TerritorySettings | null => (definition as { territory?: TerritorySettings }).territory ?? null;
export function readRoom(state: unknown): TerritoryRoom {
  const room = (state as { territory?: Partial<TerritoryRoom> } | null)?.territory;
  return { owners: room?.owners ?? {}, rounds: room?.rounds ?? 0, turn: room?.turn ?? 0, bonuses: room?.bonuses ?? [], used: room?.used ?? [],
    ...(room?.lineupId ? { lineupId: room.lineupId } : {}), ...(room?.points ? { points: room.points } : {}), ...(room?.ended ? { ended: true as const } : {}),
    ...(room?.moves ? { moves: room.moves } : {}), ...(room?.tiebreak ? { tiebreak: room.tiebreak } : {}) };
}
export const readTerritory = (presentation: unknown): TerritoryRun | null => {
  const run = (presentation as { territory?: TerritoryRun } | null)?.territory;
  return run && typeof run === 'object' && typeof run.phase === 'string' ? run : null;
};
const withRun = (presentation: unknown, run: TerritoryRun) => ({ ...(presentation as object | null), territory: run });

/** The teams in their order (when they were made). */
async function teamOrder(tx: Transaction, ids: string[]) {
  const rows = await tx.sessionTeam.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, color: true }, orderBy: { createdAt: 'asc' } });
  return rows;
}
/** What each team scored in this scene (the team's own points and its members'). */
async function sceneTotals(tx: Transaction, stageRunId: string, context: TeamContext): Promise<Map<string, bigint>> {
  const rows = await tx.scoreEntry.groupBy({ by: ['recipientTeamId', 'recipientPlayerId'], where: { stageRunId }, _sum: { amountMilli: true }, orderBy: [{ recipientTeamId: 'asc' }, { recipientPlayerId: 'asc' }] });
  const totals = new Map<string, bigint>([...context.members.keys()].map(teamId => [teamId, 0n]));
  for (const row of rows) {
    const teamId = row.recipientTeamId ?? (row.recipientPlayerId ? context.teamOf.get(row.recipientPlayerId) : undefined);
    if (teamId && totals.has(teamId)) totals.set(teamId, totals.get(teamId)! + (row._sum.amountMilli ?? 0n));
  }
  return totals;
}

/** The step's settings with the game's. */
const stepOf = (stage: StageDefinition): Partial<TerritoryStep> => stepSettings(stage.after?.territory);
/**
 * Who decides for a team: its captain; taking turns, this move's picker (page 49, board 19); null when the team votes
 * (or has no captain): then its most chosen answer counts.
 */
function deciderOf(settings: TerritorySettings, run: Pick<TerritoryRun, 'pickers'>, context: TeamContext | null, teamId: string): string | null {
  if (settings.picks === 'vote') return null;
  if (settings.picks === 'turns') return run.pickers?.[teamId] ?? null;
  return context?.captainOf.get(teamId) ?? null;
}
/** Taking turns: each team's picker for this move, from how often the team moved, in the order its members joined. */
function pickersFor(context: TeamContext, moves: Record<string, number>): Record<string, string> {
  return Object.fromEntries([...context.members].flatMap(([teamId, members]) => members.length ? [[teamId, members[(moves[teamId] ?? 0) % members.length]!]] : []));
}

/**
 * The Territory step opens (Next after the scene's earlier steps): the teams of this round, who moves (the best team, or
 * the next in turn; on a tie the team with the least land), and the countries it may take. The first time, each team gets
 * its starting country. Null: Territory is off, or this round has no teams (the step is passed over).
 */
export async function openTerritory(tx: Transaction, session: GameSession, definition: GameDefinition, run: StageRun, stage: StageDefinition): Promise<Outcome | null> {
  const settings = territoryOn(definition); const context = await teamContext(tx, run);
  if (!settings || !context || context.members.size < 2) return null;
  const map = territoryMap(settings.map); const room = readRoom(session.state);
  if (room.ended) return null;
  const teams = (await teamOrder(tx, [...context.members.keys()])).map(team => team.id);
  let owners = { ...room.owners };
  if (!Object.keys(owners).length && room.rounds === 0 && settings.start !== 'none') owners = startCountries(map, teams, session.id);
  const own = stepOf(stage); const battles = settings.battles !== false && own.battles !== false;
  let mover: string | null = null; let why: TerritoryRun['why'];
  let turn = room.turn;
  if (settings.who === 'turns') { mover = teams[turn % teams.length]!; turn++; why = 'turns'; }
  else {
    const totals = await sceneTotals(tx, run.id, context);
    const best = teams.filter(team => (totals.get(team) ?? 0n) > 0n).sort((a, b) => {
      const gap = (totals.get(b) ?? 0n) - (totals.get(a) ?? 0n);
      return gap > 0n ? 1 : gap < 0n ? -1 : landOf(owners, a) - landOf(owners, b) || teams.indexOf(a) - teams.indexOf(b);
    });
    mover = best[0] ?? null; why = mover ? 'best' : 'nobody';
  }
  if (mover && landOf(owners, mover) === 0 && Object.keys(owners).length) why = 'comeback';
  const candidates = mover ? territoryCandidates(map, owners, mover, battles) : [];
  const seconds = own.seconds ?? TERRITORY_SECONDS.standard;
  // Taking turns: this move's pickers; the moving team's next move goes to the next of its players.
  const moves = room.moves ?? {};
  const turns = settings.picks === 'turns' ? { pickers: pickersFor(context, moves), nextPicker: mover ? pickersFor(context, { ...moves, [mover]: (moves[mover] ?? 0) + 1 })[mover] ?? null : null } : {};
  const next: TerritoryRun = { round: room.rounds + 1, phase: mover && candidates.length ? 'pick' : 'result', mover, ...(why ? { why } : {}), candidates, battles, seconds,
    ...(own.heading ? { heading: own.heading } : {}), votes: {}, guesses: {}, ...turns, ...(mover && candidates.length ? { timed: true as const } : { taken: 'none' as const }) };
  return { run: next, room: { ...room, owners, rounds: room.rounds + 1, turn, lineupId: context.lineupId, points: context.points,
    ...(settings.picks === 'turns' && mover ? { moves: { ...moves, [mover]: (moves[mover] ?? 0) + 1 } } : {}) }, awards: [], timerMs: next.timed ? seconds * 1000 : null };
}

/** Saves what a Territory change did: the room's owners, the run, the scene's timer, and the awards to save. */
export async function saveTerritory(tx: Transaction, session: GameSession, run: StageRun, outcome: Outcome, now: Date, extra: Record<string, unknown> = {}): Promise<Award[]> {
  const paused = session.status === 'PAUSED';
  const before = readTerritory(run.presentation);
  const same = before && before.round === outcome.run.round && before.phase === outcome.run.phase && before.battle?.number === outcome.run.battle?.number && !extra['step'];
  const stamped: TerritoryRun = { ...outcome.run, at: same && before.at ? before.at : now.toISOString() };
  await tx.gameSession.update({ where: { id: session.id }, data: { state: { ...(session.state as object | null), territory: outcome.room } as object } });
  await tx.stageRun.update({ where: { id: run.id }, data: { presentation: { ...withRun(run.presentation, stamped), ...extra } as object, ...timerColumns(outcome.timerMs, paused, now) } });
  return outcome.awards;
}

const pickOf = <T>(values: T[]): T | null => {
  if (!values.length) return null;
  const counts = new Map<T, number>(); for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].reduce((best, entry) => entry[1] > best[1] ? entry : best)[0];
};
const awardKey = (run: TerritoryRun, part: string) => `territory:${run.round}:${part}`;

/** Owning a whole region pays its bonus once per team (page 44: “all the Nordics”). */
function regionBonus(settings: TerritorySettings, room: TerritoryRoom, run: TerritoryRun, teamId: string, stageRunId: string, context: TeamContext | null): { room: TerritoryRoom; run: TerritoryRun; awards: Award[] } {
  const map = territoryMap(settings.map); const amount = settings.regionBonus ?? TERRITORY_POINTS.region;
  const fresh = ownedRegions(map, room.owners, teamId).filter(region => !room.bonuses.includes(`${teamId}:${region}`));
  if (!fresh.length) return { room, run, awards: [] };
  const awards = amount && context ? fresh.flatMap(region => route({ amountMilli: BigInt(amount) * 1000n, stageRunId, awardKey: awardKey(run, `region:${region}:${teamId}`), reason: 'territory-region' }, { teamId }, context)) : [];
  return { room: { ...room, bonuses: [...room.bonuses, ...fresh.map(region => `${teamId}:${region}`)] }, run: { ...run, bonus: [...(run.bonus ?? []), ...fresh.map(region => ({ teamId, region }))] }, awards };
}
const guessAwards = (guesses: Record<string, string>, right: string, run: TerritoryRun, part: string, stageRunId: string, context: TeamContext | null) =>
  context ? Object.entries(guesses).filter(([, guess]) => guess === right).flatMap(([playerId]) =>
    route({ amountMilli: BigInt(TERRITORY_POINTS.guess) * 1000n, stageRunId, awardKey: awardKey(run, `${part}:${playerId}`), reason: 'territory-guess' }, { playerId }, context)) : [];

/** A battle's next question (choice, number, pin…), never one asked before in this game; null when none is left. */
function nextQuestion(settings: TerritorySettings, country: string, battle: Pick<Battle, 'history'>, used: string[]): { question: BattleQuestion; asked: Asked } | null {
  const pool = questionsFor(country, settings).filter(question => !used.includes(question.id) && !battle.history.some(entry => entry.id === question.id));
  const wanted = nextBattleKind(battle.history);
  const order: BattleKind[] = [wanted, ...(['number', 'choice', 'pin'] as BattleKind[]).filter(kind => kind !== wanted)];
  for (const kind of order) {
    const list = pool.filter(question => question.kind === kind); if (!list.length) continue;
    const question = list[randomInt(list.length)]!;
    const order = question.choices ? shuffle(question.choices.map((_, index) => index)) : undefined;
    return { question, asked: { id: question.id, kind: question.kind, ...(order ? { order } : {}) } };
  }
  return null;
}
const shuffle = (list: number[]) => { const copy = [...list]; for (let index = copy.length - 1; index > 0; index--) { const other = randomInt(index + 1); [copy[index], copy[other]] = [copy[other]!, copy[index]!]; } return copy; };
const questionById = (settings: TerritorySettings, country: string, id: string) => questionsFor(country, settings).find(question => question.id === id) ?? null;
/** The right answer in the order the phones show the choices. */
function answerOf(question: BattleQuestion, asked: Asked): BattleAnswer {
  if (question.kind === 'choice') return { choice: asked.order ? asked.order.indexOf(0) : 0 };
  if (question.kind === 'number') return { number: question.number ?? 0 };
  return { at: question.at! };
}

/** Taking the chosen country: free is theirs at once, another team's starts a battle with its first question. */
function take(settings: TerritorySettings, outcome: Outcome, code: string | null, stageRunId: string, context: TeamContext | null): Outcome {
  const { run, room } = outcome;
  if (!code || !run.mover) return { ...outcome, run: { ...run, phase: 'result', taken: 'none', target: null, timed: undefined } as TerritoryRun, timerMs: null };
  const awards = [...outcome.awards, ...guessAwards(run.guesses, code, run, 'guess', stageRunId, context)];
  const owner = room.owners[code];
  if (!owner) {
    const owned: TerritoryRoom = { ...room, owners: { ...room.owners, [code]: run.mover } };
    const bonus = regionBonus(settings, owned, { ...run, phase: 'result', target: code, taken: 'free' }, run.mover, stageRunId, context);
    const { timed: _timed, ...rest } = bonus.run;
    return { run: rest, room: bonus.room, awards: [...awards, ...bonus.awards], timerMs: null };
  }
  const first = nextQuestion(settings, code, { history: [] }, room.used);
  if (!first) return { run: { ...run, phase: 'result', target: code, taken: 'battle', timed: undefined, battle: { attacker: run.mover, defender: owner, number: 0, asked: { id: '', kind: 'number' }, picks: {}, locked: {}, history: [], misses: {}, winnerGuesses: {}, winner: owner } } as TerritoryRun, room, awards, timerMs: null };
  const battle: Battle = { attacker: run.mover, defender: owner, number: 1, asked: first.asked, picks: {}, locked: {}, history: [], misses: {}, winnerGuesses: {} };
  return { run: { ...run, phase: 'battle', target: code, taken: 'battle', battle, timed: true }, room: { ...room, used: [...room.used, first.asked.id] }, awards, timerMs: (settings.battleSeconds ?? TERRITORY_SECONDS.standard) * 1000 };
}

/** The pick's time is up (or the host moved on): the captain's tap, else the team's most tapped country. */
function closePick(settings: TerritorySettings, outcome: Outcome, context: TeamContext | null, stageRunId: string): Outcome {
  const { run } = outcome; const mover = run.mover!;
  const members = context?.members.get(mover) ?? []; const captain = deciderOf(settings, run, context, mover);
  const code = (captain ? run.votes[captain] : undefined) ?? pickOf(members.flatMap(id => run.votes[id] && run.candidates.includes(run.votes[id]!) ? [run.votes[id]!] : []));
  return take(settings, outcome, code ?? null, stageRunId, context);
}

/** A battle is over: the winner keeps or takes the country; the right guesses of the other teams pay. */
function endBattle(settings: TerritorySettings, outcome: Outcome, winner: string, stageRunId: string, context: TeamContext | null): Outcome {
  const { run, room } = outcome; const battle = run.battle!; const code = run.target!;
  const awards = [...outcome.awards, ...guessAwards(battle.winnerGuesses, winner, run, 'winner', stageRunId, context)];
  let next: Outcome = { run: { ...run, phase: 'result', timed: undefined, battle: { ...battle, winner } } as TerritoryRun, room, awards, timerMs: null };
  if (winner === battle.attacker) {
    next = { ...next, room: { ...room, owners: { ...room.owners, [code]: winner } } };
    const bonus = regionBonus(settings, next.room, next.run, winner, stageRunId, context);
    next = { ...next, room: bonus.room, run: bonus.run, awards: [...next.awards, ...bonus.awards] };
  }
  return next;
}

/**
 * A battle question is decided (both teams locked in, time up, or the host moved on). Each team's answer: what its captain
 * locked in, else its most chosen answer (the middle of its numbers or pins). A team that gives nothing twice in a row loses;
 * if neither gives anything twice, the owner keeps the country.
 */
function closeQuestion(settings: TerritorySettings, outcome: Outcome, context: TeamContext | null, stageRunId: string): Outcome {
  const { run } = outcome; const battle = run.battle!;
  const question = questionById(settings, run.target!, battle.asked.id);
  if (!question) return endBattle(settings, outcome, battle.defender, stageRunId, context);
  const valueOf = (teamId: string) => battle.locked[teamId] ?? teamAnswer((context?.members.get(teamId) ?? []).flatMap(id => battle.picks[id] ? [battle.picks[id]!] : []));
  const attacker = valueOf(battle.attacker); const defender = valueOf(battle.defender);
  const misses = { [battle.attacker]: attacker ? 0 : (battle.misses[battle.attacker] ?? 0) + 1, [battle.defender]: defender ? 0 : (battle.misses[battle.defender] ?? 0) + 1 };
  const result = battleOutcome(answerOf(question, battle.asked), attacker, defender);
  const decided: Battle = { ...battle, misses, outcome: result, answers: [{ teamId: battle.attacker, value: attacker }, { teamId: battle.defender, value: defender }],
    history: [...battle.history, { id: battle.asked.id, kind: battle.asked.kind, outcome: result }] };
  const next: Outcome = { ...outcome, run: { ...run, phase: 'result', timed: undefined, battle: decided } as TerritoryRun, timerMs: null };
  const outA = misses[battle.attacker]! >= 2; const outD = misses[battle.defender]! >= 2;
  const winner = outA ? battle.defender : outD ? battle.attacker : result === 'attacker' ? battle.attacker : result === 'defender' ? battle.defender : null;
  return winner ? endBattle(settings, next, winner, stageRunId, context) : next;
}

/** Another question in the battle (after a level one, or the host's “Another question”). None left: the owner keeps it. */
function anotherQuestion(settings: TerritorySettings, outcome: Outcome, stageRunId: string, context: TeamContext | null): Outcome {
  const { run, room } = outcome; const battle = run.battle!;
  const next = nextQuestion(settings, run.target!, battle, room.used);
  if (!next) return endBattle(settings, outcome, battle.defender, stageRunId, context);
  const { outcome: _o, answers: _a, ...rest } = battle;
  return { run: { ...run, phase: 'battle', timed: true, battle: { ...rest, number: battle.number + 1, asked: next.asked, picks: {}, locked: {} } }, room: { ...room, used: [...room.used, next.asked.id] }, awards: outcome.awards,
    timerMs: (settings.battleSeconds ?? TERRITORY_SECONDS.standard) * 1000 };
}

function valueFits(value: BattleValue, question: BattleQuestion, asked: Asked): boolean {
  if (question.kind === 'choice') return 'choice' in value && value.choice < (asked.order?.length ?? question.choices?.length ?? 0);
  if (question.kind === 'number') return 'number' in value;
  return 'at' in value;
}

// ---------- the tie question (page 49: “level is decided by the last battle question about the whole map”) ----------
/** A number question about a country on the map, not asked before in this game. */
function tieQuestion(settings: TerritorySettings, used: string[]): { country: string; asked: Asked } | null {
  const map = territoryMap(settings.map);
  for (const index of shuffle(map.codes.map((_, position) => position))) {
    const code = map.codes[index]!;
    const list = questionsFor(code, settings).filter(question => question.kind === 'number' && !used.includes(question.id));
    if (list.length) return { country: code, asked: { id: list[randomInt(list.length)]!.id, kind: 'number' } };
  }
  return null;
}
function tiebreakAnswer(settings: TerritorySettings, outcome: Outcome, context: TeamContext | null, playerId: string | null, teamOf: string | undefined, command: { value: BattleValue; lock?: true | undefined }): Outcome {
  const tie = outcome.run.tiebreak;
  requireGame(tie && !tie.winner && playerId && teamOf && tie.teams.includes(teamOf) && !tie.locked[teamOf], 'INVALID_STATE');
  requireGame('number' in command.value, 'INVALID_COMMAND');
  const decider = deciderOf(settings, outcome.run, context, teamOf); const members = context?.members.get(teamOf) ?? [];
  const picks = { ...tie.picks, [playerId]: command.value };
  let locked = tie.locked;
  if (command.lock) { requireGame(decider === playerId, 'FORBIDDEN'); locked = { ...locked, [teamOf]: command.value }; }
  else if (!decider && members.every(id => picks[id])) locked = { ...locked, [teamOf]: teamAnswer(members.map(id => picks[id]!))! };
  return { ...outcome, run: { ...outcome.run, tiebreak: { ...tie, picks, locked } } };
}
/** The tie question is decided: the closest team wins the tie (no answer is never closest; equal: the team that came first). */
function closeTiebreak(settings: TerritorySettings, outcome: Outcome, context: TeamContext | null): Outcome {
  const { run, room } = outcome; const tie = run.tiebreak!;
  const right = questionById(settings, tie.country, tie.asked.id)?.number ?? 0;
  const answers = tie.teams.map(teamId => ({ teamId, value: tie.locked[teamId] ?? teamAnswer((context?.members.get(teamId) ?? []).flatMap(id => tie.picks[id] ? [tie.picks[id]!] : [])) }));
  const miss = (value: BattleValue | null) => value && 'number' in value ? Math.abs(value.number - right) : Number.POSITIVE_INFINITY;
  const winner = answers.reduce((best, entry) => miss(entry.value) < miss(best.value) ? entry : best).teamId;
  return { run: { ...run, phase: 'result', timed: undefined, tiebreak: { ...tie, answers, winner } } as TerritoryRun, room: { ...room, tiebreak: winner }, awards: outcome.awards, timerMs: null };
}

type TerritoryCommand =
  | { type: 'territory.pick'; code: string; take?: true | undefined }
  | { type: 'territory.answer'; value: BattleValue; lock?: true | undefined }
  | { type: 'territory.winner'; teamId: string }
  | { type: 'territory.decide'; teamId: string }
  | { type: 'territory.another' } | { type: 'territory.skip' };

/** A Territory command on the scene's run (its step is on screen). Returns the awards to save. */
export async function territoryCommand(tx: Transaction, session: GameSession, definition: GameDefinition, run: StageRun, playerId: string | null, command: TerritoryCommand, now: Date): Promise<Award[]> {
  const settings = territoryOn(definition); const current = readTerritory(run.presentation);
  requireGame(settings && current && current.phase !== 'end', 'INVALID_STATE');
  const context = await teamContext(tx, run); const room = readRoom(session.state);
  let outcome: Outcome = { run: current, room, awards: [], timerMs: null };
  const keepTimer = () => run.pausedRemainingMs ?? (run.deadlineAt ? Math.max(0, run.deadlineAt.getTime() - now.getTime()) : null);
  const teamOf = playerId ? context?.teamOf.get(playerId) : undefined;
  if (command.type === 'territory.pick') {
    requireGame(current.phase === 'pick' && playerId && teamOf, 'INVALID_STATE');
    requireGame(current.candidates.includes(command.code), 'INVALID_COMMAND');
    if (teamOf !== current.mover) {
      outcome = { ...outcome, run: { ...current, guesses: { ...current.guesses, [playerId]: command.code } }, timerMs: keepTimer() };
    } else {
      const votes = { ...current.votes, [playerId]: command.code };
      const captain = deciderOf(settings, current, context, teamOf);
      const members = context!.members.get(teamOf) ?? [];
      outcome = { ...outcome, run: { ...current, votes }, timerMs: keepTimer() };
      // The captain (taking turns: this move's picker) takes it; without one (or when the team votes) it is taken once everyone in the team voted.
      if (command.take && captain === playerId) outcome = take(settings, outcome, command.code, run.id, context);
      else if (!captain && members.every(id => votes[id])) outcome = closePick(settings, outcome, context, run.id);
    }
  } else if (command.type === 'territory.answer' && current.phase === 'tiebreak') {
    outcome = { ...tiebreakAnswer(settings, outcome, context, playerId, teamOf, command), timerMs: keepTimer() };
    if (outcome.run.tiebreak && outcome.run.tiebreak.teams.every(teamId => outcome.run.tiebreak!.locked[teamId])) outcome = closeTiebreak(settings, outcome, context);
  } else if (command.type === 'territory.answer') {
    const battle = current.battle;
    requireGame(current.phase === 'battle' && battle && playerId && teamOf && (teamOf === battle.attacker || teamOf === battle.defender) && !battle.locked[teamOf], 'INVALID_STATE');
    const question = questionById(settings, current.target!, battle.asked.id);
    requireGame(question && valueFits(command.value, question, battle.asked), 'INVALID_COMMAND');
    const captain = deciderOf(settings, current, context, teamOf); const members = context!.members.get(teamOf) ?? [];
    const picks = { ...battle.picks, [playerId]: command.value };
    let locked = battle.locked;
    if (command.lock) { requireGame(captain === playerId, 'FORBIDDEN'); locked = { ...locked, [teamOf]: command.value }; }
    else if (!captain && members.every(id => picks[id])) locked = { ...locked, [teamOf]: teamAnswer(members.map(id => picks[id]!))! };
    outcome = { ...outcome, run: { ...current, battle: { ...battle, picks, locked } }, timerMs: keepTimer() };
    if (locked[battle.attacker] && locked[battle.defender]) outcome = closeQuestion(settings, outcome, context, run.id);
  } else if (command.type === 'territory.winner') {
    const battle = current.battle;
    requireGame(battle && !battle.winner && playerId && teamOf && teamOf !== battle.attacker && teamOf !== battle.defender, 'INVALID_STATE');
    requireGame(command.teamId === battle.attacker || command.teamId === battle.defender, 'INVALID_COMMAND');
    outcome = { ...outcome, run: { ...current, battle: { ...battle, winnerGuesses: { ...battle.winnerGuesses, [playerId]: command.teamId } } }, timerMs: keepTimer() };
  } else if (command.type === 'territory.decide') {
    const battle = current.battle;
    requireGame(battle && !battle.winner, 'INVALID_STATE');
    requireGame(command.teamId === battle.attacker || command.teamId === battle.defender, 'INVALID_COMMAND');
    outcome = endBattle(settings, outcome, command.teamId, run.id, context);
  } else if (command.type === 'territory.another') {
    requireGame(current.battle && !current.battle.winner, 'INVALID_STATE');
    outcome = anotherQuestion(settings, outcome, run.id, context);
  } else {
    requireGame(current.phase === 'pick', 'INVALID_STATE');
    outcome = take(settings, outcome, null, run.id, context);
  }
  return saveTerritory(tx, session, run, outcome, now);
}

/**
 * Time is up for the pick or the battle question (the deadline scanner), or the host pressed Next while one runs: it is
 * decided as it stands. Next on a level battle question asks the next one. Returns null when Next should move on.
 */
export async function territoryNext(tx: Transaction, session: GameSession, definition: GameDefinition, run: StageRun, now: Date, timeout = false): Promise<Award[] | null> {
  const settings = territoryOn(definition); const current = readTerritory(run.presentation);
  if (!settings || !current || current.phase === 'end') return null;
  if (timeout) requireGame(current.timed && run.deadlineAt && now.getTime() >= run.deadlineAt.getTime(), 'INVALID_STATE');
  const context = await teamContext(tx, run); const outcome: Outcome = { run: current, room: readRoom(session.state), awards: [], timerMs: null };
  if (current.phase === 'pick') return saveTerritory(tx, session, run, closePick(settings, outcome, context, run.id), now);
  if (current.phase === 'battle') return saveTerritory(tx, session, run, closeQuestion(settings, outcome, context, run.id), now);
  if (current.phase === 'tiebreak') return saveTerritory(tx, session, run, closeTiebreak(settings, outcome, context), now);
  if (!timeout && current.battle && !current.battle.winner) return saveTerritory(tx, session, run, anotherQuestion(settings, outcome, run.id, context), now);
  return null;
}

/**
 * The end of the game (Next on the last scene): one screen more, Territory's end (board 25). Most countries wins; every
 * team's players get the points per country (routed as the teams' last round routed its points). Null: nothing to show.
 */
export async function territoryEnd(tx: Transaction, session: GameSession, definition: GameDefinition, run: StageRun, now: Date): Promise<Award[] | null> {
  const settings = territoryOn(definition); const room = readRoom(session.state);
  if (!settings || room.ended || !room.lineupId || !Object.keys(room.owners).length) return null;
  const rows = await tx.teamMember.findMany({ where: { lineupId: room.lineupId }, orderBy: { player: { joinedAt: 'asc' } } });
  const members = new Map<string, string[]>(); const teamOf = new Map<string, string>(); const captainOf = new Map<string, string>();
  for (const row of rows) { teamOf.set(row.playerId, row.teamId); members.set(row.teamId, [...(members.get(row.teamId) ?? []), row.playerId]); if (row.isCaptain) captainOf.set(row.teamId, row.playerId); }
  const context: TeamContext = { lineupId: room.lineupId, answers: 'everyone', points: room.points ?? 'both', teamOf, members, captainOf };
  const teams = await teamOrder(tx, [...new Set([...members.keys(), ...Object.values(room.owners)])]);
  const map = territoryMap(settings.map); const per = settings.perCountry ?? TERRITORY_POINTS.country;
  const current = readTerritory(run.presentation);
  // Most countries first; level at the top, the team that won the tie question (owner, 23 Dec 2026).
  const end = teams.map(team => ({ teamId: team.id, countries: landOf(room.owners, team.id), regions: ownedRegions(map, room.owners, team.id), amountMilli: (BigInt(per * landOf(room.owners, team.id)) * 1000n).toString() }))
    .sort((a, b) => b.countries - a.countries || Number(b.teamId === room.tiebreak) - Number(a.teamId === room.tiebreak));
  const blank: TerritoryRun = { round: room.rounds, phase: 'end', mover: null, candidates: [], battles: settings.battles !== false, seconds: 0, votes: {}, guesses: {} };
  // Two or more teams level on the most countries: one number question about a country on the map before the end.
  const tied = end.filter(row => row.countries === end[0]?.countries && members.has(row.teamId)).map(row => row.teamId);
  if (tied.length >= 2 && !room.tiebreak && current?.phase !== 'tiebreak') {
    const found = tieQuestion(settings, room.used);
    if (found) {
      const { battle: _battle, bonus: _bonus, ...rest } = current ?? blank;
      const tiebreak: Tiebreak = { teams: tied, country: found.country, asked: found.asked, picks: {}, locked: {} };
      return saveTerritory(tx, session, run, { run: { ...rest, phase: 'tiebreak', target: null, candidates: [], timed: true, tiebreak }, room: { ...room, used: [...room.used, found.asked.id] }, awards: [],
        timerMs: (settings.battleSeconds ?? TERRITORY_SECONDS.standard) * 1000 }, now);
    }
  }
  const base: TerritoryRun = current ? { ...current, phase: 'end', timed: undefined } as TerritoryRun : blank;
  const awards = end.flatMap(row => members.has(row.teamId) && row.countries && per ? route({ amountMilli: BigInt(row.amountMilli), stageRunId: run.id, awardKey: `territory:end:${row.teamId}`, reason: 'territory-end' }, { teamId: row.teamId }, context) : []);
  return saveTerritory(tx, session, run, { run: { ...base, end }, room: { ...room, ended: true }, awards, timerMs: null }, now);
}

// ---------- what each screen sees ----------
const counted = (record: Record<string, string>) => { const counts = new Map<string, number>(); for (const value of Object.values(record)) counts.set(value, (counts.get(value) ?? 0) + 1); return [...counts].map(([key, count]) => ({ key, count })); };
/**
 * The Territory step for one screen. Never the battle's answer before its question is decided; a team's live picks only
 * to that team (and the host); votes and guesses as counts, with the viewer's own.
 */
export async function territoryView(tx: Transaction, run: StageRun, state: unknown, definition: GameDefinition, viewer: { playerId: string | null; host: boolean }, context: TeamContext | null): Promise<TerritoryView | null> {
  const settings = territoryOn(definition); const current = readTerritory(run.presentation);
  if (!settings || !current) return null;
  const room = readRoom(state);
  const rows = await tx.sessionTeam.findMany({ where: { sessionId: run.sessionId }, select: { id: true, name: true, color: true }, orderBy: { createdAt: 'asc' } });
  const playing = new Set([...(context?.members.keys() ?? []), ...Object.values(room.owners), ...(current.end ?? []).map(row => row.teamId)]);
  const teams = rows.filter(team => playing.has(team.id)).map((team, index) => ({ teamId: team.id, name: team.name, color: team.color ?? defaultTeamColor(team.name, index), countries: landOf(room.owners, team.id),
    members: context?.members.get(team.id) ?? [], captainId: context?.captainOf.get(team.id) ?? null }));
  const ownTeam = viewer.playerId ? context?.teamOf.get(viewer.playerId) : undefined;
  const battle = current.battle;
  const question = battle?.asked.id ? questionById(settings, current.target!, battle.asked.id) : null;
  const decided = Boolean(battle?.outcome) || Boolean(battle?.winner);
  const order = battle?.asked.order;
  const tie = current.tiebreak; const tieAsked = tie ? questionById(settings, tie.country, tie.asked.id) : null;
  // How many Territory steps the game has (“Turn 4 of 10”).
  const turns = allStages(definition).filter(({ stage }) => 'after' in stage && stage.after?.territory).length;
  const seeTeam = (teamId: string) => viewer.host || ownTeam === teamId;
  return {
    map: settings.map, round: current.round, owners: room.owners, teams, phase: current.phase, mover: current.mover, ...(current.why ? { why: current.why } : {}),
    candidates: current.candidates, battles: current.battles,
    // The moving team sees its own taps; the others see their own guesses. Counts only, never who.
    ...(ownTeam === current.mover || viewer.host ? { votes: counted(current.votes) } : {}), ...(ownTeam && ownTeam !== current.mover || viewer.host ? { guesses: counted(current.guesses) } : {}),
    ...(viewer.playerId ? { ownVote: current.votes[viewer.playerId] ?? null, ownGuess: current.guesses[viewer.playerId] ?? battle?.winnerGuesses[viewer.playerId] ?? null } : {}),
    ...(viewer.playerId && ownTeam ? { captain: deciderOf(settings, current, context, ownTeam) === viewer.playerId } : {}),
    // Taking turns: who picks for every team; the moving team's next picker and its own taps by name.
    ...(settings.picks === 'turns' && current.pickers ? { pickers: Object.entries(current.pickers).map(([teamId, playerId]) => ({ teamId, playerId })), nextPicker: current.nextPicker ?? null } : {}),
    ...(settings.picks === 'turns' && (viewer.host || (ownTeam && ownTeam === current.mover)) ? { teamVotes: Object.entries(current.votes).map(([playerId, code]) => ({ playerId, code })) } : {}),
    ...(turns ? { turns } : {}),
    ...(tie ? { tiebreak: {
      teams: tie.teams, country: tie.country, question: { kind: 'number' as const, text: tieAsked?.texts ?? { en: '' }, ...(tieAsked?.unit ? { unit: tieAsked.unit } : {}) },
      locked: Object.keys(tie.locked),
      answered: tie.teams.map(teamId => { const list = context?.members.get(teamId) ?? []; return { teamId, count: list.filter(id => tie.picks[id]).length, of: list.length }; }),
      ...(ownTeam && tie.teams.includes(ownTeam) ? { teamPicks: (context?.members.get(ownTeam) ?? []).flatMap(id => tie.picks[id] ? [{ playerId: id, value: tie.picks[id]! }] : []) } : {}),
      ...(viewer.playerId ? { ownPick: tie.picks[viewer.playerId] ?? null } : {}),
      ...(tie.winner ? { answer: { number: tieAsked?.number ?? 0 }, ...(tie.answers ? { answers: tie.answers } : {}), winner: tie.winner, ...(tieAsked ? { source: tieAsked.source } : {}) } : {}),
    } } : {}),
    ...(current.target !== undefined ? { target: current.target } : {}), ...(current.taken ? { taken: current.taken } : {}),
    ...(current.heading ? { heading: current.heading } : {}), seconds: current.seconds,
    ...(battle && question ? { battle: {
      attacker: battle.attacker, defender: battle.defender, number: battle.number,
      question: { kind: question.kind, text: question.texts, ...(question.choices ? { choices: (order ?? question.choices.map((_, index) => index)).map(index => question.choices![index]!) } : {}), ...(question.unit ? { unit: question.unit } : {}) },
      locked: Object.keys(battle.locked),
      answered: [battle.attacker, battle.defender].map(teamId => { const list = context?.members.get(teamId) ?? []; return { teamId, count: list.filter(id => battle.picks[id]).length, of: list.length }; }),
      ...(ownTeam && seeTeam(ownTeam) && (ownTeam === battle.attacker || ownTeam === battle.defender) ? { teamPicks: (context?.members.get(ownTeam) ?? []).flatMap(id => battle.picks[id] ? [{ playerId: id, value: battle.picks[id]! }] : []) } : {}),
      ...(viewer.playerId ? { ownPick: battle.picks[viewer.playerId] ?? null } : {}),
      ...(decided ? { answer: answerOf(question, battle.asked), ...(battle.answers ? { answers: battle.answers } : {}), source: question.source } : {}),
      ...(battle.outcome ? { outcome: battle.outcome } : {}), ...(battle.winner ? { winner: battle.winner } : {}),
      history: battle.history.map(entry => ({ kind: entry.kind, outcome: entry.outcome })),
    } } : battle?.winner ? { battle: { attacker: battle.attacker, defender: battle.defender, number: 0, question: { kind: 'number' as const, text: { en: '' } }, locked: [], answered: [], winner: battle.winner, history: [] } } : {}),
    ...(current.bonus?.length ? { bonus: current.bonus } : {}), ...(current.end ? { end: current.end } : {}),
    perCountry: settings.perCountry ?? TERRITORY_POINTS.country, regionBonus: settings.regionBonus ?? TERRITORY_POINTS.region,
  };
}

/** The pure steps, for tests. */
export const territoryRules = { take, closePick, closeQuestion, anotherQuestion, endBattle, deciderOf, pickersFor, tiebreakAnswer, closeTiebreak };
