import { describe, expect, it } from 'vitest';
import type { RoomSnapshot } from '@party/contracts';
import { liveTeams, teamRule, teamScored } from '../../src/minigames/shared/frame/team-frame.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
const ids = { sharks: '00000000-0000-4000-8000-000000000001', jets: '00000000-0000-4000-8000-000000000002' };
const stage = (game: string, teamResult?: 'best' | 'average' | 'total', more: Record<string, unknown> = {}) => ({
  kind: 'minigame', minigame: { game, settings: {}, startsAt: null, goAt: null, ...(teamResult ? { teamResult } : {}) },
  teams: { forming: false, answers: 'everyone', ownTeamIndex: 0, teams: [
    { index: 0, teamId: ids.sharks, name: 'Sharks', color: '#0891B2', memberIds: ['a', 'b', 'c'] },
    { index: 1, teamId: ids.jets, name: 'Jets', color: '#7C3AED', memberIds: ['d', 'e'] },
    { index: 2, teamId: null, name: 'Empty', color: '#000', memberIds: [] },
  ] }, ...more,
}) as unknown as Stage;
const taps = [{ playerId: 'a', count: 30 }, { playerId: 'b', count: 10 }, { playerId: 'd', count: 18 }, { playerId: 'e', count: 18 }];

describe('a tap race in teams (boards MgTvTeamPlay, MgPhoneTeam)', () => {
  it('scores each team as the server does: average of who has tapped, leader first, empty teams left out', () => {
    expect(liveTeams(stage('tap-race'), taps).map(row => [row.team.name, row.value])).toEqual([['Sharks', 20], ['Jets', 18]]);
  });

  it('follows the scene’s rule: the best member, or all taps together', () => {
    expect(liveTeams(stage('tap-race', 'best'), taps).map(row => row.value)).toEqual([30, 18]);
    expect(liveTeams(stage('tap-race', 'total'), taps).map(row => row.value)).toEqual([40, 36]);
  });

  it('says “average” where the server averages a total (games where lower is better)', () => {
    expect(teamRule(stage('tap-race', 'total'))).toBe('total');
    expect(teamRule(stage('speed-run', 'total'))).toBe('average');
  });

  it('uses the team screens only where members’ own results make the team’s', () => {
    expect(teamScored(stage('tap-race'))).toBe(true);
    expect(teamScored(stage('tap-race', undefined, { teams: { ...stage('tap-race').teams!, answers: 'captain' } }))).toBe(false);
    expect(teamScored(stage('relay-drawing'))).toBe(false);
    expect(teamScored(stage('bus'))).toBe(false);
    expect(teamScored({ ...stage('tap-race'), teams: null } as Stage)).toBe(false);
  });
});
