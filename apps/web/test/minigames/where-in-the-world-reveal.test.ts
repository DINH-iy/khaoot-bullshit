import { geoCircle, GEO_REVEAL_END_S } from '@party/contracts';
import { describe, expect, it } from 'vitest';
import { splitAtDateLine } from '../../src/maps/date-line.js';
import { lateStartMs, revealFrame, stepEnd, turnStart } from '../../src/minigames/where-in-the-world/reveal-timeline.js';

const at = (lat: number, lon: number) => ({ lat, lon });
const players = ['a', 'b', 'c', 'd', 'e'].map((id, index) => ({ id, pin: at(10 * index, 5 * index), to: at(-45, 168) }));

describe('the shared screen reveal of Where in the world?', () => {
  it('starts from the beginning when the map comes up a little late, and joins a reveal long under way', () => {
    const since = '2026-12-24T20:00:00.000Z'; const ready = (ms: number) => lateStartMs(since, Date.parse(since) + ms);
    expect([ready(-500), ready(0), ready(1800), ready(60_000)]).toEqual([0, 0, 1800, 0]);
  });
  it('holds each host step where the next begins, with the prototype’s timings', () => {
    const one = revealFrame(stepEnd(1) - 0.001, players);
    expect(one.step).toBe(1);
    expect(one.drops.every(drop => drop === 1)).toBe(true); // every pin is down by the end of step 1
    expect(one.answer).toBe(0);
    expect(one.paths.every(path => path.progress === 0)).toBe(true);
    const two = revealFrame(stepEnd(2) - 0.001, players);
    expect(two.answer).toBe(1);
    expect(two.paths.every(path => path.progress === 1)).toBe(true);
    expect(two.ranks.opacity).toBe(0);
    const end = revealFrame(GEO_REVEAL_END_S, players);
    expect(end.step).toBe(3);
    expect(end.labels).toBe(1);
    expect(end.ranks).toEqual({ opacity: 1, shift: 0 });
    expect(end.fly).toBe(1);
  });

  it('keeps the closest three’s flight paths and fades the others', () => {
    const end = revealFrame(GEO_REVEAL_END_S, players);
    expect(end.paths.slice(0, 3).every(path => path.opacity > 0.9)).toBe(true);
    expect(end.paths.slice(3).every(path => path.opacity === 0)).toBe(true);
  });

  it('pops the flag in 0.3 s from 4.2 s and fades the tags in from 9.6 s', () => {
    expect(revealFrame(4.35, players).answer).toBeCloseTo(0.5);
    expect(revealFrame(9.5, players).labels).toBe(0);
    expect(revealFrame(9.8, players).labels).toBeCloseTo(0.5);
  });

  it('starts over the pins, and a third of the way round without any', () => {
    expect(turnStart(at(-45, 168), [at(10, 0), at(10, 20)]).lon).toBeCloseTo(10);
    expect(turnStart(at(-45, 168), []).lon).toBeCloseTo(-72);
  });
});

describe('rings near the date line', () => {
  it('stay a ring on each side, with no edge along the cut', () => {
    const ring = geoCircle(at(-45.0312, 168.6626), 1000);
    expect(Math.max(...ring.map(([lon]) => lon))).toBeGreaterThan(180); // continuous longitudes past 180
    const split = splitAtDateLine(ring);
    expect(split.polygons).toHaveLength(2);
    for (const [part] of split.polygons) {
      expect(part!.every(([lon]) => lon >= -180 && lon <= 180)).toBe(true);
      expect(part![0]).toEqual(part!.at(-1));
    }
    // The outline: open stretches that end on the date line, never running along it.
    for (const line of split.lines) for (let index = 1; index < line.length; index++) expect(Math.abs(line[index]![0]) === 180 && Math.abs(line[index - 1]![0]) === 180).toBe(false);
    expect(split.lines.flat().length).toBeGreaterThanOrEqual(ring.length);
  });

  it('leave a ring away from it as it is', () => {
    const ring = geoCircle(at(52.37, 4.9), 300);
    expect(splitAtDateLine(ring)).toEqual({ polygons: [[ring]], lines: [ring] });
  });
});
