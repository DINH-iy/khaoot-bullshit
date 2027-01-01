import type { RoomSnapshot } from '@party/contracts';
import { BallotContent } from '../room/vote.js';
import { cards } from '../results/measure.js';
import { at, f, Face, Small, u, Words } from '../results/parts.js';
import { known } from '../results/rounds/card-rounds.js';
import { formatGuess } from '../results/rounds/number.js';
import { seat, tile, TileMark } from '../results/rounds/shared.js';
import type { Stage } from '../results/model.js';
import { Cards, Track } from './games.js';
import { columnsOf, ONE_EACH } from './layout.js';
import { Asks, Card, ClosedCards, Hop, HopFace, Label, People, Pic, type Waiting } from './parts.js';

export interface RoundPictureProps { state: RoomSnapshot; stage: Stage; people: readonly Waiting[] }
const MANY = 8;

/** The answers as they were in the round, all alike: none is right yet. */
export function QuizPicture({ stage, people }: RoundPictureProps) {
  const options = stage.input?.kind === 'choice' ? stage.input.options : []; const many = people.length > MANY; const rows = Math.ceil(options.length / 2); const top = many ? 196 : 206; const room = many ? 260 : 308; const height = (room - 20 * (rows - 1)) / rows; const s = Math.min(1, height / 144);
  return <>{options.map((option, index) => { const wide = options.length % 2 === 1 && index === options.length - 1; const width = wide ? 1312 : 646; return <div key={option.key} className="be-answer" style={{ ...at(index % 2 ? 730 : 64, top + Math.floor(index / 2) * (height + 20), width, height), gap: u(24), padding: `0 ${u(36)}`, background: tile(index) }}>
    <TileMark index={index} count={options.length} size={40 * Math.max(.6, s)} /><Label text={option.label} width={width - 140} height={height - 10} size={50 * Math.max(.5, s)} left /></div>; })}
    {many ? <People people={people} box={[64, 476, 1312, 290]} face={136} gap={70} name={26} /> : <People people={people} box={[64, 540, 1312, 220]} face={136} gap={70} name={26} />}</>;
}
/** A poll's answers, or where the party could go. */
export function PollPicture({ stage, people }: RoundPictureProps) {
  const options = stage.route?.options ?? (stage.input?.kind === 'choice' ? stage.input.options : []); const rows = options.length > 6 ? 2 : 1; const across = Math.ceil(options.length / rows); const width = (1312 - 24 * (across - 1)) / across; const height = (280 - 16 * (rows - 1)) / rows;
  return <>{options.map((option, index) => <div key={option.key} className="be-answer res-column" style={{ ...at(64 + index % across * (width + 24), 214 + Math.floor(index / across) * (height + 16), width, height), gap: u(rows > 1 ? 4 : 18), padding: `0 ${u(14)}`, background: tile(index) }}>
    <TileMark index={index} count={options.length} size={rows > 1 ? 30 : 54} /><Label text={option.label} width={width - 28} height={height - (rows > 1 ? 50 : 110)} size={rows > 1 ? 34 : 54} /></div>)}<People people={people} box={[64, 540, 1312, 224]} face={130} gap={76} name={26} /></>;
}
export function NumberPicture({ stage, people }: RoundPictureProps) { const input = stage.input?.kind === 'number' ? stage.input : null; return <Track people={people} from={input ? formatGuess(input.min, input.unit) : ''} to={input ? formatGuess(input.max, input.unit) : ''} size={26} asks />; }
/** The things to order, in the round's own mixed order. */
export function OrderPicture({ stage, people }: RoundPictureProps) {
  const items = stage.input?.kind === 'order' ? stage.input.items : []; const width = (1312 - 24 * (items.length - 1)) / Math.max(1, items.length); const s = Math.min(1, width / 310);
  return <>{items.map((item, index) => <Card key={item.key} box={[64 + index * (width + 24), 214, width, 280]} className="is-won res-column"><span style={{ position: 'absolute', left: u(22 * s), top: u(12) }}><Asks size={56 * Math.max(.7, s)} /></span><Label text={item.label} width={width - 28} height={150} size={42} /></Card>)}<People people={people} box={[64, 540, 1312, 224]} face={130} gap={76} name={26} /></>;
}
const LINES = [100, 86, 96, 50];
/** Everybody's answer face down, with its maker on it. */
export const MadePicture = ({ stage, people }: RoundPictureProps) => people.length > ONE_EACH ? <ClosedCards people={people} /> : <Cards people={people} picture={stage.input?.kind === 'media' ? <Pic name="camera" size={170} /> : stage.input?.kind === 'drawing' ? <Pic name="pencil" size={170} /> : <span className="res-column" style={{ alignItems: 'flex-start', gap: u(22), width: u(200) }}>{LINES.map(width => <i key={width} className="be-line" style={{ width: `${width}%`, height: u(16) }} />)}</span>} />;
/** What is voted on, with its hearts still closed; the makers stay secret. */
export function BallotPicture({ state, stage }: RoundPictureProps) {
  const ballot = stage.ballot ?? []; const text = ballot.every(entry => entry.content.kind === 'text');
  if (!text) { const few = ballot.length <= 4; const row = few ? columnsOf(ballot.length, 306, 330, 1296) : null; const fit = row ? null : cards(ballot.length, .74, 90); const places = row ? row.lefts.map(x => ({ x, y: 222, width: 306 })) : fit!.places.map(place => ({ ...place, width: fit!.width }));
    return <>{places.map(({ x, y, width }, index) => { const s = width / 306; const entry = ballot[index]!; return <div key={entry.submissionId} className="res-column" style={{ ...at(x, y, width), justifyContent: 'flex-start' }}><span className="be-picture" style={{ width: u(width), height: u(width) }}><BallotContent sessionId={state.view.sessionId} entry={entry} label={stage.prompt} tile /></span>
      <span className="res-row-in" style={{ gap: u(12 * s), marginTop: u(28 * Math.min(1, s * s)) }}><Pic name="heart" size={60 * s} color="#ff6b6b" full /><Asks size={60 * s} color="var(--t)" /></span></div>; })}</>; }
  const fit = ballot.length <= 4 ? { width: 644, height: 250, places: ballot.map((_, index) => ({ x: ballot.length % 2 && index === ballot.length - 1 ? 398 : 64 + index % 2 * 668, y: 206 + Math.floor(index / 2) * 270 })) } : cards(ballot.length, 2.4, 200); const s = Math.min(1, fit.height / 250);
  return <>{fit.places.map((place, index) => { const entry = ballot[index]!; return <Card key={entry.submissionId} box={[place.x, place.y, fit.width, fit.height]} className="is-won be-row" style={{ gap: u(24 * s), padding: `0 ${u(40 * s)}` }}><span className="be-grow"><Words text={entry.content.kind === 'text' ? entry.content.text : ''} width={fit.width - 214 * s} height={fit.height - 24} largest={38} smallest={14} left /></span>
    <span className="res-row-in" style={{ flex: 'none', gap: u(12 * s) }}><Pic name="heart" size={54 * s} color="#ff6b6b" full /><Asks size={54 * s} color="var(--t)" /></span></Card>; })}</>;
}
/** The words of Who wrote this? again, and everybody who could have. */
export function WrotePicture({ state, stage, people }: RoundPictureProps) {
  const card = stage.whoWrote; const text = card?.content.kind === 'text' ? card.content.text : null;
  return <><Card box={[170, 206, 1100, 220]} className="is-won res-column" style={{ overflow: 'hidden' }}>{text !== null ? <Words text={`“${text}”`} width={980} height={190} largest={52} smallest={18} line={1.25} /> : card && <span className="res-content"><BallotContent sessionId={state.view.sessionId} entry={{ submissionId: `card-${card.index}`, own: false, content: card.content }} label={stage.prompt} /></span>}</Card>
    <People people={people} box={[64, 450, 1312, 290]} face={190} gap={90} name={30} /></>;
}
export const aboutWho = (state: RoomSnapshot, stage: Stage) => { const card = stage.aboutPlayer!; return known(state, stage, card.subjectId, [{ id: card.subjectId, name: card.name ?? '' }]); };
export function AboutPicture({ state, stage, people }: RoundPictureProps) {
  const card = stage.aboutPlayer!; const who = aboutWho(state, stage); const { options } = card; const height = Math.min(116, (512 - 16 * (options.length - 1)) / options.length); const s = height / 116; const others = people.filter(person => person.entrant.key !== who.key);
  return <><div className="res-column" style={at(64, 206, 400, 530)}><HopFace who={{ entrant: who, out: false }} size={300} index={0} /><b className="res-cut" style={{ maxWidth: '100%', marginTop: u(8), fontSize: f(42), lineHeight: 1.15 }}>{who.name}</b></div>
    {options.map((option, index) => <div key={index} className="be-answer" style={{ ...at(500, 212 + index * (height + 16), 876, height), gap: u(24), padding: `0 ${u(34)}`, background: tile(index) }}><TileMark index={index} count={options.length} size={38 * s} /><Label text={option} width={740} height={height - 8} size={44 * Math.max(.6, s)} left /></div>)}
    {/* The faces that walk to their answer in the result, without a word about what they chose. */}
    <span className="be-hidden" aria-hidden="true">{others.slice(0, 40).map(person => <Small key={person.entrant.key} entrant={person.entrant} size={40} delay={0} />)}</span></>;
}
export const LikelyPicture = ({ people }: RoundPictureProps) => <><People people={people} box={[64, 230, 1312, 300]} face={200} gap={54} name={32} /><div className="res-row-in" style={{ ...at(320, 570, 800, 130), justifyContent: 'center', gap: u(18) }}><Pic name="vote" size={80} color="var(--ac)" /><Asks size={100} /></div></>;
/** The prizes that can be won, while the host judges. */
export function ChallengePicture({ stage, people }: RoundPictureProps) {
  const criteria = stage.challenge?.criteria ?? []; const names = criteria.length ? criteria.map(criterion => criterion.name) : ['']; const fit = names.length <= 3 ? { width: 420, height: 280, places: columnsOf(names.length, 420, 446).lefts.map(x => ({ x, y: 214 })) } : cards(names.length, 1.5, 130, { left: 64, top: 206, width: 1312, height: 300 }); const s = Math.min(1, fit.height / 280);
  return <>{fit.places.map((place, index) => <Card key={index} box={[place.x, place.y, fit.width, fit.height]} className="is-won res-column" style={{ gap: u(22 * s) }}><span className="be-prize" style={{ width: u(120 * s), height: u(120 * s), borderRadius: u(34 * s) }}><Pic name="trophy" size={70 * s} /></span>{names[index] && <Label text={names[index]} width={fit.width - 40 * s} height={fit.height - 160 * s} size={40 * Math.max(.5, s)} />}</Card>)}
    <People people={people} box={[64, 532, 1312, 224]} face={130} gap={76} name={26} /></>;
}
/** Two against each other, while the host says who won. Everybody who bet knows that themselves. */
export function DuelPicture({ state, stage }: RoundPictureProps) {
  const duel = stage.duel!; const pair = duel.duelistIds!.map((playerId, index) => seat(state, stage, duel.teamIds ? { playerId: null, teamId: duel.teamIds[index]! } : { playerId }));
  return <>{pair.map((entrant, index) => <Card key={entrant.key} box={[index ? 966 : 64, 206, 410, 530]} className="is-won res-column"><Hop index={index}><Face entrant={entrant} size={230} /></Hop><b className="res-cut" style={{ maxWidth: '90%', marginTop: u(10), fontSize: f(40), lineHeight: 1.15 }}>{entrant.name}</b></Card>)}
    <div className="res-middle" style={at(500, 206, 440, 530)}><Asks size={260} /></div></>;
}
