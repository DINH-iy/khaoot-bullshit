import { useEffect, useRef, useState } from 'react';
import { GEO_STREET_TIMEOUT_MS } from '@party/contracts';
import { compassStrip, type StreetLook } from './street-look.js';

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
