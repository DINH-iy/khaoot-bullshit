import { z } from 'zod';
import { DRAW_FRAMES_MAX, DRAW_PHASES, DRAW_VERDICTS, drawingPlan, drawVoteMs, EdgeSchema, linesUpScore, partsInTurn, PartSchema, type DrawTogetherSettings, type DrawVerdict, type EdgeMark } from '@party/contracts';
import { requireGame } from '../../game/errors.js';

/**
 * Draw together on the server: the whole round as one table (kept with the round, never sent to a screen as it is) and
 * every move as a pure step from one table to the next. The round's own timer is the clock of the step it is in:
 * a move says how long the next step lasts (`timer`), and the timer running out is a move too (`timeUp`).
 */
const Id = z.string().uuid();
const TeamSchema = z.object({ teamId: Id, members: z.array(Id), captainId: Id.nullable(), ideas: z.array(z.string()), picks: z.record(Id, z.number().int().min(0)), idea: z.string().nullable() }).strict();
const StoredPartSchema = PartSchema.extend({ turn: z.number().int(), paper: z.number().int(), part: z.number().int(), teamId: Id, playerId: Id, by: Id.optional(), refused: z.array(Id).optional(),
  done: z.boolean(), assets: z.array(Id).max(DRAW_FRAMES_MAX), edges: z.array(EdgeSchema).optional() }).strict();
export type StoredPart = z.infer<typeof StoredPartSchema>;
const Verdict = z.enum(DRAW_VERDICTS);
export const TogetherTableSchema = z.object({
  phase: z.enum(DRAW_PHASES), turn: z.number().int().min(0), turns: z.number().int().min(1), show: z.number().int().min(0),
  phaseMs: z.number().int().nullable(), voteAt: z.string().datetime().nullable(), playedAt: z.string().datetime().nullable(),
  // Without a host (the arcade) every step moves on by itself and the team that drew decides.
  auto: z.boolean(),
  teams: z.array(TeamSchema), away: z.array(Id), ready: z.array(Id), parts: z.array(StoredPartSchema), order: z.array(Id),
  // Ideas already dealt this round, also the ones a team swapped for new ones.
  dealt: z.array(z.string()),
  guesses: z.array(z.object({ show: z.number().int(), teamId: Id, playerId: Id, text: z.string() }).strict()),
  votes: z.array(z.object({ show: z.number().int(), playerId: Id, forId: Id }).strict()),
  bets: z.array(z.object({ show: z.number().int(), playerId: Id, yes: z.boolean() }).strict()),
  verdictVotes: z.array(z.object({ show: z.number().int(), playerId: Id, teamId: Id, verdict: Verdict }).strict()),
  sent: z.array(z.object({ show: z.number().int(), teamId: Id, byId: Id.nullable(), text: z.string().nullable(), verdict: Verdict.nullable() }).strict()),
}).strict();
export type TogetherTable = z.infer<typeof TogetherTableSchema>;
type Team = TogetherTable['teams'][number];

export const PICK_MS = 20_000; export const READY_MS = 5_000; export const SCENE_MS = 6_000; export const JUDGE_MS = 20_000; export const ANSWER_MS = 9_000;
/** After the time is up a phone still sends what it has drawn: it stores its pictures first, then says so. */
export const PART_GRACE_MS = 4_000;
export interface Step { table: TogetherTable; /** How long the step it is in now lasts (null: until the host goes on); absent: the clock runs on. */ timer?: number | null }

/** The round as it begins: every team gets its ideas. Fewer than two teams with someone in them: it does not start. */
export function openTogether(settings: DrawTogetherSettings, teams: readonly { teamId: string; members: string[]; captainId: string | null }[], ideas: readonly string[][], auto: boolean): TogetherTable {
  const playing = teams.filter(team => team.members.length); const blocked = playing.length < 2;
  // Every team draws as often: only a scene each depends on the team, and that is one turn.
  const turns = drawingPlan(settings, 1).turns;
  return { phase: blocked ? 'blocked' : 'pick', turn: 0, turns, show: 0, phaseMs: blocked ? null : PICK_MS, voteAt: null, playedAt: null, auto,
    teams: playing.map((team, index) => ({ ...team, ideas: ideas[index] ?? [], picks: {}, idea: null })), away: [], ready: [], parts: [], order: playing.map(team => team.teamId),
    dealt: ideas.flat(), guesses: [], votes: [], bets: [], verdictVotes: [], sent: [] };
}
export const decidesItself = (table: TogetherTable, settings: DrawTogetherSettings) => table.auto || settings.decides === 'drawers';
export const teamOf = (table: TogetherTable, playerId: string | null) => playerId === null ? undefined : table.teams.find(team => team.members.includes(playerId));
const here = (table: TogetherTable, team: Team) => team.members.filter(id => !table.away.includes(id));
export const drawerNow = (part: StoredPart) => part.by ?? part.playerId;
export const shownTeam = (table: TogetherTable) => table.order[table.show];
const currentParts = (table: TogetherTable) => table.parts.filter(part => part.turn === table.turn);
/** Most votes; a tie goes to the captain's choice, else to the first in `options`. */
function mostVotes<T>(options: readonly T[], votes: readonly { by: string; option: T }[], captainId: string | null, same: (a: T, b: T) => boolean = (a, b) => a === b): T | null {
  if (!votes.length) return null;
  const counts = options.map(option => ({ option, count: votes.filter(vote => same(vote.option, option)).length }));
  const top = Math.max(...counts.map(entry => entry.count)); const tied = counts.filter(entry => entry.count === top);
  const captain = votes.find(vote => vote.by === captainId);
  return (tied.length > 1 && captain ? tied.find(entry => same(entry.option, captain.option)) : undefined)?.option ?? tied[0]?.option ?? null;
}
const captainHere = (table: TogetherTable, team: Team) => team.captainId && !table.away.includes(team.captainId) ? team.captainId : null;

function pickedIdea(table: TogetherTable, team: Team): string | null {
  const index = mostVotes(team.ideas.map((_, at) => at), Object.entries(team.picks).filter(([id]) => team.members.includes(id)).map(([by, option]) => ({ by, option })), captainHere(table, team));
  return team.ideas[index ?? 0] ?? null;
}
const teamPicked = (table: TogetherTable, team: Team) => { const present = here(table, team); return present.length > 0 && present.every(id => team.picks[id] !== undefined); };

function toTurn(table: TogetherTable, settings: DrawTogetherSettings, turn: number): Step {
  const parts = table.teams.flatMap(team => {
    // Everyone who is here draws; a team that is gone altogether keeps its places, for when they come back.
    const present = here(table, team); const players = present.length ? present : team.members;
    return partsInTurn(settings, players, turn).map(part => ({ ...part, turn, teamId: team.teamId, done: false, assets: [] as string[] }));
  });
  return { table: { ...table, phase: 'ready', turn, phaseMs: READY_MS, ready: [], parts: [...table.parts, ...parts] }, timer: READY_MS };
}
function toDraw(table: TogetherTable, settings: DrawTogetherSettings): Step {
  const ms = settings.drawSeconds * 1000;
  return { table: { ...table, phase: 'draw', phaseMs: ms }, timer: ms };
}
const drawn = (part: StoredPart) => part.assets.length > 0;
/** A team's drawing: its papers in order, without the ones nobody drew on. */
export const papersOf = (table: TogetherTable, teamId: string, upToTurn = Infinity) => {
  const parts = table.parts.filter(part => part.teamId === teamId && part.turn <= upToTurn);
  return [...new Set(parts.map(part => part.paper))].sort((a, b) => a - b).map(paper => ({ paper, parts: parts.filter(part => part.paper === paper).sort((a, b) => a.part - b.part) })).filter(entry => entry.parts.some(drawn));
};
function toScene(table: TogetherTable): Step {
  // Nobody drew anything at all in this turn: nothing to play.
  const played: TogetherTable = { ...table, phase: 'scene', phaseMs: SCENE_MS };
  return { table: played, timer: currentParts(table).some(drawn) ? SCENE_MS : 1 };
}
function toShow(table: TogetherTable, settings: DrawTogetherSettings, show: number, now: Date): Step {
  if (show >= table.order.length) return { table: { ...table, phase: 'end', phaseMs: null, voteAt: null }, timer: null };
  const ms = settings.guessSeconds * 1000;
  return { table: { ...table, phase: 'guess', show, phaseMs: ms, playedAt: now.toISOString(), voteAt: new Date(now.getTime() + ms - drawVoteMs(settings.guessSeconds)).toISOString() }, timer: ms };
}
const afterScene = (table: TogetherTable, settings: DrawTogetherSettings, now: Date): Step => table.turn + 1 < table.turns ? toTurn(table, settings, table.turn + 1)
  // Only drawings with something on them come on the big screen.
  : toShow({ ...table, order: table.order.filter(teamId => papersOf(table, teamId).length) }, settings, 0, now);

export const guessingTeams = (table: TogetherTable) => table.teams.filter(team => team.teamId !== shownTeam(table));
const guessesOf = (table: TogetherTable, teamId: string) => table.guesses.filter(guess => guess.show === table.show && guess.teamId === teamId);
export const teamVotes = (table: TogetherTable, teamId: string) => { const team = table.teams.find(entry => entry.teamId === teamId); return table.votes.filter(vote => vote.show === table.show && team?.members.includes(vote.playerId)); };
/** A team chooses once everyone here has written, or when the last part of the time begins. */
export const teamVoting = (table: TogetherTable, team: Team, now: Date) => guessesOf(table, team.teamId).length > 0 && (here(table, team).every(id => guessesOf(table, team.teamId).some(guess => guess.playerId === id))
  || (table.voteAt !== null && now.getTime() >= Date.parse(table.voteAt)));
export function teamSent(table: TogetherTable, team: Team): boolean {
  const guesses = guessesOf(table, team.teamId); const present = here(table, team); const votes = teamVotes(table, team.teamId);
  if (!present.length) return true;
  if (!present.every(id => guesses.some(guess => guess.playerId === id))) return guesses.length > 0 && present.every(id => votes.some(vote => vote.playerId === id));
  // Everyone wrote. One guess, or all the same: there is nothing to choose.
  return guesses.length <= 1 || new Set(guesses.map(guess => guess.text.toLowerCase())).size === 1 || present.every(id => votes.some(vote => vote.playerId === id));
}
function toJudge(table: TogetherTable, settings: DrawTogetherSettings): Step {
  const sent = guessingTeams(table).map(team => {
    const guesses = guessesOf(table, team.teamId);
    const best = mostVotes(guesses.map(guess => guess.playerId), teamVotes(table, team.teamId).map(vote => ({ by: vote.playerId, option: vote.forId })), captainHere(table, team)) ?? guesses[0]?.playerId;
    const guess = guesses.find(entry => entry.playerId === best);
    // Nobody guessed: Not it.
    return { show: table.show, teamId: team.teamId, byId: guess?.playerId ?? null, text: guess?.text ?? null, verdict: guess ? null : 'no' as const };
  });
  const next: TogetherTable = { ...table, sent: [...table.sent.filter(entry => entry.show !== table.show), ...sent], voteAt: null };
  if (sent.every(entry => entry.verdict)) return toAnswer(next, settings);
  const timer = decidesItself(table, settings) ? JUDGE_MS : null;
  return { table: { ...next, phase: 'judge', phaseMs: timer }, timer };
}
function toAnswer(table: TogetherTable, _settings: DrawTogetherSettings): Step {
  const timer = table.auto ? ANSWER_MS : null;
  return { table: { ...table, phase: 'answer', phaseMs: timer }, timer };
}
/** The team that drew has voted (or its time is up): most votes per guess; a tie goes to the captain, else to the kindest. */
function decided(table: TogetherTable): TogetherTable {
  const drawers = table.teams.find(team => team.teamId === shownTeam(table));
  return { ...table, sent: table.sent.map(entry => entry.show !== table.show || entry.verdict ? entry : { ...entry,
    verdict: mostVotes<DrawVerdict>(['got', 'close', 'no'], table.verdictVotes.filter(vote => vote.show === table.show && vote.teamId === entry.teamId && drawers?.members.includes(vote.playerId)).map(vote => ({ by: vote.playerId, option: vote.verdict })),
      drawers ? captainHere(table, drawers) : null) ?? 'no' }) };
}

/** After every move: goes on by itself once nobody has anything left to do in this step. */
function settle(step: Step, settings: DrawTogetherSettings, now: Date): Step {
  const { table } = step;
  if (table.phase === 'pick') {
    if (!table.teams.every(team => teamPicked(table, team) || !here(table, team).length) || table.teams.every(team => !here(table, team).length)) return step;
    return toTurn({ ...table, teams: table.teams.map(team => ({ ...team, idea: pickedIdea(table, team) })) }, settings, 0);
  }
  if (table.phase === 'ready') {
    const drawers = currentParts(table).map(drawerNow).filter(id => !table.away.includes(id));
    return drawers.length && drawers.every(id => table.ready.includes(id)) ? toDraw(table, settings) : step;
  }
  if (table.phase === 'draw') {
    // The part of someone who left waits for a teammate's yes, until everyone here has said no.
    const waits = currentParts(table).some(part => {
      if (part.done) return false; if (!table.away.includes(drawerNow(part))) return true;
      const team = table.teams.find(entry => entry.teamId === part.teamId)!;
      return here(table, team).some(id => !part.refused?.includes(id));
    });
    return waits || !currentParts(table).some(part => part.done) ? step : toScene(table);
  }
  if (table.phase === 'guess') {
    const teams = guessingTeams(table);
    return teams.some(team => here(table, team).length) && teams.every(team => teamSent(table, team)) ? toJudge(table, settings) : step;
  }
  if (table.phase === 'judge' && decidesItself(table, settings)) {
    const drawers = table.teams.find(team => team.teamId === shownTeam(table)); const present = drawers ? here(table, drawers) : [];
    const open = table.sent.filter(entry => entry.show === table.show && entry.text !== null);
    const all = present.length > 0 && present.every(id => open.every(entry => table.verdictVotes.some(vote => vote.show === table.show && vote.playerId === id && vote.teamId === entry.teamId)));
    return all ? toAnswer(decided(table), settings) : step;
  }
  void now;
  return step;
}

/** The step's time is up, or the host goes on now. */
export function goOn(table: TogetherTable, settings: DrawTogetherSettings, now: Date): Step {
  if (table.phase === 'blocked') return { table: { ...table, phase: 'end' }, timer: null };
  if (table.phase === 'pick') return toTurn({ ...table, teams: table.teams.map(team => ({ ...team, idea: pickedIdea(table, team) })) }, settings, 0);
  if (table.phase === 'ready') return toDraw(table, settings);
  if (table.phase === 'draw') return toScene(table);
  if (table.phase === 'scene') return afterScene(table, settings, now);
  if (table.phase === 'guess') return toJudge(table, settings);
  if (table.phase === 'judge') {
    if (decidesItself(table, settings)) return toAnswer(decided(table), settings);
    requireGame(table.sent.every(entry => entry.show !== table.show || entry.verdict), 'DECISION_PENDING');
    return toAnswer(table, settings);
  }
  if (table.phase === 'answer') return toShow(table, settings, table.show + 1, now);
  requireGame(false, 'INVALID_STATE');
  return { table };
}

export interface TogetherMove {
  action: 'pick' | 'ready' | 'done' | 'change' | 'take' | 'guess' | 'vote' | 'bet' | 'verdict' | 'next' | 'answer' | 'ideas' | 'replay' | 'away';
  phase?: typeof DRAW_PHASES[number] | undefined; turn?: number | undefined; show?: number | undefined; idea?: number | undefined; paper?: number | undefined; part?: number | undefined; assets?: string[] | undefined;
  yes?: boolean | undefined; text?: string | undefined; playerId?: string | undefined; teamId?: string | undefined; verdict?: DrawVerdict | undefined; players?: string[] | undefined;
}
/** What the caller looks up for a move: where the lines reach the edges, and new ideas for a team. */
export interface MoveHelp { edges?: EdgeMark[] | undefined; ideas?: string[] | undefined }

/** One move. `actor`: the player, or null for the host and the server itself. */
export function togetherMove(table: TogetherTable, settings: DrawTogetherSettings, move: TogetherMove, actor: string | null, now: Date, help: MoveHelp = {}): Step {
  const done = (next: Partial<TogetherTable>) => settle({ table: { ...table, ...next } }, settings, now);
  if (actor === null) {
    if (move.action === 'next') {
      // Bound to what the host saw: a double tap never skips a step.
      requireGame(move.phase === table.phase && (move.turn ?? table.turn) === table.turn && (move.show ?? table.show) === table.show, 'INVALID_STATE');
      return goOn(table, settings, now);
    }
    if (move.action === 'answer') { requireGame(table.phase === 'judge' && move.show === table.show, 'INVALID_STATE'); return goOn(table, settings, now); }
    if (move.action === 'verdict') {
      requireGame(table.phase === 'judge' && !decidesItself(table, settings) && move.show === table.show && move.verdict, 'INVALID_STATE');
      requireGame(table.sent.some(entry => entry.show === table.show && entry.teamId === move.teamId && entry.text !== null), 'INVALID_SUBMISSION');
      return { table: { ...table, sent: table.sent.map(entry => entry.show === table.show && entry.teamId === move.teamId ? { ...entry, verdict: move.verdict! } : entry) } };
    }
    if (move.action === 'ideas') {
      requireGame(table.phase === 'pick' && help.ideas?.length && table.teams.some(team => team.teamId === move.teamId), 'INVALID_STATE');
      return { table: { ...table, dealt: [...table.dealt, ...help.ideas!], teams: table.teams.map(team => team.teamId === move.teamId ? { ...team, ideas: help.ideas!, picks: {} } : team) } };
    }
    if (move.action === 'replay') { requireGame(['guess', 'judge', 'answer'].includes(table.phase) && move.show === table.show, 'INVALID_STATE'); return { table: { ...table, playedAt: now.toISOString() } }; }
    requireGame(move.action === 'away' && move.players, 'INVALID_STATE');
    const away = table.teams.flatMap(team => team.members).filter(id => move.players!.includes(id));
    // Someone who is back draws their own part again, unless a teammate finished it already.
    const parts = table.parts.map(part => part.turn === table.turn && part.by && !part.done && !away.includes(part.playerId) ? (({ by: _by, refused: _refused, ...own }) => own)(part) : part);
    return done({ away, parts });
  }
  const team = teamOf(table, actor); requireGame(team, 'INELIGIBLE');
  if (move.action === 'pick') {
    requireGame(table.phase === 'pick', 'INVALID_STATE'); requireGame(move.idea !== undefined && move.idea < team!.ideas.length, 'INVALID_SUBMISSION');
    return done({ teams: table.teams.map(entry => entry === team ? { ...entry, picks: { ...entry.picks, [actor]: move.idea! } } : entry) });
  }
  if (move.action === 'ready') { requireGame(table.phase === 'ready' && move.turn === table.turn, 'INVALID_STATE'); return done({ ready: [...new Set([...table.ready, actor])] }); }
  if (move.action === 'done' || move.action === 'change' || move.action === 'take') {
    requireGame(table.phase === 'draw' && move.turn === table.turn, 'INVALID_STATE');
    const part = currentParts(table).find(entry => entry.teamId === team!.teamId && entry.paper === move.paper && entry.part === move.part);
    requireGame(part, 'INVALID_SUBMISSION');
    const put = (next: StoredPart) => done({ parts: table.parts.map(entry => entry === part ? next : entry) });
    if (move.action === 'take') {
      requireGame(drawerNow(part!) !== actor && table.away.includes(drawerNow(part!)) && !part!.done, 'INVALID_STATE');
      return put(move.yes ? { ...part!, by: actor } : { ...part!, refused: [...new Set([...(part!.refused ?? []), actor])] });
    }
    requireGame(drawerNow(part!) === actor, 'INELIGIBLE');
    if (move.action === 'change') { requireGame(part!.done, 'INVALID_STATE'); return { table: { ...table, parts: table.parts.map(entry => entry === part ? { ...part!, done: false } : entry) } }; }
    requireGame((move.assets?.length ?? 0) <= (settings.moving ? DRAW_FRAMES_MAX : 1), 'INVALID_SUBMISSION');
    return put({ ...part!, done: true, assets: move.assets ?? [], ...(help.edges ? { edges: help.edges } : {}) });
  }
  requireGame(move.show === table.show, 'INVALID_STATE');
  const drew = team!.teamId === shownTeam(table);
  if (move.action === 'bet') {
    requireGame(table.phase === 'guess' && drew && move.yes !== undefined, 'INVALID_STATE');
    return { table: { ...table, bets: [...table.bets.filter(bet => bet.show !== table.show || bet.playerId !== actor), { show: table.show, playerId: actor, yes: move.yes! }] } };
  }
  if (move.action === 'verdict') {
    requireGame(table.phase === 'judge' && drew && decidesItself(table, settings), 'INVALID_STATE');
    requireGame(move.verdict && table.sent.some(entry => entry.show === table.show && entry.teamId === move.teamId && entry.text !== null), 'INVALID_SUBMISSION');
    return done({ verdictVotes: [...table.verdictVotes.filter(vote => vote.show !== table.show || vote.playerId !== actor || vote.teamId !== move.teamId), { show: table.show, playerId: actor, teamId: move.teamId!, verdict: move.verdict! }] });
  }
  requireGame(table.phase === 'guess' && !drew, 'INVALID_STATE');
  if (move.action === 'guess') {
    requireGame(move.text, 'INVALID_SUBMISSION'); requireGame(!teamVoting(table, team!, now), 'TOO_LATE');
    const old = table.guesses.findIndex(guess => guess.show === table.show && guess.playerId === actor);
    const guess = { show: table.show, teamId: team!.teamId, playerId: actor, text: move.text! };
    // A changed guess keeps its place: the first one written wins a tie.
    return done({ guesses: old < 0 ? [...table.guesses, guess] : table.guesses.map((entry, index) => index === old ? guess : entry) });
  }
  requireGame(move.action === 'vote', 'FORBIDDEN');
  requireGame(teamVoting(table, team!, now), 'INVALID_STATE');
  requireGame(guessesOf(table, team!.teamId).some(guess => guess.playerId === move.playerId), 'INVALID_SUBMISSION');
  return done({ votes: [...table.votes.filter(vote => vote.show !== table.show || vote.playerId !== actor), { show: table.show, playerId: actor, forId: move.playerId! }] });
}

/** Players who joined the teams since: they guess right away and draw from the next scene on. */
export function withMembers(table: TogetherTable, members: ReadonlyMap<string, readonly string[]>): TogetherTable {
  const teams = table.teams.map(team => { const known = members.get(team.teamId); return known && known.some(id => !team.members.includes(id)) ? { ...team, members: [...team.members, ...known.filter(id => !team.members.includes(id))] } : team; });
  return teams.some((team, index) => team !== table.teams[index]) ? { ...table, teams } : table;
}

/** How well one paper's lines meet, 0–100 (null: nothing to compare). */
export const paperLines = (parts: readonly StoredPart[]) => linesUpScore(parts.map(part => ({ rect: part, edges: part.edges ?? [] })));
export function teamLines(table: TogetherTable, teamId: string): number | null {
  const scores = papersOf(table, teamId).map(entry => paperLines(entry.parts)).filter(score => score !== null);
  return scores.length ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length) : null;
}

export interface Earned { key: string; reason: string; points: number; teamId?: string; playerId?: string }
const recognised = (table: TogetherTable, show: number): DrawVerdict => { const verdicts = table.sent.filter(entry => entry.show === show).map(entry => entry.verdict); return verdicts.includes('got') ? 'got' : verdicts.includes('close') ? 'close' : 'no'; };
/** Drawings whose answer has been shown. */
export const answeredShows = (table: TogetherTable) => table.phase === 'answer' ? table.show + 1 : table.phase === 'end' ? table.order.length : table.show;
export function betWon(table: TogetherTable, show: number, playerId: string): boolean | null {
  const bet = table.bets.find(entry => entry.show === show && entry.playerId === playerId);
  return bet ? bet.yes === (recognised(table, show) !== 'no') : null;
}
/**
 * The points of every answered drawing: each guessing team for its own guess, the team that drew once (for the best
 * verdict, whatever the number of teams), and everyone whose bet was right. At the end the best fit, if it counts.
 */
export function togetherPoints(table: TogetherTable, settings: DrawTogetherSettings): Earned[] {
  const { points } = settings; const earned: Earned[] = [];
  for (let show = 0; show < Math.min(answeredShows(table), table.order.length); show++) {
    for (const entry of table.sent.filter(sent => sent.show === show)) if (entry.verdict === 'got' || entry.verdict === 'close')
      earned.push({ key: `guess:${show}`, reason: 'Drawing guessed', teamId: entry.teamId, points: entry.verdict === 'got' ? points.gotIt : points.close });
    const best = recognised(table, show); const drew = table.order[show]!;
    if (best !== 'no') earned.push({ key: `drew:${show}`, reason: 'Drawing recognised', teamId: drew, points: best === 'got' ? points.drawersGotIt : points.drawersClose });
    for (const bet of table.bets.filter(entry => entry.show === show)) if (betWon(table, show, bet.playerId)) earned.push({ key: `bet:${show}`, reason: 'Right bet', playerId: bet.playerId, points: points.bet });
  }
  if (table.phase === 'end' && settings.linesUp && settings.sees !== 'everything' && settings.way === 'paper') {
    const lines = table.teams.map(team => ({ teamId: team.teamId, score: teamLines(table, team.teamId) })).filter(entry => entry.score !== null);
    const top = Math.max(0, ...lines.map(entry => entry.score!));
    if (top > 0) for (const entry of lines.filter(line => line.score === top)) earned.push({ key: 'lines', reason: 'Lines up best', teamId: entry.teamId, points: points.linesUp });
  }
  return earned.filter(entry => entry.points > 0);
}
