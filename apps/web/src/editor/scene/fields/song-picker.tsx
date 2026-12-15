import { useEffect, useId, useRef, useState } from 'react';
import { MediaLibrarySchema, sceneMediaUrl, type MediaLibrary } from '@party/contracts';
import { roomApi } from '../../../room/api.js';
import { useTexts } from '../../../i18n/texts.js';
import { Icon } from '../../controls/icons.js';

type Song = MediaLibrary['items'][number];

/**
 * Add songs from the library to the game's playlist (board DlgMusicAdd): a small list under the button with a search,
 * the songs grouped by their library folder, a ▶ to listen, songs already on the playlist greyed out, and
 * one button that adds every chosen song to the end. Upload a song… opens the full media library for a new file.
 */
export function SongPicker({ taken, room, onAdd, onUpload, onClose }: {
  taken: string[]; room: number; onAdd: (ids: string[]) => void; onUpload: () => void; onClose: () => void;
}) {
  const t = useTexts('scene-panel');
  const [songs, setSongs] = useState<Song[]>(); const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState(''); const [chosen, setChosen] = useState<string[]>([]);
  const [playing, setPlaying] = useState<string>(); const audio = useRef<HTMLAudioElement | null>(null);
  const box = useRef<HTMLDivElement>(null); const title = useId();
  useEffect(() => {
    void roomApi('/api/host/media').then(data => setSongs(MediaLibrarySchema.parse(data).items.filter(item => item.kind === 'audio'))).catch(() => setFailed(true));
    box.current?.querySelector<HTMLInputElement>('input[type=search]')?.focus();
    const away = (event: PointerEvent) => { if (box.current && !box.current.contains(event.target as Node)) onClose(); };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.stopPropagation(); onClose(); } };
    document.addEventListener('pointerdown', away, true); document.addEventListener('keydown', escape, true);
    return () => { document.removeEventListener('pointerdown', away, true); document.removeEventListener('keydown', escape, true); audio.current?.pause(); };
  }, [onClose]);
  const listen = (song: Song) => {
    audio.current?.pause();
    if (playing === song.id) { setPlaying(undefined); return; }
    const player = new Audio(sceneMediaUrl(song.id)); audio.current = player; setPlaying(song.id);
    player.addEventListener('ended', () => setPlaying(current => current === song.id ? undefined : current));
    void player.play().catch(() => setPlaying(undefined));
  };
  const words = query.trim().toLowerCase();
  const shown = (songs ?? []).filter(song => [song.name, song.folder ?? '', ...(song.tags ?? [])].some(text => text.toLowerCase().includes(words)));
  // The library's folders (the owner's own order), then the songs in none.
  const folders = [...new Set(shown.flatMap(song => song.folder ? [song.folder] : []))].sort((a, b) => a.localeCompare(b));
  const groups = [...folders.map(folder => ({ key: `folder:${folder}`, label: folder, songs: shown.filter(song => song.folder === folder) })),
    { key: 'own', label: folders.length ? t('noFolder') : t('yourLibrary'), songs: shown.filter(song => !song.folder) }].filter(group => group.songs.length);
  const toggle = (id: string) => setChosen(current => current.includes(id) ? current.filter(entry => entry !== id) : current.length < room ? [...current, id] : current);
  return <div ref={box} className="song-picker" role="dialog" aria-labelledby={title}>
    <div className="song-picker-head"><strong id={title}>{t('addSongs')}</strong>{chosen.length > 0 && <span>{t('songsChosen', { count: chosen.length })}</span>}</div>
    <label className="song-picker-search"><Icon name="search" size={14} />
      <input type="search" aria-label={t('findSong')} placeholder={t('findSong')} value={query} onChange={event => setQuery(event.target.value)} /></label>
    <div className="song-picker-list">
      {failed ? <p className="hint">{t('songsFailed')}</p> : !songs ? <p className="hint">{t('songsLoading')}</p>
        : !groups.length ? <p className="hint">{t(query ? 'noSongMatch' : 'noSongsYet')}</p>
        : groups.map(group => <div key={group.key} role="group" aria-label={group.label}><h4 aria-hidden="true">{group.label}</h4>
          {group.songs.map(song => { const already = taken.includes(song.id); const on = chosen.includes(song.id);
            return <div key={song.id} className={`song-picker-row${already ? ' taken' : ''}${on ? ' on' : ''}`}>
              <label><input type="checkbox" checked={on || already} disabled={already || (!on && chosen.length >= room)} onChange={() => toggle(song.id)} />
                <span className="song-picker-name"><span>{song.name}</span>{already && <small>{t('inPlaylist')}</small>}</span></label>
              <button type="button" className="icon-only song-picker-play" aria-pressed={playing === song.id} aria-label={t(playing === song.id ? 'stopSong' : 'playSong', { name: song.name })} onClick={() => listen(song)}>
                <Icon name={playing === song.id ? 'pause' : 'play'} size={12} /></button>
            </div>; })}
        </div>)}
    </div>
    <div className="song-picker-foot">
      <p>{t('songsGoLast')}</p>
      <button type="button" className="small-button" onClick={onUpload}>{t('uploadSong')}</button>
      <button type="button" className="small-button accent" disabled={!chosen.length} onClick={() => onAdd(chosen)}>{chosen.length === 1 ? t('addOneSong') : chosen.length ? t('addCount', { count: chosen.length }) : t('addSongs')}</button>
    </div>
  </div>;
}
