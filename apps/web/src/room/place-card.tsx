import type { RoomSnapshot } from '@party/contracts';
import { Icon } from '../presentation/icons.js';
import { Avatar } from '../players/avatar.js';
import { translate, type TextKeyOf } from '../i18n/texts.js';
import { ordinal } from '../i18n/ordinal.js';
import { phoneSheets } from '../room-extras/phone-line.js';
import { placeChange } from './place-change.js';
import './place-card.css';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
const r = (key: TextKeyOf<'room'>, values?: Record<string, string | number>) => translate('room', key, values);

/** Whole points with thousands (1,250), exact: 1,000 milli-points are one point; minus as −5. */
export function wholePoints(milli: bigint): string {
  const negative = milli < 0n; const digits = String(negative ? -milli : milli).padStart(4, '0'); const fraction = digits.slice(-3).replace(/0+$/, '');
  return `${negative ? '−' : ''}${Number(digits.slice(0, -3)).toLocaleString('en')}${fraction ? `.${fraction}` : ''}`;
}

/**
 * Phone, under every result (page 53): your place, how it moved, your total, and the gap to the player just ahead of you
 * (or just behind you when you lead) as a line between your two faces. Tapping it opens Scores with everyone's points
 * this round. Nothing when the room hides scores or nobody has points yet.
 */
export function PlaceCard({ state, stage, trophy = false }: { state: RoomSnapshot; stage: Stage; /** A trophy before the place, where the card is part of another one (the maps). */ trophy?: boolean }) {
  const self = state.selfPlayerId ?? '';
  if (!state.settings.showScores || !self || !state.view.standings.length) return null;
  const standing = placeChange(state.view.standings, stage.reveal?.awards ?? [], state.players.map(player => player.id), self);
  const totals = new Map(state.players.map(player => [player.id, 0n])); for (const row of state.view.standings) totals.set(row.playerId, BigInt(row.amountMilli));
  // Leading: the nearest one behind you, on the left; otherwise the one to catch, on the right.
  const behind = standing.ahead ? null : [...totals].filter(([id, total]) => id !== self && total <= standing.total).sort((a, b) => a[1] > b[1] ? -1 : a[1] < b[1] ? 1 : 0)[0];
  const other = standing.ahead?.playerId ?? behind?.[0];
  const gap = standing.ahead ? standing.ahead.by : behind ? standing.total - behind[1] : null;
  const face = (id: string | undefined, you: boolean) => { const player = state.players.find(entry => entry.id === id);
    return player ? <span className={`pc-face${you ? ' is-you' : ''}`}><Avatar look={player.look} size={34} /></span> : <span className="pc-face" />; };
  const otherName = state.players.find(player => player.id === other)?.displayName ?? '';
  const me = face(self, true); const them = face(other, false);
  // The button's name is what it shows, with the words around it for screen readers (“2nd place, 1,240 points. All scores”).
  const [before = '', between = '', after = ''] = r('placeCardLabel', { place: '\u0000', points: '\u0000' }).split('\u0000');
  const hidden = (text: string) => text.trim() ? <span className="visually-hidden">{text}</span> : null;
  return <button type="button" className="place-card" onClick={() => phoneSheets.open('scores')}>
    <span className="pc-top">
      {trophy && <Icon name="trophy" size={24} className="pc-trophy" />}
      {hidden(before)}<b className="pc-place">{ordinal(standing.place)}</b>{hidden(between)}
      {standing.moved !== 0 && <span className={`pc-move ${standing.moved > 0 ? 'is-up' : 'is-down'}`}><Icon name={standing.moved > 0 ? 'arrow-up' : 'arrow-down'} size={16} />
        <span className="visually-hidden">{r(standing.moved > 0 ? 'movedUp' : 'movedDown')} </span>{Math.abs(standing.moved)}</span>}
      <span className="pc-fill" />
      <b className="pc-total">{wholePoints(standing.total)}</b>{hidden(after)}<Icon name="chevron-right" size={18} />
    </span>
    {other && gap !== null && <span className="pc-gap">
      {standing.ahead ? me : them}
      <span className="pc-line"><span className="pc-by" aria-hidden="true">{standing.ahead || gap === 0n ? wholePoints(gap) : `+${wholePoints(gap)}`}</span></span>
      {standing.ahead ? them : me}
      <span className="visually-hidden">{standing.ahead ? r('behind', { points: wholePoints(gap), name: otherName }) : r('leadBy', { points: wholePoints(gap), name: otherName })}</span>
    </span>}
  </button>;
}
