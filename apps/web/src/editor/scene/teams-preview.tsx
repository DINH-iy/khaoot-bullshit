import type { ReactNode } from 'react';
import type { RoomSnapshot } from '@party/contracts';
import { TeamBoard, TeamReveal } from '../../room/teams.js';
import { Avatar } from '../../players/avatar.js';
import { translate } from '../../i18n/texts.js';
import { sampleRoom } from '../look/sample-room.js';

type Teams = NonNullable<NonNullable<RoomSnapshot['view']['stage']>['teams']>;

/** The Look tab's four sample players shared out over the scene's teams in turn, as the room shows them once the teams are set. */
function sampleTeams(teams: { name: string; color: string }[], role: 'display' | 'player') {
  const state = sampleRoom({ title: '', prompt: '', options: [], role, moment: 'question' });
  const ids = state.players.map(player => player.id);
  const shown = teams.map((team, index) => ({ index, name: team.name, color: team.color, memberIds: ids.filter((_, at) => at % teams.length === index), captainId: null }));
  return { state, teams: { forming: false, answers: 'everyone', teams: shown, unassignedIds: [], ownTeamIndex: role === 'player' ? 0 : null } as unknown as Teams };
}

/**
 * Pick teams on the shared screen (board STv_teams), drawn by the room's own *These are the teams*: the head line (Pick
 * teams, everyone in a team), the scene's title as the heading (the editable field), a card per team with its players.
 */
export function TeamsScreen({ teams, title }: { teams: { name: string; color: string }[]; title: ReactNode }) {
  const { state, teams: shown } = sampleTeams(teams, 'display');
  return <>
    <div className="canvas-question-head q-screen-head q-team-head" aria-hidden="true"><p className="q-screen-chip">{translate('social', 'teamsRound')}</p>
      <div className="q-screen-answered"><span className="q-screen-faces">{state.players.map(player => <Avatar key={player.id} look={player.look} size={34} />)}</span>
        <p className="progress-line">{translate('social', 'inTeam', { count: state.players.length, total: state.players.length })}</p></div></div>
    <TeamReveal state={state} teams={shown} preview title={title} />
  </>;
}

/** Pick teams on a phone, as the room shows it once the teams are set (board SPhone_teams): your own team, big, in its colour. */
export function PhoneTeams({ teams }: { teams: { name: string; color: string }[] }) {
  const { state, teams: shown } = sampleTeams(teams, 'player');
  return <>
    <div className="q-head"><div className="q-head-line"><p className="q-head-label">{translate('social', 'teamsRound')}</p>
      <p className="q-head-time">{translate('social', 'playersN', { count: state.players.length })}</p></div></div>
    <div className="room-grid"><div className="room-main"><div aria-hidden="true"><TeamReveal state={state} teams={shown} preview /></div></div></div>
  </>;
}

/** The three steps of a Pick teams scene (owner, 16 Dec 2026): make the teams, set them up, the final teams. */
export type TeamPhase = 'make' | 'setup' | 'final';
/** What a Pick teams scene's settings say about its steps (its `form`, `captains`). */
export type TeamRules = { formation?: string | undefined; naming?: string | undefined; colors?: string | undefined; captainPick?: string | undefined; captains?: boolean };
/** Set up has something to do only when the teams name themselves or pick their colour; else the room skips it. */
export const hasSetUp = (rules: TeamRules) => rules.naming === 'teams' || rules.colors === 'teams';

/** The room's team board while the teams are made or set up, with the sample players (the room's own TeamBoard). */
function formingSample(teams: { name: string; color: string }[], role: 'display' | 'player', phase: 'make' | 'setup', rules: TeamRules) {
  const { state, teams: shown } = sampleTeams(teams, role);
  const captains = Boolean(rules.captains);
  const forming = { ...shown, forming: true, naming: phase === 'setup' ? true : undefined, formation: rules.formation ?? 'random', scope: 'game', points: 'team',
    answers: captains ? 'captain' : 'everyone', ...(rules.naming === 'teams' ? { namesBy: 'teams' } : {}), ...(rules.colors === 'teams' ? { colorsBy: 'teams' } : {}),
    ...(captains && rules.captainPick === 'elected' ? { captainPick: 'elected', ownCaptainVote: null } : {}),
    teams: shown.teams.map(team => ({ ...team, teamId: null, targetSize: null, captainId: captains && phase === 'setup' ? team.memberIds[0] ?? null : null })),
  } as unknown as Teams;
  const stage = { id: 'preview-teams', kind: 'teams', prompt: '', status: 'ACTIVE', teams: forming } as unknown as NonNullable<RoomSnapshot['view']['stage']>;
  const self = role === 'player' ? { ...state, selfPlayerId: forming.teams[0]?.memberIds[0] ?? null } : state;
  return <TeamBoard state={self} stage={stage} teams={forming} disabled send={() => undefined} chip={() => null} onCelebrate={() => undefined} celebrating={false} onCloseCelebrate={() => undefined} preview />;
}

/** Pick teams on the shared screen while the teams are made or set up. */
export function FormingScreen({ teams, phase, rules }: { teams: { name: string; color: string }[]; phase: 'make' | 'setup'; rules: TeamRules }) {
  const { state } = sampleTeams(teams, 'display');
  return <>
    <div className="canvas-question-head q-screen-head q-team-head" aria-hidden="true"><p className="q-screen-chip">{translate('social', 'teamsRound')}</p>
      <div className="q-screen-answered"><span className="q-screen-faces">{state.players.map(player => <Avatar key={player.id} look={player.look} size={34} />)}</span>
        <p className="progress-line">{translate('social', 'inTeam', { count: state.players.length, total: state.players.length })}</p></div></div>
    <div aria-hidden="true">{formingSample(teams, 'display', phase, rules)}</div>
  </>;
}

/** Pick teams on a phone while the teams are made or set up. */
export function PhoneForming({ teams, phase, rules }: { teams: { name: string; color: string }[]; phase: 'make' | 'setup'; rules: TeamRules }) {
  const { state } = sampleTeams(teams, 'player');
  return <>
    <div className="q-head"><div className="q-head-line"><p className="q-head-label">{translate('social', 'teamsRound')}</p>
      <p className="q-head-time">{translate('social', 'playersN', { count: state.players.length })}</p></div></div>
    <div className="room-grid"><div className="room-main"><div aria-hidden="true" inert>{formingSample(teams, 'player', phase, rules)}</div></div></div>
  </>;
}
