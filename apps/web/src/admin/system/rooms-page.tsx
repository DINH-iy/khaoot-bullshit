import { useEffect, useRef, useState } from 'react';
import { AdminRoomsSchema, ArcadeGameSchema, formatRoomCode, type AdminRooms } from '@party/contracts';
import { roomApi } from '../../room/api.js';
import { useTexts } from '../../i18n/texts.js';
import { Button } from '../../ui/button.js';
import { gameName } from '../../presentation/game-names.js';
import { AdminHeaderActions, useRefreshCounts } from '../admin-shell.js';
import { AdminSeg } from '../admin-ui.js';
import { ConfirmDialog } from '../people/person-dialogs.js';
import { explain, type SystemT } from './system-shared.js';
import './system.css';

type Room = AdminRooms['rooms'][number];
type Tab = 'live' | 'practice' | 'arcade' | 'all';
const TABS = ['live', 'practice', 'arcade', 'all'] as const;
const TAB_TEXT = { live: 'tabLive', practice: 'tabPractice', arcade: 'tabArcade', all: 'tabAll' } as const;
const tabOf = (room: Room): Exclude<Tab, 'all'> => room.kind === 'game' ? 'live' : room.kind === 'arcade' ? 'arcade' : 'practice';

/** The State column: a dot in the room's colour and its word (board Adm_rooms). */
function state(t: SystemT, room: Room): { tone: string; text: string } {
  if (room.kind === 'arcade') return { tone: 'arcade', text: t('stateArcade') };
  if (room.kind === 'rehearsal') return { tone: 'muted', text: t('stateRehearsal') };
  if (room.kind === 'tryout') return { tone: 'muted', text: t('stateTryout') };
  return room.status === 'LOBBY' ? { tone: 'waiting', text: t('stateWaiting') } : room.status === 'PAUSED' ? { tone: 'paused', text: t('statePaused') }
    : room.status === 'FINISHED' ? { tone: 'muted', text: t('stateFinished') } : { tone: 'ok', text: t('statePlaying') };
}
/** The Game column's second line: where the room is now. */
function line(t: SystemT, room: Room) {
  if (room.kind === 'arcade') { const game = ArcadeGameSchema.safeParse(room.game); return t('lineArcade', { game: game.success ? gameName(game.data) : room.game ?? '' }); }
  if (room.kind === 'tryout') return t('lineTryout');
  if (room.kind === 'rehearsal' && room.testBench) return room.players === 1 ? t('lineBenchOne') : t('lineBench', { count: room.players });
  if (room.status === 'LOBBY') return t('lineLobby');
  if (room.status === 'PAUSED') return t('linePaused');
  if (room.kind === 'rehearsal') return t('linePractice');
  return room.round ? t('lineRound', { number: room.round }) : t('linePlaying');
}
export function openFor(t: SystemT, openedAt: string, now = Date.now()) {
  const minutes = Math.floor((now - Date.parse(openedAt)) / 60_000);
  if (minutes < 1) return t('openForNow');
  if (minutes < 60) return t('openForMinutes', { count: minutes });
  if (minutes < 48 * 60) return t('openForHours', { hours: Math.floor(minutes / 60), minutes: String(minutes % 60).padStart(2, '0') });
  return t('openForDays', { count: Math.floor(minutes / 1440) });
}

/**
 * Admin → Live rooms (board Adm_rooms): every room still open, as a table that refreshes every 5 seconds. Tabs split
 * games (Live) from practice rooms and arcade rounds. The owner can step into their own games as host and close any room.
 */
export function RoomsPage() {
  const t = useTexts('admin-system'); const refreshCounts = useRefreshCounts();
  const [data, setData] = useState<AdminRooms>(); const [error, setError] = useState(''); const [tab, setTab] = useState<Tab>('live');
  const [closing, setClosing] = useState<Room | null>(null); const [entering, setEntering] = useState<string | null>(null);
  const live = useRef<number | null>(null);
  const load = () => roomApi<unknown>('/api/host/admin/rooms').then(raw => {
    const rooms = AdminRoomsSchema.parse(raw); setData(rooms); setError('');
    // The sidebar's “3” follows the list at once, not only every 30 s.
    const games = rooms.rooms.filter(room => room.kind === 'game').length;
    if (live.current !== null && live.current !== games) refreshCounts();
    live.current = games;
  }).catch(cause => setError(explain(t, cause)));
  useEffect(() => { void load(); const timer = setInterval(() => void load(), 5000); return () => clearInterval(timer); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const enter = (room: Room) => { setEntering(room.sessionId); void roomApi(`/api/host/rooms/${room.sessionId}/enter`, {}).then(() => { location.href = `/?room=${room.sessionId}`; })
    .catch(cause => { setError(explain(t, cause)); setEntering(null); }); };
  const shown = (data?.rooms ?? []).filter(room => tab === 'all' || tabOf(room) === tab);
  const now = Date.now();

  // Refresh spins while it loads (docs/design/style.md › Icons show the state they control).
  const [refreshing, setRefreshing] = useState(false);
  return <div className="sy-page">
    <AdminHeaderActions><Button kind="secondary" icon="refresh-cw" label={t('refresh')} busy={refreshing}
      onClick={() => { setRefreshing(true); refreshCounts(); void load().finally(() => setRefreshing(false)); }} /></AdminHeaderActions>
    <div className="sy-bar">
      <AdminSeg label={t('roomsTabs')} mode="filter" value={tab} onChange={setTab} options={TABS.map(value => ({ value, label: t(TAB_TEXT[value]) }))} />
      <span className="aui-sub sy-right">{t('roomsUpdates')}</span>
    </div>
    {error && <p role="alert" className="aui-error">{error}</p>}
    {!data && !error && <p role="status" className="aui-sub">{t('loading')}</p>}
    {data && <div className="aui-card sy-table sy-rooms" role="table" aria-label={t('tabAll')}>
      <div className="aui-th" role="row">
        <span role="columnheader" className="sy-code">{t('colRoom')}</span><span role="columnheader" className="sy-grow">{t('colGame')}</span>
        <span role="columnheader" className="sy-host">{t('colHost')}</span><span role="columnheader" className="sy-state">{t('colState')}</span>
        <span role="columnheader" className="sy-players num">{t('colPlayers')}</span><span role="columnheader" className="sy-open num">{t('colOpenFor')}</span>
        <span role="columnheader" className="sy-acts"><span className="visually-hidden">{t('closeAction')}</span></span>
      </div>
      {shown.map(room => { const code = room.roomCode ? formatRoomCode(room.roomCode) : '—'; const st = state(t, room);
        return <div key={room.sessionId} className="aui-row sy-room" role="row">
          <span role="cell" className="sy-code">{code}</span>
          <span role="cell" className="sy-grow sy-two"><span className="aui-ell sy-title">{room.title}</span><span className="aui-sub aui-ell">{line(t, room)}</span></span>
          <span role="cell" className="sy-host aui-ell">{room.host === null ? t('you') : room.kind === 'arcade' ? t('leader', { name: room.host }) : room.host}</span>
          <span role="cell" className="sy-state"><span className={`aui-dot tone-${st.tone}`} aria-hidden="true" />{st.text}</span>
          <span role="cell" className="sy-players num">{room.players}</span>
          <span role="cell" className="sy-open num aui-muted">{openFor(t, room.openedAt, now)}</span>
          <span role="cell" className="sy-acts">
            {room.yours && room.kind === 'game' && <Button kind="secondary" size="sm" label={t('openAsHost')} busy={entering === room.sessionId} onClick={() => enter(room)} />}
            <Button kind="ghost" size="sm" className="sy-danger" label={t('closeRoom')} onClick={() => setClosing(room)} />
          </span>
        </div>; })}
      {!shown.length && <p className="sy-empty aui-sub">{data.rooms.length ? t('noRoomsHere') : t('noRooms')}</p>}
    </div>}
    {closing && <ConfirmDialog title={t('closeAsk', { code: closing.roomCode ? formatRoomCode(closing.roomCode) : closing.title })} sub={t('closeAskSub')} action={t('closeAction')}
      onClose={() => setClosing(null)} onConfirm={() => roomApi(`/api/host/admin/rooms/${closing.sessionId}/close`, {}).then(() => { refreshCounts(); return load(); })} />}
  </div>;
}
