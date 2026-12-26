import { leadersNow, newLeader, type RoomSnapshot } from '@party/contracts';
import { quizReveal } from '../room/reveal-stage.js';
import { ROUNDS, seat } from '../results/rounds/shared.js';
import type { Entrant, Stage } from '../results/model.js';
import type { IconName } from '../presentation/icons.js';
import { momentText } from './words.js';

// What the small moments show, from what the server already sends for these steps. Nothing here is asked of the server anew.

export type Step = NonNullable<Stage['step']>;
type Kind = { icon: IconName; tint: number; name: string };

/** The kind of scene on its title card: its picture, one of the style's answer colours, and its name. */
export function sceneKind(stage: Stage): Kind {
  const kind = (icon: IconName, tint: number, name: Parameters<typeof momentText>[0]): Kind => ({ icon, tint, name: momentText(name) });
  if (stage.kind === 'collect') {
    switch (stage.input?.kind) {
      case 'text': return kind('pencil', ROUNDS.writing.tint, 'kindWriting');
      case 'drawing': return kind('brush', 4, 'kindDrawing');
      case 'media': return kind(ROUNDS.pictures.icon, 6, 'kindMedia');
      case 'order': return kind(ROUNDS.order.icon, ROUNDS.order.tint, 'kindOrder');
      case 'number': return kind(ROUNDS.number.icon, ROUNDS.number.tint, 'kindNumber');
      default: return stage.media?.kind === 'audio' ? kind('music', 5, 'kindMusic') : kind(ROUNDS.quiz.icon, ROUNDS.quiz.tint, 'kindQuiz');
    }
  }
  switch (stage.kind) {
    case 'challenge': return kind(ROUNDS.challenge.icon, ROUNDS.challenge.tint, 'kindChallenge');
    case 'quizboard': return kind(ROUNDS.board.icon, ROUNDS.board.tint, 'kindQuizBoard');
    case 'vote': return kind(ROUNDS.votes.icon, ROUNDS.poll.tint, 'kindVote');
    case 'duel': return kind(ROUNDS.duel.icon, ROUNDS.duel.tint, 'kindDuel');
    case 'whowrote': return kind(ROUNDS.wrote.icon, ROUNDS.wrote.tint, 'kindWhoWrote');
    case 'aboutplayer': return kind(ROUNDS.about.icon, ROUNDS.about.tint, 'kindAboutPlayer');
    case 'mostlikely': return kind(ROUNDS.likely.icon, ROUNDS.likely.tint, 'kindMostLikely');
    case 'teams': return kind('users', 2, 'kindTeams');
    default: return kind(ROUNDS.quiz.icon, ROUNDS.quiz.tint, 'kindQuiz');
  }
}

/** Where the scene is: the question's own number where the room counts questions, else the scene's. */
export function whereInGame(state: RoomSnapshot, step: Step | undefined): { text: string; at: { number: number; count: number } | null } | null {
  const place = state.questionNumber ?? step?.scene; if (!place) return null;
  const { number, count } = place; const question = Boolean(state.questionNumber);
  // The dots only when the way to the end is certain (`scene.count`).
  return { text: count ? momentText(question ? 'questionOf' : 'sceneOf', { number, count }) : momentText(question ? 'question' : 'scene', { number }), at: count && (step?.scene?.count || !step) ? { number, count } : null };
}

/** The right answer in words with its own answer colour, when there is one and the author did not leave it out. */
export function rightAnswer(stage: Stage, step: Step): { text: string; index: number } | null {
  if (step.right?.answer === false) return null;
  const correct = quizReveal(stage)?.correctChoiceKey;
  if (correct && stage.input?.kind === 'choice') { const index = stage.input.options.findIndex(option => option.key === correct); return index < 0 ? null : { text: stage.input.options[index]!.label, index }; }
  const answer = stage.reveal?.answer;
  return answer?.kind === 'number' && answer.answer !== null ? { text: String(answer.answer), index: 0 } : null;
}

/** Something people know, or something they do. */
export const isKnowing = (stage: Stage) => stage.kind === 'collect' ? ['choice', 'number', 'order'].includes(stage.input?.kind ?? '') : stage.kind === 'whowrote' || stage.kind === 'aboutplayer';

export interface Scored { entrant: Entrant; given: string; /** Their score now; null for teams that keep none. */ total: string | null }
const most = (a: string, b: string) => { const gap = BigInt(b) - BigInt(a); return gap > 0n ? 1 : gap < 0n ? -1 : 0; };
/** What this scene gave everybody, in the order of the scores; a round that gave its points to teams has the teams. */
export function scoredOf(state: RoomSnapshot, stage: Stage, step: Step): { rows: Scored[]; teams: boolean } {
  if (stage.teams && step.teamAwards?.length) {
    const given = new Map(step.teamAwards.map(row => [row.teamId, row.amountMilli])); const totals = new Map(state.view.teamStandings.map(row => [row.teamId, row.amountMilli]));
    const rows = stage.teams.teams.flatMap(team => team.teamId ? [{ entrant: seat(state, stage, { playerId: null, teamId: team.teamId }), given: given.get(team.teamId) ?? '0', total: totals.get(team.teamId) ?? null }] : []);
    return { teams: true, rows: rows.sort((a, b) => most(a.total ?? '0', b.total ?? '0') || most(a.given, b.given)) };
  }
  const given = new Map((step.awards ?? []).map(row => [row.playerId, row.amountMilli])); const totals = new Map(state.view.standings.map(row => [row.playerId, row.amountMilli]));
  return { teams: false, rows: state.players.map(player => ({ entrant: seat(state, stage, { playerId: player.id }), given: given.get(player.id) ?? '0', total: totals.get(player.id) ?? '0' })).sort((a, b) => most(a.total, b.total) || most(a.given, b.given)) };
}

export interface Lead { leaders: Entrant[]; total: string; /** Somebody who was not in front before this scene. */ fresh: boolean; teams: boolean; /** Who is next, and how far behind. */ next: { entrant: Entrant; behind: string } | null }
/** Who is in front: the game's teams in a team round, else the players in the room. */
export function leadOf(state: RoomSnapshot, stage: Stage, step: Step): Lead {
  const teams = Boolean(stage.teams && state.view.teamStandings.length); const totals = new Map(state.view.standings.map(row => [row.playerId, row.amountMilli]));
  const rows = teams ? state.view.teamStandings.map(row => ({ id: row.teamId, amountMilli: row.amountMilli })) : state.players.map(player => ({ id: player.id, amountMilli: totals.get(player.id) ?? '0' }));
  const given = new Map(teams ? (step.teamAwards ?? []).map(row => [row.teamId, row.amountMilli]) : (step.awards ?? []).map(row => [row.playerId, row.amountMilli]));
  const entrant = (id: string) => seat(state, stage, teams ? { playerId: null, teamId: id } : { playerId: id });
  const front = leadersNow(rows); const total = rows.find(row => row.id === front[0])?.amountMilli ?? '0';
  const next = front.length === 1 ? rows.filter(row => row.id !== front[0]).sort((a, b) => most(a.amountMilli, b.amountMilli))[0] : undefined;
  return { leaders: front.map(entrant), total, fresh: newLeader(rows, given), teams, next: next ? { entrant: entrant(next.id), behind: (BigInt(total) - BigInt(next.amountMilli)).toString() } : null };
}
