import { describe, expect, it } from 'vitest';
import { NEXT_SCENES, NEXT_SCENE_FITS, NEXT_SCENE_SLACK_MS, nextSceneMs, type NextSceneView } from '@party/contracts';
import { FACES_BOX, facePlaces, middle } from '../../src/next-scene/faces.js';
import { arrivingMs, heldTime, mayWaitMs, playsMs, wholeMs } from '../../src/next-scene/running.js';
import { scenePicture } from '../../src/next-scene/scene-pictures.js';
import { tracksOf, type Track } from '../../src/next-scene/tracks.js';
import { withLayer } from '../../src/editor/look/layer.js';
import type { Definition } from '../../src/editor/model.js';

const MOVED = new Set(['transform', 'translate', 'opacity', 'clipPath', 'offset', 'easing', 'composite']);
const all = NEXT_SCENES.flatMap(key => [false, true].map(flip => ({ key, flip, tracks: tracksOf(key, { flip }) })));
const last = (track: Track | undefined) => track?.frames.at(-1) as Record<string, string | number> | undefined;

describe('the twelve animations', () => {
  it.each(all)('$key (flip $flip) moves only what is cheap, in order, from its start to its end', ({ tracks }) => {
    expect(tracks.length).toBeGreaterThan(0);
    for (const { frames } of tracks) {
      expect(frames[0]!.offset).toBe(0); expect(frames.at(-1)!.offset).toBe(1);
      frames.forEach((frame, index) => { if (index) expect(frame.offset!).toBeGreaterThanOrEqual(frames[index - 1]!.offset!); });
      for (const frame of frames) for (const name of Object.keys(frame)) expect(MOVED.has(name), name).toBe(true);
    }
  });

  it.each(all)('$key (flip $flip) leaves the new screen whole and in its place, and no player on it', ({ key, flip, tracks }) => {
    for (const track of tracks.filter(entry => entry.part === 'new')) {
      const end = last(track)!;
      if (end.opacity !== undefined) expect(end.opacity).toBe(1);
      if (end.translate !== undefined) expect(end.translate).toBe('0 0');
      if (key === 'film') {
        // The strip's own places: the new picture starts one place away and ends exactly in the middle.
        expect(Number(/translateX\((-?[\d.e-]+)%\)/.exec(String(end.transform))![1])).toBeCloseTo(0, 6); expect(String(end.transform)).toContain('scale(1)');
      } else if (end.transform !== undefined) expect(['none', 'translateX(0%)', 'translateY(0) rotate(0deg)', 'translateX(-0%)'], `${key} ${flip}`).toContain(end.transform);
    }
    for (const part of ['faces', 'focus']) { const track = tracks.find(entry => entry.part === part); if (track) expect(last(track)!.opacity).toBe(0); }
  });
});

describe('the players on the way', () => {
  it.each([1, 4, 12, 13, 30, 36])('%i stand inside their part of the screen, each in a place of its own', count => {
    const places = facePlaces(count); expect(places).toHaveLength(count);
    for (const { left, top, size } of places) {
      expect(left).toBeGreaterThanOrEqual(FACES_BOX.left - .01); expect(left + size).toBeLessThanOrEqual(FACES_BOX.left + FACES_BOX.width + .01);
      expect(top).toBeGreaterThanOrEqual(FACES_BOX.top - 1); expect(top + size).toBeLessThanOrEqual(FACES_BOX.top + FACES_BOX.height + 1);
      expect(size).toBeGreaterThan(30);
    }
    expect(new Set(places.map(({ left, top }) => `${left} ${top}`)).size).toBe(count);
  });
  it('nobody there: no places, and the close-up closes on the middle', () => { expect(facePlaces(0)).toEqual([]); expect(middle(undefined)).toEqual([720, 405]); });
});

describe('the clock of the scene', () => {
  const at = Date.now(); const view = { key: 'walk', ms: 900, at: new Date(at).toISOString(), until: new Date(at + 60_000).toISOString(), color: 0, flip: false, playerIds: [], fit: 'quiz' } as NextSceneView;
  it('counts down to the end of the animation and stops there', () => { expect(arrivingMs(view, at)).toBe(60_000); expect(arrivingMs(view, at + 61_000)).toBe(0); expect(arrivingMs(undefined, at)).toBe(0); });
  it('is over at once after Skip', () => expect(arrivingMs({ ...view, skipped: true }, at)).toBe(0));
  it('shows the whole time of the scene until then', () => { expect(heldTime(80_000, view, 0)! / 1000).toBeCloseTo(20, 0); expect(heldTime(null, view, 0)).toBeNull(); expect(heldTime(20_000, undefined, 0)).toBe(20_000); expect(heldTime(10_000, view, 0)).toBe(0); });
});

describe('a screen that hears of it late', () => {
  const left = (key: 'walk' | 'bus', speed: 'fast' | 'normal' | 'slow', late: number) => nextSceneMs(key, speed) + NEXT_SCENE_SLACK_MS - late;
  it.each(['fast', 'normal', 'slow'] as const)('plays a %s one at its own speed after the usual way to the shared screen', speed => {
    // The command, the server's next look at its notices (250), the screen's own wait (150), the sync and drawing it.
    for (const late of [0, 440, 700]) expect(playsMs(nextSceneMs('walk', speed), left('walk', speed, late))).toBe(nextSceneMs('walk', speed));
  });
  it('waits for pictures only as long as it can still play at a fair speed', () => {
    const wait = mayWaitMs(900, left('walk', 'normal', 440)); expect(wait).toBeCloseTo(660, 6); expect(playsMs(900, left('walk', 'normal', 440) - wait)).toBeCloseTo(600, 6);
    expect(mayWaitMs(900, 300)).toBe(0);
  });
  it('never runs over the time of the scene, and leaves out what nobody would see', () => { expect(playsMs(900, 500)).toBe(500); expect(playsMs(900, 199)).toBeNull(); expect(playsMs(900, 0)).toBeNull(); });
  it('the fade that stands in is short', () => { expect(wholeMs(1800, true)).toBe(450); expect(wholeMs(1800, false)).toBe(1800); });
});

it('every kind of next scene has a picture on an answer colour', () => { for (const fit of Object.keys(NEXT_SCENE_FITS) as (keyof typeof NEXT_SCENE_FITS)[]) { const { icon, color } = scenePicture(fit); expect(icon).toBeTruthy(); expect(color).toBeGreaterThanOrEqual(1); expect(color).toBeLessThanOrEqual(6); } });

it('Look keeps the choice, and leaves no trace of it when it is taken away', () => {
  const game = { title: 'Friday', nodes: [] } as unknown as Definition; const chosen = withLayer(game, { kind: 'game' }, { nextScene: { use: 'surprise' } });
  expect(chosen).toMatchObject({ presentation: { nextScene: { use: 'surprise' } } }); expect(withLayer(chosen, { kind: 'game' }, {})).toEqual(game);
});
