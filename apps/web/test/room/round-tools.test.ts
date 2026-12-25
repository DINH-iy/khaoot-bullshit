import { describe, expect, it } from 'vitest';
import type { RoomSnapshot } from '@party/contracts';
import { roomStage, stepCard } from '../../src/room/result-cards.js';
import { roundTool } from '../../src/room/host/round/which-tool.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
const upload = (id: string, playerId: string) => ({ assetId: id, playerId, mediaKind: 'image', contentType: 'image/png' });
/** A revealed upload round with five photos, shown one by one, the second on screen. */
const photos = (marks: Stage['resultMarks'] = undefined, index = 1) => ({
  id: 'run', kind: 'collect', status: 'CLOSED', revealed: true, ballot: null,
  resultCards: { mode: 'manual', revealedAt: '2026-12-21T20:00:00.000Z', index },
  resultMarks: marks,
  reveal: { awards: [], teamAwards: [], answer: { kind: 'media', entries: ['a', 'b', 'c', 'd', 'e'].map(id => upload(id, `p-${id}`)) } },
}) as unknown as Stage;
const room = (stage: Stage, players = ['p-a', 'p-b']) => ({
  tryout: false, view: { status: 'RUNNING', stage }, players: players.map(id => ({ id, displayName: id })),
}) as unknown as RoomSnapshot;
const ids = (stage: Stage) => (stage.reveal!.answer as { entries: { assetId: string }[] }).entries.map(entry => entry.assetId);

describe('the host stepping through result cards one by one', () => {
  it('passes over skipped and hidden cards both ways, and stops at the ends', () => {
    const stage = photos({ skipped: ['c'], hidden: ['d'], unnamed: [] });
    expect(stepCard(stage, 1, 1)).toBe(4);
    expect(stepCard(stage, 4, -1)).toBe(1);
    expect(stepCard(stage, 4, 1)).toBeNull();
    expect(stepCard(stage, 0, -1)).toBeNull();
    // The host's Next goes on to the round's result, once.
    expect([stepCard(stage, 1, 1, true), stepCard(stage, 4, 1, true), stepCard(stage, 5, 1, true), stepCard(stage, 5, -1)]).toEqual([4, 5, null, 4]);
    expect(roomStage(photos({ skipped: ['c'], hidden: ['d'], unnamed: [] }, 5)).resultCards?.index).toBe(3);
  });
  it('does not step while every card is shown at once', () => {
    expect(stepCard({ ...photos(), resultCards: null } as Stage, 0, 1)).toBeNull();
  });
});

describe('the host’s copy of the shared screen', () => {
  it('leaves out what the room does not get and counts the card on screen among the rest', () => {
    const stage = roomStage(photos({ skipped: ['a'], hidden: ['c'], unnamed: [] }, 3));
    expect(ids(stage)).toEqual(['b', 'd', 'e']);
    expect(stage.resultCards?.index).toBe(1);
  });
  it('keeps skipped cards in the gallery (all at once) but never hidden ones', () => {
    const stage = roomStage({ ...photos({ skipped: ['a'], hidden: ['c'], unnamed: [] }), resultCards: null } as Stage);
    expect(ids(stage)).toEqual(['a', 'b', 'd', 'e']);
  });
  it('is the stage itself when nothing is marked (old rooms)', () => {
    const stage = photos();
    expect(roomStage(stage)).toBe(stage);
  });
});

describe('which tool the Round tab shows', () => {
  it('the result cards, waiting on the host while there is a next card', () => {
    expect(roundTool(room(photos()), photos())).toMatchObject({ kind: 'cards', needsHost: true });
    const last = photos({ skipped: [], hidden: ['e'], unnamed: [] }, 3);
    expect(roundTool(room(last), last)).toMatchObject({ kind: 'cards', needsHost: false });
  });
  it('judging while a challenge is closed, until everyone has points', () => {
    const challenge = (judged: string[]) => ({ id: 'run', kind: 'challenge', status: 'CLOSED', revealed: false,
      challenge: { maxAwardMilli: '10000', judgedPlayerIds: judged, judgedTeamIds: [], criteria: null } }) as unknown as Stage;
    expect(roundTool(room(challenge(['p-a'])), challenge(['p-a']))).toMatchObject({ kind: 'judge', needsHost: true });
    expect(roundTool(room(challenge(['p-a', 'p-b'])), challenge(['p-a', 'p-b']))).toMatchObject({ kind: 'judge', needsHost: false });
  });
  it('the duel until it has a winner or the host called a tie', () => {
    const duel = (extra: object) => ({ id: 'run', kind: 'duel', status: 'CLOSED', revealed: false, submittedCount: 2,
      duel: { duelistIds: ['p-a', 'p-b'], pick: 'host', bets: [], placesMilli: ['10000'], betMilli: '1000', winnerId: null, contest: { kind: 'host' }, ...extra } }) as unknown as Stage;
    expect(roundTool(room(duel({})), duel({}))).toMatchObject({ kind: 'duel', needsHost: true });
    expect(roundTool(room(duel({ tie: true })), duel({ tie: true }))).toBeNull();
    expect(roundTool(room(duel({ winnerId: 'p-a' })), duel({ winnerId: 'p-a' }))).toBeNull();
  });
  it('nothing in a tryout or once the game is over', () => {
    expect(roundTool({ ...room(photos()), tryout: true } as unknown as RoomSnapshot, photos())).toBeNull();
    const done = room(photos()); (done.view as { status: string }).status = 'FINISHED';
    expect(roundTool(done, photos())).toBeNull();
  });
});
