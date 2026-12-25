import type { DrawScene, DrawTogetherSettings, DrawTogetherView } from '@party/contracts';
import { answeredShows, betWon, decidesItself, drawerNow, paperLines, papersOf, shownTeam, teamLines, teamOf, teamSent, teamVotes, togetherPoints, type StoredPart, type TogetherTable } from './rules.js';
import { partsInTurn } from '@party/contracts';

/**
 * What one screen may see of Draw together. Everyone: who is busy and who is done. A player: their own team's ideas,
 * drawing, guesses and votes. The shared screen: a drawing from the moment it is guessed. The host: everything.
 * The idea reaches the guessing teams, and a guess the team that drew, only with the answer.
 */
export function togetherView(table: TogetherTable, settings: DrawTogetherSettings, viewer: { playerId: string | null; host: boolean }, names: ReadonlyMap<string, string>): DrawTogetherView {
  const shown = shownTeam(table); const showing = ['guess', 'judge', 'answer'].includes(table.phase) && shown !== undefined;
  const withLines = settings.sees !== 'everything' && settings.way === 'paper';
  const scenes = (teamId: string): DrawScene[] => papersOf(table, teamId).map(entry => scene(entry.paper, entry.parts, withLines));
  const earned = togetherPoints(table, settings);
  const place = ({ paper, part, x, y, w, h, playerId, by, done }: StoredPart) => ({ paper, part, x, y, w, h, playerId, ...(by ? { by } : {}), done });
  const now = (teamId: string) => table.phase === 'ready' || table.phase === 'draw' || table.phase === 'scene' ? table.parts.filter(part => part.turn === table.turn && part.teamId === teamId) : [];
  const mine = teamOf(table, viewer.playerId);
  const decides = decidesItself(table, settings);
  const sentNow = table.sent.filter(entry => entry.show === table.show).map(({ teamId, text, byId }) => ({ teamId, text, byId }));
  // The team that drew hears the guess with the answer, unless it decides itself.
  const seesSent = table.phase === 'judge' && (!mine || viewer.host || mine.teamId !== shown || decides);
  return {
    phase: table.phase, turn: table.turn, turns: table.turns, show: table.show, shows: table.order.length, phaseMs: table.phaseMs, voteAt: table.phase === 'guess' ? table.voteAt : null, playedAt: showing ? table.playedAt : null,
    teams: table.teams.map(team => ({ teamId: team.teamId, name: names.get(team.teamId) ?? 'Team', members: team.members, away: team.members.filter(id => table.away.includes(id)),
      picked: Object.keys(team.picks), chosen: team.idea !== null || team.members.filter(id => !table.away.includes(id)).every(id => team.picks[id] !== undefined),
      papers: new Set(now(team.teamId).map(part => part.paper)).size, parts: now(team.teamId).map(place),
      wrote: table.phase === 'guess' ? table.guesses.filter(guess => guess.show === table.show && guess.teamId === team.teamId).map(guess => guess.playerId) : [],
      voted: table.phase === 'guess' ? teamVotes(table, team.teamId).map(vote => vote.playerId) : [],
      earned: earned.filter(point => point.teamId === team.teamId || (point.playerId !== undefined && team.members.includes(point.playerId))).reduce((sum, point) => sum + point.points, 0),
      sent: table.phase === 'guess' ? team.teamId !== shown && teamSent(table, team) : table.phase === 'judge' && team.teamId !== shown })),
    film: showing ? { teamId: shown, scenes: scenes(shown) } : null,
    ...(seesSent ? { sent: viewer.playerId && mine && mine.teamId !== shown ? sentNow.filter(entry => entry.teamId === mine.teamId) : sentNow } : {}),
    answers: table.order.slice(0, Math.min(answeredShows(table), table.order.length)).map((teamId, show) => ({ teamId, idea: table.teams.find(team => team.teamId === teamId)?.idea ?? '', scenes: scenes(teamId),
      guesses: table.sent.filter(entry => entry.show === show).map(entry => ({ teamId: entry.teamId, text: entry.text, byId: entry.byId, verdict: entry.verdict ?? 'no',
        points: earned.find(point => point.key === `guess:${show}` && point.teamId === entry.teamId)?.points ?? 0 })),
      points: earned.find(point => point.key === `drew:${show}`)?.points ?? 0, ...(withLines ? { lines: teamLines(table, teamId) } : {}) })),
    ...(mine && viewer.playerId ? { own: ownView(table, settings, mine, viewer.playerId, withLines) } : {}),
    ...(viewer.host ? { host: { teams: table.teams.map(team => ({ teamId: team.teamId, ideas: team.ideas, idea: team.idea, parts: now(team.teamId).map(part => ({ ...place(part), ...(part.assets.length ? { assets: part.assets } : {}) })) })),
      guesses: table.guesses.filter(guess => guess.show === table.show && showing).map(({ teamId, playerId, text }) => ({ teamId, playerId, text })),
      verdicts: table.sent.flatMap(entry => entry.show === table.show && entry.verdict ? [{ teamId: entry.teamId, verdict: entry.verdict }] : []) } } : {}),
  };
}
const scene = (paper: number, parts: readonly StoredPart[], lines: boolean): DrawScene => ({ paper, parts: parts.map(({ x, y, w, h, assets }) => ({ x, y, w, h, assets })), ...(lines ? { lines: paperLines(parts) } : {}) });

function ownView(table: TogetherTable, settings: DrawTogetherSettings, team: TogetherTable['teams'][number], playerId: string, withLines: boolean): NonNullable<DrawTogetherView['own']> {
  // While the pencils move, a part of someone else is only sent when this round shows everything.
  const drawing = table.phase === 'ready' || table.phase === 'draw';
  const visible = (part: StoredPart) => !drawing || part.turn < table.turn || drawerNow(part) === playerId || (settings.sees === 'everything' && settings.way === 'paper');
  const parts = table.parts.filter(part => part.teamId === team.teamId).map(part => visible(part) ? part : { ...part, assets: [] });
  const papers = [...new Set(parts.map(part => part.paper))].sort((a, b) => a - b).map(paper => ({ paper, parts: parts.filter(part => part.paper === paper) }));
  const next = table.phase === 'scene' && table.turn + 1 < table.turns ? partsInTurn(settings, team.members.filter(id => !table.away.includes(id)), table.turn + 1).find(part => part.playerId === playerId) ?? null : null;
  const drew = shownTeam(table) === team.teamId;
  return { teamId: team.teamId, ideas: table.phase === 'pick' ? team.ideas : [], picks: table.phase === 'pick' ? Object.entries(team.picks).map(([id, idea]) => ({ playerId: id, idea })) : [], idea: team.idea,
    ready: table.ready.includes(playerId),
    scenes: drawing || table.phase === 'scene' ? papers.map(entry => scene(entry.paper, entry.parts, withLines && (!drawing || entry.parts[0]!.turn < table.turn))) : [],
    offers: table.phase === 'draw' ? table.parts.filter(part => part.turn === table.turn && part.teamId === team.teamId && !part.done && table.away.includes(drawerNow(part)) && !part.refused?.includes(playerId))
      .map(part => ({ paper: part.paper, part: part.part, playerId: drawerNow(part) })) : [],
    next, drew,
    guesses: table.phase === 'guess' && !drew ? table.guesses.filter(guess => guess.show === table.show && guess.teamId === team.teamId).map(guess => ({ playerId: guess.playerId, text: guess.text })) : [],
    votes: table.phase === 'guess' && !drew ? teamVotes(table, team.teamId).map(vote => ({ playerId: vote.playerId, forId: vote.forId })) : [],
    bet: table.bets.find(bet => bet.show === table.show && bet.playerId === playerId)?.yes ?? null,
    verdicts: drew && table.phase === 'judge' ? table.verdictVotes.filter(vote => vote.show === table.show && team.members.includes(vote.playerId)).map(vote => ({ playerId: vote.playerId, teamId: vote.teamId, verdict: vote.verdict })) : [],
    betWon: table.phase === 'answer' ? betWon(table, table.show, playerId) : null };
}

/**
 * Who may open a picture of this round: the team that drew it (a neighbour's part only once this screen would show it),
 * the shared screen and the others from the moment its drawing is guessed, the host always.
 */
export function mayOpenPart(table: TogetherTable, settings: DrawTogetherSettings, assetId: string, viewer: { playerId: string | null; host: boolean }): boolean {
  if (viewer.host) return true;
  const view = togetherView(table, settings, viewer, new Map());
  return [view.film?.scenes ?? [], ...view.answers.map(answer => answer.scenes), view.own?.scenes ?? []].some(list => list.some(entry => entry.parts.some(part => part.assets.includes(assetId))));
}
