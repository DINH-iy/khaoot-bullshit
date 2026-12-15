import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MediaLibrarySchema, sceneMediaUrl, type GameRoomSettings, type ListedLibraryItem } from '@party/contracts';
import { roomApi } from '../../room/api.js';
import { useTexts } from '../../i18n/texts.js';
import { Icon } from '../../presentation/icons.js';
import { RoundSoundControls } from '../../room-extras/audio-controls.js';
import { GameMusicFields } from '../scene/fields/music-fields.js';
import type { Definition } from '../model.js';
import './music-page.css';

/**
 * Music & sounds (owner, 14 Dec 2026), from the editor's menu: the game's background playlist, the moment sounds every
 * scene plays (a scene's Music tab can choose its own), and the library's sound sets: each folder of songs and sounds,
 * one of which plays at random wherever the folder is chosen. Styled after the host room's Music tab.
 */
export function MusicPage({ definition, onChange, readOnly, onLibrary, onClose }: {
  definition: Definition; onChange: (next: Definition, group?: string) => void; readOnly: boolean; onLibrary: () => void; onClose: () => void;
}) {
  const t = useTexts('music-page');
  const title = useId();
  const box = useRef<HTMLDivElement>(null);
  const room = (definition['room'] as GameRoomSettings | undefined) ?? {};
  const [songs, setSongs] = useState<ListedLibraryItem[]>();
  const [playing, setPlaying] = useState<string>();
  const audio = useRef<HTMLAudioElement>(undefined);
  // A portal like the media library's (not a native modal dialog): the library and the mixer it opens stack above it.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    box.current?.querySelector<HTMLElement>('h2')?.focus();
    return () => { audio.current?.pause(); opener?.focus?.(); };
  }, []);
  useEffect(() => {
    void roomApi('/api/host/media').then(data => setSongs(MediaLibrarySchema.parse(data).items.filter(item => item.kind === 'audio'))).catch(() => setSongs([]));
  }, []);
  const listen = (id: string) => {
    audio.current?.pause();
    if (playing === id) { setPlaying(undefined); return; }
    const player = new Audio(sceneMediaUrl(id)); audio.current = player; setPlaying(id);
    player.addEventListener('ended', () => setPlaying(now => now === id ? undefined : now));
    void player.play().catch(() => setPlaying(undefined));
  };
  const folders = [...new Set((songs ?? []).flatMap(song => song.folder ? [song.folder] : []))].sort((a, b) => a.localeCompare(b));
  const setCues = (eventCues: GameRoomSettings['eventCues']) => {
    const nextRoom: GameRoomSettings = { ...room };
    if (eventCues && Object.values(eventCues).some(choice => choice !== undefined)) nextRoom.eventCues = eventCues; else delete nextRoom.eventCues;
    const next = { ...definition };
    if (Object.keys(nextRoom).length) next['room'] = nextRoom; else delete next['room'];
    onChange(next, 'room');
  };
  return createPortal(<div className="ed-dialog-backdrop music-page-backdrop" onPointerDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div ref={box} className="music-page" role="dialog" aria-modal="true" aria-labelledby={title}
      // Escape in a dialog opened from here (the library, the mixer) closes that one only: they sit outside this box.
      onKeyDown={event => { if (event.key === 'Escape' && !event.defaultPrevented && box.current?.contains(event.target as Node)) { event.stopPropagation(); onClose(); } }}>
    <header className="music-page-head">
      <span className="mp-art" aria-hidden="true"><Icon name="music" size={20} /></span>
      <span className="mp-text"><h2 id={title} tabIndex={-1}>{t('title')}</h2><small>{t('sub')}</small></span>
      <button type="button" className="mp-close" aria-label={t('close')} title={t('close')} onClick={onClose}><Icon name="x" size={18} /></button>
    </header>
    <div className="music-page-body">
      <section className="mp-card" aria-labelledby={`${title}-playlist`}>
        <h3 id={`${title}-playlist`}><Icon name="music" size={15} />{t('playlist')}</h3>
        <fieldset disabled={readOnly}><GameMusicFields definition={definition} onChange={onChange} /></fieldset>
      </section>
      <section className="mp-card" aria-labelledby={`${title}-moments`}>
        <h3 id={`${title}-moments`}><Icon name="party-popper" size={15} />{t('moments')}</h3>
        <p className="mp-hint">{t('momentsHint')}</p>
        {room.eventSounds === false && <p className="mp-hint mp-warning" role="status"><Icon name="volume-x" size={14} />{t('momentsOff')}</p>}
        <div className="mixer-sounds"><RoundSoundControls variant="mixer" value={room.eventCues} oldReveal={room.revealSound} disabled={readOnly} onChange={setCues} /></div>
      </section>
      <section className="mp-card" aria-labelledby={`${title}-sets`}>
        <h3 id={`${title}-sets`}><Icon name="layers" size={15} />{t('sets')}</h3>
        <p className="mp-hint">{t('setsHint')}</p>
        {!songs ? <p className="mp-hint" role="status">{t('loading')}</p>
          : !folders.length ? <p className="mp-empty">{t('noSets')}</p>
          : <ul className="mp-sets">{folders.map(folder => { const inside = songs.filter(song => song.folder === folder);
            return <li key={folder}><details>
              <summary><span className="mp-art is-small" aria-hidden="true"><Icon name="layers" size={14} /></span>
                <span className="mp-text"><strong>{folder}</strong><small>{t(inside.length === 1 ? 'soundsOne' : 'soundsMany', { count: inside.length })}</small></span>
                <Icon name="chevron-down" size={16} className="mp-chevron" /></summary>
              <ul className="mp-songs">{inside.map(song => <li key={song.id} className={playing === song.id ? 'is-now' : undefined}>
                <button type="button" className="mp-play" aria-pressed={playing === song.id} aria-label={t(playing === song.id ? 'stop' : 'play', { name: song.name })}
                  title={t(playing === song.id ? 'stop' : 'play', { name: song.name })} onClick={() => listen(song.id)}><Icon name={playing === song.id ? 'pause' : 'play'} size={14} /></button>
                <span className="mp-text"><strong>{song.name}</strong>{song.tags?.length ? <small>{song.tags.map(tag => `#${tag}`).join(' ')}</small> : null}</span>
              </li>)}</ul>
            </details></li>; })}</ul>}
        <div className="mp-actions"><button type="button" className="mp-button" onClick={onLibrary}><Icon name="image" size={15} />{t('openLibrary')}</button></div>
      </section>
    </div>
    </div>
  </div>, document.querySelector('.editor') ?? document.body);
}
