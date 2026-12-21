import type { CSSProperties, ReactNode } from 'react';
import { defaultLook, isStepMinigame, MINIGAMES, type RoomSnapshot } from '@party/contracts';
import { useTexts } from '../../../i18n/texts.js';
import { ordinal } from '../../../i18n/ordinal.js';
import { Avatar } from '../../../players/avatar.js';
import { formatPoints } from '../../../room/results.js';
import { TeamBadge } from '../../../room/question-stage.js';
import './team-frame.css';

// A minigame played in teams (boards MgPhoneTeam, MgPhoneTeamResult, MgTvTeamPlay, MgTvTeamResult): the same game,
// with every team as one side. The server combines the members' results by the scene's rule (best, average or total).

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Team = NonNullable<Stage['teams']>['teams'][number];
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
    && game !== 'relay-drawing' && game !== 'undercover' && MINIGAMES[game].better !== 'none');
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

/** Board MgTvTeamResult: the teams on steps (2 · 1 · 3 · 4), each with its badge, score and what each member got. */
export function MinigameTeamPodium({ stage, answer, format }: { stage: Stage; answer: Answer; format: (value: number | null) => ReactNode }) {
  const k = useTexts('minigame-kit'); const value = useTeamValue(); const rule = teamRule(stage);
  const teams = new Map(playing(stage).map(team => [team.teamId!, team]));
  const ranked = answer.entries.filter(entry => !entry.playerId && entry.teamId && entry.place !== null && teams.has(entry.teamId)).sort((a, b) => a.place! - b.place!);
  const shown = ranked.slice(0, 4);
  // The winner in the middle, second left, third right, fourth after it (as the board).
  const order = [shown[1], shown[0], shown[2], shown[3]].filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));
  const each = (team: Team) => {
    const own = stage.reveal?.teamAwards.find(award => award.teamId === team.teamId)?.amountMilli
      ?? stage.reveal?.awards.find(award => team.memberIds.includes(award.playerId))?.amountMilli;
    return own && Number(own) > 0 ? k('teamPointsEach', { points: `+${formatPoints(own)}` }) : '0';
  };
  return <div className="mg-team-podium">{order.map((entry, at) => { const team = teams.get(entry.teamId!)!; const step = Math.min(entry.place!, 4);
    return <div key={team.teamId} className={`mg-team-step mg-team-step-${step}`} style={{ '--delay': `${[300, 600, 0, 0][at]}ms` } as CSSProperties}>
      <TeamBadge team={team} />
      <p className="mg-team-step-name">{team.name}</p>
      <p className="mg-team-step-value">{value(rule, format(entry.value))} · {each(team)}</p>
      <span className="mg-team-step-block">{entry.place}</span>
    </div>; })}
    {ranked.length > shown.length && <p className="mg-more">{k('andMore', { count: ranked.length - shown.length })}</p>}
  </div>;
}

/** Board MgPhoneTeam: under the phone's head, who you play for, how the team scores, and (in a race) the team's place now. */
export function MinigameTeamBanner({ stage, selfId, progress }: { stage: Stage; selfId: string | null; progress?: readonly { playerId: string; count: number }[] | undefined }) {
  const k = useTexts('minigame-kit'); const value = useTeamValue(); const rule = teamRule(stage);
  const team = playing(stage).find(entry => selfId && entry.memberIds.includes(selfId)); if (!team) return null;
  const rows = progress?.length ? liveTeams(stage, progress) : null; const at = rows?.findIndex(row => row.team.teamId === team.teamId) ?? -1;
  const now = rows && at >= 0 && rows[at]!.value > 0 ? `${ordinal(at + 1)} · ${value(rule, rows[at]!.value)}` : null;
  return <div className="mg-team-banner" style={{ '--team': team.color } as CSSProperties}>
    <TeamBadge team={team} />
    <span className="mg-team-banner-text"><strong>{k('teamPlayFor', { team: team.name })}</strong>
      <span>{k(rule === 'best' ? 'teamRuleBest' : rule === 'total' ? 'teamRuleTotal' : 'teamRuleAverage')} · {k('players', { count: team.memberIds.length })}</span></span>
    {now && <span className="mg-team-banner-now" role="status">{now}</span>}
  </div>;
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
  const best = [...members].sort((a, b) => (b.value ?? 0) - (a.value ?? 0))[0];
  const teams = answer.entries.filter(entry => !entry.playerId && entry.teamId && entry.place !== null).sort((a, b) => a.place! - b.place!);
  const next = row.place === 1 ? teams.find(entry => entry.teamId !== team.teamId) : teams.filter(entry => entry.place! < row.place!).at(-1);
  const nextTeam = next && stage.teams?.teams.find(entry => entry.teamId === next.teamId);
  const gap = next && row.value !== null && next.value !== null ? Math.abs(row.value - next.value) : null;
  const sign = row.place === 1 ? '+' : '−';
  return {
    title: row.place === 1 ? k('teamWin', { team: team.name }) : k('teamPlaceOf', { team: team.name, place: row.place }),
    sub: k('teamEach', { result: k(rule === 'best' ? 'teamLongBest' : rule === 'total' ? 'teamLongTotal' : 'teamLongAverage', { value: String(format(row.value)) }) }),
    facts: [
      [k(answer.game === 'tap-race' ? 'teamYourTaps' : 'teamYours'), own ? String(own.value) : '—'],
      [k('teamBestIn'), best ? `${state.players.find(player => player.id === best.playerId)?.displayName ?? '—'} · ${best.value}` : '—'],
      [k(rule === 'best' ? 'teamBestLabel' : rule === 'total' ? 'teamTotalLabel' : 'teamAverageLabel'), row.value === null ? '—' : String(row.value)],
      ...(nextTeam && gap !== null ? [[k(row.place === 1 ? 'teamAheadOf' : 'teamBehind', { team: nextTeam.name }), k(rule === 'best' ? 'teamGapBest' : rule === 'total' ? 'teamGapTotal' : 'teamGapAverage', { gap: `${sign}${gap}` })] as [string, ReactNode]] : []),
    ] as [string, ReactNode][],
  };
}
