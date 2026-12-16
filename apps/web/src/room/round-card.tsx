import { Fragment, useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { ROUND_PARTS, type RoomSnapshot, type RoundGraphic, type RoundPart, type RoundPartPlacement } from '@party/contracts';
import { slideObjectStyle } from '../presentation/slide-object.js';
import { translate } from '../i18n/texts.js';
import { SceneTextContent } from '../presentation/scene-text.js';
import { BirthdayScene, ChristmasScene } from './round-scenes.js';
import './round-card.css';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;

/** Whether the round card of this scene still shows (server clock, so every screen ends it together). */
export function useRoundCard(stage: Stage | null | undefined, clockOffset: number): boolean {
  const until = stage?.roundCardUntil ? Date.parse(stage.roundCardUntil) : null;
  const left = () => until === null ? 0 : until - (Date.now() + clockOffset);
  const [shown, setShown] = useState(() => left() > 0);
  useEffect(() => {
    const ms = left(); setShown(ms > 0);
    if (ms <= 0) return;
    const timeout = setTimeout(() => setShown(false), ms);
    return () => clearTimeout(timeout);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [until, clockOffset]);
  return shown;
}

/**
 * The round switch: a short card in the game's look before a scene that starts a new round, on the shared screen and
 * the phones (and in the host's preview). Round, its number, and the round's name when it has one.
 */
export function RoundCard({ round }: { round: NonNullable<Stage['round']> }) {
  return <div className="round-card" role="status" aria-label={round.name ? `${translate('room', 'roundN', { number: round.number })} · ${round.name}` : translate('room', 'roundN', { number: round.number })}>
    <div className="round-card-burst" aria-hidden="true" />
    <div className="round-card-inner" aria-hidden="true">
      <span className="round-card-kicker">{translate('room', 'roundKicker')}</span>
      <span className="round-card-number">{round.number}</span>
      {round.name && <span className="round-card-name">{round.name}</span>}
    </div>
  </div>;
}

/** The editor's hooks into a round graphic: each part's own content (its text as a field) and its frame (the handles). */
export interface RoundIntroEditing {
  content: (part: RoundPart) => ReactNode | undefined;
  frame: (part: RoundPart, node: ReactNode, placement: RoundPartPlacement | undefined) => ReactNode;
}

/**
 * A Round scene in a round graphic: the round's intro on every screen, for as long as the scene lasts. The scene's title
 * over the round's big number (or the title big when the number is left out, or *The final round*), the round's name,
 * then the scene's text. The parts sit on a 16:9 board (as the editor's slide), in the graphic's layout unless the author
 * placed them; screen readers get the heading in one piece.
 */
export function RoundIntro({ round, intro, title, text, preview = false, replay = false, editing }: { round: NonNullable<Stage['round']>; intro: NonNullable<Stage['roundIntro']>; title: string; text: string; preview?: boolean;
  /** The editor's ▶ Play (owner, 16 Dec 2026): the graphic with its whole entrance, as the room plays it, over the canvas; read by nobody. */ replay?: boolean; editing?: RoundIntroEditing }) {
  const big = intro.final ? translate('room', 'finalRound') : intro.number === false ? null : String(round.number);
  const graphic = intro.graphic ?? 'beams'; const parts = intro.parts ?? {};
  const words = intro.final || big === null;
  const content: Partial<Record<RoundPart, ReactNode>> = {
    ...(big !== null && !intro.final ? { title: <span className="round-card-kicker">{editing?.content('title') ?? <SceneTextContent text={title} />}</span> } : {}),
    number: <span className={words ? 'round-card-number round-intro-words' : 'round-card-number'}>
      {editing?.content('number') ?? (big !== null && graphic === 'neon' && (!preview || replay) ? <NeonParts text={big} /> : big) ?? <SceneTextContent text={title} />}</span>,
    ...(round.name || editing?.content('name') ? { name: <span className="round-card-name">{editing?.content('name') ?? round.name}</span> } : {}),
    ...(text.trim() ? { text: <span className="round-intro-text">{editing?.content('text') ?? <SceneTextContent text={text} />}</span> } : {}),
  };
  const shown = ROUND_PARTS.filter(part => content[part] !== undefined);
  const piece = (part: RoundPart) => { const placement = parts[part];
    const node = <div className="round-part" data-part={part} style={placement?.scale ? { '--part-scale': placement.scale } as CSSProperties : undefined}>{content[part]}</div>;
    if (editing) return <Fragment key={part}>{editing.frame(part, node, placement)}</Fragment>;
    return placement ? <div key={part} className="scene-positioned-text-box round-part-place" style={slideObjectStyle(placement)}>
      <div style={placement.rotation ? { rotate: `${placement.rotation}deg` } : undefined}>{node}</div></div> : <Fragment key={part}>{node}</Fragment>; };
  const heading = words ? (intro.final ? big! : title) : `${title} ${big}`;
  return <div className={`round-card round-intro round-g-${graphic}${preview && !replay ? ' is-preview' : ''}${replay ? ' is-replay' : ''}${editing ? ' is-editing' : ''}`} aria-hidden={(preview && !editing) || replay || undefined}>
    <RoundBackdrop graphic={graphic} />
    {!preview && !replay && <h2 id="stage-heading" className="visually-hidden">{heading}{round.name ? ` · ${round.name}` : ''}</h2>}
    {!preview && !replay && text.trim() && <p className="visually-hidden">{text}</p>}
    <div className="round-board" aria-hidden={!editing || undefined}>
      <div className="round-card-inner">{shown.filter(part => !parts[part]).map(piece)}</div>
      {shown.filter(part => parts[part]).map(piece)}
    </div>
  </div>;
}

/** Neon: the number's tubes light one after another (owner, 15 Dec 2026), each with its own flicker; read out whole. */
function NeonParts({ text }: { text: string }) {
  return <>{[...text].map((part, index) => <span key={index} className="round-neon-part" style={{ '--part': index } as CSSProperties}>{part}</span>)}</>;
}

/**
 * New Year's Eve (owner, 15 Dec 2026): rockets rise on a trail and burst at random heights, places and colours; each
 * rocket picks a new place, height and colour every time it goes up again, so the sky never repeats.
 */
const FIREWORK_COLORS = ['#ff5e7a', '#f7d27a', '#6fd6ff', '#b98bff', '#7dffb0', '#ff9f43', '#ffffff'];
const ROCKETS = 6;
function rocketStyle(index: number, first: boolean): CSSProperties {
  const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!;
  const seconds = 2.4 + Math.random() * 1.6;
  return { '--x': `${8 + Math.random() * 84}%`, '--h': `${52 + Math.random() * 34}%`, '--fw': pick(FIREWORK_COLORS), '--size': `${24 + Math.random() * 20}`,
    animationDuration: `${seconds}s`, ...(first ? { animationDelay: `${index * .55 + Math.random() * .4}s` } : {}) } as CSSProperties;
}
function NewYearSky() {
  const [styles, setStyles] = useState(() => Array.from({ length: ROCKETS }, (_, index) => rocketStyle(index, true)));
  // A new place, height and colour for a rocket each time it goes up again (its speed and start stay, so it never jumps).
  const again = (index: number) => setStyles(current => current.map((style, position) => position === index
    ? { ...rocketStyle(index, false), animationDuration: style.animationDuration, animationDelay: style.animationDelay } : style));
  return <>{styles.map((style, index) => <span key={index} className="round-rocket" style={style} onAnimationIteration={event => { if (event.target === event.currentTarget) again(index); }}>
    <span className="round-rocket-trail" style={{ animationDuration: style.animationDuration, animationDelay: style.animationDelay }} />
    <span className="round-rocket-burst" style={{ animationDuration: style.animationDuration, animationDelay: style.animationDelay }} /></span>)}</>;
}

/** A Round scene of the author's own design over its graphic's background (Make it my own keeps it): the backdrop only. */
export function RoundBackdropLayer({ graphic, preview = false }: { graphic: RoundGraphic | undefined; preview?: boolean }) {
  return <div className={`round-card round-backdrop round-g-${graphic ?? 'beams'}${preview ? ' is-preview' : ''}`} aria-hidden="true"><RoundBackdrop graphic={graphic ?? 'beams'} /></div>;
}

/**
 * What sits behind a round graphic's texts, in the game's own colours. Beams: the turning rays. Spotlight: two curtains
 * that part on a spotlight. Slam: speed lines and a shock ring as the number lands. Neon: a dark brick wall with a neon
 * frame that flickers on. Film: an old film leader, sprocket holes down both sides, grain and a sweeping countdown circle.
 * New Year's Eve: fireworks over midnight blue with gold glitter. Christmas and Birthday are drawn scenes (round-scenes.tsx).
 */
function RoundBackdrop({ graphic }: { graphic: RoundGraphic | 'beams' }) {
  if (graphic === 'spotlight') return <div className="round-decor" aria-hidden="true">
    <span className="round-spot-beam" /><span className="round-spot-pool" /><span className="round-curtain is-left" /><span className="round-curtain is-right" /><span className="round-curtain-top" /></div>;
  if (graphic === 'slam') return <div className="round-decor" aria-hidden="true">
    <span className="round-slam-stripes" /><span className="round-slam-lines" /><span className="round-slam-bars" /><span className="round-slam-ring" /><span className="round-slam-ring is-late" /><span className="round-slam-flash" /></div>;
  if (graphic === 'neon') return <div className="round-decor" aria-hidden="true"><span className="round-neon-wall" /><span className="round-neon-wash" /><span className="round-neon-wire is-left" /><span className="round-neon-wire is-right" />
    <span className="round-neon-frame" /><span className="round-neon-runner" /></div>;
  if (graphic === 'film') return <div className="round-decor" aria-hidden="true">
    <span className="round-film-grain" /><span className="round-film-dial"><span className="round-film-sweep" /><span className="round-film-hand" /></span><span className="round-film-cross" />
    <span className="round-film-count"><span>3</span><span>2</span><span>1</span></span>
    <span className="round-film-holes is-left" /><span className="round-film-holes is-right" /><span className="round-film-frame" /><span className="round-film-scratch" /><span className="round-film-flicker" /></div>;
  if (graphic === 'christmas') return <div className="round-decor" aria-hidden="true"><ChristmasScene /></div>;
  if (graphic === 'newyear') return <div className="round-decor" aria-hidden="true">
    <NewYearSky /><span className="round-glitter" /></div>;
  if (graphic === 'birthday') return <div className="round-decor" aria-hidden="true"><BirthdayScene /></div>;
  return <div className="round-card-burst" aria-hidden="true" />;
}
