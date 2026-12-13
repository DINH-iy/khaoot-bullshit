import { Dropdown } from '../../../ui/dropdown.js';
import { Loader } from '../../../ui/loader.js';
import { useEffect, useId, useRef, useState } from 'react';
import { useToasts } from '../../../ui/toasts.js';
import { createPortal } from 'react-dom';
import { LIBRARY_ACCEPT, LIBRARY_LIMITS, LibraryItemSchema, MediaLibrarySchema, sceneMediaUrl, type SceneMedia, type YouTubeClip, type LibraryItem, type LibraryKind, type ListedLibraryItem, type MediaLibrary, type SceneMediaKind } from '@party/contracts';
import { ANSWERS_ACCEPT, isAnswersFile, readAnswersFile, sheetFile } from '../../../room-extras/before-answers-file.js';
import { RoomApiError, roomApi } from '../../../room/api.js';
import { AudioPlayerButton } from '../../../presentation/audio-player.js';
import { uploadLibraryFile } from '../../../presentation/library-upload.js';
import { Icon } from '../../controls/icons.js';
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
// A song or video has no picture: its tile takes one of the board's colours, always the same one for the same file.
const TILE_COLOURS = ['#5B21B6', '#0F766E', '#1F2937', '#9D174D', '#1E3A8A', '#78350F'];
const tileColour = (id: string) => TILE_COLOURS[[...id].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % TILE_COLOURS.length]!;

/** A preview of a library file: the picture, the video with its controls, or a player for a song. */
export function LibraryPreview({ kind, id, name, source }: { kind: SceneMediaKind; id: string; name: string; source?: SceneMedia }) {
  const url = sceneMediaUrl(id);
  if (kind === 'image') return <img className="media-preview" src={url} alt={name} />;
  if (kind === 'video') return <video className="media-preview" src={url} controls preload="metadata" aria-label={name} />;
  return <AudioPlayerButton url={url} trackName={name}
    clip={source?.trim ? { start: source.trim.startSeconds, end: source.trim.endSeconds } : undefined} />;
}

/** What a file looks like on its tile and on top of the details: the picture itself, or a coloured tile with the kind's icon. */
function Thumb({ item, large = false }: { item: LibraryItem; large?: boolean }) {
  return <span className="media-thumb" aria-hidden={large && item.kind === 'image' ? undefined : true} style={item.kind === 'image' ? undefined : { background: item.kind === 'video' ? '#111827' : item.kind === 'sheet' ? '#166534' : tileColour(item.id) }}>
    {item.kind === 'image' ? <img src={sceneMediaUrl(item.id)} alt={large ? item.name : ''} loading="lazy" /> : <Icon name={item.kind === 'video' ? 'play' : item.kind === 'sheet' ? 'grid-3x3' : 'music'} size={large ? 34 : 22} />}
    {!large && item.contentType === 'image/gif' && <span className="media-thumb-badge">{t('gif')}</span>}
  </span>;
}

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
export function MediaLibraryDialog({ current, only, title, context, onPick, scene, onSlideImage, editCurrent = false, onClose, readOnly = false }: {
  current?: string | undefined; only?: LibraryKind; title?: string;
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
  const [youtube, setYouTube] = useState(editCurrent && Boolean(scene?.clip));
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
  const [filter, setFilter] = useState<LibraryKind | 'all'>(only ?? 'all');
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState<string | undefined>(current);
  const [dropping, setDropping] = useState(false);
  // Grouping by game: all files, those a game uses (its draft or latest published version), or those no game uses.
  const [gameFilter, setGameFilter] = useState<string>('all');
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
  const upload = (files: FileList | null) => {
    const file = files?.[0];
    if (!file || busy) return;
    setBusy(true); setError(''); setAdded(undefined);
    void (isAnswersFile(file) ? uploadSheet(file) : uploadLibraryFile(file)).then(item => {
      if ((only && item.kind !== only) || (freePicture && item.kind !== 'image')) {
        setError(t('wrongKind'));
      } else if (onPick || scene) {
        useItem(item);
        return;
      } else {
        setAdded(item);
        setChosen(item.id);
        setFilter(currentFilter => currentFilter === 'all' ? currentFilter : item.kind);
      }
      return load();
    }).catch(cause => setError(explain(cause))).finally(() => {
      setBusy(false);
      if (input.current) input.current.value = '';
    });
  };
  // One file field: the camera button asks the phone for its camera, Upload for its files.
  const pick = (fromCamera: boolean) => {
    const field = input.current; if (!field) return;
    if (fromCamera) { field.setAttribute('capture', 'environment'); field.accept = 'image/*'; } else { field.removeAttribute('capture'); field.accept = accept; }
    field.click();
  };
  const remove = (item: LibraryItem) => {
    if (!confirm(t('removeAsk', { name: item.name }))) return;
    setBusy(true); setError(''); void roomApi(`/api/host/media/${item.id}/remove`, {}).then(load).catch(cause => setError(explain(cause))).finally(() => setBusy(false));
  };
  const canUse = !readOnly && Boolean(onPick || scene);
  // A spreadsheet is never a scene's media: pickers for one show none, and a picker for answers shows only sheets of answers.
  const fits = (item: ListedLibraryItem) => only === 'sheet' && canUse ? Boolean(item.answers) : !(item.kind === 'sheet' && canUse);
  const inGame = (item: ListedLibraryItem) => gameFilter === 'all' || (gameFilter === 'none' ? !item.gameIds.length : item.gameIds.includes(gameFilter));
  const words = query.trim().toLowerCase();
  const shown = library?.items.filter(item => (freePicture ? item.kind === 'image' : filter === 'all' || item.kind === filter) && fits(item) && inGame(item)
    && (!words || item.name.toLowerCase().includes(words) || (item.credit ?? '').toLowerCase().includes(words))) ?? [];
  const selected = shown.find(item => item.id === chosen) ?? shown[0];
  const gameTitle = (gameId: string) => { const game = library?.games.find(entry => entry.id === gameId); return game ? game.archived ? t('archivedGame', { title: game.title }) : game.title : ''; };
  const gameOptions = [{ value: 'all', label: t('allGames') }, ...(thisGame ? [{ value: thisGame, label: t('thisGame') }] : []), { value: 'none', label: t('noGame') },
    ...(library?.games ?? []).filter(game => game.id !== thisGame).map(game => ({ value: game.id, label: gameTitle(game.id), group: t('otherGames') }))]
    .map(option => ({ ...option, short: t('gameChoice', { game: option.label }) }));
  const meta = (item: LibraryItem) => `${kindName(item)} · ${size(item.byteSize)}`;
  // Songs come from YouTube or are cut from a longer one: only where a song can be used.
  const audioTabs = !readOnly && !freePicture && (!only || only === 'audio');
  const firstSong = selected?.kind === 'audio' ? selected : shown.find(item => item.kind === 'audio') ?? library?.items.find(item => item.kind === 'audio');
  const view = edit?.kind === 'youtube' ? 'youtube' : edit?.kind === 'trim' ? 'trim' : 'library';
  const subTitle = youtube ? yt(scene?.clip ? 'edit' : 'add') : sceneFile ? sceneText(sceneFile.kind === 'image' ? 'crop' : 'cut') : undefined;
  const accept = only === 'audio' ? 'audio/*,.mp3,.m4a,.ogg,.wav,.flac' : (only === 'image' || freePicture) ? 'image/png,image/jpeg,image/webp,image/gif' : only === 'sheet' ? ANSWERS_ACCEPT
    : canUse ? LIBRARY_ACCEPT : `${LIBRARY_ACCEPT},${ANSWERS_ACCEPT}`;
  const usedPart = library ? Math.min(100, library.limitBytes ? library.usedBytes / library.limitBytes * 100 : 0) : 0;
  return createPortal(<div className="ed-dialog-backdrop media-library-backdrop" onPointerDown={event => { if (event.target === event.currentTarget) close(); }}>
    <div ref={box} className={`ed-dialog media-library${editorOpen ? ' editing-audio' : ''}`} role="dialog" aria-modal="true" aria-labelledby={`${id}-title`} onKeyDown={event => {
      if (event.key === 'Escape') { event.stopPropagation(); if (editorOpen && !busy) back(); else close(); }
    }}>
      <div className="media-dialog-head">
        <h2 id={`${id}-title`}>{subTitle ?? title ?? <><span className={canUse ? 'media-long' : undefined}>{mediaText('library')}</span>{canUse && <span className="media-short">{mediaText('pickFile')}</span>}</>}</h2>
        {context && !subTitle && <span className="media-dialog-for">{context}</span>}
        <span className="media-dialog-gap" />
        {audioTabs && !subTitle && <div className="media-views" role="tablist" aria-label={mediaText('addFrom')}>
          <button type="button" role="tab" aria-selected={view === 'library'} disabled={busy} onClick={back}><Icon name="folder" size={14} />{mediaText('tabLibrary')}</button>
          <button type="button" role="tab" aria-selected={view === 'youtube'} disabled={busy} onClick={() => openAudio({ kind: 'youtube' })}><Icon name="video-box" size={14} />{mediaText('tabYouTube')}</button>
          <button type="button" role="tab" aria-selected={view === 'trim'} disabled={busy || !firstSong} title={firstSong ? undefined : mediaText('noSongYet')}
            onClick={() => { if (firstSong) openAudio({ kind: 'trim', item: firstSong }); }}><Icon name="scissors" size={14} />{mediaText('tabTrim')}</button>
        </div>}
        <button type="button" className="media-dialog-close" aria-label={mediaText('close')} title={mediaText('close')} disabled={busy} onClick={close}><Icon name="x" size={17} /></button>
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
      : <>
        <div className="media-filter-row">
          <label className="media-search"><Icon name="search" size={15} /><input type="search" value={query} placeholder={mediaText('search')} aria-label={mediaText('search')} onChange={event => setQuery(event.target.value)} /></label>
          {!only && !freePicture && <div className="media-kinds" role="tablist" aria-label={t('kindOfFile')}>{(['all', 'image', 'video', 'audio', ...(canUse ? [] : ['sheet'] as const)] as const).map(kind =>
            <button key={kind} type="button" role="tab" aria-selected={filter === kind} onClick={() => setFilter(kind)}>{kind === 'all' ? t('all') : t(({ image: 'images', video: 'videos', audio: 'songs', sheet: 'sheets' } as const)[kind])}</button>)}</div>}
          <span className="media-dialog-gap" />
          {library && <Dropdown className="media-game-filter" label={t('gameFilter')} title={t('gameFilter')} value={gameFilter} onChange={setGameFilter} options={gameOptions} />}
        </div>
        <div className="media-body">
          <div className="media-files">
            {error && <p role="alert" className="error">{error}</p>}
            {!readOnly && <div className={`media-drop${dropping ? ' over' : ''}`}
              onDragOver={event => { event.preventDefault(); setDropping(true); }} onDragLeave={() => setDropping(false)}
              onDrop={event => { event.preventDefault(); setDropping(false); upload(event.dataTransfer.files); }}>
              <input ref={input} type="file" accept={accept} hidden onChange={event => upload(event.target.files)} />
              <Icon name="upload" size={18} /><span className="media-drop-words">{mediaText('dropHere')}</span>
              <button type="button" className="media-drop-upload" disabled={busy} onClick={() => pick(false)}><Icon name="upload" size={16} /><span className="media-long">{t(busy ? 'uploading' : 'upload')}</span><span className="media-short">{t(busy ? 'uploading' : 'uploadShort')}</span></button>
              {only !== 'audio' && <button type="button" className="media-drop-camera" disabled={busy} onClick={() => pick(true)}><Icon name="camera" size={16} />{mediaText('camera')}</button>}
              {scene && !freePicture && <button type="button" className="media-drop-more" disabled={busy} onClick={() => setYouTube(true)}>{yt('add')}</button>}
              <span className="media-drop-kinds">{mediaText(only === 'sheet' ? 'dropSheets' : 'dropKinds')}</span>
            </div>}
            {onSlideImage && !readOnly && <label className="media-free"><input type="checkbox" role="switch" checked={freePicture}
              disabled={busy} onChange={event => setFreePicture(event.currentTarget.checked)} /><span>{pictures('free')}</span></label>}
            {!library && !error && <Loader label={t('loading')} />}
            {library && !shown.length && <div className="media-empty">{mediaText(only === 'audio' ? 'noSongs' : 'noFiles')}</div>}
            {shown.length > 0 && <><p className="media-in-library">{mediaText('inLibrary')}</p>
              <ul className="media-tiles">{shown.map(item => <li key={item.id} className={item.id === current ? 'current' : undefined}>
                <button type="button" className="media-tile" aria-pressed={item.id === selected?.id} onClick={() => setChosen(item.id)}
                  onDoubleClick={() => { if (canUse && !busy) useItem(item); }}>
                  <Thumb item={item} />
                  <span className="media-tile-name" title={item.name}>{item.name}</span>
                  <span className="media-tile-meta">{meta(item)}{item.id === current && <span className="media-current"><Icon name="check" size={12} />{t('inThisScene')}</span>}</span>
                </button>
              </li>)}</ul></>}
          </div>
          {selected && <aside className="media-details" aria-label={mediaText('detailsPane')} key={selected.id}>
            <div className="media-details-preview">{selected.kind === 'video' ? <LibraryPreview kind="video" id={selected.id} name={selected.name} /> : <Thumb item={selected} large />}</div>
            <div className="media-details-name"><strong>{selected.name}</strong><span>{meta(selected)}{selected.id === current ? ` · ${t('inThisScene')}` : ''}</span></div>
            <div className="media-details-used"><strong>{mediaText('usedTitle')}</strong>
              {selected.gameIds.length ? selected.gameIds.map(gameId => gameId === thisGame ? t('thisGame') : gameTitle(gameId)).join(', ') : mediaText('notUsed')}</div>
            {selected.kind === 'sheet' ? <a className="button media-download" href={`/api/host/media/${selected.id}/download`} download={selected.name}><Icon name="download" size={16} />{t('download')}</a>
            : readOnly ? selected.credit && <div className="media-details-used"><strong>{t('credit')}</strong>{selected.credit}</div>
              : <label className="media-credit">{t('credit')}<input defaultValue={selected.credit ?? ''} maxLength={300} placeholder={t('creditPlaceholder')} disabled={busy}
                onBlur={event => { const credit = event.target.value.trim(); if (credit !== (selected.credit ?? '')) void roomApi(`/api/host/media/${selected.id}`, { credit }, 'PUT').then(load).catch(cause => setError(explain(cause))); }} /></label>}
            <span className="media-dialog-gap" />
            {readOnly && selected.kind === 'audio' && <div className="media-details-tools"><AudioPlayerButton url={sceneMediaUrl(selected.id)} trackName={selected.name} /></div>}
            {!readOnly && <>
              {(scene && !freePicture || selected.kind === 'audio') && <div className="media-details-tools">
                {selected.kind === 'audio' && <AudioPlayerButton url={sceneMediaUrl(selected.id)} trackName={selected.name} />}
                {scene && !freePicture && selected.kind !== 'sheet' && <button type="button" disabled={busy} onClick={() => setSceneFile(selected.id === current && scene.media ? scene.media : { id: selected.id, kind: selected.kind as SceneMediaKind })}>{sceneText(selected.kind === 'image' ? 'crop' : 'cut')}</button>}
                {selected.kind === 'audio' && <button type="button" disabled={busy} onClick={() => openAudio({ kind: 'trim', item: selected })}>{audioText('trim')}</button>}
              </div>}
              {canUse && (selected.id !== current || freePicture) && <button type="button" className="media-use" disabled={busy} onClick={() => useItem(selected)}>{t('useThis')}</button>}
              <button type="button" className="media-remove" disabled={busy} aria-label={`${t('removeTitle')}: ${selected.name}`} onClick={() => remove(selected)}>{t('removeTitle')}</button>
              <span className="media-remove-note">{mediaText('onlyUnused')}</span>
            </>}
          </aside>}
        </div>
      </>}
      <div className="media-foot" ref={setFoot}>
        {library && <><span className="media-storage-bar" aria-hidden="true"><span style={{ width: `${usedPart}%` }} /></span>
          <span className="media-storage">{t('used', { used: size(library.usedBytes), limit: size(library.limitBytes) })}</span></>}
        <span className="media-dialog-gap" />
        {/* On a phone the pane is under the files: the action stays in reach here. */}
        {!editorOpen && audioTabs && <button type="button" className="media-foot-youtube" disabled={busy} onClick={() => openAudio({ kind: 'youtube' })}>{mediaText('tabYouTube')}</button>}
        {!editorOpen && canUse && selected && (selected.id !== current || freePicture) && <button type="button" className="media-foot-use" disabled={busy} onClick={() => useItem(selected)}>{mediaText('useNamed', { name: selected.name })}</button>}
      </div>
    </div>
  </div>, document.querySelector('.editor') ?? document.body);
}
