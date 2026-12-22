import { useEffect, useId, useRef, useState } from 'react';
import { GeoPlaceHitSchema, type GeoLobbyPhotos, type GeoPlaceHit, type GeoPoint } from '@party/contracts';
import { z } from 'zod';
import { useTexts } from '../../i18n/texts.js';
import { Icon } from '../../presentation/icons.js';
import { roomApi } from '../../room/api.js';
import { seatHeaders } from '../../room/test-seat.js';
import { PlacesWorld, toWorld } from './places-world.js';
import './lobby-photos.css';

const HitsSchema = z.array(GeoPlaceHitSchema);
const UploadReplySchema = z.object({ ok: z.literal(true), data: z.object({ id: z.string().uuid(), located: z.boolean() }) });

/**
 * A game with a scene of players' photos (page 42): in the lobby each phone adds a few holiday photos. A photo with
 * a location is ready; one without asks its owner to drop a pin. Where each was taken stays on the server (the
 * phone only hears whether it has a place), and the photo's own location data is removed on upload.
 */
export function LobbyPhotos({ sessionId, photos }: { sessionId: string; photos: GeoLobbyPhotos }) {
  const g = useTexts('where-in-the-world');
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false); const [problem, setProblem] = useState<string | null>(null);
  const [pinFor, setPinFor] = useState<string | null>(null);
  const left = photos.max - photos.own.length;
  const base = `/api/rooms/${sessionId}/geo-photos`;

  const upload = async (files: File[]) => {
    setBusy(true); setProblem(null);
    try {
      for (const file of files.slice(0, Math.max(0, left))) {
        const response = await fetch(base, { method: 'POST', credentials: 'same-origin', headers: { 'x-party-request': '1', ...seatHeaders(), 'content-type': 'application/octet-stream' }, body: file });
        const reply = UploadReplySchema.safeParse(await response.json().catch(() => null));
        if (!reply.success) { setProblem(g('lpFailed')); break; }
        if (!reply.data.data.located) setPinFor(reply.data.data.id);
      }
    } catch { setProblem(g('lpFailed')); } finally { setBusy(false); }
  };
  const remove = async (id: string) => {
    setProblem(null);
    const response = await fetch(`${base}/${id}`, { method: 'DELETE', credentials: 'same-origin', headers: { 'x-party-request': '1', ...seatHeaders() } }).catch(() => null);
    if (!response?.ok) setProblem(g('lpFailed'));
  };
  const pin = async (id: string, at: GeoPoint, name: string | null) => {
    try { await roomApi(`${base}/${id}/pin`, { at, ...(name ? { name } : {}) }); setPinFor(null); } catch { setProblem(g('lpFailed')); }
  };
  const pinning = photos.own.find(photo => photo.id === pinFor);

  return <section className="lobby-photos" aria-labelledby="lobby-photos-heading">
    <div className="lobby-photos-head"><h3 id="lobby-photos-heading">{g('lpTitle')}</h3><span>{g('lpCount', { count: photos.own.length, max: photos.max })}</span></div>
    <p className="lobby-photos-text">{g('lpText')}</p>
    {photos.own.length > 0 && <ul className="lobby-photos-list">{photos.own.map((photo, index) => <li key={photo.id}>
      <img src={photo.url} alt={g('lpPhotoAlt', { number: index + 1 })} />
      <span className="lobby-photos-state" data-tone={photo.located ? 'ok' : 'warn'}>{photo.located ? g('lpReady') : g('lpNoLocation')}</span>
      {!photo.located && <button type="button" className="ui-press lobby-photos-pin" onClick={() => setPinFor(photo.id)}><Icon name="map-pin" size={14} />{g('plDropPin')}</button>}
      <button type="button" className="ui-press lobby-photos-remove" aria-label={g('lpRemove', { number: index + 1 })} title={g('lpRemove', { number: index + 1 })}
        onClick={() => void remove(photo.id)}><Icon name="trash-2" size={16} /></button>
    </li>)}</ul>}
    {left > 0 && <button type="button" className="ui-press lobby-photos-add" disabled={busy} onClick={() => input.current?.click()}>
      <Icon name="camera" size={18} />{g(busy ? 'plReading' : photos.own.length ? 'lpAddAnother' : 'lpAdd')}</button>}
    <input ref={input} type="file" accept="image/jpeg,image/png" multiple hidden onChange={event => { void upload([...event.currentTarget.files ?? []]); event.currentTarget.value = ''; }} />
    {problem && <p className="hint warn" role="status">{problem}</p>}
    <p className="lobby-photos-note"><Icon name="lock" size={12} />{g('lpPrivate')}</p>
    {pinning && <PinSheet sessionId={sessionId} url={pinning.url} onCancel={() => setPinFor(null)} onPlace={(at, name) => void pin(pinning.id, at, name)} />}
  </section>;
}

/** Drop a pin for a photo without a location: search our own places or tap the world. */
function PinSheet({ sessionId, url, onCancel, onPlace }: { sessionId: string; url: string; onCancel: () => void; onPlace: (at: GeoPoint, name: string | null) => void }) {
  const g = useTexts('where-in-the-world'); const id = useId(); const listId = useId(); const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { const element = dialog.current; element?.showModal(); return () => element?.close(); }, []);
  const [spot, setSpot] = useState<{ at: GeoPoint; name: string | null } | null>(null);
  const [query, setQuery] = useState(''); const [hits, setHits] = useState<GeoPlaceHit[] | null>(null); const [failed, setFailed] = useState(false);
  useEffect(() => {
    const words = query.trim(); if (words.length < 2) { setHits(null); return; }
    let stale = false;
    const timer = setTimeout(() => void roomApi<unknown>(`/api/rooms/${sessionId}/geo-places?q=${encodeURIComponent(words)}`)
      .then(data => { if (!stale) { setHits(HitsSchema.parse(data)); setFailed(false); } }).catch(() => { if (!stale) { setHits(null); setFailed(true); } }), 250);
    return () => { stale = true; clearTimeout(timer); };
  }, [query, sessionId]);
  const box: [number, number] = [340, 240]; const width = spot ? 2400 : 360;
  const p = toWorld(spot?.at ?? { lat: 30, lon: 10 });
  return <dialog ref={dialog} className="lobby-pin" aria-labelledby={id} onCancel={event => { event.preventDefault(); onCancel(); }}>
    <header><img src={url} alt="" /><span><h2 id={id}>{g('lpPinTitle')}</h2><small>{g('lpPinText')}</small></span></header>
    <div className="lobby-pin-search">
      <label><Icon name="search" size={16} /><span className="visually-hidden">{g('lpSearch')}</span>
        <input type="search" value={query} placeholder={g('lpSearch')} autoComplete="off" role="combobox" aria-expanded={Boolean(hits?.length)} aria-controls={listId}
          onChange={event => setQuery(event.currentTarget.value)} /></label>
      {hits && hits.length > 0 && <ul id={listId} role="listbox" aria-label={g('lpSearch')}>{hits.map(hit => <li key={hit.id} role="option" aria-selected={false}>
        <button type="button" onClick={() => { setSpot({ at: hit.at, name: [hit.name, hit.kind === 'country' ? '' : hit.country].filter(Boolean).join(', ') }); setQuery(''); setHits(null); }}>
          <strong>{hit.name}</strong><span>{[hit.region, hit.country].filter(Boolean).join(', ')}</span></button></li>)}</ul>}
      {(hits?.length === 0 || failed) && <p className="hint" role="status">{g(failed ? 'edSearchFailed' : 'edNoPlaces')}</p>}
    </div>
    <div className="lobby-pin-map">
      <PlacesWorld width={width} box={box} offset={[box[0] / 2 - p.x * width, box[1] / 2 - p.y * width]} onTap={at => setSpot({ at, name: null })}>
        {place => spot && <span className="places-pin-mark" style={place(spot.at)}><Icon name="map-pin" size={30} />{spot.name && <b>{spot.name}</b>}</span>}
      </PlacesWorld>
    </div>
    <footer><button type="button" className="ui-press lobby-pin-cancel" onClick={onCancel}>{g('plCancel')}</button>
      <button type="button" className="ui-press lobby-pin-use" disabled={!spot} onClick={() => spot && onPlace(spot.at, spot.name)}>{g('plUsePlace')}</button></footer>
  </dialog>;
}
