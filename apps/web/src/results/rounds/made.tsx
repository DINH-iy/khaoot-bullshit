import type { RoomSnapshot } from '@party/contracts';
import { Icon } from '../../presentation/icons.js';
import { MadeThing } from '../../room/showcase/screen.js';
import type { ShowEntry } from '../../room/showcase/entries.js';
import { NobodyResult } from '../cases.js';
import { WorksResult } from '../games/works.js';
import { arrival, cards, FEW, fitFaces } from '../measure.js';
import type { Entrant, Stage } from '../model.js';
import { at, Crown, f, Face, More, Points, u, when, Words } from '../parts.js';
import { counted, resultText as t } from '../words.js';
import { everyone, RoundScreen, seat, type RoundProps } from './shared.js';

/** Something somebody made or wrote, with its maker standing on it. `votes`: null when nobody could vote. */
export interface Made { entrant: Entrant; text: string | null; show: ShowEntry | null; votes: number | null }
type TextAnswer = Extract<NonNullable<NonNullable<Stage['reveal']>['answer']>, { kind: 'text' }>;

const voted = (made: readonly Made[]) => made.some(entry => (entry.votes ?? 0) > 0);
/** The made things of a revealed vote, upload or drawing round. A card the host shows without its maker has nobody on it. */
export function madeOf(state: RoomSnapshot, stage: Stage, shows: readonly ShowEntry[]): Made[] {
  const top = Math.max(0, ...shows.map(entry => entry.votes ?? 0));
  return shows.map(entry => { const votes = entry.votes; const winner = votes !== null && top > 0 && votes === top; const entrant = seat(state, stage, entry, { winner, place: votes === null || !top ? 1 : 1 + shows.filter(other => (other.votes ?? 0) > votes).length });
    return { entrant: { ...entrant, key: entry.key, ...(entry.unnamed ? { name: '', person: null, team: null } : {}) }, text: entry.text, show: entry, votes }; }).sort((a, b) => (b.votes ?? 0) - (a.votes ?? 0));
}
export const writtenOf = (state: RoomSnapshot, stage: Stage, answer: TextAnswer): Made[] => answer.entries.map(entry => ({ entrant: { ...seat(state, stage, entry, { place: 1 }), key: entry.submissionId }, text: entry.text, show: null, votes: null }));

function titleOf(made: readonly Made[], writing: boolean): string {
  if (!made.length) return t('sentNone'); const winners = made.filter(entry => entry.entrant.winner);
  if (made[0]!.votes === null) return t(writing ? 'wroteAll' : 'madeAll');
  return !winners.length ? t('relayNone') : winners.length === 1 ? winners[0]!.entrant.name ? t(writing ? 'writeOne' : 'heartsOne', { name: winners[0]!.entrant.name }) : t(writing ? 'wroteAll' : 'madeAll') : winners.length === 2 ? t('tie') : counted('tieMany', { count: winners.length });
}
const Hearts = ({ votes, size, icon, gap = 10 }: { votes: number; size: number; icon: number; gap?: number }) => <span className="res-hearts" style={{ gap: u(gap), fontSize: f(size) }}><i style={{ width: u(icon), height: u(icon) }}><Icon name="heart" /></i>{votes}</span>;
const Nobody = ({ state, stage, writing }: RoundProps & { writing: boolean }) => <RoundScreen state={state} stage={stage} kind={writing ? 'writing' : 'pictures'} title={t('sentNone')} look={{ top: 110, size: 92 }} entrants={[]}><NobodyResult people={everyone(state, stage)} icon={writing ? 'message-square-text' : 'camera'} sentence={t('noplayLine')} tilted={false} /></RoundScreen>;
/** What the host's judging named (“Funniest”), beside a maker. */
const wonNames = (stage: Stage, entrant: Entrant) => (stage.challenge?.criteria ?? []).filter(criterion => entrant.person ? criterion.playerIds.includes(entrant.person.id) : entrant.team && criterion.teamIds.includes(entrant.team.id)).map(criterion => criterion.name).join(' · ');

/** Photos, videos and drawings: a card each with its maker on it, the most hearts biggest. Without a vote everybody's the same size. */
export function PicturesResult({ state, stage, made }: RoundProps & { made: readonly Made[] }) {
  if (!made.length) return <Nobody state={state} stage={stage} writing={false} />;
  const { sessionId } = state.view; const byKey = new Map(made.map(entry => [entry.entrant.key, entry])); const picture = (entry: Made) => entry.show?.kind === 'text' ? <span className="res-words" style={{ padding: '8%', fontSize: f(26) }}>{entry.text}</span> : entry.show && <MadeThing sessionId={sessionId} entry={entry.show} still />;
  const words = (entrant: Entrant) => { const votes = byKey.get(entrant.key)?.votes; return votes === null || votes === undefined ? wonNames(stage, entrant) : t(votes === 1 ? 'labelVote' : 'labelVotes', { count: votes }); };
  const people = made.map(entry => entry.entrant);
  return <RoundScreen state={state} stage={stage} kind="pictures" title={titleOf(made, false)} entrants={people} value={words}>
    {voted(made) ? <WorksResult entrants={people} media label={entrant => <Hearts votes={byKey.get(entrant.key)?.votes ?? 0} {...(people.length <= FEW.works ? { size: entrant.winner ? 56 : 40, icon: 44 } : entrant === people[0] ? { size: 54, icon: 44, gap: 8 } : { size: 28, icon: 26, gap: 8 })} />} work={entrant => picture(byKey.get(entrant.key)!)} />
      : <Equal made={made} shape={1} least={96} card={entry => <span className={`res-card res-work is-media${entry.show?.kind === 'drawing' ? ' is-paper' : ''}`} style={{ position: 'absolute', inset: 0 }}>{picture(entry)}</span>} stage={stage} />}
  </RoundScreen>;
}

/** Everybody's own card, all the same size: nobody won. The maker stands in the corner, with a name while there is room. */
function Equal({ made, shape, least, card, stage }: { made: readonly Made[]; shape: number; least: number; card: (entry: Made, width: number, height: number) => React.ReactNode; stage: Stage }) {
  const named = made.length <= 8; const fit = cards(made.length, shape, least, { left: 78, top: 206, width: 1298, height: named ? 496 : 540 }); const face = Math.max(40, Math.min(92, fit.width * (shape > 1.2 ? .2 : .3)));
  return <>{made.slice(0, fit.shown).map((entry, index) => { const place = fit.places[index]!; const { entrant } = entry; return <div key={entrant.key} className="res-in" style={{ ...at(place.x, place.y, fit.width, fit.height), ...when(arrival(index, fit.shown)) }}>
    {card(entry, fit.width, fit.height)}
    <span className="res-foot" style={{ left: u(-12), right: 0, bottom: u(named ? -Math.min(48, face * .5) : -8), gap: u(12) }}><Face entrant={entrant} size={face} />{named ? <span className="res-by" style={{ gap: u(10), paddingTop: u(face * .5) }}><b className="res-cut" style={{ fontSize: f(24) }}>{entrant.name}</b><span className="res-value res-cut" style={{ fontSize: f(20) }}>{wonNames(stage, entrant)}</span><Points milli={entrant.milli} size={20} /></span>
      : entrant.milli && <Points milli={entrant.milli} size={16} />}</span></div>; })}<More count={fit.more} style={{ position: 'absolute', right: u(64), top: u(742) }} /></>;
}

/** What everybody wrote: with votes the winner's words big and the next three beside it, then the others with their votes. */
export function WritingResult({ state, stage, made }: RoundProps & { made: readonly Made[] }) {
  if (!made.length) return <Nobody state={state} stage={stage} writing />;
  const winners = made.filter(entry => entry.entrant.winner); const label = new Map(made.map(entry => [entry.entrant.key, [entry.text, entry.votes === null ? wonNames(stage, entry.entrant) : t(entry.votes === 1 ? 'labelVote' : 'labelVotes', { count: entry.votes })].filter(Boolean).join(', ')]));
  const screen = (children: React.ReactNode) => <RoundScreen state={state} stage={stage} kind="writing" title={titleOf(made, true)} entrants={made.map(entry => entry.entrant)} value={entrant => label.get(entrant.key) ?? ''}>{children}</RoundScreen>;
  if (winners.length !== 1) return screen(<WrittenCards made={made} stage={stage} />);
  const [first, ...others] = made as [Made, ...Made[]]; const many = others.length > 3; const next = others.slice(0, 3); const rest = others.slice(3); const card = many ? { height: 330, top: 206, face: 470, step: 146, tall: 132 } : { height: 440, top: 220, face: 590, step: 178, tall: 158 };
  const room = card.height - (many ? 80 : 110); const row = fitFaces(rest.length, 1312, 66, { largest: 44, gap: 6 }); const text = first.text ?? '';
  return screen(<>
    <div className="res-card is-won res-column res-in" style={{ ...at(64, card.top, others.length ? 760 : 1312, card.height), padding: `0 ${u(60)} ${u(text.length > 60 ? 60 : 0)}`, ...when(0) }}><Words text={text} width={others.length ? 620 : 1180} height={room} largest={58} smallest={20} line={1.18} /></div>
    <div className="res-row-in res-in" style={{ ...at(90, card.face, 700, 170), gap: u(22), ...when(1.3) }}><span style={{ position: 'relative' }}><Crown size={60} style={{ position: 'absolute', left: u(44), top: u(-42) }} /><Face entrant={first.entrant} size={150} /></span>
      <span className="res-row-in" style={{ gap: u(18), marginTop: u(66) }}><b className="res-cut" style={{ fontSize: f(38), maxWidth: u(300) }}>{first.entrant.name}</b><Hearts votes={first.votes ?? 0} size={40} icon={38} /><Points milli={first.entrant.milli} size={30} /></span></div>
    {next.map((entry, index) => { const words = entry.text ?? ''; return <div key={entry.entrant.key} className="res-card res-row res-in" style={{ ...at(864, card.top + index * card.step, 512, card.tall), gap: u(18), padding: `0 ${u(22)}`, ...when(arrival(index + 1, 4)) }}><Face entrant={entry.entrant} size={92} />
      <span className="res-lines-of"><Words text={words} width={350} height={card.tall - 52} largest={27} smallest={14} left /><span className="res-row-in" style={{ gap: u(10) }}><b className="res-cut res-value" style={{ fontSize: f(22) }}>{entry.entrant.name}</b><Hearts votes={entry.votes ?? 0} size={22} icon={22} gap={6} /><Points milli={entry.entrant.milli} size={19} /></span></span></div>; })}
    {many && <div className="res-faces" style={{ ...at(64, 664, 1312, 96), gap: u(6), alignItems: 'center' }}>{rest.slice(0, row.shown).map((entry, index) => <span key={entry.entrant.key} className="res-column res-in" style={{ gap: u(2), flex: 'none', ...when(arrival(index, row.shown, .3)) }}><Face entrant={entry.entrant} size={row.size} /><b className={entry.votes ? undefined : 'res-value'} style={{ fontSize: u(17), lineHeight: 1.2 }}>{entry.votes}</b></span>)}<More count={row.more} /></div>}
  </>);
}
/** Everybody's words side by side: no vote, no votes, or several winners. */
function WrittenCards({ made, stage }: { made: readonly Made[]; stage: Stage }) {
  if (made.length > 15) return <SmallCards made={made} />;
  const fit = cards(made.length, 2.1, 210, { left: 64, top: 206, width: 1312, height: 544 }); const small = Math.min(1, fit.width / 420); const face = Math.max(40, 84 * small); const foot = Math.max(44, 64 * small);
  return <>{made.slice(0, fit.shown).map((entry, index) => { const place = fit.places[index]!; const { entrant } = entry; const words = entry.text ?? ''; const pad = 24 * small; const room = fit.height - foot - pad * 1.6;
    return <div key={entrant.key} className={`res-card res-written res-in${entrant.winner ? ' is-won' : ''}`} style={{ ...at(place.x, place.y, fit.width, fit.height), padding: `${u(pad * .8)} ${u(pad)}`, ...when(arrival(index, fit.shown)) }}>
      <span className="res-written-room"><Words text={words} width={fit.width - pad * 2} height={room} largest={Math.max(18, 48 * Math.min(1.1, fit.width / 640))} smallest={13} /></span>
      <span className="res-row-in" style={{ height: u(foot), gap: u(12 * small) }}><span style={{ position: 'relative' }}>{entrant.winner && <Crown size={face * .45} style={{ position: 'absolute', left: u(face * .28), top: u(-face * .3) }} />}<Face entrant={entrant} size={Math.min(face, foot)} /></span><b className="res-cut" style={{ fontSize: f(Math.max(16, 26 * small)) }}>{entrant.name}</b>
        <span className="res-cut res-value" style={{ fontSize: f(Math.max(14, 20 * small)) }}>{wonNames(stage, entrant)}</span><span style={{ flex: 1 }} />{entry.votes !== null && voted(made) && <Hearts votes={entry.votes} size={Math.max(18, 26 * small)} icon={Math.max(18, 26 * small)} gap={6} />}<Points milli={entrant.milli} size={Math.max(16, Math.round(24 * small))} /></span></div>; })}
    <More count={fit.more} style={{ position: 'absolute', right: u(64), top: u(742) }} /></>;
}
/** From sixteen on: the face beside the words, as the small cards of a vote. */
function SmallCards({ made }: { made: readonly Made[] }) {
  const across = made.length > 40 ? 6 : made.length > 21 ? 5 : 4; const fit = cards(made.length, (1312 - 12 * (across - 1)) / across / Math.min(120, (544 - 12 * (Math.ceil(made.length / across) - 1)) / Math.ceil(made.length / across)), 150); const face = Math.min(60, fit.height * .6); const low = fit.height < 70;
  return <>{made.slice(0, fit.shown).map((entry, index) => { const place = fit.places[index]!; const { entrant } = entry; const hearts = entry.votes !== null && voted(made); const wide = fit.width - face - 34;
    return <div key={entrant.key} className={`res-card res-row res-in${entrant.winner ? ' is-won' : ''}`} style={{ ...at(place.x, place.y, fit.width, fit.height), gap: u(10), padding: `0 ${u(12)}`, ...when(arrival(index, fit.shown)) }}><span style={{ position: 'relative' }}><Face entrant={entrant} size={face} />{entrant.winner && <Crown size={face * .5} style={{ position: 'absolute', left: u(face * .25), top: u(-face * .34) }} />}</span>
      <span className="res-lines-of" style={{ gap: u(2) }}><Words text={entry.text ?? ''} width={wide} height={fit.height - (low ? 24 : 34)} largest={20} smallest={12} left />
        <span className="res-row-in" style={{ gap: u(8) }}><b className="res-cut res-value" style={{ fontSize: f(low ? 13 : 16) }}>{entrant.name}</b>{hearts && <Hearts votes={entry.votes!} size={low ? 13 : 16} icon={14} gap={4} />}{!low && <Points milli={entrant.milli} size={16} />}</span></span></div>; })}
    <More count={fit.more} style={{ position: 'absolute', right: u(64), top: u(742) }} /></>;
}
