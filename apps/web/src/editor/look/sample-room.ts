import { defaultLook, type RoomSnapshot } from '@party/contracts';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;

/** Four players, always the same (their faces follow their names). */
const PLAYERS = [
  ['5a1f0c1e-0000-4000-8000-000000000001', 'Sam'], ['5a1f0c1e-0000-4000-8000-000000000002', 'Noor'],
  ['5a1f0c1e-0000-4000-8000-000000000003', 'Alex'], ['5a1f0c1e-0000-4000-8000-000000000004', 'Kim'],
] as const;
const POINTS = ['4200', '3100', '2600', '900'];
const ROUND_POINTS = ['850', '700', '0', '0'];
const milli = (points: string) => points === '0' ? '0' : `${points}000`;

/**
 * A made-up room for the Look tab's moments (lobby, results, scoreboard…), so they are drawn by the room's own screens
 * with the look being edited, not by copies of them. `role`: whose screen; `moment`: where the game is.
 */
export function sampleRoom({ title, prompt, options, role, moment }: {
  title: string; prompt: string; options: string[]; role: 'display' | 'player'; moment: 'lobby' | 'question' | 'saved' | 'results' | 'scores';
}): RoomSnapshot {
  const now = new Date().toISOString();
  const keys = options.map((_, index) => `answer${index + 1}`);
  const revealed = moment === 'results';
  const stage: Stage = {
    id: '5a1f0c1e-0000-4000-8000-0000000000aa', nodeKey: 'sample', stageKey: 'main', kind: 'collect', prompt,
    input: { kind: 'choice', options: options.map((label, index) => ({ key: keys[index]!, label })) } as Stage['input'],
    status: revealed ? 'CLOSED' : 'ACTIVE', deadlineAt: revealed ? null : new Date(Date.now() + 15000).toISOString(), pausedRemainingMs: null, timerMs: 20000,
    submittedCount: moment === 'question' ? 2 : 3, eligibleCount: PLAYERS.length, challenge: null, teams: null, explain: null, route: null,
    info: null, scoreboard: null, ballot: null, minigame: null, duel: null, revealAfterVote: false, revealed,
    reveal: revealed ? {
      answer: { kind: 'choice', correctChoiceKey: keys[0] ?? null, counts: keys.map((choiceKey, index) => ({ choiceKey, count: index === 0 ? 2 : index === 1 ? 1 : 0 })),
        correctIds: [PLAYERS[0][0], PLAYERS[1][0]] },
      awards: PLAYERS.map(([playerId], index) => ({ playerId, amountMilli: milli(ROUND_POINTS[index]!) })), teamAwards: [],
    } : null,
  };
  return {
    view: {
      formatVersion: 1, sessionId: '5a1f0c1e-0000-4000-8000-0000000000ff', revision: 1,
      status: moment === 'lobby' ? 'LOBBY' : 'RUNNING', title,
      // The scoreboard: a scoreboard scene, as games show it between rounds.
      stage: moment === 'lobby' ? null : moment === 'scores' ? { ...stage, kind: 'scoreboard', prompt: 'Scoreboard', input: null, status: 'ACTIVE', pausedRemainingMs: null, timerMs: null,
        submittedCount: 0, eligibleCount: 0, scoreboard: { show: 'players' }, revealed: false, reveal: null } : stage, serverTime: now,
      ownSubmission: role === 'player' && (moment === 'saved' || moment === 'results') && keys[0] ? { id: '5a1f0c1e-0000-4000-8000-0000000000bb', value: { kind: 'choice', choiceKey: keys[0] } } : null,
      standings: moment === 'lobby' ? [] : PLAYERS.map(([playerId], index) => ({ playerId, amountMilli: milli(POINTS[index]!) })),
      ...(moment === 'scores' ? { lastAwards: PLAYERS.map(([playerId], index) => ({ playerId, amountMilli: milli(ROUND_POINTS[index]!) })) } : {}),
      presentation: { texts: {}, animations: {}, themes: [] },
      wheel: { canSpin: false, spin: null, current: null }, awards: null, teamStandings: [],
    },
    roomCode: 'KX7Q2M', role, selfPlayerId: role === 'player' ? PLAYERS[0][0] : null, screenConnected: true,
    players: PLAYERS.map(([id, displayName]) => ({ id, displayName, connected: true, look: defaultLook(displayName) })),
    settings: {
      reclaimApproval: false, showScores: true, reactions: false, autoClose: true, autoCloseSeconds: 3, breakVotes: false, breakPercent: 50,
      reactionLimit: 6, reactionChoices: [], sideGames: false, chips: false, openInvites: 3, confirmLooks: false, quickTimeSeconds: 10,
      music: false, musicVolume: 60, signup: false, testBench: false,
    },
    break: { active: false, startedAt: null, votes: 0, needed: 1, voted: false },
    seatRequests: [], nextRoom: null,
  };
}
