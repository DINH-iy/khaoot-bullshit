import { Dropdown } from '../../../ui/dropdown.js';
import { Loader } from '../../../ui/loader.js';
import { useEffect, useId, useRef, useState } from 'react';
import { useToasts } from '../../../ui/toasts.js';
import { createPortal } from 'react-dom';
import { LIBRARY_ACCEPT, LIBRARY_FOLDER_MAX, LIBRARY_LIMITS, LIBRARY_TAG_MAX, LIBRARY_TAGS_MAX, LibraryItemSchema, MediaLibrarySchema, sceneMediaUrl, type SceneMedia, type YouTubeClip, type LibraryItem, type LibraryKind, type ListedLibraryItem, type MediaLibrary, type SceneMediaKind } from '@party/contracts';
import { ANSWERS_ACCEPT, isAnswersFile, readAnswersFile, sheetFile } from '../../../room-extras/before-answers-file.js';
import { RoomApiError, roomApi } from '../../../room/api.js';
import { AudioPlayerButton } from '../../../presentation/audio-player.js';
import { LARGE_PICTURE_BYTES, makeLibraryPictureSmaller, uploadLibraryFile } from '../../../presentation/library-upload.js';
import { songClock, useSongLengths } from '../../../presentation/song-length.js';
import { Icon } from '../../controls/icons.js';
import { ContextMenu, type MenuAction } from '../../controls/action-menu.js';
import { translate, useTexts, type TextKeyOf } from '../../../i18n/texts.js';
import { AudioEditForm, type AudioEdit } from './audio-edit.js';
import { AudioTrim } from './audio-trim.js';
import { SceneMediaEdit } from './scene-media-edit.js';
import { YouTubeField } from './youtube-field.js';

const t = (key: TextKeyOf<'editor-media'>, values?: Record<string, string | number>) => translate('editor-media', key, values);
const kindName = (item: Pick<LibraryItem, 'kind' | 'contentType' | 'answers'>) => item.contentType === 'image/gif' ? t('gif') : item.kind === 'audio' ? t('song')
  : item.kind === 'sheet' ? item.answers ? t('sheetAnswers', { count: item.answers }) : t('sheetResults') : t(item.kind);
const problems: Record<string, () => string> = {
  UNSUPPORTED_MEDIA: () => t('unsupported'), FILE_TOO_LARGE: () => t('tooLarge', { image: LIBRARY_LIMITS.image / 1048576, audio: LIBRARY_LIMITS.audio / 1048576, video: LIBRARY_LIMITS.video / 1048576 }),
  SHEET_EMPTY: () => t('sheetEmpty'), SHEET_UNREADABLE: () => t('sheetUnreadable'),
  STORAGE_FULL: () => t('full'), MEDIA_IN_USE: () => t('inUse'), RATE_LIMITED: () => t('tooMany'), UNAUTHORIZED: () => t('signedOut'),
};
const explain = (cause: unknown) => problems[cause instanceof Error ? cause.message : '']?.() ?? t('unreachable');
const size = (bytes: number) => bytes >= 1073741824 ? `${(bytes / 1073741824).toFixed(bytes % 1073741824 ? 1 : 0)} GB` : bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

/** A preview of a library file: the picture, the video with its controls, or a player for a song. */
export function LibraryPreview({ kind, id, name, source }: { kind: SceneMediaKind; id: string; name: string; source?: SceneMedia }) {
  const url = sceneMediaUrl(id);
  if (kind === 'image') return <img className="media-preview" src={url} alt={name} />;
  if (kind === 'video') return <video className="media-preview" src={url} controls preload="metadata" aria-label={name} />;
  return <AudioPlayerButton url={url} trackName={name}
    clip={source?.trim ? { start: source.trim.startSeconds, end: source.trim.endSeconds } : undefined} />;
}

/**
 * The art for a file (board MU_library, the art square of MU_parts): the picture itself, or a coloured square with the
 * kind's icon: songs on the accent, videos on slate, spreadsheets on green. `quiet`: a song in a phone list that is not
 * playing or chosen, on grey (MU_parts: "30 grey: in a list").
 */
function Thumb({ item, size: iconSize = 28, quiet = false }: { item: LibraryItem; size?: number; quiet?: boolean }) {
  const kind = item.kind === 'audio' ? `is-song${quiet ? ' is-quiet' : ''}` : item.kind === 'video' ? 'is-video' : item.kind === 'sheet' ? 'is-sheet' : 'is-picture';
  return <span className={`media-thumb ${kind}`} aria-hidden="true">
    {item.kind === 'image' ? <img src={sceneMediaUrl(item.id)} alt="" loading="lazy" />
      : <Icon name={item.kind === 'video' ? 'clapperboard' : item.kind === 'sheet' ? 'file-text' : 'music'} size={iconSize} />}
    {item.contentType === 'image/gif' && <span className="media-thumb-badge">{t('gif')}</span>}
  </span>;
}

const clock = (seconds: number) => songClock(seconds);

/** One song at a time plays straight from its tile, its phone row or the details card; the same button stops it. */
function useTilePlayer() {
  const [playing, setPlaying] = useState<string>();
  const [time, setTime] = useState(0);
  const element = useRef<HTMLAudioElement>(undefined);
  useEffect(() => () => element.current?.pause(), []);
  const toggle = (id: string) => {
    element.current?.pause();
    if (playing === id) { setPlaying(undefined); return; }
    const audio = new Audio(sceneMediaUrl(id)); element.current = audio; setTime(0);
    audio.addEventListener('timeupdate', () => setTime(audio.currentTime));
    audio.addEventListener('ended', () => setPlaying(now => now === id ? undefined : now));
    void audio.play().then(() => setPlaying(id)).catch(() => setPlaying(undefined));
  };
  return { playing, time, toggle };
}

/** The tags of the chosen file as chips: a chip shows everything with that tag, its × takes it off, + Add adds more. */
function TagChips({ tags, readOnly, disabled, onShow, onChange }: { tags: string[]; readOnly: boolean; disabled: boolean; onShow: (tag: string) => void; onChange: (tags: string[]) => void }) {
  const mediaText = useTexts('editor-media');
  const [adding, setAdding] = useState(false);
  const add = (text: string) => { setAdding(false); const next = tagsOf([...tags, ...tagsOf(text)].join(',')); if (next.join(',') !== tags.join(',')) onChange(next); };
  return <div className="media-tags">
    {tags.map(tag => <span key={tag} className="media-tag">
      <button type="button" aria-label={mediaText('showTag', { tag })} title={mediaText('showTag', { tag })} onClick={() => onShow(tag)}>{tag}</button>
      {!readOnly && <button type="button" className="media-tag-remove" disabled={disabled} aria-label={mediaText('removeTag', { tag })} title={mediaText('removeTag', { tag })}
        onClick={() => onChange(tags.filter(other => other !== tag))}><Icon name="x" size={11} /></button>}
    </span>)}
    {!readOnly && tags.length < LIBRARY_TAGS_MAX && (adding
      ? <input className="media-tag-input" autoFocus placeholder={mediaText('tagsPlaceholder')} aria-label={mediaText('addTag')} disabled={disabled}
        onBlur={event => add(event.currentTarget.value)} onKeyDown={event => {
          if (event.key === 'Enter') { event.preventDefault(); add(event.currentTarget.value); }
          if (event.key === 'Escape') { event.stopPropagation(); setAdding(false); }
        }} />
      : <button type="button" className="media-tag is-add" disabled={disabled} onClick={() => setAdding(true)}>{mediaText('addTagShort')}</button>)}
    {readOnly && !tags.length && <span className="media-none">{mediaText('noTags')}</span>}
  </div>;
}
type Sort = 'newest' | 'oldest' | 'name' | 'size';
const SORTS: Record<Sort, (a: ListedLibraryItem, b: ListedLibraryItem) => number> = {
  newest: (a, b) => b.createdAt.localeCompare(a.createdAt), oldest: (a, b) => a.createdAt.localeCompare(b.createdAt),
  name: (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }), size: (a, b) => b.byteSize - a.byteSize,
};
const tagsOf = (text: string) => [...new Set(text.split(',').map(tag => tag.trim().toLocaleLowerCase().replace(/\s+/g, ' ').slice(0, LIBRARY_TAG_MAX)).filter(Boolean))].slice(0, LIBRARY_TAGS_MAX);

interface ScenePicker {
  media: SceneMedia | undefined;
  clip: YouTubeClip | undefined;
  onMedia: (media: SceneMedia) => void;
  onYouTube: (clip: YouTubeClip) => void;
}

/**
 * The shared media library (board SceneMedia): the files as tiles, the chosen one in a details pane on the right, and
 * Library · From YouTube · Trim a song in the head. With onPick or a scene, Use this (or uploading) also adds the file.
 */
export function MediaLibraryDialog({ current, only, title, context, onPick, scene, onSlideImage, editCurrent = false, onClose, readOnly = false, onTop = false, into, start }: {
  /** The kind of file it opens on, or the field for a YouTube clip. */ start?: 'image' | 'video' | 'audio' | 'youtube' | undefined;
  current?: string | undefined; only?: LibraryKind; title?: string;
  /** Over another app dialog (a library picker's Open the media library, from inside the mixer). */
  onTop?: boolean;
  /** Opened from inside a modal window (a dialog element), which it has to be in to be on top of it. */
  into?: Element | null | undefined;
  /** What the file is for, next to the title (“For “Music Mayhem” · question 4”). */
  context?: string | undefined;
  onPick?: ((item: LibraryItem) => void) | undefined; scene?: ScenePicker; editCurrent?: boolean; onSlideImage?: ((item: LibraryItem) => void) | undefined; onClose: () => void; readOnly?: boolean;
}) {
  const mediaText = useTexts('editor-media');
  const pictures = useTexts('slide-images');
  const [freePicture, setFreePicture] = useState(false);
  const audioText = useTexts('audio-edit');
  const yt = useTexts('youtube-clip');
  const sceneText = useTexts('scene-media-edit');
  const [sceneFile, setSceneFile] = useState<SceneMedia | undefined>(editCurrent ? scene?.media : undefined);
  const [youtube, setYouTube] = useState(start === 'youtube' || (editCurrent && Boolean(scene?.clip)));
  const [library, setLibrary] = useState<MediaLibrary>(); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState<AudioEdit>();
  const [added, setAdded] = useState<LibraryItem>(); const [cut, setCut] = useState(false);
  // Board SceneMediaSaved: what was just added or saved says so in a toast; a song just cut can be taken back from it.
  const toasts = useToasts();
  useEffect(() => {
    if (!added) return;
    const undone = added;
    toasts.show({ id: 'media-added', tone: 'ok', text: audioText(cut ? 'savedToast' : 'added', { name: added.name }),
      ...(cut && !readOnly ? { undo: () => { setBusy(true); setAdded(undefined);
        void roomApi(`/api/host/media/${undone.id}/remove`, {}).then(load).catch(cause => setError(explain(cause))).finally(() => setBusy(false)); } } : {}) });
  }, [added]); // eslint-disable-line react-hooks/exhaustive-deps
  const [foot, setFoot] = useState<HTMLDivElement | null>(null);
  const [filter, setFilter] = useState<LibraryKind | 'all'>(only ?? (start && start !== 'youtube' ? start : 'all'));
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState<string | undefined>(current);
  const [dropping, setDropping] = useState(false);
  // Grouping by game: all files, those a game uses (its draft or latest published version), or those no game uses.
  const [gameFilter, setGameFilter] = useState<string>('all');
  // The library's own order (owner, 14 Dec 2026): folders (each also a sound set), tags, and a sort.
  const [folderFilter, setFolderFilter] = useState<string>('all');
  const [sort, setSort] = useState<Sort>('newest');
  const [progress, setProgress] = useState<{ done: number; total: number }>();
  const tile = useTilePlayer();
  // A folder exists while a file is in it; a new one (owner, 15 Dec 2026: “no way to add a folder”) is kept here until a file goes in.
  const [newFolders, setNewFolders] = useState<string[]>([]);
  const [naming, setNaming] = useState<{ item?: LibraryItem } | null>(null);
  const [menu, setMenu] = useState<{ item: ListedLibraryItem; at: { x: number; y: number }; from: HTMLElement }>();
  const folders = [...new Set([...(library?.items ?? []).flatMap(item => item.folder ? [item.folder] : []), ...newFolders])].sort((a, b) => a.localeCompare(b));
  const update = (item: LibraryItem, change: { folder?: string; tags?: string[] }) => void roomApi(`/api/host/media/${item.id}`, change, 'PUT').then(load).catch(cause => setError(explain(cause)));
  const thisGame = new URLSearchParams(location.search).get('edit') ?? undefined;
  const id = useId(); const box = useRef<HTMLDivElement>(null); const input = useRef<HTMLInputElement>(null);
  const load = () => roomApi('/api/host/media').then(data => setLibrary(MediaLibrarySchema.parse(data))).catch(cause => setError(explain(cause)));
  useEffect(() => { void load(); const previous = document.activeElement as HTMLElement | null; box.current?.querySelector<HTMLElement>('button')?.focus(); return () => previous?.focus?.(); }, []);
  const close = () => { if (!busy) onClose(); };
  const back = () => { setEdit(undefined); setSceneFile(undefined); setYouTube(false); setError(''); };
  const useItem = (item: LibraryItem) => {
    if (freePicture && item.kind === 'image') onSlideImage?.(item);
    else if (scene) { if (item.kind !== 'sheet') scene.onMedia(item.id === scene.media?.id ? scene.media : { id: item.id, kind: item.kind }); }
    else onPick?.(item);
  };
  const editorOpen = Boolean(edit || sceneFile || youtube);
  const openAudio = (next: AudioEdit) => { setError(''); setAdded(undefined); setSceneFile(undefined); setYouTube(false); setEdit(next); };
  const saveAudio = (path: string, body: object, then?: (item: LibraryItem) => void) => {
    setBusy(true);
    setError('');
    void roomApi(path, body, 'POST', 90_000).then(data => {
      const item = LibraryItemSchema.parse(data);
      if (then) { then(item); return; }
      setAdded(item); setCut(path.endsWith('/trim'));
      setChosen(item.id);
      setFilter('audio');
      setEdit(undefined);
      return load();
    }).catch(cause => {
      const code = cause instanceof Error ? cause.message : '';
      if (code === 'INVALID_COMMAND') setError(audioText(edit?.kind === 'youtube' ? 'invalidLink' : 'invalidTrim'));
      else if (code === 'AUDIO_TOOLS_UNAVAILABLE') setError(audioText('toolsMissing'));
      else if (code === 'AUDIO_IMPORT_FAILED') setError(audioText('importFailed'));
      else if (cause instanceof RoomApiError && code === 'AUDIO_ALREADY_PRESENT') {
        setError(cause.existingName ? audioText('alreadyPresent', { name: cause.existingName }) : audioText('alreadyPresentUnnamed'));
      }
      else if (code === 'AUDIO_TRIM_FAILED') setError(audioText('trimFailed'));
      else if (code === 'RATE_LIMITED') setError(audioText('busy'));
      else setError(explain(cause));
    }).finally(() => setBusy(false));
  };
  // A spreadsheet of answers (CSV or Excel) is read here and goes in with its answers; any other file streams up as it is.
  const uploadSheet = async (file: File) => {
    const read = await readAnswersFile(file).catch(() => null);
    if (!read?.entries.length) throw new Error(read ? 'SHEET_EMPTY' : 'SHEET_UNREADABLE');
    const kept = await sheetFile(file); if (!kept) throw new Error('FILE_TOO_LARGE');
    return LibraryItemSchema.parse(await roomApi('/api/host/media/sheet', { file: kept, entries: read.entries }, 'POST', 30_000));
  };
  // Several files at once go up one after the other; each lands in the folder on show. Picking for a scene takes the first.
  const upload = (files: FileList | null) => {
    const list = [...files ?? []].slice(0, canUse ? 1 : 50);
    if (!list.length || busy) return;
    setBusy(true); setError(''); setAdded(undefined);
    const folder = folderFilter !== 'all' && folderFilter !== 'none' ? folderFilter : undefined;
    void (async () => {
      let last: LibraryItem | undefined; const failed: string[] = [];
      for (const [index, file] of list.entries()) {
        setProgress(list.length > 1 ? { done: index, total: list.length } : undefined);
        try {
          let item = await (isAnswersFile(file) ? uploadSheet(file) : uploadLibraryFile(file));
          if (folder && !canUse) item = LibraryItemSchema.parse(await roomApi(`/api/host/media/${item.id}`, { folder }, 'PUT'));
          last = item;
        } catch (cause) { failed.push(list.length > 1 ? `${file.name}: ${explain(cause)}` : explain(cause)); }
      }
      setProgress(undefined);
      if (failed.length) setError(failed.join(' · '));
      if (!last) return;
      if ((only && last.kind !== only) || (freePicture && last.kind !== 'image')) setError(t('wrongKind'));
      else if (onPick || scene) { useItem(last); return; }
      else {
        if (list.length === 1) setAdded(last);
        else toasts.show({ id: 'media-added', tone: 'ok', text: mediaText('addedMany', { count: list.length - failed.length }) });
        setChosen(last.id);
        setFilter(currentFilter => currentFilter === 'all' ? currentFilter : last.kind);
      }
      await load();
    })().finally(() => {
      setBusy(false);
      if (input.current) input.current.value = '';
    });
  };
  // Pictures uploaded before they were made smaller on upload (owner, 1 Jan 2027): a smaller copy in their place, one by one.
  const large = library?.items.filter(item => item.kind === 'image' && item.contentType !== 'image/gif' && item.byteSize > LARGE_PICTURE_BYTES) ?? [];
  const [shrinking, setShrinking] = useState<{ done: number; total: number } | null>(null);
  const shrinkAll = () => {
    if (busy || !large.length) return;
    setBusy(true); setError(''); const list = [...large]; let saved = 0; let failed = 0;
    void (async () => {
      for (const [index, item] of list.entries()) {
        setShrinking({ done: index, total: list.length });
        try { const smaller = await makeLibraryPictureSmaller(item.id); if (smaller) saved += item.byteSize - smaller.byteSize; } catch { failed++; }
      }
      setShrinking(null);
      toasts.show({ id: 'media-smaller', tone: failed ? 'warn' : 'ok', text: failed ? mediaText('smallerSome', { failed, saved: size(saved) }) : mediaText('smallerDone', { saved: size(saved) }) });
      await load();
    })().finally(() => setBusy(false));
  };
  // One file field: the camera button asks the phone for its camera, Upload for its files.
  const pick = (fromCamera: boolean) => {
    const field = input.current; if (!field) return;
    if (fromCamera) { field.setAttribute('capture', 'environment'); field.accept = 'image/*'; } else { field.removeAttribute('capture'); field.accept = accept; }
    field.click();
  };
  /** Makes a folder: it shows in the list (and the folder filter shows it, so an upload lands in it), or a file moves into it. */
  const makeFolder = (name: string, item?: LibraryItem) => {
    const folder = name.trim().slice(0, LIBRARY_FOLDER_MAX); setNaming(null); if (!folder) return;
    setNewFolders(list => list.includes(folder) ? list : [...list, folder]);
    if (item) update(item, { folder }); else setFolderFilter(folder);
  };
  /** Saves a file to this device under its own name (any kind; the server adds the extension a name lacks). */
  const download = (item: LibraryItem) => { const link = document.createElement('a'); link.href = `/api/host/media/${item.id}/download`; link.download = item.name; document.body.append(link); link.click(); link.remove(); };
  const menuActions = (item: ListedLibraryItem): MenuAction[] => [
    ...(canUse ? [{ label: t('useThis'), icon: 'check' as const, disabled: busy, onSelect: () => useItem(item) }] : []),
    ...(item.kind === 'audio' ? [{ label: mediaText(tile.playing === item.id ? 'stopNamed' : 'playNamed', { name: '' }).trim(), icon: tile.playing === item.id ? 'pause' as const : 'play' as const, onSelect: () => tile.toggle(item.id) }] : []),
    { label: mediaText('details'), icon: 'info', onSelect: () => { setChosen(item.id); setDetailsOpen(true); } },
    { label: t('download'), icon: 'download', onSelect: () => download(item) },
    ...(!readOnly && item.kind === 'audio' ? [{ label: mediaText('trimThisSong'), icon: 'scissors' as const, disabled: busy, onSelect: () => openAudio({ kind: 'trim', item }) }] : []),
    ...(!readOnly ? [{ label: mediaText('moveToFolder'), icon: 'folder' as const, separated: true, onSelect: () => undefined, submenu: [
      { label: mediaText('noFolder'), disabled: !item.folder, onSelect: () => update(item, { folder: '' }) },
      ...folders.map(folder => ({ label: folder, disabled: item.folder === folder, onSelect: () => update(item, { folder }) })),
      { label: mediaText('newFolder'), icon: 'folder-plus' as const, separated: true, onSelect: () => { setChosen(item.id); setNaming({ item }); } },
    ] }, { label: mediaText('delete'), icon: 'trash-2' as const, danger: true, separated: true, disabled: busy, onSelect: () => remove(item) }] : []),
  ];
  const remove = (item: LibraryItem) => {
    if (!confirm(t('removeAsk', { name: item.name }))) return;
    setBusy(true); setError(''); void roomApi(`/api/host/media/${item.id}/remove`, {}).then(load).catch(cause => setError(explain(cause))).finally(() => setBusy(false));
  };
  const canUse = !readOnly && Boolean(onPick || scene);
  // A spreadsheet is never a scene's media: pickers for one show none, and a picker for answers shows only sheets of answers.
  const fits = (item: ListedLibraryItem) => only === 'sheet' && canUse ? Boolean(item.answers) : !(item.kind === 'sheet' && canUse);
  const inGame = (item: ListedLibraryItem) => gameFilter === 'all' || (gameFilter === 'none' ? !item.gameIds.length : item.gameIds.includes(gameFilter));
  const words = query.trim().toLowerCase();
  const inFolder = (item: ListedLibraryItem) => folderFilter === 'all' || (folderFilter === 'none' ? !item.folder : item.folder === folderFilter);
  // Search finds a name, a credit, a folder or a tag (“#drums” only tags).
  const matches = (item: ListedLibraryItem) => !words || (words.startsWith('#') ? (item.tags ?? []).some(tag => tag.startsWith(words.slice(1)))
    : [item.name, item.credit ?? '', item.folder ?? '', ...(item.tags ?? [])].some(text => text.toLowerCase().includes(words)));
  const shown = (library?.items.filter(item => (freePicture ? item.kind === 'image' : filter === 'all' || item.kind === filter) && fits(item) && inGame(item) && inFolder(item) && matches(item)) ?? [])
    .sort(SORTS[sort]);
  const selected = shown.find(item => item.id === chosen) ?? shown[0];
  const gameTitle = (gameId: string) => { const game = library?.games.find(entry => entry.id === gameId); return game ? game.archived ? t('archivedGame', { title: game.title }) : game.title : ''; };
  const gameOptions = [{ value: 'all', label: t('allGames') }, ...(thisGame ? [{ value: thisGame, label: t('thisGame') }] : []), { value: 'none', label: t('noGame') },
    ...(library?.games ?? []).filter(game => game.id !== thisGame).map(game => ({ value: game.id, label: gameTitle(game.id), group: t('otherGames') }))]
    .map(option => option.value === 'all' ? { ...option, short: mediaText('everyGame') } : option);
  const meta = (item: LibraryItem) => `${kindName(item)} · ${size(item.byteSize)}`;
  // Songs come from YouTube or are cut from a longer one: only where a song can be used.
  const audioTabs = !readOnly && !freePicture && (!only || only === 'audio');
  const firstSong = selected?.kind === 'audio' ? selected : shown.find(item => item.kind === 'audio') ?? library?.items.find(item => item.kind === 'audio');
  const view = edit?.kind === 'youtube' ? 'youtube' : edit?.kind === 'trim' ? 'trim' : 'library';
  const subTitle = youtube ? yt(scene?.clip ? 'edit' : 'add') : sceneFile ? sceneText(sceneFile.kind === 'image' ? 'crop' : 'cut') : undefined;
  const accept = only === 'audio' ? 'audio/*,.mp3,.m4a,.ogg,.wav,.flac' : (only === 'image' || freePicture) ? 'image/png,image/jpeg,image/webp,image/gif' : only === 'sheet' ? ANSWERS_ACCEPT
    : canUse ? LIBRARY_ACCEPT : `${LIBRARY_ACCEPT},${ANSWERS_ACCEPT}`;
  const usedPart = library ? Math.min(100, library.limitBytes ? library.usedBytes / library.limitBytes * 100 : 0) : 0;
  const songCount = library?.items.filter(item => item.kind === 'audio').length ?? 0;
  const filesLine = library ? [library.items.length === 1 ? mediaText('oneFile') : mediaText('fileCount', { count: library.items.length }),
    ...(songCount && (!only || only === 'audio') ? [songCount === 1 ? mediaText('oneSong') : mediaText('songCount', { count: songCount })] : [])].join(' · ') : '';
  // Song lengths (MU_library): the chosen song's card, and each song's row on a phone.
  const lengths = useSongLengths(shown.filter(item => item.kind === 'audio').map(item => item.id));
  const lengthOf = (item: LibraryItem) => { const seconds = item.kind === 'audio' ? lengths.get(item.id) : undefined; return seconds !== undefined && Number.isFinite(seconds) ? seconds : undefined; };
  const selectedLength = selected ? lengthOf(selected) : undefined;
  const [detailsOpen, setDetailsOpen] = useState(false);
  const usedBy = selected?.gameIds.map(gameId => gameId === thisGame ? t('thisGame') : gameTitle(gameId)) ?? [];
  const dropWords = mediaText(only === 'audio' ? 'dropSongs' : only === 'image' || freePicture ? 'dropPictures' : only === 'video' ? 'dropVideos' : only === 'sheet' ? 'dropSheet' : canUse ? 'dropPick' : 'dropAll');
  const subtitle = context ?? (title ? undefined : mediaText(canUse ? 'pickSub' : 'librarySubtitle'));
  const listen = (item: LibraryItem) => item.kind === 'audio' && <button type="button" className="media-tile-play" aria-pressed={tile.playing === item.id}
    aria-label={mediaText(tile.playing === item.id ? 'stopNamed' : 'playNamed', { name: item.name })} title={mediaText(tile.playing === item.id ? 'stopNamed' : 'playNamed', { name: item.name })}
    onClick={() => tile.toggle(item.id)}><Icon name={tile.playing === item.id ? 'pause' : 'play'} size={13} /></button>;
  return createPortal(<div className={`ed-dialog-backdrop media-library-backdrop${onTop ? ' is-on-top' : ''}`} onPointerDown={event => { if (event.target === event.currentTarget) close(); }}>
    <div ref={box} className={`ed-dialog media-library${editorOpen ? ' editing-audio' : ''}${detailsOpen ? ' details-open' : ''}`} role="dialog" aria-modal="true" aria-labelledby={`${id}-title`} onKeyDown={event => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); if (editorOpen && !busy) back(); else if (detailsOpen) setDetailsOpen(false); else close(); }
    }}>
      <div className="media-dialog-head">
        <span className="media-head-icon" aria-hidden="true"><Icon name="music" size={16} /></span>
        <span className="media-head-words">
          <h2 id={`${id}-title`}>{subTitle ?? title ?? <><span className={canUse ? 'media-long' : undefined}>{mediaText('library')}</span>{canUse && <span className="media-short">{mediaText('pickFile')}</span>}</>}</h2>
          {subtitle && !subTitle && <span className="media-dialog-for">{subtitle}</span>}
        </span>
        {audioTabs && !subTitle && <div className="media-views" role="tablist" aria-label={mediaText('addFrom')}>
          <button type="button" role="tab" aria-selected={view === 'library'} disabled={busy} onClick={back}>{mediaText('tabLibrary')}</button>
          <button type="button" role="tab" aria-selected={view === 'youtube'} disabled={busy} onClick={() => openAudio({ kind: 'youtube' })}>{mediaText('tabYouTube')}</button>
          <button type="button" role="tab" aria-selected={view === 'trim'} disabled={busy || !firstSong} title={firstSong ? undefined : mediaText('noSongYet')}
            onClick={() => { if (firstSong) openAudio({ kind: 'trim', item: firstSong }); }}>{mediaText('tabTrim')}</button>
        </div>}
        <button type="button" className="media-dialog-close" aria-label={mediaText('close')} title={mediaText('close')} disabled={busy} onClick={close}><Icon name="x" size={16} /></button>
      </div>
      {youtube && scene ? <div className="media-editor"><div className="media-editor-column">{error && <p role="alert" className="error">{error}</p>}<YouTubeField clip={scene.clip} save={scene.onYouTube} cancel={back} /></div></div>
      : sceneFile && scene ? <div className="media-editor"><div className="media-editor-column wide">{error && <p role="alert" className="error">{error}</p>}
        <SceneMediaEdit key={sceneFile.id} source={sceneFile} label={library?.items.find(item => item.id === sceneFile.id)?.name ?? t(sceneFile.kind)} save={scene.onMedia} back={back} /></div></div>
      : edit ? <div className={`media-editor${edit.kind === 'trim' ? ' trim-mode' : ''}`}><div className="media-editor-column">
        {edit.kind === 'youtube' && <h3>{audioText('importTitle')}</h3>}
        {error && <p role="alert" className="error">{error}</p>}
        {edit.kind === 'trim' ? <AudioTrim key={edit.item.id} item={edit.item} busy={busy} foot={foot} spaceLeft={library ? size(Math.max(0, library.limitBytes - library.usedBytes)) : undefined} useLabel={canUse ? context ?? title ?? '' : undefined}
          save={(request, use) => saveAudio(`/api/host/media/${edit.item.id}/trim`, request, use ? item => { setEdit(undefined); useItem(item); } : undefined)} />
          : <AudioEditForm key="youtube" edit={edit} busy={busy} save={saveAudio} back={back} />}</div></div>
      : <div className="media-body">
        <div className="media-files">
          <div className="media-filter-row">
            <label className="media-search"><Icon name="search" size={15} /><input type="search" value={query} placeholder={mediaText('search')} aria-label={mediaText('search')} onChange={event => setQuery(event.target.value)} /></label>
            {library && <Dropdown className="media-folder-filter" label={mediaText('folderFilter')} title={mediaText('folderFilter')} value={folderFilter} onChange={setFolderFilter}
              options={[{ value: 'all', label: mediaText('allFolders') }, { value: 'none', label: mediaText('noFolder') }, ...folders.map(folder => ({ value: folder, label: folder }))]} />}
            {library && !readOnly && (naming ? <form className="media-new-folder" onSubmit={event => { event.preventDefault(); makeFolder(new FormData(event.currentTarget).get('folder') as string, naming.item); }}>
              <Icon name="folder-plus" size={15} /><input name="folder" autoFocus maxLength={LIBRARY_FOLDER_MAX} aria-label={naming.item ? mediaText('newFolderFor', { name: naming.item.name }) : mediaText('newFolder')}
                placeholder={mediaText('newFolderName')} onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setNaming(null); } }}
                onBlur={event => makeFolder(event.currentTarget.value, naming.item)} /></form>
              : <button type="button" className="media-new-folder-button" aria-label={mediaText('newFolder')} title={mediaText('newFolder')} onClick={() => setNaming({})}><Icon name="folder-plus" size={16} /></button>)}
            {library && <Dropdown className="media-game-filter" label={t('gameFilter')} title={t('gameFilter')} value={gameFilter} onChange={setGameFilter} options={gameOptions} />}
            {library && <Dropdown className="media-sort" label={mediaText('sortBy')} title={mediaText('sortBy')} value={sort} onChange={value => setSort(value as Sort)}
              options={(['newest', 'oldest', 'name', 'size'] as const).map(value => ({ value, label: mediaText(`sort.${value}`), short: mediaText(`sortShort.${value}`) }))} />}
          </div>
          {!only && !freePicture && <div className="media-kinds" role="tablist" aria-label={t('kindOfFile')}>{(['all', 'image', 'video', 'audio', ...(canUse ? [] : ['sheet'] as const)] as const).map(kind =>
            <button key={kind} type="button" role="tab" className={kind === 'video' || kind === 'sheet' ? 'media-kind-wide' : undefined} aria-selected={filter === kind} onClick={() => setFilter(kind)}>
              {kind === 'all' ? t('all') : t(({ image: 'images', video: 'videos', audio: 'songs', sheet: 'sheets' } as const)[kind])}</button>)}</div>}
          {!readOnly && <div className={`media-drop${dropping ? ' over' : ''}`}
            onDragOver={event => { event.preventDefault(); setDropping(true); }} onDragLeave={() => setDropping(false)}
            onDrop={event => { event.preventDefault(); setDropping(false); upload(event.dataTransfer.files); }}>
            <input ref={input} type="file" accept={accept} multiple={!canUse} hidden onChange={event => upload(event.target.files)} />
            <Icon name="upload" size={16} /><span className="media-drop-words">{progress ? mediaText('uploadingCount', { done: progress.done + 1, total: progress.total }) : busy ? t('uploading') : dropWords}</span>
            <button type="button" className="media-drop-upload" disabled={busy} onClick={() => pick(false)}>{mediaText('chooseFiles')}</button>
            {scene && !freePicture && (!only || only === 'video') && <button type="button" className="media-drop-more" disabled={busy} onClick={() => setYouTube(true)}><Icon name="youtube" size={14} />{yt('add')}</button>}
          </div>}
          {only === 'sheet' && !readOnly && <p className="media-drop-kinds">{mediaText('dropSheets')}</p>}
          {!readOnly && !canUse && (large.length > 0 || shrinking) && <div className="media-smaller" role="status">
            <Icon name="image" size={15} /><span>{shrinking ? mediaText('smallerBusy', { done: shrinking.done + 1, total: shrinking.total }) : mediaText(large.length === 1 ? 'smallerOne' : 'smallerMany', { count: large.length })}</span>
            <button type="button" className="media-drop-upload" disabled={busy} onClick={shrinkAll}>{mediaText('smallerAction')}</button></div>}
          {onSlideImage && !readOnly && <label className="media-free"><input type="checkbox" role="switch" checked={freePicture}
            disabled={busy} onChange={event => setFreePicture(event.currentTarget.checked)} /><span>{pictures('free')}</span></label>}
          {error && <p role="alert" className="error">{error}</p>}
          {!library && !error && <Loader label={t('loading')} />}
          {library && !library.items.length && <div className="media-empty"><strong>{mediaText('emptyTitle')}</strong><span>{mediaText('emptySub')}</span></div>}
          {library && library.items.length > 0 && !shown.length && <div className="media-empty"><span>{mediaText(only === 'audio' ? 'noSongs' : 'noFiles')}</span></div>}
          {shown.length > 0 && <ul className="media-tiles" aria-label={mediaText('library')}>{shown.map(item => <li key={item.id}
            className={[item.id === current ? 'current' : '', tile.playing === item.id ? 'playing' : '', item.id === chosen ? 'chosen' : ''].filter(Boolean).join(' ') || undefined}>
            <button type="button" className="media-tile" aria-pressed={item.id === selected?.id} onClick={() => setChosen(item.id)}
              onContextMenu={event => { event.preventDefault(); setChosen(item.id); setMenu({ item, at: { x: event.clientX, y: event.clientY }, from: event.currentTarget }); }}
              onDoubleClick={() => { if (canUse && !busy) useItem(item); }}>
              <Thumb item={item} quiet={tile.playing !== item.id && item.id !== chosen} />
              <span className="media-tile-words"><span className="media-tile-name" title={item.name}>{item.name}</span>
                <span className="media-tile-meta">{lengthOf(item) !== undefined ? `${kindName(item)} · ${songClock(lengthOf(item))}` : meta(item)}</span></span>
              {item.id === current && <span className="media-current" title={t('inThisScene')}><Icon name="check" size={11} /><span className="media-sr">{t('inThisScene')}</span></span>}
            </button>
            {listen(item)}
            <button type="button" className="media-tile-more" aria-label={mediaText('moreFor', { name: item.name })} title={mediaText('moreFor', { name: item.name })}
              onClick={() => { setChosen(item.id); setDetailsOpen(true); }}><Icon name="ellipsis" size={16} /></button>
          </li>)}</ul>}
          {menu && <ContextMenu label={menu.item.name} at={menu.at} actions={menuActions(menu.item)} onClose={() => setMenu(undefined)} returnFocus={menu.from} />}
          {library && <div className="media-storage-row">
            <span className="media-files-line">{filesLine}</span>
            <span className="media-storage-bar" aria-hidden="true"><span style={{ width: `${usedPart}%` }} /></span>
            <span className="media-storage">{mediaText('storageOf', { used: size(library.usedBytes), limit: size(library.limitBytes) })}</span>
          </div>}
        </div>
        <aside className="media-details" aria-label={mediaText('detailsPane')}>
          {selected && <div className="media-details-inner" key={selected.id}>
            <div className="media-details-back"><button type="button" onClick={() => setDetailsOpen(false)} aria-label={mediaText('backToLibrary')}><Icon name="chevron-left" size={18} /></button><strong>{mediaText('details')}</strong></div>
            <div className="media-now">
              {selected.kind === 'image' && <div className="media-details-preview"><img src={sceneMediaUrl(selected.id)} alt={selected.name} /></div>}
              {selected.kind === 'video' && <div className="media-details-preview"><LibraryPreview kind="video" id={selected.id} name={selected.name} /></div>}
              <div className="media-now-head">
                {(selected.kind === 'audio' || selected.kind === 'sheet') && <Thumb item={selected} size={20} />}
                <span className="media-now-words"><strong title={selected.name}>{selected.name}</strong>
                  <span>{selected.kind === 'audio' && selectedLength !== undefined ? `${clock(selectedLength)} · ${size(selected.byteSize)}` : meta(selected)}{selected.id === current ? ` · ${t('inThisScene')}` : ''}</span></span>
              </div>
              {selected.kind === 'audio' && <div className="media-now-play">
                <button type="button" className="media-now-button" aria-pressed={tile.playing === selected.id}
                  aria-label={mediaText(tile.playing === selected.id ? 'stopNamed' : 'playNamed', { name: selected.name })} onClick={() => tile.toggle(selected.id)}>
                  <Icon name={tile.playing === selected.id ? 'pause' : 'play'} size={14} /></button>
                <span className="media-now-bar" aria-hidden="true"><span style={{ width: `${tile.playing === selected.id && selectedLength ? Math.min(100, tile.time / selectedLength * 100) : 0}%` }} /></span>
                <span className="media-now-time">{tile.playing === selected.id ? clock(tile.time) : selectedLength !== undefined ? clock(selectedLength) : ''}</span>
              </div>}
            </div>
            <div className="media-section"><span className="media-section-title">{mediaText('usedInCount', { count: usedBy.length })}</span>
              {usedBy.length ? <ul className="media-used">{usedBy.map((game, index) => <li key={index}><Icon name="gamepad-2" size={14} /><span>{game}</span></li>)}</ul>
                : <span className="media-none">{mediaText('notUsed')}</span>}</div>
            {selected.kind !== 'sheet' && (readOnly ? selected.credit && <div className="media-section"><span className="media-section-title">{t('credit')}</span><span>{selected.credit}</span></div>
              : <label className="media-section"><span className="media-section-title">{t('credit')}</span><input className="media-field" defaultValue={selected.credit ?? ''} maxLength={300} placeholder={t('creditPlaceholder')} disabled={busy}
                onBlur={event => { const credit = event.target.value.trim(); if (credit !== (selected.credit ?? '')) void roomApi(`/api/host/media/${selected.id}`, { credit }, 'PUT').then(load).catch(cause => setError(explain(cause))); }} /></label>)}
            {readOnly ? selected.folder && <div className="media-section"><span className="media-section-title">{mediaText('folder')}</span><span>{selected.folder}</span></div>
              : <label className="media-section"><span className="media-section-title">{mediaText('folder')}</span>
                <span className="media-folder-field"><input className="media-field" list={`${id}-folders`} defaultValue={selected.folder ?? ''} maxLength={LIBRARY_FOLDER_MAX} placeholder={mediaText('noFolder')} disabled={busy}
                  onBlur={event => { const folder = event.target.value.trim(); if (folder !== (selected.folder ?? '')) update(selected, { folder }); }} /><Icon name="chevron-down" size={12} /></span>
                <datalist id={`${id}-folders`}>{folders.map(folder => <option key={folder} value={folder} />)}</datalist>
                <span className="media-hint">{mediaText('folderHint')}</span></label>}
            {(!readOnly || (selected.tags?.length ?? 0) > 0) && <div className="media-section"><span className="media-section-title">{mediaText('tags')}</span>
              <TagChips tags={selected.tags ?? []} readOnly={readOnly} disabled={busy} onShow={tag => { setQuery(`#${tag}`); setDetailsOpen(false); }} onChange={tags => update(selected, { tags })} /></div>}
            <span className="media-dialog-gap" />
            {canUse && (selected.id !== current || freePicture) && <button type="button" className="media-use" disabled={busy} onClick={() => useItem(selected)}>{t('useThis')}</button>}
            {<div className="media-details-tools">
              <a className="media-tool" href={`/api/host/media/${selected.id}/download`} download={selected.name}><Icon name="download" size={14} />{t('download')}</a>
              {!readOnly && selected.kind === 'audio' && <button type="button" className="media-tool" disabled={busy} onClick={() => openAudio({ kind: 'trim', item: selected })}>{mediaText('trimThisSong')}</button>}
              {!readOnly && scene && !freePicture && selected.kind !== 'sheet' && <button type="button" className="media-tool" disabled={busy}
                onClick={() => setSceneFile(selected.id === current && scene.media ? scene.media : { id: selected.id, kind: selected.kind as SceneMediaKind })}>{sceneText(selected.kind === 'image' ? 'crop' : 'cut')}</button>}
              <span className="media-dialog-gap" />
              {!readOnly && <button type="button" className="media-remove" disabled={busy} aria-label={mediaText('deleteNamed', { name: selected.name })} title={mediaText('onlyUnused')}
                onClick={() => remove(selected)}><Icon name="trash-2" size={14} />{mediaText('delete')}</button>}
            </div>}
          </div>}
        </aside>
      </div>}
      <div className={`media-foot${editorOpen ? '' : ' is-library'}`} ref={setFoot}>
        {!editorOpen && <>
          <span className="media-files-line">{filesLine}</span>
          {!readOnly && only !== 'audio' && only !== 'sheet' && <button type="button" className="media-foot-icon" disabled={busy} aria-label={mediaText('camera')} title={mediaText('camera')} onClick={() => pick(true)}><Icon name="camera" size={18} /></button>}
          {audioTabs && <button type="button" className="media-foot-icon" disabled={busy} aria-label={mediaText('tabYouTube')} title={mediaText('tabYouTube')} onClick={() => openAudio({ kind: 'youtube' })}><Icon name="youtube" size={18} /></button>}
          {!readOnly && <button type="button" className={`media-foot-upload${canUse && selected ? ' is-second' : ''}`} disabled={busy} onClick={() => pick(false)}>
            {progress ? mediaText('uploadingCount', { done: progress.done + 1, total: progress.total }) : t(busy ? 'uploading' : 'uploadShort')}</button>}
          {canUse && selected && (selected.id !== current || freePicture) && <button type="button" className="media-foot-use" disabled={busy} onClick={() => useItem(selected)}>{t('useThis')}</button>}
        </>}
      </div>
    </div>
  </div>, into ?? document.querySelector('.editor') ?? document.body);
}
