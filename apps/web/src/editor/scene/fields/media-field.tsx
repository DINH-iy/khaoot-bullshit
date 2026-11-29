import { Dropdown } from '../../../ui/dropdown.js';
import { Loader } from '../../../ui/loader.js';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { DEFAULT_MEDIA_LAYOUT, LIBRARY_ACCEPT, LIBRARY_LIMITS, LibraryItemSchema, MEDIA_POSITIONS, MEDIA_SIZES, MediaLibrarySchema, MediaLayoutSchema, SceneMediaSchema, sceneMediaUrl, youtubeWatchUrl, type MediaLayout, type SceneMedia, type YouTubeClip, type LibraryItem, type ListedLibraryItem, type MediaLibrary, type SceneMediaKind } from '@party/contracts';
import { RoomApiError, roomApi } from '../../../room/api.js';
import { AudioPlayerButton } from '../../../presentation/audio-player.js';
import { Icon } from '../../controls/icons.js';
import { NumberSetting } from '../../controls/number-setting.js';
import { ConfirmDialog } from '../../controls/confirm-dialog.js';
import { translate, useTexts } from '../../../i18n/texts.js';
import { AudioEditForm, type AudioEdit } from './audio-edit.js';
import { AUDIO_EDIT_TEXTS } from './audio-edit.text.js';
import { SLIDE_IMAGE_TEXTS } from './slide-images.text.js';
import { MEDIA_TEXTS } from './media.text.js';
import { YOUTUBE_TEXTS } from '../../../presentation/youtube.text.js';
import { SceneMediaEdit } from './scene-media-edit.js';
import { SCENE_MEDIA_EDIT_TEXTS } from './scene-media-edit.text.js';
import { YouTubeField } from './youtube-field.js';
import { SCENE_PRESENTATION_TEXTS } from '../scene-presentation.text.js';
const t = (key: keyof typeof MEDIA_TEXTS.en, values?: Record<string, string | number>) => translate(MEDIA_TEXTS, key, values);
import type { Stage } from '../../model.js';

// A scene's picture, video or song (contracts/media.ts), from the media library shared by the owner and editors.
const kindName = (kind: SceneMediaKind) => t(kind); const kindsName = (kind: SceneMediaKind) => t(({ image: 'images', video: 'videos', audio: 'audios' } as const)[kind]);
const where = (kind: SceneMediaKind) => t(({ image: 'whereImage', video: 'whereVideo', audio: 'whereAudio' } as const)[kind]);
const problems: Record<string, () => string> = {
  UNSUPPORTED_MEDIA: () => t('unsupported'), FILE_TOO_LARGE: () => t('tooLarge', { image: LIBRARY_LIMITS.image / 1048576, audio: LIBRARY_LIMITS.audio / 1048576, video: LIBRARY_LIMITS.video / 1048576 }),
  STORAGE_FULL: () => t('full'), MEDIA_IN_USE: () => t('inUse'), RATE_LIMITED: () => t('tooMany'), UNAUTHORIZED: () => t('signedOut'),
};
const explain = (cause: unknown) => problems[cause instanceof Error ? cause.message : '']?.() ?? t('unreachable');
const size = (bytes: number) => bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} kB`;

/** Uploads one file as it is (streamed by the browser), named after the file. */
async function uploadFile(file: File): Promise<LibraryItem> {
  const response = await fetch(`/api/host/media?name=${encodeURIComponent(file.name)}`, { method: 'POST', credentials: 'same-origin', headers: { 'x-party-request': '1', 'content-type': 'application/octet-stream' }, body: file });
  const reply = await response.json().catch(() => ({ ok: false, error: { code: response.status === 413 ? 'FILE_TOO_LARGE' : 'GAME_UNAVAILABLE' } })) as { ok: boolean; data?: unknown; error?: { code: string } };
  if (!reply.ok) throw new Error(reply.error?.code ?? 'GAME_UNAVAILABLE');
  return LibraryItemSchema.parse(reply.data);
}

/** A small preview of a library file. */
function Preview({ kind, id, name, source }: { kind: SceneMediaKind; id: string; name: string; source?: SceneMedia }) {
  const url = sceneMediaUrl(id);
  if (kind === 'image') return <img className="media-preview" src={url} alt={name} />;
  if (kind === 'video') return <video className="media-preview" src={url} controls preload="metadata" aria-label={name} />;
  return <AudioPlayerButton url={url} trackName={name}
    clip={source?.trim ? { start: source.trim.startSeconds, end: source.trim.endSeconds } : undefined} />;
}

/** In a scene's Content group: the picture, video or song shown with its text, and where it plays. */
export function MediaField({ stage, open, editCurrent, onOpen, onClose, onChange, inline, onSlideImage, children }: {
  stage: Stage; open: boolean; editCurrent: boolean; onOpen: () => void; onClose: () => void; onChange: (next: Stage) => void;
  inline: boolean; onSlideImage: ((item: LibraryItem) => void) | undefined; children?: ReactNode;
}) {
  const pictures = useTexts(SLIDE_IMAGE_TEXTS);
  const yt = useTexts(YOUTUBE_TEXTS);
  const layoutText = useTexts(SCENE_PRESENTATION_TEXTS);
  const sceneMediaText = useTexts(SCENE_MEDIA_EDIT_TEXTS);
  const media = SceneMediaSchema.safeParse(stage['media']).data;
  const clip = stage['youtube'] as YouTubeClip | undefined;
  const layout = MediaLayoutSchema.safeParse(stage['mediaLayout']).data ?? DEFAULT_MEDIA_LAYOUT;
  const [pendingRemoval, setPendingRemoval] = useState<string>();
  const sourceKey = media?.id ?? clip?.videoId;
  const [names, setNames] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!media) return;
    let current = true;
    void roomApi('/api/host/media').then(data => {
      const name = MediaLibrarySchema.parse(data).items.find(item => item.id === media.id)?.name;
      if (current && name) setNames({ [media.id]: name });
    }).catch(() => undefined);
    return () => { current = false; };
  }, [media?.id]);
  const name = media ? names[media.id] : undefined;
  const setSource = (source: { media?: SceneMedia; youtube?: YouTubeClip }) => {
    const copy = { ...stage };
    delete copy['media']; delete copy['youtube'];
    onChange({ ...copy, ...source });
    onClose();
  };
  const setLayout = (next: MediaLayout) => {
    const copy = { ...stage };
    if (next.position === DEFAULT_MEDIA_LAYOUT.position && next.size === DEFAULT_MEDIA_LAYOUT.size && next.imageWidth === undefined && next.imageRotation === undefined) delete copy['mediaLayout'];
    else copy['mediaLayout'] = next;
    onChange(copy);
  };
  return <fieldset className="media-field"><legend>{inline ? t('legend') : pictures('images')}</legend>
    {clip && <><a href={youtubeWatchUrl(clip.videoId, clip.startSeconds)} target="_blank" rel="noreferrer">{yt('open')}</a><p className="hint">{yt('where')}</p></>}
    {media && <>
      <Preview kind={media.kind} id={media.id} name={name ?? kindName(media.kind)} source={media} />
      <p className="hint"><strong>{kindName(media.kind)}</strong>{name ? `: ${name}` : ''}. {where(media.kind)}</p>
    </>}
    <div className="actions">
      <button type="button" className="small-button with-icon" aria-haspopup="dialog" onClick={onOpen} disabled={!inline && !onSlideImage}>
        <Icon name="plus" size={16} />{layoutText('addMedia')}
      </button>
      {sourceKey && <button type="button" className="small-button icon-only danger-icon" aria-label={t('removeFromScene')} title={t('removeFromScene')}
        onClick={() => setPendingRemoval(sourceKey)}><Icon name="trash" size={16} /></button>}
    </div>
    {inline && <div className="scene-media-layout">
      <div className="media-placement" role="group" aria-label={layoutText('position')}>
        <span className="field-title">{layoutText('position')}</span>
        <div className="media-placement-options">{MEDIA_POSITIONS.map(position => <button type="button" key={position} aria-label={layoutText(position)} title={layoutText(position)} aria-pressed={layout.position === position}
          onClick={() => setLayout({ ...layout, position })}>
          <span className={`layout-thumbnail layout-${position}`} aria-hidden="true"><i /><b /></span><span>{layoutText(`short-${position}`)}</span>
        </button>)}</div>
      </div>
      <label>{layoutText('size')}<Dropdown value={layout.size} onChange={value => setLayout({ ...layout, size: value as MediaLayout['size'], imageWidth: undefined })}
        options={MEDIA_SIZES.map(value => ({ value, label: layoutText(value) }))} /></label>
      {media?.kind === 'image' && <>
        <label>{layoutText('imageWidth')}<NumberSetting value={layout.imageWidth} min={10} max={80} placeholder={layoutText('size')}
          onChange={imageWidth => setLayout({ ...layout, imageWidth })} /></label>
        <label>{layoutText('rotation')}<NumberSetting value={layout.imageRotation} min={-180} max={180} placeholder="0"
          onChange={imageRotation => setLayout({ ...layout, imageRotation })} /></label>
      </>}
      {media?.kind === 'audio' && <label className="choice"><input type="checkbox" checked={media.waveform !== false} onChange={event => {
        const { waveform: _waveform, ...source } = media;
        onChange({ ...stage, media: event.target.checked ? source : { ...source, waveform: false } });
      }} />{sceneMediaText('waveform')}</label>}
      {/* Words with the media: what a picture shows (screen readers), and a caption every screen shows under it. */}
      {media && <>
        {media.kind === 'image' && <label>{sceneMediaText('alt')}<input value={media.alt ?? ''} maxLength={200} onChange={event => { const { alt: _alt, ...rest } = media; const alt = event.target.value; onChange({ ...stage, media: alt.trim() ? { ...rest, alt } : rest }); }} /></label>}
        <label>{sceneMediaText('caption')}<input value={media.caption ?? ''} maxLength={200} onChange={event => { const { caption: _caption, ...rest } = media; const caption = event.target.value; onChange({ ...stage, media: caption.trim() ? { ...rest, caption } : rest }); }} /></label>
      </>}
      {(clip || (media && media.kind !== 'image')) && <p className="hint">{layoutText('roomPause')}</p>}
    </div>}
    {children}
    {sourceKey && pendingRemoval === sourceKey && <ConfirmDialog title={t('removeSceneAsk')} text={t(media ? 'staysInLibrary' : 'removeSceneClip')}
      confirm={t('removeFromScene')} onConfirm={() => { setPendingRemoval(undefined); setSource({}); }} onCancel={() => setPendingRemoval(undefined)} />}
    {open && (inline ? <MediaLibraryDialog current={media?.id} scene={{
      media, clip,
      onMedia: selected => setSource({ media: selected }), onYouTube: selected => setSource({ youtube: selected }),
    }} onSlideImage={onSlideImage} editCurrent={editCurrent} onClose={onClose} /> : <MediaLibraryDialog only="image" onPick={onSlideImage} onClose={onClose} />)}
  </fieldset>;
}

interface ScenePicker {
  media: SceneMedia | undefined;
  clip: YouTubeClip | undefined;
  onMedia: (media: SceneMedia) => void;
  onYouTube: (clip: YouTubeClip) => void;
}

/** The shared media library. With onPick, choosing or uploading a file also adds it to the scene or playlist. */
export function MediaLibraryDialog({ current, only, title, onPick, scene, onSlideImage, editCurrent = false, onClose, readOnly = false }: {
  current?: string | undefined; only?: SceneMediaKind; title?: string; onPick?: ((item: LibraryItem) => void) | undefined; scene?: ScenePicker; editCurrent?: boolean; onSlideImage?: ((item: LibraryItem) => void) | undefined; onClose: () => void; readOnly?: boolean;
}) {
  const mediaText = useTexts(MEDIA_TEXTS);
  const pictures = useTexts(SLIDE_IMAGE_TEXTS);
  const [freePicture, setFreePicture] = useState(false);
  const audioText = useTexts(AUDIO_EDIT_TEXTS);
  const yt = useTexts(YOUTUBE_TEXTS);
  const sceneText = useTexts(SCENE_MEDIA_EDIT_TEXTS);
  const [sceneFile, setSceneFile] = useState<SceneMedia | undefined>(editCurrent ? scene?.media : undefined);
  const [youtube, setYouTube] = useState(editCurrent && Boolean(scene?.clip));
  const [library, setLibrary] = useState<MediaLibrary>(); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState<AudioEdit>();
  const [added, setAdded] = useState<LibraryItem>();
  const [detailIds, setDetailIds] = useState<Set<string>>(() => new Set());
  const [filter, setFilter] = useState<SceneMediaKind | 'all'>(only ?? 'all');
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
    else if (scene) scene.onMedia(item.id === scene.media?.id ? scene.media : { id: item.id, kind: item.kind });
    else onPick?.(item);
  };
  const editorOpen = Boolean(edit || sceneFile || youtube);
  const openAudio = (next: AudioEdit) => { setError(''); setAdded(undefined); setEdit(next); };
  const saveAudio = (path: string, body: object) => {
    setBusy(true);
    setError('');
    void roomApi(path, body, 'POST', 90_000).then(data => {
      const item = LibraryItemSchema.parse(data);
      setAdded(item);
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
  const upload = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setBusy(true); setError(''); setAdded(undefined);
    void uploadFile(file).then(item => {
      if ((only && item.kind !== only) || (freePicture && item.kind !== 'image')) {
        setError(t('wrongKind'));
      } else if (onPick || scene) {
        useItem(item);
        return;
      } else {
        setAdded(item);
        setFilter(currentFilter => currentFilter === 'all' ? currentFilter : item.kind);
      }
      return load();
    }).catch(cause => setError(explain(cause))).finally(() => {
      setBusy(false);
      if (input.current) input.current.value = '';
    });
  };
  const remove = (item: LibraryItem) => {
    if (!confirm(t('removeAsk', { name: item.name }))) return;
    setBusy(true); setError(''); void roomApi(`/api/host/media/${item.id}/remove`, {}).then(load).catch(cause => setError(explain(cause))).finally(() => setBusy(false));
  };
  const inGame = (item: ListedLibraryItem) => gameFilter === 'all' || (gameFilter === 'none' ? !item.gameIds.length : item.gameIds.includes(gameFilter));
  const shown = library?.items.filter(item => (freePicture ? item.kind === 'image' : filter === 'all' || item.kind === filter) && inGame(item)) ?? [];
  const gameTitle = (gameId: string) => { const game = library?.games.find(entry => entry.id === gameId); return game ? game.archived ? t('archivedGame', { title: game.title }) : game.title : ''; };
  const gameOptions = [{ value: 'all', label: t('allGames') }, ...(thisGame ? [{ value: thisGame, label: t('thisGame') }] : []), { value: 'none', label: t('noGame') },
    ...(library?.games ?? []).filter(game => game.id !== thisGame).map(game => ({ value: game.id, label: gameTitle(game.id), group: t('otherGames') }))];
  return createPortal(<div className="ed-dialog-backdrop media-library-backdrop" onPointerDown={event => { if (event.target === event.currentTarget) close(); }}>
    <div ref={box} className={`ed-dialog media-library${editorOpen ? ' editing-audio' : ''}`} role="dialog" aria-modal="true" aria-labelledby={`${id}-title`} onKeyDown={event => {
      if (event.key === 'Escape') { event.stopPropagation(); if (editorOpen && !busy) back(); else close(); }
    }}>
      <div className="media-dialog-head"><h2 id={`${id}-title`}>{youtube ? yt(scene?.clip ? 'edit' : 'add') : sceneFile ? sceneText(sceneFile.kind === 'image' ? 'crop' : 'cut') : edit ? audioText(edit.kind === 'youtube' ? 'fromYouTube' : 'trimTitle') : title ?? mediaText('library')}</h2>
        <button type="button" className="small-button icon-only media-dialog-close" aria-label={mediaText('close')} title={mediaText('close')} disabled={busy} onClick={close}><Icon name="close" size={16} /></button>
      </div>
      {error && <p role="alert" className="error">{error}</p>}
      {youtube && scene ? <YouTubeField clip={scene.clip} save={scene.onYouTube} cancel={back} />
      : sceneFile && scene ? <SceneMediaEdit key={sceneFile.id} source={sceneFile} label={library?.items.find(item => item.id === sceneFile.id)?.name ?? kindName(sceneFile.kind)} save={scene.onMedia} back={back} />
      : edit ? <AudioEditForm edit={edit} busy={busy} save={saveAudio} back={back} /> : <>
      {onSlideImage && !readOnly && <label className="choice"><input type="checkbox" checked={freePicture}
        disabled={busy} onChange={event => setFreePicture(event.currentTarget.checked)} />{pictures('free')}</label>}
      <div className="actions media-upload">
        {!readOnly && <>
        <input ref={input} type="file" accept={only === 'audio' ? 'audio/*,.mp3,.m4a,.ogg,.wav,.flac' : (only === 'image' || freePicture) ? 'image/png,image/jpeg,image/webp,image/gif' : LIBRARY_ACCEPT} hidden onChange={event => upload(event.target.files)} />
        <button type="button" className="primary with-icon" disabled={busy} onClick={() => input.current?.click()}><Icon name="upload" size={16} />{t(busy ? 'uploading' : 'upload')}</button>
        {scene && !freePicture && <button type="button" disabled={busy} onClick={() => setYouTube(true)}>{yt('add')}</button>}
        {!freePicture && (!only || only === 'audio') && <button type="button" disabled={busy} onClick={() => openAudio({ kind: 'youtube' })}>{audioText('fromYouTube')}</button>}
        </>}
      </div>
      {added && <p role="status" className="hint">{audioText('added', { name: added.name })}</p>}
      {library && <div className="media-filters">
        {!only && !freePicture && <div className="choice-tabs" role="tablist" aria-label={t('kindOfFile')}>{(['all', 'image', 'video', 'audio'] as const).map(kind =>
          <button key={kind} type="button" role="tab" aria-selected={filter === kind} onClick={() => setFilter(kind)}>{kind === 'all' ? t('all') : kindsName(kind)}</button>)}</div>}
        <Dropdown className="media-game-filter" label={t('gameFilter')} title={t('gameFilter')} value={gameFilter} onChange={setGameFilter} options={gameOptions} />
      </div>}
      {!library && !error && <Loader label={t('loading')} />}
      {library && !shown.length && <div className="media-empty">{mediaText(only === 'audio' ? 'noSongs' : 'noFiles')}</div>}
      {shown.length > 0 && <ul className="media-items">{shown.map(item => {
        const active = item.id === current;
        return <li key={item.id} className={active ? 'current' : undefined}>
          <div className="media-item-thumb">{item.kind === 'image' ? <Preview kind={item.kind} id={item.id} name={item.name} />
            : <Icon name={item.kind === 'video' ? 'play' : 'sound'} size={20} />}</div>
          <div className="media-item-info">
            <span className="media-item-name" title={item.name}>{item.name}</span>
            <div className="media-item-meta"><span className="hint">{kindName(item.kind)} · {size(item.byteSize)}</span>
              {active && <span className="media-current"><Icon name="check" size={14} />{t('inThisScene')}</span>}
            </div>
            <span className="hint media-item-games">{item.gameIds.length ? t('usedIn', { games: item.gameIds.map(gameId => gameId === thisGame ? t('thisGame') : gameTitle(gameId)).join(', ') }) : t('noGame')}</span>
          </div>
          <div className="media-item-actions">
            {item.kind === 'audio' && <AudioPlayerButton url={sceneMediaUrl(item.id)} trackName={item.name} />}
            {!readOnly && <>
              {(onPick || scene) && (!active || freePicture) && <button type="button" className="small-button" disabled={busy} onClick={() => useItem(item)}>{t('useThis')}</button>}
              {scene && !freePicture && <button type="button" className="small-button" disabled={busy} onClick={() => setSceneFile(active && scene.media ? scene.media : { id: item.id, kind: item.kind })}>{sceneText(item.kind === 'image' ? 'crop' : 'cut')}</button>}
              {item.kind === 'audio' && <button type="button" className="small-button" disabled={busy} onClick={() => openAudio({ kind: 'trim', item })}>{audioText('trim')}</button>}
              <button type="button" className="small-button icon-only danger-icon" disabled={busy} aria-label={t('removeLabel', { name: item.name })} title={t('removeTitle')} onClick={() => remove(item)}><Icon name="trash" size={16} /></button>
            </>}
          </div>
          {(item.kind !== 'image' || !readOnly || item.credit) && <details className="media-item-details" onToggle={event => {
            const open = event.currentTarget.open;
            setDetailIds(current => {
              if (current.has(item.id) === open) return current;
              const next = new Set(current);
              if (open) next.add(item.id); else next.delete(item.id);
              return next;
            });
          }}>
            <summary>{t('details')}</summary>
            {item.kind === 'video' && detailIds.has(item.id) && <Preview kind={item.kind} id={item.id} name={item.name} />}
            {readOnly ? item.credit && <p className="hint">{item.credit}</p>
              : <label className="media-credit">{t('credit')}<input defaultValue={item.credit ?? ''} maxLength={300} placeholder={t('creditPlaceholder')} disabled={busy}
                onBlur={event => { const credit = event.target.value.trim(); if (credit !== (item.credit ?? '')) void roomApi(`/api/host/media/${item.id}`, { credit }, 'PUT').then(load).catch(cause => setError(explain(cause))); }} /></label>}
          </details>}
        </li>;
      })}</ul>}
      {library && !scene && !only && <p className="media-storage hint">{t('used', { used: size(library.usedBytes), limit: size(library.limitBytes) })}</p>}
      </>}
    </div>
  </div>, document.querySelector('.editor') ?? document.body);
}
