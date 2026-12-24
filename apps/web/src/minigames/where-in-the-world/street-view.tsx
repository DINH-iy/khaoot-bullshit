import { useEffect, useRef, useState } from 'react';
import { GEO_STREET_TIMEOUT_MS, GOOGLE_STREET_VIEWS } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { Icon } from '../../presentation/icons.js';
import { compassStrip, type StreetLook } from './street-look.js';
import type { ShownStreet } from './people.js';

type Viewer = import('mapillary-js').Viewer;

/**
 * A street to look around in (page 45), with MapillaryJS (owner, 22 Dec 2026), loaded only when a street round plays.
 * `walk`: the arrows along the street (off: look around from one spot). `interactive`: drag and pinch (off on a shared
 * screen while only the host looks around: it follows `look`). `onLook`: where this viewer looks, for the screens.
 * A street that has not loaded in five seconds calls `onFail` (page 48, board 11: the phone shows the still photo).
 */
export function StreetView({ token, imageId, walk, interactive, look, onLook, onFail, onBearing, className }: {
  token: string; imageId: string; walk: boolean; interactive: boolean; look?: StreetLook | null | undefined; onLook?: ((look: Omit<StreetLook, 'stageRunId'>) => void) | undefined;
  onFail: () => void; onBearing?: (bearing: number) => void; className?: string;
}) {
  const box = useRef<HTMLDivElement>(null); const viewer = useRef<Viewer | null>(null);
  const report = useRef(onLook); report.current = onLook; const failed = useRef(onFail); failed.current = onFail;
  const facing = useRef(onBearing); facing.current = onBearing;
  useEffect(() => {
    const element = box.current; if (!element) return;
    let gone = false; let loaded = false;
    const timer = setTimeout(() => { if (!loaded && !gone) failed.current(); }, GEO_STREET_TIMEOUT_MS);
    void Promise.all([import('mapillary-js'), import('mapillary-js/dist/mapillary.css')]).then(([{ Viewer }]) => {
      if (gone) return;
      const made = new Viewer({ accessToken: token, container: element, imageId, trackResize: true,
        component: { cover: false, attribution: false, bearing: false, cache: true, direction: walk, sequence: false, zoom: false, keyboard: walk, pointer: interactive, popup: false, marker: false, tag: false, spatial: false, slider: false } });
      viewer.current = made;
      const tell = async () => {
        if (!report.current) return;
        const [center, zoom, pov, image] = await Promise.all([made.getCenter(), made.getZoom(), made.getPointOfView(), made.getImage()]);
        report.current({ imageId: image.id, x: center[0] ?? 0.5, y: center[1] ?? 0.5, zoom, bearing: pov.bearing });
      };
      made.on('load', () => { loaded = true; clearTimeout(timer); });
      made.on('image', () => { loaded = true; clearTimeout(timer); void tell().catch(() => undefined); });
      made.on('bearing', (event: { bearing: number }) => { facing.current?.(event.bearing); void tell().catch(() => undefined); });
    }).catch(() => { if (!gone) failed.current(); });
    return () => { gone = true; clearTimeout(timer); viewer.current?.remove(); viewer.current = null; };
  }, [token, imageId, walk, interactive]);
  // Following the host: the same picture, the same spot in it, the same zoom.
  useEffect(() => {
    const made = viewer.current; if (!made || !look) return;
    void made.getImage().then(image => image.id === look.imageId ? undefined : made.moveTo(look.imageId)).then(() => { made.setCenter([look.x, look.y]); made.setZoom(look.zoom); }).catch(() => undefined);
    facing.current?.(look.bearing);
  }, [look?.imageId, look?.x, look?.y, look?.zoom]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div ref={box} className={`geo-street${interactive ? '' : ' is-following'}${className ? ` ${className}` : ''}`} />;
}

type LookProps = { walk: boolean; interactive: boolean; look?: StreetLook | null | undefined; onLook?: ((look: Omit<StreetLook, 'stageRunId'>) => void) | undefined;
  onFail: () => void; onBearing?: (bearing: number) => void; className?: string };
/** The street of the place on show: Mapillary's viewer, or a Google street's four pictures (owner, 24 Dec 2026). */
export function Street({ street, token, stageRunId, ...props }: LookProps & { street: ShownStreet; token: string | null; stageRunId: string }) {
  if (street.kind === 'google') return <GoogleStreetView stageRunId={stageRunId} heading={street.heading} {...props} />;
  return token ? <StreetView token={token} imageId={street.id} {...props} /> : null;
}

/**
 * A Google street (Static Street View, owner 24 Dec 2026): four pictures from our server, the first facing the place,
 * then a quarter turn right each; swipe or the arrows turn. No walking (a picture has no road to follow). Each picture
 * is a paid load past Google's free ones, so the next ones load only once the first has.
 */
function GoogleStreetView({ stageRunId, heading, interactive, look, onLook, onFail, onBearing, className }: Omit<LookProps, 'walk'> & { stageRunId: string; heading: number }) {
  const g = useTexts('where-in-the-world');
  const [view, setView] = useState(0); const [ready, setReady] = useState(false);
  const failed = useRef(onFail); failed.current = onFail;
  const report = useRef(onLook); report.current = onLook; const facing = useRef(onBearing); facing.current = onBearing;
  const loaded = useRef(false); const start = useRef<number | null>(null);
  useEffect(() => { loaded.current = false; setView(0); setReady(false); const timer = setTimeout(() => { if (!loaded.current) failed.current(); }, GEO_STREET_TIMEOUT_MS); return () => clearTimeout(timer); }, [stageRunId]);
  const bearing = (heading + view * 90) % 360;
  useEffect(() => { facing.current?.(bearing); report.current?.({ imageId: `g${view}`, x: 0.5, y: 0.5, zoom: 0, bearing }); }, [view, bearing]);
  // Following the host: the same picture.
  useEffect(() => { const match = look?.imageId.match(/^g([0-3])$/); if (match) setView(Number(match[1])); }, [look?.imageId]);
  const turn = (step: number) => setView(current => (current + step + GOOGLE_STREET_VIEWS) % GOOGLE_STREET_VIEWS);
  const url = (index: number) => `/api/geo/street/${stageRunId}/${index}`;
  return <div className={`geo-street geo-street-google${interactive ? '' : ' is-following'}${className ? ` ${className}` : ''}`}
    onPointerDown={interactive ? event => { start.current = event.clientX; } : undefined}
    onPointerUp={interactive ? event => { const from = start.current; start.current = null; if (from === null) return; const moved = event.clientX - from; if (Math.abs(moved) > 40) turn(moved < 0 ? 1 : -1); } : undefined}>
    {Array.from({ length: GOOGLE_STREET_VIEWS }, (_, index) => (index === 0 || ready) && <img key={index} src={url(index)} alt="" draggable={false} hidden={index !== view}
      onLoad={index === 0 ? () => { loaded.current = true; setReady(true); } : undefined} onError={index === 0 ? () => failed.current() : undefined} />)}
    {interactive && <>
      <button type="button" className="geo-street-turn is-left" aria-label={g('streetTurnLeft')} title={g('streetTurnLeft')} onClick={() => turn(-1)}><Icon name="chevron-left" /></button>
      <button type="button" className="geo-street-turn is-right" aria-label={g('streetTurnRight')} title={g('streetTurnRight')} onClick={() => turn(1)}><Icon name="chevron-right" /></button>
    </>}
  </div>;
}

/** The compass strip on top of the street (boards 01–03). */
export function Compass({ bearing }: { bearing: number }) {
  const strip = compassStrip(bearing);
  return <p className="geo-compass" aria-hidden="true">{strip.map((point, index) => <span key={`${point}${index}`} className={index === 2 ? 'is-now' : undefined}>{point}</span>)}</p>;
}

/** Whether the street fell back to its still photo here: after a failed load, until Try again. */
export function useStreetFallback(stageRunId: string, onFailed?: (stageRunId: string) => void) {
  const [still, setStill] = useState(false); const [attempt, setAttempt] = useState(0);
  useEffect(() => { setStill(false); setAttempt(0); }, [stageRunId]);
  return { still, attempt, fail: () => { setStill(true); onFailed?.(stageRunId); }, retry: () => { setStill(false); setAttempt(value => value + 1); } };
}
