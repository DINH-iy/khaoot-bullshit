import type { RoomSnapshot } from '@party/contracts';
import { translate } from '../../i18n/texts.js';
import { formatRemaining } from '../stage-timer.js';
import { nextAnswer } from '../show-answers.js';
import { moreCards } from '../who-wrote.js';
import { moreAboutCards } from '../about-player.js';
import { moreLikelyCards } from '../most-likely.js';
import { judgedAfterReveal, roundWinner } from '../celebration.js';
import { togetherNow, togetherStep } from '../../minigames/draw-together/host.js';
import { boardNow, boardStep } from '../../quiz-board/host.js';
import type { HostStep } from './host-room.js';
import { nextGeoStep } from '../../minigames/where-in-the-world/host-steps.js';
import { manualCards, nextCardKey, stepCard } from '../result-cards.js';

type Text<K extends string> = (key: K, values?: Record<string, string | number>) => string;
export interface StepTexts {
  /** The game's own texts (its look's wording): the room's `look.text`. */
  t: Text<'host.start' | 'host.resume' | 'host.startTeams' | 'explain.start' | 'host.close' | 'host.announce' | 'host.reveal' | 'host.next'>;
  h: Text<'startClock'>; poolText: Text<'closeVotes'>; playText: Text<'drawNow'>;
}

/** Scenes that ask nothing: info, scoreboard, the answers shown, and a Pick teams scene once its teams are confirmed. */
export const showsOnly = (stage: RoomSnapshot['view']['stage'] | undefined) => stage?.kind === 'info' || stage?.kind === 'scoreboard' || stage?.kind === 'answers' || (stage?.kind === 'teams' && !stage.teams?.forming);

/**
 * Skip (S on the host screen): past the reveal straight to the next scene, once the answers are closed and the host's
 * button is not already Next. The host screen and the editor's Game preview both offer it. `nextLabel`: the game's “Next”.
 */
export function canSkip(state: RoomSnapshot | undefined, step: HostStep | null, nextLabel: string): boolean {
  const stage = state?.view.stage;
  const poolDuel = stage?.duel?.contest.kind === 'game' && stage.duel.contest.game === 'eight-ball';
  return Boolean(state && !state.tryout && state.view.status === 'RUNNING' && stage && stage.status === 'CLOSED' && step?.label !== nextLabel
    && (!poolDuel || stage.revealed) && (stage.kind !== 'route' || stage.route?.decision));
}

/**
 * The one big button the host needs right now (Start, Close answers, Reveal, Next…), or null. The room's host screen
 * and the editor's Game preview both use it, so the preview steps through a scene exactly as a host would.
 * `command` sends a game command for this room; it adds the ids and revision.
 */
/**
 * Whether a Pick teams scene has its second step, Set up: only when the teams name themselves or pick their colour
 * (owner, 16 Dec 2026: with nothing to set up the host goes straight to the final teams).
 */
export const teamsSetUp = (teams: { namesBy?: string | undefined; colorsBy?: string | undefined }) => teams.namesBy === 'teams' || teams.colorsBy === 'teams';

export function hostPrimaryStep(state: RoomSnapshot | undefined, texts: StepTexts, command: (type: string, extra?: Record<string, unknown>) => void): HostStep | null {
  if (!state) return null;
  const { t, h, poolText, playText } = texts;
  const stage = state.view.stage; const running = state.view.status === 'RUNNING'; const showOnly = showsOnly(stage);
  const poolDuel = stage?.duel?.contest.kind === 'game' && stage.duel.contest.game === 'eight-ball';
  const timer = (change: Record<string, unknown>) => { if (stage) command('stage.timer', { stageRunId: stage.id, change }); };
  return state.view.status === 'LOBBY' ? (state.tryout ? null : { kind: 'start', label: t('host.start'), run: () => command('session.start') })
    : state.view.status === 'PAUSED' ? { kind: 'resume', label: t('host.resume'), run: () => command('session.resume') }
    // Pick teams with steps before it (owner, 16 Dec 2026): Next goes through them, then the teams are made.
    : running && stage?.status === 'ACTIVE' && stage.kind === 'teams' && stage.step?.side === 'before' && stage.explain ? { kind: 'explain', label: t('host.next'), run: () => command('stage.explained', { stageRunId: stage.id }) }
    // While teams are picked, confirming them is the host's next step (possible once anyone is in a team).
    // A Pick teams scene in three steps (owner, 15 Dec 2026): make the teams, let each team name itself, then show them.
    : running && stage?.status === 'ACTIVE' && stage.teams?.forming && stage.kind === 'teams' && !stage.teams.naming && teamsSetUp(stage.teams) ? { kind: 'naming', label: translate('host-room', 'teamsNameStep'), run: () => command('teams.step', { stageRunId: stage.id, step: 'naming' }), blocked: stage.teams.teams.every(team => team.memberIds.length === 0) }
    : running && stage?.status === 'ACTIVE' && stage.teams?.forming && stage.kind === 'teams' ? { kind: 'teams', label: translate('host-room', 'teamsShowStep'), run: () => command('teams.confirm', { stageRunId: stage.id }), ...(stage.teams.naming ? {} : { blocked: stage.teams.teams.every(team => team.memberIds.length === 0) }) }
    : running && stage?.status === 'ACTIVE' && stage.teams?.forming ? { kind: 'teams', label: t('host.startTeams'), run: () => command('teams.confirm', { stageRunId: stage.id }), blocked: stage.teams.teams.every(team => team.memberIds.length === 0) }
    // A minigame draw in one scene waits on its cards: the host draws (*Choose it myself* is next to it, host-room.tsx).
    : running && stage?.status === 'ACTIVE' && stage.minigameDraw && !stage.minigameDraw.drawn && stage.step?.side !== 'before' ? { kind: 'draw', label: playText('drawNow'), run: () => command('stage.draw', { stageRunId: stage.id }) }
    // A scene that explains itself first: the host starts it once everyone has read it (a Ready moment starts by itself: Start now). A step before it (a title card,
    // the scoreboard) moves on with Next.
    : running && stage?.status === 'ACTIVE' && stage.explain ? { kind: 'explain', label: stage.step?.side === 'before' ? t('host.next') : stage.explain.auto ? translate('host-room', 'startNow') : t('explain.start'), run: () => command('stage.explained', { stageRunId: stage.id }) }
    // A challenge whose clock the host starts: Start the clock first (Close answers stays next to it).
    : running && stage?.status === 'ACTIVE' && stage.clockWaitMs ? { kind: 'clock', label: h('startClock', { time: formatRemaining(stage.clockWaitMs) }), run: () => timer({ kind: 'set', ms: stage.clockWaitMs }) }
    // A quiz board goes question by question (page 70); the scene ends with its last square, or from More.
    : running && boardNow(stage) ? boardStep(stage!, boardNow(stage)!, command)
    // Draw together goes step by step (page 54).
    : running && togetherNow(stage) ? togetherStep(stage!, togetherNow(stage)!, command, t('host.next'))
    : running && stage?.status === 'ACTIVE' && !stage.teams?.forming && !showOnly && !(stage.kind === 'duel' && !stage.duel?.duelistIds) ? { kind: stage.route?.method === 'draw' ? 'draw' : 'close', label: poolDuel ? poolText('closeVotes') : stage.route?.method === 'draw' ? playText('drawNow') : t('host.close'), run: () => command('stage.close', { stageRunId: stage.id }) }
    : running && stage?.status === 'CLOSED' && !stage.revealed && !showOnly && !stage.revealAfterVote && stage.kind !== 'duel' && (stage.kind !== 'route' || stage.route?.decision) ? { kind: stage.kind === 'route' ? 'announce' : 'reveal', label: stage.kind === 'route' ? t('host.announce') : stage.minigame?.game === 'heads-or-tails' ? translate('coin', 'flipNow') : t('host.reveal'), run: () => command('stage.reveal', { stageRunId: stage.id }) }
    // Where in the world?: everyone's pins, the answer, the closest three; only then on to the next scene.
    : !state.tryout && running && stage?.status === 'CLOSED' && stage.revealed && nextGeoStep(stage) ? { kind: 'next', label: translate('where-in-the-world', nextGeoStep(stage) === '2' ? 'stepAnswer' : 'stepClosest'), run: () => command('stage.geoReveal', { stageRunId: stage.id, action: nextGeoStep(stage) }) }
    // Who wrote this?: after a revealed card, the next card (the scene goes on) until the last.
    : !state.tryout && running && stage?.status === 'CLOSED' && stage.revealed && (moreCards(stage) || moreAboutCards(stage) || moreLikelyCards(stage)) ? { kind: 'next', label: translate('who-wrote', 'nextCard'), run: () => command('stage.advance', { stageRunId: stage.id }) }
    // A vote on pictures opens on its winner (page 41): Next goes on to the cards or the wall.
    : !state.tryout && running && stage?.status === 'CLOSED' && stage.revealed && stage.resultWinner ? { kind: 'next', label: t('host.next'), run: () => command('stage.winnerShown', { stageRunId: stage.id }) }
    // Result cards one by one (page 40): the big button shows the next card the room may see (Next photo), then moves on.
    : !state.tryout && running && stage?.status === 'CLOSED' && stage.revealed && !stage.step && manualCards(stage) && stepCard(stage, stage.resultCards!.index, 1, true) !== null ? { kind: 'next', label: stepCard(stage, stage.resultCards!.index, 1) === null ? t('host.next') : translate('round-tools', nextCardKey(stage)), run: () => command('stage.nextResult', { stageRunId: stage.id, index: stepCard(stage, stage.resultCards!.index, 1, true)! }) }
    // A round judged after its reveal: once judged, its winners first (owner, 16 Dec 2026), then Next moves on.
    : !state.tryout && running && stage?.status === 'CLOSED' && stage.revealed && judgedAfterReveal(stage) && !stage.celebrate && !stage.step && roundWinner(stage)?.celebration ? { kind: 'next', label: translate('host-room', 'showWinner'), run: () => command('stage.celebrate', { stageRunId: stage.id }) }
    // Show answers one at a time: the next card first, then on to the next scene.
    : !state.tryout && running && stage?.status === 'ACTIVE' && nextAnswer(stage) !== null ? { kind: 'next', label: translate('answers-scene', 'nextAnswer'), run: () => command('answers.show', { stageRunId: stage.id, index: nextAnswer(stage)! }) }
    : !state.tryout && running && stage && (stage.status === 'CLOSED' || (stage.status === 'ACTIVE' && showOnly)) && (stage.kind !== 'route' || stage.route?.decision) && (stage.kind !== 'duel' || stage.duel?.winnerId || stage.duel?.tie || (poolDuel && stage.revealed)) ? { kind: 'next', label: t('host.next'), run: () => command('stage.advance', { stageRunId: stage.id }) }
    : null;
}


/** How many result cards a revealed round has (its drawings, uploads or voted answers). */
export function resultCardCount(stage: NonNullable<RoomSnapshot['view']['stage']>): number {
  const answer = stage.reveal?.answer;
  return answer && (answer.kind === 'drawing' || answer.kind === 'media' || answer.kind === 'vote') ? answer.entries.length : 0;
}
