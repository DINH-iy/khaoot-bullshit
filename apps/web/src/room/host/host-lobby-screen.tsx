import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from 'react';
import { formatRoomCode, type FilesState, type MusicProgress, type RoomFiles, type RoomSnapshot } from '@party/contracts';
import { Icon } from '../../presentation/icons.js';
import { Avatar } from '../../players/avatar.js';
import { useTexts, type TextKeyOf, type Translate } from '../../i18n/texts.js';
import { roomApi } from '../api.js';
import { HostMusicPanel } from '../host-music-controls.js';
import { HostPhonePicker, PlayerTools } from '../host-player-list.js';
import { ExpectedPeople } from '../room-people.js';
import { JoinQr, publicJoinUrl } from '../join-qr.js';
import { filterPlayers, HOST_LIST_SEARCH_FROM, type PlayerFilter } from '../../ui/growing-lists.js';
import { HostBar } from './host-bar.js';
import { useAnchored, type MenuItem } from './round-tools.js';
import { rowName } from './running-order.js';
import type { HostStep } from './host-room.js';
import { countReady, FaceRing, FilesText, NO_FILES, ReadyCheck, ReadyLine, ReadyNote } from '../../getting-ready/host-ready.js';
import './host-room.css';
import './host-lobby-screen.css';

type Send = (type: string, extra?: Record<string, unknown>) => void;
type Player = RoomSnapshot['players'][number];
type T = Translate<TextKeyOf<'host-lobby'>>;

/**
 * The host's lobby (canvas page 15, boards LobbyHost, LobbyHostRequest, LobbyHost30, and on a phone LobbyHostPhone,
 * …PhonePlayers): the same top bar as during the game; the players on the left, each with a ••• for their tools; on
 * the right the big Start, what is ready, how to invite and what phones do while waiting. On a phone: the code, the
 * checks and the players behind one row, with Start pinned at the bottom. Colours are the app's (light or dark), not the game's.
 */
export function HostLobbyScreen({ connectionMenu, files = NO_FILES, state, disabled, connection, menu, send, onError, start, onSettings, onInvite, requests, benchHref, music, playersRef, className, style, rootRef, children }: {
  state: RoomSnapshot; files?: RoomFiles | undefined; disabled: boolean; connection: { ok: boolean; slow: boolean }; menu: readonly MenuItem[]; send: Send; onError: (message: string) => void;
  start: HostStep | null; onSettings: (tab?: 'sound' | 'waiting' | 'host') => void; onInvite: () => void; requests: ReactNode; benchHref: string | undefined;
  connectionMenu?: ReactNode; music: MusicProgress | null | undefined; playersRef?: Ref<HTMLDivElement>; className: string; style?: CSSProperties | undefined; rootRef?: Ref<HTMLElement>; children?: ReactNode;
}) {
  const t = useTexts('host-lobby'); const hr = useTexts('host-room'); const g = useTexts('growing-lists'); const gr = useTexts('getting-ready');
  const [people, setPeople] = useState(false); const [sheet, setSheet] = useState(false);
  const [query, setQuery] = useState(''); const [filter, setFilter] = useState<PlayerFilter>('all');
  const fresh = useFresh(state.players);
  const url = publicJoinUrl(location.origin, state.roomCode);
  const copy = () => navigator.clipboard.writeText(url);
  const many = state.players.length >= HOST_LIST_SEARCH_FROM;
  const loading = countReady(state.players, files).waiting;
  // The filter Getting ready is there only while someone is in it.
  const chosen = filter === 'loading' && !loading.length ? 'all' : filter;
  const shown = many ? filterPlayers(state.players, query, chosen, new Set(loading.map(player => player.id))) : state.players;
  const away = state.players.filter(player => !player.connected).length;
  const first = state.runningOrder?.find(row => row.state === 'next');
  const count = t(state.players.length === 1 ? 'playersOne' : 'playersCount', { count: state.players.length });
  const requestCount = state.seatRequests.length + (state.nameRequests?.length ?? 0);
  const connText = !connection.ok ? hr('offline') : connection.slow ? hr('slow') : `${hr('connected')} · ${t('inLobby')}`;
  // Space starts the game, as the key on the button says (not while typing or in a dialog).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== ' ' || event.repeat || event.metaKey || event.ctrlKey || event.altKey || !start || disabled || start.blocked) return;
      const target = event.target as HTMLElement;
      if (target.closest('input, textarea, select, button, a, [role=dialog], [role=menu], [contenteditable=true]')) return;
      event.preventDefault(); start.run();
    };
    document.addEventListener('keydown', onKey); return () => document.removeEventListener('keydown', onKey);
  }, [start, disabled]);

  const list = <>
    {many && <div className="hl-search">
      <label className="hl-find"><Icon name="search" size={14} /><input type="search" aria-label={g('findPlayer')} placeholder={g('findPlayer')} value={query} onChange={event => setQuery(event.target.value)} /></label>
      <div className="hl-filters" role="group" aria-label={g('whichPlayers')}>
        {([['all', g('allPlayers', { count: state.players.length })], ...(loading.length ? [['loading', gr('filter', { count: loading.length })] as const] : []), ['away', g('reconnecting', { count: away })]] as const).map(([value, label]) =>
          <button key={value} type="button" aria-pressed={chosen === value} onClick={() => setFilter(value)}>{label}</button>)}
      </div>
    </div>}
    {many && !shown.length && <p role="status" className="hl-hint">{g('noMatch', { query })}</p>}
    <div ref={playersRef} role="list" className={`hl-players${many ? ' is-many' : ''}`}>
      {shown.map(player => <LobbyRow key={player.id} player={player} files={files.players[player.id]} fresh={fresh.has(player.id)} state={state} disabled={disabled} send={send} onError={onError} t={t} />)}
    </div>
  </>;
  const peopleButton = (short: boolean) => (state.expected !== undefined) && <button type="button" className="hr-ghost hl-people-button" aria-expanded={people} onClick={() => setPeople(!people)}>{t(people ? 'hidePeople' : short ? 'addPeopleShort' : 'addPeople')}</button>;

  return <main ref={rootRef} className={`hr hl ${className}`} style={style}>
    <HostBar state={state} menu={menu} stateText={connText} tone={!connection.ok || connection.slow ? 'warn' : 'ok'} code={{ title: t('copyJoin'), run: copy, copy: true }} onSettings={() => onSettings()} connection={connectionMenu} />
    <div className="hl-body">
      <section className="hl-main" aria-labelledby="lobby-heading">
        {requests}
        <div className="hl-head"><h2 id="lobby-heading">{t('players', { count: state.players.length })}</h2><ReadyLine players={state.players} files={files} />{peopleButton(false)}</div>
        {people && <div className="hl-people"><ExpectedPeople state={state} sessionId={state.view.sessionId} onError={onError} /></div>}
        {list}
        <p className="hl-hint">{t('hint')}</p>
        <div className="hl-host-phone"><HostPhonePicker state={state} disabled={disabled} onError={onError} /></div>
      </section>
      <aside className="hl-side" aria-label={t('checks')}>
        {start && <button type="button" className="hl-start" disabled={disabled || start.blocked} onClick={start.run}>
          <span className="hl-start-main"><Icon name="play" size={18} />{start.label}<kbd aria-hidden="true">{t('space')}</kbd></span>
          <span className="hl-start-sub">{first ? t('startFirst', { players: count, name: rowName(first, hr) }) : count}</span></button>}
        <LobbyChecks files={files} onPlayers={() => setSheet(true)} state={state} music={music} onScreen={onInvite} onError={onError} onBefore={() => onSettings('host')} t={t} />
        <button type="button" className="hl-code-card" onClick={onInvite}>
          <span className="hl-code-qr"><JoinQr origin={location.origin} roomCode={state.roomCode} link={false} copy={false} /></span>
          <span className="hl-code-text"><small>{t('codeShare')}</small><strong>{formatRoomCode(state.roomCode)}</strong></span></button>
        <section className="hl-card hl-invite" aria-labelledby="hl-invite-heading"><h3 id="hl-invite-heading">{t('invite')}</h3>
          <div className="hl-invite-row"><span className="hl-qr"><JoinQr origin={location.origin} roomCode={state.roomCode} link={false} copy={false} /></span>
            <span className="hl-invite-text"><span>{location.host} · code <strong>{formatRoomCode(state.roomCode)}</strong></span>
              <CopyButton text={url} label={t('copyLink')} done={hr('copied')} /></span></div>
        </section>
        <WaitingCard state={state} disabled={disabled} onError={onError} t={t} />
        <button type="button" className="hl-players-row" onClick={() => setSheet(true)} aria-haspopup="dialog">
          <span className="hl-faces" aria-hidden="true">{state.players.slice(0, 5).map(player => countReady(state.players, files).total ? <span key={player.id} className="hl-face"><FaceRing files={files.players[player.id]} size={38} /><Avatar look={player.look} size={30} /><span className={`hl-dot${player.connected ? '' : ' is-off'}`} /></span> : <Avatar key={player.id} look={player.look} size={28} />)}</span>
          <span className="hl-players-count">{count}</span>
          {requestCount > 0 && <span className="hl-badge">{t(requestCount === 1 ? 'requestsOne' : 'requestsN', { count: requestCount })}</span>}
          <Icon name="chevron-right" size={14} /></button>
        <span className="hr-grow" />
        {benchHref && <a className="hl-bench" href={benchHref} target="_blank" rel="noreferrer">{t('bench')}<Icon name="external-link" size={13} /></a>}
      </aside>
    </div>
    {start && <div className="hl-dock"><button type="button" className="hl-start" disabled={disabled || start.blocked} onClick={start.run}><span className="hl-start-main"><Icon name="play" size={18} />{start.label}</span></button></div>}
    {sheet && <PlayersSheet onClose={() => setSheet(false)} title={t('players', { count: state.players.length })} action={peopleButton(true)}>
      <ReadyNote players={state.players} files={files} />
      {requests}
      {people && <div className="hl-people"><ExpectedPeople state={state} sessionId={state.view.sessionId} onError={onError} /></div>}
      {list}
      <div className="hl-host-phone"><HostPhonePicker state={state} disabled={disabled} onError={onError} /></div>
    </PlayersSheet>}
    {children}
  </main>;
}

/** Players who joined in the last few seconds: their row is outlined and says *Just joined* (not those already in when the page opened). */
function useFresh(players: readonly Player[]): Set<string> {
  const seen = useRef<Set<string> | null>(null); const [fresh, setFresh] = useState<Map<string, number>>(new Map());
  useEffect(() => {
    if (!seen.current) { seen.current = new Set(players.map(player => player.id)); return; }
    const added = players.filter(player => !seen.current!.has(player.id));
    if (!added.length) return;
    added.forEach(player => seen.current!.add(player.id));
    setFresh(current => { const next = new Map(current); added.forEach(player => next.set(player.id, Date.now())); return next; });
  }, [players]);
  useEffect(() => {
    if (!fresh.size) return;
    const timer = setTimeout(() => setFresh(current => new Map([...current].filter(([, at]) => Date.now() - at < 8000))), 8000);
    return () => clearTimeout(timer);
  }, [fresh]);
  return new Set(fresh.keys());
}

/** One player (board LobbyHost): face with the connection dot, name, how they are in; ••• opens their tools. */
function LobbyRow({ player, files, fresh, state, disabled, send, onError, t }: { player: Player; files: FilesState | undefined; fresh: boolean; state: RoomSnapshot; disabled: boolean; send: Send; onError: (message: string) => void; t: T }) {
  const { open, setOpen, box } = useAnchored(); const h = useTexts('host');
  const status = !player.connected ? 'away' : fresh ? 'new' : 'phone';
  return <div ref={box} role="listitem" className={`hl-row is-${status}${open ? ' is-open' : ''}`}>
    <span className="hl-face"><FaceRing files={files} /><Avatar look={player.look} size={36} /><span className="hl-dot" aria-hidden="true" /></span>
    <span className="hl-row-text"><span className="hl-name">{player.displayName}</span><span className="visually-hidden"> · {h(player.connected ? 'connected' : 'disconnected')} · </span><span className={`hl-state${status === 'phone' && files && (files.state === 'ready' || files.state === 'simple') ? ' has-tick' : ''}`}>{status === 'phone' && files ? <FilesText files={files} /> : t(status === 'away' ? 'stAway' : status === 'new' ? 'stNew' : 'stPhone')}</span></span>
    <button type="button" className="hr-ghost hr-icon hl-manage" aria-label={t('manage', { name: player.displayName })} aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="ellipsis" size={16} /></button>
    {open && <div className="hr-pop hl-tools" role="dialog" aria-label={t('manage', { name: player.displayName })}>
      <PlayerTools player={player} state={state} disabled={disabled} send={(type, extra) => send(type, extra)} onError={onError} /></div>}
  </div>;
}

/** What is ready before the start (board LobbyHost): the shared screen, the music (with its controls behind *Change*), anyone reconnecting, the side games. */
function LobbyChecks({ files, onPlayers, state, music, onScreen, onError, onBefore, t }: { files: RoomFiles; onPlayers: () => void; state: RoomSnapshot; music: MusicProgress | null | undefined; onScreen: () => void; onError: (message: string) => void; onBefore: () => void; t: T }) {
  const away = state.players.filter(player => !player.connected);
  const { open, setOpen, box } = useAnchored();
  const track = state.view.music?.playlist[0]?.title;
  const s = state.settings; const gr = useTexts('getting-ready');
  // The shared screen's own download: a line under it, only for the host.
  const screen = state.displayConnected && files.screen && files.screen.state !== 'ready' ? gr(files.screen.state === 'simple' ? 'simplerMap' : files.screen.state === 'slow' ? 'hostSlow' : 'gettingMap') : null;
  // The game's files on the shared screen (load-game-media.ts): a signal only, Start never waits for it (owner, 1 Jan 2027).
  const media = state.displayConnected ? files.screenMedia : null;
  const loading = !media ? null : media.done + media.failed < media.total ? t('screenLoading', { done: media.done, total: media.total })
    : media.failed ? t('screenLoadedSome', { done: media.done, total: media.total }) : t('screenLoaded', { total: media.total });
  return <ul className="hl-card hl-checks" aria-label={t('checks')}>
    <ReadyCheck players={state.players} files={files} onOpen={onPlayers} />
    {state.players.length === 0 && <Check ok={false} title={t('nobody')} sub={t('nobodySub')} />}
    <Check ok={state.displayConnected === true} title={t(state.displayConnected ? 'screenOn' : 'screenOff')} sub={screen ?? loading ?? t(state.displayConnected ? 'screenName' : 'screenOffSub')}
      action={state.displayConnected ? undefined : <button type="button" className="hl-act" onClick={onScreen}>{t('openScreen')}</button>} />
    {state.view.music && <Check ok={s.music !== false} title={t(s.music !== false ? 'musicOn' : 'musicOff')}
      sub={s.music !== false ? (track ? t('musicLine', { track, volume: s.musicVolume }) : `${s.musicVolume}%`) : t('musicLineOff')}
      action={<div ref={box} className="hr-anchor"><button type="button" className="hl-act" aria-expanded={open} onClick={() => setOpen(!open)}>{t('change')}</button>
        {open && <div className="hr-pop hl-music-pop" role="dialog" aria-label={t('musicOn')}><HostMusicPanel key={state.view.sessionId} state={state} progress={music} onError={onError} /></div>}</div>} />}
    {away.length > 0 && <Check ok={false} title={away.length === 1 ? t('away', { name: away[0]!.displayName }) : t('awayMany', { count: away.length })} sub={t('awaySub')} />}
    {/* Who wrote this? with answers from before the game: whether they are uploaded yet (Room settings → Host). */}
    {state.beforeAnswers && <Check ok={state.beforeAnswers.count > 0} title={state.beforeAnswers.count ? t('beforeIn', { count: state.beforeAnswers.count, people: state.beforeAnswers.names.length }) : t('beforeNone')}
      sub={t('beforeSub')} action={<button type="button" className="hl-act" onClick={onBefore}>{state.beforeAnswers.count ? t('change') : t('beforeUpload')}</button>} />}
    <Check ok title={t(!s.sideGames ? 'sideOff' : s.chips ? 'sideChips' : 'sideOn')} sub={t(!s.sideGames ? 'sideOffSub' : s.chips ? 'withChips' : 'noChips')} />
  </ul>;
}

function Check({ ok, title, sub, action }: { ok: boolean; title: string; sub: string; action?: ReactNode }) {
  return <li className={ok ? 'is-ok' : 'is-warn'}><span className="hl-mark" aria-hidden="true"><Icon name={ok ? 'check' : 'circle-alert'} size={13} /></span>
    <span className="hl-check-text"><strong>{title}</strong><small>{sub}</small></span>{action}</li>;
}

/** Phones while waiting (board LobbyHost): side games, and chips with them. Saved for this room at once. */
function WaitingCard({ state, disabled, onError, t }: { state: RoomSnapshot; disabled: boolean; onError: (message: string) => void; t: T }) {
  const s = state.settings;
  const change = (fields: Record<string, unknown>) => { void roomApi(`/api/rooms/${state.view.sessionId}/settings`, fields).catch(() => onError(t('settingFailed'))); };
  const rows = [
    { key: 'side', label: t('sideGames'), sub: t('sideGamesSub'), on: s.sideGames, flip: () => change({ sideGames: !s.sideGames }), off: false },
    { key: 'chips', label: t('withChipsTitle'), sub: t('withChips'), on: s.sideGames && s.chips, flip: () => change({ chips: !s.chips }), off: !s.sideGames },
  ];
  return <section className="hl-card hl-waiting" aria-labelledby="hl-waiting-heading"><h3 id="hl-waiting-heading">{t('waitingTitle')}</h3>
    {rows.map(row => <div key={row.key} className="hr-switch-row">
      <span className="hr-switch-text"><span id={`hl-set-${row.key}`}>{row.label}</span><small>{row.sub}</small></span>
      <button type="button" role="switch" className="hr-switch" aria-checked={row.on} aria-labelledby={`hl-set-${row.key}`} disabled={disabled || row.off} onClick={row.flip} />
    </div>)}
  </section>;
}

function CopyButton({ text, label, done }: { text: string; label: string; done: string }) {
  const [copied, setCopied] = useState(false);
  return <><button type="button" className="hl-act" onClick={() => { void navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1600); }).catch(() => undefined); }}>
    {copied ? done : label}</button><span className="visually-hidden" role="status">{copied ? done : ''}</span></>;
}

/** The players as a sheet from the bottom on a phone (board LobbyHostPhonePlayers). */
function PlayersSheet({ title, action, onClose, children }: { title: string; action: ReactNode; onClose: () => void; children: ReactNode }) {
  const t = useTexts('host-lobby');
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => { panel.current?.focus(); }, []);
  return <div className="hr-scrim hl-scrim" onPointerDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div ref={panel} tabIndex={-1} className="hl-sheet" role="dialog" aria-modal="true" aria-labelledby="hl-sheet-title" onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); onClose(); } }}>
      <span className="hl-grip" aria-hidden="true" />
      <div className="hl-sheet-head"><h2 id="hl-sheet-title">{title}</h2>{action}<button type="button" className="hr-ghost hr-icon" aria-label={t('close')} onClick={onClose}><Icon name="x" size={18} /></button></div>
      <div className="hl-sheet-body">{children}</div>
    </div>
  </div>;
}
