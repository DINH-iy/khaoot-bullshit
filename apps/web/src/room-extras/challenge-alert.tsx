import { useState } from 'react';
import type { Challenge, RoomSnapshot } from '@party/contracts';
import { translate, type TextKeyOf } from '../i18n/texts.js';
import { Icon } from '../presentation/icons.js';
import { ChallengeRow, challengeLines, otherOf } from '../side-games/challenge-row.js';
const x = (key: TextKeyOf<'room-extras'>, values?: Record<string, string | number>) => translate('room-extras', key, values);
import { isMyTurn, st } from '../side-games/side-api.js';

/** What the alert is about: someone challenged you, or it is your move. */
interface Alert { key: string; challenge: Challenge; kind: 'invite' | 'turn' }

/**
 * A banner at the top of the phone when someone challenges this player (or it is
 * their move), visible without opening the menu. It stays until they open the
 * challenges or tap Later. Read when the phone opens and on every challenge update.
 */
export function ChallengeAlert({ state, challenges, needed, onOpen }: { state: RoomSnapshot; challenges: Challenge[]; needed: boolean; onOpen: () => void }) {
  const [dismissed, setDismissed] = useState<string[]>([]);
  const invite = challenges.find(entry => entry.status === 'INVITED' && entry.mine === 'opponent');
  const turn = challenges.find(isMyTurn);
  const alert: Alert | null = invite ? { key: `invite:${invite.id}`, challenge: invite, kind: 'invite' }
    : turn ? { key: `turn:${turn.id}:${turn.updatedAt}`, challenge: turn, kind: 'turn' } : null;
  if (!alert || dismissed.includes(alert.key)) return null;
  const { challenge } = alert; const other = otherOf(challenge);
  const player = state.players.find(entry => entry.id === other);
  const lines = challengeLines(challenge, player?.displayName ?? x('someone'));
  // One row (board 51/06): who and what, × for later and Play; during a round side games are paused, so Play waits.
  return <div className="challenge-alert" role="alert">
    <ChallengeRow player={player} {...lines} highlight>
      <button type="button" className="challenge-round" aria-label={x('later')} onClick={() => setDismissed(keys => [...keys, alert.key])}><Icon name="x" size={18} /></button>
      <button type="button" className="primary challenge-play" disabled={needed} onClick={() => { setDismissed(keys => [...keys, alert.key]); onOpen(); }}>{needed ? x('afterRound') : st('play')}</button>
    </ChallengeRow>
  </div>;
}
