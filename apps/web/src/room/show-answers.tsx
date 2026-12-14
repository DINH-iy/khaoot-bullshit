import type { RoomSnapshot, ShownAnswers } from '@party/contracts';
import { defaultLook } from '@party/contracts';
import { withRound } from './question-stage.js';
import { translate, type TextKeyOf } from '../i18n/texts.js';
import { Avatar } from '../players/avatar.js';
import { Icon } from '../presentation/icons.js';
import { PagedResultList } from '../ui/paged-result-list.js';
import { BallotContent } from './vote.js';
import { teamName } from './teams.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Send = (type: string, extra?: Record<string, unknown>) => void;
type Card = ShownAnswers['entries'][number];
const a = (key: TextKeyOf<'answers-scene'>, values?: Record<string, string | number>) => translate('answers-scene', key, values);
const r = (key: TextKeyOf<'room'>, values?: Record<string, string | number>) => translate('room', key, values);
/** Past this many cards the shared screen shows “3 of 40” without a dot per card. */
const MAX_DOTS = 20;

/**
 * What the room sees. The host's view carries every card with names; the host's own frame shows it as the shared
 * screen does: skipped cards left out, one at a time up to the card shown, names only as the scene allows.
 */
export function screenAnswers(answers: ShownAnswers, host: boolean): ShownAnswers {
  if (!host) return answers;
  const kept = answers.entries.map((card, at) => ({ card, at })).filter(({ card }) => !card.skipped);
  const upTo = answers.layout === 'one' ? kept.filter(({ at }) => at <= answers.index) : kept;
  const entries = upTo.map(({ card: { skipped: _skipped, named, playerId, teamId, ...card } }) =>
    answers.names === 'shown' || (answers.names === 'host' && named) ? { ...card, ...(playerId ? { playerId } : {}), ...(teamId ? { teamId } : {}) } : card);
  return { ...answers, entries, total: kept.length, index: Math.max(0, entries.length - 1) };
}

const nameOf = (state: RoomSnapshot, card: Card) => card.teamId ? teamName(state, card.teamId) : card.playerId ? state.players.find(player => player.id === card.playerId)?.displayName ?? translate('play', 'formerPlayer') : null;
const byKey = (card: Card) => card.content.kind === 'drawing' ? 'drawnBy' as const : card.content.kind === 'media' ? 'sentBy' as const : 'writtenBy' as const;

/** The shared screen (and the host's frame) and the phones: one card at a time, or every card at once. */
export function AnswersBoard({ state, stage, board }: { state: RoomSnapshot; stage: Stage; board: boolean }) {
  if (!stage.answers) return null;
  const answers = screenAnswers(stage.answers, state.role === 'host');
  if (!answers.entries.length) return <p className="wait-note">{a('none')}</p>;
  const sessionId = state.view.sessionId;
  if (answers.layout === 'all') {
    const tiles = answers.entries.some(card => card.content.kind !== 'text');
    const rows = answers.entries.map((card, index) => { const name = nameOf(state, card); const label = a('answerN', { number: index + 1 });
      return <li key={card.submissionId} className="ballot-entry shown-answer">
        <span className="ballot-num" aria-hidden="true">{index + 1}</span><span className="ballot-name visually-hidden">{label}</span>
        <BallotContent sessionId={sessionId} entry={{ submissionId: card.submissionId, own: false, content: card.content }} label={label} />
        {name && <span className="shown-answer-by">{name}</span>}</li>; });
    return <section className="answers-show" aria-label={a('answers')}>
      {board && <div className="q-screen-head"><p className="q-screen-chip">{withRound(stage, stage.prompt)}</p><p className="s-count" role="status">{answers.total === 1 ? a('countOne') : a('countAll', { count: answers.total })}</p></div>}
      <PagedResultList key={stage.id} rows={rows} className={`ballot ballot-${tiles ? 'tiles' : 'rows'}`} pageSize={board ? 8 : rows.length} /></section>;
  }
  const card = answers.entries[answers.index]!; const name = nameOf(state, card);
  const look = card.playerId ? state.players.find(player => player.id === card.playerId)?.look ?? defaultLook(card.playerId) : null;
  const label = a('answerN', { number: answers.index + 1 });
  const count = a('cardOf', { current: answers.index + 1, total: answers.total });
  if (!board) return <section className="answers-show answers-phone" aria-label={a('answers')}>
    <p className="s-count" role="status">{count}</p>
    <div className={`answers-phone-card${card.content.kind === 'text' ? ' is-text' : ''}`} key={card.submissionId}>
      <BallotContent sessionId={sessionId} entry={{ submissionId: card.submissionId, own: false, content: card.content }} label={label} /></div>
    <p className="answers-phone-by">{name ? <><span>{r(byKey(card))}</span> <strong>{name}</strong></> : answers.names === 'host' ? a('whoWrote') : null}</p>
  </section>;
  return <div className="card-board answers-show" role="region" aria-label={a('answers')}>
    <div className="q-screen-head"><p className="q-screen-chip">{withRound(stage, stage.prompt)}</p><p className="s-count" role="status">{count}</p></div>
    <div className="card-board-main" key={card.submissionId}>
      <div className={`card-board-picture${card.content.kind === 'text' ? ' is-text' : ''}`}>
        {card.content.kind === 'text' ? card.content.text : <BallotContent sessionId={sessionId} entry={{ submissionId: card.submissionId, own: false, content: card.content }} label={label} />}</div>
      {(name || answers.names === 'host') && <div className="card-board-by">
        {name ? <><span className="card-board-label">{r(byKey(card))}</span>
          <span className="card-board-name">{look && <Avatar look={look} size={56} />}<strong>{name}</strong></span></>
          : <span className="card-board-name answers-who"><Icon name="circle-help" size={40} /><strong>{a('whoWrote')}</strong></span>}</div>}
    </div>
    {answers.total <= MAX_DOTS && <div className="card-board-dots" aria-hidden="true">{Array.from({ length: answers.total }, (_, at) => <span key={at} data-state={at === answers.index ? 'now' : at < answers.index ? 'seen' : undefined} />)}</div>}
  </div>;
}

/**
 * The host's list of every card (app colours): which one is on screen, and per card Show (one at a time), Show name
 * (when the host names them) and Skip or Bring back. Moving on to the next card is the big button (Next answer).
 */
export function AnswersHostPanel({ state, stage, disabled, send }: { state: RoomSnapshot; stage: Stage; disabled: boolean; send: Send }) {
  const answers = stage.answers; if (!answers) return null;
  const one = answers.layout === 'one';
  const previous = one ? answers.entries.findLastIndex((card, at) => at < answers.index && !card.skipped) : -1;
  const preview = (card: Card) => card.content.kind === 'text' ? card.content.text : a(card.content.kind === 'drawing' ? 'drawing' : card.content.mediaKind === 'video' ? 'video' : 'picture');
  return <section className="answers-host" aria-label={a('hostTitle')}>
    <div className="answers-host-head"><h3>{a('hostTitle')}</h3>
      {one && <button type="button" className="small-button with-icon" disabled={disabled || previous < 0} onClick={() => send('answers.show', { stageRunId: stage.id, index: previous })}><Icon name="chevron-left" size={16} />{a('previous')}</button>}</div>
    {!answers.entries.length ? <p>{a('none')}</p> : <ol className="plain-list answers-host-list">{answers.entries.map((card, at) => {
      const name = nameOf(state, card); const now = one && at === answers.index;
      return <li key={card.submissionId} aria-current={now || undefined} data-skipped={card.skipped || undefined}>
        <span className="answers-host-num" aria-hidden="true">{at + 1}</span>
        <span className="answers-host-text"><span className="answers-host-answer">{preview(card)}</span>
          <span className="answers-host-meta">{[name, now ? a('onScreen') : null, card.skipped ? a('skipped') : null, answers.names === 'host' && card.named ? a('named') : null].filter(Boolean).join(' · ')}</span></span>
        <span className="answers-host-actions">
          {one && !now && !card.skipped && <button type="button" className="small-button" disabled={disabled} aria-label={a('showN', { number: at + 1 })} onClick={() => send('answers.show', { stageRunId: stage.id, index: at })}>{a('show')}</button>}
          {answers.names === 'host' && !card.named && !card.skipped && <button type="button" className="small-button" disabled={disabled} aria-label={a('showNameN', { number: at + 1 })} onClick={() => send('answers.card', { stageRunId: stage.id, submissionId: card.submissionId, named: true })}>{a('showName')}</button>}
          <button type="button" className="small-button" disabled={disabled} aria-label={a(card.skipped ? 'bringBackN' : 'skipN', { number: at + 1 })}
            onClick={() => send('answers.card', { stageRunId: stage.id, submissionId: card.submissionId, skipped: !card.skipped })}>{a(card.skipped ? 'bringBack' : 'skip')}</button></span>
      </li>; })}</ol>}
  </section>;
}

/** The host's next card (one at a time): the card after the one shown that is not skipped, or null at the last. */
export function nextAnswer(stage: Stage): number | null {
  const answers = stage.answers; if (!answers || answers.layout !== 'one') return null;
  const next = answers.entries.findIndex((card, at) => at > answers.index && !card.skipped);
  return next >= 0 ? next : null;
}
