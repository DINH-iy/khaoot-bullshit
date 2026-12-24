import type { CSSProperties, ReactNode } from 'react';
import { answerMark, type RoomSnapshot } from '@party/contracts';
import { Icon, type IconName } from '../presentation/icons.js';
import { Mark } from '../presentation/mark-icons.js';
import { AnswerOptionLabel } from '../presentation/scene-text.js';
import { useLook, useText } from '../presentation/look.js';
import { Avatar } from '../players/avatar.js';
import { translate, type TextKeyOf } from '../i18n/texts.js';
import { ordinal } from '../i18n/ordinal.js';
import { ownTeam } from './teams.js';
import { MediaView } from './media-upload.js';
import { PlaceCard } from './place-card.js';
import { phoneSheets } from '../room-extras/phone-line.js';
import { StoredDrawing } from '../drawing/drawing-view.js';
import { BallotContent } from './vote.js';
import { formatGuess } from './number-input.js';
import './reveal-stage.css';

const r = (key: TextKeyOf<'room'>, values?: Record<string, string | number>) => translate('room', key, values);
type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type MediaAnswer = Extract<NonNullable<NonNullable<Stage['reveal']>['answer']>, { kind: 'media' }>;
type ChoiceAnswer = Extract<NonNullable<NonNullable<Stage['reveal']>['answer']>, { kind: 'choice' }>;

/** Exact fixed-point display (as results.tsx): 1,000 milli-points are one point. */
function points(milli: bigint): string {
  const negative = milli < 0n; const digits = String(negative ? -milli : milli).padStart(4, '0'); const fraction = digits.slice(-3).replace(/0+$/, '');
  return `${negative ? '−' : ''}${Number(digits.slice(0, -3)).toLocaleString('en')}${fraction ? `.${fraction}` : ''}`;
}

/** The revealed answer of a question with a right answer, or null (a poll, another kind of round, not revealed yet). */
export function quizReveal(stage: Stage | null | undefined): ChoiceAnswer | null {
  const answer = stage?.kind === 'collect' && stage.revealed && stage.input?.kind === 'choice' ? stage.reveal?.answer : null;
  return answer?.kind === 'choice' ? answer : null;
}

/**
 * Phone, after the reveal of a question with a right answer (page 53: 15 right, 16 wrong, 17 not answered): a tick, a cross
 * or a crossed-out stopwatch, one short line, the points when there are any (never +0; minus in red), the answer as its
 * tile (yours struck through when it was wrong), and the place card. The full sentences stay for screen readers.
 */
export function PhoneVerdict({ state, stage, answer }: { state: RoomSnapshot; stage: Stage; answer: ChoiceAnswer }) {
  const t = useText(); const self = state.selfPlayerId ?? '';
  const options = stage.input?.kind === 'choice' ? stage.input.options : [];
  const label = (key: string | null | undefined) => options.find(option => option.key === key)?.label ?? '';
  const own = state.view.ownSubmission?.value.kind === 'choice' ? state.view.ownSubmission.value.choiceKey : null;
  const team = ownTeam(stage.teams)?.teamId ?? null;
  // The host may have overruled the answer: that verdict counts.
  const overruled = stage.reveal?.verdicts?.find(entry => entry.playerId === self || (team !== null && entry.teamId === team));
  const right = overruled ? overruled.correct : own !== null && own === answer.correctChoiceKey;
  const late = !right && own === null && !overruled;
  const earned = BigInt(stage.reveal?.awards.find(award => award.playerId === self)?.amountMilli ?? '0');
  const speed = answer.correctIds ? answer.correctIds.indexOf(self) : -1;
  const others = own ? (answer.counts.find(row => row.choiceKey === own)?.count ?? 1) - 1 : 0;
  const sub = right ? `${r('itWasRight', { answer: label(answer.correctChoiceKey) })}${speed >= 0 && (answer.correctIds?.length ?? 0) > 1 ? ` ${r(speed === 0 ? 'fastestYou' : 'nthFastest', { place: ordinal(speed + 1) })}` : ''}`
    : own ? `${r('itWas', { answer: label(answer.correctChoiceKey) })} ${r(others === 0 ? 'youPicked' : others === 1 ? 'youPickedOne' : 'youPickedMany', { answer: label(own), count: others })}`
    : `${r('itWas', { answer: label(answer.correctChoiceKey) })} ${r('noAnswer')}`;
  const kind = right ? 'is-right' : late ? 'is-late' : 'is-wrong';
  return <div className={`r-verdict r-result ${kind}`}>
    <div className="r-verdict-main">
      <span className="r-verdict-icon" aria-hidden="true"><Icon name={right ? 'check' : late ? 'timer-off' : 'x'} size={60} /></span>
      <p className="r-verdict-title">{r(right ? 'correct' : late ? 'statusTooLate' : 'notThisTime')}</p>
      <ResultPoints earned={earned} />
      <span className="r-chips">
        {!right && own && own !== answer.correctChoiceKey && <AnswerChip stage={stage} choiceKey={own} wrong />}
        {answer.correctChoiceKey && <AnswerChip stage={stage} choiceKey={answer.correctChoiceKey} />}
      </span>
      {/* The game's own sentence about the points and the long line, read out (the number and the tiles show them). */}
      <p role="status" className="visually-hidden">{earned !== 0n ? t('results.earned', { points: points(earned) }) : t('results.nothing')} {sub}</p>
    </div>
    <PlaceCard state={state} stage={stage} />
  </div>;
}

/**
 * Phone, a team round's result (53/26): your team's letter (or its emoji) in its colour, the team's points, whether the
 * team got it, everyone in the team (you ringed), and every team's total as a bar under it (no place card: the team bars
 * are the standing).
 */
export function TeamResult({ state, stage }: { state: RoomSnapshot; stage: Stage }) {
  const t = useText(); const team = ownTeam(stage.teams);
  if (!team?.teamId) return null;
  const earned = BigInt(stage.reveal?.teamAwards.find(award => award.teamId === team.teamId)?.amountMilli ?? '0');
  const members = team.memberIds.flatMap(id => state.players.filter(player => player.id === id));
  const standings = [...state.view.teamStandings].sort((a, b) => BigInt(b.amountMilli) > BigInt(a.amountMilli) ? 1 : BigInt(b.amountMilli) < BigInt(a.amountMilli) ? -1 : 0);
  const top = standings.reduce((most, row) => BigInt(row.amountMilli) > most ? BigInt(row.amountMilli) : most, 0n);
  return <div className={`r-verdict r-result r-team ${earned > 0n ? 'is-right' : 'is-none'}`}>
    <div className="r-verdict-main">
      <span className="r-team-mark" aria-hidden="true" style={{ background: team.color }}>{team.celebration?.emoji ?? team.name.slice(0, 1).toUpperCase()}</span>
      <ResultPoints earned={earned} />
      <p className="r-verdict-title">{r(earned > 0n ? 'teamGotIt' : 'teamNoPoints', { team: team.name })}</p>
      {members.length > 0 && <span className="r-team-faces" aria-hidden="true">{members.slice(0, 8).map(player => <span key={player.id} className={player.id === state.selfPlayerId ? 'is-you' : undefined}><Avatar look={player.look} size={36} /></span>)}</span>}
      <p role="status" className="visually-hidden">{earned !== 0n ? t('results.earned', { points: points(earned) }) : t('results.nothing')} {members.map(player => player.displayName).join(', ')}</p>
    </div>
    {state.settings.showScores && standings.length > 0 && <button type="button" className="r-team-bars" onClick={() => phoneSheets.open('scores')}>
      <span className="visually-hidden">{standings.map(row => `${row.name} ${points(BigInt(row.amountMilli))}`).join(', ')}</span>
      {standings.map(row => <span key={row.teamId} className="r-team-row" aria-hidden="true">
        <span className="r-team-chip" style={{ background: row.color }}>{row.celebration?.emoji ?? row.name.slice(0, 1).toUpperCase()}</span>
        <span className="r-team-bar"><span style={{ width: `${top > 0n ? Math.max(0, Number(BigInt(row.amountMilli) * 1000n / top) / 10) : 0}%`, background: row.color }} /></span>
        <b>{points(BigInt(row.amountMilli))}</b></span>)}
    </button>}
  </div>;
}

/**
 * The result of page 53 for a round with an answer of its own (who wrote this, a quiz about a player, most likely to, a
 * duel's bet): the icon (or a face) with one short line, the points (never “+0”), what it was about, and the place card.
 * `label`: the long sentence, read out.
 */
export function VerdictLayout({ state, stage, kind, icon, title, earned, label, children, className = '' }: {
  state: RoomSnapshot; stage: Stage; kind: 'is-right' | 'is-wrong' | 'is-late' | 'is-none'; icon: ReactNode; title: string; earned: bigint; label: string;
  children?: ReactNode; className?: string;
}) {
  const t = useText();
  return <div className={`r-verdict r-result ${kind}${className ? ` ${className}` : ''}`}>
    <div className="r-verdict-main">
      {icon}
      <p className="r-verdict-title">{title}</p>
      <ResultPoints earned={earned} />
      {children}
      <p role="status" className="visually-hidden">{earned !== 0n ? t('results.earned', { points: points(earned) }) : t('results.nothing')} {label}</p>
    </div>
    <PlaceCard state={state} stage={stage} />
  </div>;
}

/** The verdict's round icon: a tick, a cross or a crossed-out stopwatch. */
export const VerdictIcon = ({ name }: { name: IconName }) =>
  <span className="r-verdict-icon" aria-hidden="true"><Icon name={name} size={60} /></span>;

/** This player's points this round, exact (1,000 milli-points are one point). */
export const earnedBy = (stage: Stage, playerId: string | null | undefined) => BigInt(stage.reveal?.awards.find(award => award.playerId === playerId)?.amountMilli ?? '0');

/** The round's points, big, popping in (page 53): nothing for no points, never “+0”; minus points in red. */
export function ResultPoints({ earned }: { earned: bigint }) {
  return earned === 0n ? null : <b className={`r-verdict-points${earned < 0n ? ' is-minus' : ''}`} aria-hidden="true">{earned < 0n ? points(earned) : `+${points(earned)}`}</b>;
}

/** An answer as its own tile (the game's colours and marks): the right one with a tick; yours struck through with a cross when wrong. */
function AnswerChip({ stage, choiceKey, wrong = false }: { stage: Stage; choiceKey: string; wrong?: boolean }) {
  const options = stage.input?.kind === 'choice' ? stage.input.options : [];
  const index = options.findIndex(option => option.key === choiceKey); const option = options[index];
  if (!option) return null;
  return <OptionChip index={index} count={options.length} wrong={wrong}><AnswerOptionLabel option={option} /></OptionChip>;
}

/** One answer tile of `count` (the game's colour and mark for its place), as the result shows it. */
export function OptionChip({ index, count, wrong = false, children }: { index: number; count: number; wrong?: boolean; children: ReactNode }) {
  const { theme } = useLook();
  const mark = answerMark(theme, index, count);
  return <span className={`r-chip${wrong ? ' is-wrong' : ''}`} style={{ '--r-tile': `var(--a${index % 8 + 1})` } as CSSProperties}>
    {mark !== null && <span className="r-chip-mark" aria-hidden="true"><Mark text={mark} /></span>}
    <span className="r-chip-label">{children}</span>
    <span className="r-chip-tick"><Icon name={wrong ? 'x' : 'check'} size={20} label={r(wrong ? 'wrongMark' : 'correctMark')} /></span>
  </span>;
}

/**
 * The results with no board of their own (owner, 16 Dec 2026: the old results card must never show again): on the phone
 * PhonePoints (laid out as RPhone_right), on the shared screen the points layout (as RTv_points, `ch-screen`). Every
 * revealed round falls here unless a board covers it: a quiz's tiles and verdict, guess the number with its answer, the
 * uploads and drawings as a gallery or cards (an upload's own card on the phone), a minigame, and the rounds with boards
 * of their own (who wrote this, about a player, most likely to, show answers, party choice, teams).
 */
export function pointsReveal(stage: Stage | null | undefined, phone: boolean): boolean {
  if (!stage?.revealed || ['route', 'whowrote', 'aboutplayer', 'mostlikely', 'answers', 'teams', 'info', 'scoreboard', 'minigame'].includes(stage.kind)) return false;
  const answer = stage.reveal?.answer;
  if (answer?.kind === 'minigame' || answer?.kind === 'whoWrote' || answer?.kind === 'aboutPlayer' || answer?.kind === 'mostLikely') return false;
  if (answer?.kind === 'choice') return phone && answer.correctChoiceKey === null;
  if (answer?.kind === 'number' && answer.answer !== null) return phone;
  if (answer?.kind === 'media') return !phone && answer.entries.length === 0;
  if (answer?.kind === 'drawing') return phone || answer.entries.length === 0;
  return true;
}

/**
 * Phone, after the reveal of such a round (page 53): the result in one order. A picture, face or number first, one short
 * line, then the place card. Order (19): your order with a tick or the right place per item. Number (20): how far off, the
 * guesses at both ends and yours. Vote (21): your entry with its hearts. A poll (18): the bars with who picked what, no
 * points and no place. Writing and a challenge: your points and your answer or what you won.
 */
export function PhonePoints({ state, stage }: { state: RoomSnapshot; stage: Stage }) {
  const t = useText(); const self = state.selfPlayerId ?? '';
  const earned = BigInt(stage.reveal?.awards.find(award => award.playerId === self)?.amountMilli ?? '0');
  const answer = stage.reveal?.answer;
  const team = ownTeam(stage.teams)?.teamId ?? null;
  const won = (stage.challenge?.criteria ?? []).filter(criterion => criterion.playerIds.includes(self) || (team !== null && criterion.teamIds.includes(team))).map(criterion => criterion.name);
  const own = state.view.ownSubmission?.value;
  const said = earned !== 0n ? t('results.earned', { points: points(earned) }) : t('results.nothing');
  if (answer?.kind === 'choice' && answer.correctChoiceKey === null) return <PollResult state={state} stage={stage} answer={answer} />;
  if (answer?.kind === 'order' && answer.correctOrder && own?.kind === 'order') return <OrderResult state={state} stage={stage} keys={own.keys} right={answer.correctOrder} earned={earned} said={said} />;
  if (answer?.kind === 'number' && answer.answer !== null) return <NumberResult state={state} stage={stage} answer={answer} earned={earned} said={said} />;
  const mine = answer?.kind === 'vote' ? answer.entries.find(entry => entry.playerId === self || (team !== null && entry.teamId === team)) : undefined;
  if (mine) return <VoteResult state={state} stage={stage} entry={mine} earned={earned} said={said} />;
  if (answer?.kind === 'drawing') {
    const drawing = answer.entries.find(entry => entry.playerId === self || (team !== null && entry.teamId === team));
    if (drawing) return <PictureResult state={state} stage={stage} earned={earned} said={said}
      picture={<StoredDrawing sessionId={state.view.sessionId} assetIds={[drawing.assetId]} label={r('uploadYourPicture')} />} />;
  }
  const items = stage.input?.kind === 'order' ? stage.input.items : [];
  const line = won.length ? r('wonCriteria', { list: won.join(' · ') })
    : answer?.kind === 'order' && answer.correctOrder ? r('rightOrderWas', { order: answer.correctOrder.map(key => items.find(item => item.key === key)?.label ?? key).join(' › ') })
    : r(earned > 0n ? 'pointsForYou' : 'noPointsTitle');
  return <div className={`r-verdict r-result r-points ${earned > 0n ? 'is-right' : 'is-none'}`}>
    <div className="r-verdict-main">
      {earned === 0n && <span className="r-verdict-icon" aria-hidden="true"><Icon name="minus" size={54} /></span>}
      <ResultPoints earned={earned} />
      <p className="r-verdict-title">{line}</p>
      {own?.kind === 'text' && <p className="r-answer-card">{own.text}</p>}
      <p role="status" className="visually-hidden">{said}</p>
    </div>
    <PlaceCard state={state} stage={stage} />
  </div>;
}

type NumberAnswer = Extract<NonNullable<NonNullable<Stage['reveal']>['answer']>, { kind: 'number' }>;
type VoteEntry = Extract<NonNullable<NonNullable<Stage['reveal']>['answer']>, { kind: 'vote' }>['entries'][number];

/** Ordering (53/19): the points, how many are in the right place, your order with a tick, or a cross and the right place. */
function OrderResult({ state, stage, keys, right, earned, said }: { state: RoomSnapshot; stage: Stage; keys: readonly string[]; right: readonly string[]; earned: bigint; said: string }) {
  const items = stage.input?.kind === 'order' ? stage.input.items : [];
  const label = (key: string) => items.find(item => item.key === key)?.label ?? key;
  const good = keys.filter((key, at) => right[at] === key).length;
  return <div className="r-verdict r-result r-points is-right">
    <div className="r-verdict-main r-main-top">
      <ResultPoints earned={earned} />
      <p className="r-verdict-title">{r('orderRight', { count: good, total: keys.length })}</p>
      <ol className="r-order">{keys.map((key, at) => { const ok = right[at] === key; const place = right.indexOf(key) + 1;
        return <li key={key} className={ok ? 'is-right' : 'is-wrong'}><span className="r-order-n" aria-hidden="true">{at + 1}</span><span className="r-order-label">{label(key)}</span>
          {!ok && place > 0 && <span className="r-order-place"><span className="visually-hidden">{r('orderBelongs', { place: ordinal(place) })}</span><span aria-hidden="true">{place}</span></span>}
          <span className="r-order-mark"><Icon name={ok ? 'check' : 'x'} size={18} label={r(ok ? 'correctMark' : 'wrongMark')} /></span></li>; })}</ol>
      <p role="status" className="visually-hidden">{said}</p>
    </div>
    <PlaceCard state={state} stage={stage} />
  </div>;
}

/** Guess the number (53/20): the points, how far off you were, a line with the guesses at both ends and yours, the right number under it. */
function NumberResult({ state, stage, answer, earned, said }: { state: RoomSnapshot; stage: Stage; answer: NumberAnswer; earned: bigint; said: string }) {
  const input = stage.input?.kind === 'number' ? stage.input : null; const right = answer.answer!;
  const unit = input?.unit; const span = input ? input.max - input.min : 1;
  const at = (value: number) => `${input && span > 0 ? Math.max(0, Math.min(1, (value - input.min) / span)) * 100 : 50}%`;
  const self = state.selfPlayerId ?? ''; const own = state.view.ownSubmission?.value.kind === 'number' ? state.view.ownSubmission.value.value : null;
  const others = answer.closest.filter(entry => entry.playerId !== self);
  const ends = others.length ? [others.reduce((low, entry) => entry.value < low.value ? entry : low), others.reduce((high, entry) => entry.value > high.value ? entry : high)] : [];
  const shown = [...new Map(ends.map(entry => [`${entry.playerId}:${entry.value}`, entry])).values()];
  const face = (id: string | null) => state.players.find(player => player.id === id);
  const off = own === null ? r('noAnswer') : own === right ? translate('question', 'spotOn') : translate('question', 'offBy', { amount: formatGuess(Math.abs(own - right), unit) });
  return <div className="r-verdict r-result r-points is-right">
    <div className="r-verdict-main">
      <ResultPoints earned={earned} />
      <p className="r-verdict-title">{off}</p>
      <div className="r-number" aria-hidden="true">
        {shown.map((entry, index) => { const player = face(entry.playerId);
          return <span key={index} className="r-number-guess" style={{ left: at(entry.value) }}><small>{formatGuess(entry.value, unit)}</small>{player && <Avatar look={player.look} size={26} />}</span>; })}
        {own !== null && face(self) && <span className="r-number-guess is-you" style={{ left: at(own) }}><small>{formatGuess(own, unit)}</small><Avatar look={face(self)!.look} size={44} /></span>}
        <span className="r-number-line" />
        <span className="r-number-right" style={{ left: at(right) }} />
        <span className="r-number-value" style={{ left: at(right) }}><Icon name="check" size={22} />{formatGuess(right, unit)}</span>
      </div>
      <p role="status" className="visually-hidden">{said} {translate('question', 'rightNumber')} {formatGuess(right, unit)}.{own !== null ? ` ${translate('question', 'yourGuessWas', { value: formatGuess(own, unit) })}` : ''}</p>
    </div>
    <PlaceCard state={state} stage={stage} />
  </div>;
}

/** A vote (53/21): the points, your entry, a heart per vote (above ten one heart and the number), how many votes. */
function VoteResult({ state, stage, entry, earned, said }: { state: RoomSnapshot; stage: Stage; entry: VoteEntry; earned: bigint; said: string }) {
  const content = stage.ballot?.find(candidate => candidate.submissionId === entry.submissionId);
  const votes = entry.votes;
  return <div className="r-verdict r-result r-points is-right">
    <div className="r-verdict-main">
      <ResultPoints earned={earned} />
      {content && <div className="r-answer-card r-vote-card"><BallotContent sessionId={state.view.sessionId} entry={content} label={r('yourEntry')} /></div>}
      {votes > 0 && <span className="r-hearts" aria-hidden="true">{votes > 10 ? <><Icon name="heart" size={44} /><b>{votes}</b></> : Array.from({ length: votes }, (_, index) => <Icon key={index} name="heart" size={44} />)}</span>}
      <p className="r-verdict-sub">{translate('play', votes === 1 ? 'voteOne' : 'voteMany', { count: votes })}</p>
      <p role="status" className="visually-hidden">{said} {r(votes === 1 ? 'yourVotesOne' : 'yourVotesN', { count: votes })}</p>
    </div>
    <PlaceCard state={state} stage={stage} />
  </div>;
}

/** A drawing or a photo (53/22): yours, big, with the points as a sticker on its corner, one line under it. */
function PictureResult({ state, stage, picture, earned, said, line }: { state: RoomSnapshot; stage: Stage; picture: ReactNode; earned: bigint; said: string; line?: string | undefined }) {
  return <div className="r-verdict r-result r-upload has-upload">
    <div className="r-verdict-main">
      <div className="r-picture">{picture}{earned !== 0n && <b className={`r-sticker${earned < 0n ? ' is-minus' : ''}`} aria-hidden="true">{earned < 0n ? points(earned) : `+${points(earned)}`}</b>}</div>
      <p className="r-verdict-title">{line ?? r(earned > 0n ? (stage.challenge ? 'hostLiked' : 'pointsForYou') : 'noPointsTitle')}</p>
      <p role="status" className="visually-hidden">{said}</p>
    </div>
    <PlaceCard state={state} stage={stage} />
  </div>;
}

/**
 * A poll (53/18): no points and no place. Whether you are with the majority, then a bar per answer in its own colour with
 * the share and the faces of who picked it (the server sends who picked what only for a poll answered by each player).
 */
function PollResult({ state, stage, answer }: { state: RoomSnapshot; stage: Stage; answer: ChoiceAnswer }) {
  const { theme } = useLook();
  const options = stage.input?.kind === 'choice' ? stage.input.options : [];
  const own = state.view.ownSubmission?.value.kind === 'choice' ? state.view.ownSubmission.value.choiceKey : null;
  const total = answer.counts.reduce((sum, row) => sum + row.count, 0);
  const count = (key: string) => answer.counts.find(row => row.choiceKey === key)?.count ?? 0;
  const most = Math.max(0, ...answer.counts.map(row => row.count));
  const leaders = answer.counts.filter(row => row.count === most).length;
  const line = own === null ? r('noAnswer') : count(own) === most ? (leaders > 1 ? r('pollTie') : r('pollMajority')) : r('pollMinority');
  return <div className="r-verdict r-result r-poll">
    <div className="r-verdict-main">
      <p className="r-verdict-title" role="status">{line}</p>
      <ul className="r-poll-bars">{options.map((option, index) => { const share = total ? Math.round(count(option.key) / total * 100) : 0;
        const who = (answer.pickers?.find(row => row.choiceKey === option.key)?.playerIds ?? []).flatMap(id => state.players.filter(player => player.id === id));
        const mark = answerMark(theme, index, options.length);
        return <li key={option.key} className={option.key === own ? 'is-yours' : undefined} style={{ '--r-tile': `var(--a${index % 8 + 1})`, '--share': `${share}%` } as CSSProperties}>
          <span className="r-poll-fill" aria-hidden="true" />
          {mark !== null && options.length > 2 && <span className="r-chip-mark" aria-hidden="true"><Mark text={mark} /></span>}
          <span className="r-poll-label"><AnswerOptionLabel option={option} /></span>
          {who.length > 0 && <span className="r-poll-faces" aria-hidden="true">{who.slice(0, 6).map(player => <Avatar key={player.id} look={player.look} size={26} />)}</span>}
          <b className="r-poll-share">{share}%</b>
          <span className="visually-hidden">{translate('play', count(option.key) === 1 ? 'answerOne' : 'answerMany', { count: count(option.key) })}{who.length ? `: ${who.map(player => player.displayName).join(', ')}` : ''}</span>
        </li>; })}</ul>
    </div>
  </div>;
}

/**
 * Phone, after the reveal of a picture or video round: your own upload first, big, with the points as a sticker (as a
 * drawing, 53/22) and your place; without an upload, a plain note.
 */
export function PhoneUpload({ state, stage, answer }: { state: RoomSnapshot; stage: Stage; answer: MediaAnswer }) {
  const t = useText(); const self = state.selfPlayerId ?? '';
  const own = answer.entries.find(entry => entry.playerId === self);
  const earned = BigInt(stage.reveal?.awards.find(award => award.playerId === self)?.amountMilli ?? '0');
  // Points only mean something in a round that gives them (the host judges, or someone got points).
  const scored = Boolean(stage.challenge) || Boolean(stage.reveal?.awards.length);
  const others = answer.entries.filter(entry => entry.playerId !== self).length;
  const sub = !own ? (answer.entries.length ? r(state.screenConnected ? 'uploadOthersScreen' : 'uploadOthersBelow') : r('uploadNobody'))
    : scored ? (earned !== 0n ? t('results.earned', { points: points(earned) }) : r('uploadNoPoints'))
    : others ? r(state.screenConnected ? 'uploadAllScreen' : 'uploadAllBelow') : r('uploadOnlyYou');
  if (own) return <PictureResult state={state} stage={stage} earned={scored ? earned : 0n} said={sub}
    line={scored ? undefined : r(own.mediaKind === 'video' ? 'uploadYourVideo' : 'uploadYourPicture')}
    picture={<MediaView sessionId={state.view.sessionId} media={own} label={r(own.mediaKind === 'video' ? 'uploadYourVideo' : 'uploadYourPicture')} />} />;
  return <div className="r-verdict r-result r-upload is-empty">
    <div className="r-verdict-main">
      <span className="r-verdict-icon" aria-hidden="true"><Icon name="camera" size={52} /></span>
      <p className="r-verdict-title">{r(answer.entries.length ? 'uploadNone' : 'uploadNobodyTitle')}</p>
      <p className="r-verdict-sub" role="status">{sub}</p>
    </div>
    {scored && <PlaceCard state={state} stage={stage} />}
  </div>;
}

/**
 * Shared screen, the answer revealed (board RTv_reveal): the answers as tiles with the share that chose each as a bar,
 * the right one ringed with a tick, and under them who got it right.
 */
export function RevealTiles({ state, stage, answer }: { state: RoomSnapshot; stage: Stage; answer: ChoiceAnswer }) {
  const { theme } = useLook(); const t = useText();
  const options = stage.input?.kind === 'choice' ? stage.input.options : [];
  const total = answer.counts.reduce((sum, row) => sum + row.count, 0);
  const quiz = answer.correctChoiceKey !== null;
  const rightIds = answer.correctIds ?? []; const faces = rightIds.flatMap(id => state.players.filter(player => player.id === id)).slice(0, 6);
  const fastest = faces[0]?.displayName;
  const rightCount = answer.counts.find(row => row.choiceKey === answer.correctChoiceKey)?.count ?? 0;
  return <div className="r-reveal" role="region" aria-label={translate('play', 'roundResults')}>
    <ol className="r-tiles" data-many={options.length > 6 || undefined}>{options.map((option, index) => {
      const count = answer.counts.find(row => row.choiceKey === option.key)?.count ?? 0; const right = option.key === answer.correctChoiceKey; const mark = answerMark(theme, index, options.length);
      return <li key={option.key} className={`r-tile${quiz ? right ? ' right' : ' wrong' : ''}`} style={{ '--r-tile': `var(--a${index % 8 + 1})`, '--share': `${total ? Math.round(count / total * 100) : 0}%` } as CSSProperties}>
        <span className="r-tile-share" aria-hidden="true" />
        {mark !== null && <span className="answer-mark" aria-hidden="true"><Mark text={mark} /></span>}
        <span className="r-tile-label"><AnswerOptionLabel option={option} /></span>
        <span className="r-tile-count">{translate('play', count === 1 ? 'answerOne' : 'answerMany', { count })}
          {right && <span className="r-tile-tick"><Icon name="check" size={26} label={r('correctMark')} /></span>}</span>
      </li>; })}</ol>
    <p className="r-reveal-foot">{faces.length > 0 && <span className="r-reveal-faces" aria-hidden="true">{faces.map(player => <Avatar key={player.id} look={player.look} size={34} />)}</span>}
      {quiz ? `${r('gotRight', { count: rightCount, total: stage.eligibleCount })}${fastest ? ` · ${r('fastest', { name: fastest })}` : ''}` : t('progress.answered', { count: stage.submittedCount, total: stage.eligibleCount })}</p>
  </div>;
}
