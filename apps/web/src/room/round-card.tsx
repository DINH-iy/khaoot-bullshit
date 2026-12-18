import { FishingScene } from './fishing.js';
import { Fragment, useId, useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { ROUND_PARTS, type RoomSnapshot, type RoundGraphic, type RoundPart, type RoundPartPlacement } from '@party/contracts';
import { slideObjectStyle } from '../presentation/slide-object.js';
import { followingPlacements } from './round-part-follow.js';
import { translate } from '../i18n/texts.js';
import { SceneTextContent } from '../presentation/scene-text.js';
import { BirthdayScene, ChristmasScene } from './round-scenes.js';
import { useRoundAudio } from './round-audio.js';
import { NewYearSky } from './round-fireworks.js';
import './round-card.css';
import { MudEdge, MudNumber, SwampFrame, SwampOpening, SwampScene } from './swamp.js';
import { Premiere, ComicPanels, Horizon } from './studios.js';
import { ChristmasElf } from './elf.js';
import { Romania } from './romania.js';
import { OrbitScene } from './orbit.js';
import { JungleScene } from './jungle.js';
import { VelvetCurtains } from './velvet.js';
import './round-extras.css';
import './round-entrances.css';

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
type RoundIntroProps = { round: NonNullable<Stage['round']>; intro: NonNullable<Stage['roundIntro']>; title: string; text: string; preview?: boolean;
  /** The editor's ▶ Play (owner, 16 Dec 2026): the graphic with its whole entrance, as the room plays it, over the canvas; read by nobody. */ replay?: boolean; sound?: boolean; editing?: RoundIntroEditing;
  /** How loud its entrance plays, 0 to 1 (the host's Music panel, room setting `entranceVolume`). */ volume?: number };

export function RoundIntro(props: RoundIntroProps) {
  const content = <RoundIntroContent {...props} />;
  return <div className="round-viewport">{(props.intro.graphic === 'swamp' || props.intro.graphic === 'snowglobe') && (!props.preview || props.replay)
    ? <SwampOpening>{content}</SwampOpening> : content}</div>;
}

function RoundIntroContent({ round, intro, title, text, preview = false, replay = false, sound = replay, editing, volume = 1 }: RoundIntroProps) {
  const mudId = useId();
  const big = intro.final ? translate('room', 'finalRound') : intro.number === false ? null : String(round.number);
  const graphic = intro.graphic ?? 'beams';
  const words = intro.final || big === null;
  // A cutscene has a title but no round name. Keep that fallback for unnamed rounds too.
  const nameOnly = big === null && !intro.plain && Boolean(round.name?.trim());
  const headline = nameOnly ? round.name! : title;
  const wordLength = (big ?? headline).length;
  const mudNumber = (graphic === 'swamp' || graphic === 'snowglobe') && !words && big !== null && /^\d+$/.test(big);
  const tubes = graphic === 'neon' && (!preview || replay);
  const letters = (start: number) => tubes ? (value: string) => <NeonLetters text={value} start={start} /> : undefined;
  const content: Partial<Record<RoundPart, ReactNode>> = {
    ...(big !== null && !intro.final ? { title: <span className="round-card-kicker">{editing?.content('title') ?? <SceneTextContent text={title} renderText={letters(.62)} />}</span> } : {}),
    number: <span style={mudNumber ? { '--mud-edge': `url(#${mudId})` } as CSSProperties : undefined} className={words ? 'round-card-number round-intro-words' : 'round-card-number'}
      data-length={words ? (wordLength > 23 ? 'long' : wordLength > 12 ? 'medium' : 'short') : undefined}>
      {editing?.content('number') ?? (mudNumber ? <MudNumber value={big} /> : big !== null && tubes ? (words ? <NeonLetters text={big} start={1.22} /> : <NeonParts text={big} />) : big) ?? <SceneTextContent text={headline} renderText={letters(1.22)} />}</span>,
    ...(!nameOnly && (round.name || editing?.content('name')) ? { name: <span className="round-card-name">{editing?.content('name') ?? (round.name && tubes ? <NeonLetters text={round.name} start={2} /> : round.name)}</span> } : {}),
    ...(text.trim() ? { text: <span className="round-intro-text">{editing?.content('text') ?? <SceneTextContent text={text} renderText={letters(2.65)} />}</span> } : {}),
  };
  const firework = useRoundAudio(graphic, sound, { title: !!content.title, digits: words ? 1 : big!.length,
    name: !!content.name, text: !!content.text }, volume);
  const shown = ROUND_PARTS.filter(part => content[part] !== undefined);
  const parts = followingPlacements(shown, intro.parts ?? {}, words);
  const piece = (part: RoundPart) => {
    const saved = parts[part];
    // Switching a moved digit to words must not force a title into a one-digit box.
    const placement = saved && part === 'number' && words && saved.width < 76
      ? { ...saved, width: 76, x: Math.max(38, Math.min(62, saved.x)) } : saved;
    const node = <div className="round-part" data-part={part} style={placement?.scale ? { '--part-scale': placement.scale } as CSSProperties : undefined}>{graphic === 'slam' && part === 'number' && <SlamImpact />}{content[part]}</div>;
    if (editing) return <Fragment key={part}>{editing.frame(part, node, placement)}</Fragment>;
    return placement ? <div key={part} className="scene-positioned-text-box round-part-place" style={slideObjectStyle(placement)}>
      <div style={placement.rotation ? { rotate: `${placement.rotation}deg` } : undefined}>{node}</div></div> : <Fragment key={part}>{node}</Fragment>; };
  const heading = words ? (big ?? headline) : `${title} ${big}`;
  return <div className={`round-card round-intro round-g-${graphic}${graphic === 'snowglobe' ? ' round-g-swamp' : ''}${preview && !replay ? ' is-preview' : ''}${replay ? ' is-replay' : ''}${editing ? ' is-editing' : ''}`} aria-hidden={(preview && !editing) || replay || undefined}>
    {mudNumber && <MudEdge id={mudId} />}
    <RoundBackdrop graphic={graphic} firework={firework} />
    {!preview && !replay && <h2 id="stage-heading" className="visually-hidden">{heading}{!nameOnly && round.name ? ` · ${round.name}` : ''}</h2>}
    {!preview && !replay && text.trim() && <p className="visually-hidden">{text}</p>}
    <div className="round-board" aria-hidden={!editing || undefined}>
      <div className="round-card-inner">{shown.filter(part => !parts[part]).map(piece)}</div>
      {shown.filter(part => parts[part]).map(piece)}
    </div>
  </div>;
}

/** Anchor the debris to the number even when the author moves or scales it. */
function SlamImpact() {
  return <span className="round-impact" aria-hidden="true">
    <svg viewBox="0 0 600 135" fill="currentColor">
      <path d="M300 75L221 60 196 64 132 32 189 67 114 60 71 72 8 68 70 76 115 65 171 78 143 84 120 108 148 89 198 82 247 91Z
        M293 76L358 62 406 69 456 43 434 60 484 54 542 18 488 59 429 67 412 78 504 73 530 84 600 80 528 88 501 79 447 87 479 105 508 110 476 109 428 90 370 86Z"/>
      <path d="M207 63L173 36 168 17 177 35 223 62 M79 55L55 43 76 47Z M398 58L412 32 426 29Z M465 96L485 94 496 101Z M116 91L90 103 104 92Z"/>
    </svg>
    {Array.from({ length: 32 }, (_, i) => <span key={i} className={i < 16 ? 'dust' : 'chip'} style={{
      '--dx': ((i % 2 ? 1 : -1) * (22 + i * 17 % 31)) + '%', '--dy': -(12 + i * 29 % 70) + '%',
      '--delay': (450 + i * 23 % 85) + 'ms',
    } as CSSProperties} />)}
  </span>;
}

// Separate grapheme clusters keep combining marks and emoji together. Long copy uses word-sized tubes.
function NeonLetters({ text, start }: { text: string; start: number }) {
  const segments = text.length > 150 ? text.split(/(\s+)/) : Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text), item => item.segment);
  return <>{segments.map((letter, i) => letter.trim() ? <span key={i} className={i % 7 === 1 ? 'tube-letter tube-weak' : 'tube-letter'}
    style={{ '--start': start + 's', '--lag': ((i * 73 + Math.floor(i / 3) * 31) % 310) + 'ms', '--period': (4.4 + (i * 13 % 29) / 5) + 's' } as CSSProperties}>{letter}</span> : letter)}</>;
}

/** Neon: the number's tubes light one after another (owner, 15 Dec 2026), each with its own flicker; read out whole. */
function NeonParts({ text }: { text: string }) {
  return <>{[...text].map((part, index) => <span key={index} className="round-neon-part" style={{ '--part': index } as CSSProperties}>{part}</span>)}</>;
}

/** A Round scene of the author's own design over its graphic's background (Make it my own keeps it): the backdrop only. */
export function RoundBackdropLayer({ graphic, preview = false }: { graphic: RoundGraphic | undefined; preview?: boolean }) {
  return <div className="round-viewport round-backdrop"><div className={`round-card round-backdrop round-g-${graphic ?? 'beams'}${preview ? ' is-preview' : ''}`} aria-hidden="true"><RoundBackdrop graphic={graphic ?? 'beams'} /></div></div>;
}

/**
 * What sits behind a round graphic's texts, in the game's own colours. Beams: the turning rays. Spotlight: two curtains
 * that part on a spotlight. Slam: speed lines and a shock ring as the number lands. Neon: a dark brick wall with a neon
 * frame that flickers on. Film: an old film leader, sprocket holes down both sides, grain and a sweeping countdown circle.
 * New Year's Eve: fireworks over midnight blue with gold glitter. Christmas and Birthday are drawn scenes (round-scenes.tsx).
 */
function RoundBackdrop({ graphic, firework }: { graphic: RoundGraphic | 'beams'; firework?: ReturnType<typeof useRoundAudio> }) {
  if (graphic === 'premiere') return <Premiere />;
  if (graphic === 'panels') return <ComicPanels />;
  if (graphic === 'horizon') return <Horizon />;
  if (graphic === 'elf') return <ChristmasElf />;
  if (graphic === 'romania') return <Romania />;
  if (graphic === 'orbit') return <OrbitScene />;
  if (graphic === 'swamp' || graphic === 'snowglobe') return <div className="round-decor" aria-hidden="true"><SwampScene festive={graphic === 'snowglobe'} /><SwampFrame /></div>;
  if (graphic === 'jungle') return <div className="round-decor" aria-hidden="true"><JungleScene /></div>;
  if (graphic === 'arcade') return <FishingScene />;
  if (graphic === 'vinyl') return <div className="round-decor vinyl-deck" aria-hidden="true">
    <span className="vinyl-record" /><span className="vinyl-arm" /></div>;
  if (graphic === 'warp') return <div className="round-decor" aria-hidden="true">
    <svg className="warp-field" viewBox="-800 -450 1600 900" preserveAspectRatio="xMidYMid slice">
      {Array.from({ length: 240 }, (_, i) => {
        const angle = i * 137.508;
        const radius = 115 + i * 317 % 820;
        const color = ['#89eaff', '#bbadff', '#fff', '#608cff'][i % 4];
        return <g key={i} transform={`rotate(${angle})`} fill={color}>
          <circle cx={radius} cy="0" r={.7 + i % 5 * .38} opacity={.35 + i % 6 * .11} />
          <line x1={radius * .48} x2={radius} y1="0" y2="0" stroke={color} strokeWidth={1 + i % 3}
            style={{ '--lag': `${i * 43 % 430 - 280}ms` } as CSSProperties} />
        </g>;
      })}
    </svg><span className="warp-horizon" /></div>;
  if (graphic === 'spotlight') return <div className="round-decor" aria-hidden="true">
    <span className="round-spot-beam" /><span className="round-spot-pool" /><VelvetCurtains /></div>;
  if (graphic === 'slam') return <div className="round-decor" aria-hidden="true">
    <span className="round-slam-stripes" /><span className="round-slam-lines" /><span className="round-slam-bars" /><span className="round-slam-ring" /><span className="round-slam-ring is-late" /><span className="round-slam-flash" /></div>;
  if (graphic === 'neon') return <div className="round-decor" aria-hidden="true"><span className="round-neon-wall" /><span className="round-neon-wash" /><span className="round-neon-wire is-left" /><span className="round-neon-wire is-right" />
    <span className="round-neon-frame" /><span className="round-neon-runner" /></div>;
  if (graphic === 'film') return <div className="round-decor" aria-hidden="true">
    <span className="round-film-grain" /><span className="round-film-sweep" /><span className="round-film-dial" /><span className="round-film-cross" />
    <span className="round-film-count"><span>3</span><span>2</span><span>1</span></span>
    <span className="round-film-holes is-left" /><span className="round-film-holes is-right" /><span className="round-film-frame" /><span className="round-film-scratch" /><span className="round-film-flicker" /></div>;
  if (graphic === 'christmas') return <div className="round-decor" aria-hidden="true"><ChristmasScene /></div>;
  if (graphic === 'newyear') return <div className="round-decor" aria-hidden="true">
    <NewYearSky cue={firework} /></div>;
  if (graphic === 'birthday') return <div className="round-decor" aria-hidden="true"><BirthdayScene /></div>;
  return <div className="round-decor beam-stage" aria-hidden="true">
    <div className="beam-rig"><div className="beam-fan" /><div className="beam-fan is-fine" /></div>
    <div className="beam-halo" /><span className="beam-flare" />
  </div>;
}
