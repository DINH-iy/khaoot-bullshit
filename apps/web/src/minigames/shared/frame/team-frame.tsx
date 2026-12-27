import type { CSSProperties, ReactNode } from 'react';
import { defaultLook, isStepMinigame, MINIGAMES, type MinigameSettings, type RoomSnapshot } from '@party/contracts';
import { translate, useTexts } from '../../../i18n/texts.js';
import { ordinal } from '../../../i18n/ordinal.js';
import { Avatar } from '../../../players/avatar.js';
import { TeamBadge } from '../../../room/question-stage.js';
import { minigameOff, minigameShort } from '../result-label.js';
import './team-frame.css';

// A minigame played in teams (boards MgPhoneTeam, MgPhoneTeamResult, MgTvTeamPlay, MgTvTeamResult): the same game,
// with every team as one side. The server combines the members' results by the scene's rule (best, average or total).

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Answer = Extract<NonNullable<Stage['reveal']>['answer'], { kind: 'minigame' }>;
export type TeamRule = 'best' | 'average' | 'total';

/** The scene's rule; as on the server (rules.ts teamValue), a total only adds up where higher is better, otherwise it averages. */
export function teamRule(stage: Stage): TeamRule {
  const rule = stage.minigame?.teamResult ?? 'average'; const game = stage.minigame?.game;
  return rule === 'total' && (!game || MINIGAMES[game].better !== 'higher') ? 'average' : rule;
}
/** A team round whose team score combines the members' own results (not a captain's play, a shared board or drawing). */
export function teamScored(stage: Stage | null | undefined): stage is Stage {
  const game = stage?.minigame?.game;
  return Boolean(game && stage!.teams && !stage!.teams.forming && stage!.teams.answers !== 'captain' && !isStepMinigame(game)
    && game !== 'relay-drawing' && game !== 'draw-together' && game !== 'undercover' && MINIGAMES[game].better !== 'none');
}
/** The teams that play (a team with nobody in it sits out). */
const playing = (stage: Stage) => (stage.teams?.teams ?? []).filter(team => team.teamId && team.memberIds.length > 0);

/** A team's score from its members' results, as the server combines them (rules.ts teamValue): best, rounded average or total. */
export function combine(rule: TeamRule, values: number[]): number {
  if (!values.length) return 0;
  return rule === 'best' ? Math.max(...values) : rule === 'total' ? values.reduce((sum, value) => sum + value, 0) : Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}

/** Tap race live: every team's score now, from its members' taps (a member who has not tapped yet does not count). */
export function liveTeams(stage: Stage, counts: readonly { playerId: string; count: number }[]) {
  const rule = teamRule(stage); const byPlayer = new Map(counts.map(entry => [entry.playerId, entry.count]));
  return playing(stage).map(team => ({ team, value: combine(rule, team.memberIds.flatMap(id => byPlayer.has(id) ? [byPlayer.get(id)!] : [])) }))
    .sort((a, b) => b.value - a.value || a.team.index - b.team.index);
}

/** “avg 131”, “best 151”, “total 524”: a team's score with the rule in front. */
export function useTeamValue() {
  const k = useTexts('minigame-kit');
  return (rule: TeamRule, value: ReactNode) => k(rule === 'best' ? 'teamBest' : rule === 'total' ? 'teamTotal' : 'teamAvg', { value: value as string });
}

/** Board MgTvTeamPlay: one wide lane per team in its colour, its members' faces under the name, the score on the bar. */
export function MinigameTeamRace({ state, stage, progress }: { state: RoomSnapshot; stage: Stage; progress: readonly { playerId: string; count: number }[] }) {
  const k = useTexts('minigame-kit'); const value = useTeamValue(); const rule = teamRule(stage);
  const rows = liveTeams(stage, progress); const most = Math.max(1, ...rows.map(row => row.value));
  const player = (id: string) => state.players.find(entry => entry.id === id);
  return <div className="mg-team-race">
    <ol className="mg-team-lanes" aria-label={k('teamsLabel')}>{rows.map((row, index) => <li key={row.team.teamId} className="mg-team-lane" style={{ '--lane': row.team.color } as CSSProperties}>
      <span className="mg-lane-place">{index + 1}</span>
      <TeamBadge team={row.team} />
      <span className="mg-team-who"><span className="mg-team-name">{row.team.name}</span>
        <span className="mg-team-faces" aria-hidden="true">{row.team.memberIds.slice(0, 6).map(id => <Avatar key={id} look={player(id)?.look ?? defaultLook(id)} size={24} />)}</span></span>
      <span className="mg-team-track"><span className="mg-lane-bar" style={{ width: `${Math.round(row.value / most * 100)}%` }} /><span className="mg-team-value">{value(rule, row.value)}</span></span>
    </li>)}</ol>
    <p className="mg-team-rule">{k(rule === 'best' ? 'teamScreenBest' : rule === 'total' ? 'teamScreenTotal' : 'teamScreenAverage')}</p>
  </div>;
}

/**
 * Your team's place and score while it's live (“2nd · avg 131”, page 50), for the line under the round's name; null before
 * anyone in the team scored. How the team score counts is in How to play.
 */
export function teamNow(stage: Stage | null | undefined, selfId: string | null, progress?: readonly { playerId: string; count: number }[] | undefined) {
  if (!stage || !teamScored(stage) || !progress?.length) return null;
  const team = playing(stage).find(entry => selfId && entry.memberIds.includes(selfId)); if (!team) return null;
  const rows = liveTeams(stage, progress); const at = rows.findIndex(row => row.team.teamId === team.teamId); const rule = teamRule(stage);
  return at >= 0 && rows[at]!.value > 0 ? `${ordinal(at + 1)} · ${translate('minigame-kit', rule === 'best' ? 'teamBest' : rule === 'total' ? 'teamTotal' : 'teamAvg', { value: rows[at]!.value })}` : null;
}

/**
 * Board MgPhoneTeamResult: “Sharks win!” or the team's place, what each member got with the team's score, then
 * your own result, the best in your team, the team's score and how far ahead of (or behind) the next team.
 */
export function useTeamResult(state: RoomSnapshot, stage: Stage, answer: Answer, format: (value: number | null) => ReactNode) {
  const selfId = state.selfPlayerId;
  const k = useTexts('minigame-kit'); const rule = teamRule(stage);
  const team = playing(stage).find(entry => selfId && entry.memberIds.includes(selfId));
  const row = team && answer.entries.find(entry => !entry.playerId && entry.teamId === team.teamId);
  if (!team || !row || row.place === null) return null;
  const members = answer.entries.filter(entry => entry.playerId && team.memberIds.includes(entry.playerId) && entry.value !== null);
  const own = members.find(entry => entry.playerId === selfId);
  const { game } = answer; const settings = (stage.minigame?.settings ?? MINIGAMES[game].defaults) as MinigameSettings;
  const off = (entry: { value: number | null }) => minigameOff(game, entry.value ?? 0, settings); const short = (value: number) => minigameShort(game, value, settings);
  const best = [...members].sort((a, b) => MINIGAMES[game].better === 'lower' ? off(a) - off(b) : off(b) - off(a))[0];
  const teams = answer.entries.filter(entry => !entry.playerId && entry.teamId && entry.place !== null).sort((a, b) => a.place! - b.place!);
  const next = row.place === 1 ? teams.find(entry => entry.teamId !== team.teamId) : teams.filter(entry => entry.place! < row.place!).at(-1);
  const nextTeam = next && stage.teams?.teams.find(entry => entry.teamId === next.teamId);
  const gap = next && row.value !== null && next.value !== null ? Math.abs(row.value - next.value) : null;
  const sign = row.place === 1 ? '+' : '−';
  return {
    title: row.place === 1 ? k('teamWin', { team: team.name }) : k('teamPlaceOf', { team: team.name, place: row.place }),
    sub: k('teamEach', { result: k(rule === 'best' ? 'teamLongBest' : rule === 'total' ? 'teamLongTotal' : 'teamLongAverage', { value: String(format(row.value)) }) }),
    facts: [
      [k(game === 'tap-race' ? 'teamYourTaps' : 'teamYours'), own ? short(off(own)) : '—'],
      [k('teamBestIn'), best ? `${state.players.find(player => player.id === best.playerId)?.displayName ?? '—'} · ${short(off(best))}` : '—'],
      [k(rule === 'best' ? 'teamBestLabel' : rule === 'total' ? 'teamTotalLabel' : 'teamAverageLabel'), row.value === null ? '—' : short(row.value)],
      ...(nextTeam && gap !== null ? [[k(row.place === 1 ? 'teamAheadOf' : 'teamBehind', { team: nextTeam.name }), k(rule === 'best' ? 'teamGapBest' : rule === 'total' ? 'teamGapTotal' : 'teamGapAverage', { gap: `${sign}${short(gap)}` })] as [string, ReactNode]] : []),
    ] as [string, ReactNode][],
  };
}
