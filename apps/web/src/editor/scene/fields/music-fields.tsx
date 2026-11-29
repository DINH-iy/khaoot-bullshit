import { useEffect, useState } from 'react';
import { DEFAULT_SONGS, MediaLibrarySchema, musicMixDefaults, sceneMediaUrl, type GameMusic, type LibraryItem, type SceneMusic } from '@party/contracts';
import { roomApi } from '../../../room/api.js';
import { Segmented } from '../../controls/segmented.js';
import { Icon } from '../../controls/icons.js';
import type { Definition, Stage } from '../../model.js';
import { translate, useTexts } from '../../../i18n/texts.js';
import { AUDIO_CONTROL_TEXTS, MixLevels, MusicTimingFields } from '../../../room-extras/audio-controls.js';
import { MEDIA_TEXTS } from './media.text.js';
const t = (key: keyof typeof MEDIA_TEXTS.en, values?: Record<string, string | number>) => translate(MEDIA_TEXTS, key, values);
import { MediaLibraryDialog } from './media-field.js';
import { AudioDialogButton, AudioPlayerButton } from '../../../presentation/audio-player.js';

// Music (contracts/media.ts): the game's background playlist (Game settings) and what each scene does with it.
type Track = GameMusic['tracks'][number];
const modes = () => [
  { value: 'keep', label: t('keep'), hint: t('keepHint') }, { value: 'play', label: t('own'), hint: t('ownHint') },
  { value: 'quiet', label: t('quiet'), hint: t('quietHint') }, { value: 'stop', label: t('stop'), hint: t('stopHint') },
] as const;
type Mode = 'keep' | 'play' | 'quiet' | 'stop';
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
  const tracks = ((definition['music'] as { tracks?: Track[] } | undefined)?.tracks ?? []);
  const [adding, setAdding] = useState(false); const name = useSongNames(tracks.map(track => track.id));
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
  return <div className="music-fields">
    <p className="hint">{t('playlistHint')}</p>
    {tracks.length > 0 && <ol className="music-list">{tracks.map((track, position) => <li key={`${track.id}-${position}`}>
      <span className="music-name" title={name(track.id)}>{name(track.id)}</span>
      <AudioPlayerButton url={sceneMediaUrl(track.id)} trackName={name(track.id)} clip={track.clip}
        onChange={clip => set(tracks.map((entry, index) => index === position ? { ...entry, clip } : entry))} />
      <button type="button" className="icon-only" aria-label={t('moveUp', { name: name(track.id) })} disabled={position === 0} onClick={() => move(position, position - 1)}><span aria-hidden="true">↑</span></button>
      <button type="button" className="icon-only danger-icon" aria-label={t('takeOff', { name: name(track.id) })} onClick={() => set(tracks.filter((_, index) => index !== position))}><Icon name="trash" size={14} /></button>
    </li>)}</ol>}
    <div className="actions">
      <button type="button" className="small-button with-icon" disabled={tracks.length >= 30} onClick={() => setAdding(true)}><Icon name="plus" size={16} />{t('addSong')}</button>
      <button type="button" className="small-button" disabled={tracks.length >= 30} onClick={addStandard}>{t('useStandard')}</button></div>
    {tracks.length > 1 && <div className="check-row">
      <label className="choice"><input type="checkbox" checked={Boolean(music?.shuffle)} onChange={event => option('shuffle', event.target.checked)} />{t('shuffle')}</label>
      <label className="choice"><input type="checkbox" checked={Boolean(music?.fade)} onChange={event => option('fade', event.target.checked)} />{t('fadeSongs')}</label></div>}
    {note && <p className="hint" role="status">{note}</p>}
    {adding && <MediaLibraryDialog current={undefined} only="audio" title={t('addSong')} onPick={(item: LibraryItem) => { set([...tracks, { id: item.id, kind: 'audio' }]); setAdding(false); }} onClose={() => setAdding(false)} />}
  </div>;
}

/** A scene's Music group: keep the background music, its own song, quieter, or silence. */
export function SceneMusicFields({ stage, onChange }: { stage: Stage; onChange: (next: Stage) => void }) {
  const controls = useTexts(AUDIO_CONTROL_TEXTS);
  const music = (stage['music'] as SceneMusic | undefined) ?? { mode: 'keep' };
  const { mode } = music;
  const own = mode === 'play' ? music : undefined;
  const mix = 'mix' in music ? music.mix : undefined;
  const [choosing, setChoosing] = useState(false); const name = useSongNames(own ? [own.track.id] : []);
  const set = (next: SceneMusic) => { const copy: Stage = { ...stage }; if (next.mode === 'keep' && !next.mix) delete copy['music']; else copy['music'] = next; onChange(copy); };
  const options = music.mode !== 'stop' && <div className="audio-mix-options">
    <MixLevels mix={mix ?? musicMixDefaults(mode)} playlist ownSong={Boolean(own)} onChange={next => set({ ...music, mix: next })} />
    {own && <MusicTimingFields timing={own.timing ?? { start: 'scene', end: 'next' }} onChange={timing => set({ ...own, timing })} />}
    {(mix || own?.timing) && <div className="actions"><button type="button" className="small-button"
      onClick={() => set(music.mode === 'play' ? { mode: 'play', track: music.track, clip: music.clip } : { mode: music.mode })}>{controls('reset')}</button></div>}
  </div>;
  return <div className="music-fields">
    <Segmented label={t('duringScene')} stacked value={mode} choices={modes()} onChange={next => { if (next === 'play') { if (!own) setChoosing(true); } else if (next !== mode) set({ mode: next }); }} />
    {own ? <div className="music-own"><span className="music-name">{name(own.track.id)}</span>
      <AudioPlayerButton label={controls('advanced')} title={controls('advanced')} trackName={name(own.track.id)}
        url={sceneMediaUrl(own.track.id)} clip={own.clip} level={(mix?.scene ?? 100) / 100} onChange={clip => set({ ...own, clip })}>
        {options}
      </AudioPlayerButton>
      <button type="button" className="small-button" onClick={() => setChoosing(true)}>{t('changeSong')}</button></div>
      : mode !== 'stop' && <div className="actions"><AudioDialogButton label={controls('advanced')} title={controls('advanced')}>{options}</AudioDialogButton></div>}
    {choosing && <MediaLibraryDialog current={own?.track.id} only="audio" title={t('songForScene')} onPick={item => { set({ ...own, mode: 'play', track: { id: item.id, kind: 'audio' }, clip: own?.track.id === item.id ? own.clip : undefined }); setChoosing(false); }} onClose={() => setChoosing(false)} />}
  </div>;
}
