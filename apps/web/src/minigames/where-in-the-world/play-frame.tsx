import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { smoothShape } from './smooth-shape.js';
import './geo.css';
import './geo-play.css';
import { COUNTRIES, geoNoBorders, MinigameValueSchema, type CountryShape, type GeoPlayValue, type MinigameSettings, type RoomSnapshot } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { AnswerStatus } from '../../room/answer-status.js';
import { Icon } from '../../presentation/icons.js';
import { GameMap } from '../../maps/game-map.js';
import { loadMapShapes } from '../../maps/load-shapes.js';
import type { Result } from '../shared/countdown.js';
import type { MinigameLive } from '../shared/minigame-stage.js';
import { geoPlaceLine, playerPin } from './people.js';
import { useClueRoom } from './clue-room.js';
import { phoneGlobe, phoneGlobeZoom } from '../../while-playing/map-camera.js';

// The parts every phone of the other map games shares: what the server has, the map with the clue on top and the action
// at the bottom, and the locked-in row.
export type Stage = NonNullable<RoomSnapshot['view']['stage']>;
export type Send = (result: Result) => void;
export interface PlayProps { state: RoomSnapshot; stage: Stage; offset: number; disabled: boolean; canPlay: boolean; onResult: Send; live?: MinigameLive | undefined }

/** What the server has of this phone's answer, and whether the round takes taps now. */
export function usePlay({ state, stage, canPlay, disabled }: PlayProps) {
  const own = state.view.ownSubmission ? MinigameValueSchema.safeParse(state.view.ownSubmission.value).data : undefined;
  const join = stage.minigame?.geoJoin;
  return { own, geo: own?.geo as GeoPlayValue | undefined, sentOpen: own?.open === true, open: canPlay && stage.status === 'ACTIVE' && !disabled && join !== 'wait',
    settings: stage.minigame!.settings as Partial<MinigameSettings<'where-in-the-world'>>, me: playerPin(state, state.selfPlayerId) };
}

/** Our own country shapes (loaded once; borders only from our data, page 48). */
export function useShapes(): CountryShape[] | null {
  const [shapes, setShapes] = useState<CountryShape[] | null>(null);
  useEffect(() => { let current = true; void loadMapShapes().then(loaded => { if (current) setShapes(loaded.hi.shapes); }).catch(() => undefined); return () => { current = false; }; }, []);
  return shapes;
}
export const countryName = (code: string, language: string) => { const info = COUNTRIES.find(country => country.code === code); return info ? info.names[language as 'en'] ?? info.names.en : code; };
export const answerable = (code: string) => COUNTRIES.find(country => country.code === code)?.answer === true;

/** Where the whole world is shown from, on every phone and for every place. */
export const WORLD_AT = { lat: 22, lon: 10 };
/** The place of the map on the phone and the zoom that shows the whole globe from edge to edge; null until it is measured (before the first picture). */
export function useWorldZoom() {
  const box = useRef<HTMLDivElement>(null); const [zoom, setZoom] = useState<number | null>(null);
  useLayoutEffect(() => { if (box.current) setZoom(phoneGlobeZoom({ width: box.current.clientWidth || 390, height: box.current.clientHeight || 700 }, WORLD_AT.lat)); }, []);
  return [box, zoom] as const;
}
/** The question's size (the board's pixels): a long one smaller, never cut off. */
export const questionSize = (text: string) => ({ '--size': text.length <= 24 ? 36 : text.length <= 44 ? 32 : text.length <= 90 ? 25 : 20 }) as CSSProperties;

/** The phone's frame (canvas page 68): the map edge to edge, the question and its picture on it, the action at the bottom. `line` says something about this moment; `how` only for screen readers. */
export function PlayFrame({ stage, picture, question, under, line, how, hint, children, action, map }: { stage: Stage; picture?: ReactNode; question: string; /** Belongs to the question (Draw the border's two countries). */ under?: ReactNode; line?: string | null | undefined; how?: string | null | undefined; hint?: string | null | undefined; children?: ReactNode; action: ReactNode; map: Omit<React.ComponentProps<typeof GameMap>, 'view' | 'label' | 'children'> }) {
  const g = useTexts('where-in-the-world'); const place = geoPlaceLine(stage); const room = useClueRoom(); const box = useRef<HTMLDivElement>(null); const words = useRef<HTMLDivElement>(null); const [view, setView] = useState<ReturnType<typeof phoneGlobe> | null>(null);
  // Measured once, before the first picture: the globe goes under the question and its flag or outline, free of both.
  useLayoutEffect(() => { const element = box.current!; const { clientWidth: width, clientHeight: height } = element; const beside = width > height; setView(phoneGlobe({ width: width || 390, height: height || 700 }, WORLD_AT.lat, picture && !beside ? words.current!.offsetHeight : 0)); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const clue = <>{picture}
    <span className="geo-clue-text"><strong style={questionSize(question)}>{question}</strong>{under}{[place, line].map(text => text && <span key={text} className="geo-clue-line" style={{ '--chars': text.length } as CSSProperties}>{text}</span>)}{how && <span className="visually-hidden">{how}</span>}</span></>;
  // No borders (an extra challenge): only the coastlines while playing.
  const settings = stage.minigame?.settings as Partial<MinigameSettings<'where-in-the-world'>> | undefined;
  return <div ref={box} className="geo-phone geo-play">
    {!view && <div ref={words} className="geo-clue">{clue}</div>}
    {view && <GameMap view="globe" label={g('mapLabel')} pinSize={[34, 38]} initial={{ center: WORLD_AT, zoom: view.zoom }} {...(view.top ? { viewPadding: { top: view.top, right: 0, bottom: 0, left: 0 } } : {})} {...map}
      {...(geoNoBorders(settings?.play, settings?.map) ? { see: 'coast' as const } : {})}>
      <div ref={room} className="geo-clue">{clue}</div>
      {hint && <p className="geo-hint is-long" role="status"><Icon name="hand" />{hint}</p>}
      {children}
      <div className="geo-action">{action}</div>
    </GameMap>}
  </div>;
}

/** The clue's picture: the flag (tap to see it big), the country's outline in white, or the game's icon. */
export function ClueFlag({ src }: { src: string }) {
  const g = useTexts('where-in-the-world'); const [big, setBig] = useState(false);
  // The flag's address is the run's own (/api/geo/flags/<run>): it names no country; no alt text for the same reason.
  return <>
    <button type="button" className="geo-clue-picture geo-clue-flag" aria-label={g('seeFlag')} onClick={() => setBig(true)}><img src={src} alt="" /></button>
    {big && <button type="button" className="geo-picture-big" aria-label={g('closePicture')} onClick={() => setBig(false)}><img src={src} alt="" /></button>}
  </>;
}
export const ClueShape = ({ path }: { path: string }) => <span className="geo-clue-picture geo-clue-shape" aria-hidden="true"><svg viewBox="0 0 1000 1000"><path d={smoothShape(path)} /></svg></span>;

/** Locked in (step 10.9): a way back while the round runs, over page 53's answer row (who has locked in, the title and what is waited for read out). */
export function LockedSheet({ state, stage, title, text, change, onChange }: { state: RoomSnapshot; stage: Stage; title: string; text: string; change?: string | undefined; onChange?: (() => void) | undefined }) {
  return <div className="geo-locked">
    {change && onChange && <button type="button" className="geo-secondary" onClick={onChange}><Icon name="pencil" />{change}</button>}
    <AnswerStatus stage={stage} players={state.players} state={stage.status === 'CLOSED' ? 'locked' : 'in'} title={title} sub={text} />
  </div>;
}
export function useWaiting(stage: Stage) { const g = useTexts('where-in-the-world'); const waiting = Math.max(0, stage.eligibleCount - stage.submittedCount); return g(waiting ? 'waitingMore' : 'waitingNone', { place: '', count: waiting }).replace(/^ · /, ''); }
