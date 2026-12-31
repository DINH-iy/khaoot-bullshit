import { Dropdown } from '../ui/dropdown.js';
import { useListMotion } from '../ui/motion-hooks.js';
import { useEffect, useRef, useState, type Ref } from 'react';
import { createPortal } from 'react-dom';
import type { RoomSnapshot } from '@party/contracts';
import { Button } from '../ui/button.js';
import { Dialog } from '../ui/dialog.js';
import { CopyIcon, useQr } from './join-qr.js';
import { Avatar } from '../players/avatar.js';
import { LookBuilder, sendPhoto } from '../players/look-builder.js';
import { Icon } from '../presentation/icons.js';
import { useTexts } from '../i18n/texts.js';
import { roomApi } from './api.js';
import { filterPlayers, HOST_LIST_SEARCH_FROM, type PlayerFilter } from '../ui/growing-lists.js';

type Player = RoomSnapshot['players'][number];

export function HostPlayerList({ state, disabled, send, onError, listRef }: {
  state: RoomSnapshot; disabled: boolean; send: (type: string, extra: Record<string, unknown>) => void;
  onError: (message: string) => void; listRef?: Ref<HTMLUListElement>;
}) {
  const h = useTexts('host'); const t = useTexts('roomManagement');
  const [editing, setEditing] = useState<string>();
  // Past 12 players: find a player by name, or show only those reconnecting.
  const g = useTexts('growing-lists');
  const [query, setQuery] = useState(''); const [filter, setFilter] = useState<PlayerFilter>('all');
  const searchable = state.players.length >= HOST_LIST_SEARCH_FROM;
  const shown = searchable ? filterPlayers(state.players, query, filter) : state.players;
  const away = state.players.filter(player => !player.connected).length;
  const sessionId = state.view.sessionId;
  const kick = (player: Player, ban: boolean) => {
    if (ban && !confirm(t('banAsk', { name: player.displayName }))) return;
    void roomApi(`/api/rooms/${sessionId}/revoke`, { playerId: player.id, ban }).catch(() => onError(h('revokeFailed')));
  };
  const rows = useRef<HTMLUListElement | null>(null);
  useListMotion(rows, shown.map(player => player.id).join());
  const setList = (node: HTMLUListElement | null) => { rows.current = node; if (typeof listRef === 'function') listRef(node); else if (listRef) (listRef as { current: HTMLUListElement | null }).current = node; };
  return <><HostPhonePicker state={state} disabled={disabled} onError={onError} />
  {searchable && <div className="host-player-search">
    <input type="search" aria-label={g('findPlayer')} placeholder={g('findPlayer')} value={query} onChange={event => setQuery(event.target.value)} />
    <div className="host-player-filter" role="group" aria-label={g('whichPlayers')}>
      {([['all', g('allPlayers', { count: state.players.length })], ['away', g('reconnecting', { count: away })]] as const).map(([value, label]) =>
        <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>)}
    </div>
  </div>}
  {searchable && !shown.length && <p role="status">{g('noMatch', { query })}</p>}
  <ul ref={setList} className="host-player-list">{shown.map(player => <li key={player.id} data-flip-key={player.id} className={player.connected ? 'online' : 'offline'}>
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
  const rounds = useTexts('roundControls'); const [assigning, setAssigning] = useState(false);
  return <><label className="host-phone-picker">{rounds('hostPhone')}
    <Dropdown disabled={disabled || assigning} value={state.hostPhonePlayerId ?? ''} onChange={value => {
      setAssigning(true);
      void roomApi(`/api/rooms/${state.view.sessionId}/host-phone`, { playerId: value || null })
        .catch(() => onError(rounds('hostPhoneFailed'))).finally(() => setAssigning(false));
    }} options={[{ value: '', label: rounds('none') }, ...state.players.map(player => ({ value: player.id, label: player.displayName, disabled: !player.connected }))]} /></label>
    {!state.remote && <HostRemote state={state} disabled={disabled} onError={onError} />}</>;
}

/**
 * The host's own phone as a second host screen, without playing: a link of its own (as a QR). The phone has the host's
 * controls but no seat, team or score. *Stop remote* ends every remote of the room. Not offered on the phone itself.
 */
function HostRemote({ state, disabled, onError }: { state: RoomSnapshot; disabled: boolean; onError: (message: string) => void }) {
  const t = useTexts('remote'); const [url, setUrl] = useState(''); const [busy, setBusy] = useState(false);
  const sessionId = state.view.sessionId;
  const open = () => {
    setBusy(true);
    void roomApi<{ token: string }>(`/api/rooms/${sessionId}/remote`, {}).then(result => setUrl(`${location.origin}/?room=${sessionId}#access=${result.token}`))
      .catch(() => onError(t('failed'))).finally(() => setBusy(false));
  };
  const stop = () => {
    setBusy(true);
    void roomApi(`/api/rooms/${sessionId}/remote/stop`, {}).then(() => setUrl('')).catch(() => onError(t('stopFailed'))).finally(() => setBusy(false));
  };
  return <div className="host-remote">
    {state.remoteConnected && <span className="host-remote-on"><Icon name="smartphone" size={16} />{t('connected')}</span>}
    <div className="host-remote-buttons">
      <Button kind="secondary" size="sm" icon="smartphone" label={t('use')} busy={busy} disabled={disabled} onClick={open} />
      {state.remoteConnected && <Button kind="secondary" size="sm" label={t('stop')} disabled={disabled || busy} onClick={stop} />}
    </div>
    {url && createPortal(<div className="ui-scheme"><Dialog title={t('scanTitle')} sub={t('scanSub')} width={420} onClose={() => setUrl('')}
      primary={{ label: t('done'), onClick: () => setUrl('') }}><RemoteQr url={url} /></Dialog></div>, document.body)}
  </div>;
}

function RemoteQr({ url }: { url: string }) {
  const t = useTexts('remote'); const image = useQr(url);
  return <div className="host-remote-qr">
    {image ? <img src={image.src} width={240} height={240} alt={t('qrLabel')} /> : null}
    <p className="host-remote-link"><span>{t('orLink')}</span><CopyIcon text={url} label={t('copy')} icon="link" /></p>
    <p className="host-remote-private"><Icon name="lock" size={14} />{t('private')}</p>
  </div>;
}

/**
 * One player's tools, opened from the ••• of a row in the host's Players tab (board HostRoomClosed): rename or a new
 * photo, change their look in the character builder or give them a new random one, remove their picture, and take
 * them out of the room (or ban, for a signed-in person).
 */
export function PlayerTools({ player, state, disabled, send, onError }: {
  player: Player; state: RoomSnapshot; disabled: boolean; send: (type: string, extra: Record<string, unknown>) => void; onError: (message: string) => void;
}) {
  const h = useTexts('host'); const t = useTexts('roomManagement'); const hr = useTexts('host-room');
  const sessionId = state.view.sessionId;
  const kick = (ban: boolean) => {
    if (ban && !confirm(t('banAsk', { name: player.displayName }))) return;
    void roomApi(`/api/rooms/${sessionId}/revoke`, { playerId: player.id, ban }).catch(() => onError(h('revokeFailed')));
  };
  const [renaming, setRenaming] = useState(false);
  // The character builder opens over the whole host screen (inside the room's root, which carries its styles).
  const anchor = useRef<HTMLDivElement>(null); const [lookRoot, setLookRoot] = useState<HTMLElement | null>(null);
  const randomLook = () => { if (confirm(hr('randomLookAsk', { name: player.displayName }))) send('player.moderate', { playerId: player.id, randomLook: true }); };
  const lookSheet = lookRoot && createPortal(<div className="look-sheet" data-popup-backdrop role="dialog" aria-modal="true" aria-labelledby="look-builder-heading"
    onKeyDown={event => { if (event.key === 'Escape') setLookRoot(null); }}>
    <LookBuilder initial={player.look} name={player.displayName} busy={disabled} sessionId={sessionId} playerId={player.id}
      onCancel={() => setLookRoot(null)} onSave={look => { send('player.moderate', { playerId: player.id, look }); setLookRoot(null); }} />
  </div>, lookRoot);
  // A menu as on board LobbyHostRequest; *Rename or new photo* opens the form in its place.
  if (renaming) return <div className="player-tools">
    <PlayerModeration key={player.id} player={player} disabled={disabled} sessionId={sessionId}
      change={fields => send('player.moderate', { playerId: player.id, ...fields })} onError={onError} />
  </div>;
  return <div ref={anchor} className="player-tools player-tools-menu" role="group" aria-label={hr('manage', { name: player.displayName })}>
    <button type="button" onClick={() => setRenaming(true)}><Icon name="pencil" size={15} />{hr('renameMenu')}</button>
    <button type="button" disabled={disabled} onClick={() => setLookRoot(anchor.current?.closest<HTMLElement>('main.room') ?? null)}><Icon name="palette" size={15} />{hr('lookMenu')}</button>
    <button type="button" disabled={disabled} onClick={randomLook}><Icon name="dices" size={15} />{hr('randomLookMenu')}</button>
    {player.look.picture && <button type="button" disabled={disabled} onClick={() => send('player.removePicture', { playerId: player.id })}><Icon name="image" size={15} />{h('removePicture')}</button>}
    <span className="player-tools-sep" aria-hidden="true" />
    <button type="button" className="is-danger" disabled={disabled} aria-label={h('kickOut', { name: player.displayName })} onClick={() => kick(false)}><Icon name="log-out" size={15} />{hr('kickMenu')}</button>
    {player.canBan && <button type="button" className="is-danger" disabled={disabled} onClick={() => kick(true)}><Icon name="ban" size={15} />{hr('banMenu')}</button>}
    {lookSheet}
  </div>;
}

function PlayerModeration({ player, sessionId, disabled, change, onError, onBan }: {
  player: Player; sessionId: string; disabled: boolean; change: (fields: { displayName?: string; photoId?: string }) => void;
  onError: (message: string) => void; onBan?: () => void;
}) {
  const t = useTexts('roomManagement'); const look = useTexts('look-builder');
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
    <label className="look-file moderation-photo">{uploading ? <Icon name="loader-circle" size={16} className="join-spinner" /> : <Icon name="image" size={16} />}{look(uploading ? 'sending' : 'choosePhoto')}
      <input className="visually-hidden" type="file" accept="image/png,image/jpeg,image/webp" disabled={disabled || uploading} onChange={event => {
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
