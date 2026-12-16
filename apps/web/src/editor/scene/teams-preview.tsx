import type { ReactNode } from 'react';
import type { RoomSnapshot, TeamScreen } from '@party/contracts';
import { TeamBoard, TeamReveal } from '../../room/teams.js';
import { TeamStepper, teamStepLine } from '../../room/team-board.js';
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

/** The room's head line over a Pick teams scene (boards TM_*): the scene's title in a chip, its three steps on the right. */
function ScreenHead({ sceneTitle, teams, own }: { sceneTitle: string; teams: Teams; own?: TeamScreen | undefined }) {
  return <div className="canvas-question-head q-screen-head q-team-head" aria-hidden="true"><p className="q-screen-chip">{sceneTitle.trim() || translate('social', 'teamsRound')}</p><TeamStepper teams={teams} own={own} /></div>;
}
/** The phone's head line: the scene's title and its step (*Set up · 2 of 3*). */
function PhoneHead({ sceneTitle, teams, own }: { sceneTitle: string; teams: Teams; own?: TeamScreen | undefined }) {
  return <div className="q-head"><div className="q-head-line"><p className="q-head-label">{sceneTitle.trim() || translate('social', 'teamsRound')}</p><p className="q-head-time">{teamStepLine(teams, own)}</p></div></div>;
}

/**
 * Pick teams on the shared screen (board STv_teams), drawn by the room's own *These are the teams*: the head line (Pick
 * teams, everyone in a team), the scene's title as the heading (the editable field), a card per team with its players.
 */
export function TeamsScreen({ teams, title, sceneTitle, own }: { teams: { name: string; color: string }[]; title: ReactNode; sceneTitle: string; own?: TeamScreen | undefined }) {
  const { state, teams: shown } = sampleTeams(teams, 'display');
  return <>
    <ScreenHead sceneTitle={sceneTitle} teams={shown} own={own} />
    <TeamReveal state={state} teams={shown} preview title={title} kick={own?.final?.kick} />
  </>;
}

/** Pick teams on a phone, as the room shows it once the teams are set (board SPhone_teams): your own team, big, in its colour. */
export function PhoneTeams({ teams, sceneTitle, own }: { teams: { name: string; color: string }[]; sceneTitle: string; own?: TeamScreen | undefined }) {
  const { state, teams: shown } = sampleTeams(teams, 'player');
  return <>
    <PhoneHead sceneTitle={sceneTitle} teams={shown} own={own} />
    <div className="room-grid"><div className="room-main"><div aria-hidden="true"><TeamReveal state={state} teams={shown} preview /></div></div></div>
  </>;
}

/** The three steps of a Pick teams scene (owner, 16 Dec 2026): make the teams, set them up, the final teams. */
export type TeamPhase = 'make' | 'setup' | 'final';
/** What a Pick teams scene's settings say about its steps (its `form`, `captains`). */
export type TeamRules = { formation?: string | undefined; naming?: string | undefined; colors?: string | undefined; captainPick?: string | undefined; captains?: boolean; screen?: TeamScreen | undefined };
/** Set up has something to do only when the teams name themselves or pick their colour; else the room skips it. */
export const hasSetUp = (rules: TeamRules) => rules.naming === 'teams' || rules.colors === 'teams';

/** The sample teams while they are made or set up: with elected captains the first team has one vote in (the sample phone's own). */
function formingTeams(teams: { name: string; color: string }[], phase: 'make' | 'setup', rules: TeamRules, role: 'display' | 'player' = 'display') {
  const { teams: shown } = sampleTeams(teams, role);
  const captains = Boolean(rules.captains); const voting = captains && rules.captainPick === 'elected' && phase === 'make';
  return { ...shown, forming: true, naming: phase === 'setup' ? true : undefined, formation: rules.formation ?? 'random', scope: 'game', points: 'team',
    answers: captains ? 'captain' : 'everyone', ...(rules.naming === 'teams' ? { namesBy: 'teams' } : {}), ...(rules.colors === 'teams' ? { colorsBy: 'teams' } : {}),
    ...(captains && rules.captainPick === 'elected' ? { captainPick: 'elected', ownCaptainVote: voting ? shown.teams[0]?.memberIds[1] ?? null : null } : {}),
    teams: shown.teams.map((team, index) => {
      const vote = voting && index === 0 ? team.memberIds[1] : undefined;
      return { ...team, teamId: null, targetSize: null, captainId: captains && phase === 'setup' ? team.memberIds[0] ?? null : vote ?? null,
        ...(voting ? { captainVotes: vote ? [{ playerId: vote, count: 1 }] : [] } : {}) }; }),
  } as unknown as Teams;
}

/** The room's team board while the teams are made or set up, with the sample players (the room's own TeamBoard). */
function formingSample(teams: { name: string; color: string }[], role: 'display' | 'player', phase: 'make' | 'setup', rules: TeamRules) {
  const { state } = sampleTeams(teams, role);
  const forming = formingTeams(teams, phase, rules, role);
  const stage = { id: 'preview-teams', kind: 'teams', prompt: '', status: 'ACTIVE', teams: forming, ...(rules.screen ? { teamScreen: rules.screen } : {}) } as unknown as NonNullable<RoomSnapshot['view']['stage']>;
  const self = role === 'player' ? { ...state, selfPlayerId: forming.teams[0]?.memberIds[0] ?? null } : state;
  return <TeamBoard state={self} stage={stage} teams={forming} disabled send={() => undefined} onCelebrate={() => undefined} celebrating={false} onCloseCelebrate={() => undefined} preview />;
}

/** Pick teams on the shared screen while the teams are made or set up. */
export function FormingScreen({ teams, phase, rules, sceneTitle }: { teams: { name: string; color: string }[]; phase: 'make' | 'setup'; rules: TeamRules; sceneTitle: string }) {
  return <>
    <ScreenHead sceneTitle={sceneTitle} teams={formingTeams(teams, phase, rules)} own={rules.screen} />
    <div aria-hidden="true">{formingSample(teams, 'display', phase, rules)}</div>
  </>;
}

/** Pick teams on a phone while the teams are made or set up. */
export function PhoneForming({ teams, phase, rules, sceneTitle }: { teams: { name: string; color: string }[]; phase: 'make' | 'setup'; rules: TeamRules; sceneTitle: string }) {
  return <>
    <PhoneHead sceneTitle={sceneTitle} teams={formingTeams(teams, phase, rules)} own={rules.screen} />
    <div className="room-grid"><div className="room-main"><div aria-hidden="true" inert>{formingSample(teams, 'player', phase, rules)}</div></div></div>
  </>;
}
