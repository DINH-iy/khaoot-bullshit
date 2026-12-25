import { BusViewSchema, clapBeatAt, clapBeats, DOT_HEIGHT, DOT_RADIUS, DOT_WIDTH, type MinigameKey, type MinigameSettings, type RoomSnapshot } from '@party/contracts';
import type { CSSProperties, ReactNode } from 'react';
import { GAME_PICTURES } from '../before-results/games.js';
import { columnsOf } from '../before-results/layout.js';
import { Asks, Card, Hop, HopFace, Members, People, Pic, TeamTile, Tick, type Box, type Waiting } from '../before-results/parts.js';
import { HowPicture } from '../how-it-works/picture.js';
import { translate } from '../i18n/texts.js';
import { useServerNow } from '../minigames/shared/clock.js';
import { useText } from '../presentation/look.js';
import { decimal } from '../results/words.js';
import { at, f, Face, u } from '../results/parts.js';
import { seat } from '../results/rounds/shared.js';
import type { Stage } from '../results/model.js';
import { Middle } from './parts.js';
import { undercoverOf } from './status.js';
import { playText as t } from './words.js';

// What stands big in the middle while a minigame is played (canvas page 64). It moves as an example of what to do: it never
// stops at the right place and never shows what somebody made or how far they are.

export interface PlayProps { state: RoomSnapshot; stage: Stage; people: readonly Waiting[]; offset: number;
  /** GO, from the snapshot or sooner from the live signal. */ goAt: string | null; /** The taps of a tap race so far. */ taps: readonly { playerId: string; count: number }[] }
export interface GamePlay {
  /** The short instruction over it; none where the big thing says it all. */ title: string | null; size?: number;
  /** The big thing. */ middle: ReactNode; /** Where everybody stands under it; null: the big thing has them itself. */ people: { box: Box; face: number; gap?: number; name?: number } | null;
}
type Playable = Exclude<MinigameKey, 'where-in-the-world' | 'draw-together'>;
const settingsOf = <K extends MinigameKey>(stage: Stage) => (stage.minigame?.settings ?? {}) as Partial<MinigameSettings<K>>;
/** More players than this stand in rows, under a smaller picture. */
export const FEW = 12;
const LOW = { box: [64, 540, 1312, 224] as Box, face: 130 }; const LOWER = { box: [64, 556, 1312, 208] as Box, face: 124 }; const DOORS = { box: [64, 546, 1312, 216] as Box, face: 124 }; const SIDES = { box: [64, 532, 1312, 224] as Box, face: 130 };

/* ── Reaction duel: wait, and GO! at the moment the phones get it ── */
function Reaction({ stage, offset, goAt }: PlayProps) {
  const text = useText(); const now = useServerNow(offset, stage.status === 'ACTIVE'); const go = goAt !== null && now >= Date.parse(goAt); const size = go ? 420 : 380;
  return <Middle box={[480, 96, 480, 440]}><span className={`play-light${go ? ' is-go' : ''}`} style={{ width: u(size), height: u(size), boxShadow: `inset 0 ${u(size * -.05)} 0 rgb(0 0 0 / .14)` }}><i className="play-ring" style={{ borderWidth: u(10) }} />
    <b className="res-head" data-fit="light" style={{ maxWidth: u(size - 40), fontSize: f(go ? 113 : 103) }} role="status">{text(go ? 'minigame.go' : 'minigame.wait')}</b></span></Middle>;
}

/* ── Clap the beat: the beats themselves, each lit while it is on (every phone claps to the same ones) ── */
function Clap({ stage, offset }: PlayProps) {
  const start = Date.parse(stage.minigame?.startsAt ?? ''); const beats = clapBeats(settingsOf<'clap-beat'>(stage).pace, Number.isNaN(start) ? 0 : start); const now = useServerNow(offset, stage.status === 'ACTIVE');
  const on = Number.isNaN(start) ? -1 : clapBeatAt(now - start, beats); const count = beats.at.length; const s = Math.min(1, 1300 / (count * 196 - 46));
  return <div className="res-faces" style={{ ...at(64, 220, 1312, 280), gap: u(46 * s) }}>{beats.at.map((_, index) => <i key={index} className={`play-beat${index === on ? ' is-on' : ''}`} style={{ width: u(150 * s), height: u(150 * s), '--line': u(10 * s) } as CSSProperties} />)}</div>;
}

/* ── Tap race: everybody's taps together, or per team; who is ahead of whom stays for the result ── */
const Hand = ({ size, index = 0 }: { size: number; index?: number }) => <span className="play-hand" style={{ width: u(size), height: u(size), boxShadow: `inset 0 ${u(size * -.07)} 0 rgb(0 0 0 / .18)`, '--w': `${-index * .2}s` } as CSSProperties}><Pic name="pointer" size={size / 2} /></span>;
const Number_ = ({ value, size }: { value: number; size: number }) => <b className="res-head play-number" style={{ fontSize: f(value > 9999 ? size * .8 : size) }}>{value}</b>;
function Taps({ people, taps }: PlayProps) {
  const sum = (ids?: readonly string[]) => taps.reduce((total, tap) => total + (!ids || ids.includes(tap.playerId) ? tap.count : 0), 0);
  if (!people[0]?.entrant.team) return <><Middle box={[160, 120, 480, 400]}><Hand size={380} /></Middle><div className="res-column" style={{ ...at(700, 150, 640, 340), alignItems: 'flex-start', gap: u(4) }}><Number_ value={sum()} size={250} /><span style={{ color: 'var(--m)', fontSize: f(40), fontWeight: 600 }}>{t('tapsTogether')}</span></div></>;
  const rows = people.length > 3 ? 2 : 1; const across = Math.ceil(people.length / rows); const width = (1312 - 32 * (across - 1)) / across; const height = (630 - 24 * (rows - 1)) / rows; const s = Math.min(1, height / 630, width / 640) * (rows > 1 ? 1.12 : 1);
  return <>{people.map((who, index) => { const { team } = who.entrant; return <div key={who.entrant.key} className="res-card res-column" style={{ ...at(64 + index % across * (width + 32), 120 + Math.floor(index / across) * (height + 24), width, height), background: `color-mix(in srgb, ${team!.color} 30%, var(--s))` }}>
    <Hand size={230 * s} index={index} /><Number_ value={sum(team!.members.map(member => member.id))} size={150 * s} />
    <span className="res-row-in" style={{ gap: u(18 * s), marginTop: u(16 * s), maxWidth: '94%' }}><Members who={who} size={(across > 2 ? 90 : 110) * s} gap={(across > 2 ? 10 : 18) * s} index={index} most={3} /><span className="res-row-in" style={{ gap: u(12 * s) }}><TeamTile who={who} size={60 * s} /><b className="res-cut" style={{ fontSize: f(40 * s) }}>{who.entrant.name}</b></span></span></div>; })}</>;
}

/* ── The drawings of How it works, for a game that is a small world of its own ── */
const Drawn = ({ of }: { of: 'speed-run' | 'brick-rally' }) => <div className="ht play-drawn" style={at(430, 186, 580, 348)}><span style={{ display: 'block', width: u(580), height: u(435), marginTop: u(-43.5) }}><HowPicture of={of} picture={of === 'brick-rally' ? 2 : 1} /></span></div>;

const ClockFace = () => <Middle box={[520, 186, 400, 350]}><span className="be-card"><svg viewBox="-160 -160 320 320" aria-hidden="true" className="play-clockface" style={{ width: u(330), height: u(330) }}>
  {Array.from({ length: 60 }, (_, index) => <path key={index} d={index % 5 ? 'M0 -128V-112' : 'M0 -128V-100'} transform={`rotate(${index * 6})`} style={{ strokeOpacity: index % 5 ? .35 : .9, strokeWidth: index % 5 ? 4 : 8 }} />)}<circle r="146" style={{ strokeWidth: 10 }} /></svg><Asks size={170} /></span></Middle>;
const Circle = () => <Middle box={[540, 180, 360, 360]}><svg viewBox="0 0 200 200" aria-hidden="true" className="play-clockface" style={{ width: u(360), height: u(360) }}><circle cx="100" cy="100" r="68" style={{ strokeOpacity: .2, strokeWidth: 5, strokeDasharray: '2 13' }} />
  <circle className="play-scribble" pathLength="100" cx="100" cy="100" r="68" style={{ stroke: 'var(--ac)', strokeWidth: 8 }} /></svg></Middle>;
/** Count the dots: the dots themselves while they can be seen, then a closed card. */
function Dots({ stage, offset }: PlayProps) {
  const { dots } = stage.minigame!; const now = useServerNow(offset, stage.status === 'ACTIVE'); const seen = Boolean(dots?.pattern && now < Date.parse(dots.guessAt)); const y = 320 / DOT_HEIGHT; const x = 1200 / DOT_WIDTH;
  return <Card box={[120, 200, 1200, 320]} className="is-won res-column">{seen ? <svg viewBox="0 0 1200 320" width="100%" height="100%" role="img" aria-label={translate('controls', 'dotPattern')}>{dots!.pattern!.map(([left, top], index) => <circle key={`${left}:${top}`} cx={left * x} cy={top * y} r={Math.min(15, DOT_RADIUS * y * 1.3)} style={{ fill: index % 2 ? 'var(--ac)' : 'var(--t)' }} />)}</svg> : <Asks size={170} />}</Card>;
}

/* ── Drive the bus: the card everybody is at, or the first one somebody still has to guess ── */
const busStep = (stage: Stage) => { const sides = stage.minigame?.steps?.sides ?? []; const busy = sides.filter(side => side.options?.length); return Math.min(3, ...(busy.length ? busy : sides).map(side => busy.length ? side.step : BusViewSchema.safeParse(side.view).data?.cards.length ?? 0)); };
const Bus = ({ stage }: PlayProps) => { const now = busStep(stage); return <div className="res-faces" style={{ ...at(64, 220, 1312, 290), gap: u(40) }}>{[0, 1, 2, 3].map(index => <span key={index} className={index === now ? 'be-sway' : undefined} style={{ opacity: index === now ? 1 : .4 }}>
  <span className="be-back play-back" style={{ width: u(190), height: u(250) }}><b className="res-head" style={{ fontSize: f(110) }}>?</b></span></span>)}</div>; };

/* ── Pass the pencil: a sheet per team and who draws now; what they draw is for later ── */
function Relay({ stage, people, offset }: PlayProps) {
  const now = useServerNow(offset, stage.status === 'ACTIVE'); const relay = stage.minigame?.relay; const turnMs = (settingsOf<'relay-drawing'>(stage).secondsPerTurn ?? 15) * 1000; const turn = Math.max(0, Math.floor((now - Date.parse(stage.minigame?.startsAt ?? new Date(now).toISOString())) / turnMs));
  const fit = columnsOf(people.length, 620, 660); const s = fit.scale;
  return <>{people.map((who, index) => { const drawers = relay?.teams.find(team => team.teamId === who.entrant.key)?.drawers ?? []; const drawer = drawers.length ? drawers[turn % drawers.length] : null; const { members, color } = who.entrant.team!; const name = members.find(member => member.id === drawer)?.name ?? ''; const shown = members.length > 5 ? [...members].sort((a, b) => Number(b.id === drawer) - Number(a.id === drawer)).slice(0, 4) : members;
    return <div key={who.entrant.key}><div className="res-column" style={{ ...at(fit.lefts[index]!, 196, fit.width, 430), justifyContent: 'flex-start' }}><span className="be-canvas" style={{ width: u(600 * s), height: u(330 * s), background: color }}><span className="play-slide"><Pic name="pencil" size={130 * s} /></span></span>
      <span className="res-row-in" style={{ maxWidth: '100%', gap: u(18 * s), marginTop: u(20), flexWrap: s < .6 ? 'wrap' : 'nowrap', justifyContent: 'center' }}><span className="res-row-in" style={{ gap: u(12 * s) }}><TeamTile who={who} size={60 * Math.max(.6, s)} /><b className="res-cut" style={{ fontSize: f(40 * Math.max(.6, s)) }}>{who.entrant.name}</b></span>{name && <b className="res-cut" style={{ color: 'var(--m)', fontSize: f(32 * Math.max(.65, s)), fontWeight: 600 }}>{t('draws', { name })}</b>}</span></div>
      <div className="res-faces" style={{ ...at(fit.lefts[index]!, Math.min(640, 320 + 330 * s), fit.width, 120), gap: u(26 * s) }}>{shown.map(member => { const face = <Face entrant={{ person: member, team: null }} size={104 * Math.max(.5, s)} />; return member.id === drawer ? <Hop key={member.id} index={index}>{face}</Hop> : <span key={member.id}>{face}</span>; })}{shown.length < members.length && <b className="res-value" style={{ fontSize: f(34 * s) }}>+{members.length - shown.length}</b>}</div></div>; })}</>;
}

/* ── Undercover: whose turn it is, big, and everybody under it ── */
function Undercover({ state, stage }: PlayProps) {
  const view = undercoverOf(stage); if (!view) return null; const id = view.phase === 'guess' ? view.guesserId : view.phase === 'clues' ? view.speakerId : null; const out = new Set(view.out.map(entry => entry.playerId)); const players = view.order.filter(player => state.players.some(entry => entry.id === player));
  if (!id) return <People people={players.map(player => ({ entrant: seat(state, stage, { playerId: player }), out: out.has(player), done: view.voters.includes(player) }))} box={[64, 230, 1312, 440]} face={210} gap={70} name={34} />;
  const who = seat(state, stage, { playerId: id }); const spoken = view.phase === 'clues' ? players.slice(0, players.indexOf(id)) : []; const size = Math.min(104, (1312 + 60) / players.length - 20); const gap = Math.min(60, players.length > 1 ? (1312 - size * players.length) / (players.length - 1) : 60);
  return <><div className="res-column" style={{ ...at(420, 190, 600, 370), justifyContent: 'flex-start' }}><HopFace who={{ entrant: who, out: false }} size={270} index={0} /><b className="res-head" data-fit="turn" style={{ maxWidth: '100%', marginTop: u(10), fontSize: f(48) }}>{t(view.phase === 'guess' ? 'guessWord' : 'turn', { name: who.name })}</b></div>
    {players.length > FEW ? <People people={players.filter(player => player !== id).map(player => ({ entrant: seat(state, stage, { playerId: player }), out: out.has(player), done: spoken.includes(player) && !out.has(player) }))} box={[64, 580, 1312, 190]} face={76} gap={24} name={16} />
    : <div className="res-faces" style={{ ...at(64, 590, 1312, 170), gap: u(gap), flexWrap: 'nowrap' }}>{players.map((player, index) => { const entrant = seat(state, stage, { playerId: player }); return <span key={player} className="res-column" style={{ width: u(size), opacity: player === id ? .25 : 1 }}>
      {spoken.includes(player) && !out.has(player) ? <span className="res-person-face"><Face entrant={entrant} size={size} /><Tick size={size} /></span> : <HopFace who={{ entrant, out: out.has(player) }} size={size} index={index} />}
      {size >= 60 && <b className={`res-cut${out.has(player) ? ' res-value' : ''}`} style={{ maxWidth: u(size + gap - 6), marginTop: u(8), fontSize: f(24 * Math.max(.7, size / 104)), lineHeight: 1.15 }}>{entrant.name}</b>}</span>; })}</div>}</>;
}

/** The pictures the moment before the results has too, without anybody in them: they stand under it here. */
const pictured = (game: Playable) => ({ stage }: PlayProps) => { const Picture = GAME_PICTURES[game]; return <Picture stage={stage} people={[]} />; };
const Cut = pictured('cut-the-line'); const Angle = pictured('match-the-angle'); const Graph = pictured('draw-the-graph'); const Doors = pictured('lucky-doors'); const Majority = pictured('majority'); const Roulette = pictured('red-or-black-roulette'); const Hangman = pictured('hangman');
function Coin(props: PlayProps) { const Sides = pictured('heads-or-tails'); return Sides(props); }

/** What a minigame shows while it is played. `own`: the maker's own question, where the game cannot do without it. */
export function gamePlay(props: PlayProps, own: string): GamePlay | null {
  const { stage } = props; const { minigame } = stage; const game = minigame?.game as Playable; const step = () => translate('bus-controls', (['roundOne', 'roundTwo', 'roundThree', 'roundFour'] as const)[Math.max(0, busStep(stage))]!);
  switch (game) {
    case 'reaction': return { title: null, middle: <Reaction {...props} />, people: LOW };
    case 'clap-beat': return { title: t('clap'), middle: <Clap {...props} />, people: LOW };
    case 'tap-race': return { title: null, middle: <Taps {...props} />, people: props.people[0]?.entrant.team ? null : LOW };
    case 'speed-run': return { title: t('speed'), middle: <Drawn of={game} />, people: LOWER };
    case 'brick-rally': return { title: t('brick'), middle: <Drawn of={game} />, people: LOWER };
    case 'stop-clock': return { title: t('clock', { seconds: decimal((settingsOf<'stop-clock'>(stage).targetMs ?? 10_000) / 1000, 0, 2) }), middle: <ClockFace />, people: LOWER };
    case 'lucky-doors': return { title: t('doors'), middle: <Doors {...props} />, people: DOORS };
    case 'perfect-circle': return { title: t('circle'), middle: <Circle />, people: LOWER };
    case 'cut-the-line': return { title: t('cut', { percent: decimal(minigame?.cutTarget ?? 50, 0, 1) }), middle: <Cut {...props} />, people: { box: [64, 500, 1312, 250], face: 170, gap: 84 } };
    case 'match-the-angle': return { title: t('angle', { degrees: decimal(minigame?.angleTarget ?? 45, 0, 1) }), middle: <Angle {...props} />, people: DOORS };
    case 'count-the-dots': return { title: minigame?.dots?.pattern ? t('dots') : t('dotsGuess'), middle: <Dots {...props} />, people: LOWER };
    case 'draw-the-graph': return { title: own || t('graph'), middle: <Graph {...props} />, people: LOW };
    case 'heads-or-tails': return { title: t('coin'), middle: <Coin {...props} />, people: SIDES };
    case 'red-or-black-roulette': return { title: t('roulette'), middle: <Roulette {...props} />, people: { box: [760, 214, 600, 520], face: 160, name: 30 } };
    case 'relay-drawing': return props.people[0]?.entrant.team && !minigameVotes(stage, props.offset) ? { title: own || t('relay'), size: 68, middle: <Relay {...props} />, people: null } : null;
    case 'bus': return { title: step(), middle: <Bus {...props} />, people: DOORS };
    case 'majority': return { title: t('majority'), middle: <Majority {...props} />, people: SIDES };
    case 'hangman': return { title: t('hangman'), middle: <Hangman {...props} />, people: { box: [64, 500, 1312, 250], face: 150 } };
    case 'undercover': { const view = undercoverOf(stage); return view && !view.tooFew && view.phase !== 'done' ? { title: t(view.phase === 'vote' ? 'voteOut' : 'undercover'), middle: <Undercover {...props} />, people: null } : null; }
    default: return null;
  }
}
/** Pass the pencil after its last turn: everybody votes, and the drawings themselves are on the screen. */
export function minigameVotes(stage: Stage, offset: number): boolean {
  const { relay, startsAt } = stage.minigame ?? {}; if (!relay || !startsAt) return false; const turns = relay.turns * (settingsOf<'relay-drawing'>(stage).secondsPerTurn ?? 15) * 1000;
  return Date.now() + offset >= (relay.voteAt ? Date.parse(relay.voteAt) : Date.parse(startsAt) + turns);
}
