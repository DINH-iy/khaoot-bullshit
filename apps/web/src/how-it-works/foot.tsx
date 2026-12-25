import type { ReactNode } from 'react';
import type { RoomSnapshot } from '@party/contracts';
import { Avatar } from '../players/avatar.js';
import { Icon } from '../presentation/icons.js';
import { TimeFill } from '../room/time-fill.js';
import { clock } from '../minigames/shared/frame/kit.js';
import { translate } from '../i18n/texts.js';

type Player = RoomSnapshot['players'][number];
/** Up to this many players everyone has a face; with more, the newest who are ready and a count. */
const EVERYONE = 8, NEWEST = 6;

/** Who is ready, as faces: grey is not ready, colour with a tick is ready. */
function Faces({ players, readyIds, total }: { players: Player[]; readyIds: string[]; total: number }) {
  const ready = new Set(readyIds);
  if (players.length <= EVERYONE) return <div className="how-faces">{players.map(player => <span key={player.id} className={`how-face${ready.has(player.id) ? ' is-ready' : ''}`}>
    <Avatar look={player.look} size={66} />{ready.has(player.id) && <span className="how-tick"><Icon name="check" size={16} /></span>}</span>)}</div>;
  const known = new Map(players.map(player => [player.id, player])); const newest = readyIds.map(id => known.get(id)).filter(player => player !== undefined).reverse();
  // Nobody ready yet: the row starts grey and fills from the left.
  const shown = [...newest, ...players.filter(player => !ready.has(player.id))].slice(0, NEWEST);
  return <div className="how-faces is-many"><span className="how-faces-row">{shown.map(player => <span key={player.id} className={`how-face${ready.has(player.id) ? ' is-ready' : ''}`}><Avatar look={player.look} size={66} /></span>)}</span>
    <b>{newest.length}<span> / {total}</span></b></div>;
}

/** The time a round takes, as How it works writes it: 30, or 1:30 from a minute. */
export const howTime = (seconds: number) => seconds >= 60 ? clock(seconds * 1000) : String(seconds);

/**
 * The bottom of the shared screen's How it works: who is ready, what the round has (`right`: its time or its points), and
 * the Ready time running out as a line without a number. It never moves while the poster changes to the steps.
 */
export function HowFoot({ state, stage, remaining, right }: { state: RoomSnapshot; stage: NonNullable<RoomSnapshot['view']['stage']>; remaining: number | null; right?: ReactNode }) {
  const explain = stage.explain!; const total = stage.eligibleCount || state.players.length; const readyIds = explain.readyIds;
  const share = explain.auto && remaining !== null ? Math.max(0, Math.min(1, remaining / (explain.readyMs ?? 15_000))) : null;
  return <>
    <div className="how-foot">{explain.screenOnly ? <span /> : <div aria-hidden="true"><Faces players={state.players} readyIds={readyIds} total={total} /></div>}{right}</div>
    {!explain.screenOnly && <p className="visually-hidden" role="status">{translate('minigame-kit', 'readyLinePaused', { count: readyIds.length, total })}</p>}
    {share !== null && <span className="how-line" aria-hidden="true"><TimeFill share={share} left={remaining ?? 0} running={stage.pausedRemainingMs == null} /></span>}
  </>;
}
