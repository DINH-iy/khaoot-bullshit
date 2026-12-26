import { answerMark, type RoomSnapshot } from '@party/contracts';
import type { CSSProperties, ReactNode } from 'react';
import type { IconName } from '../../presentation/icons.js';
import { useLook } from '../../presentation/look.js';
import { Mark } from '../../presentation/mark-icons.js';
import { withRound } from '../../room/question-stage.js';
import { useFresh } from '../fresh.js';
import { personOf, sideOf, type Entrant, type Entry, type Stage } from '../model.js';
import { at, f, Points, Ranking, ResultScreen, u, type TitleLook } from '../parts.js';

/** The rounds that are not minigames, each with its icon and its own one of the style's answer colours (as How it works). */
export const ROUNDS = {
  quiz: { icon: 'circle-help', tint: 2 }, poll: { icon: 'vote', tint: 3 }, number: { icon: 'hash', tint: 5 }, order: { icon: 'list-ordered', tint: 2 }, writing: { icon: 'message-square-text', tint: 6 }, pictures: { icon: 'camera', tint: 6 },
  wrote: { icon: 'venetian-mask', tint: 1 }, about: { icon: 'user', tint: 4 }, likely: { icon: 'users', tint: 3 }, challenge: { icon: 'trophy', tint: 5 }, board: { icon: 'layout-grid', tint: 2 }, scores: { icon: 'trophy', tint: 2 }, votes: { icon: 'vote', tint: 2 }, route: { icon: 'vote', tint: 2 }, duel: { icon: 'swords', tint: 1 },
} as const satisfies Record<string, { icon: IconName; tint: number }>;
export type RoundKind = keyof typeof ROUNDS;
export interface RoundProps { state: RoomSnapshot; stage: Stage }

export interface Who { playerId: string | null; teamId?: string | null }
const NO_ENTRY = { value: null, place: null } as const;
/** Somebody in a round's result: a player, or a team that answered as one, with what the round gave them. */
export function seat(state: RoomSnapshot, stage: Stage, { playerId, teamId = null }: Who, { place = null, winner = false }: { place?: number | null; winner?: boolean } = {}): Entrant {
  const person = playerId ? personOf(state, playerId) : null; const team = !person && teamId ? sideOf(state, stage, teamId) : null; const { reveal } = stage;
  const milli = person ? reveal?.awards.find(award => award.playerId === person.id)?.amountMilli : team ? reveal?.teamAwards.find(award => award.teamId === team.id)?.amountMilli ?? team.members.flatMap(member => reveal?.awards.find(award => award.playerId === member.id)?.amountMilli ?? []).find(amount => amount !== '0') : null;
  return { key: person?.id ?? team?.id ?? '', name: person?.name ?? team?.name ?? '', person, team, place, winner, milli: milli && milli !== '0' ? milli : null, entry: { playerId, teamId, ...NO_ENTRY } as Entry };
}
export const everyone = (state: RoomSnapshot, stage: Stage) => state.players.map(player => seat(state, stage, { playerId: player.id }));

/** One of these rounds on the shared screen: the question small at the top left, what happened, and everyone in it. */
export function RoundScreen({ state, stage, kind, name, title, look = { top: 84, size: 76 }, entrants, value = () => '', facts, wait = 0, icon, tint, children }: RoundProps & { kind: RoundKind; /** The question; else the round's own title. */ name?: string | undefined; title: string; look?: TitleLook; entrants: readonly Entrant[];
  value?: (entrant: Entrant) => string; /** What a screen reader hears before the ranking (the right answer). */ facts?: string | undefined; wait?: number; icon?: IconName; tint?: number; children: ReactNode }) {
  const fresh = useFresh(stage.id); const own = ROUNDS[kind];
  return <ResultScreen icon={icon ?? own.icon} name={withRound(stage, name?.trim() || stage.prompt.trim() || state.view.title)} title={title} look={look} fresh={fresh} paused={state.view.status === 'PAUSED'} wait={wait} tint={{ '--how-tint': `var(--a${tint ?? own.tint})` } as CSSProperties}
    ranking={<><p>{title}</p>{facts && <p>{facts}</p>}<Ranking entrants={entrants} value={value} /></>}>{children}</ResultScreen>;
}

/** An answer's own mark (▲, A, 1…), as its tile in the round had it; nothing in a style without marks. */
export function TileMark({ index, count, size }: { index: number; count: number; size: number }) {
  const { theme } = useLook(); const mark = answerMark(theme, index, count);
  return mark === null ? null : <span className="res-mark" aria-hidden="true" style={{ fontSize: u(size), '--mark': u(size) } as CSSProperties}><Mark text={mark} /></span>;
}
export const tile = (index: number) => `var(--a${index % 8 + 1})`;

/** A team in words: its letter or emoji in its colour, and its name. */
export const TeamName = ({ entrant, size, children }: { entrant: Entrant; size: number; children?: ReactNode }) => <span className="res-teamname" style={{ gap: u(size * .25) }}>
  <span style={{ width: u(size * 1.5), height: u(size * 1.5), background: entrant.team?.color, fontSize: u(size * .86) }}>{entrant.team?.mark}</span><b className="res-cut" style={{ fontSize: f(size) }}>{entrant.name}</b>{children}</span>;

/** What the teams got, where the players answered one by one: a line under the title, only when teams got points. */
export function TeamPoints({ state, stage, top = 186 }: RoundProps & { top?: number }) {
  const awards = (stage.reveal?.teamAwards ?? []).filter(award => award.amountMilli !== '0'); if (!awards.length) return null;
  return <div className="res-faces res-in" style={{ ...at(64, top, 1312, 30), gap: u(30), flexWrap: 'nowrap' }}>{awards.map(award => { const team = seat(state, stage, { playerId: null, teamId: award.teamId }); return <TeamName key={award.teamId} entrant={team} size={18}><Points milli={award.amountMilli} size={16} /></TeamName>; })}</div>;
}
