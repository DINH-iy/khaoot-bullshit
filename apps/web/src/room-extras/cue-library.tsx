import { useEffect, useRef, useState } from 'react';
import { MediaLibrarySchema, sceneMediaUrl, type LibraryItem } from '@party/contracts';
import { roomApi } from '../room/api.js';
import { AudioDialog } from '../presentation/audio-player.js';
import { Icon } from '../presentation/icons.js';
import { useTexts } from '../i18n/texts.js';

/**
 * The library's songs and sounds to pick one (a mixer track, a moment sound, the sequence editor): rows after the host
 * room's Music tab (owner, 14 Dec 2026), grouped by folder, each with a ▶ to listen before picking. With `onDrag` it is
 * the sequence editor's side list, whose rows are dragged onto its timeline.
 */
export function CueLibrary({ onPick, close, onDrag }: { onDrag?: (item: LibraryItem | null) => void; onPick: (item: LibraryItem) => void; close: () => void }) {
  const t = useTexts('editor-media');
  const [items, setItems] = useState<LibraryItem[]>();
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [playing, setPlaying] = useState<string>();
  const audio = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    let live = true;
    void roomApi('/api/host/media').then(data => {
      if (live) setItems(MediaLibrarySchema.parse(data).items.filter(item => item.kind === 'audio'));
    }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; audio.current?.pause(); };
  }, []);
  const listen = (item: LibraryItem) => {
    audio.current?.pause();
    if (playing === item.id) { setPlaying(undefined); return; }
    const player = new Audio(sceneMediaUrl(item.id)); audio.current = player; setPlaying(item.id);
    player.addEventListener('ended', () => setPlaying(now => now === item.id ? undefined : now));
    void player.play().catch(() => setPlaying(undefined));
  };
  const words = query.trim().toLocaleLowerCase();
  const matches = items?.filter(item => [item.name, item.folder ?? '', ...(item.tags ?? [])].some(text => text.toLocaleLowerCase().includes(words)));
  const folders = [...new Set((matches ?? []).flatMap(item => item.folder ? [item.folder] : []))].sort((a, b) => a.localeCompare(b));
  const groups = [...folders.map(folder => ({ key: `folder:${folder}`, label: folder, items: (matches ?? []).filter(item => item.folder === folder) })),
    { key: 'none', label: folders.length ? t('noFolderGroup') : '', items: (matches ?? []).filter(item => !item.folder) }].filter(group => group.items.length);
  const contents = <div className="cue-library">
    {!onDrag && <p className="cue-library-sub">{t('librarySub')}</p>}
    <label className="cue-library-search"><Icon name="search" size={14} />
      <input type="search" aria-label={t('audios')} placeholder={t('findSound')} value={query} onChange={event => setQuery(event.target.value)} /></label>
    {failed ? <p role="alert">{t('libraryFailed')}</p> : !items ? <p role="status">{t('loading')}</p> : !groups.length ? <p className="cue-library-empty">{t(items.length ? 'noFiles' : 'noSongs')}</p>
      : <div className="cue-library-groups">{groups.map(group => <section key={group.key} aria-label={group.label || undefined}>
        {group.label && <h3><Icon name="folder" size={12} />{group.label}</h3>}
        <ul className="cue-library-list">{group.items.map(item => <li key={item.id} className={playing === item.id ? 'is-now' : undefined}>
          <button type="button" className="cue-library-pick" draggable={Boolean(onDrag)} onDragStart={event => {
            event.dataTransfer.setData('application/x-party-song', item.id); event.dataTransfer.effectAllowed = 'copy'; onDrag?.(item);
          }} onDragEnd={() => onDrag?.(null)} onClick={() => onPick(item)}>
            <span className="cue-library-art" aria-hidden="true"><Icon name="music" size={14} /></span>
            <span className="cue-library-name">{item.name}</span>
            {item.tags?.length ? <small aria-hidden="true">{item.tags.map(tag => `#${tag}`).join(' ')}</small> : null}
          </button>
          <button type="button" className="cue-library-play" aria-pressed={playing === item.id} aria-label={t(playing === item.id ? 'stopListening' : 'listenTo', { name: item.name })}
            title={t(playing === item.id ? 'stopListening' : 'listenTo', { name: item.name })} onClick={() => listen(item)}><Icon name={playing === item.id ? 'pause' : 'play'} size={12} /></button>
        </li>)}</ul>
      </section>)}</div>}
  </div>;
  return onDrag ? <section className="sequence-library" aria-label={t('library')}>{contents}</section>
    : <AudioDialog title={t('library')} close={close}>{contents}</AudioDialog>;
}
