import type { RoomSnapshot } from '@party/contracts';
import { nextAnswer } from '../../show-answers.js';
import { togetherNow, toJudge } from '../../../minigames/draw-together/host.js';
import { boardNow } from '../../../quiz-board/host.js';
import { readingNow } from './reading.js';
import { cardAnswer, stepCard } from '../../result-cards.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
export type RoundToolKind = 'read' | 'judge' | 'criteria' | 'cards' | 'answers' | 'checks' | 'duel' | 'place' | 'places' | 'territory' | 'together' | 'board';
/** The round's own tool (page 40): which one, a key that changes with the round, and whether it waits on the host now (the tab's dot). */
export interface RoundTool { kind: RoundToolKind; key: string; needsHost: boolean }

/** Who the host judges: the teams of a team round, otherwise the players. */
export const judgesTeams = (stage: Stage) => Boolean(stage.teams && !stage.teams.forming);

/** Whether everyone (or every team) the host judges has a judgment. */
function allJudged(state: RoomSnapshot, stage: Stage): boolean {
  const challenge = stage.challenge!;
  return judgesTeams(stage) ? stage.teams!.teams.filter(team => team.teamId).every(team => challenge.judgedTeamIds.includes(team.teamId!))
    : state.players.every(player => challenge.judgedPlayerIds.includes(player.id));
}

/**
 * The tool the Round tab shows for the round on screen, or null (then the tab steps back to Scores). The same rounds
 * that had a panel under the screen before page 40: judging a closed challenge (points, or categories), host points on
 * a revealed writing, upload or drawing round, the result cards of an upload, drawing or vote round, the answers shown
 * one at a time, checking a quiz's answers, and a duel's pair and winner.
 */
export function roundTool(state: RoomSnapshot, stage: Stage | null | undefined): RoundTool | null {
  if (!stage || state.tryout || !(state.view.status === 'RUNNING' || state.view.status === 'PAUSED')) return null;
  const tool = (kind: RoundToolKind, needsHost: boolean): RoundTool => ({ kind, key: `${stage.id}:${kind}`, needsHost });
  // How it works (page 58) comes before every other tool: the text to read out loud, and who is ready.
  if (readingNow(stage)) return tool('read', false);
  // The quiz board (page 70): the answer only the host sees, Right and Wrong, and the board to pick for somebody.
  const board = boardNow(stage);
  if (board) return tool('board', board.phase !== 'board' || !board.picker);
  // Draw together (page 54): the ideas, then whether each guess is right.
  const together = togetherNow(stage);
  if (together?.host) return { kind: 'together', key: `${stage.id}:together:${together.phase === 'judge' ? `judge${together.show}` : ''}`, needsHost: toJudge(stage, together).length > 0 };
  // Territory's step (page 48, board 13): who moves, a battle's answers, another question or the host's own decision.
  const territory = stage.territory;
  if (territory && territory.phase !== 'end' && stage.step?.name === 'territory') return { kind: 'territory', key: `${stage.id}:territory:${territory.round}`, needsHost: Boolean(territory.battle && !territory.battle.winner && territory.phase === 'result') };
  if (stage.kind === 'answers' && stage.answers) return tool('answers', nextAnswer(stage) !== null);
  const duel = stage.duel;
  if (stage.kind === 'duel' && duel && !duel.practicePlayerId && duel.pick !== 'teams' && !duel.winnerId && !duel.tie) {
    const pool = duel.contest.kind === 'game' && duel.contest.game === 'eight-ball';
    // Eight-ball names its own winner (the host only settles a tie); the pair can change until someone bets.
    if (!duel.duelistIds || !pool || duel.poolTie || (stage.status === 'ACTIVE' && stage.submittedCount === 0)) return tool('duel', !duel.duelistIds || stage.status === 'CLOSED');
  }
  const challenge = stage.challenge;
  if (stage.kind === 'challenge' && challenge && stage.status === 'CLOSED' && !stage.revealed) {
    return challenge.criteria ? tool('criteria', challenge.criteria.some(criterion => !criterion.playerIds.length && !criterion.teamIds.length)) : tool('judge', !allJudged(state, stage));
  }
  const cards = cardAnswer(stage);
  if (cards && cards.entries.length) {
    const more = stage.resultCards?.mode === 'manual' && stepCard(stage, stage.resultCards.index, 1) !== null;
    // Points are given card by card, so only the makers of a card wait on the host.
    const unjudged = challenge && !challenge.criteria && stage.kind === 'collect' && cards.entries.some(entry => 'teamId' in entry && entry.teamId ? !challenge.judgedTeamIds.includes(entry.teamId)
      : entry.playerId ? !challenge.judgedPlayerIds.includes(entry.playerId) : false);
    return tool('cards', more || Boolean(unjudged));
  }
  if (stage.kind === 'collect' && challenge && stage.revealed) {
    return challenge.criteria ? tool('criteria', false) : tool('judge', !allJudged(state, stage));
  }
  if (stage.revealed && stage.reveal?.answers?.length) return tool('checks', false);
  // Where in the world? drawn live (page 43, board 10): the next place, which the host may draw again.
  const next = stage.minigame?.geoNext;
  if (next) return { kind: 'place', key: `${stage.id}:place:${next.index}`, needsHost: false };
  // A map scene with several places (page 48, board 13): this place and the places to come, with Swap and Skip.
  if (stage.minigame?.geoPlaces) return { kind: 'places', key: `${stage.id}:places`, needsHost: false };
  return null;
}
