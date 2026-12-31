import { useEffect, useState } from 'react';
import { PlayedAnswersSchema, PlayedRoomsSchema, type PlayedRooms } from '@party/contracts';
import { roomApi } from '../room/api.js';
import { Button } from '../ui/button.js';
import { ListRow } from '../ui/list-row.js';
import { useTexts } from '../i18n/texts.js';
import { useShortDate } from '../hosting/game-activity.js';
import { answersFileName, answersWorkbook } from './answers-file.js';
import { saveBlob } from './files.js';

/**
 * My games → Played games: the owner's finished games, newest first. Opening one gets a read-only pass to that room and
 * shows its gallery, as the players saw it on their end screen. The button beside it saves every answer of the game as a
 * spreadsheet, also once the game's files are gone.
 */
export function PlayedGames() {
  const t = useTexts('gallery'); const shortDate = useShortDate();
  const [rooms, setRooms] = useState<PlayedRooms | null>(null); const [error, setError] = useState(false); const [opening, setOpening] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null); const [note, setNote] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    roomApi<unknown>('/api/host/played').then(data => { if (live) setRooms(PlayedRoomsSchema.parse(data)); }, () => { if (live) setError(true); });
    return () => { live = false; };
  }, []);
  const open = (sessionId: string) => {
    setOpening(sessionId);
    roomApi(`/api/host/played/${sessionId}/open`, {}).then(() => location.assign(`/?gallery=${sessionId}`), () => { setOpening(null); setError(true); });
  };
  const saveAnswers = (sessionId: string) => {
    setSaving(sessionId); setNote(null);
    roomApi<unknown>(`/api/host/played/${sessionId}/answers`, undefined, 'POST', 20_000).then(data => {
      const answers = PlayedAnswersSchema.parse(data);
      if (answers.questions.length) saveBlob(answersWorkbook(answers), answersFileName(answers)); else setNote(t('answersNone', { title: answers.title }));
    }).catch(() => setNote(t('answersFailed'))).finally(() => setSaving(null));
  };
  if (error) return <p role="alert" className="error">{t('playedFailed')}</p>;
  if (!rooms) return <p role="status" className="played-note">{t('loading')}</p>;
  if (!rooms.length) return <p className="played-note">{t('playedNone')}</p>;
  return <>{note && <p role="status" className="played-note">{note}</p>}<div className="played-list" role="list" aria-label={t('playedTitle')}>{rooms.map(room => <div key={room.sessionId} role="listitem" className="played-row">
    <ListRow icon="gallery-horizontal-end" title={room.title} disabled={opening !== null}
      sub={[shortDate(room.endedAt), t(room.players === 1 ? 'playerOne' : 'playerMany', { count: room.players }),
        ...(room.keptUntil ? [t(room.files === 1 ? 'fileOne' : 'fileMany', { count: room.files }), t('keptUntilShort', { date: shortDate(room.keptUntil) })] : [])].join(' · ')}
      onClick={() => open(room.sessionId)} />
    <Button kind="ghost" icon="file-text" label={t('answers')} busy={saving === room.sessionId} disabled={saving !== null} onClick={() => saveAnswers(room.sessionId)} />
  </div>)}</div></>;
}
