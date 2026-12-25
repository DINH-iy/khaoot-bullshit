import { describe, expect, it } from 'vitest';
import { BRICK_COLUMNS, BRICK_MAPS, BrickFieldSchema, COURSE_HEIGHT, COURSE_WIDTH, CLAP_END_MS, MinigameRevealSchema, SPEED_RUN_COURSE, SPEED_RUN_FINISH, SPEED_RUN_START, answerIsIn, brickField, brickIsLeft, packBricks, raceProgress, startBrickRun, tickBrickRun } from '@party/contracts';
import { NO_FAIRNESS } from '../../src/minigames/shared/fairness.js';
import { judgeResult, rankValue } from '../../src/minigames/shared/rules.js';
import { minigameOutcome } from '../../src/minigames/shared/outcome.js';

// What the result screens of page 60 need from the reveal, beside places and points.
const startsAt = '2026-12-25T12:00:00.000Z';
const run = { startsAt, goAt: null, doorsMilli: null };
const after = (ms: number) => new Date(Date.parse(startsAt) + ms);
const map = ['........', '........', '........', '........', '......#.'];

describe('Brick Rally: a field that was not cleared', () => {
  const judge = (trace: string, settings: object, at: number) => judgeResult('brick-rally', settings, run, { value: 0, early: true, brickTrace: trace }, after(at), NO_FAIRNESS);

  it('stores the bricks left, without a time, a place or the trace', () => {
    const result = judge('A'.repeat(60), { map }, 1500);
    expect(result).toMatchObject({ value: 0, early: true, open: true, bricks: { left: 1 } });
    expect(result).not.toHaveProperty('brickTrace');
    expect(brickIsLeft(result.bricks!.tiles, 38)).toBe(true);
    expect(rankValue('brick-rally', { map }, result)).toBeNull();
    // Time stopped it with lives to spare: the host may add time, so it is not “in” yet.
    expect(answerIsIn(result)).toBe(false);
  });
  it('is in for good once the lives are gone', () => {
    const lost = startBrickRun(map, 1); let ticks = 0;
    while (lost.livesLeft !== 0 && ticks < 2000) { tickBrickRun(lost, 0); ticks++; }
    expect(lost.livesLeft).toBe(0);
    const result = judge('A'.repeat(ticks), { map, lives: 1 }, 60_000);
    expect(result.open).toBeUndefined(); expect(answerIsIn(result)).toBe(true);
  });
  it('refuses a cleared run sent as unfinished, one longer than the time that passed, and none at all', () => {
    expect(() => judge('g'.repeat(56), { map }, 1500)).toThrow();
    expect(() => judge('A'.repeat(600), { map }, 1500)).toThrow();
    expect(() => judgeResult('brick-rally', { map }, run, { value: 0, early: true }, after(1500), NO_FAIRNESS)).toThrow();
  });
  it('never ranks before a clear, in teams neither', () => {
    const rules = { game: 'brick-rally' as const, settings: { map }, placementMilli: ['10000', '6000'], teamResult: 'average' as const, tiebreak: 'shared' as never };
    const rows = [{ playerId: 'aaaaaaaa-0000-4000-8000-000000000001', teamId: null, value: { kind: 'minigame', value: 0, early: true, bricks: brickField(startBrickRun(map)) } },
      { playerId: 'aaaaaaaa-0000-4000-8000-000000000002', teamId: null, value: { kind: 'minigame', value: 933 } }];
    const outcome = minigameOutcome(rules, rows, null, 'aaaaaaaa-0000-4000-8000-00000000000f', run);
    expect(outcome.entries.map(entry => [entry.value, entry.place])).toEqual([[933, 1], [null, null]]);
    expect(outcome.awards).toHaveLength(1);
  });
  it('packs the largest field small enough for 500 players, brick for brick', () => {
    const field = startBrickRun(BRICK_MAPS.steps); field.tiles[5 * BRICK_COLUMNS + 20] = 0;
    const packed = packBricks(field.tiles);
    expect(field.tiles.every((health, index) => brickIsLeft(packed, index) === health > 0)).toBe(true);
    expect(BrickFieldSchema.safeParse(brickField(field)).success).toBe(true);
    expect(JSON.stringify(brickField(field)).length * 500).toBeLessThan(150_000);
  });
});

describe('Clap the beat: which beats were hit', () => {
  const judge = (value: number, beats?: number[]) => judgeResult('clap-beat', {}, run, { value, ...(beats ? { beats } : {}) }, after(CLAP_END_MS), NO_FAIRNESS);
  it('keeps them, still takes a result without them, and refuses hits that do not add up', () => {
    expect(judge(3, [0, 2, 5])).toEqual({ value: 3, beats: [0, 2, 5] });
    expect(judge(3)).toEqual({ value: 3 });
    expect(() => judge(4, [0, 2, 5])).toThrow();
    expect(() => judge(1, [15])).toThrow();
  });
});

describe('Speed run: how far someone came', () => {
  it('goes from nothing at the start to everything at the flag, never less for going the wrong way', () => {
    expect(raceProgress(SPEED_RUN_COURSE, SPEED_RUN_START)).toBe(0);
    expect(raceProgress(SPEED_RUN_COURSE, SPEED_RUN_FINISH)).toBe(1);
    const cells = Array.from({ length: COURSE_WIDTH * COURSE_HEIGHT }, (_, cell) => raceProgress(SPEED_RUN_COURSE, cell));
    expect(cells.every(share => share >= 0 && share <= 1)).toBe(true);
    expect(raceProgress(SPEED_RUN_COURSE, SPEED_RUN_FINISH - 1)).toBeGreaterThan(.8);
  });
});

it('reads reveals from before page 60, which have none of this', () => {
  expect(MinigameRevealSchema.safeParse({ kind: 'minigame', game: 'clap-beat', doorsMilli: null, entries: [{ playerId: null, teamId: null, value: 3, place: 1 }] }).success).toBe(true);
});
