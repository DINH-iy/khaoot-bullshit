import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { MediaLibrarySchema, sceneMediaUrl, type LibraryItem } from '@party/contracts';
import { roomApi } from '../room/api.js';
import { Icon, type IconName } from '../presentation/icons.js';
import { songClock, useSongLengths } from '../presentation/song-length.js';
import { Dialog } from '../ui/dialog.js';
import { usePhone } from '../ui/use-phone.js';
import { useTexts } from '../i18n/texts.js';
import './cue-library.css';

/**
 * Opens the full media library to pick a song there (the editor provides it; the host room has none). The picker closes
 * itself first; the song picked in the library is handed to the picker's own onPick.
 */
export const MediaLibraryOpener = createContext<((onPick: (item: LibraryItem) => void) => void) | undefined>(undefined);

/** The library's songs and sounds; `reload` after a failed load. */
function useLibrarySongs() {
  const [items, setItems] = useState<LibraryItem[]>();
  const [failed, setFailed] = useState(false);
  const live = useRef(true);
  const load = useCallback(() => {
    setFailed(false); setItems(undefined);
    void roomApi('/api/host/media').then(data => {
      if (live.current) setItems(MediaLibrarySchema.parse(data).items.filter(item => item.kind === 'audio'));
    }).catch(() => { if (live.current) setFailed(true); });
  }, []);
  useEffect(() => { live.current = true; load(); return () => { live.current = false; }; }, [load]);
  return { items, failed, reload: load };
}

/**
 * The library picker (board MU_picker, parts on MU_parts): the library's songs and sounds grouped by folder, each a row
 * with its length and a ▶ to listen first; tapping a row picks it. On a phone a sheet with a tab per folder. Used for a
 * mixer track, a moment sound and the sequence editor; with `onDrag` it is the sequence editor's side list, whose rows
 * are dragged onto its timeline.
 */
export function CueLibrary({ onPick, close, onDrag, title }: {
  onDrag?: (item: LibraryItem | null) => void; onPick: (item: LibraryItem) => void; close: () => void;
  /** What the sound is for (“Add a track”, the default). */
  title?: string;
}) {
  const t = useTexts('editor-media');
  const phone = usePhone();
  const openLibrary = useContext(MediaLibraryOpener);
  const { items, failed, reload } = useLibrarySongs();
  const lengths = useSongLengths(items?.map(item => item.id) ?? []);
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<string>();
  const [playing, setPlaying] = useState<string>();
  const audio = useRef<HTMLAudioElement | null>(null);
  useEffect(() => () => audio.current?.pause(), []);
  const listen = (item: LibraryItem) => {
    audio.current?.pause();
    if (playing === item.id) { setPlaying(undefined); return; }
    const player = new Audio(sceneMediaUrl(item.id)); audio.current = player; setPlaying(item.id);
    player.addEventListener('ended', () => setPlaying(now => now === item.id ? undefined : now));
    void player.play().catch(() => setPlaying(undefined));
  };
  const pick = (item: LibraryItem) => { audio.current?.pause(); onPick(item); };
  const words = query.trim().toLocaleLowerCase();
  const matches = items?.filter(item => [item.name, item.folder ?? '', ...(item.tags ?? [])].some(text => text.toLocaleLowerCase().includes(words)));
  const folders = [...new Set((matches ?? []).flatMap(item => item.folder ? [item.folder] : []))].sort((a, b) => a.localeCompare(b));
  const groups = [...folders.map(folder => ({ key: `folder:${folder}`, label: folder, items: (matches ?? []).filter(item => item.folder === folder) })),
    { key: 'none', label: folders.length ? t('noFolderGroup') : '', items: (matches ?? []).filter(item => !item.folder) }].filter(group => group.items.length);
  // A phone shows one folder at a time behind tabs; a search shows every match.
  const tabbed = phone && !onDrag && !words && groups.length > 1;
  const onTab = tabbed ? groups.find(group => group.key === tab)?.key ?? groups[0]!.key : undefined;
  const shown = onTab ? groups.filter(group => group.key === onTab) : groups;
  const fromLibrary = openLibrary && !onDrag ? () => { audio.current?.pause(); close(); openLibrary(onPick); } : undefined;

  const state: { icon: IconName; tone?: 'danger'; title: string; sub: string; action?: { label: string; run: () => void } } | undefined =
    failed ? { icon: 'circle-alert', tone: 'danger', title: t('pickFailed'), sub: t('pickFailedSub'), action: { label: t('tryAgain'), run: reload } }
    : !items ? { icon: 'music', title: t('loading'), sub: t('pickLoadingSub') }
    : !items.length ? { icon: 'music', title: t('pickEmpty'), sub: t('pickEmptySub'), ...(fromLibrary ? { action: { label: t('openLibrary'), run: fromLibrary } } : {}) }
    : !groups.length ? { icon: 'search', title: t('pickNone', { query: query.trim() }), sub: t('pickNoneSub'), ...(fromLibrary ? { action: { label: t('openLibrary'), run: fromLibrary } } : {}) }
    : undefined;

  const contents = <div className="cue-library">
    <label className="cue-library-search"><Icon name="search" size={16} />
      <input type="search" aria-label={t('pickSearch')} placeholder={t('pickSearch')} value={query} onChange={event => setQuery(event.target.value)} /></label>
    {state ? <div className="cue-library-state" role={failed ? 'alert' : 'status'}>
      <span className={`cue-library-state-art${state.tone ? ` is-${state.tone}` : ''}`} aria-hidden="true"><Icon name={state.icon} size={20} /></span>
      <strong>{state.title}</strong><span>{state.sub}</span>
      {state.action && <button type="button" className="cue-library-state-button" onClick={state.action.run}>{state.action.label}</button>}
    </div>
      : <div className="cue-library-groups">{shown.map(group => <section key={group.key} aria-label={group.label || undefined}>
        {group.label && !onTab && <h3><Icon name="folder" size={13} />{t('groupCount', { name: group.label, count: group.items.length })}</h3>}
        <ul className="cue-library-list">{group.items.map(item => <li key={item.id} className={playing === item.id ? 'is-now' : undefined}>
          <button type="button" className="cue-library-pick" aria-label={item.name} draggable={Boolean(onDrag)} onDragStart={event => {
            event.dataTransfer.setData('application/x-party-song', item.id); event.dataTransfer.effectAllowed = 'copy'; onDrag?.(item);
          }} onDragEnd={() => onDrag?.(null)} onClick={() => pick(item)}>
            <span className="cue-library-art" aria-hidden="true"><Icon name="music" size={14} /></span>
            <span className="cue-library-name">{item.name}</span>
            <span className="cue-library-length">{songClock(lengths.get(item.id))}</span>
          </button>
          <button type="button" className="cue-library-play" aria-pressed={playing === item.id} aria-label={t(playing === item.id ? 'stopListening' : 'listenTo', { name: item.name })}
            title={t(playing === item.id ? 'stopListening' : 'listenTo', { name: item.name })} onClick={() => listen(item)}><Icon name={playing === item.id ? 'pause' : 'play'} size={14} /></button>
        </li>)}</ul>
      </section>)}</div>}
    {!onDrag && !(phone && fromLibrary) && <p className="cue-library-hint">{t(phone ? 'pickHintShort' : 'pickHint')}</p>}
  </div>;
  if (onDrag) return <section className="sequence-library" aria-label={t('library')}>{contents}</section>;
  return <Dialog className="music-dialog lib-picker" icon="music" title={title ?? t('pickTitle')} sub={phone ? '' : t('pickSubtitle')} surface={phone ? 'phone' : 'desktop'} width={600}
    onClose={() => { audio.current?.pause(); close(); }} {...(onTab ? { tabs: groups.map(group => ({ value: group.key, label: group.label })), tab: onTab, onTab: setTab } : {})}
    {...(phone && fromLibrary ? { footNote: t('pickHintShort'), primary: { label: t('openLibraryShort'), onClick: fromLibrary } } : {})}>{contents}</Dialog>;
}
