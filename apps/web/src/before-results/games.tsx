import { clapBeatCount, GRAPH_LEVEL, HangmanViewSchema, type MinigameKey, type MinigameSettings } from '@party/contracts';
import type { CSSProperties, ReactNode } from 'react';
import { translate } from '../i18n/texts.js';
import { Mask } from '../results/games/sides.js';
import { Wheel } from '../results/games/roulette.js';
import { at, f, Lines, u } from '../results/parts.js';
import { decimal, resultText } from '../results/words.js';
import type { Stage } from '../results/model.js';
import { columnsOf, lanesOf, ONE_EACH } from './layout.js';
import { Asks, Card, ClosedCards, HopFace, Label, Members, People, Pic, TeamRows, TeamTile, type Box, type Waiting } from './parts.js';
import { beforeText as t } from './words.js';

// The thing everybody just played, still closed (page 63). A picture only shows what was on the screen while playing: never
// a right answer, a value, a number of votes, or an order other than the one people joined in.

export interface PictureProps { stage: Stage; people: readonly Waiting[] }
const settingsOf = <K extends MinigameKey>(stage: Stage) => (stage.minigame?.settings ?? {}) as Partial<MinigameSettings<K>>;
const FACES: Box = [64, 540, 1312, 224];
const teams = (people: readonly Waiting[]) => Boolean(people[0]?.entrant.team);

/* ── A line ── */
/** The line itself, without anybody's place on it. `mark`: a spot that is not a secret (GO!, ten seconds). */
export function Track({ people, mark, from, to, size = 24, asks = false }: { people: readonly Waiting[]; mark?: { x: number; word: string; align: 'left' | 'center' }; from: string; to: string; size?: number; asks?: boolean }) {
  return <>
    <Lines><rect x="64" y="386" width="1312" height="20" rx="10" style={{ fill: 'var(--t)', fillOpacity: .16 }} />{mark && <path d={`M${mark.x} 326V466`} style={{ stroke: 'var(--ac)', strokeWidth: 7, strokeDasharray: '2 15' }} />}</Lines>
    {mark && <div className="res-row-in" style={{ ...at(mark.x - 300, 226, 600, 90), justifyContent: 'center', color: 'var(--ac)' }}><b className="res-head" style={{ fontSize: f(76) }}>{mark.word}</b></div>}
    {asks && <div className="res-middle" style={at(570, 196, 300, 180)}><Asks size={160} /></div>}
    <span className="res-value" style={{ ...at(64, 424, 400), fontSize: f(size), fontWeight: 600 }}>{from}</span><span className="res-value" style={{ ...at(976, 424, 400), textAlign: 'right', fontSize: f(size), fontWeight: 600 }}>{to}</span>
    <People people={people} box={[64, 500, 1312, 250]} face={170} gap={84} name={28} />
  </>;
}
const Reaction = ({ people }: PictureProps) => <Track people={people} mark={{ x: 340, word: resultText('labelGo'), align: 'center' }} from={t('tooEarly')} to={t('slow')} />;
function Clock({ stage, people }: PictureProps) { const target = (settingsOf<'stop-clock'>(stage).targetMs ?? 10_000) / 1000; const reach = target * .4;
  return <Track people={people} mark={{ x: 720, word: decimal(target, 2), align: 'center' }} from={decimal(target - reach, 0, 1)} to={decimal(target + reach, 0, 1)} />; }
const Dots = ({ people }: PictureProps) => <Track people={people} from="0" to="100" size={26} asks />;
const Cut = ({ people }: PictureProps) => <><Card box={[120, 330, 1200, 110]} style={{ borderRadius: u(22), background: 'color-mix(in srgb, var(--g) 70%, var(--t))' }} />
  <div className="res-middle be-cut" style={at(610, 196, 220, 130)}><Pic name="scissors" size={104} /></div><People people={people} box={[64, 500, 1312, 250]} face={170} gap={84} name={28} /></>;
const Angle = ({ people }: PictureProps) => <><svg className="res-duel-picture" viewBox="0 0 800 350" aria-hidden="true" style={{ ...at(340, 196, 760, 332) }}><path d="M40 330H760" style={{ stroke: 'var(--t)', strokeWidth: 8 }} />
  <path d="M710 330A310 310 0 0 0 90 330" style={{ stroke: 'var(--t)', strokeOpacity: .24, strokeWidth: 7, strokeDasharray: '2 16' }} /><path className="be-sway be-needle" d="M400 330L590 86" style={{ stroke: 'var(--ac)', strokeWidth: 9 }} /></svg>
  <People people={people} box={[64, 546, 1312, 216]} face={124} gap={76} name={26} /></>;
function Graph({ stage, people }: PictureProps) {
  const chart = stage.minigame?.graph?.chart; const split = 100 + (chart?.splitAt ?? .5) * 1240; const y = (value: number) => 480 - value * 10 / GRAPH_LEVEL * 270; const line = chart?.visible ?? []; const last = line.at(-1) ?? 0;
  return <><Lines>{[480, 345, 210].map(level => <path key={level} d={`M100 ${level}H1340`} style={{ stroke: 'var(--t)', strokeOpacity: .13, strokeWidth: 3 }} />)}<rect x={split} y="210" width={1340 - split} height="270" rx="14" style={{ fill: 'var(--t)', fillOpacity: .08 }} />
    <path d={line.map((value, index) => `${index ? 'L' : 'M'}${(100 + index / Math.max(1, line.length - 1) * (split - 100)).toFixed(1)} ${y(value).toFixed(1)}`).join('')} style={{ stroke: 'var(--t)', strokeWidth: 8 }} /><circle cx={split} cy={y(last)} r="13" style={{ fill: 'var(--ac)' }} /></Lines>
    <div className="res-middle" style={at(split, 212, 1340 - split, 270)}><Asks size={150} /></div><People people={people} box={FACES} face={130} gap={76} name={26} /></>;
}

/* ── A row, a lane or a card each ── */
const each = (people: readonly Waiting[], picture: ReactNode, sides = false) => teams(people) && !sides ? <TeamRows people={people} /> : people.length > ONE_EACH ? <ClosedCards people={people} /> : picture;
function Rows({ people, steps }: { people: readonly Waiting[]; steps: (scale: number) => ReactNode }) {
  const fit = lanesOf(people.length, 120, 136, people.length === 1 ? 340 : 202); const s = fit.scale;
  return <>{people.map((who, index) => <div key={who.entrant.key} className="res-card be-row" style={{ ...at(180, fit.tops[index]!, 1080, fit.height), gap: u(26), padding: `0 ${u(40)} 0 ${u(24)}` }}><HopFace who={who} size={100 * s} index={index} />
    <b className={`res-cut${who.out ? ' res-value' : ''}`} style={{ flex: 'none', width: u(170), fontSize: f(32 * Math.max(.8, s)) }}>{who.entrant.name}</b><span className="res-row-in be-grow">{steps(s)}</span><Asks size={56 * s} /></div>)}</>;
}
function Lanes({ people, flag = false }: { people: readonly Waiting[]; flag?: boolean }) {
  const fit = lanesOf(people.length, 112, 130, people.length === 1 ? 344 : 206); const s = fit.scale;
  return <>{people.map((who, index) => <div key={who.entrant.key} className="res-card be-row" style={{ ...at(64, fit.tops[index]!, 1312, fit.height), gap: u(26), padding: `0 ${u(44)} 0 ${u(22)}` }}><HopFace who={who} size={110 * s} index={index} />
    <b className={`res-cut${who.out ? ' res-value' : ''}`} style={{ ...(flag ? { flex: 'none', width: u(146) } : { maxWidth: u(700) }), fontSize: f(34 * Math.max(.8, s)) }}>{who.entrant.name}</b>{flag ? <><i className="be-track" /><Pic name="flag" size={58} color="var(--m)" /></> : <span className="be-end"><Asks size={64 * s} /></span>}</div>)}</>;
}
export function Cards({ people, picture }: { people: readonly Waiting[]; picture: ReactNode }) {
  const fit = columnsOf(people.length, 300, 324); const s = fit.scale;
  return <>{people.map((who, index) => <div key={who.entrant.key} className="res-column" style={{ ...at(fit.lefts[index]!, 214, fit.width, 500), justifyContent: 'flex-start' }}>
    <span className="res-card is-won be-card be-sway" style={{ width: u(290 * s), height: u(290 * s), '--w': `${-index * .2}s` } as CSSProperties}><span className="be-faint">{picture}</span><Asks size={150 * s} color="var(--t)" /></span>
    <span style={{ marginTop: u(-40 * s) }}><HopFace who={who} size={140 * s} index={index} /></span><b className={`res-cut${who.out ? ' res-value' : ''}`} style={{ maxWidth: '100%', marginTop: u(8), fontSize: f(30 * Math.max(.7, s)), lineHeight: 1.15 }}>{who.entrant.name}</b></div>)}</>;
}
function Clap({ stage, people }: PictureProps) { const beats = Math.min(14, clapBeatCount((stage.minigame?.settings ?? {}) as MinigameSettings)); return each(people, <Rows people={people} steps={s => { const size = Math.min(58 * s, 560 / beats - 14); return <span className="res-row-in" style={{ gap: u(Math.min(20, size * .34)) }}>{Array.from({ length: beats }, (_, index) => <i key={index} className="be-dot" style={{ width: u(size), height: u(size) }} />)}</span>; }} />); }
const Bus = ({ people }: PictureProps) => each(people, <Rows people={people} steps={s => <span className="res-row-in" style={{ gap: u(20 * s) }}>{[0, 1, 2, 3].map(index => <i key={index} className="be-back" style={{ width: u(72 * s), height: u(94 * s) }} />)}</span>} />, true);
const BRICKS = ['var(--ac)', 'var(--t)', '#FF9F7A', '#5AA9FF'];
const Brick = ({ people }: PictureProps) => each(people, <Cards people={people} picture={<svg viewBox="0 0 200 200" width="100%" height="100%" aria-hidden="true">{BRICKS.flatMap((color, row) => [14, 58, 102, 146].map(x => <rect key={`${x}-${row}`} x={x} y={30 + row * 24} width="39" height="19" rx="4" style={{ fill: color }} />))}<rect x="70" y="168" width="58" height="11" rx="5.5" style={{ fill: 'var(--t)' }} /></svg>} />);
const Circle = ({ people }: PictureProps) => each(people, <Cards people={people} picture={<svg viewBox="0 0 200 200" width="100%" height="100%" fill="none" aria-hidden="true"><circle cx="100" cy="100" r="66" style={{ stroke: 'var(--t)', strokeWidth: 6, strokeDasharray: '2 12', strokeLinecap: 'round' }} /></svg>} />);

/* ── One picture for everybody ── */
function Doors({ stage, people }: PictureProps) {
  const count = settingsOf<'lucky-doors'>(stage).doorsMilli?.length ?? 4; const fit = columnsOf(count, 240, 300); const s = fit.scale;
  return <>{fit.lefts.map((left, index) => <div key={index} className="be-door" style={at(left, 206, fit.width, 316)}><b style={{ fontSize: u(92 * Math.max(.5, s)) }}>{index + 1}</b><i style={{ right: u(24 * s), top: u(150), width: u(26 * s), height: u(26 * s) }} /></div>)}
    <span style={{ ...at(64, 522, 1312, 6), borderRadius: 3, background: 'color-mix(in srgb, var(--t) 26%, transparent)' }} /><People people={people} box={[64, 546, 1312, 216]} face={124} gap={76} name={26} /></>;
}
const Sides = ({ people, left, right, middle }: { people: readonly Waiting[]; left: ReactNode; right: ReactNode; middle: ReactNode }) => <><Card box={[64, 206, 560, 300]} className="is-won res-column" style={{ gap: u(14) }}>{left}</Card><Card box={[816, 206, 560, 300]} className="is-won res-column" style={{ gap: u(14) }}>{right}</Card>
  <div className="res-middle" style={at(624, 206, 192, 300)}>{middle}</div><People people={people} box={[64, 532, 1312, 224]} face={130} gap={76} name={26} /></>;
const Coin = ({ people }: PictureProps) => <Sides people={people} left={<Label text={translate('coin', 'heads')} width={500} height={120} size={72} />} right={<Label text={translate('coin', 'tails')} width={500} height={120} size={72} />}
  middle={<span className="be-coin" aria-hidden="true"><span className="res-coin" style={{ inset: 0, fontSize: u(88), fontWeight: 800 }}>?</span></span>} />;
const Way = ({ icon, word }: { icon: 'arrow-left' | 'arrow-right'; word: string }) => <><Pic name={icon} size={190} color="var(--ac)" /><Label text={word} width={500} height={64} size={50} /></>;
const Majority = ({ people }: PictureProps) => <Sides people={people} left={<Way icon="arrow-left" word={resultText('labelLeftSide')} />} right={<Way icon="arrow-right" word={resultText('labelRightSide')} />} middle={<Asks size={130} />} />;
const Roulette = ({ people }: PictureProps) => <><Wheel waiting box={[110, 196, 540, 540]} /><Pairs people={people} box={[760, 214, 600, 520]} face={160} name={30} /></>;
/** Two by two beside a picture; more than that in rows. */
export function Pairs({ people, box, face, name }: { people: readonly Waiting[]; box: Box; face: number; name: number }) {
  if (people.length > 4 || people.length < 3 || teams(people)) return teams(people) ? <TeamList people={people} box={box} /> : <People people={people} box={box} face={face} gap={people.length < 3 ? 60 : 24} name={name} />;
  return <div className="be-pairs" style={at(...box)}>{people.map((who, index) => <span key={who.entrant.key} className="res-column"><HopFace who={who} size={face} index={index} /><b className={`res-cut${who.out ? ' res-value' : ''}`} style={{ maxWidth: u(box[2] / 2 - 12), marginTop: u(8), fontSize: f(name), lineHeight: 1.15 }}>{who.entrant.name}</b></span>)}</div>;
}
/** Teams under each other beside a picture. */
function TeamList({ people, box }: { people: readonly Waiting[]; box: Box }) { const [, , width, height] = box; const s = Math.min(1, height / (people.length * 200)); const most = Math.floor(width / (112 * s));
  return <div className="res-column" style={{ ...at(...box), gap: u(30 * s) }}>{people.map((who, index) => <span key={who.entrant.key} className="res-column" style={{ gap: u(10 * s) }}><span className="res-row-in" style={{ gap: u(12 * s) }}><TeamTile who={who} size={54 * s} /><b className="res-cut" style={{ maxWidth: u(width - 80), fontSize: f(36 * s) }}>{who.entrant.name}</b></span><Members who={who} size={100 * s} gap={12 * s} index={index} most={Math.max(2, most)} /></span>)}</div>; }
function Relay({ people }: PictureProps) {
  if (!teams(people)) return <Cards people={people.slice(0, ONE_EACH)} picture={null} />;
  const fit = columnsOf(people.length, 620, 660, 1280); const s = fit.scale; const tall = Math.min(330, 560 * s * .66);
  return <>{people.map((who, index) => <div key={who.entrant.key} className="res-column" style={{ ...at(fit.lefts[index]!, 206, fit.width, 540), justifyContent: people.length > 2 ? 'center' : 'flex-start' }}><span className="be-canvas be-sway" style={{ width: u(560 * s), height: u(tall), background: who.entrant.team!.color, '--w': `${-index * .2}s` } as CSSProperties}><Pic name="pencil" size={120 * Math.max(.5, s)} /></span>
    <span style={{ marginTop: u(30) }}><Members who={who} size={Math.max(52, 110 * s)} gap={18 * s} index={index} most={people.length > 4 ? 3 : 5} /></span><span className="res-row-in" style={{ maxWidth: '100%', marginTop: u(12), gap: u(12) }}><TeamTile who={who} size={54 * Math.max(.6, s)} /><b className="res-cut" style={{ fontSize: f(36 * Math.max(.6, s)) }}>{who.entrant.name}</b></span></div>)}</>;
}
function Hangman({ stage, people }: PictureProps) {
  // The word as every screen saw it: its length, never a letter.
  const masks = (stage.minigame?.steps?.sides ?? []).flatMap(side => HangmanViewSchema.safeParse(side.view).data?.mask ?? []); const mask = masks[0] ?? '________'; const fit = columnsOf(mask.length, 130, 148);
  return <>{[...mask].map((letter, index) => letter === '_' ? <span key={index} className="be-letter" style={{ ...at(fit.lefts[index]!, 270, fit.width, 160 * Math.max(.6, fit.scale)), fontSize: u(76 * fit.scale) }}>?</span> : letter.trim() ? <span key={index} className="be-letter is-plain" style={{ ...at(fit.lefts[index]!, 270, fit.width, 160 * Math.max(.6, fit.scale)), fontSize: u(76 * fit.scale) }}>{letter}</span> : null)}
    <People people={people} box={[64, 500, 1312, 250]} face={150} gap={76} name={26} /></>;
}
const Undercover = ({ people }: PictureProps) => <People people={people} box={[64, 230, 1312, 400]} face={230} gap={94} name={34} mask={size => <Mask size={size} />} />;

/** Every minigame's own picture; the map games and Draw together have the drawing of How it works (maps.tsx). */
export const GAME_PICTURES: Record<Exclude<MinigameKey, 'where-in-the-world' | 'draw-together'>, (props: PictureProps) => ReactNode> = {
  reaction: Reaction, 'clap-beat': Clap, 'tap-race': ({ people }) => each(people, <Lanes people={people} />), 'speed-run': ({ people }) => each(people, <Lanes people={people} flag />), 'brick-rally': Brick, 'stop-clock': Clock, 'lucky-doors': Doors, 'perfect-circle': Circle, 'cut-the-line': Cut,
  'match-the-angle': Angle, 'count-the-dots': Dots, 'draw-the-graph': Graph, 'heads-or-tails': Coin, 'red-or-black-roulette': Roulette, 'relay-drawing': Relay, bus: Bus, majority: Majority, hangman: Hangman, undercover: Undercover,
};
