import { quizBoardView } from './quiz-board/quiz-board.js';
import { visiblePoints } from './scoring/visible-points.js';
import { ballotTally } from './scoring/ballot.js';
import { explainsFirst, introView, readExplain, readStep, stepsOf } from './explain.js';
import { readForming } from './teams/teams.js';
import { roundCardUntil, roundOf } from './rounds.js';
import { readNextScene } from './next-scene/play.js';
import { filledView, viewFill } from './placeholders.js';
import { type LeaderStep, answerIsIn, afterSteps, beforeSteps, customSlides, stepSettings, MINIGAMES, pointsAtStake, scenePlaceAwards, scoreChip, DEFAULT_SOUNDBOARD, isStepMinigame, type MinigameSettings, type FinaleMusic, type Presentation, mergePresentationTexts, GameIdSchema, sceneMediaUrl, SessionViewSchema, type GameMusic, type PublicMusic, type YouTubeClip, type SceneMedia, type SceneMusic, EventCueSettingsSchema, SHOWN_TEXT_LENGTH, SubmissionValueSchema, type SessionView, GOOGLE_STILL_MEDIA_ID } from '@party/contracts';
import { stepView } from '../minigames/shared/steps/engine.js';
import type { PrismaClient } from '../generated/prisma/client.js';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { answersView } from './show/answers.js';
import { whoWroteReveal, whoWroteView } from './show/who-wrote.js';
import { aboutPlayerReveal, aboutPlayerView } from './show/about-player.js';
import { mostLikelyReveal, mostLikelyView } from './show/most-likely.js';
import { readCardMarks, roomCards, winnerPending } from './result-cards.js';
import { closingView, hostFlips, isClosing } from './closing.js';
import { currentJudgments } from './scoring/judgments.js';
import { isVoteSource, resultCardsMode, judging, minigameRules, stageCriteria, stagePlaces, type GameDefinition, type StageDefinition, gameDefinition } from './definition.js';
import { shared } from './read-share.js';
import { duelView } from './duel.js';
import { readMinigameRun } from '../minigames/shared/rules.js';
import { readGraphPlayback } from '../minigames/draw-the-graph/playback.js';
import { readGeoReveal } from '../minigames/where-in-the-world/reveal.js';
import { graphHue } from '../minigames/draw-the-graph/graph.js';
import { readUndercover, undercoverOwn, undercoverView } from '../minigames/undercover/rules.js';
import { relayPlan } from '../minigames/relay-drawing/relay.js';
import { tableNow } from '../minigames/draw-together/play.js';
import { togetherView } from '../minigames/draw-together/view.js';
import { wheelView } from './show/wheel.js';
import { sharedFinaleSlides } from './show/finale.js';
import { minigameOutcome } from '../minigames/shared/outcome.js';
import { allStages, locateRunStage, locateStage } from './graph.js';
import { clueName, playView } from '../minigames/where-in-the-world/play-view.js';
import { territoryView } from './territory/territory.js';
import { mapillaryTokenForRooms } from '../site/mapillary-key.js';
import { lobbyPhotos, photosScene, roomPhotos } from '../minigames/where-in-the-world/room-photos.js';
import { hostNextPlace, hostPlaces, joinPlays, readGeoPlace, runPhoto } from '../minigames/where-in-the-world/places.js';
import { minigameDrawView, routeGames } from './minigame-draw.js';
import { routeView } from './routes/route-views.js';
import { GameError, requireGame } from './errors.js';
import type { Clock } from './timing.js';
import { checkable, hostAnswers, publicVerdicts } from './scoring/verdicts.js';
import { rankedGuesses } from './scoring/place-awards.js';
import { bestFor } from '../minigames/shared/bests.js';
import { roomSceneMix, sceneMusicMedia } from './scene-mixes.js';
import { answerKeyFor, stageTeams, teamContext, teamStandings } from './teams/team-views.js';
import { actorKey, authorize, EligibilitySchema, TrustedActorSchema, VotePresentationSchema, type Transaction, type TrustedActor } from './model.js';

type Input = Extract<StageDefinition, { kind: 'collect' }>['input'];
/** “Part 4 of 8”: where this stage is in a scene with several parts (nothing for a scene with one). */
function stageEntryParts(definition: GameDefinition, nodeKey: string, stageKey: string) {
  const stages = definition.nodes.find(node => node.key === nodeKey)?.stages ?? []; const at = stages.findIndex(stage => stage.key === stageKey);
  return stages.length > 1 && at >= 0 ? { part: { index: at + 1, count: stages.length } } : {};
}

// The stored item order may be the answer. Each viewer gets a stable shuffle,
// identical after a refresh, that reveals nothing about the authored order.
function publicInput(input: Input, seed: string): Input {
  if (input.kind !== 'order') return input;
  const rank = (key: string) => createHash('sha256').update(`${seed}:${key}`).digest('hex');
  return { ...input, items: [...input.items].sort((a, b) => rank(a.key) < rank(b.key) ? -1 : 1) };
}

/** Guess the number, once revealed: the right number and the closest guesses (all who share the closest distance, at least the first three). */
async function numberReveal(tx: Transaction, stageRunId: string, answer: number | null, count: number) {
  if (answer === null) return { kind: 'number', answer: null, closest: [], guesses: (await rankedGuesses(tx, stageRunId, 0)).sort((a, b) => a.guess - b.guess).map(row => ({ playerId: row.playerId, teamId: row.teamId, value: row.guess })), count };
  const ranked = await rankedGuesses(tx, stageRunId, answer);
  const best = ranked[0]?.distance;
  const closest = ranked.filter((row, index) => index < 3 || row.distance === best).slice(0, 12);
  return { kind: 'number', answer, closest: closest.map(row => ({ playerId: row.playerId, teamId: row.teamId, value: row.guess })), guesses: ranked.map(row => ({ playerId: row.playerId, teamId: row.teamId, value: row.guess })), count };
}

/** Put in order, once revealed: which places each answer had right (never what was put on the wrong ones). */
function orderScores(rows: { playerId: string | null; teamId: string | null; value: unknown }[], correct: string[]) {
  return rows.flatMap(row => { const value = SubmissionValueSchema.safeParse(row.value);
    return value.success && value.data.kind === 'order' ? [{ playerId: row.playerId, teamId: row.teamId, right: value.data.keys.flatMap((key, at) => key === correct[at] ? [at] : []) }] : []; });
}

type AnswerRow = { playerId: string | null; teamId: string | null; value: unknown };
/** Put in order without a right order, once revealed: the order most of them chose (the first of equals) and who chose it. */
function popularOrder(rows: AnswerRow[]) {
  const orders = new Map<string, { keys: string[]; by: { playerId: string | null; teamId: string | null }[] }>();
  for (const row of rows) { const value = SubmissionValueSchema.safeParse(row.value); if (!value.success || value.data.kind !== 'order') continue;
    const id = value.data.keys.join('/'); const order = orders.get(id) ?? { keys: value.data.keys, by: [] }; order.by.push({ playerId: row.playerId, teamId: row.teamId }); orders.set(id, order); }
  return [...orders.values()].reduce<{ keys: string[]; by: { playerId: string | null; teamId: string | null }[] } | undefined>((best, order) => !best || order.by.length > best.by.length ? order : best, undefined);
}
/** Whether a later scene shows a round's answers itself (a vote, a guess, Most likely to, Show answers): then its own result doesn't give them away. */
function shownLater(definition: GameDefinition, nodeKey: string, stageKey: string): boolean {
  return isVoteSource(definition, nodeKey, stageKey) || allStages(definition).some(({ stage }) => (stage.kind === 'whowrote' || stage.kind === 'aboutplayer' || stage.kind === 'mostlikely' || stage.kind === 'answers')
    && stage.sources.some(source => source.nodeKey === nodeKey && source.stageKey === stageKey));
}
/** What everyone wrote, for the shared screen of a writing round that is not voted on. */
const writtenAnswers = (rows: (AnswerRow & { id: string })[]) => rows.flatMap(row => { const value = SubmissionValueSchema.safeParse(row.value);
  if (!value.success || value.data.kind !== 'text') return []; const { text } = value.data;
  return [{ submissionId: row.id, playerId: row.playerId, teamId: row.teamId, text: text.length > SHOWN_TEXT_LENGTH ? `${text.slice(0, SHOWN_TEXT_LENGTH - 1).trimEnd()}…` : text }]; });

/** Pass the pencil as screens see it: the turns, each team's drawers in turn order and the parts drawn so far. */
/** `alike`: the reads every screen makes the same, shared per revision (the animation word is each viewer's own). */
async function relayView(tx: Transaction, stageRunId: string, plan: ReturnType<typeof relayPlan>, teamOf: Map<string, string>, viewer: string | null, revealed: boolean, alike: <T>(name: string, load: () => Promise<T>) => Promise<T>) {
  const names = new Map((await alike(`relayTeams:${stageRunId}`, () => tx.sessionTeam.findMany({ where: { id: { in: plan.teams.map(team => team.teamId) } }, select: { id: true, name: true } }))).map(team => [team.id, team.name]));
  const parts = await alike(`relayParts:${stageRunId}`, () => tx.submission.findMany({ where: { stageRunId, slotKey: { startsWith: 'part-' } }, select: { playerId: true, slotKey: true, value: true }, orderBy: { receivedAt: 'asc' } }));
  const animation = viewer ? plan.animation(teamOf.get(viewer) ?? '') : undefined;
  return { ...(animation ? { animation } : {}), ...(plan.teams.some(team => plan.animation(team.teamId)) ? { guessUntil: new Date(plan.guessUntil).toISOString() } : {}), turns: plan.turns, voteAt: new Date(plan.voteAt).toISOString(), teams: plan.teams.map(team => {
    const word = revealed ? plan.animation(team.teamId)?.prompt : undefined;
    return { teamId: team.teamId, name: names.get(team.teamId) ?? 'Team', ...(word === undefined ? {} : { word }), drawers: team.members,
      parts: parts.filter(part => part.playerId && teamOf.get(part.playerId) === team.teamId).flatMap(part => {
        const value = SubmissionValueSchema.safeParse(part.value);
        return value.success && value.data.kind === 'drawing' ? [{ turn: Number(part.slotKey.slice(5)), assetId: value.data.assetId }] : [];
      }).sort((a, b) => a.turn - b.turn) };
  }) };
}

type Look = Presentation | undefined;
/** What the room shows: the scene's texts and animations replace the game's key by key; the themes are layered on the client. */
export function viewPresentation(game: Look, scene: Look) {
  return { ...mergePresentationTexts(game, scene), ...(game?.phoneMenuIcons ? { phoneMenuIcons: game.phoneMenuIcons } : {}), animations: { ...(game?.animations ?? {}), ...(scene?.animations ?? {}) }, themes: [game?.theme, scene?.theme].filter(Boolean) };
}

export async function readSessionView(client: PrismaClient, trustedActor: TrustedActor, sessionId: string, clock: Clock = () => new Date(),
  // `checked: false` (the room read): the view is checked once, strictly, as part of the room snapshot it goes into.
  { pictureOnPhone = false, checked = true }: { pictureOnPhone?: boolean; checked?: boolean } = {}): Promise<SessionView> {
  try {
    const actor = TrustedActorSchema.safeParse(trustedActor);
    const id = GameIdSchema.safeParse(sessionId);
    requireGame(actor.success && id.success, 'FORBIDDEN');
    return await client.$transaction(async tx => {
      const session = await tx.gameSession.findUnique({ where: { id: id.data } });
      requireGame(session, 'NOT_FOUND');
      await authorize(tx, session, actor.data);
      const definition = await gameDefinition(tx, session.gameVersionId);
      // What every screen reads alike is read once per revision (read-share.ts); each reader's own part below is its own.
      const alike = <T>(name: string, load: () => Promise<T>) => shared(session.id, session.revision, name, load);
      const current = session.status === 'LOBBY' || session.status === 'FINISHED' ? null : await alike('current', () => tx.stageRun.findFirst({ where: { sessionId: session.id }, orderBy: { number: 'desc' } }));
      const entry = current ? locateRunStage(definition, current) : null;
      requireGame(!current || entry, 'INVALID_STATE');
      const context = current ? await alike(`teams:${current.id}`, () => teamContext(tx, current)) : null;
      const viewer = actor.data.role === 'player' ? actor.data.playerId : null;
      // A scene of players' photos (page 42): phones add theirs in the lobby.
      const photos = session.status === 'LOBBY' ? photosScene(definition) : null;
      const own = current && viewer ? await tx.submission.findUnique({ where: { stageRunId_actorKey_slotKey: { stageRunId: current.id, actorKey: answerKeyFor(context, viewer, actorKey(actor.data)), slotKey: 'answer' } } }) : null;
      const totals = await alike('totals', () => tx.scoreEntry.groupBy({ by: ['recipientPlayerId'], where: { sessionId: session.id, ...visiblePoints }, _sum: { amountMilli: true }, orderBy: { recipientPlayerId: 'asc' } }));
      const stageEntry = entry?.stage;
      const round = current ? await alike(`round:${current.number}`, () => roundOf(tx, session.id, definition, current.number)) : null;
      const cardUntil = current && entry && !current.revealedAt ? roundCardUntil(entry.stage, current) : null;
      const eligible = current ? EligibilitySchema.safeParse(current.eligibility) : null;
      // Only answers count; the turns of a relay drawing are parts, not answers.
      // The last revealed round that gave players points: what a scoreboard shows as each player's gain and move.
      const lastScored = await alike('lastScored', () => tx.stageRun.findFirst({ where: { sessionId: session.id, revealedAt: { not: null }, scores: { some: { recipientPlayerId: { not: null } } } }, orderBy: { revealedAt: 'desc' }, select: { id: true } }));
      const lastAwards = lastScored ? await alike(`lastAwards:${lastScored.id}`, () => tx.scoreEntry.groupBy({ by: ['recipientPlayerId'], where: { stageRunId: lastScored.id, recipientPlayerId: { not: null } }, _sum: { amountMilli: true }, orderBy: { recipientPlayerId: 'asc' } })) : [];
      const submissions = current ? await alike(`answers:${current.id}`, () => tx.submission.findMany({ where: { stageRunId: current.id, slotKey: 'answer' }, select: { id: true, value: true, playerId: true, teamId: true }, orderBy: { receivedAt: 'asc' } })) : [];
      // Who is “in”: a map pin that is only dropped still counts at the end, but is not locked in yet (page 48).
      const inRows = submissions.filter(row => answerIsIn(row.value));
      const autoReveal = (session.state as { autoRevealSeconds?: number | null } | null)?.autoRevealSeconds;
      const judged = current && stageEntry && judging(stageEntry) ? await currentJudgments(tx, current.id) : [];
      const revealed = Boolean(current?.revealedAt);
      // A revealed minigame: the viewer's best ever in it (the phone's result shows it).
      const ownBest = revealed && viewer && entry?.stage.kind === 'minigame' && session.mode === 'LIVE'
        ? await bestFor(tx, (await tx.sessionPlayer.findFirst({ where: { id: viewer, sessionId: session.id }, select: { personId: true } }))?.personId ?? null, entry.stage.game) : null;
      // Judging criteria and who won each: the host sees them as given, everyone else once the round's results are shown.
      const criteria = current && stageEntry ? stageCriteria(stageEntry) : null;
      const criterionWins = criteria && (revealed || actor.data.role === 'host') ? await tx.scoreEntry.findMany({ where: { stageRunId: current!.id, kind: 'AWARD',
        awardKey: { startsWith: `criterion:${current!.id}:` }, corrections: { none: { kind: 'REVERSAL' } } }, select: { awardKey: true, recipientPlayerId: true, recipientTeamId: true } }) : [];
      const criteriaView = criteria?.map(criterion => {
        const mine = criterionWins.filter(row => row.awardKey.split(':')[2] === criterion.key);
        const teamIds = context ? [...new Set(mine.flatMap(row => row.recipientTeamId ? [row.recipientTeamId] : row.recipientPlayerId && context.teamOf.get(row.recipientPlayerId) ? [context.teamOf.get(row.recipientPlayerId)!] : []))] : [];
        return { key: criterion.key, name: criterion.name, awardMilli: criterion.awardMilli, playerIds: context ? [] : [...new Set(mine.flatMap(row => row.recipientPlayerId ? [row.recipientPlayerId] : []))].sort(), teamIds: teamIds.sort() };
      });
      const awards = current && revealed ? await tx.scoreEntry.groupBy({ by: ['recipientPlayerId'], where: { stageRunId: current.id, recipientPlayerId: { not: null } }, _sum: { amountMilli: true }, orderBy: { recipientPlayerId: 'asc' } }) : [];
      const teamAwards = current && revealed ? await tx.scoreEntry.groupBy({ by: ['recipientTeamId'], where: { stageRunId: current.id, recipientTeamId: { not: null } }, _sum: { amountMilli: true }, orderBy: { recipientTeamId: 'asc' } }) : [];
      const teams = current ? await stageTeams(tx, current, viewer, context) : null;
      // Territory's step after a team round and its end screen: never a battle's answer before its question is decided.
      const territory = current?.revealedAt ? await territoryView(tx, current, session.state, definition, { playerId: viewer, host: actor.data.role === 'host' }, context) : null;
      const quizBoard = current && entry?.stage.kind === 'quizboard' ? await quizBoardView(tx, current, entry.stage, { playerId: viewer, fullHost: actor.data.role === 'host' && !actor.data.actingPlayerId }, context) : null;
      const choice = current && entry?.stage.kind === 'route' ? await routeView(tx, current, entry.stage, { host: actor.data.role === 'host', answerKey: viewer && (!context || context.answers === 'everyone' || context.captainOf.get(context.teamOf.get(viewer) ?? '') === viewer) ? answerKeyFor(context, viewer, actorKey(actor.data)) : null, voted: Boolean(own) }, session.status === 'RUNNING') : null;
      // How many answers make “everybody's in”: the players, the route's voters, or the teams where a team answers once.
      const playing = eligible?.success ? eligible.data.playerIds : [];
      const neededCount = choice ? choice.voterCount : context && (context.answers === 'captain' || (entry?.stage.kind === 'minigame' && isStepMinigame(entry.stage.game))) ? new Set(playing.map(id => context.teamOf.get(id)).filter(Boolean)).size : playing.length;
      const playerTotals = new Map(totals.filter(row => row.recipientPlayerId !== null).map(row => [row.recipientPlayerId!, row._sum.amountMilli ?? 0n]));
      const answer = !revealed || stageEntry?.kind !== 'collect' ? null
        : stageEntry.input.kind === 'choice' ? { kind: 'choice', correctChoiceKey: stageEntry.scoring.kind === 'correct-choice' ? stageEntry.scoring.correctChoiceKey : null,
          counts: stageEntry.input.options.map(option => ({ choiceKey: option.key, count: submissions.filter(row => { const value = SubmissionValueSchema.safeParse(row.value); return value.success && value.data.kind === 'choice' && value.data.choiceKey === option.key; }).length })),
          // Who had it right, in the order the answers came in (the rows are sorted by the time they were received).
          ...(stageEntry.scoring.kind === 'correct-choice' && submissions.every(row => row.playerId) ? { correctIds: submissions.filter(row => { const value = SubmissionValueSchema.safeParse(row.value); return value.success && value.data.kind === 'choice' && value.data.choiceKey === (stageEntry.scoring as { correctChoiceKey: string }).correctChoiceKey; }).map(row => row.playerId!) } : {}),
          // A poll each player answered alone: who picked what, now that it is revealed (page 53, 18). Not for team answers.
          ...(stageEntry.scoring.kind !== 'correct-choice' && submissions.every(row => row.playerId && !row.teamId) ? { pickers: stageEntry.input.options.map(option => ({ choiceKey: option.key,
            playerIds: submissions.filter(row => { const value = SubmissionValueSchema.safeParse(row.value); return value.success && value.data.kind === 'choice' && value.data.choiceKey === option.key; }).map(row => row.playerId!) })) } : {}),
          // Teams that answered as one stand on their answer; of players a wrong answer stays only a number.
          ...(submissions.length > 0 && submissions.every(row => row.teamId && !row.playerId) ? { teamPicks: submissions.flatMap(row => { const value = SubmissionValueSchema.safeParse(row.value); return value.success && value.data.kind === 'choice' ? [{ teamId: row.teamId!, choiceKey: value.data.choiceKey }] : []; }) } : {}) }
        : stageEntry.input.kind === 'text' ? (actor.data.role === 'player' && !pictureOnPhone) || shownLater(definition, current!.nodeKey, current!.stageKey) ? null : { kind: 'text', entries: writtenAnswers(submissions) }
        : stageEntry.input.kind === 'media' ? { kind: 'media', entries: (await tx.asset.findMany({ where: { stageRunId: current!.id, submissionId: { not: null } }, select: { id: true, playerId: true, kind: true, submission: { select: { value: true } } }, orderBy: { createdAt: 'asc' } }))
          .map(asset => ({ playerId: asset.playerId, assetId: asset.id, mediaKind: asset.kind.toLowerCase(), ...madeWith(asset.submission?.value) })) }
        : stageEntry.input.kind === 'drawing' ? { kind: 'drawing', entries: (await tx.submission.findMany({ where: { stageRunId: current!.id, slotKey: 'answer' }, select: { playerId: true, teamId: true, value: true }, orderBy: { receivedAt: 'asc' } }))
          .map(row => { const value = SubmissionValueSchema.safeParse(row.value); return value.success && value.data.kind === 'drawing' ? { playerId: row.playerId, teamId: row.teamId, assetId: value.data.assetId, ...madeWith(row.value) } : null; }).filter(entry => entry !== null) }
        : stageEntry.input.kind === 'order' ? { kind: 'order', correctOrder: stageEntry.scoring.kind === 'correct-order' ? stageEntry.scoring.correctOrder : null,
          ...(stageEntry.scoring.kind === 'correct-order' ? { scores: orderScores(submissions, stageEntry.scoring.correctOrder) } : (popular => popular ? { popular } : {})(popularOrder(submissions))) }
        : stageEntry.input.kind === 'number' ? await numberReveal(tx, current!.id, stageEntry.scoring.kind === 'closest-number' ? stageEntry.scoring.answer : null, submissions.length) : null;
      // A vote stage shows the earlier round's answers as an anonymous ballot.
      const voteSource = current && stageEntry?.kind === 'vote' ? VotePresentationSchema.safeParse(current.presentation) : null;
      requireGame(!voteSource || voteSource.success, 'INVALID_STATE');
      const candidates = voteSource?.success ? await tx.submission.findMany({ where: { stageRunId: voteSource.data.sourceStageRunId, slotKey: 'answer' }, select: { id: true, playerId: true, teamId: true, value: true, asset: { select: { id: true, kind: true } } } }) : [];
      const sourceRun = voteSource?.success ? await tx.stageRun.findUniqueOrThrow({ where: { id: voteSource.data.sourceStageRunId } }) : null;
      const sourceTeams = sourceRun ? await teamContext(tx, sourceRun) : null;
      const viewerSourceTeam = viewer ? sourceTeams?.teamOf.get(viewer) : undefined;
      // Your own entry, or one from your team in a team round, is marked and cannot be voted for.
      const ownEntry = (candidate: { playerId: string | null; teamId: string | null }) => Boolean(viewer && (candidate.playerId === viewer || (viewerSourceTeam && (candidate.teamId ?? (candidate.playerId ? sourceTeams?.teamOf.get(candidate.playerId) : undefined)) === viewerSourceTeam)));
      const seed = current ? `${current.id}:${actorKey(actor.data)}` : '';
      const order = (id: string) => createHash('sha256').update(`${seed}:${id}`).digest('hex');
      const ballot = voteSource?.success ? candidates.map(candidate => {
        const value = SubmissionValueSchema.parse(candidate.value);
        const content = value.kind === 'text' ? { kind: 'text', text: value.text } : candidate.asset?.kind === 'DRAWING' ? { kind: 'drawing', assetId: candidate.asset.id }
          : candidate.asset ? { kind: 'media', assetId: candidate.asset.id, mediaKind: candidate.asset.kind.toLowerCase(), ...(value.kind === 'media' && value.durationMs ? { durationMs: value.durationMs } : {}) } : null;
        return content ? { submissionId: candidate.id, own: ownEntry(candidate), content } : null;
      }).filter(entry => entry !== null).sort((a, b) => order(a.submissionId) < order(b.submissionId) ? -1 : 1) : null;
      const totalsByAnswer = stageEntry?.kind === 'vote' && revealed ? ballotTally(stageEntry, submissions) : null;
      // A minigame shows its settings and start times while it runs; places (and what was behind each door) only once revealed.
      // A minigame draw still waiting on its cards: which game it is stays on the server.
      const draw = current && entry ? minigameDrawView(definition, current) : null;
      const rules = stageEntry?.kind === 'minigame' && !(draw && !draw.drawn) ? minigameRules(stageEntry) : null;
      const run = rules && current ? readMinigameRun(current.presentation) : null;
      const dotRun = run?.dots;
      const graph = run?.graph;
      const graphChart = graph ? { visible: graph.visible, startLabel: graph.startLabel, splitLabel: graph.splitLabel,
        endLabel: graph.endLabel, yLabel: graph.yLabel, scale: graph.scale, splitAt: graph.splitAt } : null;
      const graphColors = graph && eligible?.success
        ? new Map(eligible.data.playerIds.map((id, index) => [id, graphHue(graph.seed, index)])) : null;
      const ownGraphHue = viewer ? graphColors?.get(viewer) : undefined;
      const sharedScreen = actor.data.role !== 'player';
      // What the screen shows (the dots to count and their reveal) goes to the phones when no screen is watching.
      const showsPicture = sharedScreen || pictureOnPhone;
      const revealEasing = showsPicture && (rules?.game === 'count-the-dots' || rules?.game === 'draw-the-graph')
        ? (rules.settings as MinigameSettings<'count-the-dots' | 'draw-the-graph'>).revealEasing : undefined;
      const showPattern = showsPicture && current?.status === 'ACTIVE' && session.status === 'RUNNING'
        && dotRun && clock().getTime() < Date.parse(dotRun.guessAt);
      // A step game: every side's progress (secrets never; a team's vote counts only for its own members and the host).
      const steps = rules && isStepMinigame(rules.game) && current ? await stepView(tx, current, rules, context, eligible?.success ? eligible.data.playerIds : [], { playerId: viewer, host: actor.data.role === 'host', revealed }) : null;
      const relay = rules?.game === 'relay-drawing' && run && context && current ? await relayView(tx, current.id, relayPlan(context, rules.settings as MinigameSettings<'relay-drawing'>, run), context.teamOf, viewer, revealed, alike) : null;
      // Undercover: the table everyone sees, and only this viewer's own word.
      const undercoverTable = rules?.game === 'undercover' && current ? readUndercover(current.presentation) : null;
      // Draw together: only what this screen may see of the round now. Its own ideas list never goes to anyone (one of them is played).
      const together = rules?.game === 'draw-together' && current ? tableNow(current, rules.settings as MinigameSettings<'draw-together'>) : null;
      const togetherShown = together ? togetherView(together, rules!.settings as MinigameSettings<'draw-together'>, { playerId: viewer, host: actor.data.role === 'host' && !actor.data.actingPlayerId },
        new Map((await tx.sessionTeam.findMany({ where: { id: { in: together.teams.map(team => team.teamId) } }, select: { id: true, name: true } })).map(team => [team.id, team.name]))) : null;
      const revealSettings = revealEasing === undefined ? {} : { revealEasing };
      const geoSettings = rules?.game === 'where-in-the-world' ? rules.settings as MinigameSettings<'where-in-the-world'> : null;
      const geoPlace = geoSettings && current ? readGeoPlace(current.presentation) : null;
      const geoScene = geoPlace && current ? locateStage(definition, current.nodeKey, current.stageKey)?.stage : null;
      // A place not started yet (its steps before, How it works) may still be drawn again: its name is not a clue yet.
      const geoWaiting = Boolean(geoPlace && current?.status === 'ACTIVE' && (readExplain(current.presentation) || readStep(current.presentation)?.side === 'before'));
      const geoNext = actor.data.role === 'host' && geoPlace && geoScene?.kind === 'minigame' && current
        ? hostNextPlace(geoScene, geoPlace, geoWaiting ? 'current' : revealed && geoPlace.index + 1 < geoPlace.count ? 'next' : null, session.state) : null;
      // The host's Places (page 48, board 13): this place and the places to come, never on a phone.
      const geoPlaces = actor.data.role === 'host' && !actor.data.actingPlayerId && geoPlace && geoScene?.kind === 'minigame' && current && !revealed ? hostPlaces(geoScene, geoPlace, !geoWaiting) : null;
      // A player's own photo (page 42): whose it is shows now or on the reveal, as the scene says; its owner is told.
      const geoPhoto = geoPlace && geoScene?.kind === 'minigame' ? runPhoto(geoScene, geoPlace) : null;
      const geoBy = geoPhoto && geoSettings?.players && (geoSettings.players.owner === 'now' || (geoSettings.players.owner !== 'never' && revealed)) ? geoPhoto.playerId : null;
      // Street view (page 45): the viewer needs the owner's Mapillary token, on the screens that show the street.
      const streetToken = geoSettings?.shown?.street && 'id' in geoSettings.shown.street && !geoWaiting && !(viewer && geoSettings.street?.who === 'host') ? await mapillaryTokenForRooms(tx) : null;
      // Joining halfway (page 48, board 03): a phone that is not in this place yet plays it when it joined in time.
      const geoIds = geoSettings && eligible?.success ? new Set(eligible.data.playerIds) : null;
      const geoJoined = geoIds && viewer && !geoIds.has(viewer) && viewer !== geoPhoto?.playerId && current?.status === 'ACTIVE'
        ? await tx.sessionPlayer.findFirst({ where: { id: viewer, sessionId: session.id }, select: { joinedAt: true } }) : null;
      const geoJoin = geoJoined ? joinPlays(geoJoined.joinedAt, current!) ? 'in' as const : 'wait' as const : null;
      const geoLate = geoIds ? (await alike('present', () => tx.sessionPlayer.findMany({ where: { sessionId: session.id, leftAt: null }, select: { id: true }, orderBy: { joinedAt: 'asc' } }))).flatMap(player => geoIds.has(player.id) || player.id === geoPhoto?.playerId ? [] : [player.id]) : [];
      // A team round where everyone plays: the teammates' pins, only to the team's own members (page 48, board 08).
      const ownTeam = geoSettings && viewer && context?.answers === 'everyone' && current?.status === 'ACTIVE' ? context.teamOf.get(viewer) : undefined;
      const geoTeam = ownTeam ? submissions.flatMap(row => {
        if (!row.playerId || row.playerId === viewer || context!.teamOf.get(row.playerId) !== ownTeam) return [];
        const value = SubmissionValueSchema.safeParse(row.value);
        return value.success && value.data.kind === 'minigame' && value.data.pin ? [{ playerId: row.playerId, pin: value.data.pin, locked: !value.data.open }] : [];
      }) : null;
      const geoArea = geoSettings?.showArea && geoSettings.answer.kind !== 'spot' && !revealed && !geoSettings.play ? geoSettings.answer : null;
      // The place's name where that is the question (play-view.ts), and the other map games' own clue: the flag (by the run's
      // address), the outline (without where it is), the country next door to tap, the number's question.
      const geoClue = geoSettings && !geoWaiting && stageEntry?.kind === 'minigame' ? clueName(geoSettings, { prompt: stageEntry.prompt, several: Boolean(geoPlace), picture: stageEntry.media?.kind === 'image', photo: Boolean(geoPhoto) }) : null;
      const geoPlayView = geoSettings && current && !geoWaiting ? playView(geoSettings, current.id) : {};
      const minigame = rules ? { game: rules.game, settings: rules.game === 'draw-the-graph' ? revealSettings
        : rules.game === 'count-the-dots' ? { viewSeconds: (rules.settings as MinigameSettings<'count-the-dots'>).viewSeconds, ...revealSettings }
        // Galgje: never the author's word list (one of them is the answer).
        : rules.game === 'hangman' ? { lives: (rules.settings as MinigameSettings<'hangman'>).lives }
        : rules.game === 'undercover' ? (({ pairs: _pairs, ...shown }) => shown)(rules.settings as MinigameSettings<'undercover'>)
        : rules.game === 'draw-together' ? (({ ideas: _ideas, ...shown }) => shown)(rules.settings as MinigameSettings<'draw-together'>)
        // Where in the world?: never the answer before the reveal (an area only when the round shows it, as geoArea).
        : rules.game === 'where-in-the-world' ? (({ answer: _answer, places: _places, draw: _draw, spares: _spares, surprise: _surprise, secret: _secret, shown: found, ...shown }) => ({ ...shown, answerKind: _answer.kind,
          // The street only once its place has started (page 45); with Only the host looking around, not to the players' phones.
          ...(found && (found.credit || (found.street && !geoWaiting && !(viewer && shown.street?.who === 'host')))
            ? { shown: { ...(found.credit ? { credit: found.credit } : {}), ...(found.street && !geoWaiting && !(viewer && shown.street?.who === 'host') ? { street: found.street } : {}) } } : {}) }))(rules.settings as MinigameSettings<'where-in-the-world'>)
        // Speed run's maze is drawn for the round: the screens draw it as the course.
        : run?.course ? { ...rules.settings, course: run.course }
        : rules.settings, relay, steps, ...(togetherShown ? { together: togetherShown } : {}), ...(undercoverTable ? { undercover: { view: undercoverView(undercoverTable), ...(viewer && undercoverOwn(undercoverTable, viewer) ? { own: undercoverOwn(undercoverTable, viewer)! } : {}) } } : {}), startsAt: current?.status === 'ACTIVE' ? run?.startsAt ?? null : null, // GO is never sent ahead of time, so a phone cannot tap at a known moment.
        ...(run?.cutTarget === undefined ? {} : { cutTarget: run.cutTarget }),
        ...(rules.tiebreak === 'faster' ? { tiebreak: 'faster' as const } : {}),
        ...(!rules.scoring && MINIGAMES[rules.game].better !== 'none' && rules.game !== 'relay-drawing' && rules.game !== 'draw-together' ? { placesMilli: (stageEntry ? stagePlaces(stageEntry) : null) ?? rules.placementMilli } : {}),
        ...(rules.scoring ? { scoring: rules.scoring } : {}),
        ...(context ? { teamResult: rules.teamResult } : {}),
        ...(run?.angleTarget === undefined ? {} : { angleTarget: run.angleTarget }),
        ...(geoArea ? { geoArea } : {}),
        // Several places: which one this is; the place's name when the name is the clue; the host's next place (places.ts).
        ...(geoPlace ? { geoPlace: { index: geoPlace.index, count: geoPlace.count } } : {}),
        ...geoPlayView,
        ...(geoClue ? { geoClue } : {}),
        ...(geoNext ? { geoNext } : {}),
        ...(geoPlaces ? { geoPlaces } : {}),
        ...(geoJoin ? { geoJoin } : {}),
        ...(geoBy ? { geoBy } : {}),
        ...(streetToken ? { geoStreetToken: streetToken } : {}),
        ...(geoPhoto && viewer === geoPhoto.playerId ? { geoOwn: true as const } : {}),
        ...(geoLate.length ? { geoLate: geoLate.slice(0, 512) } : {}),
        ...(geoTeam ? { geoTeam: geoTeam.slice(0, 64) } : {}),
        ...(graphChart ? { graph: { chart: graphChart, ...(ownGraphHue === undefined ? {} : { hue: ownGraphHue }) } } : {}),
        ...(dotRun ? { dots: { guessAt: dotRun.guessAt, ...(showPattern ? { pattern: dotRun.pattern } : {}) } } : {}),
        // A paused room shows no GO: continuing restarts the duel with a fresh countdown and a new GO.
        goAt: current?.status === 'ACTIVE' && session.status === 'RUNNING' && run?.goAt &&Date.parse(run.goAt) <= clock().getTime() ? run.goAt : null } : null;
      const minigameAnswer = rules && revealed ? { kind: 'minigame', game: rules.game, doorsMilli: run?.doorsMilli ?? null,
        ...(graph && graphChart ? { graph: { ...graphChart, hidden: graph.hidden, source: graph.source, sourceNote: graph.sourceNote, sourceUrl: graph.sourceUrl } } : {}),
        ...(dotRun ? { dotCount: dotRun.pattern.length } : {}),
        ...(dotRun && showsPicture && current?.revealedAt ? { dotReveal: {
          pattern: dotRun.pattern, startedAt: current.revealedAt.toISOString(),
        } } : {}),
        ...(run?.coin ? { coin: run.coin } : {}),
        ...(run?.roulette === undefined ? {} : { roulette: run.roulette }),
        // Roulette's last numbers (board MgTv_roulette): the pockets of this game's earlier spins, newest first.
        ...(run?.roulette === undefined ? {} : { recentPockets: (await alike(`pockets:${current!.number}`, () => tx.stageRun.findMany({ where: { sessionId: session.id, number: { lt: current!.number }, revealedAt: { not: null } },
          orderBy: { number: 'desc' }, take: 40, select: { presentation: true } }))).flatMap(row => { const pocket = readMinigameRun(row.presentation)?.roulette; return pocket === undefined ? [] : [pocket]; }).slice(0, 7) }),
        ...(run?.hangmanWord ? { word: run.hangmanWord } : {}),
        ...(geoSettings ? { geoAnswer: geoSettings.answer } : {}),
        ...(geoSettings?.secret?.code ? { geoCode: geoSettings.secret.code } : {}),
        ...(geoSettings?.secret?.number !== undefined ? { geoNumber: { value: geoSettings.secret.number, ...(geoSettings.secret.numberSource ? { source: geoSettings.secret.numberSource } : {}) } } : {}),
        ...(undercoverTable ? { undercover: { words: undercoverTable.words, roles: Object.entries(undercoverTable.roles).map(([playerId, role]) => ({ playerId, role })), winner: undercoverTable.winner, ...(undercoverTable.guess ? { guess: undercoverTable.guess } : {}),
          votes: Object.entries(undercoverTable.votes).filter(([voter, voted]) => undercoverTable.roles[voter] && undercoverTable.roles[voted]).map(([playerId, votedId]) => ({ playerId, votedId })) } } : {}),
        // The same for every screen: worked out once per revision.
        entries: (await alike(`outcome:${current!.id}`, async () => minigameOutcome(rules, await tx.submission.findMany({ where: { stageRunId: current!.id, slotKey: 'answer' }, select: { playerId: true, teamId: true, value: true, receivedAt: true }, orderBy: { receivedAt: 'asc' } }), context, current!.id, run))).entries.map(result => {
          const hue = result.playerId ? graphColors?.get(result.playerId) : undefined;
          return hue === undefined ? result : { ...result, graphHue: hue };
        }) } : null;
      let ownValue = own ? SubmissionValueSchema.parse(own.value) : null;
      if (!revealed && rules?.game === 'count-the-dots' && ownValue?.kind === 'minigame') {
        // The scored error would let a player infer the correct count before the reveal.
        ownValue = { kind: 'minigame', value: ownValue.dotGuess ?? 0 };
      }
      if (!revealed && rules?.game === 'draw-the-graph' && ownValue?.kind === 'minigame') {
        // A score is feedback about the hidden line. Only the player's own drawing may be shown early.
        ownValue = { kind: 'minigame', value: 0, graphLine: ownValue.graphLine };
      }
      if (!revealed && rules?.game === 'where-in-the-world' && ownValue?.kind === 'minigame') {
        // The distance would tell the player how close the pin is before the reveal: only the pin itself.
        // The other games: only what the phone sent itself (never the steps away, the share or whether it was found).
        const sent = ownValue.geo ? (({ country, picks, probes, paint, number, done }) => ({ ...(country !== undefined ? { country } : {}), ...(picks ? { picks } : {}), ...(probes ? { probes } : {}),
          ...(paint ? { paint } : {}), ...(number !== undefined ? { number } : {}), ...(done ? { done } : {}) }))(ownValue.geo) : null;
        ownValue = { kind: 'minigame', value: 0, ...(ownValue.pin ? { pin: ownValue.pin } : {}), ...(ownValue.open ? { open: true as const } : {}), ...(sent ? { geo: sent } : {}) };
      }
      if (!revealed && rules?.game === 'relay-drawing' && (rules.settings as MinigameSettings<'relay-drawing'>).animation && own) {
        ownValue = { kind: 'minigame', value: 0 };
      }
      const voteAnswer = revealed && voteSource?.success ? { kind: 'vote' as const, entries: candidates.map(candidate => ({ submissionId: candidate.id, playerId: candidate.playerId, teamId: candidate.teamId, votes: totalsByAnswer?.get(candidate.id) ?? 0, ...(madeWith(candidate.value).caption ? { caption: madeWith(candidate.value).caption } : {}) })).sort((a, b) => b.votes - a.votes || (a.submissionId < b.submissionId ? -1 : 1)) } : null;
      // A vote on pictures, drawings or videos opens on its winner (page 41) until the host goes on.
      const resultWinner = voteAnswer && current && winnerPending(current.presentation, voteAnswer.entries, Boolean(ballot?.some(entry => entry.content.kind !== 'text')));
      // Show answers: the earlier rounds' answers, as much as this screen may see (the host acting as a player is a player here).
      const shownAnswers = current && entry?.stage.kind === 'answers' ? await answersView(tx, definition, current, entry.stage, actor.data.role === 'host' && !actor.data.actingPlayerId) : null;
      // Who wrote this?: the card on show, and once revealed its author and the guesses.
      const whoWrote = current && entry?.stage.kind === 'whowrote' ? await whoWroteView(tx, current, viewer, revealed) : null;
      const whoWroteAnswer = whoWrote && revealed ? await whoWroteReveal(tx, current!) : null;
      const aboutPlayer = current && entry?.stage.kind === 'aboutplayer' ? await aboutPlayerView(tx, current, definition, entry.stage, viewer, revealed) : null;
      const aboutPlayerAnswer = aboutPlayer && revealed && entry?.stage.kind === 'aboutplayer' ? await aboutPlayerReveal(tx, current!, entry.stage) : null;
      const mostLikely = current && entry?.stage.kind === 'mostlikely' ? mostLikelyView(current) : null;
      const mostLikelyAnswer = mostLikely && revealed ? await mostLikelyReveal(tx, current!) : null;
      // The host (not a phone with host controls) sees every result card with its marks; the room only the cards it may see (page 40).
      const fullHost = actor.data.role === 'host' && !actor.data.actingPlayerId;
      const cardMode = current && entry ? resultCardsMode(entry.stage, current.presentation) : undefined;
      const marks = readCardMarks(current?.presentation);
      const anyMarks = marks.skipped.length + marks.hidden.length + marks.unnamed.length > 0;
      const fullAnswer = voteAnswer ?? minigameAnswer ?? whoWroteAnswer ?? aboutPlayerAnswer ?? mostLikelyAnswer ?? answer;
      const cardIndex = (current?.presentation as { resultCardIndex?: number } | null)?.resultCardIndex ?? 0;
      const roomShare = !fullHost && fullAnswer && (fullAnswer.kind === 'media' || fullAnswer.kind === 'drawing' || fullAnswer.kind === 'vote')
        ? roomCards((fullAnswer as { entries: ({ assetId: string } | { submissionId: string })[] }).entries, marks, cardMode === 'manual', cardIndex) : null;
      const shownAnswer = roomShare ? { ...fullAnswer, entries: roomShare.entries } : fullAnswer;
      const cardsView = cardMode !== undefined && current?.revealedAt ? { mode: cardMode, revealedAt: (current.presentation as { resultCardsFrom?: string }).resultCardsFrom ?? current.revealedAt.toISOString(), index: roomShare ? roomShare.index : cardIndex } : null;
      const marksView = !current?.revealedAt ? null : fullHost ? anyMarks ? marks : null : marks.unnamed.length ? { unnamed: marks.unnamed } : null;
      const shownNextScene = session.status === 'FINISHED' ? readNextScene(session.state) : readNextScene(current?.presentation);
      const view = (checked ? (value: unknown) => SessionViewSchema.parse(value) : (value: unknown) => value as SessionView)({ formatVersion: 1, sessionId: session.id, revision: session.revision, status: session.status, title: definition.title,
        stage: current && entry ? { id: current.id, nodeKey: current.nodeKey, stageKey: current.stageKey, kind: entry.stage.kind, prompt: entry.stage.prompt, translations: entry.stage.translations,
          input: entry.stage.kind === 'collect' ? publicInput(entry.stage.input, `${current.id}:${actorKey(actor.data)}`)
            : entry.stage.kind === 'route' && entry.stage.decide.method !== 'host' && entry.stage.decide.method !== 'draw' ? { kind: 'choice', layout: 'tiles', options: entry.stage.options } : null, status: current.status,
          timerMs: 'durationMs' in entry.stage && typeof entry.stage.durationMs === 'number' ? entry.stage.durationMs : null,
          ...(round ? { round } : {}), ...(cardUntil ? { roundCardUntil: cardUntil } : {}),
          ...(entry.stage.kind === 'info' && !entry.stage.newRound && entry.stage.graphic ? { roundIntro: { ...(entry.stage.graphic !== 'beams' ? { graphic: entry.stage.graphic } : {}), number: false as const, plain: true as const, ...graphicReplay(current.presentation) } } : {}),
          ...(entry.stage.kind === 'info' && entry.stage.newRound ? { roundIntro: { ...(entry.stage.newRound.style ? { style: entry.stage.newRound.style } : {}), ...(entry.stage.newRound.graphic ? { graphic: entry.stage.newRound.graphic } : {}), ...(entry.stage.newRound.parts && entry.stage.newRound.style !== 'own' ? { parts: entry.stage.newRound.parts } : {}), ...(entry.stage.newRound.backdrop && entry.stage.newRound.style === 'own' ? { backdrop: true as const } : {}), ...(entry.stage.newRound.number === false ? { number: false as const } : {}), ...(entry.stage.newRound.final ? { final: true as const } : {}), ...(entry.stage.newRound.auto ? { auto: true as const } : {}), ...graphicReplay(current.presentation) } } : {}),
          ...(entry.stage.kind === 'challenge' && entry.stage.clockStart === 'host' && entry.stage.durationMs ? { hostClock: true as const,
            ...(current.status === 'ACTIVE' && !current.deadlineAt && current.pausedRemainingMs === null && !readExplain(current.presentation) && !readForming(current.presentation) ? { clockWaitMs: entry.stage.durationMs } : {}) } : {}),
          deadlineAt: !current.revealedAt ? current.deadlineAt?.toISOString() ?? null : null, pausedRemainingMs: !current.revealedAt ? current.pausedRemainingMs : null,
          // Who answered (never what): the faces next to “7 of 9 answered”. Left out where teams answer as one.
          ...((entry.stage.kind === 'collect' || entry.stage.kind === 'vote' || entry.stage.kind === 'duel' || entry.stage.kind === 'whowrote' || entry.stage.kind === 'aboutplayer' || entry.stage.kind === 'mostlikely' || entry.stage.kind === 'minigame' || entry.stage.kind === 'route') && inRows.every(row => row.playerId) ? { answeredIds: inRows.map(row => row.playerId!) } : {}),
          // Which teams answered (never what), where a captain answers for the team: the chips on the shared screen (board QTv_team).
          ...(context?.answers === 'captain' && submissions.some(row => row.teamId) ? { answeredTeamIds: [...new Set(submissions.flatMap(row => row.teamId ? [row.teamId] : []))] } : {}),
          ...(stageEntryParts(definition, current.nodeKey, current.stageKey)),
          submittedCount: inRows.length, eligibleCount: choice ? choice.voterCount : eligible?.success ? eligible.data.playerIds.length : 0,
          // The host's judging: a challenge, or a writing, upload or drawing round with host points.
          challenge: judging(entry.stage) ? { maxAwardMilli: judging(entry.stage)!.maxAwardMilli, placesMilli: stagePlaces(entry.stage), judgedPlayerIds: judged.map(row => row.playerId), judgedTeamIds: [...new Set(judged.map(row => context?.teamOf.get(row.playerId)).filter(id => id !== undefined))], ...(criteriaView ? { criteria: criteriaView } : {}),
            ...(fullHost && judged.length ? { given: judged.map(row => ({ playerId: row.playerId, amountMilli: row.amountMilli.toString() })) } : {}) } : null,
          teams, route: choice ? { ...choice.view, ...(choice.view.method === 'draw' ? { games: routeGames(definition, current.nodeKey, choice.view.options) } : {}) } : null,
          ...(draw ? { minigameDraw: draw } : {}),
          explain: current.status === 'ACTIVE' && readExplain(current.presentation) && !(draw && !draw.drawn) ? introView(entry.stage, readExplain(current.presentation)!, definition.territory) : null,
          ...(await sceneStepView(tx, current, entry.stage)),
          youtube: entry.stage.youtube,
          mediaLayout: entry.stage.mediaLayout,
          textBoxes: entry.stage.textBoxes,
          ...(entry.stage.textBoxes?.some(box => box.source === 'places') && stageEntry ? { boxPlaceAwards: scenePlaceAwards(stageEntry) } : {}),
          slideImages: entry.stage.slideImages,
          ...(entry.stage.phone ? { phone: entry.stage.phone } : {}),
          // The intro's own look always; the results' only once they are shown (its texts may name the answer).
          ...(entry.stage.screens?.intro || (revealed && entry.stage.screens?.results) ? { screens: { ...(entry.stage.screens.intro ? { intro: entry.stage.screens.intro } : {}), ...(revealed && entry.stage.screens.results ? { results: entry.stage.screens.results } : {}) } } : {}),
          textBoxPhoneColumns: entry.stage.textBoxPhoneColumns,
          ...(entry.stage.hideChips ? { hideChips: entry.stage.hideChips } : {}),
          ...(!entry.stage.hideChips?.includes('points') && stageEntry && scoreChip(stageEntry) ? { scoreChip: scoreChip(stageEntry) } : {}),
          ...(viewer && 'phoneShows' in entry.stage && entry.stage.phoneShows ? { phoneShows: entry.stage.phoneShows } : {}),
          ...(entry.stage.kind === 'teams' && entry.stage.teamScreen ? { teamScreen: entry.stage.teamScreen } : {}),
          ...(actor.data.role === 'host' && entry.stage.hostNotes?.trim() ? { hostNotes: entry.stage.hostNotes } : {}),
          promptStyle: entry.stage.promptStyle,
          titleStyle: entry.stage.kind === 'info' ? entry.stage.titleStyle : undefined,
          promptPlacement: sharedScreen ? entry.stage.promptPlacement : undefined,
          timerPlacement: sharedScreen ? entry.stage.timerPlacement : undefined,
          chipPlacement: sharedScreen ? entry.stage.chipPlacement : undefined,
          captainsPlacement: sharedScreen ? entry.stage.captainsPlacement : undefined,
          sharedTimerStyle: sharedScreen ? entry.stage.sharedTimerStyle : undefined,
          titlePlacement: sharedScreen && entry.stage.kind === 'info' ? entry.stage.titlePlacement : undefined,
          // A zoom-out picture stays off phones until the reveal (they would see it whole): they are told it is on the screen.
          // Street view with Only the host looking around: the players watch the shared screen, their phones get the map only.
          ...(geoSettings?.street?.who === 'host' && geoSettings.shown?.street && viewer && !revealed ? { media: null }
          : entry.stage.media?.zoomOut && viewer && !revealed ? { media: null, zoomOut: { speed: (stake => stake?.kind === 'round' && stake.upTo)(pointsAtStake(entry.stage)) } } : { media: entry.stage.media ? { ...entry.stage.media, url: geoPhoto?.id === entry.stage.media.id ? `/api/rooms/${session.id}/assets/${geoPhoto.id}`
            // A Google street's still: this run's own first picture, fetched live (street-pictures.ts).
            : entry.stage.media.id === GOOGLE_STILL_MEDIA_ID ? `/api/geo/street/${current.id}/0` : sceneMediaUrl(entry.stage.media.id) } : null }),
          info: entry.stage.kind === 'info' ? { title: entry.stage.title } : null, scoreboard: entry.stage.kind === 'scoreboard' ? { show: entry.stage.show, ...(entry.stage.round ? { round: true as const } : {}) } : null,
          ...(current.status === 'ACTIVE' && session.status === 'RUNNING' && typeof (current.presentation as { drawingStartsAt?: unknown }).drawingStartsAt === 'string'
            ? { countdownUntil: (current.presentation as { drawingStartsAt: string }).drawingStartsAt } : {}),
          ballot: ballot && !fullHost && marks.hidden.length ? ballot.filter(entry => !marks.hidden.includes(entry.submissionId)) : ballot, ...(shownAnswers ? { answers: shownAnswers } : {}), ...(whoWrote ? { whoWrote } : {}), ...(aboutPlayer ? { aboutPlayer } : {}), ...(mostLikely ? { mostLikely } : {}), ...(entry.stage.kind === 'vote' ? { voteMode: entry.stage.voteMode ?? 'single', voteLimit: entry.stage.voteMode && entry.stage.voteMode !== 'single' ? entry.stage.voteLimit ?? 3 : 1 } : {}),
          ...(current.revealedAt && (current.presentation as { celebrate?: unknown } | null)?.celebrate === true ? { celebrate: true as const } : {}),
          ...(cardsView ? { resultCards: cardsView } : {}), ...(resultWinner ? { resultWinner: true } : {}), ...(marksView ? { resultMarks: marksView } : {}), minigame, duel: entry.stage.kind === 'duel' ? await duelView(tx, current, entry.stage, viewer) : null, revealAfterVote: entry.stage.kind !== 'route' && isVoteSource(definition, current.nodeKey, current.stageKey),
          ...(allStages(definition).some(({ stage }) => (stage.kind === 'whowrote' || stage.kind === 'aboutplayer') && stage.sources.some(source => source.nodeKey === current.nodeKey && source.stageKey === current.stageKey)) ? { guessAfter: true as const } : {}),
          ...(graph && current.revealedAt && sharedScreen && revealEasing !== 'instant' ? { graphPlayback: readGraphPlayback(current.presentation, current.revealedAt) } : {}),
          ...(geoSettings && current.revealedAt && sharedScreen ? { geoReveal: readGeoReveal(current.presentation, current.revealedAt) } : {}),
          ...(territory ? { territory } : {}), ...(quizBoard ? { quizBoard } : {}),
          // Between the game and its results: why it closed, and whether the result comes by itself (never for a challenge, which waits for its judges, or what the host decides).
          ...(isClosing(current) && !['info', 'scoreboard', 'answers', 'teams'].includes(entry.stage.kind) ? { closing: closingView(current, neededCount > 0 && inRows.length >= neededCount,
            typeof autoReveal === 'number' && !['challenge', 'duel'].includes(entry.stage.kind) && !hostFlips(entry.stage) && !isVoteSource(definition, current.nodeKey, current.stageKey) && (entry.stage.kind !== 'route' || choice?.view.decision) ? autoReveal : null,
            // A turn of a relay or a step of a game is not an answer yet, but somebody did play.
            { nobody: submissions.length === 0 && !['challenge', 'duel', 'route'].includes(entry.stage.kind) && await tx.submission.count({ where: { stageRunId: current.id } }) === 0,
              poll: entry.stage.kind === 'collect' && entry.stage.input.kind === 'choice' && entry.stage.scoring.kind !== 'correct-choice' }) } : {}),
          revealed, reveal: revealed ? { answer: shownAnswer, awards: awards.map(row => ({ playerId: row.recipientPlayerId!, amountMilli: (row._sum.amountMilli ?? 0n).toString() })),
            teamAwards: teamAwards.map(row => ({ teamId: row.recipientTeamId!, amountMilli: (row._sum.amountMilli ?? 0n).toString() })),
            ...(current.revealedAt ? { at: current.revealedAt.toISOString() } : {}),
            ...(checkable(entry.stage) ? { verdicts: await publicVerdicts(tx, session.id, current.id), ...(actor.data.role === 'host' && !actor.data.actingPlayerId ? { answers: await hostAnswers(tx, session.id, current.id, entry.stage) } : {}) } : {}) } : null } : null,
        serverTime: clock().toISOString(),
        ownSubmission: own && ownValue ? { id: own.id, value: ownValue } : null,
        ...(ownBest !== null ? { ownBest } : {}),
        standings: totals.filter(row => row.recipientPlayerId !== null).map(row => ({ playerId: row.recipientPlayerId!, amountMilli: (row._sum.amountMilli ?? 0n).toString() })),
        ...(lastAwards.length ? { lastAwards: lastAwards.map(row => ({ playerId: row.recipientPlayerId!, amountMilli: (row._sum.amountMilli ?? 0n).toString() })) } : {}),
        teamStandings: await alike('teamStandings', () => teamStandings(tx, session.id, playerTotals)),
        presentation: viewPresentation(definition.presentation, entry?.stage.presentation),
        ...(shownNextScene ? { nextScene: shownNextScene } : {}),
        wheel: await wheelView(tx, session.id, definition, current, actor.data.role === 'host'),
        ...(definition.phoneEffects ? { phoneEffects: true } : {}),
        ...(definition.phoneQuestion ? { phoneQuestion: true } : {}),
        ...(definition.breakPicture ? { breakPicture: definition.breakPicture } : {}),
        ...(session.status === 'LOBBY' && photos ? { geoPhotos: lobbyPhotos(roomPhotos(session.state), viewer, photos.max, session.id) } : {}),
        party: { reactions: definition.ownReactions ?? [], sounds: definition.soundboard ?? DEFAULT_SOUNDBOARD },
        music: await (async () => {
          // The host's mix for this scene in this room (the mixer) plays instead of the game's own.
          const roomMix = current ? roomSceneMix(session.state, current) : undefined;
          // The end screen's own music (FinaleMusicSchema) once the game has finished.
          const ending = session.status === 'FINISHED' ? finaleSceneMusic(definition.finale?.music) : undefined;
          const scene = ending ? { music: ending } : current && entry ? (roomMix ? { ...entry.stage, music: roomMix } : entry.stage) : null;
          const folders = await cueFolders(tx, session.state, scene, definition);
          const music = musicView(definition, scene, await songInfo(tx, definition, scene), folders, current?.id, session.id);
          return music && roomMix ? { ...music, scene: { ...music.scene, roomMix: true as const } } : music;
        })(),
        awards: session.status === 'FINISHED' ? await sharedFinaleSlides(tx, session.id, session.revision, definition) : null,
        ...(session.status === 'FINISHED' && definition.finale && (definition.finale.title || definition.finale.confetti === false || definition.finale.picture || definition.finale.dip === false)
          ? { finaleLook: { ...(definition.finale.title ? { title: definition.finale.title } : {}), ...(definition.finale.confetti === false ? { confetti: false as const } : {}),
            ...(definition.finale.picture ? { picture: definition.finale.picture } : {}), ...(definition.finale.dip === false ? { dip: false as const } : {}) } } : {}),
      });
      // Placeholders ({player}, {team}, {me}…) filled in, as picked when the scene opened.
      const names = () => alike('names', () => tx.sessionPlayer.findMany({ where: { sessionId: session.id }, select: { id: true, displayName: true } }));
      return current ? filledView(view, await viewFill(tx, current, view, viewer, async playerId => (await names()).find(row => row.id === playerId)?.displayName)) : view;
    }, { isolationLevel: 'RepeatableRead', maxWait: 2000, timeout: 5000 });
  } catch (error) { throw error instanceof GameError ? error : new GameError('GAME_UNAVAILABLE', { cause: error }); }
}

type SongInfo = Map<string, { title: string; credit: string | null }>;
/** Titles and credits of the songs the room may play now, from the library (removed songs are left out). */
async function songInfo(tx: { gameMedia: { findMany: (args: { where: { id: { in: string[] }; removedAt: null }; select: { id: true; name: true; credit: true } }) => Promise<{ id: string; name: string; credit: string | null }[]> } },
  definition: { music?: { tracks: { id: string }[] } | undefined }, stage: { music?: SceneMusic | undefined } | null): Promise<SongInfo> {
  const ids = [...(definition.music?.tracks ?? []).map(track => track.id), ...(stage?.music ? sceneMusicMedia(stage.music) : [])];
  if (!ids.length) return new Map();
  const rows = await tx.gameMedia.findMany({ where: { id: { in: [...new Set(ids)] }, removedAt: null }, select: { id: true, name: true, credit: true } });
  return new Map(rows.map(row => [row.id, { title: row.name.replace(/\.(mp3|m4a|ogg|wav|flac)$/i, ''), credit: row.credit }]));
}
type FolderSongs = Record<string, { id: string; url: string; title: string; credit: string | null }[]>;
/**
 * The songs of each library folder the room picks from at random (a sound set): the moment sounds, the scene's song and
 * its clips, its sound clips and the game playlist's entries.
 */
async function cueFolders(tx: Transaction, roomState: unknown, stage: { music?: SceneMusic | undefined } | null, definition: { music?: GameMusic | undefined } = {}): Promise<FolderSongs> {
  const room = z.object({ eventCues: EventCueSettingsSchema }).partial().safeParse(roomState);
  const choices = [...Object.values(room.success ? room.data.eventCues ?? {} : {}), ...Object.values(stage?.music?.cues ?? {})];
  const music = stage?.music;
  const names = [...new Set([...choices.flatMap(choice => typeof choice === 'object' && choice.kind === 'folder' ? [choice.folder] : []),
    ...(music?.mode === 'play' && music.folder ? [music.folder] : []),
    ...(music?.mode === 'play' ? music.sequence ?? [] : []).flatMap(entry => entry.folder ? [entry.folder] : []),
    ...(music?.sounds ?? []).flatMap(track => track.clips.flatMap(clip => clip.folder ? [clip.folder] : [])),
    ...(definition.music?.tracks ?? []).flatMap(track => track.folder ? [track.folder] : [])])];
  if (!names.length) return {};
  const rows = await tx.gameMedia.findMany({ where: { folder: { in: names }, kind: 'AUDIO', removedAt: null },
    select: { id: true, name: true, credit: true, folder: true }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], take: 600 });
  const folders: FolderSongs = {};
  for (const row of rows) {
    const list = folders[row.folder!] ??= [];
    if (list.length < 200) list.push({ id: row.id, url: sceneMediaUrl(row.id), title: row.name.replace(/\.(mp3|m4a|ogg|wav|flac)$/i, ''), credit: row.credit });
  }
  return folders;
}
/** The same pick on every screen and after a refresh: one of `count`, from the scene run's id. */
export function runPick(runId: string, count: number) {
  let hash = 0; for (const char of runId) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash % count;
}
/** What the end screen does with the music, as a scene's music (left out: the playlist keeps playing). */
export function finaleSceneMusic(music: FinaleMusic | undefined): SceneMusic | undefined {
  if (!music) return undefined;
  return typeof music === 'string' ? { mode: music } : { mode: 'play', track: music };
}
/**
 * The room's music: the game's playlist and what the scene on screen does with it (contracts/media.ts).
 * Null when nothing would ever play: no playlist and no song of the scene's own.
 */
export function musicView(definition: { music?: GameMusic | undefined }, stage: { music?: SceneMusic | undefined; media?: SceneMedia | undefined; youtube?: YouTubeClip | undefined } | null, songs: SongInfo,
  folders: FolderSongs = {}, runId?: string, roomId?: string): PublicMusic | null {
  const song = (id: string) => { const info = songs.get(id); return info ? { id, url: sceneMediaUrl(id), title: info.title, credit: info.credit } : null; };
  // A clip from a sound set plays one of its folder's songs (seeded, so every screen plays the same); an empty or unknown
  // folder plays the clip's own song. The folder stays on the clip, so the host's mixer keeps the set.
  const source = (item: { id: string; folder?: string | undefined }, seed: string) => {
    const set = item.folder ? folders[item.folder] ?? [] : [];
    const picked = set.length ? set[runPick(seed, set.length)]! : song(item.id);
    return picked && item.folder ? { ...picked, folder: item.folder } : picked;
  };
  // The playlist runs across scenes: its picks are made once for the room.
  const playlist = (definition.music?.tracks ?? []).flatMap((track, index) => {
    const entry = source(track, `${roomId ?? ''}:playlist:${index}`);
    return entry ? [{ ...entry, timelineStart: track.timelineStart, lane: track.lane, ...(track.gapBefore ? { gapBefore: track.gapBefore } : {}), ...(track.clip ? { clip: track.clip } : {}) }] : [];
  });
  const music = stage?.music ?? { mode: 'keep' as const };
  // A scene song from a folder: one of its songs, the same for the whole scene run.
  const set = music.mode === 'play' && music.folder ? folders[music.folder] ?? [] : [];
  const own = set.length ? set[runPick(runId ?? '', set.length)]! : music.mode === 'play' ? song(music.track.id) : null;
  // Sound tracks: each clip whose sound is still in the library.
  const sounds = (music.sounds ?? []).flatMap(track => {
    const clips = track.clips.flatMap((clip, index) => { const sound = source(clip, `${runId ?? ''}:sound:${track.name}:${index}`); return sound ? [{ ...sound, at: clip.at, ...(clip.clip ? { clip: clip.clip } : {}) }] : []; });
    return clips.length ? [{ ...track, clips }] : [];
  });
  const cues = music.cues && Object.keys(music.cues).length ? music.cues : undefined;
  const hasFolders = Object.keys(folders).length > 0;
  if (!playlist.length && !own && !sounds.length && !cues && !hasFolders) return null;
  return { playlist, scene: { mode: music.mode === 'play' && !own ? 'keep' : music.mode, track: own,
    ...('mix' in music && music.mix ? { mix: music.mix } : {}), ...(music.mode === 'play' && own && music.timing ? { timing: music.timing } : {}),
    ...(music.mode === 'play' && own && music.sequence ? { sequence: music.sequence.flatMap((entry, index) => {
      const picked = source(entry, `${runId ?? ''}:sequence:${index}`);
      return picked ? [{ ...picked, timelineStart: entry.timelineStart, lane: entry.lane, gapBefore: entry.gapBefore, clip: entry.clip }] : [];
    }) } : {}),
    ...(music.mode === 'play' && own && music.folder ? { folder: music.folder } : {}),
    ...(music.mode === 'play' && own && music.clip ? { clip: music.clip } : {}),
    ...(music.mode === 'play' && own && music.crossfade ? { crossfade: true } : {}), ...(sounds.length ? { sounds } : {}), ...(cues ? { cues } : {}) },
    duck: Boolean(stage?.youtube) || stage?.media?.kind === 'video' || stage?.media?.kind === 'audio',
    ...(hasFolders ? { folders } : {}),
    ...(definition.music?.shuffle ? { shuffle: true } : {}), ...(definition.music?.fade ? { fade: true } : {}) };
}

/**
 * The step before the scene or after its reveal that is on screen: the scene's steps on both sides, its settings, and after
 * the reveal what the scene gave each player (with how long their answer took) and each team.
 */
async function sceneStepView(tx: Transaction, run: { id: string; presentation: unknown; revealedAt: Date | null; openedAt: Date }, stage: StageDefinition) {
  const before = beforeSteps(stage.before); const after = afterSteps(stage.after);
  // How it works alone counts too (owner, 16 Dec 2026: the host's roadmap was missing on a scene with only How it works).
  const sceneSteps = before.length || after.length || explainsFirst(stage) ? { sceneSteps: { before: [...before, ...(explainsFirst(stage) ? ['explain' as const] : [])], after } } : {};
  const step = readStep(run.presentation); const name = step ? stepsOf(stage, step.side)[step.index] : undefined;
  if (!step || !name || (step.side === 'after' && !run.revealedAt)) return sceneSteps;
  const title = stepSettings(stage.before?.title); const right = stepSettings(stage.after?.right);
  // The author's own slides can be there more than once: the one shown is counted among them.
  const slide = stepsOf(stage, step.side).slice(0, step.index).filter(entry => entry === 'custom').length;
  const custom = name === 'custom' ? stepSettings(customSlides(step.side === 'before' ? stage.before?.custom : stage.after?.custom)[slide]) : {};
  // Every other step's own heading, line, text boxes and pictures (StepOwnSchema); Who got it right keeps them with its settings.
  const ownValue = name === 'title' || name === 'custom' || name === 'right' || name === 'territory' ? undefined : (step.side === 'before' ? stage.before : stage.after)?.[name as 'scores'];
  // When the leader shows (`when`) stays here: the step is there or it is passed over (leader.ts).
  const { when: _when, ...own } = stepSettings(ownValue) as LeaderStep;
  const settings = { ...(name === 'title' && Object.keys(title).length ? { title } : {}), ...(name === 'right' && Object.keys(right).length ? { right } : {}),
    ...(name === 'custom' ? { custom } : {}), ...(Object.keys(own).length ? { own } : {}), ...(stage.durationMs ? { timed: true as const } : {}), index: step.index };
  if (step.side === 'before') return { ...sceneSteps, step: { side: step.side, name: name as never, ...settings } };
  const sum = (row: { _sum: { amountMilli: bigint | null } }) => row._sum.amountMilli ?? 0n;
  const most = <T extends { amountMilli: bigint }>(a: T, b: T) => (b.amountMilli > a.amountMilli ? 1 : b.amountMilli < a.amountMilli ? -1 : 0);
  const [players, teams, answers] = await Promise.all([
    tx.scoreEntry.groupBy({ by: ['recipientPlayerId'], where: { stageRunId: run.id, recipientPlayerId: { not: null } }, _sum: { amountMilli: true }, orderBy: { recipientPlayerId: 'asc' } }),
    tx.scoreEntry.groupBy({ by: ['recipientTeamId'], where: { stageRunId: run.id, recipientTeamId: { not: null } }, _sum: { amountMilli: true }, orderBy: { recipientTeamId: 'asc' } }),
    tx.submission.findMany({ where: { stageRunId: run.id, slotKey: 'answer', playerId: { not: null } }, select: { playerId: true, receivedAt: true } }),
  ]);
  // An answer's time counts from when the round started (after its steps, explanation and Get ready), never below 0.
  const shown = run.presentation as { roundStartedAt?: unknown; drawingStartsAt?: unknown } | null;
  const from = Math.max(run.openedAt.getTime(), ...[shown?.roundStartedAt, shown?.drawingStartsAt].flatMap(at => typeof at === 'string' && Number.isFinite(Date.parse(at)) ? [Date.parse(at)] : []));
  const took = new Map(answers.map(row => [row.playerId!, Math.max(0, row.receivedAt.getTime() - from)]));
  const given = players.map(row => ({ playerId: row.recipientPlayerId!, amountMilli: sum(row) })).filter(row => row.amountMilli !== 0n).sort(most)
    .map(row => ({ playerId: row.playerId, amountMilli: row.amountMilli.toString(), ...(took.has(row.playerId) ? { ms: took.get(row.playerId)! } : {}) }));
  const teamAwards = teams.map(row => ({ teamId: row.recipientTeamId!, amountMilli: sum(row) })).sort(most).map(row => ({ teamId: row.teamId, amountMilli: row.amountMilli.toString() }));
  return { ...sceneSteps, step: { side: step.side, name: name as never, ...settings, awards: given, ...(teamAwards.length ? { teamAwards } : {}) } };
}

/** How many times the host replayed the round graphic's entrance (stage.replayGraphic), for every screen to play it again. */
function graphicReplay(presentation: unknown): { replay?: number } {
  const count = (presentation as { graphicReplay?: unknown } | null)?.graphicReplay;
  return typeof count === 'number' && Number.isInteger(count) && count >= 1 && count <= 999 ? { replay: count } : {};
}

/** What the maker sent with a picture, video or drawing (page 41): their caption and a video's length, when there are. */
function madeWith(stored: unknown): { caption?: string; durationMs?: number } {
  const value = SubmissionValueSchema.safeParse(stored);
  if (!value.success || (value.data.kind !== 'media' && value.data.kind !== 'drawing')) return {};
  return { ...(value.data.caption ? { caption: value.data.caption } : {}), ...(value.data.kind === 'media' && value.data.durationMs ? { durationMs: value.data.durationMs } : {}) };
}
