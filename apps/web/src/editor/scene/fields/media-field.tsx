import { Dropdown } from '../../../ui/dropdown.js';
import { useEffect, useState, type ReactNode } from 'react';
import { MediaLibraryDialog, LibraryPreview as Preview } from './media-library.js';
import { DEFAULT_MEDIA_LAYOUT, MEDIA_POSITIONS, MEDIA_SIZES, MediaLibrarySchema, MediaLayoutSchema, SceneMediaSchema, youtubeWatchUrl, type MediaLayout, type SceneMedia, type YouTubeClip, type LibraryItem, type SceneMediaKind } from '@party/contracts';
import { roomApi } from '../../../room/api.js';
import { Icon } from '../../controls/icons.js';
import { ConfirmDialog } from '../../controls/confirm-dialog.js';
import { translate, useTexts, type TextKeyOf } from '../../../i18n/texts.js';
import type { Stage } from '../../model.js';
const t = (key: TextKeyOf<'editor-media'>, values?: Record<string, string | number>) => translate('editor-media', key, values);

// A scene's picture, video or song (contracts/media.ts), from the media library shared by the owner and editors (media-library.tsx).
const kindName = (kind: SceneMediaKind) => t(kind);
const where = (kind: SceneMediaKind) => t(({ image: 'whereImage', video: 'whereVideo', audio: 'whereAudio' } as const)[kind]);

/** In a scene's Content group: the picture, video or song shown with its text, and where it plays. */
/** The add row says what fits this kind of scene (board SceneType); other scenes keep “Add media”. */
function addWords(stage: Stage, panel: (key: 'addInfoMedia' | 'addCaption' | 'addChallengeMedia') => string) {
  const input = (stage['input'] as { kind?: string } | undefined)?.kind;
  if (stage.kind === 'info') return panel('addInfoMedia');
  if (stage.kind === 'challenge') return panel('addChallengeMedia');
  if (stage.kind === 'collect' && input === 'text') return panel('addCaption');
  return undefined;
}

export function MediaField({ stage, open, editCurrent, onOpen, onClose, onChange, inline, onSlideImage, onSettings, context, children }: {
  /** Selects the scene's picture on the canvas, whose own panel has its settings; without it the settings stay here. */
  onSettings?: (() => void) | undefined;
  /** The game and scene the file is for, shown next to the library's title. */
  context?: string | undefined;
  stage: Stage; open: boolean; editCurrent: boolean; onOpen: () => void; onClose: () => void; onChange: (next: Stage) => void;
  inline: boolean; onSlideImage: ((item: LibraryItem) => void) | undefined; children?: ReactNode;
}) {
  const pictures = useTexts('slide-images');
  const yt = useTexts('youtube-clip');
  const layoutText = useTexts('scene-presentation');
  const panel = useTexts('scene-panel');
  const media = SceneMediaSchema.safeParse(stage['media']).data;
  const clip = stage['youtube'] as YouTubeClip | undefined;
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
  return <fieldset className={`media-field${media || clip ? '' : ' no-media'}`}><legend>{inline ? t('legend') : pictures('images')}</legend>
    {clip && <><a href={youtubeWatchUrl(clip.videoId, clip.startSeconds)} target="_blank" rel="noreferrer">{yt('open')}</a><p className="hint">{yt('where')}</p></>}
    {media && <>
      <Preview kind={media.kind} id={media.id} name={name ?? kindName(media.kind)} source={media} />
      <p className="hint"><strong>{kindName(media.kind)}</strong>{name ? `: ${name}` : ''}. {where(media.kind)}</p>
    </>}
    <div className="actions">
      <button type="button" className="small-button with-icon" aria-haspopup="dialog" onClick={onOpen} disabled={!inline && !onSlideImage}>
        <Icon name="plus" size={16} />{addWords(stage, panel) ?? layoutText('addMedia')}
      </button>
      {sourceKey && <button type="button" className="small-button icon-only danger-icon" aria-label={t('removeFromScene')} title={t('removeFromScene')}
        onClick={() => setPendingRemoval(sourceKey)}><Icon name="trash-2" size={16} /></button>}
    </div>
    {inline && (media?.kind === 'image' && onSettings
      ? <button type="button" className="small-button with-icon" onClick={onSettings}><Icon name="sliders-horizontal" size={16} />{t('pictureSettings')}</button>
      : (media || clip) && <MediaSettings stage={stage} onChange={onChange} />)}
    {children}
    {sourceKey && pendingRemoval === sourceKey && <ConfirmDialog title={t('removeSceneAsk')} text={t(media ? 'staysInLibrary' : 'removeSceneClip')}
      confirm={t('removeFromScene')} onConfirm={() => { setPendingRemoval(undefined); setSource({}); }} onCancel={() => setPendingRemoval(undefined)} />}
    {open && (inline ? <MediaLibraryDialog current={media?.id} scene={{
      media, clip,
      onMedia: selected => setSource({ media: selected }), onYouTube: selected => setSource({ youtube: selected }),
    }} onSlideImage={onSlideImage} editCurrent={editCurrent} context={context} onClose={onClose} /> : <MediaLibraryDialog only="image" context={context} onPick={onSlideImage} onClose={onClose} />)}
  </fieldset>;
}

/** Where the scene's media goes and the words with it: in the media field, and in the picture's own panel when it is selected on the canvas. */
export function MediaSettings({ stage, onChange }: { stage: Stage; onChange: (next: Stage) => void }) {
  const layoutText = useTexts('scene-presentation');
  const sceneMediaText = useTexts('scene-media-edit');
  const media = SceneMediaSchema.safeParse(stage['media']).data;
  const clip = stage['youtube'] as YouTubeClip | undefined;
  const layout = MediaLayoutSchema.safeParse(stage['mediaLayout']).data ?? DEFAULT_MEDIA_LAYOUT;
  const setLayout = (next: MediaLayout) => {
    const copy = { ...stage };
    if (next.position === DEFAULT_MEDIA_LAYOUT.position && next.size === DEFAULT_MEDIA_LAYOUT.size && next.imageWidth === undefined && next.imageRotation === undefined) delete copy['mediaLayout'];
    else copy['mediaLayout'] = next;
    onChange(copy);
  };
  return <div className="scene-media-layout">
      <div className="media-placement" role="group" aria-label={layoutText('position')}>
        <span className="field-title">{layoutText('position')}</span>
        <div className="media-placement-options">{MEDIA_POSITIONS.map(position => <button type="button" key={position} aria-label={layoutText(position)} title={layoutText(position)} aria-pressed={layout.position === position}
          onClick={() => setLayout({ ...layout, position })}>
          <span className={`layout-thumbnail layout-${position}`} aria-hidden="true"><i /><b /></span><span>{layoutText(`short-${position}`)}</span>
        </button>)}</div>
      </div>
      <label>{layoutText('size')}<Dropdown value={layout.size} onChange={value => setLayout({ ...layout, size: value as MediaLayout['size'], imageWidth: undefined })}
        options={MEDIA_SIZES.map(value => ({ value, label: layoutText(value) }))} /></label>
      {media?.kind === 'image' && 'durationMs' in stage && <>
        <label className="choice"><input type="checkbox" checked={media.zoomOut === true} disabled={!media.zoomOut && !stage['durationMs']} onChange={event => {
          const { zoomOut: _zoom, ...source } = media;
          onChange({ ...stage, media: event.target.checked ? { ...source, zoomOut: true } : source });
        }} />{sceneMediaText('zoomOut')}</label>
        <p className="hint">{sceneMediaText(stage['durationMs'] || media.zoomOut ? 'zoomOutHint' : 'zoomOutTimed')}</p>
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
  </div>;
}

export { MediaLibraryDialog } from './media-library.js';
