import { beforeAll, describe, expect, it, vi } from 'vitest';
import { DRAWING_SIZE, partsInTurn, DRAW_TOGETHER_DEFAULTS, type DrawTogetherView, type RoomSnapshot } from '@party/contracts';
import { judgeKey, newIdeas, playAgain, togetherNow, togetherStep, toJudge } from '../../src/minigames/draw-together/host.js';
import { createTogetherLines, type PartKey } from '../../src/minigames/draw-together/live-lines.js';
import { zoomViews } from '../../src/minigames/draw-together/part-pad.js';
import { sampleTogether, type SampleOptions } from '../../src/minigames/draw-together/sample-view.js';
import { drawingOf, togetherLine } from '../../src/minigames/draw-together/words.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
const room = (options: SampleOptions) => { const { stage, view } = sampleTogether(options); return { stage: stage as Stage, view }; };
const asHost = (view: DrawTogetherView): DrawTogetherView => ({ ...view, host: { ideas: [], verdicts: [] } as unknown as NonNullable<DrawTogetherView['host']> });
const line = (y: number) => ({ c: 0, w: 14, p: [100, y, 200, y] });

beforeAll(() => { vi.stubGlobal('requestAnimationFrame', (run: () => void) => { run(); return 1; }); });

describe('the lines a phone keeps while a team draws', () => {
  const key: PartKey = { stageRunId: 'run', turn: 0, paper: 0, part: 1 };
  const message = (more: object) => ({ ...key, frame: 0, strokeId: 0, count: 1, strokes: [line(10)], ...more });
  it('adds teammates’ lines, takes an undone one away and ignores what is not a line', () => {
    const store = createTogetherLines(); store.apply(message({})); store.apply(message({ strokeId: 1, count: 2, strokes: [line(20)] }));
    expect(store.pictures(key)[0]).toEqual([[line(10)], [line(20)]]);
    store.apply(message({ strokeId: 1, count: 1, strokes: [] })); expect(store.pictures(key)[0]).toEqual([[line(10)]]);
    for (const wrong of [null, {}, message({ frame: 9 }), message({ strokeId: -1 }), message({ strokes: [{ c: 'red' }] })]) store.apply(wrong);
    expect(store.pictures(key)).toEqual([[[line(10)]]]);
  });
  it('after a lost connection keeps your own drawing, and fills it only when this phone has nothing', () => {
    const sent = [message({ strokes: [line(99)] }), message({ part: 2, strokes: [line(50)] })]; const own = (entry: PartKey) => entry.part === 1;
    const store = createTogetherLines(); store.set(key, [[[line(10)]]]); store.restore('run', sent, own);
    expect(store.pictures(key)).toEqual([[[line(10)]]]); expect(store.pictures({ ...key, part: 2 })).toEqual([[[line(50)]]]);
    const empty = createTogetherLines(); empty.restore('run', sent, own); expect(empty.pictures(key)).toEqual([[[line(99)]]]);
  });
});

describe('the magnifier', () => {
  it('shows every part whole and bigger than on the paper, for any size of team', () => {
    for (let size = 2; size <= 8; size++) for (const part of partsInTurn(DRAW_TOGETHER_DEFAULTS, Array.from({ length: size }, (_, at) => `p${at}`), 0)) {
      const views = zoomViews(part); expect(views.length).toBeGreaterThan(0);
      for (const view of views) { expect(view.size).toBeLessThan(DRAWING_SIZE); expect(view.x).toBeLessThanOrEqual(view.box.x + .01); expect(view.x + view.size).toBeGreaterThanOrEqual(view.box.x + view.box.w - .01); expect(view.y + view.size).toBeGreaterThanOrEqual(view.box.y + view.box.h - .01); }
      expect(Math.min(...views.map(view => view.box.y))).toBe(part.y); expect(Math.max(...views.map(view => view.box.y + view.box.h))).toBe(part.y + part.h);
    }
    expect(zoomViews({ x: 0, y: 0, w: DRAWING_SIZE, h: DRAWING_SIZE })).toEqual([]);
  });
});

describe('whose drawing it is', () => {
  it('has one apostrophe after a name that ends in s', () => { expect(drawingOf('Jets')).toBe('Jets’ drawing'); expect(drawingOf('Team Tess & Co')).toBe('Team Tess & Co’s drawing'); });
});

describe('the phone’s clock', () => {
  it('splits guessing in writing and choosing, and stands still while the host decides', () => {
    const { stage } = room({ phase: 'guess', show: 1 }); const writing = togetherLine(stage, 41_000); const choosing = togetherLine(stage, 5_000);
    expect(writing.left).toBeLessThan(41_000); expect(choosing.left).toBe(5_000);
    expect(togetherLine(room({ phase: 'judge', show: 1 }).stage, null)).toEqual({ left: null, total: null });
  });
});

describe('the host’s button and keys', () => {
  it('cannot show the answer before every guess has a verdict', () => {
    const { stage, view: seen } = room({ phase: 'judge', as: 'host' }); const view = asHost(seen); const send = vi.fn();
    expect(toJudge(stage, view)).toHaveLength(1); expect(togetherStep(stage, view, send, 'Next')).toMatchObject({ kind: 'answer', blocked: true });
    judgeKey(stage, view, send, 2)!(); expect(send).toHaveBeenLastCalledWith('together.act', expect.objectContaining({ action: 'verdict', verdict: 'close', teamId: view.sent![0]!.teamId }));
    expect(judgeKey(stage, view, send, 4)).toBeNull();
  });
  it('sends the step it saw, so a second tap never skips one', () => {
    const { stage, view } = room({ phase: 'draw', as: 'host', turn: 1 }); const send = vi.fn(); const step = togetherStep(stage, view, send, 'Next');
    if ('run' in step) step.run(); expect(send).toHaveBeenCalledWith('together.act', { stageRunId: stage.id, action: 'next', phase: 'draw', turn: 1, show: 0 });
  });
  it('offers Play it again only while a drawing is up, new ideas only while picking, nothing once the round is over', () => {
    const picking = room({ phase: 'pick', as: 'host' }); const guessing = room({ phase: 'guess', as: 'host' }); const send = vi.fn();
    expect(playAgain(picking.stage, picking.view, send)).toBeNull(); expect(playAgain(guessing.stage, guessing.view, send)).not.toBeNull();
    expect(newIdeas(picking.stage, picking.view, send)).toHaveLength(2); expect(newIdeas(guessing.stage, guessing.view, send)).toEqual([]);
    expect(togetherNow(room({ phase: 'end', as: 'host' }).stage)).toBeNull();
  });
});
