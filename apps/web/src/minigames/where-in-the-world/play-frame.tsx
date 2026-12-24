import { useEffect, useState, type ReactNode } from 'react';
import './geo.css';
import { COUNTRIES, geoNoBorders, MinigameValueSchema, type CountryShape, type GeoPlayValue, type MinigameSettings, type RoomSnapshot } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { AnswerStatus } from '../../room/answer-status.js';
import { Icon, type IconName } from '../../presentation/icons.js';
import { GameMap, WORLD_ZOOM } from '../../maps/game-map.js';
import { loadMapShapes } from '../../maps/load-shapes.js';
import type { Result } from '../shared/countdown.js';
import type { MinigameLive } from '../shared/minigame-stage.js';
import { geoPlaceLine, playerPin } from './people.js';
import { useClueRoom } from './clue-room.js';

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

/** The phone's frame: the map edge to edge, the clue on top (its picture, question and line), the action at the bottom. */
export function PlayFrame({ stage, picture, question, line, hint, children, action, map }: { stage: Stage; picture: ReactNode; question: ReactNode; line?: string | null | undefined; hint?: string | null | undefined; children?: ReactNode; action: ReactNode; map: Omit<React.ComponentProps<typeof GameMap>, 'view' | 'label' | 'children'> }) {
  const g = useTexts('where-in-the-world'); const place = geoPlaceLine(stage); const room = useClueRoom();
  // No borders (an extra challenge): only the coastlines while playing.
  const settings = stage.minigame?.settings as Partial<MinigameSettings<'where-in-the-world'>> | undefined;
  return <div className="geo-phone">
    <GameMap view="globe" label={g('mapLabel')} pinSize={[34, 38]} initial={{ center: { lat: 22, lon: 10 }, zoom: WORLD_ZOOM.phone }} {...map}
      {...(geoNoBorders(settings?.play, settings?.map) ? { see: 'coast' as const } : {})}>
      <div ref={room} className="geo-clue">
        {picture}
        <span className="geo-clue-text"><strong>{question}</strong>{(line || place) && <span>{[place, line].filter(Boolean).join(' · ')}</span>}</span>
      </div>
      {hint && <p className="geo-hint is-long" role="status"><Icon name="hand" />{hint}</p>}
      {children}
      <div className="geo-action">{action}</div>
    </GameMap>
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
export const ClueShape = ({ path }: { path: string }) => <span className="geo-clue-picture geo-clue-shape" aria-hidden="true"><svg viewBox="0 0 1000 1000"><path d={path} /></svg></span>;
export const ClueIcon = ({ icon }: { icon: IconName }) => <span className="geo-clue-picture geo-clue-icon" aria-hidden="true"><Icon name={icon} /></span>;

/** Locked in (step 10.9): a way back while the round runs, over page 53's answer row (who has locked in, the title and what is waited for read out). */
export function LockedSheet({ state, stage, title, text, change, onChange }: { state: RoomSnapshot; stage: Stage; title: string; text: string; change?: string | undefined; onChange?: (() => void) | undefined }) {
  return <div className="geo-locked">
    {change && onChange && <button type="button" className="geo-secondary" onClick={onChange}><Icon name="pencil" />{change}</button>}
    <AnswerStatus stage={stage} players={state.players} state={stage.status === 'CLOSED' ? 'locked' : 'in'} title={title} sub={text} />
  </div>;
}
export function useWaiting(stage: Stage) { const g = useTexts('where-in-the-world'); const waiting = Math.max(0, stage.eligibleCount - stage.submittedCount); return g(waiting ? 'waitingMore' : 'waitingNone', { place: '', count: waiting }).replace(/^ · /, ''); }
