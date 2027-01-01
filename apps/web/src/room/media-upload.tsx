import { useEffect, useRef, useState } from 'react';
import { Icon } from '../presentation/icons.js';
import { useTexts, type TextKeyOf } from '../i18n/texts.js';
import './media-upload.css';
import { seatHeaders } from './test-seat.js';
import { translate } from '../i18n/texts.js';
const x = (key: TextKeyOf<'room-extras'>, values?: Record<string, string | number>) => translate('room-extras', key, values);
import { UploadedAssetSchema, type MediaKind, type RoomReply } from '@party/contracts';

/** `durationMs`: a video's length, measured on this phone before sending (page 41: its result card stays that long). */
export interface UploadedMedia { assetId: string; mediaKind: MediaKind; durationMs?: number | undefined }

/** How long a video plays, read from the file on the phone; undefined when the browser cannot tell. */
function videoLength(blob: Blob): Promise<number | undefined> {
  return new Promise(resolve => {
    const url = URL.createObjectURL(blob); const video = document.createElement('video'); video.preload = 'metadata'; video.muted = true;
    const done = (value: number | undefined) => { clearTimeout(timer); URL.revokeObjectURL(url); video.removeAttribute('src'); resolve(value); };
    const timer = setTimeout(() => done(undefined), 4000);
    video.onloadedmetadata = () => done(Number.isFinite(video.duration) && video.duration > 0 ? Math.min(600_000, Math.max(1, Math.round(video.duration * 1000))) : undefined);
    video.onerror = () => done(undefined);
    video.src = url;
  });
}
export const assetUrl = (sessionId: string, assetId: string) => `/api/rooms/${sessionId}/assets/${assetId}`;
/** A vote tile's picture: the photo's small copy when its phone sent one (the server sends the full photo otherwise). */
export const tileUrl = (sessionId: string, assetId: string) => `${assetUrl(sessionId, assetId)}?size=small`;
const pickers: Record<MediaKind, string> = { image: 'image/png,image/jpeg,image/webp', gif: 'image/gif', video: 'video/mp4,video/webm,video/quicktime' };
const names: Record<MediaKind, string> = { image: 'a picture', gif: 'a GIF', video: 'a short video' };
const problems: Record<string, string> = {
  FILE_TOO_LARGE: 'uTooLarge', UNSUPPORTED_MEDIA: 'uType', RATE_LIMITED: 'uBusy', STORAGE_FULL: 'uFull', INVALID_STATE: 'uClosed', ALREADY_SUBMITTED: 'uSaved',
};

/**
 * Still photos are redrawn at a sensible size before upload. That keeps mobile
 * data and server storage small, and drops embedded details such as the
 * location a phone stores in a photo. GIFs and videos are sent unchanged.
 */
async function prepare(file: File): Promise<{ body: Blob; small?: Blob }> {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return { body: file };
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const drawn = async (side: number, quality: number) => {
      const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      return new Promise<Blob | null>(done => canvas.toBlob(done, 'image/jpeg', quality));
    };
    // The small copy for vote tiles (owner, 1 Jan 2027): a vote on 40 full photos moved about 110 MB through the home connection.
    const [blob, small] = await Promise.all([drawn(1600, 0.85), drawn(SMALL_SIDE, 0.75)]); bitmap.close();
    return { body: blob ?? file, ...(blob && small && small.size <= MAX_SMALL_BYTES ? { small } : {}) };
  } catch { return { body: file }; }
}
/** As the server's media.ts: SMALL_PICTURE_SIDE, MAX_SMALL_PICTURE_BYTES. */
const SMALL_SIDE = 480; const MAX_SMALL_BYTES = 96 * 1024;
/** Sends the small copy after the photo. Without it the tiles show the full photo, so a failure changes nothing for the player. */
function sendSmall(sessionId: string, assetId: string, small: Blob) {
  void fetch(`${assetUrl(sessionId, assetId)}/small`, { method: 'POST', body: small, credentials: 'same-origin', headers: { 'x-party-request': '1', 'content-type': 'image/jpeg', ...seatHeaders() } }).catch(() => undefined);
}
function send(sessionId: string, body: Blob, onProgress: (fraction: number) => void): Promise<UploadedMedia> {
  return new Promise((resolve, reject) => {
    // XMLHttpRequest reports upload progress; fetch cannot.
    const request = new XMLHttpRequest(); request.open('POST', `/api/rooms/${sessionId}/assets`); request.timeout = 115_000;
    request.setRequestHeader('x-party-request', '1'); request.setRequestHeader('content-type', body.type);
    for (const [name, value] of Object.entries(seatHeaders())) request.setRequestHeader(name, value);
    request.upload.onprogress = event => { if (event.lengthComputable) onProgress(event.loaded / event.total); };
    request.onerror = request.ontimeout = () => reject(new Error('NETWORK'));
    request.onload = () => {
      try {
        const reply = JSON.parse(request.responseText) as RoomReply<unknown>;
        if (reply.ok) resolve(UploadedAssetSchema.parse(reply.data)); else reject(new Error(reply.error?.code ?? 'UNSUPPORTED_MEDIA'));
      } catch { reject(new Error(request.status === 415 ? 'UNSUPPORTED_MEDIA' : 'NETWORK')); }
    };
    request.send(body);
  });
}

/** `tile`: shown small (a vote's tiles): a photo's small copy, when there is one. */
export function MediaView({ sessionId, media, label, tile = false }: { sessionId: string; media: UploadedMedia; label: string; tile?: boolean }) {
  const source = tile && media.mediaKind === 'image' ? tileUrl(sessionId, media.assetId) : assetUrl(sessionId, media.assetId);
  return media.mediaKind === 'video'
    ? <video className="media" src={source} controls playsInline preload="metadata" aria-label={label} />
    : <img className="media" src={source} alt={label} loading="lazy" />;
}

/**
 * The upload answer (boards QPhone_upload, QPhone_uploadSaved): the file in a card (its kind and size, Replace,
 * the progress along its foot), then Camera and Photos, and what each kind may weigh.
 */
export function MediaUpload({ sessionId, accept, value, onChange, replaceOnly = false }: { sessionId: string; accept: MediaKind[]; value: UploadedMedia | undefined; onChange: (media: UploadedMedia | undefined) => void;
  /** A sent upload (board QPhone_uploadSaved): only its card with Replace, which sends the new file at once. */
  replaceOnly?: boolean }) {
  const q = useTexts('question');
  const [progress, setProgress] = useState<number>(); const [error, setError] = useState(''); const photos = useRef<HTMLInputElement>(null); const camera = useRef<HTMLInputElement>(null);
  const [chosen, setChosen] = useState<{ url: string; kind: MediaKind; bytes: number }>();
  useEffect(() => () => { if (chosen) URL.revokeObjectURL(chosen.url); }, [chosen]);
  const choose = async (file: File | undefined) => {
    if (!file) return; setError(''); setProgress(0);
    const kind: MediaKind = file.type === 'image/gif' ? 'gif' : file.type.startsWith('video/') ? 'video' : 'image';
    const { body, small } = await prepare(file);
    setChosen({ url: URL.createObjectURL(body), kind, bytes: body.size });
    try {
      const [sent, length] = await Promise.all([send(sessionId, body, setProgress), kind === 'video' ? videoLength(body) : Promise.resolve(undefined)]);
      if (small) sendSmall(sessionId, sent.assetId, small);
      onChange(length ? { ...sent, durationMs: length } : sent);
    }
    catch (cause) { if (!replaceOnly) onChange(undefined); setChosen(undefined); setError(x((problems[cause instanceof Error ? cause.message : ''] ?? 'uFailed') as TextKeyOf<'room-extras'>)); }
    finally { setProgress(undefined); for (const input of [photos.current, camera.current]) if (input) input.value = ''; }
  };
  const wanted = accept.map(kind => names[kind]).join(accept.length > 2 ? ', ' : ' or ').replace(/, ([^,]*)$/, ' or $1');
  const types = accept.map(kind => pickers[kind]).join(',');
  const busy = progress !== undefined;
  const kind = chosen?.kind ?? value?.mediaKind;
  const limits = [accept.includes('image') && q('limitImage'), accept.includes('gif') && q('limitGif'), accept.includes('video') && q('limitVideo')].filter(Boolean).join(', ');
  if (replaceOnly) return <div className="media-upload is-sent">
    <div className="mu-card">
      {busy && chosen ? (chosen.kind === 'video' ? <video className="media" src={chosen.url} muted playsInline preload="metadata" aria-label={x('yourUpload')} /> : <img className="media" src={chosen.url} alt={x('yourUpload')} />)
        : value && <MediaView sessionId={sessionId} media={value} label={x('yourUpload')} />}
      {!busy && <label className="mu-replace">{q('replace')}<input ref={photos} className="visually-hidden" type="file" accept={types} onChange={event => { void choose(event.target.files?.[0]); }} /></label>}
      {busy && <span className="mu-progress" aria-hidden="true"><span style={{ width: `${Math.round((progress ?? 0) * 100)}%` }} /></span>}
    </div>
    <p className="mu-status" role="status">{busy ? x('uploadingN', { percent: Math.round((progress ?? 0) * 100) }) : ''}</p>
    {error && <p role="alert" className="error">{error}</p>}
  </div>;
  return <div className="media-upload">
    <p className="mu-hint">{wanted.charAt(0).toUpperCase() + wanted.slice(1)}.</p>
    {(chosen || value) && <div className="mu-card">
      {/* While it uploads: the file from this phone; once saved: the saved copy (what the room will see). */}
      {busy && chosen ? (chosen.kind === 'video' ? <video className="media" src={chosen.url} muted playsInline preload="metadata" aria-label={x('yourUpload')} /> : <img className="media" src={chosen.url} alt={x('yourUpload')} />)
        : value && <MediaView sessionId={sessionId} media={value} label={x('yourUpload')} />}
      {kind && <span className="mu-chip">{chosen ? q('sizeMb', { kind: q(kind === 'image' ? 'picture' : kind), size: (chosen.bytes / 1024 / 1024).toFixed(1) }) : q(kind === 'image' ? 'picture' : kind)}</span>}
      {!busy && <button type="button" className="mu-replace" onClick={() => photos.current?.click()}>{q('replace')}</button>}
      {busy && <span className="mu-progress" aria-hidden="true"><span style={{ width: `${Math.round((progress ?? 0) * 100)}%` }} /></span>}
    </div>}
    <p className="mu-status" role="status">{busy ? x('uploadingN', { percent: Math.round((progress ?? 0) * 100) }) : ''}</p>
    {error && <p role="alert" className="error">{error}</p>}
    <div className="mu-buttons">
      {(accept.includes('image') || accept.includes('video')) && <label className="mu-pick"><Icon name="camera" size={20} />{q('camera')}
        <input ref={camera} className="visually-hidden" type="file" capture="environment" accept={types} disabled={busy} onChange={event => { void choose(event.target.files?.[0]); }} /></label>}
      <label className="mu-pick"><Icon name="image" size={20} />{q('photos')}
        <input ref={photos} className="visually-hidden" type="file" aria-label={`Choose ${wanted}`} accept={types} disabled={busy} onChange={event => { void choose(event.target.files?.[0]); }} /></label>
    </div>
    <p className="mu-limits">{limits}.</p>
  </div>;
}
