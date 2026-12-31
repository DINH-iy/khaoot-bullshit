import { useEffect, useRef } from 'react';
import type { GalleryItem, PlayerLook } from '@party/contracts';
import { StoredDrawing } from '../drawing/drawing-view.js';
import { PlayedDrawing, StillDrawing } from '../minigames/draw-together/paper.js';
import { say } from '../minigames/draw-together/words.js';
import { Avatar } from '../players/avatar.js';
import { Icon } from '../presentation/icons.js';
import { assetUrl } from '../room/media-upload.js';
import { useTexts } from '../i18n/texts.js';

/** An item's maker as a face: their character when the gallery has it, otherwise the first letter. */
export function GalleryFace({ item, faces, size }: { item: GalleryItem; faces: ReadonlyMap<string, PlayerLook>; size: number }) {
  const look = item.playerId ? faces.get(item.playerId) : undefined;
  return look ? <Avatar look={look} size={size} /> : <span className="gg-face" aria-hidden="true" style={{ width: size, height: size, fontSize: size * .5 }}>{item.by.slice(0, 1).toUpperCase()}</span>;
}

/** A picture, GIF, video or drawing, whole. `still`: a tile or a thumbnail (a video shows its first frame). */
export function GalleryMedia({ sessionId, item, still = false }: { sessionId: string; item: GalleryItem; still?: boolean }) {
  const t = useTexts('gallery'); const id = item.assetIds?.[0];
  // A scene of Draw together moves when it is opened; its tile stands still.
  if (item.film) { const scenes = [{ paper: 0, parts: item.film.parts }]; const label = t('drawingBy', { name: item.by });
    return still ? <StillDrawing sessionId={sessionId} scenes={scenes} label={label} /> : <PlayedDrawing className="gg-film" sessionId={sessionId} scenes={scenes} label={label} />; }
  if (item.kind === 'drawing') return <StoredDrawing sessionId={sessionId} assetIds={item.assetIds ?? []} label={t('drawingBy', { name: item.by })} />;
  if (!id) return null;
  if (item.kind === 'video') return still ? <video src={`${assetUrl(sessionId, id)}#t=0.1`} muted playsInline preload="metadata" aria-label={t('videoBy', { name: item.by })} tabIndex={-1} />
    : <video src={assetUrl(sessionId, id)} controls autoPlay playsInline preload="auto" aria-label={t('videoBy', { name: item.by })} />;
  return <img src={assetUrl(sessionId, id)} alt={t('pictureBy', { name: item.by })} loading={still ? 'lazy' : undefined} />;
}

const BY = { image: 'pictureByPlain', gif: 'pictureByPlain', video: 'videoByPlain', drawing: 'drawingByPlain' } as const;

/**
 * One picture opened (page 41, “Gallery page · one picture opened”): it fills the page on a dark backdrop, with who made
 * it and where it is from on top, Download and close, the arrows (and ← →) to the others of its section, and a filmstrip.
 */
export function Lightbox({ sessionId, items, index, place, faces, saving, onIndex, onClose, onDownload }: {
  sessionId: string; items: readonly GalleryItem[]; index: number; place: string; faces: ReadonlyMap<string, PlayerLook>; saving: boolean;
  onIndex: (index: number) => void; onClose: () => void; onDownload: (item: GalleryItem) => void;
}) {
  const t = useTexts('gallery'); const dialog = useRef<HTMLDialogElement>(null); const strip = useRef<HTMLDivElement>(null);
  const item = items[index]!;
  useEffect(() => { const element = dialog.current; if (element && !element.open) element.showModal(); }, []);
  useEffect(() => { strip.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, [index]);
  const step = (by: number) => onIndex((index + by + items.length) % items.length);
  return <dialog ref={dialog} className="gg-light" aria-label={t(BY[item.kind as keyof typeof BY] ?? 'pictureByPlain', { name: item.by })}
    onCancel={event => { event.preventDefault(); onClose(); }}
    onKeyDown={event => { if (event.key === 'ArrowLeft' && items.length > 1) { event.preventDefault(); step(-1); } if (event.key === 'ArrowRight' && items.length > 1) { event.preventDefault(); step(1); } }}>
    <div className="gg-light-top">
      <GalleryFace item={item} faces={faces} size={32} />
      <span className="gg-light-who"><strong>{t(BY[item.kind as keyof typeof BY] ?? 'pictureByPlain', { name: item.by })}</strong><small>{t('lightPlace', { place, current: index + 1, total: items.length })}</small>
        {item.caption && <small className="gg-light-caption">“{item.caption}”</small>}
        {item.film && item.film.by.length > 0 && <small className="gg-light-caption">{say('drawnBy', { names: item.film.by.join(', ') })}</small>}</span>
      <button type="button" className="gg-light-download" disabled={saving} onClick={() => onDownload(item)}><Icon name="download" size={15} />{t('download')}</button>
      <button type="button" className="gg-light-round" aria-label={t('close')} onClick={onClose} autoFocus><Icon name="x" size={18} /></button>
    </div>
    <div className="gg-light-stage" data-popup-backdrop key={item.id}><GalleryMedia sessionId={sessionId} item={item} /></div>
    {items.length > 1 && <>
      <button type="button" className="gg-light-round gg-light-prev" aria-label={t('previous')} onClick={() => step(-1)}><Icon name="chevron-left" size={22} /></button>
      <button type="button" className="gg-light-round gg-light-next" aria-label={t('next')} onClick={() => step(1)}><Icon name="chevron-right" size={22} /></button>
      <div className="gg-light-strip" ref={strip} role="group" aria-label={place}>{items.map((other, at) =>
        <button key={other.id} type="button" className={`gg-light-thumb kind-${other.kind}`} aria-current={at === index} aria-label={t('openN', { current: at + 1, total: items.length })} onClick={() => onIndex(at)}>
          <GalleryMedia sessionId={sessionId} item={other} still /></button>)}</div>
    </>}
  </dialog>;
}
