import { useId, useState } from 'react';
import { useTexts } from '../i18n/texts.js';
import { ordinal } from '../i18n/ordinal.js';
import { formatPoints } from './results.js';
import { formatRoomCode } from '@party/contracts';
import { Icon } from '../presentation/icons.js';
import { JoinQr } from './join-qr.js';
import { Button } from '../ui/button.js';
import { StatePage } from '../ui/state-page.js';
import { ROOM_GONE_TEXTS } from './room-gone.text.js';
import './room-gone.css';

/**
 * A phone whose room ended for it: the host closed the room (board StRoomGone), or its seat was taken over on
 * another phone (StDenied). Instead of a silent jump to the start page, it says what happened and offers the way back.
 */
/** The last standings the phone saw, with names: who came where (ties share a place). */
export interface FinalScores { selfId: string | null; rows: { playerId: string; name: string; amountMilli: string }[] }

export function RoomGone({ reason, game, code, scores }: { reason: 'closed' | 'seat'; game?: string | undefined; code?: string | undefined; scores?: FinalScores | undefined }) {
  const g = useTexts(ROOM_GONE_TEXTS); const [open, setOpen] = useState(false); const listId = useId();
  if (reason === 'seat') return <StatePage icon="smartphone" tone="danger" title={g('seatTitle')} text={g('seatText')}
    actions={<Button label={g('joinAgain')} size="lg" full onClick={() => location.replace(code ? `/?code=${code}` : '/')} />} />;
  const rows = [...(scores?.rows ?? [])].sort((a, b) => Number(BigInt(b.amountMilli) - BigInt(a.amountMilli)));
  const placeOf = (milli: string) => 1 + rows.filter(row => BigInt(row.amountMilli) > BigInt(milli)).length;
  const mine = rows.find(row => row.playerId === scores?.selfId);
  const ended = game ? g('closedText', { game }) : g('closedTextPlain');
  // Board StRoomGone: where you ended, and the final scores behind a button (they open in place, under it).
  return <StatePage icon="door-open" title={g('closedTitle')} text={mine ? `${ended} ${g('youCame', { place: ordinal(placeOf(mine.amountMilli)), points: formatPoints(mine.amountMilli) })}` : ended}
    actions={<><Button label={g('joinAnother')} size="lg" full onClick={() => location.replace('/')} />
      {rows.length > 0 && <button type="button" className="ui-button ui-press secondary lg full room-gone-scores-toggle" aria-expanded={open} aria-controls={listId} onClick={() => setOpen(now => !now)}>{g(open ? 'hideScores' : 'finalScores')}</button>}
      {open && <ol id={listId} className="room-gone-scores" aria-label={g('finalList')}>{rows.map(row => <li key={row.playerId} data-self={row.playerId === scores?.selfId || undefined}>
        <span className="room-gone-place">{ordinal(placeOf(row.amountMilli))}</span><span className="room-gone-name">{row.name}</span><span className="room-gone-points">{formatPoints(row.amountMilli)}</span></li>)}</ol>}</>} />;
}

/** Phone: the connection dropped (board StOffline). An answer not yet confirmed is kept and sent on reconnecting. */
export function OfflineBanner({ kept }: { kept: boolean }) {
  const g = useTexts(ROOM_GONE_TEXTS);
  return <div className="offline-banner" role="status"><Icon name="loader-circle" size={20} className="offline-spin" />
    <p><strong>{g('offline')}</strong><span>{g(kept ? 'offlineKept' : 'offlineSafe')}</span></p></div>;
}

/** Shared screen: its connection dropped (board StTv). The code and QR stay, so people can still join on their phones. */
export function ScreenOffline({ roomCode, attempt }: { roomCode: string; attempt: number }) {
  const g = useTexts(ROOM_GONE_TEXTS);
  return <div className="screen-offline" role="status">
    <div className="screen-offline-text">
      <p className="screen-offline-kicker"><Icon name="loader-circle" size={20} className="offline-spin" />{attempt > 0 ? g('tvAttempt', { count: attempt }) : g('tvReconnecting')}</p>
      <h2>{g('tvTitle')}</h2>
      <p>{g('tvText')}</p>
    </div>
    <div className="screen-offline-card"><JoinQr origin={location.origin} roomCode={roomCode} link={false} copy={false} />
      <strong>{formatRoomCode(roomCode)}</strong><span>{g('tvJoinable')}</span></div>
  </div>;
}
