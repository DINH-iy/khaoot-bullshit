import type { Ref } from 'react';
import type { RoomSnapshot } from '@party/contracts';
import { Icon } from '../presentation/icons.js';
import { Avatar } from '../players/avatar.js';
import { translate, type TextKeyOf } from '../i18n/texts.js';
import { StoredDrawing } from '../drawing/drawing-view.js';
import { captainRound } from './question-stage.js';
import './answer-status.css';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Player = RoomSnapshot['players'][number];
type Submitted = NonNullable<RoomSnapshot['view']['ownSubmission']>['value'];
const r = (key: TextKeyOf<'room'>, values?: Record<string, string | number>) => translate('room', key, values);

/** How many faces fit in the row; with more people, the first five and “+N” (board PhoneRound, 53). */
const SLOTS = 6;

/**
 * Phone: the one status row of every round once this phone has answered (page 53, step 10.3). Pinned under what was
 * answered, it shows who has answered (faces in the order the answers came in, an empty ring for who is still busy) and
 * the count. Phones only ever learn who answered, never what. The game's own “Your answer is in!” flashes in the row for
 * a second and stays the row's sentence for screen readers.
 * - `in`: the answer is in; `locked`: the round has closed; `offline`: no connection, the answer goes when it is back;
 *   `late`: time is up and this phone did not answer.
 */
export function AnswerStatus({ stage, players, title, sub, state = 'in', barRef, who, faceless = false }: {
  stage: Stage; players: readonly Player[]; title: string; sub?: string; state?: 'in' | 'locked' | 'offline' | 'late'; barRef?: Ref<HTMLDivElement> | undefined;
  /** Only the count, no faces: in Who wrote this the writer does not guess, so a missing face would give them away. */
  faceless?: boolean;
  /** Someone else than who answered, such as who is ready for how to play. */
  who?: { faces: readonly Player[]; total: number } | undefined;
}) {
  const { faces, total } = who ?? answered(stage, players);
  const count = who ? who.faces.length : captainRound(stage) ? stage.answeredTeamIds?.length ?? stage.submittedCount : stage.submittedCount;
  const more = total > SLOTS ? total - (SLOTS - 1) : 0; const room = more ? SLOTS - 1 : Math.min(total, SLOTS);
  const shown = faces.slice(0, room); const empty = Math.max(0, room - shown.length);
  const icon = state === 'locked' ? 'lock' : state === 'offline' ? 'cloud' : state === 'late' ? 'timer-off' : 'check';
  // The game's own words lead; locked or waiting for the connection is said after them.
  const sentence = state === 'late' ? r('statusTooLateLabel') : title;
  const note = state === 'offline' ? r('statusOffline') : state === 'locked' ? r('statusLocked') : '';
  return <div ref={barRef} role="status" className={`answer-status is-${state}`} data-flash={state === 'in' ? title : undefined}>
    <span className="as-icon" aria-hidden="true"><Icon name={icon} size={22} /></span>
    {state === 'late' ? <span className="as-late" aria-hidden="true">{r('statusTooLate')}</span>
      : faceless ? <span className="as-faces" aria-hidden="true" />
      : <span className="as-faces" aria-hidden="true">
        {shown.map((player, at) => <span key={player.id} className="as-face" style={{ animationDelay: `${at * 90}ms` }}><Avatar look={player.look} size={30} /></span>)}
        {Array.from({ length: empty }, (_, at) => <span key={`empty-${at}`} className="as-slot" />)}
        {more > 0 && <span className="as-more">+{more}</span>}
      </span>}
    {total > 0 && <span className="as-count" aria-hidden="true"><b>{count}</b>/{total}</span>}
    <span className="visually-hidden"><strong>{sentence}</strong>{note && <> {note}.</>}{sub && <> <small>{sub}</small></>}</span>
  </div>;
}

/**
 * Phone, a teammate while the captain has not answered yet (board PhoneRound 12): the captain's face with a crown, three
 * dots and who is choosing, and the team chat to talk it over (no button when chat is off).
 */
export function CaptainStatus({ captain, team, onChat }: { captain: Player | undefined; team: string; onChat?: (() => void) | undefined }) {
  const name = captain?.displayName ?? '…';
  return <div role="status" className="answer-status is-captain" aria-label={r('statusChoosingFor', { name, team })}>
    <span className="as-captain" aria-hidden="true">{captain && <Avatar look={captain.look} size={42} />}<span className="as-crown"><Icon name="crown" size={18} /></span></span>
    <span className="as-dots" aria-hidden="true"><span /><span /><span /></span>
    <strong className="as-choosing">{r('statusChoosing', { name })}</strong>
    {onChat && <button type="button" className="as-chat" aria-label={r('statusTeamChat')} onClick={onChat}><Icon name="message-square" size={22} /></button>}
  </div>;
}

/**
 * What this phone sent stays in view over the status row (page 53: 05 an order, 08 a drawing). Rounds that keep their own
 * answer on screen (tiles, a text, a guess, a vote's ballot) show nothing more here.
 */
export function OwnAnswer({ sessionId, input, value, label }: { sessionId: string; input: Stage['input']; value: Submitted; label: string }) {
  if (value.kind === 'drawing') return <div className="as-drawing"><StoredDrawing sessionId={sessionId} assetIds={[value.assetId]} label={label} /></div>;
  if (value.kind === 'order' && input?.kind === 'order') {
    const labels = new Map(input.items.map(item => [item.key, item.label]));
    return <ol className="as-order" aria-label={label}>{value.keys.map((key, at) => <li key={key}><span className="as-order-n" aria-hidden="true">{at + 1}</span>{labels.get(key) ?? key}</li>)}</ol>;
  }
  return null;
}

/** Who has answered, in the order their answers came in, and how many can. In a captain round only the captains answer. */
function answered(stage: Stage, players: readonly Player[]) {
  if (captainRound(stage)) {
    const teams = stage.teams!.teams.filter(team => team.captainId);
    const ids = teams.filter(team => team.teamId && stage.answeredTeamIds?.includes(team.teamId)).map(team => team.captainId!);
    return { faces: ids.flatMap(id => players.filter(player => player.id === id)), total: teams.length };
  }
  const faces = (stage.answeredIds ?? []).flatMap(id => players.filter(player => player.id === id));
  return { faces, total: Math.max(stage.eligibleCount, faces.length) };
}
