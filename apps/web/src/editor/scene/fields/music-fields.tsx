import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_SONGS, MediaLibrarySchema, musicMixDefaults, sceneMediaUrl, type GameMusic, type GameRoomSettings, type LibraryItem, type SceneMusic } from '@party/contracts';
import { roomApi } from '../../../room/api.js';
import { Segmented } from '../../controls/segmented.js';
import { Icon } from '../../controls/icons.js';
import type { Definition, Stage } from '../../model.js';
import { translate, useTexts, type TextKeyOf } from '../../../i18n/texts.js';
import { MixLevels, MusicTimingFields } from '../../../room-extras/audio-controls.js';
const t = (key: TextKeyOf<'editor-media'>, values?: Record<string, string | number>) => translate('editor-media', key, values);
import { MediaLibraryDialog } from './media-field.js';
import { SongPicker } from './song-picker.js';
import { TrackSequence } from "../../../presentation/track-sequence.js";
import { AudioDialog, AudioPlayer, AudioPlayerButton } from '../../../presentation/audio-player.js';
import { Mixer } from '../../../mixer/mixer.js';
import { mixOf, sceneEntries, sceneMoments } from '../../../mixer/mixer-model.js';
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
export const ownMusicStage = (stages: readonly Stage[]) => stages.find(stage => { const music = stage['music'] as { mode?: Mode; mix?: unknown; sounds?: unknown } | undefined;
  return Boolean(music && ((music.mode ?? 'keep') !== 'keep' || music.mix || music.sounds)); });
export const musicSummary = (stage: Stage) => t(({ keep: 'sKeep', play: 'sOwn', quiet: 'sQuiet', stop: 'sStop' } as const)[((stage['music'] as { mode?: Mode } | undefined)?.mode ?? 'keep')]);

/** The library's songs by id, for their names. */
function useSongNames(ids: string[]) {
  const [names, setNames] = useState<Record<string, string>>({});
  const key = ids.join(',');
  useEffect(() => { if (!ids.length) return; void roomApi('/api/host/media').then(data => setNames(Object.fromEntries(MediaLibrarySchema.parse(data).items.map(item => [item.id, item.name])))).catch(() => undefined); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return (id: string) => names[id] ?? (Object.keys(names).length ? t('gone') : '…');
}

/** Game settings → Music: the background playlist, in play order. */
export function GameMusicFields({ definition, onChange }: { definition: Definition; onChange: (next: Definition, group?: string) => void }) {
  const seq = useTexts('music-timeline');
  const controls = useTexts('audio-controls');
  const tracks = ((definition['music'] as { tracks?: Track[] } | undefined)?.tracks ?? []);
  const room = (definition['room'] as GameRoomSettings | undefined) ?? {};
  const [arranging, setArranging] = useState(false);
  const [adding, setAdding] = useState(false); const name = useSongNames(tracks.map(track => track.id));
  const [picking, setPicking] = useState(false); const closePicker = useCallback(() => setPicking(false), []); const panel = useTexts('scene-panel');
  const music = definition['music'] as { tracks?: Track[]; shuffle?: boolean; fade?: boolean } | undefined;
  const options = { ...(music?.shuffle ? { shuffle: true } : {}), ...(music?.fade ? { fade: true } : {}) };
  const set = (next: Track[], extra: { shuffle?: boolean; fade?: boolean } = options) => { const copy = { ...definition }; if (next.length) copy['music'] = { tracks: next, ...extra }; else delete copy['music']; onChange(copy, 'music'); };
  const option = (key: 'shuffle' | 'fade', on: boolean) => { const next: { shuffle?: boolean; fade?: boolean } = { ...options }; if (on) next[key] = true; else delete next[key]; set(tracks, next); };
  const [note, setNote] = useState('');
  // The standard songs (DEFAULT_SONGS) that this server's library has: put on the server by `npm run music:defaults`.
  const addStandard = () => { setNote(''); void roomApi('/api/host/media').then(data => {
    const there = new Set(MediaLibrarySchema.parse(data).items.map(item => item.id));
    const standard = DEFAULT_SONGS.filter(song => song.use === 'playlist' && there.has(song.id) && !tracks.some(track => track.id === song.id)).slice(0, 30 - tracks.length);
    if (standard.length) set([...tracks, ...standard.map(song => ({ id: song.id, kind: 'audio' as const }))]);
    setNote(standard.length ? t(standard.length === 1 ? 'standardAddedOne' : 'standardAddedMany', { count: standard.length }) : t(DEFAULT_SONGS.some(song => there.has(song.id)) ? 'standardThere' : 'noStandard'));
  }).catch(() => setNote(t('libraryFailed'))); };
  const move = (from: number, to: number) => { const next = [...tracks]; const [moved] = next.splice(from, 1); next.splice(to, 0, moved!); set(next); };
  const mx = useTexts('mixer');
  const [mixing, setMixing] = useState(false);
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
      <span className="music-name" title={name(track.id)}>{name(track.id)}</span>
      <AudioPlayerButton label={controls('advanced')} url={sceneMediaUrl(track.id)} trackName={name(track.id)} clip={track.clip}
        onChange={clip => set(tracks.map((entry, index) => index === position ? { ...entry, clip } : entry))}>
        <button type="button" className="small-button" onClick={() => setArranging(true)}>{seq('arrange')}</button>
      </AudioPlayerButton>
      <button type="button" className="icon-only" aria-label={t('moveUp', { name: name(track.id) })} disabled={position === 0} onClick={() => move(position, position - 1)}><span aria-hidden="true">↑</span></button>
      <button type="button" className="icon-only danger-icon" aria-label={t('takeOff', { name: name(track.id) })} onClick={() => set(tracks.filter((_, index) => index !== position))}><Icon name="trash-2" size={14} /></button>
    </li>)}</ol>}
    <div className="actions">
      <span className="song-picker-anchor"><button type="button" className="small-button with-icon" disabled={tracks.length >= 30} aria-expanded={picking} onClick={() => setPicking(!picking)}><Icon name="plus" size={16} />{panel('addFromLibrary')}</button>
        {picking && <SongPicker taken={tracks.map(track => track.id)} room={30 - tracks.length} onClose={closePicker}
          onAdd={ids => { set([...tracks, ...ids.map(id => ({ id, kind: 'audio' as const }))]); setPicking(false); }}
          onUpload={() => { setPicking(false); setAdding(true); }} />}</span>
      <button type="button" className="small-button" disabled={tracks.length >= 30} onClick={addStandard}>{t('useStandard')}</button></div>
    {tracks.length > 1 && <div className="check-row">
      <label className="choice"><input type="checkbox" checked={Boolean(music?.shuffle)} onChange={event => option('shuffle', event.target.checked)} />{t('shuffle')}</label>
      <label className="choice"><input type="checkbox" checked={Boolean(music?.fade)} onChange={event => option('fade', event.target.checked)} />{t('fadeSongs')}</label></div>}
    {note && <p className="hint" role="status">{note}</p>}
    {tracks.length > 0 && <button type="button" className="mixer-open" aria-haspopup="dialog" onClick={() => setMixing(true)}>
      <PresentationIcon name="sliders-vertical" size={16} /><span>{mx('open')}</span><small>{mx('gamePlaylist')}</small></button>}
    {mixing && tracks[0] && <Mixer variant="playlist" sub={mx('subPlaylist')} music={{ mode: 'play', track: { id: tracks[0].id, kind: 'audio' }, sequence: tracks }} playlist={[]}
      name={name} moments={sceneMoments(0, null)} footNote={mx('playlistNote')} footNoteShort={mx('gamePlaylist')} apply="done"
      onApply={next => { set(sceneEntries(next) as Track[]); setMixing(false); }} onReset={() => undefined} onClose={() => setMixing(false)} />}
    {arranging && <AudioDialog wide title={seq('timeline')} close={() => setArranging(false)}>
      <TrackSequence tracks={tracks} name={name} save={list => set(list, { ...options, shuffle: false })} />
    </AudioDialog>}
    {adding && <MediaLibraryDialog current={undefined} only="audio" title={t('addSong')} onPick={(item: LibraryItem) => { set([...tracks, { id: item.id, kind: 'audio' }]); setAdding(false); }} onClose={() => setAdding(false)} />}
  </div>;
}

/** A scene's Music group: keep the background music, its own song, quieter, or silence. */
export function SceneMusicFields({ stage, definition, onChange, onPlaylistChange }: {
  stage: Stage; definition: Definition; onChange: (next: Stage) => void; onPlaylistChange: (next: Definition, group?: string) => void;
}) {
  const seq = useTexts('music-timeline');
  const controls = useTexts('audio-controls');
  const music = (stage['music'] as SceneMusic | undefined) ?? { mode: 'keep' };
  const { mode } = music;
  const own = mode === 'play' ? music : undefined;
  const mix = 'mix' in music ? music.mix : undefined;
  const playlist = definition['music'] as GameMusic | undefined;
  const tracks = playlist?.tracks ?? [];
  const [open, setOpen] = useState(false);
  const [mixing, setMixing] = useState(false);
  const mx = useTexts('mixer');
  const [choosing, setChoosing] = useState<'scene' | 'playlist'>();
  const [sampleIndex, setSampleIndex] = useState(0);
  const index = Math.min(sampleIndex, tracks.length - 1);
  const sample = tracks[index];
  const name = useSongNames([...(own ? [own.track.id] : []), ...tracks.map(track => track.id), ...(own?.sequence ?? []).map(track => track.id), ...(music.sounds ?? []).flatMap(track => track.clips.map(clip => clip.id))]);
  const setTracks = (next: Track[]) => onPlaylistChange({ ...definition, music: { ...playlist, tracks: next } }, 'music');
  const set = (next: SceneMusic) => { const copy: Stage = { ...stage }; if (next.mode === 'keep' && !next.mix && !next.sounds) delete copy['music']; else copy['music'] = next; onChange(copy); };
  const room = (definition['room'] as GameRoomSettings | undefined) ?? {};
  const levels0 = mixOf(music);
  const mixSummary = mode === 'stop' && !music.sounds ? mx('summaryPlaylist', { background: 0 }) : own
    ? mx('summary', { background: levels0.backgroundMuted ? 0 : levels0.background, scene: levels0.sceneMuted ? 0 : levels0.scene })
    : mx('summaryPlaylist', { background: levels0.backgroundMuted ? 0 : levels0.background });
  const countdown = typeof stage['countdownSeconds'] === 'number' ? stage['countdownSeconds'] : typeof definition['getReadySeconds'] === 'number' ? definition['getReadySeconds'] : 0;
  const selectTrack = <label>{t('playlistTrack')}<select value={index} onChange={event => setSampleIndex(Number(event.currentTarget.value))}>
    {tracks.map((track, i) => <option key={`${track.id}-${i}`} value={i}>{name(track.id)}</option>)}
  </select></label>;
  const levels = mix ?? musicMixDefaults(mode);
  const options = music.mode !== 'stop' && <div className="audio-mix-options">
    <MixLevels mix={levels} playlist={tracks.length > 0} ownSong={Boolean(own)} onChange={next => set({ ...music, mix: next })} />
    {own && <MusicTimingFields timing={own.timing ?? { start: 'scene', end: 'next' }} onChange={timing => set({ ...own, timing })} />}
    {(mix || own?.timing) && <div className="actions"><button type="button" className="small-button"
      onClick={() => set(music.mode === 'play' ? { mode: 'play', track: music.track, sequence: music.sequence, clip: music.clip, crossfade: music.crossfade } : { mode: music.mode })}>{controls('reset')}</button></div>}
  </div>;
  const openMix = <button type="button" className="small-button audio-popup-trigger" aria-haspopup="dialog"
    aria-label={own ? `${controls('advanced')} · ${name(own.track.id)}` : undefined}
    onClick={() => setOpen(true)}>{controls('advanced')}</button>;
  return <div className="music-fields">
    {mixing && <Mixer sub={mx('subEditor', { scene: stage.prompt || stage.title || mx('title') })} music={music}
      playlist={tracks.map(track => ({ id: track.id, url: sceneMediaUrl(track.id), title: name(track.id) }))} name={name}
      moments={sceneMoments(countdown, stage.durationMs === undefined || stage.durationMs === null ? null : stage.durationMs / 1000)}
      footNote={mx('editorNote')} footNoteShort={mx('editorNoteShort')} apply="done" onApply={next => { set(next); setMixing(false); }} onReset={() => undefined} onClose={() => setMixing(false)}
      sounds={<RoundSoundControls variant="mixer" value={room.eventCues} oldReveal={room.revealSound} onChange={eventCues => onPlaylistChange({ ...definition, room: { ...room, eventCues } }, 'room')} />} />}
    <Segmented label={t('duringScene')} cards value={mode} choices={modes()} onChange={next => { if (next === 'play') { if (!own) setChoosing('scene'); } else if (next !== mode) set({ mode: next }); }} />
    {own ? <div className="music-own"><span className="music-name">{name(own.track.id)}</span>
      {openMix}
      <button type="button" className="small-button" onClick={() => setChoosing('scene')}>{t('changeSong')}</button></div>
      : mode !== 'stop' && <div className="actions">{openMix}</div>}
    <button type="button" className="mixer-open" aria-haspopup="dialog" title={mx('openHint')} onClick={() => setMixing(true)}>
      <PresentationIcon name="sliders-vertical" size={16} /><span>{mx('open')}</span><small>{mixSummary}</small></button>
    {open && !choosing && mode !== 'stop' && <AudioDialog wide title={controls('advanced')} close={() => setOpen(false)}>
      {own && <details open={Boolean(own.sequence)}><summary>{seq('arrangeScene')}</summary>
        <TrackSequence tracks={own.sequence ?? [{ ...own.track, clip: own.clip }, ...(sample ? [sample] : [])]} name={name}
          save={sequence => {
            if (sequence.length) set({ ...own, sequence });
            else { setOpen(false); set({ mode: 'stop' }); }
          }} />
        {own.sequence ? <button type="button" onClick={() => set({ ...own, sequence: undefined })}>{seq('layers')}</button>
          : <button type="button" onClick={() => set({ ...own, sequence: [{ ...own.track, clip: own.clip }, ...(sample ? [sample] : [])] })}>{seq('use')}</button>}
      </details>}
      {own?.sequence ? options : own ? <AudioPlayer key={`${own.track.id}:${index}`} trackName={name(own.track.id)} url={sceneMediaUrl(own.track.id)}
        clip={own.clip} level={levels.scene / 100} onChange={clip => set({ ...own, clip })}
        backing={sample && {
          url: sceneMediaUrl(sample.id), name: name(sample.id), clip: sample.clip, level: levels.background / 100, crossfade: own.crossfade ?? false,
          settings: <div className="audio-mix-source">
            {selectTrack}
            <label className="choice"><input type="checkbox" checked={own.crossfade ?? false}
              onChange={event => set({ ...own, crossfade: event.currentTarget.checked || undefined })} />{controls('crossfade')}</label>
            {own.crossfade && <p className="hint">{controls('crossfadeHint')}</p>}
          </div>,
        }}>{options}</AudioPlayer>
        : <div className="audio-mix-source">
          {sample ? <>
            {selectTrack}
            <p className="hint">{t('playlistClipScope')}</p>
            <AudioPlayer key={`${sample.id}-${index}`} trackName={name(sample.id)} url={sceneMediaUrl(sample.id)} clip={sample.clip}
              level={(mix?.background ?? musicMixDefaults(mode).background) / 100} showTrackName={false}
              onChange={clip => setTracks(tracks.map((track, i) => i === index ? { ...track, clip } : track))}>{options}</AudioPlayer>
          </> : <p>{t('emptyMix')}</p>}
          <div className="actions">
            {tracks.length < 30 && <button type="button" className="small-button" onClick={() => setChoosing('playlist')}>{t('addBackgroundTrack')}</button>}
            <button type="button" className="small-button" onClick={() => setChoosing('scene')}>{t('songForScene')}</button>
          </div>
        </div>}
    </AudioDialog>}
    {choosing && <MediaLibraryDialog current={choosing === 'scene' ? own?.track.id : undefined} only="audio"
      title={t(choosing === 'scene' ? 'songForScene' : 'addBackgroundTrack')} onPick={item => {
        const track = { id: item.id, kind: 'audio' as const };
        if (choosing === 'playlist') {
          setTracks([...tracks, track]);
          setSampleIndex(tracks.length);
        } else {
          set({ ...own, mode: 'play', track, sequence: undefined, clip: own?.track.id === item.id ? own.clip : undefined });
        }
        setChoosing(undefined);
      }} onClose={() => setChoosing(undefined)} />}
  </div>;
}
