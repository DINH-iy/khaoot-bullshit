import { Dropdown } from '../../../ui/dropdown.js';
import { DEFAULT_MEDIA_LAYOUT, MEDIA_POSITIONS, MEDIA_SIZES, MediaLayoutSchema, SceneMediaSchema, type MediaLayout, type YouTubeClip } from '@party/contracts';
import { useTexts } from '../../../i18n/texts.js';
import type { Stage } from '../../model.js';

// A scene's picture, video or song (contracts/media.ts), from the media library shared by the owner and editors (media-library.tsx).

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
