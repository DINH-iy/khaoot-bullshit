import { useMemo, useRef, type CSSProperties } from 'react';
import { geoAnswerName, measurePin, type GeoAnswer, type GeoPoint, type MinigameSettings, type RoomSnapshot } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { useLanguage } from '../../i18n/language.js';
import { asGameLanguage } from '../../i18n/game-language.js';
import { useStyleColours } from '../../presentation/read-hex.js';
import type { Answer, Stage } from '../../results/model.js';
import type { Spot } from '../../results/map/map-fit.js';
import { PhoneMapResult, PHONE_FLAG, PHONE_PIN } from '../../results/map/phone-map.js';
import { mainland } from '../../while-playing/map-camera.js';
import { formatCount } from './count.js';
import { geoKm, playerPin } from './people.js';
import { nearNumber, numberTitle } from './reveal-words.js';

/** A pin on a phone's result, as large as its face needs. */
const PIN_AIM = 68;

/**
 * The phone's result of Where in the world, Street view, Which way and Where and how many (canvas page 74): the place on
 * your own map with your pin and your line to it, and one card with your medal, your points and how far off you were.
 * `place`: your place this round (your team's in a team round).
 */
export function GeoPhoneResult({ state, stage, answer, awardMilli, place, label }: { state: RoomSnapshot; stage: Stage; answer: Answer; awardMilli: string | undefined; place: number | null; label: string }) {
  const g = useTexts('where-in-the-world'); const language = asGameLanguage(useLanguage()) ?? 'en'; const root = useRef<HTMLDivElement>(null); const colours = useStyleColours(root);
  const target = answer.geoAnswer as GeoAnswer | undefined; const settings = (stage.minigame?.settings ?? {}) as Partial<MinigameSettings<'where-in-the-world'>>; const inside = settings.inside !== false;
  const own = answer.entries.find(entry => entry.playerId === state.selfPlayerId); const pin = own?.pin ?? null; const me = playerPin(state, state.selfPlayerId);
  const measured = useMemo(() => pin && target ? measurePin(target, pin, inside) : null, [pin, target, inside]); const area = target && target.kind !== 'spot' && inside ? target.outline : null; const start = settings.play === 'compass' ? settings.start ?? null : null;
  const count = settings.count && answer.geoNumber && stage.minigame?.geoCount ? { ...settings.count, real: answer.geoNumber.value, scale: stage.minigame.geoCount.scale } : null; const said = own?.geo?.number;
  if (!target) return null;
  const size = start ? PIN_AIM : PHONE_PIN; const flag = start ? 50 : PHONE_FLAG; const name = geoAnswerName(target, language); const bounds = area ? mainland(area) : null; const spot = (at: Spot['at'], around: number): Spot => ({ at, up: around, down: around, side: around });
  const keep = [spot(target.at, flag / 2 + 8), ...(bounds ? [spot({ lat: bounds.south, lon: bounds.west }, 10), spot({ lat: bounds.north, lon: bounds.east }, 10)] : []), ...(start ? [spot(start.at, 18)] : [])];
  const off = own?.value ?? 0; const distance = geoKm(off);
  const fact = !pin ? g('noPinTitle') : count && said !== undefined && nearNumber(said, count.real, count.scale) ? g('soClose') : measured?.inside || off === 0 ? g('spotOn') : g(start ? 'kmOff' : 'away', { distance });
  return <div ref={root} className="pm-root" style={{ '--pm-flag': `${flag}px` } as CSSProperties}>
    <PhoneMapResult state={state} stage={stage} label={label} title={count ? numberTitle(count, count.real, count.scale, language) : name ? g('hereIs', { name }) : g('hereItIs')} place={place} earned={BigInt(awardMilli ?? 0)} fact={fact}
      said={count && said !== undefined ? <><span>{g('youSaid')}</span><b>{formatCount(said, count.scale, count.ask, language)}</b></> : undefined}
      spots={{ keep, ...(bounds ? { area: [{ lat: bounds.south, lon: bounds.west }, { lat: bounds.north, lon: bounds.east }] as [GeoPoint, GeoPoint] } : {}), others: pin ? [{ at: pin, up: size * 1.207 + 2, down: 5, side: size / 2 }] : [], // Your pin stays near the flag, with enough land around both to see where on earth it is.
        closest: area ? .08 : start ? 1.6 : measured ? Math.max(1.6, measured.km / 130) : 5 }}
      map={{ view: settings.view === 'flat' || start ? 'flat' : 'globe', label: g('screenMapLabel'), pinSize: [size, size], names: false,
        flag: { at: target.at, scale: 1 }, marks: area ? [{ id: 'answer', outline: area, color: colours.accent, fill: .55, line: 2 }] : [],
        pins: pin ? [{ id: 'own', at: pin, color: me.color, label: me.label, look: me.look }] : [],
        paths: [...(pin && start ? [{ id: 'own', from: start.at, to: pin, color: colours.text, progress: 1, opacity: 1, arrow: true, plain: true, width: 6 }] : pin && measured && !measured.inside ? [{ id: 'own', from: pin, to: measured.to, color: colours.accent, progress: 1, opacity: 1, plain: true, width: 8 }] : []),
          ...(start ? [{ id: 'real', from: start.at, to: target.at, color: colours.accent, progress: 1, opacity: 1, arrow: true, plain: true, width: 10 },
            // Where both start: a dot.
            { id: 'start', from: start.at, to: { lat: start.at.lat + .01, lon: start.at.lon }, color: colours.text, progress: 1, opacity: 1, arrow: true, plain: true, width: 24 }] : [])] }} />
  </div>;
}
