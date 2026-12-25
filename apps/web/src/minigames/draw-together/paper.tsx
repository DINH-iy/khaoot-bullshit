import { memo, useEffect, useMemo, useState, type ReactNode } from 'react';
import { DRAWING_SIZE, type Drawing, type DrawScene, type PaperPart, type Stroke } from '@party/contracts';
import { loadDrawing, Strokes } from '../../drawing/drawing-view.js';
import { useTexts } from '../../i18n/texts.js';
import { Icon } from '../../presentation/icons.js';

/** One picture of a moving drawing, and how many of them a scene plays before the next one comes. */
export const PICTURE_MS = 330; export const SCENE_PICTURES = 8;
export const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A part of the paper: whatever is drawn in it is cut off at its edges, thick lines too. Parts overlap a hair, so no line shows between them. */
export function PartBox({ part, children }: { part: PaperPart; children: ReactNode }) {
  const x = Math.max(0, part.x - 3); const y = Math.max(0, part.y - 3); const w = Math.min(1000, part.x + part.w + 3) - x; const h = Math.min(1000, part.y + part.h + 3) - y;
  return <svg x={x} y={y} width={w} height={h} viewBox={`${x} ${y} ${w} ${h}`} overflow="hidden">{children}</svg>;
}
export const PartStrokes = memo(function PartStrokes({ strokes }: { strokes: readonly Stroke[] }) { return <Strokes strokes={strokes} />; });

type PlayPart = PaperPart & { pictures: readonly Drawing[] };
export interface PlayScene { paper: number; parts: PlayPart[]; lines?: number | null | undefined }
/** The scenes with their stored pictures: each is fetched once (a drawing never changes), and shows as soon as it is there. */
export function useScenes(sessionId: string, scenes: readonly DrawScene[]): PlayScene[] {
  const key = scenes.flatMap(scene => scene.parts.flatMap(part => part.assets)).join(); const [all, setAll] = useState<ReadonlyMap<string, Drawing>>(new Map());
  useEffect(() => {
    let on = true; const timers: ReturnType<typeof setTimeout>[] = [];
    const load = (id: string, tries: number) => { loadDrawing(sessionId, id).then(drawing => { if (on) setAll(known => known.get(id) === drawing ? known : new Map(known).set(id, drawing)); },
      () => { if (on && tries < 4) timers.push(setTimeout(() => load(id, tries + 1), 500 * 2 ** tries)); }); };
    for (const id of key ? key.split(',') : []) load(id, 0);
    return () => { on = false; timers.forEach(clearTimeout); };
  }, [sessionId, key]);
  return useMemo(() => scenes.map(scene => ({ paper: scene.paper, lines: scene.lines, parts: scene.parts.map(({ assets, ...part }) => ({ ...part, pictures: assets.flatMap(id => all.get(id) ?? []) })) })), [scenes, all]);
}
const picturesIn = (scene: PlayScene | undefined) => Math.max(1, ...(scene?.parts.map(part => part.pictures.length) ?? [1]));
/** Whether anything moves: more than one scene, or a part with more than one picture. */
export const moves = (scenes: readonly PlayScene[]) => scenes.length > 1 || picturesIn(scenes[0]) > 1;

/** Every scene and picture once, for “next picture” when nothing may move by itself. */
const stills = (scenes: readonly PlayScene[]) => scenes.flatMap((scene, at) => Array.from({ length: picturesIn(scene) }, (_, picture) => ({ scene: at, picture })));

/**
 * Which scene and picture shows now. From `startedAt` (the server's moment) every screen shows the same one; without it
 * the film starts when it appears. With reduced motion it stands still until someone presses play or asks for the next.
 */
export function useFilm(scenes: readonly PlayScene[], startedAt?: string | null, offset = 0) {
  const moving = moves(scenes); const [playing, setPlaying] = useState(() => !calm()); const [tick, setTick] = useState(0); const [still, setStill] = useState(0);
  const [born] = useState(() => Date.now()); const start = startedAt ? Date.parse(startedAt) - offset : born;
  useEffect(() => {
    if (!moving || !playing) return; let timer: ReturnType<typeof setTimeout>;
    const next = () => { const at = Math.max(0, Date.now() - start); setTick(Math.floor(at / PICTURE_MS)); timer = setTimeout(next, PICTURE_MS - at % PICTURE_MS + 5); };
    next(); return () => clearTimeout(timer);
  }, [moving, playing, start]);
  const all = Math.max(1, scenes.length); const step = tick % (all * SCENE_PICTURES); const list = stills(scenes); const held = list[still % Math.max(1, list.length)] ?? { scene: 0, picture: 0 };
  const at = moving && playing ? { scene: Math.floor(step / SCENE_PICTURES), picture: step } : held;
  return { ...at, step, moving, playing, share: (step % SCENE_PICTURES + 1) / SCENE_PICTURES, start, calm: !playing, toggle: () => setPlaying(value => !value), next: () => { setPlaying(false); setStill(value => value + 1); } };
}
export type Film = ReturnType<typeof useFilm>;

/** The paper itself. All pictures are drawn once and shown or hidden, so an old phone only flips them. */
export function Paper({ scenes, film, label, className }: { scenes: readonly PlayScene[]; film: Pick<Film, 'scene' | 'picture'>; label: string; className?: string }) {
  return <svg className={`dt-paper${className ? ` ${className}` : ''}`} viewBox={`0 0 ${DRAWING_SIZE} ${DRAWING_SIZE}`} role="img" aria-label={label}>
    <rect width={DRAWING_SIZE} height={DRAWING_SIZE} fill="#ffffff" />
    {scenes.map((scene, at) => <g key={scene.paper} display={at === film.scene ? undefined : 'none'}>{scene.parts.map((part, index) => <PartBox key={index} part={part}>
      {part.pictures.map((picture, frame) => <g key={frame} display={film.picture % part.pictures.length === frame ? undefined : 'none'}><PartStrokes strokes={picture.strokes} /></g>)}</PartBox>)}</g>)}
  </svg>;
}
/** With reduced motion: play, and one picture on. Nothing when the drawing does not move anyway. */
export function FilmButtons({ film }: { film: Film }) {
  const d = useTexts('draw-together'); if (!film.moving || !calm()) return null;
  return <span className="dt-film-buttons">
    <button type="button" aria-label={d(film.playing ? 'stop' : 'play')} onClick={film.toggle}><Icon name={film.playing ? 'pause' : 'play'} size={20} /></button>
    <button type="button" aria-label={d('nextPicture')} onClick={film.next}><Icon name="skip-forward" size={20} /></button>
  </span>;
}
/** A drawing that plays: the paper with its film, everywhere but the shared screen's film strip. */
export function StillDrawing({ sessionId, scenes, label }: { sessionId: string; scenes: readonly DrawScene[]; label: string }) { return <Paper scenes={useScenes(sessionId, scenes)} film={{ scene: 0, picture: 0 }} label={label} />; }
export function PlayedDrawing({ sessionId, scenes, startedAt, offset, label, className }: { sessionId: string; scenes: readonly DrawScene[]; startedAt?: string | null | undefined; offset?: number; label: string; className?: string }) {
  const loaded = useScenes(sessionId, scenes); const film = useFilm(loaded, startedAt, offset);
  return <span className={`dt-film${className ? ` ${className}` : ''}`}><Paper scenes={loaded} film={film} label={label} /><FilmButtons film={film} /></span>;
}
