import { useEffect, useState } from 'react';
import { PlayedRoomsSchema, type PlayedRooms } from '@party/contracts';
import { roomApi } from '../room/api.js';
import { ListRow } from '../ui/list-row.js';
import { useTexts } from '../i18n/texts.js';
import { useShortDate } from '../hosting/game-activity.js';

/**
 * My games → Played games: the owner's finished games whose files are still kept, newest first. Opening one gets a
 * read-only pass to that room and shows its gallery, as the players saw it on their end screen.
 */
export function PlayedGames() {
  const t = useTexts('gallery'); const shortDate = useShortDate();
  const [rooms, setRooms] = useState<PlayedRooms | null>(null); const [error, setError] = useState(false); const [opening, setOpening] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    roomApi<unknown>('/api/host/played').then(data => { if (live) setRooms(PlayedRoomsSchema.parse(data)); }, () => { if (live) setError(true); });
    return () => { live = false; };
  }, []);
  const open = (sessionId: string) => {
    setOpening(sessionId);
    roomApi(`/api/host/played/${sessionId}/open`, {}).then(() => location.assign(`/?gallery=${sessionId}`), () => { setOpening(null); setError(true); });
  };
  if (error) return <p role="alert" className="error">{t('playedFailed')}</p>;
  if (!rooms) return <p role="status" className="played-note">{t('loading')}</p>;
  if (!rooms.length) return <p className="played-note">{t('playedNone')}</p>;
  return <div className="played-list" role="list" aria-label={t('playedTitle')}>{rooms.map(room => <div key={room.sessionId} role="listitem">
    <ListRow icon="gallery-horizontal-end" title={room.title} disabled={opening !== null}
      sub={[shortDate(room.endedAt), t(room.players === 1 ? 'playerOne' : 'playerMany', { count: room.players }), t(room.files === 1 ? 'fileOne' : 'fileMany', { count: room.files }),
        t('keptUntilShort', { date: shortDate(room.keptUntil) })].join(' · ')}
      onClick={() => open(room.sessionId)} />
  </div>)}</div>;
}
