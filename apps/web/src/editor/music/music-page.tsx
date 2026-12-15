import { useCallback, useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { COUNTDOWN_SOUND_SECONDS, EVENT_CUE_MAX_SECONDS, MediaLibrarySchema, sceneMediaUrl, type GameMusic, type GameRoomSettings, type LibraryItem, type ListedLibraryItem } from '@party/contracts';
import { roomApi } from '../../room/api.js';
import { useTexts } from '../../i18n/texts.js';
import { Icon } from '../../presentation/icons.js';
import { songClock, useSongLengths } from '../../presentation/song-length.js';
import { usePhone } from '../../ui/use-phone.js';
import { RoundSoundControls } from '../../room-extras/audio-controls.js';
import { MediaLibraryDialog } from '../scene/fields/media-field.js';
import { SongPicker } from '../scene/fields/song-picker.js';
import { Mixer } from '../../mixer/mixer.js';
import { sceneEntries, sceneMoments } from '../../mixer/mixer-model.js';
import type { Definition } from '../model.js';
import { usePlaylistPlayer } from './playlist-player.js';
import './music-page.css';

type Track = GameMusic['tracks'][number];
type Tab = 'music' | 'moments' | 'sets';
const PLAYLIST_MAX = 30;

/**
 * Music & sounds (owner, 14 Dec 2026; board MU_page, page 36), from the editor's menu: the game's background playlist,
 * the moment sounds every scene plays (a scene's Music tab can choose its own), and the library's sound sets: each
 * folder of songs and sounds, one of which plays at random wherever the folder is chosen. Desktop: the playlist on the
 * left, moments and sets on the right; phone: a tab for each.
 */
export function MusicPage({ definition, onChange, readOnly, onLibrary, onClose }: {
  definition: Definition; onChange: (next: Definition, group?: string) => void; readOnly: boolean; onLibrary: () => void; onClose: () => void;
}) {
  const t = useTexts('music-page');
  const phone = usePhone();
  const title = useId();
  const box = useRef<HTMLDivElement>(null);
  const room = (definition['room'] as GameRoomSettings | undefined) ?? {};
  const [library, setLibrary] = useState<ListedLibraryItem[] | 'failed'>();
  const [tab, setTab] = useState<Tab>('music');
  // A portal like the media library's (not a native modal dialog): the library and the mixer it opens stack above it.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    box.current?.querySelector<HTMLElement>('h2')?.focus();
    return () => { opener?.focus?.(); };
  }, []);
  const load = useCallback(() => {
    setLibrary(undefined);
    void roomApi('/api/host/media').then(data => setLibrary(MediaLibrarySchema.parse(data).items.filter(item => item.kind === 'audio'))).catch(() => setLibrary('failed'));
  }, []);
  useEffect(load, [load]);
  const songs = Array.isArray(library) ? library : undefined;
  // A song added from here that the list has not seen yet (uploaded or saved in the library): read the library again.
  const ids = ((definition['music'] as { tracks?: Track[] } | undefined)?.tracks ?? []).map(track => track.id);
  const unknown = songs ? ids.find(id => !songs.some(song => song.id === id)) : undefined;
  useEffect(() => {
    if (!unknown) return;
    void roomApi('/api/host/media').then(data => setLibrary(MediaLibrarySchema.parse(data).items.filter(item => item.kind === 'audio'))).catch(() => undefined);
  }, [unknown]);
  const setCues = (eventCues: GameRoomSettings['eventCues']) => {
    const nextRoom: GameRoomSettings = { ...room };
    if (eventCues && Object.values(eventCues).some(choice => choice !== undefined)) nextRoom.eventCues = eventCues; else delete nextRoom.eventCues;
    const next = { ...definition };
    if (Object.keys(nextRoom).length) next['room'] = nextRoom; else delete next['room'];
    onChange(next, 'room');
  };
  const folders = [...new Set((songs ?? []).flatMap(song => song.folder ? [song.folder] : []))].sort((a, b) => a.localeCompare(b));
  const playlist = <Playlist definition={definition} onChange={onChange} readOnly={readOnly} songs={songs} failed={library === 'failed'} retry={load} phone={phone} folders={folders} />;
  const moments = <section className="mp-moments" aria-labelledby={`${title}-moments`}>
    <h3 id={`${title}-moments`} className={phone ? 'visually-hidden' : 'mp-label'}>{t('moments')}</h3>
    {room.eventSounds === false && <p className="mp-hint mp-warning" role="status"><Icon name="volume-x" size={14} />{t('momentsOff')}</p>}
    <div className="mixer-sounds"><RoundSoundControls variant="mixer" value={room.eventCues} oldReveal={room.revealSound} disabled={readOnly} onChange={setCues} /></div>
    {!phone && <p className="mp-hint">{t('trimNote', { max: EVENT_CUE_MAX_SECONDS, tick: COUNTDOWN_SOUND_SECONDS })}</p>}
    {phone && <button type="button" className="mp-link-row" onClick={() => setTab('sets')}><span>{t('sets')}</span>
      <small>{folders.length === 1 ? t('folderOne') : t('folderCount', { count: folders.length })}</small><Icon name="chevron-right" size={16} /></button>}
  </section>;
  const sets = <SoundSets definition={definition} songs={songs} failed={library === 'failed'} retry={load} folders={folders} phone={phone} onLibrary={onLibrary} labelId={`${title}-sets`} />;

  return createPortal(<div className="ed-dialog-backdrop music-page-backdrop" onPointerDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div ref={box} className={`music-page${phone ? ' is-phone' : ''}`} role="dialog" aria-modal="true" aria-labelledby={title}
      // Escape in a dialog opened from here (the library, the mixer) closes that one only: they sit outside this box.
      onKeyDown={event => { if (event.key === 'Escape' && !event.defaultPrevented && box.current?.contains(event.target as Node)) { event.stopPropagation(); onClose(); } }}>
      <header className="music-page-head">
        {!phone && <span className="mp-head-icon" aria-hidden="true"><Icon name="music" size={18} /></span>}
        <span className="mp-text"><h2 id={title} tabIndex={-1}>{t('title')}</h2>{!phone && <small>{t('subFor', { game: definition.title })}</small>}</span>
        <button type="button" className="mp-close" aria-label={t('close')} title={t('close')} onClick={onClose}><Icon name="x" size={18} /></button>
      </header>
      {phone && <div className="mp-tabs" role="tablist" aria-label={t('title')}>
        {(['music', 'moments', 'sets'] as const).map(value => <button key={value} type="button" role="tab" aria-selected={tab === value} onClick={() => setTab(value)}>
          {t(value === 'music' ? 'tabMusic' : value === 'moments' ? 'tabMoments' : 'tabSets')}</button>)}
      </div>}
      {/* The playlist keeps its place in the tree on both layouts, so a dialog it opened survives the window turning narrow. */}
      <div className="music-page-body" role={phone ? 'tabpanel' : undefined}>
        {(!phone || tab === 'music') && playlist}
        {phone ? tab === 'moments' ? moments : tab === 'sets' ? sets : null : <aside className="mp-side">{moments}{sets}</aside>}
      </div>
      {phone && tab === 'moments' && <footer className="mp-foot"><span>{t('sameEveryScene')}</span><button type="button" className="mp-primary" onClick={onClose}>{t('done')}</button></footer>}
      {phone && tab === 'sets' && <footer className="mp-foot"><span>{t('setsFoot')}</span><button type="button" className="mp-primary" onClick={onLibrary}>{t('openLibraryShort')}</button></footer>}
    </div>
  </div>, document.querySelector('.editor') ?? document.body);
}

/** The background playlist: in play order, each song with what it plays, ▶, move up and take off; the preview card on top. */
function Playlist({ definition, onChange, readOnly, songs, failed, retry, phone, folders }: {
  definition: Definition; onChange: (next: Definition, group?: string) => void; readOnly: boolean; songs: ListedLibraryItem[] | undefined;
  failed: boolean; retry: () => void; phone: boolean; folders: string[];
}) {
  const t = useTexts('music-page');
  const media = useTexts('editor-media');
  const mx = useTexts('mixer');
  const panel = useTexts('scene-panel');
  const music = definition['music'] as { tracks?: Track[]; shuffle?: boolean; fade?: boolean } | undefined;
  const tracks = music?.tracks ?? [];
  const room = (definition['room'] as GameRoomSettings | undefined) ?? {};
  const player = usePlaylistPlayer(tracks.map(track => track.id));
  const lengths = useSongLengths(tracks.map(track => track.id));
  const [picking, setPicking] = useState(false); const closePicker = useCallback(() => setPicking(false), []);
  const [adding, setAdding] = useState(false);
  const [mixing, setMixing] = useState(false);
  const [open, setOpen] = useState<number>();
  const byId = new Map((songs ?? []).map(song => [song.id, song]));
  const name = (id: string) => byId.get(id)?.name ?? (songs ? media('gone') : '…');
  const options = { ...(music?.shuffle ? { shuffle: true } : {}), ...(music?.fade ? { fade: true } : {}) };
  const set = (next: Track[], extra: { shuffle?: boolean; fade?: boolean } = options) => { const copy = { ...definition }; if (next.length) copy['music'] = { tracks: next, ...extra }; else delete copy['music']; onChange(copy, 'music'); };
  const option = (key: 'shuffle' | 'fade', on: boolean) => { const next: { shuffle?: boolean; fade?: boolean } = { ...options }; if (on) next[key] = true; else delete next[key]; set(tracks, next); };
  const move = (from: number, to: number) => { const next = [...tracks]; const [moved] = next.splice(from, 1); next.splice(to, 0, moved!); set(next); };
  /** A playlist entry plays its song or one of a folder's at random (a sound set, picked once per room). */
  const setFolder = (position: number, folder: string) => set(tracks.map((track, index) => {
    if (index !== position) return track;
    const { folder: _folder, ...rest } = track; return folder ? { ...rest, folder } : rest;
  }));
  const setAutoplay = (on: boolean) => {
    const nextRoom = { ...room };
    if (on) delete nextRoom.lobbyMusicAutoplay; else nextRoom.lobbyMusicAutoplay = false;
    const next = { ...definition };
    if (Object.keys(nextRoom).length) next['room'] = nextRoom; else delete next['room'];
    onChange(next, 'music-autoplay');
  };
  const inFolder = (folder: string) => (songs ?? []).filter(song => song.folder === folder).length;
  const shownName = (track: Track) => track.folder ? media('randomSong', { folder: track.folder }) : name(track.id);
  const sub = (track: Track) => track.folder ? t(phone ? 'folderSubShort' : 'folderSub', { count: inFolder(track.folder) }) : songClock(lengths.get(track.id) ?? NaN);
  const count = tracks.length === 1 ? t('playlistOne') : tracks.length ? t('playlistCount', { count: tracks.length }) : t('playlistNone');
  const addButton = (label: string, withPicker = true) => <span className="song-picker-anchor"><button type="button" className="mp-primary" disabled={readOnly || tracks.length >= PLAYLIST_MAX} aria-expanded={picking} onClick={() => setPicking(!picking)}>
    <Icon name="plus" size={16} />{label}</button>
    {withPicker && picking && <SongPicker taken={tracks.map(track => track.id)} room={PLAYLIST_MAX - tracks.length} onClose={closePicker}
      onAdd={ids => { set([...tracks, ...ids.map(id => ({ id, kind: 'audio' as const }))]); setPicking(false); }}
      onUpload={() => { setPicking(false); setAdding(true); }} />}</span>;
  const mixerSummary = mx('gamePlaylist');
  const switches = <div className={phone ? 'mp-settings' : 'mp-switches'}>
    <SwitchLabel label={t('shuffle')} on={Boolean(music?.shuffle)} disabled={readOnly || tracks.length < 2} onChange={on => option('shuffle', on)} />
    <SwitchLabel label={media('fadeSongs')} on={Boolean(music?.fade)} disabled={readOnly || tracks.length < 2} onChange={on => option('fade', on)} />
    <SwitchLabel label={t('autoplay')} on={room.lobbyMusicAutoplay ?? true} disabled={readOnly} onChange={setAutoplay} />
    {phone && <button type="button" className="mp-link-row" disabled={!tracks.length} aria-haspopup="dialog" onClick={() => setMixing(true)}>
      <span>{mx('open').replace('…', '')}</span><small>{mixerSummary}</small><Icon name="chevron-right" size={16} /></button>}
  </div>;
  const now = player.index !== undefined ? tracks[player.index] : undefined;

  return <section className="mp-playlist" aria-label={count}>
    {!phone && <div className="mp-playlist-head">
      <h3 className="mp-label">{count}</h3>
      <button type="button" className="mp-button" disabled={!tracks.length} aria-haspopup="dialog" onClick={() => setMixing(true)}><Icon name="sliders-vertical" size={16} />{mx('open')}</button>
      {addButton(panel('addFromLibrary'))}
    </div>}
    {!phone && now && <div className="mp-now" role="group" aria-label={t('nowPlaying')}>
      <span className="mp-now-art" aria-hidden="true"><Icon name="music" size={20} /></span>
      <span className="mp-text"><strong>{shownName(now)}</strong><small>{t('nowSub', { number: player.index! + 1, count: tracks.length })}</small></span>
      {player.playing && <span className="mp-eq" aria-hidden="true"><i /><i /><i /></span>}
      <div className="mp-now-bar">
        <span>{songClock(player.time) || '0:00'}</span>
        <input type="range" min={0} max={player.length || 1} step={0.1} value={Math.min(player.time, player.length || 1)} aria-label={t('nowPlaying')} aria-valuetext={songClock(player.time)}
          style={{ '--fill': `${player.length ? player.time / player.length * 100 : 0}%` } as CSSProperties} onChange={event => player.seek(event.currentTarget.valueAsNumber)} />
        <span>{songClock(player.length)}</span>
        <button type="button" className="mp-round" aria-label={t('previous')} title={t('previous')} onClick={() => player.step(-1)}><Icon name="skip-forward" size={15} turn={180} /></button>
        <button type="button" className="mp-round is-main" aria-label={t(player.playing ? 'pause' : 'resume')} title={t(player.playing ? 'pause' : 'resume')} onClick={player.pauseOrPlay}>
          <Icon name={player.playing ? 'pause' : 'play'} size={16} /></button>
        <button type="button" className="mp-round" aria-label={t('next')} title={t('next')} onClick={() => player.step(1)}><Icon name="skip-forward" size={15} /></button>
      </div>
    </div>}
    {failed && <div className="mp-state is-failed" role="alert"><Icon name="circle-alert" size={18} /><span>{t('loadFailed')}</span>
      <button type="button" className="mp-button" onClick={retry}>{t('tryAgain')}</button></div>}
    {tracks.length === 0 ? <div className="mp-empty">
      <span className="mp-empty-icon" aria-hidden="true"><Icon name="music" size={20} /></span>
      <strong>{t('emptyTitle')}</strong><span>{t('emptySub')}</span>
      {!phone && addButton(panel('addFromLibrary'), false)}
    </div> : <ol className="music-list mp-songs-list">{tracks.map((track, position) => {
      const loading = !songs && !failed;
      const broken = player.failed.has(track.id);
      const isNow = player.index === position && player.playing;
      const label = shownName(track); const file = name(track.id);
      return <li key={`${track.id}-${position}`} className={`${player.index === position ? 'is-now' : ''}${broken ? ' is-broken' : ''}`.trim() || undefined}>
        {!phone && <span className="mp-number">{position + 1}</span>}
        <span className="mp-art" aria-hidden="true"><Icon name={broken ? 'circle-alert' : track.folder ? 'shuffle' : 'music'} size={15} /></span>
        {loading ? <span className="mp-text mp-skeleton" aria-hidden="true"><i /></span>
          : <span className="mp-text"><strong className="music-name" title={label}>{label}</strong>{broken ? <small className="mp-error">{t('failed')}</small> : sub(track) ? <small>{sub(track)}</small> : null}</span>}
        {!phone && (folders.length > 0 || track.folder) && <PlaysChoice track={track} label={file} folders={folders} disabled={readOnly} onChange={folder => setFolder(position, folder)} />}
        <button type="button" className={`mp-icon${isNow ? ' is-on' : ''}`} aria-pressed={isNow} aria-label={t(isNow ? 'stop' : 'play', { name: label })} title={t(isNow ? 'stop' : 'play', { name: label })}
          onClick={() => player.toggle(position)}><Icon name={isNow ? 'pause' : 'play'} size={15} /></button>
        {phone ? <button type="button" className="mp-icon" aria-expanded={open === position} aria-label={t('moreFor', { name: label })} title={t('moreFor', { name: label })}
          onClick={() => setOpen(open === position ? undefined : position)}><Icon name="ellipsis" size={16} /></button> : <>
          <button type="button" className="mp-icon" aria-label={media('moveUp', { name: label })} title={media('moveUp', { name: label })} disabled={readOnly || position === 0} onClick={() => move(position, position - 1)}><Icon name="chevron-up" size={15} /></button>
          <button type="button" className="mp-icon is-danger" aria-label={media('takeOff', { name: label })} title={media('takeOff', { name: label })} disabled={readOnly} onClick={() => set(tracks.filter((_, index) => index !== position))}><Icon name="trash-2" size={15} /></button>
        </>}
        {phone && open === position && <div className="mp-row-more">
          {(folders.length > 0 || track.folder) && <PlaysChoice track={track} label={file} folders={folders} disabled={readOnly} onChange={folder => setFolder(position, folder)} />}
          <button type="button" className="mp-icon" aria-label={media('moveUp', { name: label })} disabled={readOnly || position === 0} onClick={() => { move(position, position - 1); setOpen(position - 1); }}><Icon name="chevron-up" size={16} /></button>
          <button type="button" className="mp-icon is-danger" aria-label={media('takeOff', { name: label })} disabled={readOnly} onClick={() => { set(tracks.filter((_, index) => index !== position)); setOpen(undefined); }}><Icon name="trash-2" size={16} /></button>
        </div>}
      </li>;
    })}</ol>}
    {switches}
    {phone && <footer className="mp-foot"><span>{tracks.length === 1 ? media('oneSong') : media('songCount', { count: tracks.length })}</span>{addButton(t('addShort'))}</footer>}
    {mixing && tracks[0] && <Mixer variant="playlist" sub={mx('subPlaylist')} music={{ mode: 'play', track: { id: tracks[0].id, kind: 'audio' }, sequence: tracks }} playlist={[]}
      name={name} moments={sceneMoments(0, null)} footNote={mx('playlistNote')} footNoteShort={mx('gamePlaylist')} apply="done"
      onApply={next => { set(sceneEntries(next) as Track[]); setMixing(false); }} onReset={() => undefined} onClose={() => setMixing(false)} />}
    {adding && <MediaLibraryDialog current={undefined} only="audio" title={media('addSong')} onPick={(item: LibraryItem) => { set([...tracks, { id: item.id, kind: 'audio' }]); setAdding(false); }} onClose={() => setAdding(false)} />}
  </section>;
}

function PlaysChoice({ track, label, folders, disabled, onChange }: { track: Track; label: string; folders: string[]; disabled: boolean; onChange: (folder: string) => void }) {
  const media = useTexts('editor-media'); const t = useTexts('music-page');
  return <span className="mp-select"><select aria-label={media('playsFrom', { name: label })} value={track.folder ?? ''} disabled={disabled} onChange={event => onChange(event.currentTarget.value)}>
    <option value="">{t('thisSong')}</option>
    {[...new Set([...folders, ...(track.folder ? [track.folder] : [])])].map(folder => <option key={folder} value={folder}>{t('randomFrom', { folder })}</option>)}
  </select><Icon name="chevron-down" size={14} /></span>;
}

function SwitchLabel({ label, on, disabled, onChange }: { label: string; on: boolean; disabled: boolean; onChange: (on: boolean) => void }) {
  const id = useId();
  return <span className="mp-switch"><button type="button" role="switch" className="ui-switch ui-press" aria-checked={on} aria-labelledby={id} disabled={disabled} onClick={() => onChange(!on)} />
    <span id={id}>{label}</span></span>;
}

/** Sound sets: every library folder with audio; one opens to its files with their lengths, each with ▶. */
function SoundSets({ definition, songs, failed, retry, folders, phone, onLibrary, labelId }: {
  definition: Definition; songs: ListedLibraryItem[] | undefined; failed: boolean; retry: () => void; folders: string[]; phone: boolean; onLibrary: () => void; labelId: string;
}) {
  const t = useTexts('music-page');
  const [open, setOpen] = useState<string>();
  const [playing, setPlaying] = useState<string>();
  const audio = useRef<HTMLAudioElement>(undefined);
  useEffect(() => () => audio.current?.pause(), []);
  const listen = (id: string) => {
    audio.current?.pause();
    if (playing === id) { setPlaying(undefined); return; }
    const player = new Audio(sceneMediaUrl(id)); audio.current = player; setPlaying(id);
    player.addEventListener('ended', () => setPlaying(now => now === id ? undefined : now));
    void player.play().catch(() => setPlaying(undefined));
  };
  const inside = (folder: string) => (songs ?? []).filter(song => song.folder === folder);
  const shown = open ? inside(open) : [];
  const lengths = useSongLengths(shown.map(song => song.id));
  // A set is in use when the game names its folder anywhere: the playlist, a moment sound, a scene's song or sounds.
  const text = JSON.stringify(definition);
  const used = (folder: string) => text.includes(`"folder":${JSON.stringify(folder)}`);
  const countOf = (folder: string) => { const n = inside(folder).length; return n === 1 ? t('soundsOne') : t('soundsMany', { count: n }); };
  return <section className="mp-sets-section" aria-labelledby={labelId}>
    {!phone && <div className="mp-sets-head"><h3 id={labelId} className="mp-label">{songs ? t('setsCount', { count: folders.length }) : t('sets')}</h3><small>{t('setsSub')}</small></div>}
    {phone && <h3 id={labelId} className="visually-hidden">{t('sets')}</h3>}
    {failed ? <div className="mp-state is-failed" role="alert"><Icon name="circle-alert" size={18} /><span>{t('loadFailed')}</span><button type="button" className="mp-button" onClick={retry}>{t('tryAgain')}</button></div>
      : !songs ? <p className="mp-hint" role="status">{t('loading')}</p>
      : !folders.length ? <div className="mp-sets-none"><strong>{t('setsNone')}</strong><span>{t('setsNoneSub')}</span>
        {!phone && <button type="button" className="mp-button" onClick={onLibrary}><Icon name="folder" size={15} />{t('openLibrary')}</button>}</div>
      : <ul className="mp-sets">{folders.map(folder => {
        const isOpen = open === folder; const files = inside(folder);
        return <li key={folder} className={isOpen ? 'is-open' : undefined}>
          <div className="mp-set-row">
            <button type="button" className="mp-set-toggle" aria-expanded={isOpen} aria-label={phone ? t('showSet', { name: folder }) : undefined} onClick={() => setOpen(isOpen ? undefined : folder)}>
              {!phone && <Icon name="chevron-right" size={16} className="mp-chevron" />}
              <span className="mp-art" aria-hidden="true"><Icon name="folder" size={15} /></span>
              <span className="mp-text"><strong>{folder}</strong>{phone && <small>{used(folder) ? t('inUseSub', { count: countOf(folder) }) : countOf(folder)}</small>}</span>
              {!phone && <small className="mp-count">{countOf(folder)}</small>}
              {!phone && used(folder) && <span className="mp-pill">{t('inUse')}</span>}
            </button>
            {phone && <>
              <button type="button" className="mp-icon" aria-label={t('playSet', { name: folder })} title={t('playSet', { name: folder })} disabled={!files.length}
                onClick={() => { const pick = files[Math.floor(Math.random() * files.length)]; if (pick) listen(pick.id); }}><Icon name="play" size={15} /></button>
              <button type="button" className="mp-icon" aria-expanded={isOpen} aria-label={t('moreFor', { name: folder })} onClick={() => setOpen(isOpen ? undefined : folder)}><Icon name="ellipsis" size={16} /></button>
            </>}
          </div>
          {isOpen && <ul className="mp-files">{files.map(song => <li key={song.id} className={playing === song.id ? 'is-now' : undefined}>
            <span className="mp-file-name">{song.name}</span><small>{songClock(lengths.get(song.id) ?? NaN)}</small>
            <button type="button" className="mp-icon" aria-pressed={playing === song.id} aria-label={t(playing === song.id ? 'stop' : 'play', { name: song.name })} title={t(playing === song.id ? 'stop' : 'play', { name: song.name })}
              onClick={() => listen(song.id)}><Icon name={playing === song.id ? 'pause' : 'play'} size={14} /></button>
          </li>)}</ul>}
        </li>;
      })}</ul>}
  </section>;
}
