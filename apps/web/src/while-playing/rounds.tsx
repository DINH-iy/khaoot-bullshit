import type { RoomSnapshot } from '@party/contracts';
import type { CSSProperties, ReactNode } from 'react';
import { Asks, Card, Hop, HopFace, Label, People, Pic, type Waiting } from '../before-results/parts.js';
import { aboutWho } from '../before-results/rounds.js';
import { translate } from '../i18n/texts.js';
import type { IconName } from '../presentation/icons.js';
import { cards } from '../results/measure.js';
import type { Stage } from '../results/model.js';
import { at, f, Face, u, Words } from '../results/parts.js';
import { formatGuess } from '../results/rounds/number.js';
import { ROUNDS, seat, tile, TileMark } from '../results/rounds/shared.js';
import { BallotContent } from '../room/vote.js';
import { hidesChip } from '../room/question-stage.js';
import { answerTiles, besidePicture, choiceTiles, underMusic, type Tiles } from './layout.js';
import { Ask, Middle, Round } from './parts.js';
import { playText as t } from './words.js';

// The question itself, large, while everybody answers on their own phone (canvas page 64). Never how many chose what.

/** What the scene plays or shows with its question; that stays the room's own player (while-playing.css puts it in place). */
export type Beside = 'none' | 'picture' | 'video' | 'sound';
export const besideOf = (stage: Stage): Beside => stage.youtube ? 'video' : !stage.media ? 'none' : stage.media.kind === 'image' ? 'picture' : stage.media.kind === 'video' ? 'video' : 'sound';
/** Where the answers start beside a picture, or beside a wider video. */
export const besideLeft = (beside: Beside) => beside === 'video' ? 836 : 624;

export interface RoundPlay { icon: IconName; tint: number; name: string; /** Everybody is in the picture already, or nobody answers. */ alone?: boolean; content: ReactNode }
export interface RoundPlayProps { state: RoomSnapshot; stage: Stage; people: readonly Waiting[] }

/** A choice without points is a poll: nothing is right. */
export const isPoll = (stage: Stage) => stage.kind === 'collect' && stage.input?.kind === 'choice' && !stage.scoreChip && !hidesChip(stage, 'points');

/** The answers in their own colours and marks, as on the phones. */
function Answers({ options, tiles }: { options: readonly { key: string; label: string }[]; tiles: Tiles }) {
  return <ol className="options-board play-tiles" aria-label={translate('room', 'answers')}>{options.map((option, index) => { const place = tiles.places[index]!; const s = Math.min(1, place.height / 205); const pad = 40 * Math.max(.5, s); const gap = tiles.tall ? 24 : 26 * Math.max(.5, s);
    return <li key={option.key} style={{ ...at(place.x, place.y, place.width, place.height), flexDirection: tiles.tall ? 'column' : 'row', justifyContent: tiles.tall ? 'center' : 'flex-start', gap: u(gap), padding: tiles.tall ? `0 ${u(20)}` : `0 ${u(pad)}`, background: tile(index) }}>
      <TileMark index={index} count={options.length} size={tiles.mark} /><Label text={option.label} width={tiles.tall ? place.width - 40 : place.width - pad * 2 - gap - tiles.mark - 4} height={place.height - (tiles.tall ? tiles.mark + gap + 60 : 14)} size={tiles.label} left={!tiles.tall} /></li>; })}</ol>;
}
/** Everybody big in the middle: who is done already shows at the top. */
const players = (state: RoomSnapshot, stage: Stage): Waiting[] => state.players.map(player => ({ entrant: seat(state, stage, { playerId: player.id }), out: false }));
/** The line of a guess; its knob never stands still, so it points at nothing. */
function Line({ from, to, box: [left, width], top }: { from: string; to: string; box: readonly [number, number]; top: number }) {
  return <><i className="play-line" style={at(left, top, width, 24)} /><div className="play-knob" style={{ ...at(left, top - 38, width, 100), '--reach': u(width - 100) } as CSSProperties}><span><b className="res-head" style={{ fontSize: f(60) }}>?</b></span></div>
    {[from, to].map((text, index) => <b key={index} className="res-head play-end" style={{ ...at(index ? left + width / 2 : left, top + 70, width / 2, 60), textAlign: index ? 'right' : 'left', fontSize: f(44) }}>{text}</b>)}</>;
}
const Typed = ({ box: [left, top, width, height] }: { box: readonly [number, number, number, number] }) => <div className="play-typed" style={{ ...at(left, top, width, height), padding: `0 ${u(44)}`, boxShadow: `inset 0 0 0 ${u(5)} color-mix(in srgb, var(--t) 22%, transparent)` }}><i style={{ width: u(8), height: u(84) }} /></div>;
/** Bars while a song plays; the song itself plays in the room's own player. */
const BARS = Array.from({ length: 40 }, (_, index) => 50 + (index * 53 + index * index * 17) % 115);
const Bars = () => <div className="res-faces play-bars" style={{ ...at(64, 220, 1312, 200), gap: u(12), flexWrap: 'nowrap', alignItems: 'center' }} aria-hidden="true">{BARS.map((height, index) => <i key={index} style={{ width: u(18), height: u(height), '--w': `${-(index * 7 % 11) * .1}s` } as CSSProperties} />)}</div>;

const accepts = (stage: Stage) => stage.input?.kind === 'media' ? stage.input.accept : [];
/** What the round is called when the maker's own words are the question itself. */
export function roundKind(stage: Stage): { icon: IconName; tint: number; name: string } {
  const of = (key: keyof typeof ROUNDS, name: string, icon?: IconName, tint: number = ROUNDS[key].tint) => ({ icon: icon ?? ROUNDS[key].icon, tint, name });
  switch (stage.kind) {
    case 'vote': return of('votes', t('vote'), undefined, 6); case 'whowrote': return of('wrote', translate('answers-scene', 'whoWrote')); case 'aboutplayer': return of('about', t('about')); case 'mostlikely': return of('likely', translate('host-room', 'kindMostLikely'));
    case 'challenge': return of('challenge', t('challenge')); case 'route': return of('route', t('route'), 'route'); case 'duel': return of('duel', stage.prompt.trim() || t('whoWins'));
  }
  switch (stage.input?.kind) {
    case 'number': return of('number', t('number')); case 'order': return of('order', t('order')); case 'text': return typed(stage) ? of('writing', t('typed'), 'align-left') : of('writing', t('writing'), 'pencil'); case 'drawing': return of('pictures', t('drawing'), 'brush');
    case 'media': { const kinds = accepts(stage); return of('pictures', t(kinds.includes('image') ? kinds.includes('video') ? 'photoVideo' : 'photo' : 'video'), kinds.includes('image') ? 'camera' : 'clapperboard'); }
    default: { const beside = besideOf(stage); return isPoll(stage) ? of('poll', t('poll')) : of('quiz', t('question'), beside === 'picture' ? 'image' : beside === 'sound' ? 'music' : undefined); }
  }
}
/** One right answer to type, or everybody their own words. */
const typed = (stage: Stage) => stage.scoreChip?.kind === 'right' && !stage.revealAfterVote;

export function RoundPicture({ state, stage }: Pick<RoundPlayProps, 'state' | 'stage'>): ReactNode {
  const { input } = stage; const beside = besideOf(stage); const own = stage.promptStyle; const text = stage.prompt; const sided = beside === 'picture' || beside === 'video'; const left = besideLeft(beside); const right = [left, 1376 - left] as const;
  const ask = (box: readonly [number, number, number, number], size: number, words = text) => <Ask text={words} box={box} size={size} format={own} />;
  const top = beside === 'none' ? null : ask([64, 104, 1312, 100], 60);
  if (stage.kind === 'vote') return <Ballot state={state} stage={stage} />;
  if (stage.kind === 'whowrote') return <Wrote state={state} stage={stage} />;
  if (stage.kind === 'aboutplayer') { const card = stage.aboutPlayer!; const who = aboutWho(state, stage); const tiles = card.options.length <= 4 ? answerTiles(card.options.length, { x: 64, y: 330, width: 1312, height: 422 }, { columns: 2, mark: 40, label: 56 }) : answerTiles(card.options.length, { x: 64, y: 330, width: 1312, height: 422 }, { columns: 3, mark: 34, label: 44 });
    return <><Middle box={[64, 120, 360, 190]}><Hop index={0}><Face entrant={who} size={170} /></Hop></Middle><Ask text={card.question || text} box={[430, 120, 946, 190]} size={76} left format={own} /><Answers options={card.options.map((label, index) => ({ key: String(index), label }))} tiles={tiles} /></>; }
  if (stage.kind === 'mostlikely') return <>{ask([64, 118, 1312, 170], 88, stage.mostLikely?.statement || text)}<People people={players(state, stage)} box={[64, 340, 1312, 380]} face={200} gap={50} name={36} /></>;
  if (stage.kind === 'route') { const options = stage.route?.options ?? []; const base = choiceTiles(options.length); const tiles = options.length === 2 ? { ...base, places: [64, 732].map(x => ({ x, y: 310, width: 644, height: 440 })) } : base; return <>{ask([64, base.ask.top, 1312, base.ask.height], options.length > 4 ? base.ask.size : 76)}<Answers options={options} tiles={tiles} /></>; }
  if (stage.kind === 'duel') return <DuelBets state={state} stage={stage} />;
  const sideRound = (icon: IconName, className?: string) => sided ? <Round icon={icon} box={[right[0], 374, right[1], 220]} {...(className ? { className } : {})} /> : <Round icon={icon} {...(className ? { className } : {})} />;
  const alone = (height: number, size: number) => top ?? ask([64, 150, 1312, height], size);
  if (stage.kind === 'challenge') return <>{alone(330, 110)}{sideRound('trophy', 'play-beat-in')}</>;
  switch (input?.kind) {
    case 'choice': { const { options } = input; const count = options.length;
      if (beside === 'sound') return <>{top}<Bars /><Answers options={options} tiles={underMusic(count)} /></>;
      if (sided) return <>{top}<Answers options={options} tiles={besidePicture(count, left)} /></>;
      const tiles = choiceTiles(count); return <>{ask([64, tiles.ask.top, 1312, tiles.ask.height], tiles.ask.size)}<Answers options={options} tiles={tiles} /></>; }
    case 'number': return <>{top ?? ask([64, 120, 1312, 240], 84)}{beside === 'sound' && <Bars />}<Line from={formatGuess(input.min, input.unit)} to={formatGuess(input.max, input.unit)} box={sided ? right : [64, 1312]} top={sided ? 440 : 520} /></>;
    case 'order': { const { items } = input; const flat = sided || beside === 'sound' || items.length > 5; const places = beside === 'sound' ? answerTiles(items.length, { x: 64, y: 444, width: 1312, height: 306 }, { columns: Math.ceil(items.length / 2), mark: 0, label: 48 }) : sided ? besidePicture(items.length, left) : flat ? answerTiles(items.length, { x: 64, y: 310, width: 1312, height: 440 }, { gap: 24, columns: Math.ceil(items.length / 2), mark: 0, label: 48 }) : null;
      const width = Math.min(310, (1312 - 24 * (items.length - 1)) / items.length); const start = 720 - (items.length * (width + 24) - 24) / 2;
      return <>{top ?? ask([64, 118, 1312, 170], 76)}{beside === 'sound' && <Bars />}{items.map((item, index) => { const place = places?.places[index] ?? { x: start + index * (width + 24), y: 310, width, height: 440 }; return <Card key={item.key} box={[place.x, place.y, place.width, place.height]} className="is-won res-column"><Label text={item.label} width={place.width - 28} height={place.height - 24} size={places?.label ?? 50} /></Card>; })}</>; }
    case 'text': return typed(stage) ? <>{alone(330, 104)}{beside === 'sound' && <Bars />}<Typed box={sided ? [right[0], 409, right[1], 150] : [320, 550, 800, 150]} /></> : <>{alone(330, 104)}{beside === 'sound' && <Bars />}{sideRound('pencil')}</>;
    case 'drawing': return <>{alone(330, 104)}{beside === 'sound' && <Bars />}{sideRound('brush')}</>;
    case 'media': return <>{alone(330, 104)}{beside === 'sound' && <Bars />}{sideRound(roundKind(stage).icon, 'play-beat-in')}</>;
    default: return null;
  }
}

/** What can be voted on, each with the number the phones have too; nobody's name and no votes. */
function Ballot({ state, stage }: Pick<RoundPlayProps, 'state' | 'stage'>) {
  const ballot = stage.ballot ?? []; const text = ballot.every(entry => entry.content.kind === 'text'); const ask = <Ask text={stage.prompt} box={[64, 104, 1312, 96]} size={56} format={stage.promptStyle} />;
  if (text) { const fit = ballot.length <= 4 ? answerTiles(ballot.length, { x: 64, y: 218, width: 1312, height: ballot.length <= 2 ? 252 : 524 }, { gap: 24, columns: 2, mark: 56, label: 46 }).places : (grid => grid.places.map(place => ({ ...place, width: grid.width, height: grid.height })))(cards(ballot.length, 2.4, 0, { left: 64, top: 218, width: 1312, height: 530 }));
    return <>{ask}{ballot.map((entry, index) => { const place = fit[index]!; const s = Math.min(1, place.height / 220); const gap = 34 * s; const pad = 44 * s; return <Card key={entry.submissionId} box={[place.x, place.y, place.width, place.height]} className="is-won be-row" style={{ gap: u(gap), padding: `0 ${u(pad)}` }}>
      <b className="res-head play-accent" style={{ fontSize: f(56 * s) }}>{index + 1}</b><span className="be-grow"><Words text={entry.content.kind === 'text' ? entry.content.text : ''} width={place.width - pad * 2 - gap - 40 * s} height={place.height - 16} largest={46} smallest={14} left line={1.18} /></span></Card>; })}</>; }
  const few = ballot.length <= 4; const grid = few ? null : cards(ballot.length, .72, 60, { left: 64, top: 218, width: 1312, height: 530 }); const places = few ? ballot.map((_, index) => ({ x: 720 - (ballot.length * 334 - 24) / 2 + index * 334, y: 250 })) : grid!.places; const size = few ? 310 : grid!.width;
  return <>{ask}{ballot.map((entry, index) => { const { x, y } = places[index]!; const s = size / 310; const circle = Math.max(34, 84 * s); return <div key={entry.submissionId} className="res-column" style={{ ...at(x, y, size), justifyContent: 'flex-start' }}><span className="be-picture play-whole" style={{ width: u(size), height: u(size) }}><BallotContent sessionId={state.view.sessionId} entry={entry} label={stage.prompt} tile /></span>
    <b className="res-head play-numbered" style={{ width: u(circle), height: u(circle), marginTop: u(few ? 24 : 8), fontSize: f(circle * .52) }}>{index + 1}</b></div>; })}</>;
}
function Wrote({ state, stage }: Pick<RoundPlayProps, 'state' | 'stage'>) {
  const everybody = players(state, stage);  const card = stage.whoWrote; const text = card?.content.kind === 'text' ? card.content.text : null; const many = everybody.length > 10; const box = [120, 126, 1200, many ? 230 : 290] as const;
  return <><Card box={box} className="is-won res-column" style={{ overflow: 'hidden', padding: `0 ${u(60)}` }}>{text !== null ? <Words text={`“${text}”`} width={1040} height={box[3] - 40} largest={76} smallest={18} line={1.15} /> : card && <span className="res-content play-whole"><BallotContent sessionId={state.view.sessionId} entry={{ submissionId: `card-${card.index}`, own: false, content: card.content }} label={stage.prompt} /></span>}</Card>
    <People people={everybody} box={many ? [64, 380, 1312, 370] : [64, 440, 1312, 320]} face={210} gap={80} name={36} /></>;
}
/** Two against each other, and the room bets on who wins; how the bets stand is not told. */
export function DuelBets({ state, stage }: Pick<RoundPlayProps, 'state' | 'stage'>) {
  const duel = stage.duel!; const ids = duel.duelistIds; if (!ids) return <Middle box={[420, 220, 600, 500]}><Asks size={300} /></Middle>;
  return <><Ask text={t('whoWins')} box={[64, 104, 1312, 96]} size={76} />{ids.map((playerId, index) => { const entrant = seat(state, stage, duel.teamIds ? { playerId: null, teamId: duel.teamIds[index]! } : { playerId }); return <div key={entrant.key} className="res-column" style={at(index ? 926 : 114, 240, 400, 460)}>
    <HopFace who={{ entrant, out: false }} size={270} index={index} /><b className="res-cut" style={{ maxWidth: '100%', marginTop: u(22), fontSize: f(48), lineHeight: 1.15 }}>{entrant.name}</b></div>; })}<Middle box={[620, 370, 200, 200]}><Pic name="swords" size={150} color="var(--ac)" /></Middle></>;
}
