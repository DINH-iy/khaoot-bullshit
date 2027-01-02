import { pickPlaceholders } from './placeholders.js';
import { anotherNextScene, leadOf, nextSceneFor, skipNextScene, type Leaving } from './next-scene/play.js';
import { ROUND_CARD_MS, roundCardOf, roundMovesOn } from './rounds.js';
import { randomInt, randomUUID } from 'node:crypto';
import type { TeamCelebration } from '@party/contracts';
import type { PoolBallBehavior, PoolStart } from '@party/contracts';
import { answerIsIn, SubmissionValueSchema, BRICK_MAX_SECONDS, UNDERCOVER_ROLES, ANIMATION_WORDS, voteChoices, defaultLook, isSharedPrediction, isStepMinigame, MINIGAME_COUNTDOWN_MS, MINIGAMES, ROULETTE_BET_FLOOR, rouletteBetLimit, TEAM_MINIGAMES, PLAYER_COMMANDS, PlayerLookSchema, type GameCommand, type MediaKind, type MinigameSettings, type SubmissionValue } from '@party/contracts';
import type { GameSession, StageRun } from '../generated/prisma/client.js';
import { withRoomWords } from './room-settings.js';
import { editGameTeams } from './teams/edit.js';
import { cardsChoosable, resultCardsMode, drawnStage, effectivePlay, endTeamsStages, pickTeamsForm, isShowOnly, isVoteSource, judging, minigameRules, stageCriteria, stagePlaces, type GameDefinition, type StageDefinition } from './definition.js';
import { earned, revealAwards } from './scoring/place-awards.js';
import { keepPick, sendPicks } from './picks.js';
import { openTerritory, readTerritory, saveTerritory, territoryCommand, territoryEnd, territoryNext } from './territory/territory.js';
import { checkBet, decideDuel, duelists, duelPlay, endTimedPool, openDuel, openPoolTryout, openTeamPool, pickDuelists, pickTimedPoolWinner, readDuel, tieDuel, waitingDuel, type DuelStage, type DuelState } from './duel.js';
import { matchOutcome } from '../head-to-head/match.js';
import { judgeResult, readMinigameRun, startMinigame, type MinigameRun } from '../minigames/shared/rules.js';
import { CLOCK_SLACK_MS, NO_FAIRNESS } from '../minigames/shared/fairness.js';
import { changeGraphPlayback } from '../minigames/draw-the-graph/playback.js';
import { changeGeoReveal } from '../minigames/where-in-the-world/reveal.js';
import { shiftDotWindow } from '../minigames/count-the-dots/dots.js';
import { relayPlan, TURN_GRACE_MS } from '../minigames/relay-drawing/relay.js';
import { actTogether, isTogether, openingMs, stopTogether, timeUpTogether, withTogether, type Played } from '../minigames/draw-together/play.js';
import { stepDecide, stepMove } from '../minigames/shared/steps/engine.js';
import { dealUndercover, readUndercover, undercoverMove, undercoverWinners } from '../minigames/undercover/rules.js';
import type { LiveSignals } from '../minigames/tap-race/live.js';
import { clearWheelNote, closeWheel, spinWheel } from './show/wheel.js';
import { firstStage, locateStage, nextStage, type Located, locateRunStage } from './graph.js';
import { DRAW_SHOW_MS, DRAW_WAIT_MS, drawnPresentation, drawPending, drawShowing, readMinigameDraw } from './minigame-draw.js';
import { closeRoute, countsFor, decisionFor, leadersOf, pendingReason, openRoute, readRoute, type RouteDecisionEffect } from './routes/routes.js';
import { GameError, requireGame } from './errors.js';
import { actorKey, EligibilitySchema, requireHost, VotePresentationSchema, type Transaction, type TrustedActor } from './model.js';
import { answersCommand, openAnswers } from './show/answers.js';
import { checkGuess, lastCard, moreCards, openWhoWrote, readWhoWrote, whoWroteEligible } from './show/who-wrote.js';
import { changePlaces, moreGeoPlaces, openPlace, placeStage, readGeoPlace, joinPlays, lateLock, redrawPlace, runPhoto, swapNow, usedPlaces } from '../minigames/where-in-the-world/places.js';
import { aboutPlayerEligible, checkPick, openAboutPlayer } from './show/about-player.js';
import { checkLikely, openMostLikely } from './show/most-likely.js';
import { acceptsUntil, closesAt, graceFor, MAX_REMAINING_MS, remainingMs, timerColumns } from './timing.js';
import { recordBests, type BestScope } from '../minigames/shared/bests.js';
import { afterTerritory, everyoneReady, explainedFrom, explainsFirst, explainsTerritory, withTerritory, nextStep, READY_MS, readExplain, readStep, readyFirst, stepsOf, withReady, withStep, withoutExplain } from './explain.js';
import { passesLeader } from './leader.js';
import { answerVerdict } from './scoring/verdicts.js';
import { stepUndo, undoStep, type StepUndo } from './undo.js';
import { endedBoard, heldBoard, quizBoardCommand, startQuizBoard, type QuizBoardCommand } from './quiz-board/quiz-board.js';
import { visiblePoints } from './scoring/visible-points.js';
import { cardOrder, markCard, readCardMarks } from './result-cards.js';
import { closingFrom, holdClosing, hostFlips, isClosing, readClosing, withClosing } from './closing.js';
import { currentJudgments, judgmentOpen, takeBack } from './scoring/judgments.js';
import { replacedPoints, requireBenchRoom } from './bench-jump.js';
import { followedTeams, formingCommand, gameLineupForRound, pickedLineupForRound, readForming, route, startForming, teamContext, type Award, type TeamContext } from './teams/teams.js';

export interface Effect {
  stageRunId: string | null;
  submissionId: string | null;
  awards?: Award[];
  // Every award key names the answer this command just created (`answer:<its id>…`): no earlier entry can have it, so
  // the look for taken-back keys is skipped (undo.ts freshAwardKeys).
  keysAreNew?: true;
  // `replacesId`: a changed judgment names the one it replaces (page 40).
  judgments?: { playerId: string; amountMilli: bigint; stageRunId: string; replacesId?: string }[];
  decision?: RouteDecisionEffect | null;
  // The host's verdict on one answer, saved with this command.
  verdict?: { submissionId: string; correct: boolean | null };
  // Close answers, Reveal or Next: what to put back if the host presses Undo (undo.ts).
  undo?: StepUndo | undefined;
  // Next after a Who wrote this? round's last card: that run, for the round's results spreadsheet (written after commit).
  whoWroteDone?: string;
  // A quiz board move that wrote nothing but the board (and its kept answers): the phones are told their board (shared/notice.ts).
  boardOnly?: true;
}

// `number` counts runs in this session (1, 2, 3…); on a branching game it is not a position in the definition.
async function openStage(tx: Transaction, sessionId: string, number: number, entry: Located, definition: GameDefinition, now: Date,
  poolTryout?: { players: [string] | [string, string] | undefined; seconds: number | undefined; ballBehavior: PoolBallBehavior | undefined; start: PoolStart | undefined },
  // Who wrote this?: the run of the card before, when the scene goes on with its next card.
  previous?: StageRun,
  // Next (or Start) brought the room here: the animation to this scene, if the game has one, plays first (next-scene/play.ts).
  leaving?: Leaving): Promise<StageRun> {
  const arrived = entry;
  const players = await tx.sessionPlayer.findMany({ where: { sessionId, leftAt: null }, select: { id: true }, orderBy: { id: 'asc' } });
  let presentation = {};
  // A minigame draw in one scene: one of its games is picked now, once, and kept with the run; from here on the scene
  // is that game (with its own settings and time), here and wherever the run is read (locateRunStage). The screens see
  // only the cards until the host (or the timer) draws (minigame-draw.ts).
  if (entry.stage.kind === 'minigame' && entry.stage.draw) {
    const index = randomInt(entry.stage.draw.length);
    entry = { ...entry, stage: drawnStage(entry.stage, index) };
    presentation = { minigameDraw: { index, pending: true } };
  }
  // Where in the world? with several places (places.ts): which place this run plays; drawn live, a new one for this room.
  let photoOwner: string | null = null;
  if (entry.stage.kind === 'minigame' && entry.stage.game === 'where-in-the-world') {
    const original = locateStage(definition, entry.nodeKey, entry.stage.key);
    const scene = original?.stage.kind === 'minigame' ? original.stage : entry.stage;
    const room = await tx.gameSession.findUniqueOrThrow({ where: { id: sessionId }, select: { state: true } });
    const opened = openPlace(scene, previous ? readGeoPlace(previous.presentation) : null, room.state);
    if (opened) {
      presentation = { ...presentation, geoPlace: opened.place };
      entry = { ...entry, stage: placeStage(scene, opened.place) };
      photoOwner = runPhoto(scene, opened.place)?.playerId ?? null;
      if (opened.used.length !== usedPlaces(room.state).length) await tx.gameSession.update({ where: { id: sessionId }, data: { state: { ...(room.state as object), geoUsed: opened.used } } });
    }
  }
  if (entry.stage.kind === 'vote') {
    const source = await tx.stageRun.findFirst({ where: { sessionId, nodeKey: entry.stage.source.nodeKey, stageKey: entry.stage.source.stageKey }, orderBy: { number: 'desc' }, select: { id: true } });
    requireGame(source, 'INVALID_STATE'); presentation = { sourceStageRunId: source.id };
  }
  if (entry.stage.kind === 'answers') presentation = await openAnswers(tx, sessionId, entry.stage);
  const ids = players.map(player => player.id);
  let lineupId: string | null = null; let eligible = ids; let timed = true;
  // Who wrote this?: everyone but the card's author guesses. Without any card the scene only says so, untimed, until Next.
  // A quiz about a player plays its cards the same way: everyone but the card's person picks.
  const whoWrote = entry.stage.kind === 'whowrote' ? await openWhoWrote(tx, sessionId, entry.stage, previous ?? null)
    : entry.stage.kind === 'aboutplayer' ? await openAboutPlayer(tx, sessionId, definition, entry.stage, previous ?? null)
    : entry.stage.kind === 'mostlikely' ? await openMostLikely(tx, sessionId, entry.stage, previous ?? null) : null;
  if (whoWrote) {
    presentation = { whoWrote };
    // Most likely to…: everyone votes (on a statement there is no one to sit out).
    eligible = entry.stage.kind === 'aboutplayer' ? await aboutPlayerEligible(tx, sessionId, definition, entry.stage, whoWrote, ids)
      : entry.stage.kind === 'mostlikely' ? (whoWrote.cards.length ? ids : []) : await whoWroteEligible(tx, sessionId, whoWrote, ids);
    if (!whoWrote.cards.length) timed = false;
  }
  // A player's own photo (page 42): they know where they took it, so they sit this place out.
  if (photoOwner) eligible = eligible.filter(id => id !== photoOwner);
  const continued = (whoWrote?.index ?? 0) > 0 || (readGeoPlace(presentation)?.index ?? 0) > 0;
  let duelStartsImmediately = false;
  let teamDuelUnavailable = false;
  if (entry.stage.kind === 'route') {
    const opened = await openRoute(tx, sessionId, entry.stage, ids);
    presentation = opened.presentation; eligible = opened.eligibility; lineupId = opened.lineupId;
  }
  // Show-only scenes have nobody answering.
  if (isShowOnly(entry.stage)) eligible = [];
  // A Pick teams scene: the game's teams are proposed here and wait, untimed, for the host to confirm them.
  if (entry.stage.kind === 'teams') {
    const teamPlay = { kind: 'teams' as const, lineup: { kind: 'game' as const }, answers: entry.stage.captains ? 'captain' as const : 'everyone' as const, points: 'both' as const };
    const follow = entry.stage.follow ? { answers: teamPlay.answers, points: teamPlay.points } : undefined;
    presentation = { teamPlay: { answers: teamPlay.answers, points: teamPlay.points }, forming: await startForming(tx, sessionId, entry.stage.form, teamPlay, 'game', entry.stage.carryover ?? 'fresh', ids, follow) };
    eligible = []; timed = false;
  }
  // A duel: everyone but the two duelists bets; when the host picks the pair, betting waits (untimed) until then.
  if (entry.stage.kind === 'duel') {
    if (poolTryout) {
      const poolStage = { ...entry.stage, contest: { kind: 'game' as const, game: 'eight-ball' as const,
        settings: { ...(poolTryout.ballBehavior ? { ballBehavior: poolTryout.ballBehavior } : {}), ...(poolTryout.start ? { start: poolTryout.start } : {}) } } };
      const duel = poolTryout.players ? openPoolTryout(poolStage, poolTryout.players) : openDuel(poolStage, ids).duel;
      requireGame(duel.match?.game === 'eight-ball', 'INELIGIBLE');
      presentation = { duel };
      eligible = [];
      timed = false;
      duelStartsImmediately = true;
    } else if (readyFirst(entry.stage)) {
      // How it works comes before the betting (page 58): everyone may tap Ready; the pair is drawn once it is over (startDuel).
      if (entry.stage.pick === 'teams') lineupId = (await gameLineupForRound(tx, sessionId, ids))?.id ?? null;
      presentation = { duel: waitingDuel() };
    } else if (entry.stage.pick === 'teams') {
      const lineup = await gameLineupForRound(tx, sessionId, ids);
      const duel = openTeamPool(entry.stage, ids, lineup?.members ?? []);
      lineupId = lineup?.id ?? null;
      presentation = { duel };
      eligible = [];
      timed = false;
      duelStartsImmediately = true;
      teamDuelUnavailable = !duel.match;
    } else {
      const opened = openDuel(entry.stage, ids);
      presentation = { duel: opened.duel }; eligible = opened.eligible; timed = opened.timed;
    }
  }
  // A scene without its own Who plays follows the teams of a Pick teams scene with `follow`, until an End teams scene has run.
  const followed = entry.stage.kind === 'route' || entry.stage.kind === 'duel' || entry.stage.kind === 'teams' || isShowOnly(entry.stage) || 'play' in entry.stage && entry.stage.play || definition.play
    ? null : await followedTeams(tx, sessionId, endTeamsStages(definition));
  const play = entry.stage.kind === 'route' || entry.stage.kind === 'duel' || entry.stage.kind === 'teams' || isShowOnly(entry.stage) ? { kind: 'solo' as const } : effectivePlay(definition, entry.stage, followed);
  if (play.kind === 'teams') {
    const teamPlay = { answers: play.answers, points: play.points };
    // Teams for this round only, split into a number of teams: the game's teams when they were already picked, so the
    // room is not asked twice. A split by exact sizes (one against the rest, 2v2…) was chosen on purpose and is made anyway.
    const existing = play.lineup.kind === 'game' ? await gameLineupForRound(tx, sessionId, ids)
      : play.lineup.kind === 'round' && play.lineup.form.split.kind === 'count' ? await pickedLineupForRound(tx, sessionId, ids, endTeamsStages(definition)) : null;
    if (existing) {
      lineupId = existing.id; eligible = existing.members.map(member => member.playerId).filter(id => ids.includes(id));
      presentation = { ...presentation, teamPlay };
    } else {
      // A new lineup: the stage waits, untimed and closed to answers, until the host confirms the teams.
      // The game's teams, when none were made yet (the bench jumped past Pick teams, or a party choice went around it):
      // made now as the game's own settings say, else as its Pick teams scene makes them.
      const form = play.lineup.kind === 'game' ? definition.teams ?? pickTeamsForm(definition) : play.lineup.form;
      requireGame(form, 'INVALID_DEFINITION');
      presentation = { ...presentation, teamPlay, forming: await startForming(tx, sessionId, form, play, play.lineup.kind === 'round' ? 'round' : 'game', play.lineup.kind === 'reform' ? play.lineup.carryover : 'fresh', ids) };
      eligible = []; timed = false;
    }
  }
  // A scene that explains itself first waits, untimed (and a minigame unstarted), until the host starts it.
  if (explainsFirst(entry.stage) && !continued) { presentation = { ...presentation, explain: { readyIds: [] } }; timed = false; }
  // A minigame opens with its Ready moment: How to play until everyone is ready, at most READY_MS on the stage's own clock.
  // A team round whose teams are still being made gets that clock when the host confirms them.
  let readyMs: number | null = null;
  if (readyFirst(entry.stage) && !continued && !poolTryout) { presentation = { ...presentation, explain: { readyIds: [], auto: true } }; readyMs = timed ? READY_MS : null; timed = false; }
  // How Territory works, once per game, before all that: its own Ready moment (once teams are made, when they are being made).
  if (!continued && explainsTerritory(definition, entry.stage, play.kind === 'teams') && await tx.stageRun.count({ where: { sessionId, presentation: { path: ['territoryIntro'], equals: true } } }) === 0) {
    presentation = withTerritory(presentation); readyMs = 'forming' in presentation ? null : READY_MS; timed = false;
  }
  // A minigame draw waits on its cards, nothing started, until the host draws; the timer draws after DRAW_WAIT_MS
  // (once teams are made, when they are being made).
  if (drawPending(presentation)) { readyMs = 'forming' in presentation ? null : DRAW_WAIT_MS; timed = false; }
  // Steps before the scene (a title card, the scoreboard; owner, 15 Dec 2026) come first: the scene waits for the host,
  // untimed, and its explanation or Ready moment follows them (the Ready moment's clock starts after the last step).
  const firstStep = continued ? null : nextStep(entry.stage, null, 'before');
  if (firstStep) { presentation = { ...withStep(presentation, firstStep), explain: readExplain(presentation) ?? { readyIds: [], bare: true } }; readyMs = null; timed = false; }
  // An older scene that starts a round shows its round card first: the round itself (its countdown, minigame start and clock) starts after it.
  const card = roundCardOf(entry.stage) && !duelStartsImmediately && !continued ? ROUND_CARD_MS : 0;
  const nextScene = leaving && !continued ? await nextSceneFor(tx, sessionId, definition, leaving, arrived, lineupId, now) : null;
  // The scene's own clock never runs under the animation that brings it.
  const lead = Math.max(card, leadOf(nextScene, now));
  const startsAt = new Date(now.getTime() + lead);
  if (presentation && !firstStep && !('forming' in presentation) && !drawPending(presentation)) presentation = explainedFrom(presentation, startsAt);
  // A minigame starts (after its countdown) as soon as players can play it.
  if (timed) presentation = { ...presentation, ...countdownPresentation(entry.stage, startsAt, eligible, (await tx.gameSession.findUniqueOrThrow({ where: { id: sessionId }, select: { state: true } })).state) };
  if (timed) presentation = await withTogether(tx, sessionId, entry.stage, presentation, lineupId, (await tx.gameSession.findUniqueOrThrow({ where: { id: sessionId }, select: { state: true } })).state);
  if (timed) presentation = await startQuizBoard(tx, sessionId, entry.stage, presentation, lineupId);
  const poolSeconds = duelStartsImmediately && !teamDuelUnavailable && entry.stage.kind === 'duel' ? poolTryout?.seconds ?? entry.stage.matchSeconds : undefined;
  const played = poolSeconds !== undefined ? poolSeconds * 1000 : timed ? await startedDuration(tx, entry.stage, lineupId, presentation, startsAt) : null;
  const duration = played === null ? (readyMs === null ? null : readyMs + lead) : played + (poolSeconds !== undefined ? 0 : lead);
  if (nextScene) presentation = { ...presentation, nextScene, ...(played !== null ? { roundStartedAt: startsAt.toISOString() } : {}) };
  // Placeholders in the scene's texts ({player}, {team}, {dice}…) are picked now, once, for every screen.
  const fill = await pickPlaceholders(tx, sessionId, definition, entry.stage, ids, lineupId);
  if (fill) presentation = { ...presentation, fill };
  const stage = await tx.stageRun.create({ data: { sessionId, number, nodeKey: entry.nodeKey, stageKey: entry.stage.key, openedAt: now, presentation, lineupId,
    ...(duelStartsImmediately ? { status: 'CLOSED', closedAt: now, ...(teamDuelUnavailable ? { revealedAt: now } : {}) } : {}),
    ...timerColumns(duration, false, now), eligibility: { formatVersion: 1, playerIds: eligible } } });
  await tx.gameSession.update({ where: { id: sessionId }, data: { status: 'RUNNING', currentNodeKey: entry.nodeKey } });
  return stage;
}

// `roomState`: the room's own state, for the host's own words (Galgje, Undercover) at the start of a round.
const startOf = (stage: Extract<StageDefinition, { kind: 'minigame' }>, now: Date, roomState?: unknown) => {
  const rules = minigameRules(stage);
  return startMinigame(rules.game, withRoomWords(rules.game, rules.settings, roomState), now, undefined, stage.countdownSeconds === undefined ? MINIGAME_COUNTDOWN_MS : stage.countdownSeconds * 1000);
};
/** The explanation or Ready moment is over: the round's timer runs from now and a minigame starts its countdown. */
async function startExplained(tx: Transaction, stage: StageRun, definitionStage: StageDefinition, roomState: unknown, now: Date) {
  const rest = withoutExplain(stage.presentation);
  // After How Territory works: the scene's own explanation or Ready moment, if it has one.
  const own = readExplain(stage.presentation)?.territory ? afterTerritory(definitionStage) : null;
  if (own) {
    await tx.stageRun.update({ where: { id: stage.id }, data: { presentation: explainedFrom({ ...rest, explain: own }, now) as object, ...timerColumns(own.auto ? READY_MS : null, false, now) } });
    return;
  }
  if (definitionStage.kind === 'duel' && readyFirst(definitionStage)) { await startDuel(tx, stage, definitionStage, rest, now); return; }
  // `roundStartedAt`: when the round itself started, after its steps and explanation (answer times on Who got it right).
  const started = await startQuizBoard(tx, stage.sessionId, definitionStage, await withTogether(tx, stage.sessionId, definitionStage, { ...rest, roundStartedAt: now.toISOString(), ...countdownPresentation(definitionStage, now, EligibilitySchema.safeParse(stage.eligibility).data?.playerIds ?? [], roomState) }, stage.lineupId, roomState), stage.lineupId);
  await tx.stageRun.update({ where: { id: stage.id }, data: { presentation: started as object, ...timerColumns(await countdownDuration(tx, definitionStage, stage.lineupId, started, now), false, now) } });
}
/**
 * How it works before a duel is over: the pair is drawn from who is here now, and everyone else bets for the scene's whole
 * betting time. The host picks the pair instead, untimed until then; two teams go straight to their match, as without it.
 */
async function startDuel(tx: Transaction, stage: StageRun, definition: DuelStage, rest: Record<string, unknown>, now: Date) {
  const ids = await present(tx, stage.sessionId); const save = (duel: DuelState, eligible: string[], data: object) => tx.stageRun.update({ where: { id: stage.id },
    data: { presentation: { ...rest, roundStartedAt: now.toISOString(), duel } as object, eligibility: { formatVersion: 1, playerIds: eligible }, ...data } });
  if (definition.pick !== 'teams') {
    const opened = openDuel(definition, ids);
    await save(opened.duel, opened.eligible, timerColumns(opened.timed ? definition.durationMs : null, false, now));
    return;
  }
  const members = stage.lineupId ? await tx.teamMember.findMany({ where: { lineupId: stage.lineupId }, select: { teamId: true, playerId: true } }) : [];
  const duel = openTeamPool(definition, ids, members);
  await save(duel, [], { status: 'CLOSED', closedAt: now, ...(duel.match ? {} : { revealedAt: now }), ...timerColumns(duel.match && definition.matchSeconds !== undefined ? definition.matchSeconds * 1000 : null, false, now) });
}
/**
 * A minigame draw is drawn (the game picked at open, or `index`: the host's pick). Its show stays on screen for DRAW_SHOW_MS;
 * then the Ready moment runs (its 15 s on top), or the host starts a scene that explains itself, or the game counts down.
 */
async function drawMinigame(tx: Transaction, stage: StageRun, definition: GameDefinition, session: { status: string; state: unknown }, index: number | undefined, now: Date) {
  const scene = locateStage(definition, stage.nodeKey, stage.stageKey)?.stage;
  requireGame(scene?.kind === 'minigame' && scene.draw && (index === undefined || index < scene.draw.length), 'INVALID_STATE');
  const presentation = drawnPresentation(stage.presentation, now, index);
  const drawn = drawnStage(scene, readMinigameDraw(presentation)!.index);
  const paused = session.status === 'PAUSED';
  const explaining = readExplain(presentation);
  if (explaining) {
    await tx.stageRun.update({ where: { id: stage.id }, data: { presentation: explainedFrom(presentation, new Date(now.getTime() + DRAW_SHOW_MS)) as object, ...timerColumns(explaining.auto ? DRAW_SHOW_MS + READY_MS : null, paused, now) } });
    return;
  }
  const playerIds = EligibilitySchema.safeParse(stage.eligibility).data?.playerIds ?? [];
  const started = await withTogether(tx, stage.sessionId, drawn, { ...presentation, ...countdownPresentation(drawn, new Date(now.getTime() + DRAW_SHOW_MS), playerIds, session.state) }, stage.lineupId, session.state);
  await tx.stageRun.update({ where: { id: stage.id }, data: { presentation: started as object, ...timerColumns(await countdownDuration(tx, drawn, stage.lineupId, started, now), paused, now) } });
}
/** A minigame's clock when its countdown starts now (no round card in front of it): the 3-2-1 comes on top of the play time. */
async function countdownDuration(tx: Transaction, stage: StageDefinition, lineupId: string | null, presentation: unknown, now: Date) {
  const duration = await startedDuration(tx, stage, lineupId, presentation, now);
  if (isTogether(stage)) return duration;
  const startsAt = stage.kind === 'minigame' ? readMinigameRun(presentation)?.startsAt : undefined;
  if (duration === null || stage.kind !== 'minigame' || !startsAt) return duration;
  return Math.max(duration, Date.parse(startsAt) - now.getTime() + (stage.durationMs ?? MINIGAMES[minigameRules(stage).game].defaultSeconds * 1000));
}
/** A run started again (after a pause, or with a new timer) keeps what was drawn for it: Galgje's word, the one bus's cards, the maze. */
const keepDrawn = (run: { hangmanWord?: string | undefined; busCards?: MinigameRun['busCards']; course?: MinigameRun['course'] } | null | undefined) => ({
  ...(run?.hangmanWord ? { hangmanWord: run.hangmanWord } : {}), ...(run?.busCards ? { busCards: run.busCards } : {}), ...(run?.course ? { course: run.course } : {}) });
function countdownPresentation(stage: StageDefinition, now: Date, playerIds: string[] = [], roomState?: unknown) {
  if (stage.kind === 'minigame') {
    const minigame = startOf(stage, now, roomState); const rules = minigameRules(stage);
    // Undercover: the words and roles are dealt now, kept next to the run (so a pause or a new timer keeps them).
    return { minigame, ...(rules.game === 'undercover' ? { undercover: dealUndercover(withRoomWords(rules.game, rules.settings, roomState) as MinigameSettings<'undercover'>, playerIds, new Date(minigame.startsAt), randomInt) } : {}) };
  }
  // An answer round counts down first ("Get ready"): its own seconds, else the room's (from the game); answers wait for it.
  const seconds = stage.kind === 'collect' ? stage.countdownSeconds ?? getReadySeconds(roomState) : 0;
  if (seconds > 0) return { drawingStartsAt: new Date(now.getTime() + seconds * 1000).toISOString() };
  return {};
}
function playableDuration(stage: StageDefinition, duration: number | null) {
  if (stage.kind === 'minigame' && (stage.game === 'clap-beat' || stage.game === 'cut-the-line' || stage.game === 'match-the-angle' || stage.game === 'where-in-the-world') && duration !== null) {
    return duration + (stage.countdownSeconds === undefined ? MINIGAME_COUNTDOWN_MS : stage.countdownSeconds * 1000);
  }
  return duration === null || stage.kind === 'collect' ? duration : duration + ('countdownSeconds' in stage ? (stage.countdownSeconds ?? 0) * 1000 : 0);
}
const getReadySeconds = (roomState: unknown) => { const seconds = (roomState as { getReadySeconds?: unknown } | null | undefined)?.getReadySeconds; return typeof seconds === 'number' && seconds > 0 ? seconds : 0; };
async function startedDuration(tx: Transaction, stage: StageDefinition, lineupId: string | null, presentation: unknown, now: Date) {
  // Draw together has a clock per step: this is its first, picking an idea.
  if (isTogether(stage)) return openingMs(presentation, now);
  if (stage.kind === 'minigame' && stage.game === 'brick-rally') {
    const countdown = stage.countdownSeconds === undefined ? MINIGAME_COUNTDOWN_MS : stage.countdownSeconds * 1000;
    return countdown + Math.min(stage.durationMs ?? MINIGAMES[stage.game].defaultSeconds * 1000, BRICK_MAX_SECONDS * 1000);
  }
  if (stage.kind === 'minigame' && stage.game === 'count-the-dots') {
    const dots = readMinigameRun(presentation)?.dots;
    requireGame(dots, 'INVALID_STATE');
    return Date.parse(dots.guessAt) - now.getTime() + (stage.durationMs ?? MINIGAMES[stage.game].defaultSeconds * 1000);
  }
  if (stage.kind === 'minigame' && (isSharedPrediction(stage.game) || stage.game === 'draw-the-graph')) {
    const countdown = stage.countdownSeconds === undefined ? MINIGAME_COUNTDOWN_MS : stage.countdownSeconds * 1000;
    return countdown + (stage.durationMs ?? MINIGAMES[stage.game].defaultSeconds * 1000);
  }
  // A challenge whose clock the host starts: no timer until then (the host's Start the clock sets it).
  if (stage.kind === 'challenge' && stage.clockStart === 'host') return null;
  const playable = playableDuration(stage, stage.durationMs);
  // An answer round's countdown comes on top of its time.
  const startsAt = stage.kind === 'collect' ? drawingStartsAt(presentation) : undefined;
  const duration = playable !== null && startsAt ? playable + Math.max(0, Date.parse(startsAt) - now.getTime()) : playable;
  if (duration === null || stage.kind !== 'minigame' || stage.game !== 'relay-drawing') return duration;
  const settings = minigameRules(stage).settings as MinigameSettings<'relay-drawing'>;
  if (!settings.animation) return duration;
  const context = await teamContext(tx, { lineupId, presentation });
  const run = readMinigameRun(presentation);
  if (!context || !run) return duration;
  return Math.max(duration, relayPlan(context, settings, run).guessUntil - now.getTime());
}

export function drawingStartsAt(presentation: unknown): string | undefined {
  const at = (presentation as { drawingStartsAt?: unknown } | null)?.drawingStartsAt;
  return typeof at === 'string' ? at : undefined;
}

/** Reveals a stage; revealing a vote also puts names on the answers that were voted on. */
// Never stamped before the close, even if the server clock stepped back since.
const notBefore = (closedAt: Date | null, now: Date) => closedAt && closedAt > now ? closedAt : now;
/** Returns the stages it revealed (for an undo). */
async function reveal(tx: Transaction, stage: StageRun, now: Date, scope: BestScope): Promise<string[]> {
  const current = await tx.stageRun.findUniqueOrThrow({ where: { id: stage.id }, select: { closedAt: true } });
  await tx.stageRun.update({ where: { id: stage.id }, data: { revealedAt: notBefore(current.closedAt, now) } });
  // A minigame's results also count towards each player's best ever (live rooms only).
  await recordBests(tx, stage, scope, now);
  // Who wrote this?'s last card: its rounds get their names.
  const whoWrote = readWhoWrote(stage.presentation);
  if (whoWrote) {
    if (!lastCard(whoWrote)) return [stage.id];
    const sources = await tx.stageRun.findMany({ where: { id: { in: whoWrote.sources }, sessionId: stage.sessionId, status: 'CLOSED', revealedAt: null }, select: { id: true, closedAt: true } });
    for (const source of sources) await tx.stageRun.update({ where: { id: source.id }, data: { revealedAt: notBefore(source.closedAt, now) } });
    return [stage.id, ...sources.map(source => source.id)];
  }
  const vote = VotePresentationSchema.safeParse(stage.presentation);
  if (!vote.success) return [stage.id];
  const source = await tx.stageRun.findFirst({ where: { id: vote.data.sourceStageRunId, sessionId: stage.sessionId, status: 'CLOSED', revealedAt: null }, select: { id: true, closedAt: true } });
  if (source) await tx.stageRun.update({ where: { id: source.id }, data: { revealedAt: notBefore(source.closedAt, now) } });
  return source ? [stage.id, source.id] : [stage.id];
}

async function present(tx: Transaction, sessionId: string) {
  return (await tx.sessionPlayer.findMany({ where: { sessionId, leftAt: null }, select: { id: true }, orderBy: { joinedAt: 'asc' } })).map(player => player.id);
}
/** Who answers: a player, or the team when its captain answers for it. */
function answerer(actor: Extract<TrustedActor, { role: 'player' }>, context: TeamContext | null) {
  if (!context || context.answers === 'everyone') return { actorKey: actorKey(actor), playerId: actor.playerId, teamId: null };
  const teamId = context.teamOf.get(actor.playerId);
  requireGame(teamId && context.captainOf.get(teamId) === actor.playerId, 'INELIGIBLE');
  return { actorKey: `team:${teamId}`, playerId: null, teamId };
}

export function validateValue(value: SubmissionValue, stage: StageDefinition): void {
  requireGame(stage.kind === 'collect', 'INVALID_SUBMISSION');
  requireGame(value.kind === stage.input.kind, 'INVALID_SUBMISSION');
  if (value.kind === 'choice') requireGame(stage.input.kind === 'choice' && stage.input.options.some(option => option.key === value.choiceKey), 'INVALID_SUBMISSION');
  if (value.kind === 'text') requireGame(stage.input.kind === 'text' && value.text.length <= stage.input.maxLength, 'INVALID_SUBMISSION');
  // A guess inside the round's range (the slider keeps to its steps; a typed number only has to be in range).
  if (value.kind === 'number') requireGame(stage.input.kind === 'number' && value.value >= stage.input.min && value.value <= stage.input.max, 'INVALID_SUBMISSION');
  if (value.kind === 'order') {
    // Exactly one of each item: no omissions, repeats or invented keys.
    const keys = stage.input.kind === 'order' ? stage.input.items.map(item => item.key) : [];
    requireGame(value.keys.length === keys.length && new Set(value.keys).size === keys.length && value.keys.every(key => keys.includes(key)), 'INVALID_SUBMISSION');
  }
}

/**
 * The most a host may give one player or team in a judged stage (a challenge, or a writing, upload or drawing
 * round with host points): its maximum, or its 1st place when it pays by place. Null: the host does not judge it.
 */
const judgeLimit = (stage: StageDefinition) => { const rules = judging(stage); if (!rules) return null; const top = stagePlaces(stage)?.[0]; const max = BigInt(rules.maxAwardMilli); return top && BigInt(top) > max ? BigInt(top) : max; };

// `now` is the server receipt time, taken before waiting for the room lock.
/** `latestRun`: the room's latest run when the caller has just read it in this transaction (service.ts), so it is not read twice. */
export async function applyCommand(tx: Transaction, session: GameSession, definition: GameDefinition, actor: TrustedActor, command: GameCommand, now: Date, live?: LiveSignals, latestRun?: StageRun | null): Promise<Effect> {
  const empty: Effect = { stageRunId: null, submissionId: null };
  if (command.type === 'session.create') return empty;
  if (!PLAYER_COMMANDS.includes(command.type)) requireHost(actor);
  if (command.type === 'player.look') {
    // Built-in parts only (checked by the command schema); allowed in the lobby, during and after the game.
    requireGame(actor.role === 'player', 'FORBIDDEN');
    // A picture must be this player's own, stored as a picture, of the right kind.
    const picture = command.look.picture;
    if (picture) requireGame(await tx.asset.count({ where: { id: picture.assetId, sessionId: session.id, playerId: actor.playerId, purpose: 'AVATAR', removedAt: null, kind: picture.kind === 'photo' ? 'IMAGE' : 'DRAWING' } }) === 1, 'INVALID_COMMAND');
    const seat = await tx.sessionPlayer.update({ where: { id: actor.playerId }, data: { look: command.look } });
    // A person keeps their character for the next game (the parts only; a picture belongs to this room).
    if (seat.personId) { const { picture: _picture, ...parts } = command.look; await tx.person.update({ where: { id: seat.personId }, data: { look: parts } }); }
    return empty;
  }
  if (command.type === 'teams.edit') {
    // The host's own screens only (a player with delegated controls never changes the teams), during the game.
    requireGame(actor.role === 'host' && !actor.actingPlayerId, 'FORBIDDEN');
    requireGame(session.status === 'RUNNING' || session.status === 'PAUSED', 'INVALID_STATE');
    await editGameTeams(tx, session.id, command.teams, now);
    return empty;
  }
  if (command.type === 'player.moderate') {
    const player = await tx.sessionPlayer.findFirst({ where: { id: command.playerId, sessionId: session.id, leftAt: null } });
    requireGame(player, 'INELIGIBLE');
    const look = PlayerLookSchema.safeParse(player.look);
    if (command.photoId) requireGame(await tx.asset.count({ where: { id: command.photoId, sessionId: session.id, playerId: player.id, purpose: 'AVATAR', kind: 'IMAGE', removedAt: null } }) === 1, 'INVALID_COMMAND');
    // A look set by the host: a picture in it must be this player's own, as for the player's own change.
    const picture = command.look?.picture;
    if (picture) requireGame(await tx.asset.count({ where: { id: picture.assetId, sessionId: session.id, playerId: player.id, purpose: 'AVATAR', removedAt: null, kind: picture.kind === 'photo' ? 'IMAGE' : 'DRAWING' } }) === 1, 'INVALID_COMMAND');
    // Only this room's seat changes: the character a signed-in person keeps for their next game stays theirs.
    const nextLook = command.randomLook ? defaultLook(randomUUID()) : command.look ?? (command.photoId ? { ...(look.success ? look.data : defaultLook(player.id)), picture: { assetId: command.photoId, kind: 'photo' as const } } : undefined);
    await tx.sessionPlayer.update({ where: { id: player.id }, data: {
      ...(command.displayName ? { displayName: command.displayName } : {}),
      ...(nextLook ? { look: nextLook } : {}),
    } });
    return empty;
  }
  if (command.type === 'player.removePicture') {
    // Moderation: the host can always take a picture away; the player keeps their character.
    const player = await tx.sessionPlayer.findFirst({ where: { id: command.playerId, sessionId: session.id }, select: { id: true, look: true } });
    requireGame(player, 'INELIGIBLE');
    const look = PlayerLookSchema.safeParse(player.look);
    if (look.success && look.data.picture) { const { picture: _removed, ...rest } = look.data; await tx.sessionPlayer.update({ where: { id: player.id }, data: { look: rest } }); }
    return empty;
  }
  const roomState = (session.state ?? {}) as { tryout?: boolean; roomClosed?: boolean; nextRoom?: string | null };
  if (command.type === 'minigame.tryout') {
    requireGame(session.mode === 'REHEARSAL' && roomState.tryout === true, 'FORBIDDEN');
    requireGame(session.status !== 'FINISHED' && !roomState.roomClosed && !roomState.nextRoom, 'INVALID_STATE');
    const chosen = locateStage(definition, command.game, 'play');
    const pool = command.game === 'eight-ball' && chosen?.stage.kind === 'duel' &&
      chosen.stage.contest?.kind === 'game' && chosen.stage.contest.game === 'eight-ball';
    requireGame(chosen && (pool || (chosen.stage.kind === 'minigame' && chosen.stage.game === command.game)), 'INVALID_COMMAND');
    const players = await present(tx, session.id);
    const minPlayers = TEAM_MINIGAMES.some(game => game === command.game) ? 2 : 1;
    requireGame(players.length >= minPlayers, 'INELIGIBLE');
    const poolPlayers = command.poolPlayers ?? (pool && players.length === 1 ? [players[0]!] as [string] : undefined);
    if (poolPlayers) {
      requireGame(pool, 'INVALID_COMMAND');
      requireGame(new Set(poolPlayers).size === poolPlayers.length && poolPlayers.every(id => players.includes(id)), 'INELIGIBLE');
    }
    if (command.poolSeconds !== undefined) requireGame(pool && (poolPlayers?.length ?? players.length) >= 2, 'INVALID_COMMAND');
    if (command.poolBallBehavior !== undefined || command.poolStart !== undefined) requireGame(pool, 'INVALID_COMMAND');
    const previous = await tx.stageRun.findFirst({ where: { sessionId: session.id }, orderBy: { number: 'desc' } });
    if (previous?.status === 'ACTIVE') {
      // An abandoned attempt stays in history without a reveal or a score award.
      await tx.stageRun.update({ where: { id: previous.id }, data: { status: 'CLOSED', closedAt: now, deadlineAt: null, pausedRemainingMs: null } });
    } else if (previous?.deadlineAt || previous?.pausedRemainingMs != null) {
      await tx.stageRun.update({ where: { id: previous.id }, data: timerColumns(null, false, now) });
    }
    if (session.status === 'PAUSED') {
      await tx.gameSession.update({ where: { id: session.id }, data: { state: { ...roomState, breakStartedAt: null, breakVoters: [] } } });
    }
    return { ...empty, stageRunId: (await openStage(tx, session.id, (previous?.number ?? 0) + 1, chosen, definition, now,
      pool ? { players: poolPlayers, seconds: command.poolSeconds, ballBehavior: command.poolBallBehavior, start: command.poolStart } : undefined)).id };
  }
  if (command.type === 'stage.jump') {
    // Test bench only (bench-jump.ts). The host's own screen: a phone with delegated controls never jumps.
    requireGame(actor.role === 'host' && !actor.actingPlayerId, 'FORBIDDEN');
    await requireBenchRoom(tx, session);
    requireGame(session.status !== 'RECOVERING', 'INVALID_STATE');
    const chosen = locateStage(definition, command.nodeKey, command.stageKey);
    requireGame(chosen, 'INVALID_COMMAND');
    const previous = await tx.stageRun.findFirst({ where: { sessionId: session.id }, orderBy: { number: 'desc' } });
    // The question on screen ends as the host's Next ends it: closed, its clock stopped, revealed with its points
    // (answers a later vote still needs stay hidden until that vote). Not a party choice, duel or team forming, which
    // set up more than their own results, and not the question that is about to be played again (its points go anyway).
    if (previous?.status === 'ACTIVE') await tx.stageRun.update({ where: { id: previous.id }, data: { status: 'CLOSED', closedAt: now, deadlineAt: null, pausedRemainingMs: null } });
    else if (previous?.deadlineAt || previous?.pausedRemainingMs != null) await tx.stageRun.update({ where: { id: previous.id }, data: timerColumns(null, false, now) });
    let paid: Award[] = [];
    const ending = previous && !previous.revealedAt ? locateRunStage(definition, previous) : null;
    if (previous && ending && !['route', 'duel', 'teams'].includes(ending.stage.kind) && !readForming(previous.presentation)
      && !(previous.nodeKey === chosen.nodeKey && previous.stageKey === chosen.stage.key) && !isVoteSource(definition, ending.nodeKey, ending.stage.key)) {
      await reveal(tx, { ...previous, status: 'CLOSED' }, now, { definition, mode: session.mode });
      paid = await revealAwards(tx, { ...previous, status: 'CLOSED' }, ending.stage);
    }
    // A break ends; a finished game plays on from the chosen question.
    if (session.status === 'PAUSED') await tx.gameSession.update({ where: { id: session.id }, data: { state: { ...roomState, breakStartedAt: null, breakVoters: [] } } });
    if (session.status === 'FINISHED') await tx.gameSession.update({ where: { id: session.id }, data: { status: 'RUNNING', endedAt: null } });
    const awards = [...paid, ...await replacedPoints(tx, session.id, chosen.nodeKey, chosen.stage.key)];
    const opened = await openStage(tx, session.id, (previous?.number ?? 0) + 1, chosen, definition, now);
    return { ...empty, stageRunId: opened.id, awards };
  }
  if (command.type === 'session.start') {
    requireGame(session.status === 'LOBBY' && !roomState.tryout, 'INVALID_STATE');
    return { ...empty, stageRunId: (await openStage(tx, session.id, 1, firstStage(definition), definition, now, undefined, undefined, { run: null, awards: [] })).id };
  }
  if (command.type === 'session.pause' || command.type === 'session.resume') {
    requireGame(session.status === (command.type === 'session.pause' ? 'RUNNING' : 'PAUSED'), 'INVALID_STATE');
    const pausing = command.type === 'session.pause';
    // Continuing also ends a break (the room remembers a break in its state) and clears any votes for one.
    const state = session.state && typeof session.state === 'object' && !Array.isArray(session.state) ? session.state as Record<string, unknown> : {};
    await tx.gameSession.update({ where: { id: session.id }, data: { status: pausing ? 'PAUSED' : 'RUNNING', ...(pausing ? {} : { state: { ...state, breakStartedAt: null, breakVoters: [] } as object }) } });
    // A closed round's count to its result stands still too.
    const last = await tx.stageRun.findFirst({ where: { sessionId: session.id }, orderBy: { number: 'desc' } });
    const closing = last && isClosing(last) ? holdClosing(last, pausing, 'pause', now) : null;
    if (last && closing) await tx.stageRun.update({ where: { id: last.id }, data: { presentation: withClosing(last.presentation, closing) } });
    // A pause freezes the clock; resuming restarts it with the same remainder.
    const active = await tx.stageRun.findFirst({ where: { sessionId: session.id, OR: [{ status: 'ACTIVE' }, { deadlineAt: { not: null } }, { pausedRemainingMs: { not: null } }] }, orderBy: { number: 'desc' } });
    if (active) {
      // A pause stops a running minigame on every phone (they stop playing while the room is paused);
      // resuming gives everyone who has not finished a fresh countdown. Lucky doors keep their secret order.
      const entry = locateRunStage(definition, active); const run = readMinigameRun(active.presentation);
      let restart = {};
      const startsAt = drawingStartsAt(active.presentation);
      if (startsAt) {
        const stored = active.presentation as Record<string, unknown>;
        const remaining = pausing ? Math.max(0, Date.parse(startsAt) - now.getTime()) : Number(stored['pausedDrawingMs'] ?? 0);
        restart = { presentation: { ...stored, drawingStartsAt: new Date(now.getTime() + remaining).toISOString(), pausedDrawingMs: pausing ? remaining : 0 } as object };
      }
      if (pausing && entry?.stage.kind === 'minigame' && entry.stage.game === 'speed-run' && run) {
        const raceElapsedMs = (run.raceElapsedMs ?? 0) + Math.max(0, now.getTime() - Date.parse(run.startsAt));
        restart = { presentation: { ...(active.presentation as object), minigame: { ...run, raceElapsedMs } } };
      }
      if (pausing && entry?.stage.kind === 'minigame' && run?.relayPrompts) {
        restart = { presentation: { ...(active.presentation as object), minigame: { ...run, relayPausedAt: now.toISOString() } } };
      }
      if (run?.dots) {
        const updated = pausing ? { dots: { ...run.dots, pausedAt: now.toISOString() } }
          : shiftDotWindow(run.startsAt, run.dots, Date.parse(run.dots.pausedAt ?? now.toISOString()), now);
        restart = { presentation: { ...(active.presentation as object), minigame: { ...run, ...updated } } };
      } else if (!pausing && run && (run.cutTarget !== undefined || run.angleTarget !== undefined || run.graph)) {
        // Keep the target and let the remaining timer be used entirely for play.
        restart = { presentation: { ...(active.presentation as object), minigame: { ...run, startsAt: now.toISOString() } } };
      } else if (run?.together) {
        // Draw together goes on exactly where it was: its table stays, its clock was frozen.
      } else if (!pausing && entry?.stage.kind === 'minigame' && run) {
        // Step games keep their sides; a running team vote gets its full time again.
        const rules0 = minigameRules(entry.stage);
        const countdownMs = entry.stage.countdownSeconds === undefined ? MINIGAME_COUNTDOWN_MS : entry.stage.countdownSeconds * 1000;
        const steps = run.steps ? Object.fromEntries(Object.entries(run.steps).map(([key, side]) => [key, side.voteEndsAt ? { ...side, voteEndsAt: new Date(now.getTime() + countdownMs + rules0.voteSeconds * 1000).toISOString() } : side])) : null;
        let started = { ...startOf(entry.stage, now), ...keepDrawn(run), doorsMilli: run.doorsMilli, ...(run.coin ? { coin: run.coin } : {}), ...(run.roulette === undefined ? {} : { roulette: run.roulette }), ...(run.raceElapsedMs === undefined ? {} : { raceElapsedMs: run.raceElapsedMs }), ...(run.relayPrompts === undefined ? {} : { relayPrompts: run.relayPrompts }), ...(steps ? { steps } : {}) };
        // Pass the pencil continues at the first turn some team has not drawn yet, with a fresh countdown.
        const rules = minigameRules(entry.stage); const context = rules.game === 'relay-drawing' ? await teamContext(tx, active) : null;
        if (run.relayPausedAt && run.relayPrompts) {
          const paused = Math.max(0, now.getTime() - Date.parse(run.relayPausedAt));
          started = { ...started, startsAt: new Date(Date.parse(run.startsAt) + paused).toISOString() };
        } else if (context) {
          const plan = relayPlan(context, rules.settings as MinigameSettings<'relay-drawing'>, run);
          const parts = await tx.submission.findMany({ where: { stageRunId: active.id, slotKey: { startsWith: 'part-' } }, select: { playerId: true, slotKey: true } });
          const done = (teamId: string, turn: number) => parts.some(part => part.playerId && context.teamOf.get(part.playerId) === teamId && part.slotKey === `part-${turn}`);
          const next = Array.from({ length: plan.turns }, (_, turn) => turn).find(turn => plan.teams.some(team => !done(team.teamId, turn))) ?? plan.turns;
          started = { ...started, startsAt: new Date(Date.parse(started.startsAt) - next * plan.turnMs).toISOString() };
        }
        restart = { presentation: { ...(active.presentation as object), minigame: started } };
      }
      const board = heldBoard(active.presentation, pausing, now);
      if (board) restart = { presentation: board };
      await tx.stageRun.update({ where: { id: active.id }, data: { ...timerColumns(remainingMs(active, now), pausing, now), ...restart } });
    }
    return empty;
  }
  if (command.type === 'score.verdict') {
    // Like corrections: during and after the game, on any revealed quiz or ordering round.
    requireGame(session.status !== 'LOBBY', 'INVALID_STATE');
    const result = await answerVerdict(tx, session.id, definition, { commandId: command.commandId, submissionId: command.submissionId, correct: command.correct });
    return { ...empty, awards: result.awards, verdict: result.verdict };
  }
  if (command.type === 'score.adjust') {
    // Corrections work during and after the game, and for players who have left.
    requireGame(session.status !== 'LOBBY', 'INVALID_STATE');
    const player = await tx.sessionPlayer.findFirst({ where: { id: command.playerId, sessionId: session.id }, select: { id: true } });
    requireGame(player, 'INELIGIBLE');
    return { ...empty, awards: [{ playerId: player.id, amountMilli: BigInt(command.amountMilli), stageRunId: null, awardKey: `adjust:${command.commandId}`, reason: command.reason, kind: 'ADJUSTMENT' }] };
  }
  if (command.type === 'stage.undo') {
    const undone = await undoStep(tx, session, actor, command, now);
    return { ...empty, stageRunId: undone.stageRunId, awards: undone.awards };
  }
  if (command.type === 'nextScene.skip') return { ...empty, stageRunId: await skipNextScene(tx, session, definition, now) };
  if (command.type === 'nextScene.another') return { ...empty, stageRunId: await anotherNextScene(tx, session.id, command.stageRunId) };
  requireGame(session.status === 'RUNNING' || (command.type === 'stage.timer' && session.status === 'PAUSED'), 'INVALID_STATE');
  // Only the room's latest run takes commands: that one read, and it must be the one named (one trip, not two).
  const found = latestRun !== undefined ? latestRun : await tx.stageRun.findFirst({ where: { sessionId: session.id }, orderBy: { number: 'desc' } });
  requireGame(found && found.id === command.stageRunId && found.nodeKey === session.currentNodeKey, 'INVALID_STATE');
  let stage: StageRun = found;
  const latest = { id: found.id };
  // The run names its node and stage; the definition (immutable for the session) supplies the rules.
  const entry = locateRunStage(definition, stage);
  requireGame(entry, 'INVALID_STATE');
  const choice = entry.stage.kind === 'route' ? entry.stage : null;
  const decided = choice ? await tx.routeDecision.findUnique({ where: { stageRunId: stage.id } }) : null;
  if (command.type === 'wheel.spin') {
    // The host spins the wheel set on this scene, as often as they like while the scene is on.
    await spinWheel(tx, session.id, definition, stage, entry.stage, now);
    return { ...empty, stageRunId: stage.id };
  }
  if (command.type === 'wheel.close') {
    // The spun wheel stays on every screen until the host closes it.
    await closeWheel(tx, stage);
    return { ...empty, stageRunId: stage.id };
  }
  if (command.type === 'wheel.clear') {
    // The last wheel result stays in the corner until the host clears it (or its scene setting ends it).
    await clearWheelNote(tx, stage);
    return { ...empty, stageRunId: stage.id };
  }
  if (command.type === 'duel.pick') {
    // Not during How it works: the betting (and with it the pair) comes after it.
    requireGame(entry.stage.kind === 'duel' && !readExplain(stage.presentation)?.auto, 'INVALID_STATE');
    const picked = await pickDuelists(tx, stage, entry.stage, command.playerIds, await present(tx, session.id));
    // Betting starts now, with the scene's betting time.
    await tx.stageRun.update({ where: { id: stage.id }, data: { presentation: { ...(stage.presentation as object), duel: picked.duel as object }, eligibility: { formatVersion: 1, playerIds: picked.eligible }, ...timerColumns(entry.stage.durationMs, false, now) } });
    return { ...empty, stageRunId: stage.id };
  }
  if (command.type === 'duel.decide') {
    // Naming the winner closes the betting, pays out and shows the result, in one step.
    requireGame(entry.stage.kind === 'duel', 'INVALID_STATE');
    const duel = readDuel(stage.presentation);
    const decided = command.winnerId === undefined ? { duel: tieDuel(entry.stage, duel), awards: [] }
      : await decideDuel(tx, stage, entry.stage, command.winnerId,
        entry.stage.contest?.kind === 'game' && entry.stage.contest.game === 'eight-ball' ? pickTimedPoolWinner(duel, command.winnerId) : duel);
    await tx.stageRun.update({ where: { id: stage.id }, data: { presentation: { ...(stage.presentation as object), duel: decided.duel as object },
      ...(stage.status === 'ACTIVE' ? { status: 'CLOSED', closedAt: now, deadlineAt: null, pausedRemainingMs: null } : {}) } });
    await reveal(tx, { ...stage, status: 'CLOSED' }, now, { definition, mode: session.mode });
    return { ...empty, stageRunId: stage.id, awards: decided.awards };
  }
  if (command.type === 'duel.move' || command.type === 'duel.resign' || command.type === 'duel.draw') {
    // A duelist plays the duel's game (after betting has closed). A win names the winner and pays out at once; a draw in Arcade ends the round.
    requireGame(actor.role === 'player' && entry.stage.kind === 'duel', 'INVALID_STATE');
    requireGame(stage.status !== 'CLOSED' || !stage.deadlineAt || now < stage.deadlineAt, 'TOO_LATE');
    const played = duelPlay(stage, actor.playerId, command.type === 'duel.move' ? { move: command.move } : command.type === 'duel.draw' ? { draw: command.answer } : { resign: true });
    if (!played.winnerId) {
      await tx.stageRun.update({ where: { id: stage.id }, data: { presentation: { ...(stage.presentation as object), duel: played.duel as object } } });
      const match = played.duel.match;
      const outcome = match ? matchOutcome(match) : null;
      const pool = match?.game === 'eight-ball';
      const drawEndsRound = outcome?.kind === 'draw' && (pool || await tx.arcadeRound.count({ where: { sessionId: session.id, endedAt: null } }) > 0);
      if (outcome && ((pool && played.duel.practicePlayerId) || drawEndsRound)) {
        await tx.stageRun.update({ where: { id: stage.id }, data: timerColumns(null, false, now) });
        await reveal(tx, stage, now, { definition, mode: session.mode });
      }
      return { ...empty, stageRunId: stage.id };
    }
    const decided = await decideDuel(tx, stage, entry.stage, played.winnerId, played.duel);
    await tx.stageRun.update({ where: { id: stage.id }, data: { ...timerColumns(null, false, now), presentation: { ...(stage.presentation as object), duel: decided.duel as object } } });
    await reveal(tx, stage, now, { definition, mode: session.mode });
    return { ...empty, stageRunId: stage.id, awards: decided.awards };
  }
  if (command.type === 'route.decide') {
    // The host may pick any option, at any time until a route is recorded.
    requireGame(choice, 'INVALID_STATE');
    requireGame(!decided, 'ALREADY_DECIDED');
    requireGame(choice.options.some(option => option.key === command.optionKey), 'INVALID_COMMAND');
    if (stage.status === 'ACTIVE') await tx.stageRun.update({ where: { id: stage.id }, data: { status: 'CLOSED', closedAt: now, deadlineAt: null, pausedRemainingMs: null } });
    const { counts, voterCount } = await countsFor(tx, stage, choice);
    const tie = pendingReason(counts, choice) === 'tie' && leadersOf(counts).includes(command.optionKey);
    // A minigame draw shows its result as it is made, so the host's own pick is announced at once too.
    if (choice.decide.method === 'draw') await reveal(tx, { ...stage, status: 'CLOSED' }, now, { definition, mode: session.mode });
    return { ...empty, stageRunId: stage.id, decision: decisionFor(definition, stage, choice, { optionKey: command.optionKey, reason: tie ? 'TIE_BREAK' : 'HOST' },
      { voterCount, counts, leaders: leadersOf(counts), resolution: 'host', random: null, closedBy: 'decide' }) };
  }
  if (command.type.startsWith('territory.')) {
    // Territory (page 44 item 7): only while this scene's Territory step is on screen.
    const step = readStep(stage.presentation);
    requireGame(stage.revealedAt && step?.side === 'after' && stepsOf(entry.stage, 'after')[step.index] === 'territory', 'INVALID_STATE');
    if (command.type === 'territory.pick' || command.type === 'territory.answer' || command.type === 'territory.winner') requireGame(actor.role === 'player', 'FORBIDDEN');
    const awards = await territoryCommand(tx, session, definition, stage, actor.role === 'player' ? actor.playerId : null, command as Parameters<typeof territoryCommand>[5], now);
    return { ...empty, stageRunId: stage.id, awards };
  }
  if (command.type.startsWith('quizBoard.')) {
    const played = await quizBoardCommand(tx, stage, entry.stage, actor, command as QuizBoardCommand, now);
    if (played.ended) {
      // No square is left: the scene ends and shows its result.
      await tx.stageRun.update({ where: { id: stage.id }, data: { status: 'CLOSED', closedAt: now, ...timerColumns(null, false, now) } });
      await reveal(tx, stage, now, { definition, mode: session.mode });
    }
    return { ...empty, stageRunId: stage.id, awards: played.awards, ...(played.ended ? {} : { boardOnly: true as const }) };
  }
  if (command.type === 'stage.close' && entry.stage.kind === 'quizboard') {
    // The host ends the board early, whatever is on it: the points given so far stay, and the scene shows its result.
    requireGame(stage.status === 'ACTIVE' && !readForming(stage.presentation), 'INVALID_STATE');
    const { presentation, ended } = endedBoard(stage.presentation, entry.stage);
    // The last question comes first, when the board has one: the scene goes on with it.
    if (!ended) { await tx.stageRun.update({ where: { id: stage.id }, data: { presentation } }); return { ...empty, stageRunId: stage.id }; }
    await tx.stageRun.update({ where: { id: stage.id }, data: { status: 'CLOSED', closedAt: now, ...timerColumns(null, false, now), presentation } });
    await reveal(tx, stage, now, { definition, mode: session.mode });
    return { ...empty, stageRunId: stage.id };
  }
  // A Round scene that moves on by itself: its countdown ending is Next.
  const movesOn = command.type === 'stage.timeout' && stage.status === 'ACTIVE' && roundMovesOn(entry.stage);
  if (movesOn) requireGame(stage.deadlineAt && now.getTime() >= closesAt(stage.deadlineAt, graceFor(entry.stage)), 'INVALID_STATE');
  // Show the round's winners (owner, 16 Dec 2026): a round judged after its reveal celebrates when the host says so, not as
  // the points come in; Next then moves on.
  if (command.type === 'stage.celebrate') {
    requireGame(Boolean(stage.revealedAt) && latest?.id === stage.id, 'INVALID_STATE');
    await tx.stageRun.update({ where: { id: stage.id }, data: { presentation: { ...(stage.presentation as Record<string, unknown> | null), celebrate: true } as object } });
    return { ...empty, stageRunId: stage.id };
  }
  // Back one step (owner, 16 Dec 2026): before the question to the step before it; after the reveal to the step before it,
  // and from the first one back to the reveal. Only while a step is on screen; the scene itself is left as it is.
  if (command.type === 'stage.stepBack') {
    const step = readStep(stage.presentation);
    requireGame(Boolean(step) && latest?.id === stage.id && (step!.side === 'after' ? Boolean(stage.revealedAt) : step!.index > 0 && stage.status === 'ACTIVE'), 'INVALID_STATE');
    let back = step!.index > 0 ? { side: step!.side, index: step!.index - 1 } : null;
    // Back passes over a leader step that Next passed over too.
    if (back && await passesLeader(tx, stage, entry.stage, back)) back = back.index > 0 ? { side: back.side, index: back.index - 1 } : null;
    await tx.stageRun.update({ where: { id: stage.id }, data: { presentation: withStep(stage.presentation, back) as object } });
    return { ...empty, stageRunId: stage.id };
  }
  // A map scene's Places (page 48, board 13). Skip, or Swap of the place being played: its pins are let go (nobody scores
  // it) and the room moves on as with Next, to the next place or (swapped) the same place again with its new one.
  let placeMovesOn = false;
  if (command.type === 'stage.geoPlaces') {
    const place = readGeoPlace(stage.presentation); const original = locateStage(definition, stage.nodeKey, stage.stageKey)?.stage;
    requireGame(place && original?.kind === 'minigame' && !stage.revealedAt, 'INVALID_STATE');
    const changed = changePlaces(original, place, command.action, command.index, session.state);
    requireGame(changed, 'INVALID_STATE');
    const waiting = stage.status === 'ACTIVE' && (Boolean(readExplain(stage.presentation)) || readStep(stage.presentation)?.side === 'before');
    if (changed.used.length !== usedPlaces(session.state).length) await tx.gameSession.update({ where: { id: session.id }, data: { state: { ...(session.state as object), geoUsed: changed.used } } });
    if (!changed.restart || (waiting && command.action === 'swap')) {
      // A place to come, or the place before it has started (its steps before, its Ready moment): changed where it is.
      await tx.stageRun.update({ where: { id: stage.id }, data: { presentation: { ...(stage.presentation as object), geoPlace: changed.restart ? swapNow(original, changed.place) : changed.place } } });
      return { ...empty, stageRunId: stage.id };
    }
    requireGame(!waiting, 'INVALID_STATE');
    await tx.submission.deleteMany({ where: { stageRunId: stage.id } });
    stage = await tx.stageRun.update({ where: { id: stage.id }, data: { status: 'CLOSED', closedAt: stage.closedAt ?? now, deadlineAt: null, pausedRemainingMs: null,
      presentation: { ...(stage.presentation as object), geoPlace: changed.place } } });
    placeMovesOn = true;
  }
  // Skip steps after the reveal: Next, past the steps that are left (before the question it is handled with the explanation).
  const skipAfter = command.type === 'stage.skipSteps' && readStep(stage.presentation)?.side === 'after';
  if (command.type === 'stage.advance' || movesOn || skipAfter || placeMovesOn) {
    requireGame(!roomState.tryout, 'INVALID_STATE');
    // A show-only scene ends when the host moves on; other stages are closed first.
    // A Pick teams scene ends once its teams are confirmed.
    const cards = entry.stage.kind === 'whowrote' || entry.stage.kind === 'aboutplayer' || entry.stage.kind === 'mostlikely' ? readWhoWrote(stage.presentation) : null;
    const done = isShowOnly(entry.stage) || (entry.stage.kind === 'teams' && !readForming(stage.presentation)) || (cards !== null && !cards.cards.length);
    requireGame((stage.status === 'CLOSED' || (stage.status === 'ACTIVE' && done)) && latest?.id === stage.id, 'INVALID_STATE');
    // Moving on makes the finished stage's results public, except answers that a
    // later vote still needs to show without names; the vote's reveal uncovers those.
    // A route goes where its recorded decision says, even after a restart; never a fresh vote.
    // Who wrote this? goes on with its next card (the scene again) until every card has been played.
    // …and a map scene with its next place.
    const more = moreCards(cards) || moreGeoPlaces(stage.presentation);
    const next = more ? entry : nextStage(definition, { nodeKey: stage.nodeKey, stageKey: stage.stageKey }, decided ? { selectedEdgeKey: decided.selectedEdgeKey, destinationNodeKey: decided.destinationNodeKey } : null);
    requireGame(next !== 'DECISION_PENDING', 'DECISION_PENDING');
    if (stage.status === 'ACTIVE') await tx.stageRun.update({ where: { id: stage.id }, data: { status: 'CLOSED', closedAt: now, deadlineAt: null, pausedRemainingMs: null } });
    else if (stage.deadlineAt || stage.pausedRemainingMs !== null) await tx.stageRun.update({ where: { id: stage.id }, data: timerColumns(null, false, now) });
    // Scores the host put on screen between rounds (decision 14) go away with Next.
    if ((roomState as { scoresShown?: boolean }).scoresShown) await tx.gameSession.update({ where: { id: session.id }, data: { state: { ...(session.state as object), scoresShown: false } } });
    let awards: Award[] = []; let revealed: string[] = [];
    const revealsNow = !stage.revealedAt && !isVoteSource(definition, entry.nodeKey, entry.stage.key);
    if (revealsNow) { revealed = await reveal(tx, stage, now, { definition, mode: session.mode }); awards = await revealAwards(tx, stage, entry.stage); }
    // Steps after the scene (who got it right, the points, the scoreboard, the leader; owner, 15 Dec 2026): Next shows
    // each of them before the game moves on (after the last card of a scene that plays several). Next on a scene that was
    // not revealed yet shows the reveal first: its steps follow on the next Next, never in its place.
    if (revealsNow && !done && !more && !skipAfter && stepsOf(entry.stage, 'after').length) return { ...empty, awards, stageRunId: stage.id };
    // Territory's step: Next decides a running pick or battle question as it stands, and asks the next question after a level one.
    const shownStep = readStep(stage.presentation);
    if (command.type === 'stage.advance' && !revealsNow && shownStep?.side === 'after' && stepsOf(entry.stage, 'after')[shownStep.index] === 'territory') {
      const decidedNow = await territoryNext(tx, session, definition, stage, now);
      if (decidedNow) return { ...empty, awards: decidedNow, stageRunId: stage.id };
    }
    let afterStep = more || skipAfter ? null : nextStep(entry.stage, shownStep, 'after');
    // The leader “when somebody new leads”: passed over while the same one still leads (leader.ts).
    if (afterStep && await passesLeader(tx, stage, entry.stage, afterStep)) afterStep = nextStep(entry.stage, afterStep, 'after');
    // Opening Territory's step: who moves and what they may take. Off, or a round without teams: the step is passed over.
    while (afterStep && stepsOf(entry.stage, 'after')[afterStep.index] === 'territory') {
      const opened = await openTerritory(tx, session, definition, stage, entry.stage);
      if (opened) { await saveTerritory(tx, session, stage, opened, now, { step: afterStep }); return { ...empty, awards, stageRunId: stage.id }; }
      afterStep = nextStep(entry.stage, afterStep, 'after');
    }
    if (afterStep) {
      await tx.stageRun.update({ where: { id: stage.id }, data: { presentation: withStep(stage.presentation, afterStep) as object, ...(readTerritory(stage.presentation)?.timed ? timerColumns(null, false, now) : {}) } });
      return { ...empty, awards, stageRunId: stage.id };
    }
    const finished = entry.stage.kind === 'whowrote' && cards?.cards.length && !moreCards(cards) ? { whoWroteDone: stage.id } : {};
    if (next === 'END') {
      // Territory's end screen first (board 25): most countries wins, and the points per country.
      const ended = command.type === 'stage.advance' ? await territoryEnd(tx, session, definition, stage, now) : null;
      if (ended) return { ...empty, awards: [...awards, ...ended], stageRunId: stage.id };
      const nextScene = await nextSceneFor(tx, session.id, definition, { run: stage, awards }, null, null, now);
      const { state } = await tx.gameSession.findUniqueOrThrow({ where: { id: session.id }, select: { state: true } });
      await tx.gameSession.update({ where: { id: session.id }, data: { status: 'FINISHED', endedAt: now, currentNodeKey: null, ...(nextScene ? { state: { ...(state as object), nextScene } } : {}) } });
      return { ...empty, awards, ...finished };
    }
    const opened = await openStage(tx, session.id, stage.number + 1, next, definition, now, undefined, more ? stage : undefined, more ? undefined : { run: stage, awards });
    // Next can be undone when the scene it opened stands on its own: not one that starts by making teams, a party
    // choice or a duel (those set up more than the scene itself). The end of the game pays chips: never undone.
    const undoable = !placeMovesOn && !readForming(opened.presentation) && !['route', 'duel', 'teams'].includes(next.stage.kind);
    return { ...empty, awards, stageRunId: opened.id, ...finished, ...(undoable ? { undo: stepUndo(stage, session, now, { revealed, opened: opened.id }) } : {}) };
  }
  // Draw together: every move, and the clock of the step it is in. The last answer ends the round and shows its points.
  if (command.type === 'together.act' || ((command.type === 'stage.close' || command.type === 'stage.timeout') && stage.status === 'ACTIVE' && isTogether(entry.stage) && readMinigameRun(stage.presentation)?.together)) {
    requireGame(stage.status === 'ACTIVE' && isTogether(entry.stage) && !readForming(stage.presentation) && !readExplain(stage.presentation), 'INVALID_STATE');
    const played: Played = command.type === 'together.act' ? await actTogether(tx, stage, entry.stage, session.state, command, actor.role === 'player' ? actor.playerId : null, now)
      : command.type === 'stage.close' ? await stopTogether(tx, stage, now) : await timeUpTogether(tx, stage, entry.stage, now);
    if (!played.ended) return { ...empty, stageRunId: stage.id };
    const over = await tx.stageRun.update({ where: { id: stage.id }, data: { status: 'CLOSED', closedAt: now, ...timerColumns(null, false, now) } });
    await reveal(tx, over, now, { definition, mode: session.mode });
    return { ...empty, stageRunId: stage.id, awards: await revealAwards(tx, over, entry.stage) };
  }
  if (command.type === 'stage.close' || command.type === 'stage.timeout') {
    if (command.type === 'stage.timeout' && stage.status === 'ACTIVE' && drawPending(stage.presentation) && !readForming(stage.presentation)) {
      // Nobody drew: the timer draws the game picked when the scene opened.
      requireGame(stage.deadlineAt && now.getTime() >= stage.deadlineAt.getTime(), 'INVALID_STATE');
      await drawMinigame(tx, stage, definition, session, undefined, now);
      return { ...empty, stageRunId: stage.id };
    }
    if (command.type === 'stage.timeout' && stage.status === 'ACTIVE' && readExplain(stage.presentation)?.auto && !readForming(stage.presentation)) {
      // The Ready moment's 15 s are up: play starts for everyone, ready or not.
      requireGame(stage.deadlineAt && now.getTime() >= stage.deadlineAt.getTime(), 'INVALID_STATE');
      await startExplained(tx, stage, entry.stage, session.state, now);
      return { ...empty, stageRunId: stage.id };
    }
    if (command.type === 'stage.timeout' && stage.status === 'CLOSED' && stage.revealedAt && readTerritory(stage.presentation)?.timed) {
      // Territory's pick or battle question: time is up.
      const awards = await territoryNext(tx, session, definition, stage, now, true);
      return { ...empty, stageRunId: stage.id, awards: awards ?? [] };
    }
    if (command.type === 'stage.timeout' && stage.status === 'CLOSED' && entry.stage.kind === 'duel') {
      requireGame(!stage.revealedAt && stage.deadlineAt && now >= stage.deadlineAt, 'INVALID_STATE');
      const timed = endTimedPool(stage);
      requireGame(timed.match, 'INVALID_STATE');
      const outcome = matchOutcome(timed.match);
      const decided = outcome?.kind === 'win' ? await decideDuel(tx, stage, entry.stage, duelists(timed)![outcome.seat], timed) : null;
      await tx.stageRun.update({ where: { id: stage.id }, data: { ...timerColumns(null, false, now), presentation: { ...(stage.presentation as object), duel: (decided?.duel ?? timed) as object } } });
      if (decided) await reveal(tx, stage, now, { definition, mode: session.mode });
      return { ...empty, stageRunId: stage.id, awards: decided?.awards ?? [] };
    }
    requireGame(stage.status === 'ACTIVE', 'INVALID_STATE');
    // Teams must be confirmed before a team round can end: later rounds (and the
    // validator) rely on a lineup existing once a team round has run.
    requireGame(!readForming(stage.presentation), 'INVALID_STATE');
    // Automatic closing can never end a stage early or override a pause/extension.
    if (command.type === 'stage.timeout') requireGame(stage.deadlineAt && now.getTime() >= closesAt(stage.deadlineAt, graceFor(entry.stage)), 'INVALID_STATE');
    const prediction = entry.stage.kind === 'minigame' && isSharedPrediction(entry.stage.game);
    // Heads or Tails may wait for the host to flip (Reveal) instead of landing as the guesses close.
    const flip = prediction && !hostFlips(entry.stage);
    if (prediction) {
      const run = readMinigameRun(stage.presentation);
      requireGame(run?.coin !== undefined || run?.roulette !== undefined, 'INVALID_STATE');
    }
    const poolSeconds = entry.stage.kind === 'duel' && readDuel(stage.presentation)?.match?.game === 'eight-ball' ? entry.stage.matchSeconds : undefined;
    const closed = await tx.stageRun.update({ where: { id: stage.id }, data: { status: 'CLOSED', closedAt: now, presentation: withClosing(stage.presentation, { by: command.type === 'stage.timeout' ? 'time' : 'host' }), ...timerColumns(poolSeconds === undefined ? null : poolSeconds * 1000, false, now) } });
    // A choice picked on a phone but not sent yet still counts (picks.ts).
    const picked = await sendPicks(tx, closed, entry.stage);
    if (flip) {
      await reveal(tx, stage, now, { definition, mode: session.mode });
      return { ...empty, stageRunId: stage.id, awards: await revealAwards(tx, stage, entry.stage) };
    }
    // A route vote tallies once as it closes; a tie or empty vote may wait for the host.
    // A minigame draw is drawn as it closes and shown to everyone at once.
    const decision = choice ? await closeRoute(tx, definition, stage, choice, command.type === 'stage.timeout' ? 'timeout' : 'close') : null;
    if (choice?.decide.method === 'draw') await reveal(tx, stage, now, { definition, mode: session.mode });
    // The host's own Close answers on a question, vote or challenge can be undone (a minigame or duel keeps playing by itself; a party choice is tallied).
    const undoable = command.type === 'stage.close' && !choice && ['collect', 'vote', 'challenge'].includes(entry.stage.kind);
    return { ...empty, stageRunId: stage.id, decision, awards: picked, ...(undoable ? { undo: stepUndo(stage, session, now, { revealed: [], opened: null }) } : {}) };
  }
  const forming = readForming(stage.presentation);
  // Pick teams with steps before it (owner, 16 Dec 2026): they show first, and the teams are made once they are over.
  const teamSteps = Boolean(forming && entry.stage.kind === 'teams' && readStep(stage.presentation)?.side === 'before');
  if (command.type.startsWith('teams.')) {
    requireGame(stage.status === 'ACTIVE' && forming && !teamSteps, 'INVALID_STATE');
    if (command.type === 'teams.choose' || command.type === 'teams.vote') requireGame(actor.role === 'player', 'FORBIDDEN');
    const result = await formingCommand(tx, session.id, forming, command as { type: string; playerId?: string; teamIndex?: number | null; method?: 'skill'; color?: string; name?: string; pick?: string; celebration?: TeamCelebration | null; amountMilli?: string; step?: string }, actor.role === 'player' ? actor.playerId : null, await present(tx, session.id), stage.number, entry.stage.kind === 'teams');
    const { forming: _done, ...rest } = stage.presentation as Record<string, unknown>;
    if ('lineupId' in result) {
      // Confirmed: the round starts now, with its timer, for the players in a team (after its explanation, if it has one).
      const explaining = readExplain(rest);
      const started = explaining ? explainedFrom(rest, now) : await startQuizBoard(tx, session.id, entry.stage, await withTogether(tx, session.id, entry.stage, { ...rest, ...countdownPresentation(entry.stage, now, [], session.state) }, result.lineupId, session.state), result.lineupId);
      // The Ready moment's clock starts now that the teams are known.
      const timer = drawPending(rest) ? timerColumns(DRAW_WAIT_MS, false, now) : explaining?.auto ? timerColumns(READY_MS, false, now) : explaining ? {} : timerColumns(await countdownDuration(tx, entry.stage, result.lineupId, started, now), false, now);
      await tx.stageRun.update({ where: { id: stage.id }, data: { lineupId: result.lineupId, presentation: started as object, eligibility: { formatVersion: 1, playerIds: result.playerIds }, ...timer } });
    } else await tx.stageRun.update({ where: { id: stage.id }, data: { presentation: { ...rest, forming: result.forming } as object } });
    return { ...empty, stageRunId: stage.id };
  }
  const explaining = readExplain(stage.presentation);
  if (command.type === 'stage.draw') {
    // The host draws the game (every screen shuffles to it) or picks it.
    requireGame(stage.status === 'ACTIVE' && drawPending(stage.presentation) && !forming, 'INVALID_STATE');
    await drawMinigame(tx, stage, definition, session, command.index, now);
    return { ...empty, stageRunId: stage.id };
  }
  // Nothing is ready or started while the cards wait for the draw. Steps before the scene still go on (owner's list, 23 Dec
  // 2026): after the last one the cards wait with their draw timer; the host may change that timer while they wait.
  const waitingDraw = drawPending(stage.presentation);
  const stepBefore = readStep(stage.presentation)?.side === 'before';
  if (command.type === 'stage.understood') requireGame(!waitingDraw, 'INVALID_STATE');
  if (command.type === 'stage.explained' || command.type === 'stage.skipSteps') requireGame(!waitingDraw || stepBefore, 'INVALID_STATE');
  if (waitingDraw && (command.type === 'stage.explained' || command.type === 'stage.skipSteps')) {
    requireGame(stage.status === 'ACTIVE' && explaining && !forming, 'INVALID_STATE');
    const following = command.type === 'stage.explained' ? nextStep(entry.stage, readStep(stage.presentation), 'before') : null;
    const presentation = withStep(stage.presentation, following);
    await tx.stageRun.update({ where: { id: stage.id }, data: { presentation: presentation as object, ...(following ? {} : timerColumns(DRAW_WAIT_MS, session.status === 'PAUSED', now)) } });
    return { ...empty, stageRunId: stage.id };
  }
  if (waitingDraw && command.type === 'stage.timer') {
    requireGame(stage.status === 'ACTIVE' && !forming && !stepBefore, 'INVALID_STATE');
    const change = command.change; const current = remainingMs(stage, now);
    requireGame(change.kind !== 'add' || current !== null, 'INVALID_STATE');
    const next = change.kind === 'clear' ? null : change.kind === 'set' ? change.ms : current! + change.ms;
    requireGame(next === null || next <= MAX_REMAINING_MS, 'INVALID_STATE');
    await tx.stageRun.update({ where: { id: stage.id }, data: timerColumns(next, session.status === 'PAUSED', now) });
    return { ...empty, stageRunId: stage.id };
  }
  if (command.type === 'stage.understood') {
    // A player has read the explanation (once; tapping again changes nothing).
    requireGame(actor.role === 'player' && stage.status === 'ACTIVE' && explaining && readStep(stage.presentation)?.side !== 'before', 'INVALID_STATE');
    if (explaining.readyIds.includes(actor.playerId)) return { ...empty, stageRunId: stage.id };
    const presentation = withReady(stage.presentation, actor.playerId);
    // The Ready moment: the last player to tap starts the game (not while the room is paused or teams are being made).
    const playerIds = EligibilitySchema.safeParse(stage.eligibility).data?.playerIds ?? [];
    // A scene that waits for everyone's Got it! (`explain.wait`) starts the same way once the last of them has tapped it.
    if ((explaining.auto || (entry.stage.explain?.wait && !explaining.bare)) && !forming && session.status === 'RUNNING' && !drawShowing(stage.presentation, now) && everyoneReady(readExplain(presentation)!.readyIds, playerIds)) {
      await startExplained(tx, { ...stage, presentation: presentation as StageRun['presentation'] }, entry.stage, session.state, now);
    } else await tx.stageRun.update({ where: { id: stage.id }, data: { presentation } });
    return { ...empty, stageRunId: stage.id };
  }
  if (command.type === 'stage.skipSteps') {
    // Skip steps before the question: past the steps and How it works to the round (a minigame to its Ready moment).
    requireGame(stage.status === 'ACTIVE' && explaining && (!forming || teamSteps) && (readStep(stage.presentation)?.side === 'before' || (!explaining.auto && explainsFirst(entry.stage))), 'INVALID_STATE');
    const presentation = withStep(stage.presentation, null);
    // Pick teams: past its steps to making the teams.
    if (teamSteps) { await tx.stageRun.update({ where: { id: stage.id }, data: { presentation: withoutExplain(presentation) as object } }); return { ...empty, stageRunId: stage.id }; }
    if (explaining.auto) { await tx.stageRun.update({ where: { id: stage.id }, data: { presentation: presentation as object, ...timerColumns(READY_MS, session.status === 'PAUSED', now) } }); return { ...empty, stageRunId: stage.id }; }
    await startExplained(tx, { ...stage, presentation: presentation as StageRun['presentation'] }, entry.stage, session.state, now);
    return { ...empty, stageRunId: stage.id };
  }
  if (command.type === 'stage.explained') {
    // The host starts the round: its timer runs from now and a minigame starts its countdown. Teams come first.
    // Pick teams shows its steps before the teams are made (owner, 16 Dec 2026): Next goes through them, then to making the teams.
    const step = readStep(stage.presentation);
    requireGame(stage.status === 'ACTIVE' && explaining && (!forming || teamSteps), 'INVALID_STATE');
    // A step before the scene: on to the next one, then to the explanation (or the Ready moment), or the round starts.
    if (step?.side === 'before') {
      const following = nextStep(entry.stage, step, 'before');
      const presentation = withStep(stage.presentation, following);
      if (teamSteps && !following) { await tx.stageRun.update({ where: { id: stage.id }, data: { presentation: withoutExplain(presentation) as object } }); return { ...empty, stageRunId: stage.id }; }
      if (following || (!explaining.bare && !explaining.auto)) { await tx.stageRun.update({ where: { id: stage.id }, data: { presentation: (following ? presentation : explainedFrom(presentation, now)) as object } }); return { ...empty, stageRunId: stage.id }; }
      if (explaining.auto) { await tx.stageRun.update({ where: { id: stage.id }, data: { presentation: presentation as object, ...timerColumns(READY_MS, session.status === 'PAUSED', now) } }); return { ...empty, stageRunId: stage.id }; }
      await startExplained(tx, { ...stage, presentation: presentation as StageRun['presentation'] }, entry.stage, session.state, now);
      return { ...empty, stageRunId: stage.id };
    }
    await startExplained(tx, stage, entry.stage, session.state, now);
    return { ...empty, stageRunId: stage.id };
  }
  if (command.type === 'stage.timer') {
    // A quiz board has no time of its own: its time to answer is the board's (quizBoard.more).
    requireGame(stage.status === 'ACTIVE' && !forming && !explaining && entry.stage.kind !== 'quizboard', 'INVALID_STATE');
    const current = remainingMs(stage, now);
    const change = command.change;
    requireGame(change.kind !== 'add' || current !== null, 'INVALID_STATE');
    const dots = change.kind === 'set' ? readMinigameRun(stage.presentation)?.dots : undefined;
    // Replacing the guess timer during viewing leaves the rest of the viewing phase intact.
    const beforeGuess = dots ? Math.max(0, Date.parse(dots.guessAt) - (dots.pausedAt ? Date.parse(dots.pausedAt) : now.getTime())) : 0;
    const next = change.kind === 'clear' ? null : change.kind === 'set' ? change.ms + beforeGuess : current! + change.ms;
    requireGame(next === null || next <= MAX_REMAINING_MS, 'INVALID_STATE');
    await tx.stageRun.update({ where: { id: stage.id }, data: timerColumns(next, session.status === 'PAUSED', now) });
    return { ...empty, stageRunId: stage.id };
  }
  if (command.type === 'stage.graphPlayback') {
    requireGame(stage.revealedAt && entry.stage.kind === 'minigame' &&
      entry.stage.game === 'draw-the-graph' && entry.stage.settings?.revealEasing !== 'instant' && readMinigameRun(stage.presentation)?.graph, 'INVALID_STATE');
    const presentation = stage.presentation as Record<string, unknown>;
    const graphPlayback = changeGraphPlayback(presentation, stage.revealedAt, command.action, now);
    await tx.stageRun.update({ where: { id: stage.id }, data: { presentation: { ...presentation, graphPlayback } } });
    return { ...empty, stageRunId: stage.id };
  }
  if (command.type === 'stage.geoReveal') {
    requireGame(stage.revealedAt && entry.stage.kind === 'minigame' && entry.stage.game === 'where-in-the-world', 'INVALID_STATE');
    const presentation = stage.presentation as Record<string, unknown>;
    await tx.stageRun.update({ where: { id: stage.id }, data: { presentation: { ...presentation, geoReveal: changeGeoReveal(command.action, now) } } });
    return { ...empty, stageRunId: stage.id };
  }
  if (command.type === 'stage.geoRedraw') {
    const place = readGeoPlace(stage.presentation); const original = locateStage(definition, stage.nodeKey, stage.stageKey)?.stage;
    requireGame(place && original?.kind === 'minigame' && latest?.id === stage.id, 'INVALID_STATE');
    // The current place only before it has started (its steps before, its Ready moment); the next one once this is revealed.
    const waiting = stage.status === 'ACTIVE' && (Boolean(readExplain(stage.presentation)) || readStep(stage.presentation)?.side === 'before');
    requireGame(command.which === 'current' ? waiting : Boolean(stage.revealedAt) && moreGeoPlaces(stage.presentation), 'INVALID_STATE');
    const redrawn = redrawPlace(original, place, command.which, session.state);
    requireGame(redrawn, 'INVALID_STATE');
    await tx.stageRun.update({ where: { id: stage.id }, data: { presentation: { ...(stage.presentation as object), geoPlace: redrawn.place } } });
    await tx.gameSession.update({ where: { id: session.id }, data: { state: { ...(session.state as object), geoUsed: redrawn.used } } });
    return { ...empty, stageRunId: stage.id };
  }
  if (command.type === 'stage.replayGraphic') {
    // A Round scene in a round graphic (not an own design): every screen plays the entrance again.
    requireGame(stage.status === 'ACTIVE' && graphicReplayable(entry.stage), 'INVALID_STATE');
    const presentation = (stage.presentation ?? {}) as Record<string, unknown>;
    const graphicReplay = Math.min(999, (typeof presentation['graphicReplay'] === 'number' ? presentation['graphicReplay'] : 0) + 1);
    await tx.stageRun.update({ where: { id: stage.id }, data: { presentation: { ...presentation, graphicReplay } as object } });
    return { ...empty, stageRunId: stage.id };
  }
  if (command.type === 'stage.skipRoundCard') {
    // The round's own clock keeps the card's seconds: skipping only takes the card away.
    requireGame(roundCardOf(entry.stage), 'INVALID_STATE');
    await tx.stageRun.update({ where: { id: stage.id }, data: { presentation: { ...(stage.presentation as Record<string, unknown> | null), roundCardSkipped: true } as object } });
    return { ...empty, stageRunId: stage.id };
  }
  if (command.type === 'answers.show' || command.type === 'answers.card') {
    requireGame(entry.stage.kind === 'answers' && stage.status === 'ACTIVE', 'INVALID_STATE');
    const presentation = await answersCommand(tx, definition, stage, entry.stage, command);
    await tx.stageRun.update({ where: { id: stage.id }, data: { presentation: presentation as object } });
    return { ...empty, stageRunId: stage.id };
  }
  if (command.type === 'stage.resultCards') {
    requireGame(stage.revealedAt && cardsChoosable(entry.stage), 'INVALID_STATE');
    // Starting over at the first card: a timed show counts from now.
    await tx.stageRun.update({ where: { id: stage.id }, data: { presentation: { ...(stage.presentation as Record<string, unknown> | null), resultCardsHost: command.show, resultCardsFrom: new Date().toISOString(), resultCardIndex: 0 } as object } });
    return { ...empty, stageRunId: stage.id };
  }
  if (command.type === 'stage.nextResult') {
    requireGame(stage.revealedAt && resultCardsMode(entry.stage, stage.presentation) === 'manual', 'INVALID_STATE');
    const presentation = stage.presentation as Record<string, unknown>;
    const index = typeof presentation['resultCardIndex'] === 'number' ? presentation['resultCardIndex'] : 0;
    const source = VotePresentationSchema.safeParse(stage.presentation);
    const total = await tx.submission.count({ where: { stageRunId: source.success ? source.data.sourceStageRunId : stage.id, slotKey: 'answer' } });
    // A click on a tile (page 40) goes straight to that card; the arrows step one back or on.
    const to = command.index ?? (command.back ? index - 1 : index + 1);
    // One past the last card is the round's result with everyone in it (page 60).
    requireGame(to >= 0 && to <= total, 'INVALID_STATE');
    await tx.stageRun.update({ where: { id: stage.id }, data: { presentation: { ...presentation, resultCardIndex: to } as object } });
    return { ...empty, stageRunId: stage.id };
  }
  if (command.type === 'stage.resultCard') {
    // Skip, hide or name one card of a revealed upload, drawing or vote round, while the round is on.
    requireGame(stage.revealedAt && cardsChoosable(entry.stage), 'INVALID_STATE');
    const source = VotePresentationSchema.safeParse(stage.presentation);
    const known = entry.stage.kind === 'vote'
      ? await tx.submission.count({ where: { id: command.cardId, stageRunId: source.success ? source.data.sourceStageRunId : stage.id, slotKey: 'answer' } })
      : await tx.asset.count({ where: { id: command.cardId, stageRunId: stage.id, submissionId: { not: null } } });
    requireGame(known === 1, 'INVALID_COMMAND');
    const presentation = stage.presentation as Record<string, unknown> | null;
    if (command.index !== undefined) {
      requireGame(resultCardsMode(entry.stage, stage.presentation) === 'manual', 'INVALID_STATE');
      const total = await tx.submission.count({ where: { stageRunId: source.success ? source.data.sourceStageRunId : stage.id, slotKey: 'answer' } });
      requireGame(command.index < total, 'INVALID_STATE');
    }
    await tx.stageRun.update({ where: { id: stage.id }, data: { presentation: { ...presentation, resultCardMarks: markCard(readCardMarks(presentation), command.cardId, command),
      ...(command.index !== undefined ? { resultCardIndex: command.index } : {}) } as object } });
    return { ...empty, stageRunId: stage.id };
  }
  if (command.type === 'stage.winnerShown') {
    // From a vote's winner (page 41) on to its result cards: a timed show counts from now.
    requireGame(stage.revealedAt && entry.stage.kind === 'vote', 'INVALID_STATE');
    const presentation = stage.presentation as Record<string, unknown> | null;
    requireGame(presentation?.['resultWinnerShown'] !== true, 'INVALID_STATE');
    await tx.stageRun.update({ where: { id: stage.id }, data: { presentation: { ...presentation, resultWinnerShown: true, resultCardsFrom: now.toISOString() } as object } });
    return { ...empty, stageRunId: stage.id };
  }
  if (command.type === 'stage.cardFailed') {
    // The shared screen could not play the video on show for 8 s (page 41): skipped like the host's Skip, and the room
    // goes on to the next card it may see. Only for the card on show, in a show the host steps through.
    requireGame(stage.revealedAt && stage.status === 'CLOSED' && resultCardsMode(entry.stage, stage.presentation) === 'manual', 'INVALID_STATE');
    const presentation = stage.presentation as Record<string, unknown> | null;
    const order = await cardOrder(tx, stage, entry.stage);
    const index = typeof presentation?.['resultCardIndex'] === 'number' ? presentation['resultCardIndex'] : 0;
    const marks = readCardMarks(presentation);
    requireGame(order[index] === command.cardId && !marks.skipped.includes(command.cardId) && !marks.hidden.includes(command.cardId), 'INVALID_STATE');
    const next = markCard(marks, command.cardId, { skipped: true });
    const gone = new Set([...next.skipped, ...next.hidden]);
    const to = order.findIndex((id, at) => at > index && !gone.has(id));
    await tx.stageRun.update({ where: { id: stage.id }, data: { presentation: { ...presentation, resultCardMarks: next, resultCardIndex: to >= 0 ? to : order.length } as object } });
    return { ...empty, stageRunId: stage.id };
  }
  if (command.type === 'stage.reveal' || command.type === 'stage.autoReveal') {
    requireGame(stage.status === 'CLOSED' && !stage.revealedAt, 'INVALID_STATE');
    // Announcing a route needs the route to be decided; a duel is shown by naming its winner.
    requireGame(!choice || decided, 'DECISION_PENDING');
    requireGame(entry.stage.kind !== 'duel', 'DECISION_PENDING');
    // Names on answers that are about to be voted on would spoil the anonymous vote.
    requireGame(!isVoteSource(definition, entry.nodeKey, entry.stage.key), 'INVALID_STATE');
    if (command.type === 'stage.autoReveal') {
      const delay = (session.state as { autoRevealSeconds?: number | null } | null)?.autoRevealSeconds;
      requireGame(typeof delay === 'number' && stage.closedAt && readClosing(stage.presentation).heldMs === undefined && now.getTime() >= closingFrom(stage).getTime() + delay * 1000 &&
        !isShowOnly(entry.stage) && entry.stage.kind !== 'teams' && !readExplain(stage.presentation) && !hostFlips(entry.stage), 'INVALID_STATE');
      if (entry.stage.kind === 'challenge') {
        const eligible = EligibilitySchema.parse(stage.eligibility).playerIds;
        requireGame((await currentJudgments(tx, stage.id)).filter(row => eligible.includes(row.playerId)).length === eligible.length, 'INVALID_STATE');
      }
    }
    const revealed = await reveal(tx, stage, now, { definition, mode: session.mode });
    // The host's own Reveal can be undone (not an automatic one, and not a party choice's announcement).
    const undoable = command.type === 'stage.reveal' && ['collect', 'vote', 'challenge', 'minigame'].includes(entry.stage.kind);
    return { ...empty, stageRunId: stage.id, awards: await revealAwards(tx, stage, entry.stage), ...(undoable ? { undo: stepUndo(stage, session, now, { revealed, opened: null }) } : {}) };
  }
  if (command.type === 'stage.hold') {
    requireGame(isClosing(stage), 'INVALID_STATE');
    const closing = holdClosing(stage, command.hold, 'host', now);
    requireGame(closing, 'INVALID_STATE');
    await tx.stageRun.update({ where: { id: stage.id }, data: { presentation: withClosing(stage.presentation, closing) } });
    return { ...empty, stageRunId: stage.id };
  }
  if (command.type === 'stage.reopen') {
    // Once the answer has been shown, or a judgment recorded, the stage stays closed.
    requireGame(stage.status === 'CLOSED' && !stage.revealedAt, 'INVALID_STATE');
    requireGame(entry.stage.kind !== 'duel' || readDuel(stage.presentation)?.match?.game !== 'eight-ball', 'INVALID_STATE');
    // An undecided vote may be reopened (existing votes stay); a recorded route is final.
    requireGame(!decided, 'ALREADY_DECIDED');
    requireGame(await tx.stageJudgment.count({ where: { stageRunId: stage.id } }) === 0, 'ALREADY_JUDGED');
    requireGame(await tx.scoreEntry.count({ where: { stageRunId: stage.id, kind: 'AWARD', awardKey: { startsWith: `criterion:${stage.id}:` }, corrections: { none: { kind: 'REVERSAL' } } } }) === 0, 'ALREADY_JUDGED');
    // A reopened minigame starts again for those who have not played; results already sent stay.
    const previousGame = readMinigameRun(stage.presentation);
    const steps = previousGame?.steps; // A step game keeps what its sides have played.
    const raceTimer = entry.stage.kind === 'minigame' && entry.stage.game === 'speed-run' && previousGame && stage.closedAt
      ? { raceElapsedMs: (previousGame.raceElapsedMs ?? 0) + Math.max(0, stage.closedAt.getTime() - Date.parse(previousGame.startsAt)) }
      : {};
    let restarted = {};
    let duration = command.durationMs;
    if (entry.stage.kind === 'minigame') {
      const run = previousGame?.dots && stage.closedAt
        ? { ...previousGame, ...shiftDotWindow(previousGame.startsAt, previousGame.dots, stage.closedAt.getTime(), now) }
        : previousGame && (previousGame.cutTarget !== undefined || previousGame.angleTarget !== undefined || previousGame.graph)
        ? { ...previousGame, startsAt: now.toISOString() }
        : { ...startOf(entry.stage, now), ...keepDrawn(previousGame), ...raceTimer, ...(steps ? { steps } : {}) };
      if (run.dots && duration !== null) duration += Math.max(0, Date.parse(run.dots.guessAt) - now.getTime());
      const relayContext = previousGame?.relayPrompts ? await teamContext(tx, stage) : null;
      if (previousGame?.relayPrompts && relayContext) {
        const settings = minigameRules(entry.stage).settings as MinigameSettings<'relay-drawing'>;
        const plan = relayPlan(relayContext, settings, previousGame);
        run.startsAt = new Date(Date.parse(run.startsAt) - plan.turns * plan.turnMs).toISOString();
        run.relayPrompts = previousGame.relayPrompts;
      }
      restarted = { presentation: { ...(stage.presentation as object), minigame: run } };
    }
    await tx.stageRun.update({ where: { id: stage.id }, data: { status: 'ACTIVE', closedAt: null, ...restarted, ...timerColumns(duration, false, now) } });
    return { ...empty, stageRunId: stage.id };
  }
  const eligible = EligibilitySchema.safeParse(stage.eligibility);
  requireGame(eligible.success, 'INVALID_STATE');
  const context = await teamContext(tx, stage);
  if (command.type === 'stage.judgeTeam') {
    // One decision per team, recorded for each member so nobody is judged twice.
    // A challenge is judged once closed; an open round with host points once its answers are shown (closed, too).
    const limit = judgeLimit(entry.stage);
    requireGame(stage.status === 'CLOSED' && limit !== null && context && !stageCriteria(entry.stage), 'INVALID_STATE');
    const members = (context.members.get(command.teamId) ?? []).filter(id => eligible.data.playerIds.includes(id));
    requireGame(members.length, 'INELIGIBLE');
    const amountMilli = BigInt(command.amountMilli);
    requireGame(amountMilli <= limit, 'INVALID_SUBMISSION');
    // Judged before: changed (page 40) while the judgment can still change; its earlier points are taken back.
    const earlier = new Map((await currentJudgments(tx, stage.id)).filter(row => members.includes(row.playerId)).map(row => [row.playerId, row.id]));
    const before = earlier.size > 0;
    requireGame(!before || judgmentOpen(stage, entry.stage), 'ALREADY_JUDGED');
    const awardKey = `judgment:${stage.id}:team:${command.teamId}`;
    // A changed judgment's points get their own key (the first one's is taken in the ledger).
    return { ...empty, stageRunId: stage.id, judgments: members.map(playerId => ({ playerId, amountMilli, stageRunId: stage.id, ...(earlier.has(playerId) ? { replacesId: earlier.get(playerId)! } : {}) })),
      awards: [...(before ? await takeBack(tx, stage.id, awardKey, command.commandId) : []), ...route({ amountMilli, stageRunId: stage.id, awardKey: before ? `${awardKey}:${command.commandId}` : awardKey, reason: 'Host judgment' }, { teamId: command.teamId }, context)] };
  }
  if (command.type === 'stage.judgeRest') {
    // Give the rest 0 (page 40): every player or team not judged yet, judged 0 (no points, so nothing in the ledger).
    requireGame(stage.status === 'CLOSED' && judgeLimit(entry.stage) !== null && !stageCriteria(entry.stage), 'INVALID_STATE');
    const judged = new Set((await currentJudgments(tx, stage.id)).map(row => row.playerId));
    const rest = context
      ? [...context.members.values()].map(members => members.filter(id => eligible.data.playerIds.includes(id))).filter(members => members.length && !members.some(id => judged.has(id))).flat()
      : eligible.data.playerIds.filter(id => !judged.has(id));
    requireGame(rest.length, 'INVALID_STATE');
    return { ...empty, stageRunId: stage.id, judgments: rest.map(playerId => ({ playerId, amountMilli: 0n, stageRunId: stage.id })) };
  }
  if (command.type === 'stage.criterion') {
    // A criterion's winners, once the round is closed (an open round: once its answers are shown). Choosing again
    // takes the earlier winners' points back (REVERSAL entries) and gives them to the new ones.
    const criterion = stageCriteria(entry.stage)?.find(candidate => candidate.key === command.criterionKey);
    requireGame(stage.status === 'CLOSED' && criterion, 'INVALID_STATE');
    requireGame(context ? !command.playerIds.length : !command.teamIds.length, 'INVALID_SUBMISSION');
    requireGame(new Set(command.playerIds).size === command.playerIds.length && new Set(command.teamIds).size === command.teamIds.length, 'INVALID_SUBMISSION');
    for (const playerId of command.playerIds) requireGame(eligible.data.playerIds.includes(playerId), 'INELIGIBLE');
    for (const teamId of command.teamIds) requireGame((context?.members.get(teamId) ?? []).some(id => eligible.data.playerIds.includes(id)), 'INELIGIBLE');
    const prefix = `criterion:${stage.id}:${criterion.key}:`;
    const earlier = await tx.scoreEntry.findMany({ where: { stageRunId: stage.id, kind: 'AWARD', awardKey: { startsWith: prefix }, corrections: { none: { kind: 'REVERSAL' } } }, orderBy: { awardKey: 'asc' } });
    const taken: Award[] = earlier.map(given => ({
      ...(given.recipientPlayerId ? { playerId: given.recipientPlayerId } : { teamId: given.recipientTeamId! }), ...(given.lineupId ? { lineupId: given.lineupId } : {}),
      amountMilli: -given.amountMilli, stageRunId: stage.id, awardKey: `retake:${given.id}:${command.commandId}`, reason: criterion.name, kind: 'REVERSAL', reversesEntryId: given.id }));
    // The reversal's key is the entry it takes back and this command: a team's member keys are long, and adding to them
    // went past the key's 200 characters (owner, 16 Dec 2026: tapping a given category again failed).
    const base = { amountMilli: BigInt(criterion.awardMilli), stageRunId: stage.id, reason: criterion.name };
    const given = context ? command.teamIds.flatMap(teamId => route({ ...base, awardKey: `${prefix}${command.commandId}:team-${teamId}` }, { teamId }, context))
      : command.playerIds.flatMap(playerId => route({ ...base, awardKey: `${prefix}${command.commandId}:${playerId}` }, { playerId }, null));
    return { ...empty, stageRunId: stage.id, awards: [...taken, ...given] };
  }
  if (command.type === 'stage.judge') {
    const limit = judgeLimit(entry.stage);
    requireGame(stage.status === 'CLOSED' && limit !== null && !context && !stageCriteria(entry.stage), 'INVALID_STATE');
    requireGame(eligible.data.playerIds.includes(command.playerId), 'INELIGIBLE');
    const amountMilli = BigInt(command.amountMilli);
    requireGame(amountMilli <= limit, 'INVALID_SUBMISSION');
    const prior = (await currentJudgments(tx, stage.id)).find(row => row.playerId === command.playerId);
    requireGame(!prior || judgmentOpen(stage, entry.stage), 'ALREADY_JUDGED');
    const awardKey = `judgment:${stage.id}:${command.playerId}`;
    return { ...empty, stageRunId: stage.id, judgments: [{ playerId: command.playerId, amountMilli, stageRunId: stage.id, ...(prior ? { replacesId: prior.id } : {}) }],
      awards: [...(prior ? await takeBack(tx, stage.id, awardKey, command.commandId) : []), ...route({ amountMilli, stageRunId: stage.id, awardKey: prior ? `${awardKey}:${command.commandId}` : awardKey, reason: 'Host judgment' }, { playerId: command.playerId }, null)] };
  }
  if (command.type === 'minigame.part') {
    // One turn of Pass the pencil: only the team's drawer for that turn, during (or just after) that turn.
    requireGame(actor.role === 'player' && stage.status === 'ACTIVE' && entry.stage.kind === 'minigame' && context, 'INVALID_STATE');
    const rules = minigameRules(entry.stage); const run = readMinigameRun(stage.presentation);
    requireGame(rules.game === 'relay-drawing' && run, 'INVALID_STATE');
    const plan = relayPlan(context, rules.settings as MinigameSettings<'relay-drawing'>, run);
    const teamId = context.teamOf.get(actor.playerId);
    requireGame(teamId && command.turn < plan.turns && plan.drawerOf(teamId, command.turn) === actor.playerId, 'INELIGIBLE');
    const window = plan.turnWindow(command.turn);
    requireGame(now.getTime() >= window.from - CLOCK_SLACK_MS, 'INVALID_STATE');
    requireGame(now.getTime() <= window.until + TURN_GRACE_MS, 'TOO_LATE');
    const asset = await tx.asset.findFirst({ where: { id: command.assetId, sessionId: session.id, stageRunId: stage.id, playerId: actor.playerId, submissionId: null, kind: 'DRAWING', removedAt: null } });
    requireGame(asset, 'INVALID_SUBMISSION');
    const slotKey = `part-${command.turn}`;
    requireGame(!await tx.submission.findUnique({ where: { stageRunId_actorKey_slotKey: { stageRunId: stage.id, actorKey: actorKey(actor), slotKey } } }), 'ALREADY_SUBMITTED');
    const part = await tx.submission.create({ data: { id: randomUUID(), sessionId: session.id, stageRunId: stage.id, actorKey: actorKey(actor), slotKey, playerId: actor.playerId, value: { kind: 'drawing', assetId: asset.id } } });
    await tx.asset.update({ where: { id: asset.id }, data: { submissionId: part.id } });
    return { stageRunId: stage.id, submissionId: part.id };
  }
  if (command.type === 'minigame.move' || command.type === 'minigame.decide') {
    // A step game (Drive the bus, Lucky doors, Left or right…): see minigames/shared/steps/engine.ts.
    requireGame(stage.status === 'ACTIVE' && entry.stage.kind === 'minigame' && !forming, 'INVALID_STATE');
    const rules = minigameRules(entry.stage); const run = readMinigameRun(stage.presentation);
    requireGame(isStepMinigame(rules.game) && run && now.getTime() >= Date.parse(run.startsAt) - (rules.game === 'speed-run' ? 0 : CLOCK_SLACK_MS), 'INVALID_STATE');
    const play = { tx, sessionId: session.id, stage, rules, context, now, playerIds: eligible.data.playerIds };
    // minigame.decide is a host command (checked for every host command above): the server's timer sends it as the host.
    if (command.type === 'minigame.decide') return { ...empty, stageRunId: stage.id, awards: (await stepDecide(play, command.side, command.step, command.now === true)).awards };
    requireGame(actor.role === 'player' && eligible.data.playerIds.includes(actor.playerId), 'INELIGIBLE');
    requireGame(!stage.deadlineAt || now.getTime() <= acceptsUntil(stage.deadlineAt, graceFor(entry.stage)), 'TOO_LATE');
    const moved = await stepMove(play, actor.playerId, command.step, command.option, command.decide === true);
    return { ...empty, stageRunId: stage.id, awards: moved.awards, ...(moved.submissionId ? { submissionId: moved.submissionId } : {}) };
  }
  if (command.type === 'undercover.act') {
    // Undercover / Mr. White: a clue given, a vote, Mr. White's guess, or moving on (see minigames/undercover/rules.ts).
    requireGame(stage.status === 'ACTIVE' && entry.stage.kind === 'minigame' && !explaining, 'INVALID_STATE');
    const rules = minigameRules(entry.stage); const table = readUndercover(stage.presentation); const run = readMinigameRun(stage.presentation);
    requireGame(rules.game === 'undercover' && table && run && now.getTime() >= Date.parse(run.startsAt) - CLOCK_SLACK_MS, 'INVALID_STATE');
    requireGame(actor.role === 'host' || (actor.role === 'player' && eligible.data.playerIds.includes(actor.playerId)), 'INELIGIBLE');
    const next = undercoverMove(table!, rules.settings as MinigameSettings<'undercover'>, command, actor.role === 'player' ? actor.playerId : null, now);
    await tx.stageRun.update({ where: { id: stage.id }, data: { presentation: { ...(stage.presentation as object), undercover: next } as object } });
    if (next.phase !== 'done') return { ...empty, stageRunId: stage.id };
    // Over: every player's role is their result, the winning side marked; the round then closes like any other.
    const winners = undercoverWinners(next);
    for (const [playerId, role] of Object.entries(next.roles)) {
      await tx.submission.create({ data: { id: randomUUID(), sessionId: session.id, stageRunId: stage.id, actorKey: `player:${playerId}`, playerId,
        value: { kind: 'minigame', value: UNDERCOVER_ROLES.indexOf(role), ...(winners.has(playerId) ? { won: true } : {}) } } });
    }
    return { ...empty, stageRunId: stage.id };
  }
  if (command.type === 'submission.pick') {
    // A choice tapped but not sent yet: kept, and counted if the round closes first (picks.ts).
    requireGame(actor.role === 'player', 'FORBIDDEN');
    requireGame(stage.status === 'ACTIVE' && !forming && !explaining, 'INVALID_STATE');
    requireGame(entry.stage.kind === 'collect' && entry.stage.input.kind === 'choice' && entry.stage.input.options.some(option => option.key === command.choiceKey), 'INVALID_SUBMISSION');
    requireGame(eligible.data.playerIds.includes(actor.playerId), 'INELIGIBLE');
    const by = answerer(actor, context);
    const sent = await tx.submission.findUnique({ where: { stageRunId_actorKey_slotKey: { stageRunId: stage.id, actorKey: by.actorKey, slotKey: 'answer' } } });
    if (!sent) await keepPick(tx, stage, by.actorKey, { choiceKey: command.choiceKey, by: actor.playerId, playerId: by.playerId, teamId: by.teamId }, now);
    return { ...empty, stageRunId: stage.id };
  }
  if (command.type === 'submission.caption') {
    // The maker's own line with what they sent (page 41): their own picture, video or drawing, until the results show.
    requireGame(actor.role === 'player', 'FORBIDDEN');
    requireGame(!stage.revealedAt && (stage.status === 'ACTIVE' || stage.status === 'CLOSED'), 'INVALID_STATE');
    const sent = await tx.submission.findFirst({ where: { stageRunId: stage.id, slotKey: 'answer', playerId: actor.playerId } });
    const value = sent ? SubmissionValueSchema.safeParse(sent.value) : null;
    requireGame(sent && value?.success && (value.data.kind === 'media' || value.data.kind === 'drawing'), 'INVALID_STATE');
    const { caption: _old, ...rest } = value.data as Extract<SubmissionValue, { kind: 'media' | 'drawing' }>;
    await tx.submission.update({ where: { id: sent.id }, data: { value: command.caption ? { ...rest, caption: command.caption } : rest, revision: sent.revision + 1 } });
    return { ...empty, stageRunId: stage.id, submissionId: sent.id };
  }
  if (command.type === 'submission.submit') {
    requireGame(actor.role === 'player', 'FORBIDDEN');
    const map = entry.stage.kind === 'minigame' && entry.stage.game === 'where-in-the-world';
    // A map pin locked in on a phone without a connection (page 48, board 12): it counts when it arrives before the reveal,
    // if it was locked in before time was up. Its moment then stands in for the time it came in.
    const lockedLate = map && command.value.kind === 'minigame' && command.value.lockedAt && !command.value.open
      ? lateLock(command.value.lockedAt, stage, readMinigameRun(stage.presentation)?.startsAt ?? null, now) : null;
    requireGame(stage.status === 'ACTIVE' || lockedLate, 'INVALID_STATE');
    requireGame(lockedLate || !stage.deadlineAt || now.getTime() <= acceptsUntil(stage.deadlineAt, graceFor(entry.stage)), 'TOO_LATE');
    requireGame(!forming && !explaining, 'INVALID_STATE');
    if (map && !eligible.data.playerIds.includes(actor.playerId) && stage.status === 'ACTIVE') {
      // Joining halfway (page 48): with 10 seconds or more left when they joined, they play this place.
      const joined = await tx.sessionPlayer.findFirst({ where: { id: actor.playerId, sessionId: session.id, leftAt: null }, select: { joinedAt: true } });
      // A player's own photo is never theirs to guess (page 42), however they came in.
      const scene = locateStage(definition, stage.nodeKey, stage.stageKey)?.stage; const place = readGeoPlace(stage.presentation);
      const ownPhoto = scene?.kind === 'minigame' && place ? runPhoto(scene, place)?.playerId === actor.playerId : false;
      if (joined && !ownPhoto && joinPlays(joined.joinedAt, stage)) {
        eligible.data.playerIds.push(actor.playerId);
        await tx.stageRun.update({ where: { id: stage.id }, data: { eligibility: { formatVersion: 1, playerIds: eligible.data.playerIds } } });
      }
    }
    requireGame(eligible.data.playerIds.includes(actor.playerId), 'INELIGIBLE');
    const startsAt = drawingStartsAt(stage.presentation);
    requireGame(!startsAt || now.getTime() >= Date.parse(startsAt), 'INVALID_STATE');
    const by = answerer(actor, context);
    if (choice) {
      const value = command.value;
      requireGame(value.kind === 'choice' && choice.options.some(option => option.key === value.choiceKey), 'INVALID_SUBMISSION');
      requireGame(readRoute(stage.presentation).voterKeys.includes(by.actorKey), 'INELIGIBLE');
      const earlier = await tx.submission.findUnique({ where: { stageRunId_actorKey_slotKey: { stageRunId: stage.id, actorKey: by.actorKey, slotKey: 'answer' } } });
      requireGame(!earlier, 'ALREADY_SUBMITTED');
      const vote = await tx.submission.create({ data: { id: randomUUID(), sessionId: session.id, stageRunId: stage.id, actorKey: by.actorKey, playerId: by.playerId, teamId: by.teamId, value } });
      return { stageRunId: stage.id, submissionId: vote.id };
    }
    if (entry.stage.kind === 'duel') {
      requireGame(command.value.kind === 'bet', 'INVALID_SUBMISSION');
      checkBet(stage, command.value.playerId);
      const earlier = await tx.submission.findUnique({ where: { stageRunId_actorKey_slotKey: { stageRunId: stage.id, actorKey: by.actorKey, slotKey: 'answer' } } });
      requireGame(!earlier, 'ALREADY_SUBMITTED');
      const bet = await tx.submission.create({ data: { id: randomUUID(), sessionId: session.id, stageRunId: stage.id, actorKey: by.actorKey, playerId: by.playerId, teamId: by.teamId, value: command.value } });
      return { stageRunId: stage.id, submissionId: bet.id };
    }
    requireGame(command.value.kind !== 'bet', 'INVALID_SUBMISSION');
    if (entry.stage.kind === 'whowrote') {
      // A guess at the card's author: one of the scene's authors, never yourself; once.
      requireGame(command.value.kind === 'author' && await checkGuess(tx, stage, actor.playerId, command.value.playerId), 'INVALID_SUBMISSION');
      const earlier = await tx.submission.findUnique({ where: { stageRunId_actorKey_slotKey: { stageRunId: stage.id, actorKey: by.actorKey, slotKey: 'answer' } } });
      requireGame(!earlier, 'ALREADY_SUBMITTED');
      const guess = await tx.submission.create({ data: { id: randomUUID(), sessionId: session.id, stageRunId: stage.id, actorKey: by.actorKey, playerId: by.playerId, teamId: by.teamId, value: command.value } });
      return { stageRunId: stage.id, submissionId: guess.id };
    }
    requireGame(command.value.kind !== 'author', 'INVALID_SUBMISSION');
    if (entry.stage.kind === 'aboutplayer') {
      // A pick: one of the card's options; once.
      requireGame(command.value.kind === 'pick' && checkPick(stage, command.value.index), 'INVALID_SUBMISSION');
      const earlier = await tx.submission.findUnique({ where: { stageRunId_actorKey_slotKey: { stageRunId: stage.id, actorKey: by.actorKey, slotKey: 'answer' } } });
      requireGame(!earlier, 'ALREADY_SUBMITTED');
      const pick = await tx.submission.create({ data: { id: randomUUID(), sessionId: session.id, stageRunId: stage.id, actorKey: by.actorKey, playerId: by.playerId, teamId: by.teamId, value: command.value } });
      return { stageRunId: stage.id, submissionId: pick.id };
    }
    requireGame(command.value.kind !== 'pick', 'INVALID_SUBMISSION');
    if (entry.stage.kind === 'mostlikely') {
      // A vote for a player in the room, never yourself; once.
      requireGame(command.value.kind === 'likely' && await checkLikely(tx, stage, actor.playerId, command.value.playerId), 'INVALID_SUBMISSION');
      const earlier = await tx.submission.findUnique({ where: { stageRunId_actorKey_slotKey: { stageRunId: stage.id, actorKey: by.actorKey, slotKey: 'answer' } } });
      requireGame(!earlier, 'ALREADY_SUBMITTED');
      const vote = await tx.submission.create({ data: { id: randomUUID(), sessionId: session.id, stageRunId: stage.id, actorKey: by.actorKey, playerId: by.playerId, teamId: by.teamId, value: command.value } });
      return { stageRunId: stage.id, submissionId: vote.id };
    }
    requireGame(command.value.kind !== 'likely', 'INVALID_SUBMISSION');
    if (entry.stage.kind === 'vote') {
      const ballot = VotePresentationSchema.safeParse(stage.presentation);
      const ids = voteChoices(command.value);
      const { awardPerVoteMilli, voteMode, voteLimit } = entry.stage;
      const mode = voteMode ?? 'single';
      const limit = mode === 'single' ? 1 : voteLimit ?? 3;
      requireGame(ballot.success && ids.length > 0 && ids.length <= limit &&
        (mode === 'single' ? command.value.kind === 'vote' : command.value.kind === 'vote-list'), 'INVALID_SUBMISSION');
      const chosen = await tx.submission.findMany({ where: { id: { in: [...ids] }, sessionId: session.id, stageRunId: ballot.data.sourceStageRunId, slotKey: 'answer' } });
      requireGame(chosen.length === ids.length, 'INVALID_SUBMISSION');
      const source = await tx.stageRun.findUniqueOrThrow({ where: { id: ballot.data.sourceStageRunId } });
      const sourceTeams = await teamContext(tx, source);
      const ownTeam = sourceTeams?.teamOf.get(actor.playerId);
      for (const answer of chosen) {
        const authorTeam = answer.teamId ?? (answer.playerId ? sourceTeams?.teamOf.get(answer.playerId) : undefined);
        requireGame(answer.playerId !== actor.playerId && !(authorTeam && ownTeam === authorTeam), 'INVALID_SUBMISSION');
      }
      const earlier = await tx.submission.findUnique({ where: { stageRunId_actorKey_slotKey: { stageRunId: stage.id, actorKey: by.actorKey, slotKey: 'answer' } } });
      requireGame(!earlier, 'ALREADY_SUBMITTED');
      const vote = await tx.submission.create({ data: { id: randomUUID(), sessionId: session.id, stageRunId: stage.id, actorKey: by.actorKey, playerId: by.playerId, teamId: by.teamId, value: command.value } });
      return { stageRunId: stage.id, submissionId: vote.id, awards: chosen.flatMap(answer => {
        const weight = mode === 'ranked' ? limit - ids.indexOf(answer.id) : 1;
        return route({ amountMilli: BigInt(awardPerVoteMilli) * BigInt(weight), stageRunId: stage.id, awardKey: `vote:${vote.id}:${answer.id}`, reason: 'Vote received' }, { playerId: answer.playerId, teamId: answer.teamId }, sourceTeams);
      }) };
    }
    requireGame(voteChoices(command.value).length === 0, 'INVALID_SUBMISSION');
    if (entry.stage.kind === 'minigame') {
      // One result per player (or per team when a captain plays), checked against the clock.
      const claimed = command.value; const run = readMinigameRun(stage.presentation); const rules = minigameRules(entry.stage);
      requireGame(claimed.kind === 'minigame' && run, 'INVALID_SUBMISSION');
      const fair = live && actor.role === 'player' ? { latencyMs: live.latencyMs(session.id, actor.playerId), taps: live.taps(stage.id, run.startsAt, actor.playerId) } : NO_FAIRNESS;
      const judgedAt = lockedLate ?? now;
      const value = { kind: 'minigame' as const, ...judgeResult(rules.game, rules.settings, run, claimed, judgedAt, fair) };
      if (rules.game === 'red-or-black-roulette' && value.value > 0) {
        // Roulette stakes come from the score the player can see (revealed rounds and corrections), or the round's minimum stake when that is higher.
        const score = await tx.scoreEntry.aggregate({ where: { sessionId: session.id, recipientPlayerId: actor.playerId, ...visiblePoints }, _sum: { amountMilli: true } });
        const floor = (rules.settings as MinigameSettings<'red-or-black-roulette'>).betFloor ?? ROULETTE_BET_FLOOR;
        requireGame(value.value <= rouletteBetLimit(Number((score._sum.amountMilli ?? 0n) / 1000n), floor), 'INVALID_SUBMISSION');
      }
      if (rules.game === 'relay-drawing') {
        // Votes open after the last turn, for another team's picture.
        requireGame(context, 'INVALID_STATE');
        const plan = relayPlan(context, rules.settings as MinigameSettings<'relay-drawing'>, run);
        const ownTeam = context.teamOf.get(actor.playerId);
        const animation = plan.animation(ownTeam ?? '');
        requireGame(now.getTime() >= plan.voteAt - (animation ? 0 : CLOCK_SLACK_MS), 'INVALID_STATE');
        requireGame(plan.teams.some(team => team.teamId === value.teamId) && ownTeam !== value.teamId, 'INVALID_SUBMISSION');
        if (animation) {
          requireGame(now.getTime() <= plan.guessUntil + CLOCK_SLACK_MS, 'TOO_LATE');
          requireGame(animation.targetTeamId === value.teamId, 'INVALID_SUBMISSION');
          const target = plan.animation(animation.targetTeamId!);
          requireGame(claimed.value < ANIMATION_WORDS.length && target, 'INVALID_SUBMISSION');
          const drawn = await tx.submission.count({
            where: { stageRunId: stage.id, playerId: { in: context.members.get(animation.targetTeamId!) ?? [] }, slotKey: { startsWith: 'part-' } },
          });
          requireGame(drawn > 0, 'INVALID_SUBMISSION');
          value.value = Number(claimed.value === target!.prompt);
        }
      }
      const prior = await tx.submission.findUnique({ where: { stageRunId_actorKey_slotKey: { stageRunId: stage.id, actorKey: by.actorKey, slotKey: 'answer' } } });
      // Heads or Tails: a guess may change until the guesses close (the coin flips after); Where in the world?: Move my pin
      // moves it until time is up. Every other game takes one result.
      if (prior && (rules.game === 'heads-or-tails' || rules.game === 'where-in-the-world')) {
        // A late pin never replaces one that came in later than it was locked in.
        if (lockedLate && prior.receivedAt > lockedLate && !(SubmissionValueSchema.safeParse(prior.value).data as { open?: true } | undefined)?.open) return { stageRunId: stage.id, submissionId: prior.id };
        const changed = await tx.submission.update({ where: { id: prior.id }, data: { value, ...(rules.tiebreak === 'faster' || lockedLate ? { receivedAt: judgedAt } : {}) } });
        return { stageRunId: stage.id, submissionId: changed.id };
      }
      // Brick Rally: a run that time stopped goes on when the host adds time; what it comes to then takes its place.
      if (prior && rules.game === 'brick-rally' && !answerIsIn(prior.value)) {
        // A phone that reloaded starts over: the run that got further stays.
        const before = (prior.value as { bricks?: { left: number } }).bricks?.left ?? Infinity;
        if (value.bricks && value.bricks.left > before) return { stageRunId: stage.id, submissionId: prior.id };
        const changed = await tx.submission.update({ where: { id: prior.id }, data: { value, receivedAt: judgedAt } });
        return { stageRunId: stage.id, submissionId: changed.id };
      }
      requireGame(!prior, 'ALREADY_SUBMITTED');
      // For games with a time tiebreak, save the receipt time from before the room lock.
      const submission = await tx.submission.create({ data: { id: randomUUID(), sessionId: session.id, stageRunId: stage.id, actorKey: by.actorKey,
        playerId: by.playerId, teamId: by.teamId, value, ...(rules.tiebreak === 'faster' || lockedLate ? { receivedAt: judgedAt } : {}) } });
      // Lucky doors pay out the door's points straight away (shown at the reveal); other minigames pay by place at the reveal.
      const door = rules.game === 'lucky-doors' ? BigInt(run.doorsMilli![value.value]!) : 0n;
      return { stageRunId: stage.id, submissionId: submission.id,
        awards: door ? route({ amountMilli: door, stageRunId: stage.id, awardKey: `answer:${submission.id}`, reason: 'Lucky door' }, { playerId: by.playerId ?? actor.playerId, teamId: by.teamId }, context) : [] };
    }
    validateValue(command.value, entry.stage);
    // An upload answers only the stage it was made for, by the player who made it, once.
    const stored = command.value.kind === 'media' || command.value.kind === 'drawing' ? command.value.assetId : null;
    const asset = stored ? await tx.asset.findFirst({ where: { id: stored, sessionId: session.id, stageRunId: stage.id, playerId: actor.playerId, submissionId: null, purpose: 'ANSWER', removedAt: null } }) : null;
    if (command.value.kind === 'media') requireGame(asset && asset.kind !== 'DRAWING' && entry.stage.kind === 'collect' && entry.stage.input.kind === 'media' && entry.stage.input.accept.includes(asset.kind.toLowerCase() as MediaKind), 'INVALID_SUBMISSION');
    if (command.value.kind === 'drawing') requireGame(asset && asset.kind === 'DRAWING' && entry.stage.kind === 'collect' && entry.stage.input.kind === 'drawing', 'INVALID_SUBMISSION');
    const prior = await tx.submission.findUnique({ where: { stageRunId_actorKey_slotKey: { stageRunId: stage.id, actorKey: by.actorKey, slotKey: 'answer' } } });
    // Save on tap (a room setting): a tapped answer is saved at once, so another tap while the round is open changes it.
    // Only a choice changes, and only to another choice; everything else is still answered once.
    const priorValue = prior ? SubmissionValueSchema.safeParse(prior.value) : null;
    const changing = Boolean(prior) && (roomState as { saveOnTap?: unknown }).saveOnTap === true && command.value.kind === 'choice'
      && priorValue?.success === true && priorValue.data.kind === 'choice' && priorValue.data.choiceKey !== command.value.choiceKey;
    // A sent picture or video can be replaced by another while the round is open (owner, 15 Dec 2026); it earns nothing by itself.
    const replacing = Boolean(prior) && command.value.kind === 'media' && priorValue?.success === true && priorValue.data.kind === 'media' && priorValue.data.assetId !== command.value.assetId;
    if (prior && replacing && asset) {
      // The caption stays with the answer when its picture is replaced (the player can change it).
      const caption = command.value.kind === 'media' && !command.value.caption && priorValue.data.kind === 'media' ? priorValue.data.caption : undefined;
      await tx.submission.update({ where: { id: prior.id }, data: { value: caption ? { ...command.value, caption } : command.value, revision: prior.revision + 1, receivedAt: now } });
      // An answer has one file: the old one is let go (and retired) before the new one is linked.
      await tx.asset.updateMany({ where: { submissionId: prior.id }, data: { submissionId: null, removedAt: now } });
      await tx.asset.update({ where: { id: asset.id }, data: { submissionId: prior.id } });
      return { stageRunId: stage.id, submissionId: prior.id };
    }
    requireGame(!prior || changing, 'ALREADY_SUBMITTED');
    if (prior) {
      // The same answer row gets the new choice and the time it was changed (speed places go by the answer that counts).
      // The ledger keeps its history: what the earlier choice earned is taken back with new entries, then the new choice
      // earns its own. They stay AWARD entries under the answer's key, so every sum over the round's awards comes out right.
      const revision = prior.revision + 1;
      await tx.submission.update({ where: { id: prior.id }, data: { value: command.value, revision, receivedAt: now } });
      const held = await tx.scoreEntry.groupBy({ by: ['recipientPlayerId', 'recipientTeamId', 'lineupId'], where: { sessionId: session.id, awardKey: { startsWith: `answer:${prior.id}` } }, _sum: { amountMilli: true } });
      const undo: Award[] = held.flatMap(row => { const amount = row._sum.amountMilli ?? 0n; if (amount === 0n) return [];
        return [{ ...(row.recipientPlayerId ? { playerId: row.recipientPlayerId } : { teamId: row.recipientTeamId!, ...(row.lineupId ? { lineupId: row.lineupId } : {}) }), amountMilli: -amount, stageRunId: stage.id,
          awardKey: `answer:${prior.id}:undo${revision}:${row.recipientPlayerId ?? `team:${row.recipientTeamId}`}`, reason: 'Answer changed' }]; });
      const again = earned(entry.stage, command.value);
      return { stageRunId: stage.id, submissionId: prior.id,
        awards: [...undo, ...(again ? route({ ...again, stageRunId: stage.id, awardKey: `answer:${prior.id}:r${revision}` }, { playerId: by.playerId ?? actor.playerId, teamId: by.teamId }, context) : [])] };
    }
    const submission = await tx.submission.create({ data: { id: randomUUID(), sessionId: session.id, stageRunId: stage.id, actorKey: by.actorKey, playerId: by.playerId, teamId: by.teamId, value: command.value } });
    if (asset) await tx.asset.update({ where: { id: asset.id }, data: { submissionId: submission.id } });
    const result = earned(entry.stage, command.value);
    return { stageRunId: stage.id, submissionId: submission.id, keysAreNew: true,
      awards: result ? route({ ...result, stageRunId: stage.id, awardKey: `answer:${submission.id}` }, { playerId: by.playerId ?? actor.playerId, teamId: by.teamId }, context) : [] };
  }
  throw new GameError('INVALID_COMMAND');
}

/** A scene whose round graphic can be replayed: a Round scene in a graphic (not its own design), or a cutscene over one. */
function graphicReplayable(stage: { kind: string } & Record<string, unknown>): boolean {
  if (stage.kind !== 'info') return false;
  const round = stage['newRound'] as { style?: string } | undefined;
  return round ? round.style !== 'own' : Boolean(stage['graphic']);
}
