import type { ReactNode } from 'react';
import { ResultPoints } from '../room/reveal-stage.js';
import '../minigames/shared/phone-result.css';
import './phone-card.css';

/**
 * How your round ended, on your phone (canvas page 74): your medal on the edge of the card, your points, one fact, and
 * where you stand in the game.
 */
export function PhoneResultCard({ place, earned, fact, note, foot }: { /** Null: no medal. */ place: number | null; /** In thousandths, as the server counts. */ earned: bigint; fact: string; /** A smaller line under the fact. */ note?: string | null; foot?: ReactNode }) {
  return <div className={`pm-card${place === null ? '' : ' has-medal'}`}>
    {place !== null && <span className={`mg-medal${place <= 3 ? ` is-${place}` : ''}`} aria-hidden="true">{place}</span>}
    <div className="pm-middle">{earned === 0n ? <b className="r-verdict-points is-none">0</b> : <ResultPoints earned={earned} />}
      <p className="pm-fact" role="status">{fact}</p>{note && <p className="pm-note">{note}</p>}</div>
    {foot}
  </div>;
}
