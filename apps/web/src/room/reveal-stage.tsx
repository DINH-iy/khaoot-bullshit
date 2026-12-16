import type { CSSProperties } from 'react';
import { answerMark, type RoomSnapshot } from '@party/contracts';
import { Icon } from '../presentation/icons.js';
import { Mark } from '../presentation/mark-icons.js';
import { AnswerOptionLabel } from '../presentation/scene-text.js';
import { useLook, useText } from '../presentation/look.js';
import { Avatar } from '../players/avatar.js';
import { translate, type TextKeyOf } from '../i18n/texts.js';
import { ordinal } from '../i18n/ordinal.js';
import { ownTeam } from './teams.js';
import { placeChange } from './place-change.js';
import { MediaView } from './media-upload.js';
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
 * Phone, after the reveal of a question with a right answer: your own result first (boards RPhone_right, RPhone_wrong):
 * right or not, the points, what the answer was, and your place with how it moved.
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
  const earned = BigInt(stage.reveal?.awards.find(award => award.playerId === self)?.amountMilli ?? '0');
  const speed = answer.correctIds ? answer.correctIds.indexOf(self) : -1;
  const others = own ? (answer.counts.find(row => row.choiceKey === own)?.count ?? 1) - 1 : 0;
  const sub = right ? `${r('itWasRight', { answer: label(answer.correctChoiceKey) })}${speed >= 0 && (answer.correctIds?.length ?? 0) > 1 ? ` ${r(speed === 0 ? 'fastestYou' : 'nthFastest', { place: ordinal(speed + 1) })}` : ''}`
    : own ? `${r('itWas', { answer: label(answer.correctChoiceKey) })} ${r(others === 0 ? 'youPicked' : others === 1 ? 'youPickedOne' : 'youPickedMany', { answer: label(own), count: others })}`
    : `${r('itWas', { answer: label(answer.correctChoiceKey) })} ${r('noAnswer')}`;
  return <div className={`r-verdict ${right ? 'is-right' : 'is-wrong'}`}>
    <div className="r-verdict-main">
      <span className="r-verdict-icon" aria-hidden="true"><Icon name={right ? 'check' : 'x'} size={58} /></span>
      <p className="r-verdict-title">{r(right ? 'correct' : 'notThisTime')}</p>
      <p className={`r-verdict-points${earned === 0n ? ' none' : ''}`} aria-hidden="true">{earned < 0n ? points(earned) : `+${points(earned)}`}</p>
      {/* The game's own sentence about the points, read out (the number above shows it). */}
      <p role="status" className="visually-hidden">{earned !== 0n ? t('results.earned', { points: points(earned) }) : t('results.nothing')}</p>
      <p className="r-verdict-sub">{sub}</p>
    </div>
    <PhonePlace state={state} stage={stage} />
  </div>;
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

/** Phone, after the reveal of such a round: your points big, one line about them, your place; everyone's fold under it. */
export function PhonePoints({ state, stage }: { state: RoomSnapshot; stage: Stage }) {
  const t = useText(); const self = state.selfPlayerId ?? '';
  const earned = BigInt(stage.reveal?.awards.find(award => award.playerId === self)?.amountMilli ?? '0');
  const answer = stage.reveal?.answer;
  const team = ownTeam(stage.teams)?.teamId ?? null;
  const won = (stage.challenge?.criteria ?? []).filter(criterion => criterion.playerIds.includes(self) || (team !== null && criterion.teamIds.includes(team))).map(criterion => criterion.name);
  const items = stage.input?.kind === 'order' ? stage.input.items : [];
  const own = state.view.ownSubmission?.value;
  const mine = answer?.kind === 'vote' ? answer.entries.find(entry => entry.playerId === self || (team !== null && entry.teamId === team)) : undefined;
  // A poll gives no points: what you picked instead of +0, and no place.
  const poll = answer?.kind === 'choice' && answer.correctChoiceKey === null;
  const sub = won.length ? r('wonCriteria', { list: won.join(' · ') })
    : answer?.kind === 'order' && answer.correctOrder ? r('rightOrderWas', { order: answer.correctOrder.map(key => items.find(item => item.key === key)?.label ?? key).join(' › ') })
    : mine ? r(mine.votes === 1 ? 'yourVotesOne' : 'yourVotesN', { count: mine.votes })
    : own?.kind === 'text' ? r('yourAnswerWas', { answer: own.text })
    : own?.kind === 'choice' && answer?.kind === 'choice' ? pollLine(stage, answer, own.choiceKey)
    : answer?.kind === 'number' && answer.answer !== null ? [r('itWas', { answer: withUnit(stage, answer.answer) }), own?.kind === 'number' ? r('youGuessed', { guess: withUnit(stage, own.value) }) : r('noAnswer')].join(' ')
    : poll ? r('noAnswer')
    : earned !== 0n ? t('results.earned', { points: points(earned) }) : t('results.nothing');
  return <div className={`r-verdict r-points ${earned > 0n ? 'is-right' : 'is-none'}`}>
    <div className="r-verdict-main">
      <span className="r-verdict-icon" aria-hidden="true"><Icon name={poll ? 'chart-column' : earned > 0n ? 'trophy' : 'minus'} size={54} /></span>
      <p className="r-verdict-title">{r(poll ? 'pollTitle' : earned > 0n ? 'pointsForYou' : 'noPointsTitle')}</p>
      {!poll && <p className={`r-verdict-points${earned === 0n ? ' none' : ''}`} aria-hidden="true">{earned < 0n ? points(earned) : `+${points(earned)}`}</p>}
      {!poll && <p role="status" className="visually-hidden">{earned !== 0n ? t('results.earned', { points: points(earned) }) : t('results.nothing')}</p>}
      <p className="r-verdict-sub">{sub}</p>
    </div>
    {!poll && <PhonePlace state={state} stage={stage} />}
  </div>;
}

/** A number with the round's unit (Guess the number), as the phone's slider shows it. */
function withUnit(stage: Stage, value: number): string {
  const unit = stage.input?.kind === 'number' ? stage.input.unit : undefined;
  return `${value.toLocaleString('en')}${unit ? ` ${unit}` : ''}`;
}

/** A poll on the phone: what you picked, and how many picked it with you. */
function pollLine(stage: Stage, answer: ChoiceAnswer, own: string): string {
  const label = stage.input?.kind === 'choice' ? stage.input.options.find(option => option.key === own)?.label ?? '' : '';
  const others = (answer.counts.find(row => row.choiceKey === own)?.count ?? 1) - 1;
  return r(others === 0 ? 'youPicked' : others === 1 ? 'youPickedOne' : 'youPickedMany', { answer: label, count: others });
}

/** Your place after this round, with how it moved and who is just ahead (board RPhone_right, bottom). */
function PhonePlace({ state, stage }: { state: RoomSnapshot; stage: Stage }) {
  const self = state.selfPlayerId ?? '';
  const standing = state.view.standings.length ? placeChange(state.view.standings, stage.reveal?.awards ?? [], state.players.map(player => player.id), self) : null;
  if (!standing) return null;
  const aheadName = standing.ahead ? state.players.find(player => player.id === standing.ahead!.playerId)?.displayName : undefined;
  return <div className="r-place">
      <span className="r-place-rank">{ordinal(standing.place)}</span>
      <span className="r-place-text"><strong>{r('pointsTotal', { points: points(standing.total) })}</strong>
        <small>{standing.ahead && aheadName ? r('behind', { points: points(standing.ahead.by), name: aheadName }) : r('inTheLead')}</small></span>
      {standing.moved !== 0 && <span className={`r-place-move ${standing.moved > 0 ? 'up' : 'down'}`}><Icon name={standing.moved > 0 ? 'arrow-up' : 'arrow-down'} size={14} /><span className="visually-hidden">{r(standing.moved > 0 ? 'movedUp' : 'movedDown')} </span>{Math.abs(standing.moved)}</span>}
    </div>;
}

/**
 * Phone, after the reveal of a picture or video round: your own upload first, big, with the points it got and your
 * place (as RPhone_right does for a question); without an upload, a plain note. Everyone's uploads fold under it.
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
  return <div className={`r-verdict r-upload${own ? ' has-upload' : ' is-empty'}`}>
    <div className="r-verdict-main">
      {own ? <div className="r-upload-own"><MediaView sessionId={state.view.sessionId} media={own} label={r(own.mediaKind === 'video' ? 'uploadYourVideo' : 'uploadYourPicture')} /></div>
        : <span className="r-verdict-icon" aria-hidden="true"><Icon name="camera" size={52} /></span>}
      <p className="r-verdict-title">{own ? r(own.mediaKind === 'video' ? 'uploadYourVideo' : 'uploadYourPicture') : r(answer.entries.length ? 'uploadNone' : 'uploadNobodyTitle')}</p>
      {own && scored && <p className={`r-verdict-points${earned === 0n ? ' none' : ''}`} aria-hidden="true">{earned < 0n ? points(earned) : `+${points(earned)}`}</p>}
      <p className="r-verdict-sub" role="status">{sub}</p>
    </div>
    {scored && <PhonePlace state={state} stage={stage} />}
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
