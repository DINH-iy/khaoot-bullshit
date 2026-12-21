import { Fragment, type ReactNode, type Ref, type RefObject } from 'react';
import type { RoomSnapshot, ScoreChip, SceneChip } from '@party/contracts';
import { Icon } from '../presentation/icons.js';
import { useLook, useText } from '../presentation/look.js';
import { Avatar } from '../players/avatar.js';
import { answeredSeats } from '../ui/growing-lists.js';
import { translate, type TextKeyOf } from '../i18n/texts.js';
import { formatPoints } from './results.js';
import { ENDING_MS, formatRemaining, StageTimer, useTimerTotal } from './stage-timer.js';
import './question-stage.css';

const r = (key: TextKeyOf<'room'>, values?: Record<string, string | number>) => translate('room', key, values);
type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Player = RoomSnapshot['players'][number];

/**
 * A question round on the redesign's boards (canvas page 17): rounds that collect an answer, until the answer is shown.
 * Phones get one quiet line with a time bar instead of the room bar; the shared screen a chip, who answered and the clock.
 */
export const isQuestionStage = (stage: Stage | null | undefined, showingScene: boolean): stage is Stage =>
  Boolean(stage && (((stage.kind === 'collect' || stage.kind === 'route') && stage.input) || (stage.kind === 'vote' && stage.ballot?.length) || bettingDuel(stage) || (stage.kind === 'challenge' && (stage.status === 'ACTIVE' || stage.status === 'CLOSED'))) && showingScene && !stage.revealed && stage.status !== 'VOID');

/** A team round where each team's captain answers for the team (boards QPhone_captain, QPhone_member*, QTv_team). */
export const captainRound = (stage: Stage) => Boolean(stage.teams && !stage.teams.forming && stage.teams.answers === 'captain');

/** A duel while bets are open (boards SPhone_duel, SPhone_duelist, STv_duel); pool and the games themselves keep their own screens. */
export const bettingDuel = (stage: Stage) => Boolean(stage.kind === 'duel' && stage.duel?.duelistIds && !stage.duel.winnerId && !stage.duel.tie && stage.status === 'ACTIVE' && !stage.duel.practicePlayerId
  && stage.duel.pick !== 'teams' && !(stage.duel.contest.kind === 'game' && stage.duel.contest.game === 'eight-ball'));

/** The count in the head: “7 of 9 answered”, “6 of 9 voted”, or for a duel “8 bets placed”. */
export function progressText(stage: Stage, t: ReturnType<typeof useText>): string {
  if (captainRound(stage)) return translate('social', 'teamsAnswered', { count: stage.submittedCount, total: stage.teams!.teams.length });
  if (stage.kind === 'duel') return translate('social', stage.submittedCount === 1 ? 'betPlacedOne' : 'betsPlaced', { count: stage.submittedCount });
  return t(progressKey(stage), { count: stage.submittedCount, total: stage.eligibleCount });
}

/** How many are in: “answered”, or for a vote “voted” (board STv_vote). */
export const progressKey = (stage: Stage) => stage.kind === 'vote' || stage.kind === 'route' ? 'progress.voted' as const : 'progress.answered' as const;

/**
 * A slide the author laid out by hand (placed question, clock, answers, pictures or text boxes) keeps its own
 * arrangement on the shared screen: the board layout is only for scenes left on the standard layout.
 */
export const isAuthoredSlide = (stage: Stage): boolean => Boolean(stage.promptPlacement || stage.timerPlacement || stage.slideImages?.length || stage.textBoxes?.length
  || (stage.input?.kind === 'choice' && stage.input.options.some(option => option.placement)));

/**
 * The line over a round: “Question 4 of 8 · <game>” inside a scene with several parts, else the kind of round (for
 * rounds that are not a plain question) and the game's title. Flows branch, so there is no question number for the game.
 */
/** The round's label. Once the game has rounds, the round (Round 2 · Music) takes the game title's place, or leads the label. */
export function questionLabel(stage: Stage, title: string): string {
  const round = roundText(stage);
  const label = kindLabel(stage, round ?? title);
  return round && !label.includes(round) ? `${round} · ${label}` : label;
}
/** The round this scene is in (Round 2 · Music), or null when the game has no rounds or the Round scene hides its chip. */
export function roundText(stage: Pick<Stage, 'round'> | null | undefined): string | null {
  const round = stage?.round;
  return round && round.chip !== false ? `${round.final ? r('finalRoundShort') : r('roundN', { number: round.number })}${round.name ? ` · ${round.name}` : ''}` : null;
}
/** A chip's text led by the round it is in, so every scene shows where the game is (Round 2 · Music · Scores). */
export function withRound(stage: Pick<Stage, 'round'> | null | undefined, label: string): string {
  const round = roundText(stage);
  return round && !label.includes(round) ? `${round} · ${label}` : label;
}
function kindLabel(stage: Stage, title: string): string {
  const kind = stage.input?.kind;
  if (stage.kind === 'duel') return `${translate('social', 'duelRound')} · ${stage.prompt}`;
  if (stage.kind === 'challenge') return translate('social', 'challengeRound');
  if (stage.kind === 'minigame') return `${translate('social', 'minigameRound')} · ${stage.prompt}`;
  const zoom = Boolean(stage.zoomOut || stage.media?.zoomOut);
  const lead = zoom ? translate('media-stage', 'zoomRound') : stage.part ? r('questionOf', stage.part) : stage.kind === 'vote' ? translate('social', 'voteRound') : stage.kind === 'route' ? translate('social', 'routeRound') : kind === 'text' ? r('writingRound') : kind === 'order' ? r('orderRound') : kind === 'number' ? translate('question', 'numberRound')
    : kind === 'drawing' ? r('drawingRound') : kind === 'media' ? r('pictureRound') : '';
  return lead ? `${lead} · ${title}` : title;
}

/** The time as the head says it, and how much of the bar is left (null: this round has no clock). */
function useClock(stage: Stage, remaining: number | null) {
  const t = useText(); const total = useTimerTotal(stage, remaining);
  const paused = stage.pausedRemainingMs !== null; const closed = stage.status !== 'ACTIVE';
  // Closed: “Time is up” where the round had a clock (a round without one just closes).
  if (closed) return stage.timerMs ? { text: t('timer.up'), share: 0, state: 'up' as const } : null;
  if (remaining === null) return null;
  const time = formatRemaining(remaining); const up = remaining === 0 && !paused;
  return { text: paused ? t('timer.paused', { time }) : up ? t('timer.up') : t('timer.left', { time }), share: Math.max(0, Math.min(1, remaining / total)),
    state: up ? 'up' as const : paused ? 'paused' as const : remaining <= ENDING_MS ? 'ending' as const : 'running' as const };
}

/** Phone: one quiet line (what this is, the time) over a thin time bar (boards QPhone_*). */
export function QuestionHead({ stage, title, remaining, timerRef, team, tools, onAbout }: {
  stage: Stage; title: string; remaining: number | null; timerRef: RefObject<HTMLDivElement | null>; team?: { name: string; color: string; captain: boolean } | undefined; tools?: ReactNode; onAbout?: () => void;
}) {
  const clock = useClock(stage, remaining); const { theme } = useLook(); const t = useText();
  // A style whose timer is a clock face (instead of the numbers) keeps that clock on the phone.
  const ownFace = theme.timerStyle === 'clock' && stage.status === 'ACTIVE';
  // Read out, not shown: once the round is closed, how many answered and that answers are locked (while it is open the saved bar has the count).
  const progress = stage.status === 'CLOSED' && stage.eligibleCount > 0 ? `${progressText(stage, t)} · ${t('progress.locked')}` : '';
  return <div className="q-head" role="group" aria-label={r('thisRound')}>
    <div className="q-head-line">
      <p className="q-head-label">{team && <span className="q-head-team" style={{ background: team.color }} title={r('yourTeam', { team: team.name })}>
        <span className="visually-hidden">{r('yourTeamHidden')}{team.name}{team.captain ? ` · ${r('youCaptain')}` : ''}</span></span>}
        {/* Tap the round's name: About this round (board Rm_about). */}
        {onAbout ? <button type="button" className="q-head-about" aria-haspopup="dialog" aria-label={`${questionLabel(stage, title)} · ${r('aboutRound')}`} onClick={onAbout}>{questionLabel(stage, title)}</button> : questionLabel(stage, title)}</p>
      {!clock && !ownFace && stage.kind === 'challenge' && <p className="q-head-time">{translate('social', 'noTimer')}</p>}
      {ownFace ? <div ref={timerRef} className="q-head-time chip-timer"><StageTimer stage={stage} remaining={remaining} /></div>
        : clock && <div ref={timerRef} className={`q-head-time chip-timer is-${clock.state}`}>{stage.status === 'ACTIVE' ? <span role="timer" aria-label={translate('room-extras', 'timeLeft')}>{clock.text}</span> : <span>{clock.text}</span>}
          <span className="visually-hidden" role="status">{clock.state === 'up' ? translate('room-extras', 'timeUp') : ''}</span></div>}
      {tools}
    </div>
    {progress && <p className="visually-hidden q-head-progress">{progress}</p>}
    {clock && <span className={`q-head-bar is-${clock.state}`} role="progressbar" aria-label={translate('room-extras', 'timeLeft')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(clock.share * 100)}>
      <span style={{ width: `${clock.share * 100}%` }} /></span>}
  </div>;
}

/** Phone: the answer is in (boards QPhone_tilesSaved, QPhone_textSaved). The game's own words on top, who else is in under them. */
export function SavedBar({ title, sub, barRef }: { title: string; sub: string; barRef?: Ref<HTMLDivElement> }) {
  return <div ref={barRef} role="status" className="answer-in q-saved">
    <span className="q-saved-icon" aria-hidden="true"><Icon name="check" size={18} /></span>
    <span className="q-saved-text"><strong>{title}</strong>{sub && <small>{sub}</small>}</span>
  </div>;
}

/**
 * Your answer is in, as a screen of its own (owner, 16 Dec 2026: not just a line of text): a big tick in a tile, the title
 * and how many have answered, in the style of the phone's “Eyes on the screen” (board MPhone_zoom). For every round that
 * does not keep your answer on the phone (a drawing sent, an order, a vote).
 */
export function AnswerInScreen({ title, sub, barRef }: { title: string; sub: string; barRef?: Ref<HTMLDivElement> }) {
  return <div ref={barRef} role="status" className="answer-in media-eyes answer-in-screen">
    <span className="media-eyes-tile" aria-hidden="true"><Icon name="check" size={56} /></span>
    <p className="media-eyes-title">{title}</p>
    {sub && <p className="media-eyes-text">{sub}</p>}
  </div>;
}

/** Shared screen: the clock as a ring with the seconds inside (board QTv_*), when the game's style has a ring; any other timer style keeps its own face. */
function ScreenClock({ stage, remaining, timerRef }: { stage: Stage; remaining: number | null; timerRef: RefObject<HTMLDivElement | null> }) {
  const { theme } = useLook(); const clock = useClock(stage, remaining); const t = useText();
  const ring = (stage.sharedTimerStyle ?? theme.timerStyle) === 'ring';
  if (!ring) return <div ref={timerRef} className="q-screen-timer">{stage.status === 'ACTIVE' && <StageTimer stage={stage} remaining={remaining} />}</div>;
  if (!clock || stage.status !== 'ACTIVE' || remaining === null) return <div ref={timerRef} className="q-screen-timer" />;
  const turn = theme.timerTurn === 'counterclockwise' ? 'from 0deg' : `from ${360 - clock.share * 360}deg`;
  return <div ref={timerRef} className={`q-screen-timer q-ring is-${clock.state}`} style={{ '--q-share': `${clock.share * 100}%`, '--q-from': turn } as React.CSSProperties}>
    <span className="q-ring-face" aria-hidden="true">{theme.timerShowNumbers === false ? '' : Math.ceil(remaining / 1000)}</span>
    <span className="visually-hidden" role="timer" aria-label={translate('room-extras', 'timeLeft')}>{clock.text}</span>
    <span className="visually-hidden" role="status">{clock.state === 'up' ? t('timer.up') : ''}</span>
  </div>;
}

/** Shared screen: the chip that says what this is, the faces of who answered with the count, and the clock (boards QTv_*). */
export function ScreenHead({ stage, title, players, remaining, timerRef, placedTimer, counter }: {
  stage: Stage; title: string; players: readonly Player[]; remaining: number | null; timerRef: RefObject<HTMLDivElement | null>; placedTimer: boolean;
  /** “Question 4 of 12”, when the game shows it (owner, 15 Dec 2026): next to the chip, with a short bar of how far the game is. */
  counter?: { number: number; count?: number | undefined } | undefined;
}) {
  const t = useText();
  const faces = (stage.answeredIds ?? []).flatMap(id => { const player = players.find(entry => entry.id === id); return player ? [player] : []; }).slice(-FACES);
  const line = `${progressText(stage, t)}${stage.status === 'CLOSED' ? ` · ${t('progress.locked')}` : ''}`;
  return <div className="q-screen-head">
    {hidesChip(stage, 'label') && (!counter || hidesChip(stage, 'count')) ? <span />
      : counter && !hidesChip(stage, 'count') ? <div className="q-screen-chips">{!hidesChip(stage, 'label') && <p className="q-screen-chip" data-chip="label">{questionLabel(stage, title)}</p>}
      <p className="q-screen-chip q-count" data-chip="count"><span className="visually-hidden">{counter.count ? r('questionCountOf', { number: counter.number, count: counter.count }) : r('questionN', { number: counter.number })}</span>
        <span aria-hidden="true">{counter.count ? `${counter.number} / ${counter.count}` : counter.number}</span>
        {counter.count && <span className="q-count-bar" aria-hidden="true"><span style={{ width: `${Math.min(100, counter.number / counter.count * 100)}%` }} /></span>}</p></div>
      : <p className="q-screen-chip" data-chip="label">{questionLabel(stage, title)}</p>}
    {captainRound(stage) && stage.kind !== 'challenge' ? <div className="q-screen-answered q-team-chips">{!hidesChip(stage, 'teams') && <ul data-chip="teams" data-two-lines={twoLines(stage.teams!.teams.length) || undefined} aria-label={translate('social', 'teamsAnswered', { count: stage.submittedCount, total: stage.teams!.teams.length })}>
        {stage.teams!.teams.map((team, at) => { const done = Boolean(team.teamId && stage.answeredTeamIds?.includes(team.teamId));
          return <Fragment key={team.index}>{lineBreakBefore(at, stage.teams!.teams.length)}<li data-done={done || undefined} style={{ '--team': team.color } as React.CSSProperties}><TeamBadge team={team} /><span>{team.name}</span>
            {done ? <Icon name="check" size={14} /> : <span aria-hidden="true">…</span>}<span className="visually-hidden">{done ? ` · ${r('answeredOne')}` : ''}</span></li></Fragment>; })}</ul>}
      <p className="progress-line" aria-hidden={!hidesChip(stage, 'teams') || undefined}>{line}</p></div>
    // Any other team round: the teams as chips in the head line (board QTv_team), never as boxes over the scene.
    : stage.teams && !stage.teams.forming ? <div className="q-screen-answered q-team-chips">{!hidesChip(stage, 'teams') && <TeamChips teams={stage.teams.teams} chip />}
      {stage.kind !== 'challenge' && <p className="progress-line">{line}</p>}</div>
    : stage.kind === 'challenge' ? <span />
    : <div className="q-screen-answered">{faces.length > 0 && <span className="q-screen-faces" aria-hidden="true">{faces.map(player => <Avatar key={player.id} look={player.look} size={34} />)}</span>}
      <p className="progress-line">{line}</p></div>}
    {/* A challenge clock the host starts is the big clock under the challenge, not this one. */}
    {placedTimer || stage.hostClock ? <span className="q-screen-timer" /> : <ScreenClock stage={stage} remaining={remaining} timerRef={timerRef} />}
  </div>;
}
/** The newest faces next to the count: more would push the line off its row. */
const FACES = 9;

/**
 * Shared screen, rounds without answers to show (writing, drawing, uploads): a seat per player that fills when their
 * answer is in (boards QTv_text, QTv_drawing, QTv_drawing40: 18 seats, past that 17 and “+N more”).
 */
export function AnsweredSeats({ stage, players: everyone, hint }: { stage: Stage; players: readonly Player[]; hint: string }) {
  // Only captains answer in a captain round: a seat per captain, filled when their team's answer is in.
  const teams = captainRound(stage) ? stage.teams!.teams.filter(team => team.captainId) : null;
  if (!stage.answeredIds && !teams) return <p className="q-seats-hint">{hint}</p>;
  const players = teams ? everyone.filter(player => teams.some(team => team.captainId === player.id)) : everyone;
  const answeredIds = teams ? teams.filter(team => team.teamId && stage.answeredTeamIds?.includes(team.teamId)).map(team => team.captainId!) : stage.answeredIds!;
  const done = new Set(answeredIds); const { shown, more } = answeredSeats(players.length);
  // Those who answered first, in the order their answers came in; then who is still busy.
  const order = [...answeredIds.flatMap(id => players.filter(player => player.id === id)), ...players.filter(player => !done.has(player.id))];
  return <><ul className="q-seats" data-many={players.length > 9 || undefined} aria-label={r('whoAnswered')} style={{ '--q-cols': Math.max(1, Math.min(9, shown + (more > 0 ? 1 : 0))) } as React.CSSProperties}>
    {order.slice(0, shown).map(player => <li key={player.id} data-done={done.has(player.id) || undefined}>
      <span className="q-seat">{done.has(player.id) ? <><Avatar look={player.look} size={84} /><span className="q-seat-tick" aria-hidden="true"><Icon name="check" size={16} /></span></> : <span aria-hidden="true">…</span>}</span>
      <span className="q-seat-name">{player.displayName}<span className="visually-hidden">{done.has(player.id) ? ` · ${r('answeredOne')}` : ''}</span></span></li>)}
    {more > 0 && <li data-done><span className="q-seat q-seat-more">+{more}</span><span className="q-seat-name">{r('moreSeats', { count: more })}</span></li>}
  </ul><p className="q-seats-hint">{hint}</p></>;
}

/**
 * The shared screen's challenge, under the author's text (owner, 13 Dec 2026: no big icon): slim chips with the points
 * and that the host judges. The editor's canvas draws the same strip.
 */
// The categories shown on screen; more than this (a game may have up to 50) end in “+N more”.
const SHOWN_CRITERIA = 6;
export function ChallengeStrip({ chip, criteria, judges = true }: { chip: ScoreChip | undefined; criteria?: readonly { key: string; name: string; awardMilli: string }[] | undefined; judges?: boolean }) {
  // Judging categories (owner, 13 Dec 2026): each with its points instead of “Up to … points”, so the room knows what counts.
  return <ul className="q-challenge-strip" aria-label={criteria?.length ? translate('play', 'criteria') : undefined}>
    {criteria?.length ? <>{criteria.slice(0, SHOWN_CRITERIA).map(criterion => <li key={criterion.key} className="q-criterion">{translate('play', 'criterionPoints', { name: criterion.name, points: formatPoints(criterion.awardMilli) })}</li>)}
      {criteria.length > SHOWN_CRITERIA && <li className="q-criterion">+{translate('room', 'moreSeats', { count: criteria.length - SHOWN_CRITERIA })}</li>}</>
      : chip && <li data-chip="points">{scoreChipText(chip)}</li>}
    {judges && <li data-chip="judges">{translate('social', 'hostJudges')}</li>}</ul>;
}

// A place list on a chip: the first three, then “…”.
const placeList = (amounts: readonly string[]) => `${amounts.slice(0, 3).map(formatPoints).join(' · ')}${amounts.length > 3 ? ' · …' : ''}`;
/** How a scene scores, in words (owner, 15 Dec 2026: a chip on every scoring scene, in place of “Up to 3 points”). */
export function scoreChipText(chip: ScoreChip): string {
  const s = (key: TextKeyOf<'social'>, values: Record<string, string | number>) => translate('social', key, values);
  if (chip.kind === 'upTo') return s('upToPoints', { points: formatPoints(chip.milli) });
  if (chip.kind === 'places') return s('scorePlaces', { list: placeList(chip.amounts) });
  if (chip.kind === 'perVote') return `${s('scorePerVote', { points: formatPoints(chip.milli) })}${chip.bonus ? ` · ${s('scoreMostVotes', { list: placeList(chip.bonus) })}` : ''}`;
  return `${s('scoreRight', { points: formatPoints(chip.milli) })}${chip.fastest ? ` · ${s('scoreFastest', { list: placeList(chip.fastest) })}` : ''}`;
}
/** The score chip under a question's answers on the shared screen (the editor's canvas draws the same). */
export function ScoreChips({ chip }: { chip: ScoreChip | undefined }) {
  return chip ? <ul className="q-challenge-strip q-score-strip"><li>{scoreChipText(chip)}</li></ul> : null;
}
/** Whether a scene hides one of its chips (its Chips tab). */
export const hidesChip = (stage: { hideChips?: readonly SceneChip[] | undefined } | null | undefined, chip: SceneChip) => Boolean(stage?.hideChips?.includes(chip));

/** A challenge done in the room (boards SPhone_challenge, STv_challenge): nothing to tap; the host judges. */
export function ChallengeCard({ stage, screen }: { stage: Stage; screen: boolean }) {
  const points = stage.challenge && stage.challenge.maxAwardMilli !== '0' ? formatPoints(stage.challenge.maxAwardMilli) : null;
  const s = (key: TextKeyOf<'social'>, values?: Record<string, string | number>) => translate('social', key, values);
  return screen ? <ChallengeStrip chip={stage.scoreChip} criteria={stage.revealed ? undefined : stage.challenge?.criteria} judges={!hidesChip(stage, 'judges')} />
    : <div className="q-challenge"><span className="q-challenge-icon" aria-hidden="true"><Icon name="mic" /></span><strong>{s('doItInRoom')}</strong>
      <span>{points ? s('challengeText', { points }) : s('challengeTextPlain')}</span></div>;
}

/**
 * A challenge whose clock the host starts: on the shared screen the clock, big. While it waits, the time it will start
 * with and that the host starts it; then it counts down, red in the last seconds. On a phone only the waiting line.
 */
export function ChallengeClock({ stage, remaining, screen }: { stage: Stage; remaining: number | null; screen: boolean }) {
  const s = (key: TextKeyOf<'social'>) => translate('social', key);
  const waiting = stage.clockWaitMs;
  if (!screen) return waiting ? <p className="wait-note challenge-clock-wait" role="status"><Icon name="timer" /> {s('clockSoon')}</p> : null;
  const ms = waiting ?? remaining; if (ms === null || ms === undefined) return null;
  const paused = stage.pausedRemainingMs !== null;
  return <div className="challenge-clock" role="timer" data-waiting={waiting ? '' : undefined} data-ending={!waiting && !paused && ms <= ENDING_MS ? '' : undefined}>
    <span className="challenge-clock-time">{formatRemaining(ms)}</span>
    {waiting && <span className="challenge-clock-note">{s('clockSoon')}</span>}
  </div>;
}

type TeamView = NonNullable<Stage['teams']>['teams'][number];
/** A team's badge: its colour with its celebration emoji, else its first letter. */
/** The teams as coloured chips (board QTv_team's head line), each with its players' names for screen readers. */
/** `chip`: the scene's team chips (its Chips tab), marked so the editor's canvas can select them. */
export function TeamChips({ teams, chip = false }: { teams: readonly TeamView[]; chip?: boolean }) {
  return <ul aria-label={translate('play', 'teams')} data-chip={chip ? 'teams' : undefined} data-two-lines={twoLines(teams.length) || undefined}>{teams.map((team, at) => <Fragment key={team.index}>
    {lineBreakBefore(at, teams.length)}<li data-done style={{ '--team': team.color } as React.CSSProperties}>
    <TeamBadge team={team} /><span>{team.name}</span><span className="q-team-count">{team.memberIds.length}</span></li></Fragment>)}</ul>;
}
/**
 * From 7 teams the chips go on smaller lines, centred, at most 6 a line; the lines share them as evenly as they can, the
 * fuller lines on top: 7 → 4 · 3, 11 → 6 · 5, 13 → 5 · 4 · 4 (owner, 17 Dec 2026).
 */
const CHIPS_PER_LINE = 6;
const twoLines = (count: number) => count > CHIPS_PER_LINE;
/** Where each line of team chips after the first starts (an index into the teams); none up to 6 teams. */
export function teamChipLineStarts(count: number): number[] {
  if (!twoLines(count)) return [];
  const lines = Math.ceil(count / CHIPS_PER_LINE); const base = Math.floor(count / lines); const fuller = count % lines;
  const starts: number[] = []; let start = 0;
  for (let line = 0; line < lines - 1; line++) { start += base + (line < fuller ? 1 : 0); starts.push(start); }
  return starts;
}
const lineBreakBefore = (at: number, count: number) => teamChipLineStarts(count).includes(at) ? <li className="q-team-break" aria-hidden="true" /> : null;

export function TeamBadge({ team }: { team: TeamView }) {
  return <span className="q-team-badge" aria-hidden="true" style={{ background: team.color }}>{team.celebration?.emoji ?? team.name.slice(0, 1).toUpperCase()}</span>;
}

/** Phone, a team round with captains: who answers for your team, and your teammates (boards QPhone_captain, QPhone_member). */
export function TeamBanner({ stage, players, selfId }: { stage: Stage; players: readonly Player[]; selfId: string | null }) {
  const teams = stage.teams; const team = teams?.teams.find(entry => entry.index === teams.ownTeamIndex);
  if (!team) return null;
  const s = (key: TextKeyOf<'social'>, values?: Record<string, string | number>) => translate('social', key, values);
  const captain = players.find(player => player.id === team.captainId); const me = team.captainId === selfId;
  // One slim line (owner, 15 Dec 2026: the card on every screen took room from the answer, a drawing above all): the team's
  // colour, a crown and who answers; the rest (talk it over, the faces) only for screen readers.
  return <p className="q-team-banner is-slim" style={{ '--team': team.color } as React.CSSProperties}>
    <span className="q-team-dot" aria-hidden="true" /><Icon name="crown" size={14} />
    <span className="q-team-text"><strong>{me ? s('youAnswerFor', { team: team.name }) : s('answersFor', { name: captain?.displayName ?? '…', team: team.name })}</strong>
      <small className="visually-hidden">{me ? s('talkOver') : s('helpOut', { name: captain?.displayName ?? '…' })}</small></span>
  </p>;
}

/** Phone, a teammate while the captain has not answered yet (board QPhone_member). */
export function CaptainChoosing({ name }: { name: string }) {
  const s = (key: TextKeyOf<'social'>, values?: Record<string, string | number>) => translate('social', key, values);
  return <div role="status" className="answer-in q-saved q-choosing"><span className="q-saved-icon q-choosing-icon" aria-hidden="true"><Icon name="crown" size={18} /></span>
    <span className="q-saved-text"><strong>{s('choosing', { name })}</strong><small>{s('choosingSub')}</small></span></div>;
}
