import { useTexts } from '../i18n/texts.js';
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
export function RoomGone({ reason, game, code }: { reason: 'closed' | 'seat'; game?: string | undefined; code?: string | undefined }) {
  const g = useTexts(ROOM_GONE_TEXTS);
  if (reason === 'seat') return <StatePage icon="smartphone" tone="danger" title={g('seatTitle')} text={g('seatText')}
    actions={<Button label={g('joinAgain')} size="lg" full onClick={() => location.replace(code ? `/?code=${code}` : '/')} />} />;
  return <StatePage icon="door-open" title={g('closedTitle')} text={game ? g('closedText', { game }) : g('closedTextPlain')}
    actions={<Button label={g('joinAnother')} size="lg" full onClick={() => location.replace('/')} />} />;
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
