import { Dropdown } from '../ui/dropdown.js';
import { useEffect, useState, type Ref } from 'react';
import type { RoomSnapshot } from '@party/contracts';
import { Avatar } from '../players/avatar.js';
import { BUILDER_TEXTS } from '../players/look-builder.text.js';
import { sendPhoto } from '../players/look-builder.js';
import { Icon } from '../presentation/icons.js';
import { useTexts } from '../i18n/texts.js';
import { HOST_TEXTS } from './host.text.js';
import { ROUND_CONTROL_TEXTS } from './round-control.text.js';
import { ROOM_MANAGEMENT_TEXTS } from './room-management.text.js';
import { roomApi } from './api.js';
import { filterPlayers, HOST_LIST_SEARCH_FROM, type PlayerFilter } from '../ui/growing-lists.js';
import { GROWING_TEXTS } from '../ui/growing-lists.text.js';
import { HOST_ROOM_TEXTS } from './host/host-room.text.js';

type Player = RoomSnapshot['players'][number];

export function HostPlayerList({ state, disabled, send, onError, listRef }: {
  state: RoomSnapshot; disabled: boolean; send: (type: string, extra: Record<string, unknown>) => void;
  onError: (message: string) => void; listRef?: Ref<HTMLUListElement>;
}) {
  const h = useTexts(HOST_TEXTS); const t = useTexts(ROOM_MANAGEMENT_TEXTS);
  const [editing, setEditing] = useState<string>();
  // Past 12 players: find a player by name, or show only those reconnecting.
  const g = useTexts(GROWING_TEXTS);
  const [query, setQuery] = useState(''); const [filter, setFilter] = useState<PlayerFilter>('all');
  const searchable = state.players.length >= HOST_LIST_SEARCH_FROM;
  const shown = searchable ? filterPlayers(state.players, query, filter) : state.players;
  const away = state.players.filter(player => !player.connected).length;
  const sessionId = state.view.sessionId;
  const kick = (player: Player, ban: boolean) => {
    if (ban && !confirm(t('banAsk', { name: player.displayName }))) return;
    void roomApi(`/api/rooms/${sessionId}/revoke`, { playerId: player.id, ban }).catch(() => onError(h('revokeFailed')));
  };
  return <><HostPhonePicker state={state} disabled={disabled} onError={onError} />
  {searchable && <div className="host-player-search">
    <input type="search" aria-label={g('findPlayer')} placeholder={g('findPlayer')} value={query} onChange={event => setQuery(event.target.value)} />
    <div className="host-player-filter" role="group" aria-label={g('whichPlayers')}>
      {([['all', g('allPlayers', { count: state.players.length })], ['away', g('reconnecting', { count: away })]] as const).map(([value, label]) =>
        <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>)}
    </div>
  </div>}
  {searchable && !shown.length && <p role="status">{g('noMatch', { query })}</p>}
  <ul ref={listRef} className="host-player-list">{shown.map(player => <li key={player.id} className={player.connected ? 'online' : 'offline'}>
    <div className="host-player-row">
      <div className="host-player-identity">
        <span className="dot" aria-hidden="true" /><Avatar look={player.look} size={28} />
        <span className="host-player-name">{player.displayName}</span><span className="visually-hidden"> · </span>
        <span className="player-state">{h(player.connected ? 'connected' : 'disconnected')}</span>
      </div>
      <div className="host-player-actions">
        {player.look.picture && <button type="button" className="small-button ghost" disabled={disabled} aria-label={h('removePictureOf', { name: player.displayName })}
          onClick={() => send('player.removePicture', { playerId: player.id })}>{h('removePicture')}</button>}
        <button type="button" className="small-button ghost" aria-expanded={editing === player.id}
          onClick={() => setEditing(editing === player.id ? undefined : player.id)}>{t('manage', { name: player.displayName })}</button>
        <button type="button" className="icon-button player-revoke" disabled={disabled} aria-label={h('revokeFor', { name: player.displayName })} title={h('kickOut', { name: player.displayName })}
          onClick={() => kick(player, false)}><Icon name="user-x" /></button>
      </div>
    </div>
    {editing === player.id && <PlayerModeration key={player.id} player={player} disabled={disabled} sessionId={sessionId}
      change={fields => send('player.moderate', { playerId: player.id, ...fields })} onError={onError} onBan={() => kick(player, true)} />}
  </li>)}</ul></>;
}

/** Which player's phone may also run the game (Start, Close answers…) from the phone's own controls. */
export function HostPhonePicker({ state, disabled, onError }: { state: RoomSnapshot; disabled: boolean; onError: (message: string) => void }) {
  const rounds = useTexts(ROUND_CONTROL_TEXTS); const [assigning, setAssigning] = useState(false);
  return <label className="host-phone-picker">{rounds('hostPhone')}
    <Dropdown disabled={disabled || assigning} value={state.hostPhonePlayerId ?? ''} onChange={value => {
      setAssigning(true);
      void roomApi(`/api/rooms/${state.view.sessionId}/host-phone`, { playerId: value || null })
        .catch(() => onError(rounds('hostPhoneFailed'))).finally(() => setAssigning(false));
    }} options={[{ value: '', label: rounds('none') }, ...state.players.map(player => ({ value: player.id, label: player.displayName, disabled: !player.connected }))]} /></label>;
}

/**
 * One player's tools, opened from the ••• of a row in the host's Players tab (board HostRoomClosed): rename or a new
 * photo, remove their picture, and take them out of the room (or ban, for a signed-in person).
 */
export function PlayerTools({ player, state, disabled, send, onError }: {
  player: Player; state: RoomSnapshot; disabled: boolean; send: (type: string, extra: Record<string, unknown>) => void; onError: (message: string) => void;
}) {
  const h = useTexts(HOST_TEXTS); const t = useTexts(ROOM_MANAGEMENT_TEXTS); const hr = useTexts(HOST_ROOM_TEXTS);
  const sessionId = state.view.sessionId;
  const kick = (ban: boolean) => {
    if (ban && !confirm(t('banAsk', { name: player.displayName }))) return;
    void roomApi(`/api/rooms/${sessionId}/revoke`, { playerId: player.id, ban }).catch(() => onError(h('revokeFailed')));
  };
  const [renaming, setRenaming] = useState(false);
  // A menu as on board LobbyHostRequest; *Rename or new photo* opens the form in its place.
  if (renaming) return <div className="player-tools">
    <PlayerModeration key={player.id} player={player} disabled={disabled} sessionId={sessionId}
      change={fields => send('player.moderate', { playerId: player.id, ...fields })} onError={onError} />
  </div>;
  return <div className="player-tools player-tools-menu" role="group" aria-label={hr('manage', { name: player.displayName })}>
    <button type="button" onClick={() => setRenaming(true)}><Icon name="pencil" size={15} />{hr('renameMenu')}</button>
    {player.look.picture && <button type="button" disabled={disabled} onClick={() => send('player.removePicture', { playerId: player.id })}><Icon name="image" size={15} />{h('removePicture')}</button>}
    <span className="player-tools-sep" aria-hidden="true" />
    <button type="button" className="is-danger" disabled={disabled} aria-label={h('kickOut', { name: player.displayName })} onClick={() => kick(false)}><Icon name="log-out" size={15} />{hr('kickMenu')}</button>
    {player.canBan && <button type="button" className="is-danger" disabled={disabled} onClick={() => kick(true)}><Icon name="ban" size={15} />{hr('banMenu')}</button>}
  </div>;
}

function PlayerModeration({ player, sessionId, disabled, change, onError, onBan }: {
  player: Player; sessionId: string; disabled: boolean; change: (fields: { displayName?: string; photoId?: string }) => void;
  onError: (message: string) => void; onBan?: () => void;
}) {
  const t = useTexts(ROOM_MANAGEMENT_TEXTS); const look = useTexts(BUILDER_TEXTS);
  const [name, setName] = useState(player.displayName);
  const [uploading, setUploading] = useState(false);
  const [photoId, setPhotoId] = useState<string>();
  useEffect(() => { setName(player.displayName); }, [player.displayName]);
  const rename = name.trim() && name.trim() !== player.displayName;
  const replace = photoId && player.look.picture?.assetId !== photoId ? photoId : undefined;
  return <form className="player-moderation" onSubmit={event => {
    event.preventDefault();
    if (!disabled && !uploading && (rename || replace)) change({ ...(rename ? { displayName: name.trim() } : {}), ...(replace ? { photoId: replace } : {}) });
  }}>
    <label>{t('name')}<input value={name} maxLength={40} onChange={event => setName(event.target.value)} /></label>
    <label>{look('choosePhoto')}<input type="file" accept="image/png,image/jpeg,image/webp" disabled={disabled || uploading} onChange={event => {
      const file = event.target.files?.[0]; event.target.value = ''; if (!file) return;
      setUploading(true); setPhotoId(undefined);
      void sendPhoto(sessionId, file, player.id).then(setPhotoId).catch(() => onError(t('photoFailed'))).finally(() => setUploading(false));
    }} /></label>
    {replace && <Avatar look={{ ...player.look, picture: { assetId: replace, kind: 'photo' } }} size={44} />}
    <div className="actions">
      <button type="submit" className="primary" disabled={disabled || uploading || (!rename && !replace)}>{t(replace ? 'replacePhoto' : 'saveName')}</button>
      {player.canBan && onBan && <button type="button" className="danger" disabled={disabled || uploading} onClick={onBan}>{t('ban')}</button>}
    </div>
  </form>;
}
