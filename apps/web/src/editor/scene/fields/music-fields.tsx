import { useEffect, useRef, useState } from 'react';
import { MediaLibrarySchema, sceneMediaUrl, type GameMusic, type GameRoomSettings, type SceneMusic } from '@party/contracts';
import { roomApi } from '../../../room/api.js';
import { isRoundScene, isWheelScene, type Definition, type Stage } from '../../model.js';
import type { RoundGraphic } from '@party/contracts';
import { translate, useTexts, type TextKeyOf } from '../../../i18n/texts.js';
const t = (key: TextKeyOf<'editor-media'>, values?: Record<string, string | number>) => translate('editor-media', key, values);
import { MediaLibraryDialog } from './media-field.js';
import { Mixer } from '../../../mixer/mixer.js';
import { gameMomentCues, mixOf, sceneEntries, sceneMoments } from '../../../mixer/mixer-model.js';
import { useSoundSets } from '../../../mixer/library-folders.js';
import { songClock, useSongLengths } from '../../../presentation/song-length.js';
import './scene-music.css';
import { RoundSoundControls } from '../../../room-extras/audio-controls.js';
import { mixerEntrance } from '../../../room/round-entrance-audio.js';
import { Icon as PresentationIcon } from '../../../presentation/icons.js';

// Music (contracts/media.ts): the game's background playlist (Game settings) and what each scene does with it.
type Track = GameMusic['tracks'][number];
const modes = () => [
  { value: 'keep', label: t('keep') }, { value: 'play', label: t('own') }, { value: 'quiet', label: t('quiet') }, { value: 'stop', label: t('stop') },
] as const;
type Mode = 'keep' | 'play' | 'quiet' | 'stop';
// The cards' names for the Guides' Show me (editor/guides/guide-book.ts).
const GUIDE_MODES: Record<Mode, string> = { keep: 'music-keep', play: 'music-own', quiet: 'music-quiet', stop: 'music-stop' };
/** A scene's part with its own music or sound (a song, quieter or stopped music, its own volumes): marked on its card and list row. */
/** A scene shown in a round graphic (a Round scene, or a cutscene in a graphic), as the room has it: its entrance plays. */
const editorRoundIntro = (stage: Stage) => {
  if (isRoundScene(stage)) return stage['newRound'] as { style?: 'own'; graphic?: RoundGraphic };
  const graphic = stage['graphic']; if (typeof graphic !== 'string') return undefined;
  return graphic === 'beams' ? {} : { graphic: graphic as RoundGraphic };
};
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
 * A scene's Music tab (board MU_scene, page 36): what the scene plays as four cards (the playlist, its own song,
 * quieter, silence), then the own song's card (▶, This song / Random from a folder, Change…) or a line on what the
 * mode does; the crossfade; the mixer and the moment sounds as two rows.
 */
export function SceneMusicFields({ stage, definition, onChange, onPlaylistChange }: {
  stage: Stage; definition: Definition; onChange: (next: Stage) => void; onPlaylistChange: (next: Definition, group?: string) => void;
}) {
  const controls = useTexts('audio-controls');
  const sm = useTexts('scene-music');
  const entrance = mixerEntrance({ roundIntro: editorRoundIntro(stage) });
  const music = (stage['music'] as SceneMusic | undefined) ?? { mode: 'keep' };
  const { mode } = music;
  const own = mode === 'play' ? music : undefined;
  const playlist = definition['music'] as GameMusic | undefined;
  const tracks = playlist?.tracks ?? [];
  const [mixing, setMixing] = useState<false | 'tracks' | 'sounds'>(false);
  const sets = useSoundSets();
  const folders = Object.keys(sets).sort((a, b) => a.localeCompare(b));
  const [pickingFolder, setPickingFolder] = useState(false);
  const mx = useTexts('mixer');
  const listen = useListen(); const page = useTexts('music-page');
  const ownCues = Object.keys(music.cues ?? {}).length;
  const [choosing, setChoosing] = useState<'scene' | 'playlist'>();
  const name = useSongNames([...(own ? [own.track.id] : []), ...tracks.map(track => track.id), ...(own?.sequence ?? []).map(track => track.id), ...(music.sounds ?? []).flatMap(track => track.clips.map(clip => clip.id))]);
  const lengths = useSongLengths(own ? [own.track.id] : []);
  const setTracks = (next: Track[]) => onPlaylistChange({ ...definition, music: { ...playlist, tracks: next } }, 'music');
  const set = (next: SceneMusic) => { const copy: Stage = { ...stage }; if (next.mode === 'keep' && !next.mix && !next.sounds && !next.cues) delete copy['music']; else copy['music'] = next; onChange(copy); };
  // Changing what the scene does with the music keeps its sound tracks and moment sounds.
  const extras = { ...(music.sounds ? { sounds: music.sounds } : {}), ...(music.cues ? { cues: music.cues } : {}) };
  const levels0 = mixOf(music);
  const quietLevel = mode === 'quiet' ? levels0.background : mixOf({ mode: 'quiet' }).background;
  const mixSummary = mode === 'stop' && !music.sounds ? mx('summaryPlaylist', { background: 0 }) : own
    ? mx('summary', { background: levels0.backgroundMuted ? 0 : levels0.background, scene: levels0.sceneMuted ? 0 : levels0.scene })
    : mx('summaryPlaylist', { background: levels0.backgroundMuted ? 0 : levels0.background });
  const countdown = typeof stage['countdownSeconds'] === 'number' ? stage['countdownSeconds'] : typeof definition['getReadySeconds'] === 'number' ? definition['getReadySeconds'] : 0;
  const choose = (next: Mode) => { if (next === 'play') { if (!own) setChoosing('scene'); } else if (next !== mode) set({ mode: next, ...extras }); };
  const setFolder = (folder: string | undefined) => { if (!own) return; set(folder ? { ...own, folder } : (({ folder: _gone, ...rest }) => rest)(own)); setPickingFolder(false); };
  const start = own ? (sceneEntries(own)[0]?.clip?.start ?? own.clip?.start ?? 0) : 0;
  const ownSub = own ? own.folder ? (sets[own.folder]?.length === 1 ? sm('folderSubOne') : sm('folderSub', { count: sets[own.folder]?.length ?? 0 }))
    : [songClock(lengths.get(own.track.id) ?? NaN), start > 0 ? sm('startsAt', { time: songClock(start) }) : ''].filter(Boolean).join(' · ') : '';
  const playingOwn = own ? listen.playing === own.track.id : false;
  const icons = { keep: 'music', play: 'music', quiet: 'volume-2', stop: 'volume-x' } as const;
  const cardSub = { keep: sm('keepSub'), play: sm('ownSub'), quiet: sm('quietSub', { level: quietLevel }), stop: sm('stopSub') };
  const info = mode === 'keep' ? [sm('keepTitle'), sm('keepText')] : mode === 'quiet' ? [sm('quietTitle', { level: quietLevel }), sm('quietText')] : mode === 'stop' ? [sm('stopTitle'), sm('stopText')] : null;
  return <div className="music-fields scene-music">
    {mixing && <Mixer startTab={mixing} sub={mx('subEditor', { scene: stage.prompt || stage.title || mx('title') })} music={music}
      playlist={tracks.map(track => ({ id: track.id, url: sceneMediaUrl(track.id), title: name(track.id) }))} name={name}
      moments={sceneMoments(countdown, stage.durationMs === undefined || stage.durationMs === null ? null : stage.durationMs / 1000)}
      footNote={mx('editorNote')} footNoteShort={mx('editorNoteShort')} apply="done" onApply={next => { set(next); setMixing(false); }} onReset={() => undefined} onClose={() => setMixing(false)}
      gameCues={gameMomentCues((definition['room'] as GameRoomSettings | undefined)?.eventCues, (definition['room'] as GameRoomSettings | undefined)?.revealSound)}
      entrance={entrance} wheel={isWheelScene(stage)}
      sounds={(cues, change) => <RoundSoundControls variant="mixer" inherit value={cues} onChange={change} />} />}
    <div className="sm-modes" role="group" aria-labelledby="sm-plays">
      <h3 id="sm-plays" className="sm-label">{sm('plays')}</h3>
      {modes().map(choice => <button key={choice.value} type="button" className="sm-mode" data-guide={GUIDE_MODES[choice.value]} aria-pressed={mode === choice.value} aria-label={choice.label} aria-describedby={`sm-${choice.value}`} onClick={() => choose(choice.value)}>
        <PresentationIcon name={icons[choice.value]} size={15} /><strong>{choice.label}</strong><small id={`sm-${choice.value}`}>{cardSub[choice.value]}</small></button>)}
    </div>
    {info && <div className="sm-info"><strong>{info[0]}</strong><span>{info[1]}</span>
      {/* The round graphic's entrance: the playlist dips under it unless the mixer changes that (owner, 16 Dec 2026). */}
      {mode === 'keep' && entrance && !music.mix && <span>{sm(entrance.kind === 'song' ? 'entranceSong' : 'entranceEffects', { graphic: entrance.name })}</span>}
      {mode === 'keep' && !entrance && isWheelScene(stage) && !music.mix && <span>{sm('wheelQuieter')}</span>}</div>}
    {own && <div className="music-own">
      <div className="music-own-row">
        <span className={`music-own-art${own.folder ? ' is-set' : ''}`} aria-hidden="true"><PresentationIcon name={own.folder ? 'shuffle' : 'music'} size={20} /></span>
        <span className="music-own-text"><strong className="music-name">{own.folder ? page('randomFrom', { folder: own.folder }) : name(own.track.id)}</strong>
          {ownSub && <small>{ownSub}</small>}</span>
        <button type="button" className="music-own-play" data-guide="music-listen" aria-pressed={playingOwn} aria-label={page(playingOwn ? 'stop' : 'play', { name: name(own.track.id) })}
          title={page(playingOwn ? 'stop' : 'play', { name: name(own.track.id) })} onClick={() => listen.toggle(own.track.id)}><PresentationIcon name={playingOwn ? 'pause' : 'play'} size={15} /></button>
      </div>
      <div className="sm-plays"><span id="sm-plays-label">{sm('playsLabel')}</span>
        <span className="sm-segmented" role="group" aria-labelledby="sm-plays-label">
          <button type="button" aria-pressed={!own.folder} onClick={() => setFolder(undefined)}>{sm('thisSong')}</button>
          <button type="button" aria-pressed={Boolean(own.folder)} disabled={!folders.length && !own.folder} title={folders.length || own.folder ? undefined : sm('noFolders')}
            onClick={() => { if (!own.folder) setFolder(folders[0]); }}>{sm('fromFolder')}</button>
        </span></div>
      <div className="music-own-actions">
        {own.folder ? <button type="button" className="sm-change" data-guide="music-change" aria-expanded={pickingFolder} onClick={() => setPickingFolder(!pickingFolder)}><PresentationIcon name="arrow-left-right" size={15} />{sm('changeFolder')}</button>
          : <button type="button" className="sm-change" data-guide="music-change" onClick={() => setChoosing('scene')}><PresentationIcon name="arrow-left-right" size={15} />{t('changeSong')}</button>}
      </div>
      {own.folder && pickingFolder && <div className="sm-folders" role="group" aria-label={sm('folders')}>
        {[...new Set([...folders, own.folder])].map(folder => <button key={folder} type="button" aria-pressed={own.folder === folder} onClick={() => setFolder(folder)}>
          <PresentationIcon name="folder" size={15} /><span>{folder}</span><small>{sets[folder]?.length ?? 0}</small></button>)}
      </div>}
    </div>}
    {own && tracks.length > 0 && <div className="sm-switch"><span className="sm-switch-text"><strong id="sm-crossfade">{controls('crossfade')}</strong><small>{sm('crossfadeHint')}</small></span>
      <button type="button" role="switch" className="ui-switch ui-press" aria-checked={own.crossfade ?? false} aria-labelledby="sm-crossfade"
        onClick={() => set({ ...own, crossfade: own.crossfade ? undefined : true })} /></div>}
    <div className="sm-rows">
      <button type="button" className="mixer-open" data-guide="music-mixer" aria-haspopup="dialog" title={mx('openHint')} onClick={() => setMixing('tracks')}>
        <span className="sm-row-icon" aria-hidden="true"><PresentationIcon name="sliders-vertical" size={15} /></span><span>{mx('open')}</span><small>{[mixSummary, music.sounds?.length ? music.sounds.length === 1 ? sm('soundTrackOne') : sm('soundTracks', { count: music.sounds.length }) : ''].filter(Boolean).join(' · ')}</small>
        <PresentationIcon name="chevron-right" size={16} className="sm-chevron" /></button>
      <button type="button" className="mixer-open" data-guide="music-moments" aria-haspopup="dialog" onClick={() => setMixing('sounds')}>
        <span className="sm-row-icon" aria-hidden="true"><PresentationIcon name="bell" size={15} /></span><span>{mx('momentSounds')}</span>
        <small>{ownCues ? mx(ownCues === 1 ? 'momentSoundsOne' : 'momentSoundsMany', { count: ownCues }) : mx('momentSoundsGame')}</small>
        <PresentationIcon name="chevron-right" size={16} className="sm-chevron" /></button>
    </div>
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
