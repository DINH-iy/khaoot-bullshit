import { useEffect, useState } from 'react';
import type { RoomSnapshot } from '@party/contracts';
import { translate } from '../i18n/texts.js';
import './round-card.css';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;

/** Whether the round card of this scene still shows (server clock, so every screen ends it together). */
export function useRoundCard(stage: Stage | null | undefined, clockOffset: number): boolean {
  const until = stage?.roundCardUntil ? Date.parse(stage.roundCardUntil) : null;
  const left = () => until === null ? 0 : until - (Date.now() + clockOffset);
  const [shown, setShown] = useState(() => left() > 0);
  useEffect(() => {
    const ms = left(); setShown(ms > 0);
    if (ms <= 0) return;
    const timeout = setTimeout(() => setShown(false), ms);
    return () => clearTimeout(timeout);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [until, clockOffset]);
  return shown;
}

/**
 * The round switch: a short card in the game's look before a scene that starts a new round, on the shared screen and
 * the phones (and in the host's preview). Round, its number, and the round's name when it has one.
 */
export function RoundCard({ round }: { round: NonNullable<Stage['round']> }) {
  return <div className="round-card" role="status" aria-label={round.name ? `${translate('room', 'roundN', { number: round.number })} · ${round.name}` : translate('room', 'roundN', { number: round.number })}>
    <div className="round-card-burst" aria-hidden="true" />
    <div className="round-card-inner" aria-hidden="true">
      <span className="round-card-kicker">{translate('room', 'roundKicker')}</span>
      <span className="round-card-number">{round.number}</span>
      {round.name && <span className="round-card-name">{round.name}</span>}
    </div>
  </div>;
}
