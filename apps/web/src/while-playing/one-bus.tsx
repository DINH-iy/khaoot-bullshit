import { BusViewSchema, type PlayingCard, type RoomSnapshot } from '@party/contracts';
import type { CSSProperties } from 'react';
import { HopFace, Pic, type Waiting } from '../before-results/parts.js';
import { translate } from '../i18n/texts.js';
import { cardName, rankText, SUIT } from '../minigames/bus/cards.js';
import type { Stage } from '../results/model.js';
import { at, f, u } from '../results/parts.js';
import { seat } from '../results/rounds/shared.js';
import { fieldPlaces, type Place } from './layout.js';
import { floorOf } from './parts.js';
import { membersOf, Tag, teamOf } from './team-parts.js';

// Drive the bus with one bus for everybody (canvas page 74): the four real cards large, and under them a field per side
// with who has chosen and what they drink so far. What they chose, the turned card tells.

type Side = NonNullable<NonNullable<Stage['minigame']>['steps']>['sides'][number];
const viewOf = (side: Side) => BusViewSchema.safeParse(side.view).data;
/** The cards everybody can see: a card turns when every side has guessed it. */
export const turnedCards = (stage: Stage): PlayingCard[] => (stage.minigame?.steps?.sides ?? []).reduce<PlayingCard[]>((most, side) => { const cards = viewOf(side)?.cards ?? []; return cards.length > most.length ? cards : most; }, []);

function BusCard({ card, now, scale }: { card: PlayingCard | undefined; now: boolean; scale: number }) {
  const size: CSSProperties = { width: u(200 * scale), height: u(262 * scale) };
  if (!card) return <span className={now ? 'be-sway' : undefined} style={{ opacity: now ? 1 : .4 }}><span className="be-back play-back" style={size} role="img" aria-label={cardName(undefined)}><b className="res-head" style={{ fontSize: f(110 * scale) }}>?</b></span></span>;
  return <span className={`play-card is-turned${card.suit === 'hearts' || card.suit === 'diamonds' ? ' is-red' : ''}`} style={{ ...size, fontSize: u(100 * scale) }} role="img" aria-label={cardName(card)}><b aria-hidden="true">{rankText(card.rank)}</b><b aria-hidden="true">{SUIT[card.suit]}</b></span>;
}
const Sips = ({ count, size }: { count: number; size: number }) => <span className="res-row-in play-sips" style={{ gap: u(size * .25), fontSize: f(size) }} role="img" aria-label={translate('bus-controls', count === 1 ? 'sip' : 'sips', { count })}><Pic name="beer" size={size * 1.2} color="var(--ac)" /><b aria-hidden="true">{count}</b></span>;

/** One side's field: its faces with a tick when they chose, its name and its sips; in a big room small and in rows. */
function Field({ who, place, sips, index }: { who: Waiting; place: Place; sips: number; index: number }) {
  const { x, y, width, height } = place; const { team } = who.entrant; const s = Math.min(1, height / 200 * 1.35, width / 420); const face = Math.min(96, height * .72, width * .3); const name = Math.max(17, 38 * s); const beer = Math.max(17, 32 * s);
  const people = team ? membersOf(who) : [who]; const words = team ? 57 * s + Math.min(200, who.entrant.name.length * name * .6) : 0; const room = width - 2 * 24 * s - words - beer * 2.6 - 60 * s; const holds = Math.max(1, Math.floor((room + 10) / (face + 8))); const shown = people.length > holds ? people.slice(0, Math.max(1, holds - 1)) : people;
  const row = <span className="res-row-in" style={{ gap: u(8), flex: 'none' }}>{shown.map((member, at) => <HopFace key={member.entrant.key} who={member} size={face} index={index + at} />)}{shown.length < people.length && <b className="res-value" style={{ fontSize: f(Math.max(16, face * .36)) }}>+{people.length - shown.length}</b>}</span>;
  return <div className="res-card res-row-in play-side-field" style={{ ...at(x, y, width, height), gap: u(24 * s), padding: `0 ${u(14 * s)}`, ...(team ? { background: `color-mix(in srgb, ${team.color} 24%, var(--s))` } : {}) }}>
    {team ? <><Tag who={who} tile={57 * s} name={name} width={width * .42} />{row}<Sips count={sips} size={beer} /></>
      : width < 300 ? <>{row}<span className="play-two" style={{ gap: u(2) }}><b className="res-cut" style={{ fontSize: f(name) }}>{who.entrant.name}</b><Sips count={sips} size={beer} /></span></> : <>{row}<b className="res-cut" style={{ fontSize: f(name) }}>{who.entrant.name}</b><Sips count={sips} size={beer} /></>}</div>;
}
export function OneBus({ state, stage, now }: { state: RoomSnapshot; stage: Stage; /** The card everybody guesses, from 0; 4 when the bus has arrived. */ now: number }) {
  const sides = stage.minigame?.steps?.sides ?? []; const cards = turnedCards(stage); const crowd = sides.length > 12; const scale = crowd ? .86 : 1; const top = crowd ? 484 : 560;
  const places = fieldPlaces(sides.length, top, floorOf(stage, 760), sides.length <= 4 ? 4 : sides.length <= 8 ? 4 : sides.length <= 12 ? 6 : 8, sides.length > 4 ? 14 : 24);
  return <><div className="res-faces" style={{ ...at(64, crowd ? 210 : 236, 1312, 262 * scale + 28), gap: u(40 * scale), flexWrap: 'nowrap' }}>{[0, 1, 2, 3].map(index => <BusCard key={index} card={cards[index]} now={index === now} scale={scale} />)}</div>
    {sides.map((side, index) => { const chose = !side.options?.length; const who = side.teamId ? teamOf(state, stage, side.teamId, side.voters, chose) : { entrant: seat(state, stage, { playerId: side.playerId }), out: false, done: chose };
      return <Field key={side.teamId ?? side.playerId} who={who} place={places[index]!} sips={viewOf(side)?.sips ?? 0} index={index} />; })}</>;
}
