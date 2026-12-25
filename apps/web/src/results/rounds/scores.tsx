import type { RoomSnapshot } from '@party/contracts';
import type { CSSProperties, ReactNode } from 'react';
import { formatPoints } from '../../room/results.js';
import { NobodyResult } from '../cases.js';
import { LanesResult } from '../games/lanes.js';
import { personOf, placeOf, sideOf, type Entrant, type Entry, type Stage } from '../model.js';
import { Ranking, ResultScreen } from '../parts.js';
import { useFresh } from '../fresh.js';
import { resultText as t } from '../words.js';
import { ROUNDS } from './shared.js';

type Row = { entrant: Entrant; total: bigint };
const standing = (key: string, name: string, extra: Partial<Entrant>): Entrant => ({ key, name, person: null, team: null, place: null, winner: false, milli: null, entry: { playerId: null, teamId: null, value: null, place: null } as Entry, ...extra });
const ranked = (rows: Row[]) => { const totals = rows.map(row => Number(row.total)); return rows.map(row => ({ ...row, entrant: { ...row.entrant, place: placeOf(Number(row.total), totals), winner: row.total > 0n && Number(row.total) === Math.max(...totals) } })).sort((a, b) => a.total === b.total ? a.entrant.name.localeCompare(b.entrant.name) : a.total > b.total ? -1 : 1); };

/** The standings now: every player with their total and what the last round gave them, and every team. */
export function standingsOf(state: RoomSnapshot): { players: Row[]; teams: Row[] } {
  const totals = new Map(state.view.standings.map(row => [row.playerId, BigInt(row.amountMilli)])); const gains = new Map((state.view.lastAwards ?? []).map(row => [row.playerId, row.amountMilli]));
  const players = [...new Set([...state.players.map(player => player.id), ...totals.keys()])].map(id => { const person = personOf(state, id); const gain = gains.get(id); return { entrant: standing(id, person.name, { person, milli: gain && gain !== '0' ? gain : null }), total: totals.get(id) ?? 0n }; });
  const teams = state.view.teamStandings.map(row => ({ entrant: standing(row.teamId, row.name, { team: sideOf(state, state.view.stage ?? ({} as Stage), row.teamId) }), total: BigInt(row.amountMilli) }));
  return { players: ranked(players), teams: ranked(teams) };
}
/** Who is in front: somebody new, still the same, two at once, or nobody yet. */
export function scoresTitle(rows: readonly Row[], teams: boolean): string {
  const [first, second] = rows; if (!first || first.total <= 0n) return t('scoresNone'); if (rows.filter(row => row.total === first.total).length > 1) return t('scoresTie'); const { name } = first.entrant;
  if (teams) return t('scoresAhead', { name, points: formatPoints(String(first.total - (second?.total ?? 0n))) });
  const before = rows.map(row => row.total - BigInt(row.entrant.milli ?? '0')); return t(before.slice(1).every(total => total < before[0]!) ? 'scoresStay' : 'scoresLead', { name });
}
/** The scoreboard on the shared screen: lanes as long as the total, this round's points beside it. `both`: the teams, and every player under them. */
export function ScoresResult({ state, show, heading, extra, id }: { state: RoomSnapshot; show: 'players' | 'teams' | 'both'; heading: ReactNode; /** Reactions on the faces. */ extra?: ((entrant: Entrant) => ReactNode) | undefined; id: string }) {
  const { players, teams } = standingsOf(state); const team = show !== 'players' && teams.length > 0; const rows = team ? teams : players; const total = new Map([...players, ...teams].map(row => [row.entrant.key, row.total])); const most = Number(rows[0]?.total ?? 0n); const fresh = useFresh(id);
  const title = scoresTitle(rows, team); const label = (entrant: Entrant) => formatPoints(String(total.get(entrant.key) ?? 0n)); const nobody = rows.every(row => row.total === 0n);
  const everyone = [...(team ? teams : []), ...(team && show === 'teams' ? [] : players)].map(row => row.entrant);
  return <ResultScreen icon="trophy" name={heading as string} title={title} look={nobody ? { top: 110, size: 92 } : { top: 86, size: 78 }} fresh={fresh} paused={state.view.status === 'PAUSED'} tint={{ '--how-tint': `var(--a${ROUNDS.scores.tint})` } as CSSProperties} ranking={<><p>{title}</p><Ranking entrants={everyone} value={label} /></>}>
    {nobody ? <NobodyResult people={players.map(row => ({ ...row.entrant, winner: false }))} icon="trophy" sentence="" tilted={false} />
      : <LanesResult entrants={rows.map(row => row.entrant)} label={label} share={entrant => most > 0 ? Math.max(0, Number(total.get(entrant.key) ?? 0n)) / most : 0} extra={extra} foot={team && show === 'both' ? { entrants: players.map(row => row.entrant), word: label } : undefined} />}
  </ResultScreen>;
}
