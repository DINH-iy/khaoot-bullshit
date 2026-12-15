import { useCallback, useEffect, useRef, useState } from 'react';
import { MediaLibrarySchema, sceneMediaUrl, type GameMusic, type GameRoomSettings, type LibraryItem, type SceneMusic } from '@party/contracts';
import { roomApi } from '../../../room/api.js';
import { Segmented } from '../../controls/segmented.js';
import { Icon } from '../../controls/icons.js';
import type { Definition, Stage } from '../../model.js';
import { translate, useTexts, type TextKeyOf } from '../../../i18n/texts.js';
const t = (key: TextKeyOf<'editor-media'>, values?: Record<string, string | number>) => translate('editor-media', key, values);
import { MediaLibraryDialog } from './media-field.js';
import { SongPicker } from './song-picker.js';
import { Mixer } from '../../../mixer/mixer.js';
import { gameMomentCues, mixOf, sceneEntries, sceneMoments } from '../../../mixer/mixer-model.js';
import { useLibraryFolders } from '../../../mixer/library-folders.js';
import { RoundSoundControls } from '../../../room-extras/audio-controls.js';
import { Icon as PresentationIcon } from '../../../presentation/icons.js';

// Music (contracts/media.ts): the game's background playlist (Game settings) and what each scene does with it.
type Track = GameMusic['tracks'][number];
const modes = () => [
  { value: 'keep', label: t('keep'), hint: t('keepHint'), icon: 'music' }, { value: 'play', label: t('own'), hint: t('ownHint'), icon: 'music' },
  { value: 'quiet', label: t('quiet'), hint: t('quietHint'), icon: 'volume-2' }, { value: 'stop', label: t('stop'), hint: t('stopHint'), icon: 'volume-x' },
] as const;
type Mode = 'keep' | 'play' | 'quiet' | 'stop';
/** A scene's part with its own music or sound (a song, quieter or stopped music, its own volumes): marked on its card and list row. */
export const ownMusicStage = (stages: readonly Stage[]) => stages.find(stage => { const music = stage['music'] as { mode?: Mode; mix?: unknown; sounds?: unknown; cues?: unknown } | undefined;
  return Boolean(music && ((music.mode ?? 'keep') !== 'keep' || music.mix || music.sounds || music.cues)); });
export const musicSummary = (stage: Stage) => t(({ keep: 'sKeep', play: 'sOwn', quiet: 'sQuiet', stop: 'sStop' } as const)[((stage['music'] as { mode?: Mode } | undefined)?.mode ?? 'keep')]);

/** The library's songs by id, for their names. */
function useSongNames(ids: string[]) {
  const [names, setNames] = useState<Record<string, string>>({});
  const key = ids.join(',');
  useEffect(() => { if (!ids.length) return; void roomApi('/api/host/media').then(data => setNames(Object.fromEntries(MediaLibrarySchema.parse(data).items.map(item => [item.id, item.name])))).catch(() => undefined); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return (id: string) => names[id] ?? (Object.keys(names).length ? t('gone') : '…');
}


/** One song at a time, straight from its row; the same button stops it. */
function useListen() {
  const [playing, setPlaying] = useState<string>();
  const audio = useRef<HTMLAudioElement>(undefined);
  useEffect(() => () => audio.current?.pause(), []);
  const toggle = (id: string) => {
    audio.current?.pause();
    if (playing === id) { setPlaying(undefined); return; }
    const player = new Audio(sceneMediaUrl(id)); audio.current = player; setPlaying(id);
    player.addEventListener('ended', () => setPlaying(now => now === id ? undefined : now));
    void player.play().catch(() => setPlaying(undefined));
  };
  return { playing, toggle };
}

/**
 * Music & sounds → Background music: the playlist, in play order. Each song plays from its row; the mixer arranges,
 * trims and fades them (the old clip editor is gone, owner 14 Dec 2026).
 */
export function GameMusicFields({ definition, onChange }: { definition: Definition; onChange: (next: Definition, group?: string) => void }) {
  const controls = useTexts('audio-controls');
  const page = useTexts('music-page');
  const tracks = ((definition['music'] as { tracks?: Track[] } | undefined)?.tracks ?? []);
  const room = (definition['room'] as GameRoomSettings | undefined) ?? {};
  const listen = useListen();
  const [adding, setAdding] = useState(false); const name = useSongNames(tracks.map(track => track.id));
  const [picking, setPicking] = useState(false); const closePicker = useCallback(() => setPicking(false), []); const panel = useTexts('scene-panel');
  const music = definition['music'] as { tracks?: Track[]; shuffle?: boolean; fade?: boolean } | undefined;
  const options = { ...(music?.shuffle ? { shuffle: true } : {}), ...(music?.fade ? { fade: true } : {}) };
  const set = (next: Track[], extra: { shuffle?: boolean; fade?: boolean } = options) => { const copy = { ...definition }; if (next.length) copy['music'] = { tracks: next, ...extra }; else delete copy['music']; onChange(copy, 'music'); };
  const option = (key: 'shuffle' | 'fade', on: boolean) => { const next: { shuffle?: boolean; fade?: boolean } = { ...options }; if (on) next[key] = true; else delete next[key]; set(tracks, next); };
  const move = (from: number, to: number) => { const next = [...tracks]; const [moved] = next.splice(from, 1); next.splice(to, 0, moved!); set(next); };
  const mx = useTexts('mixer');
  const [mixing, setMixing] = useState(false);
  const folders = useLibraryFolders();
  /** A playlist entry plays its song or one of a folder's at random (a sound set, picked once per room). */
  const setFolder = (position: number, folder: string) => set(tracks.map((track, index) => {
    if (index !== position) return track;
    const { folder: _folder, ...rest } = track; return folder ? { ...rest, folder } : rest;
  }));
  return <div className="music-fields">
    <p className="hint">{t('playlistHint')}</p>
    <label className="choice"><input type="checkbox" checked={room.lobbyMusicAutoplay ?? true} onChange={event => {
      const nextRoom = { ...room };
      if (event.currentTarget.checked) delete nextRoom.lobbyMusicAutoplay;
      else nextRoom.lobbyMusicAutoplay = false;
      const next = { ...definition };
      if (Object.keys(nextRoom).length) next['room'] = nextRoom;
      else delete next['room'];
      onChange(next, 'music-autoplay');
    }} />{controls('lobbyAutoplay')}</label>
    {tracks.length > 0 && <ol className="music-list">{tracks.map((track, position) => <li key={`${track.id}-${position}`}>
      <span className="music-name" title={name(track.id)}>{track.folder ? t('randomSong', { folder: track.folder }) : name(track.id)}</span>
      {(folders.length > 0 || track.folder) && <select className="music-row-set" aria-label={t('playsFrom', { name: name(track.id) })} value={track.folder ?? ''}
        onChange={event => setFolder(position, event.currentTarget.value)}>
        <option value="">{mx('thisClip', { name: name(track.id) })}</option>
        {[...new Set([...folders, ...(track.folder ? [track.folder] : [])])].map(folder => <option key={folder} value={folder}>{mx('randomFrom', { folder })}</option>)}
      </select>}
      <button type="button" className="icon-only music-play" aria-pressed={listen.playing === track.id} aria-label={page(listen.playing === track.id ? 'stop' : 'play', { name: name(track.id) })}
        title={page(listen.playing === track.id ? 'stop' : 'play', { name: name(track.id) })} onClick={() => listen.toggle(track.id)}><Icon name={listen.playing === track.id ? 'pause' : 'play'} size={14} /></button>
      <button type="button" className="icon-only" aria-label={t('moveUp', { name: name(track.id) })} disabled={position === 0} onClick={() => move(position, position - 1)}><span aria-hidden="true">↑</span></button>
      <button type="button" className="icon-only danger-icon" aria-label={t('takeOff', { name: name(track.id) })} onClick={() => set(tracks.filter((_, index) => index !== position))}><Icon name="trash-2" size={14} /></button>
    </li>)}</ol>}
    <div className="actions">
      <span className="song-picker-anchor"><button type="button" className="small-button with-icon" disabled={tracks.length >= 30} aria-expanded={picking} onClick={() => setPicking(!picking)}><Icon name="plus" size={16} />{panel('addFromLibrary')}</button>
        {picking && <SongPicker taken={tracks.map(track => track.id)} room={30 - tracks.length} onClose={closePicker}
          onAdd={ids => { set([...tracks, ...ids.map(id => ({ id, kind: 'audio' as const }))]); setPicking(false); }}
          onUpload={() => { setPicking(false); setAdding(true); }} />}</span></div>
    {tracks.length > 1 && <div className="check-row">
      <label className="choice"><input type="checkbox" checked={Boolean(music?.shuffle)} onChange={event => option('shuffle', event.target.checked)} />{t('shuffle')}</label>
      <label className="choice"><input type="checkbox" checked={Boolean(music?.fade)} onChange={event => option('fade', event.target.checked)} />{t('fadeSongs')}</label></div>}
    {tracks.length > 0 && <button type="button" className="mixer-open" aria-haspopup="dialog" onClick={() => setMixing(true)}>
      <PresentationIcon name="sliders-vertical" size={16} /><span>{mx('open')}</span><small>{mx('gamePlaylist')}</small></button>}
    {mixing && tracks[0] && <Mixer variant="playlist" sub={mx('subPlaylist')} music={{ mode: 'play', track: { id: tracks[0].id, kind: 'audio' }, sequence: tracks }} playlist={[]}
      name={name} moments={sceneMoments(0, null)} footNote={mx('playlistNote')} footNoteShort={mx('gamePlaylist')} apply="done"
      onApply={next => { set(sceneEntries(next) as Track[]); setMixing(false); }} onReset={() => undefined} onClose={() => setMixing(false)} />}
    {adding && <MediaLibraryDialog current={undefined} only="audio" title={t('addSong')} onPick={(item: LibraryItem) => { set([...tracks, { id: item.id, kind: 'audio' }]); setAdding(false); }} onClose={() => setAdding(false)} />}
  </div>;
}

/** A scene's Music group: keep the background music, its own song, quieter, or silence. */
export function SceneMusicFields({ stage, definition, onChange, onPlaylistChange }: {
  stage: Stage; definition: Definition; onChange: (next: Stage) => void; onPlaylistChange: (next: Definition, group?: string) => void;
}) {
  const controls = useTexts('audio-controls');
  const music = (stage['music'] as SceneMusic | undefined) ?? { mode: 'keep' };
  const { mode } = music;
  const own = mode === 'play' ? music : undefined;
  const playlist = definition['music'] as GameMusic | undefined;
  const tracks = playlist?.tracks ?? [];
  const [mixing, setMixing] = useState<false | 'tracks' | 'sounds'>(false);
  const folders = useLibraryFolders();
  const mx = useTexts('mixer');
  const listen = useListen(); const page = useTexts('music-page');
  const ownCues = Object.keys(music.cues ?? {}).length;
  const [choosing, setChoosing] = useState<'scene' | 'playlist'>();
  const name = useSongNames([...(own ? [own.track.id] : []), ...tracks.map(track => track.id), ...(own?.sequence ?? []).map(track => track.id), ...(music.sounds ?? []).flatMap(track => track.clips.map(clip => clip.id))]);
  const setTracks = (next: Track[]) => onPlaylistChange({ ...definition, music: { ...playlist, tracks: next } }, 'music');
  const set = (next: SceneMusic) => { const copy: Stage = { ...stage }; if (next.mode === 'keep' && !next.mix && !next.sounds && !next.cues) delete copy['music']; else copy['music'] = next; onChange(copy); };
  // Changing what the scene does with the music keeps its sound tracks and moment sounds.
  const extras = { ...(music.sounds ? { sounds: music.sounds } : {}), ...(music.cues ? { cues: music.cues } : {}) };
  const levels0 = mixOf(music);
  const mixSummary = mode === 'stop' && !music.sounds ? mx('summaryPlaylist', { background: 0 }) : own
    ? mx('summary', { background: levels0.backgroundMuted ? 0 : levels0.background, scene: levels0.sceneMuted ? 0 : levels0.scene })
    : mx('summaryPlaylist', { background: levels0.backgroundMuted ? 0 : levels0.background });
  const countdown = typeof stage['countdownSeconds'] === 'number' ? stage['countdownSeconds'] : typeof definition['getReadySeconds'] === 'number' ? definition['getReadySeconds'] : 0;
  return <div className="music-fields">
    {mixing && <Mixer startTab={mixing} sub={mx('subEditor', { scene: stage.prompt || stage.title || mx('title') })} music={music}
      playlist={tracks.map(track => ({ id: track.id, url: sceneMediaUrl(track.id), title: name(track.id) }))} name={name}
      moments={sceneMoments(countdown, stage.durationMs === undefined || stage.durationMs === null ? null : stage.durationMs / 1000)}
      footNote={mx('editorNote')} footNoteShort={mx('editorNoteShort')} apply="done" onApply={next => { set(next); setMixing(false); }} onReset={() => undefined} onClose={() => setMixing(false)}
      gameCues={gameMomentCues((definition['room'] as GameRoomSettings | undefined)?.eventCues, (definition['room'] as GameRoomSettings | undefined)?.revealSound)}
      sounds={(cues, change) => <RoundSoundControls variant="mixer" inherit value={cues} onChange={change} />} />}
    <Segmented label={t('duringScene')} cards value={mode} choices={modes()} onChange={next => { if (next === 'play') { if (!own) setChoosing('scene'); } else if (next !== mode) set({ mode: next, ...extras }); }} />
    {own && <div className="music-own">
      <div className="music-own-row">
        <span className="music-own-art" aria-hidden="true"><PresentationIcon name={own.folder ? 'shuffle' : 'music'} size={18} /></span>
        <span className="music-own-text"><strong className="music-name">{own.folder ? t('randomSong', { folder: own.folder }) : name(own.track.id)}</strong>
          <small>{t(own.folder ? 'ownSetSub' : 'ownSongSub')}</small></span>
        <button type="button" className="music-own-play" aria-pressed={listen.playing === own.track.id} aria-label={page(listen.playing === own.track.id ? 'stop' : 'play', { name: name(own.track.id) })}
          title={page(listen.playing === own.track.id ? 'stop' : 'play', { name: name(own.track.id) })} onClick={() => listen.toggle(own.track.id)}><PresentationIcon name={listen.playing === own.track.id ? 'pause' : 'play'} size={14} /></button>
      </div>
      <div className="music-own-actions">
        <button type="button" className="small-button" onClick={() => setChoosing('scene')}>{t('changeSong')}</button>
        {folders.length > 0 && <label className="music-folder"><span className="visually-hidden">{t('songFrom')}</span>
          <select aria-label={t('songFrom')} value={own.folder ?? ''} onChange={event => { const folder = event.currentTarget.value; set(folder ? { ...own, folder } : (({ folder: _gone, ...rest }) => rest)(own)); }}>
            <option value="">{t('thisSong', { name: name(own.track.id) })}</option>
            {folders.map(folder => <option key={folder} value={folder}>{t('randomSong', { folder })}</option>)}
          </select></label>}
      </div>
    </div>}
    {own && tracks.length > 0 && <label className="choice"><input type="checkbox" checked={own.crossfade ?? false}
      onChange={event => set({ ...own, crossfade: event.currentTarget.checked || undefined })} />{controls('crossfade')}</label>}
    <button type="button" className="mixer-open" aria-haspopup="dialog" title={mx('openHint')} onClick={() => setMixing('tracks')}>
      <PresentationIcon name="sliders-vertical" size={16} /><span>{mx('open')}</span><small>{mixSummary}</small></button>
    <button type="button" className="mixer-open" aria-haspopup="dialog" onClick={() => setMixing('sounds')}>
      <PresentationIcon name="party-popper" size={16} /><span>{mx('momentSounds')}</span>
      <small>{ownCues ? mx(ownCues === 1 ? 'momentSoundsOne' : 'momentSoundsMany', { count: ownCues }) : mx('momentSoundsGame')}</small></button>
    {choosing && <MediaLibraryDialog current={choosing === 'scene' ? own?.track.id : undefined} only="audio"
      title={t(choosing === 'scene' ? 'songForScene' : 'addBackgroundTrack')} onPick={item => {
        const track = { id: item.id, kind: 'audio' as const };
        if (choosing === 'playlist') {
          setTracks([...tracks, track]);
        } else {
          set({ ...own, mode: 'play', track, sequence: undefined, clip: own?.track.id === item.id ? own.clip : undefined });
        }
        setChoosing(undefined);
      }} onClose={() => setChoosing(undefined)} />}
  </div>;
}
