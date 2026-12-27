import { describe, expect, it } from 'vitest';
import { arrival, around, barLength, besideDial, BOARD, cards, columns, doors, fitFaces, fitNamed, fitText, hanging, insideArc, insideDial, lanes, PILE, pileRanges, piles, pilesUnder, rows, scaleFor, SMALLEST_FACE, spread, teamLane, wall, works } from '../../src/results/measure.js';

const ALL = [1, 2, 3, 4, 5, 6, 12, 13, 30, 40, 100, 500];
const range = (count: number) => Array.from({ length: count }, (_, index) => index);

describe('people on a line', () => {
  it('keeps people apart and inside, near where they really were', () => {
    // Board game-cut-the-line: 612, 676, 691 and 864 hang 200 apart.
    expect(spread([612, 676, 691, 864], 200, 114, 1326).map(Math.round)).toEqual([411, 611, 811, 1011]);
    // Board game-reaction-duel: only those that would touch are moved.
    expect(spread([223, 807, 914, 1177], 200, 114, 1326).map(Math.round)).toEqual([223, 761, 961, 1177]);
    for (const count of ALL.slice(0, 7)) for (const spots of [range(count).map(() => 1376), range(count).map(() => 64), range(count).map(() => 700)]) {
      const { gap } = hanging(count); const at = spread(spots, gap, 114, 1326);
      expect(at).toHaveLength(count); expect(Math.min(...at)).toBeGreaterThanOrEqual(113.9); expect(Math.max(...at)).toBeLessThanOrEqual(1326.1);
      at.slice(1).forEach((x, index) => expect(x - at[index]!).toBeGreaterThanOrEqual(gap - .01));
    }
  });
  it('has the board sizes at 4 and 12', () => {
    expect(hanging(4)).toMatchObject({ gap: 200, face: 108, winner: 135, name: 26, value: 23, pill: 33 });
    expect(hanging(12)).toMatchObject({ gap: 99, face: 76, winner: 95, name: 19, value: 17, pill: 24 });
  });
  it('scales to the answers with round ends, and lets one far outside stand at the end', () => {
    expect(scaleFor([28, 31, 34, 36, 38, 40, 43, 45, 47, 50, 55, 63], 41)).toEqual({ from: 20, to: 70 });
    const far = scaleFor([39, 40, 41, 42, 43, 9000], 41); expect(far.to).toBeLessThan(60);
    const same = scaleFor([41, 41, 41], 41); expect(same.from).toBeLessThan(41); expect(same.to).toBeGreaterThan(41);
    expect(scaleFor([1, 2, 3], 0, 0).from).toBe(0);
  });
  it('piles everyone under the line without a pile below 760, up to 130 people, and counts the rest', () => {
    for (const count of ALL) for (const spots of [range(count).map(() => 700), range(count).map(() => 1384), range(count).map(index => PILE.left + index * 7919 % 1078)]) {
      const { places, more } = pilesUnder(spots);
      expect(places.length + more).toBe(count); if (count <= 130) expect(more).toBe(0);
      for (const place of places) { expect(place.y + PILE.face).toBeLessThanOrEqual(BOARD.bottom + .01); expect(place.x).toBeGreaterThanOrEqual(PILE.left); expect(place.x + PILE.face).toBeLessThanOrEqual(PILE.right); }
      expect(new Set(places.map(place => `${place.x},${Math.round(place.y)}`)).size).toBe(places.length);
    }
  });
});

describe('the other layouts', () => {
  it('gives everyone the same card on the screen, and counts what does not fit', () => {
    for (const count of ALL) for (const [shape, least] of [[1, 96], [2.1, 210]] as const) {
      const fit = cards(count, shape, least); expect(fit.places).toHaveLength(fit.shown); expect(fit.shown + fit.more).toBe(count); if (count <= 12) expect(fit.more).toBe(0);
      for (const place of fit.places) { expect(place.x).toBeGreaterThanOrEqual(63.9); expect(place.x + fit.width).toBeLessThanOrEqual(1376.1); expect(place.y).toBeGreaterThanOrEqual(205.9); expect(place.y + fit.height).toBeLessThanOrEqual(750.1); }
    }
  });
  it('keeps columns side by side on the screen', () => {
    for (const count of ALL.slice(0, 8)) { const { width, lefts } = columns(count, 14, 340); expect(lefts).toHaveLength(count); expect(lefts[0]!).toBeGreaterThanOrEqual(63.9); expect(lefts.at(-1)! + width).toBeLessThanOrEqual(1376.1); }
  });
  it('makes letters smaller for a longer text, and for one long word', () => {
    expect(fitText('Gravity.', 620, 330, 58)).toBe(58); expect(fitText('word '.repeat(70), 620, 330, 58)).toBeLessThan(40); expect(fitText('Donaudampfschifffahrtsgesellschaft', 300, 330, 58)).toBeLessThan(20); expect(fitText('x '.repeat(900), 300, 100, 58, 14)).toBe(14);
  });
  it('fits faces in a box, never under 40, and counts what does not fit', () => {
    for (const count of ALL) for (const [width, height] of [[1312, 66], [380, 400], [700, 420], [195, 390]] as const) {
      const fit = fitFaces(count, width, height); expect(fit.size).toBeGreaterThanOrEqual(SMALLEST_FACE); expect(fit.shown + fit.more).toBe(count);
      expect(Math.ceil(fit.shown / fit.perRow) * (fit.size + 8) - 8 + (fit.more ? 34 : 0)).toBeLessThanOrEqual(height + 34);
    }
    // Board 30-tap-race: 25 faces of 45 in one row.
    expect(fitFaces(25, 1312, 66, { largest: 45, gap: 5 })).toMatchObject({ size: 45, shown: 25, more: 0 });
    expect(fitFaces(500, 1312, 96, { largest: 45, gap: 5 }).more).toBeGreaterThan(400);
  });
  it('names people while they fit', () => {
    expect(fitNamed(2, 400, 330, true)).toMatchObject({ face: 150 }); expect(fitNamed(3, 640, 220, true)).toMatchObject({ face: 112 }); expect(fitNamed(12, 380, 380, true)).toBeNull();
  });
  it('gives the lanes the board sizes and keeps them on the screen', () => {
    expect(lanes(4)).toMatchObject({ height: 116, tops: [237, 371, 505, 639] }); expect(lanes(2, true)).toMatchObject({ height: 150, tops: [333, 509] });
    expect(lanes(30)).toMatchObject({ shown: 5, height: 76, tops: [240, 334, 428, 522, 616] });
    for (const count of ALL) for (const teams of [false, true]) { const lane = lanes(teams ? Math.min(count, 8) : count, teams); expect(lane.tops.at(-1)! + lane.height).toBeLessThanOrEqual(BOARD.bottom + 6); if (lane.rest) expect(lane.rest.top + lane.rest.height).toBeLessThanOrEqual(BOARD.bottom); }
    // Board game-tap-race: 61, 54, 48 and 33 taps.
    expect([61, 54, 48, 33].map(value => barLength(value / 61, lanes(4)))).toEqual([971, 870, 783, 566]);
    expect(barLength(0, lanes(4))).toBeGreaterThan(350);
  });
  it('sizes the cards by place: the board for four, the same for the same place', () => {
    expect(works([1, 2, 3, 4])).toEqual([{ x: 64, y: 220, size: 380 }, { x: 500, y: 310, size: 290 }, { x: 836, y: 340, size: 260 }, { x: 1142, y: 370, size: 230 }]);
    const tied = works([1, 1, 1, 4]); expect(new Set(tied.slice(0, 3).map(card => Math.round(card.size))).size).toBe(1);
    for (const places of [[1], [1, 2], [1, 1, 1, 1], [1, 1, 1, 4]]) for (const card of works(places)) { expect(card.x).toBeGreaterThanOrEqual(63.9); expect(card.x + card.size).toBeLessThanOrEqual(1376.1); }
  });
  it('puts everyone on the wall', () => {
    expect(wall(27)).toMatchObject({ columns: 6, step: 106, card: 92, face: 42, shown: 27, more: 0 });
    for (const count of ALL) { const fit = wall(count); expect(fit.shown + fit.more).toBe(count); expect(fit.face).toBeGreaterThanOrEqual(SMALLEST_FACE); expect(Math.ceil(fit.shown / fit.columns) * fit.step).toBeLessThanOrEqual(fit.height + fit.step * .14); }
  });
  it('keeps rows and piles on the screen', () => {
    expect(rows(4).tops).toEqual([216, 355, 494, 633]);
    for (const count of [1, 2, 3, 4, 5]) expect(rows(count).tops.at(-1)! + rows(count).height).toBeLessThanOrEqual(756.1);
    expect(piles([4, 7, 8, 6, 3, 2]).size).toBe(80);
    for (const count of ALL) { const pile = piles([count, 1, 1, 1, 1, 1]); expect(pile.size).toBeGreaterThanOrEqual(SMALLEST_FACE); expect(pile.columns[0]!.shown + pile.columns[0]!.more).toBe(count); }
  });
  it('gives every result that earned points its own pile and shares the others out', () => {
    expect(pileRanges([6, 5, 4, 3], () => false)).toEqual([6, 5, 4, 3].map(value => ({ from: value, to: value })));
    const ranges = pileRanges([0, 1, 3, 4, 5, 6, 7, 8, 10], value => value <= 3); expect(ranges.slice(0, 3)).toEqual([0, 1, 3].map(value => ({ from: value, to: value }))); expect(ranges.length).toBeLessThanOrEqual(6);
    for (const values of [range(30), range(30).reverse(), [0, 40], range(9)]) { const all = pileRanges(values, value => value === values[0]); expect(all.length).toBeLessThanOrEqual(6);
      for (const value of values) expect(all.filter(entry => value >= entry.from && value <= entry.to)).toHaveLength(1); }
  });
  it('never names a pile after results nobody can have', () => {
    expect(pileRanges([6, 5, 4, 3, 2, 1, 0], value => value >= 4).at(-1)).toEqual({ from: 0, to: 1 });
    for (const values of [[6, 5, 4, 3, 2, 1, 0], range(9), range(30), range(30).reverse()]) for (const entry of pileRanges(values, value => value === values[0])) { expect(entry.from).toBeGreaterThanOrEqual(Math.min(...values)); expect(entry.to).toBeLessThanOrEqual(Math.max(...values)); }
  });
  it('keeps a team’s name clear of its players, also on a short bar', () => {
    for (const teams of [2, 3, 4, 6, 8]) for (const members of [1, 2, 5, 6, 9, 15]) for (const share of [0, .3, 1]) {
      const lane = lanes(teams, true); const face = Math.min(93, lane.height * .62); const fit = teamLane(barLength(share, lane), lane.longest, members, face, { letters: 6, size: 27 });
      expect(fit.shown).toBeGreaterThan(0); expect(fit.shown + fit.more).toBe(members); expect(fit.bar - 18 - fit.wide).toBeGreaterThanOrEqual(30 + 80); expect(fit.bar).toBeLessThanOrEqual(Math.max(lane.longest, barLength(share, lane)));
    }
    expect(teamLane(1012, 1012, 3, 93, { letters: 4, size: 46 })).toMatchObject({ bar: 1012, shown: 3, more: 0 });
  });
  it('keeps the whole circle of Match the Angle inside the screen, nobody over another', () => {
    for (const angles of [[202, 292, 347, 289], [10, 20, 30, 40, 50], [100, 120, 180, 200, 250], [359], [90, 270], [0, 0, 0, 0, 0]]) { const places = besideDial(angles); expect(places).toHaveLength(angles.length);
      places.forEach((place, index) => { expect(place.y).toBeGreaterThanOrEqual(260); expect(place.y).toBeLessThanOrEqual(690); for (const other of places.slice(index + 1)) if (other.x === place.x) expect(Math.abs(other.y - place.y)).toBeGreaterThanOrEqual(106.9); }); }
    for (const count of ALL) { const { places, more } = insideDial(range(count).map(index => index * 13 % 3 ? 300 : 20)); expect(places.length + more).toBe(count); if (count <= 30) expect(more).toBe(0);
      places.forEach((place, index) => { for (const other of places.slice(index + 1)) expect(Math.hypot(place.x - other.x, place.y - other.y)).toBeGreaterThanOrEqual(45.9); }); }
  });
  it('keeps doors and the half circle inside the screen', () => {
    expect(doors(4, false).lefts).toEqual([104, 422, 740, 1058]);
    for (const count of [2, 3, 4, 6, 8]) { const at = doors(count, true); expect(at.lefts[0]).toBeGreaterThanOrEqual(63.9); expect(at.lefts.at(-1)! + at.width).toBeLessThanOrEqual(1376.1); }
    for (const angles of [[63, 52, 71, 118], [60, 60, 60, 60, 60], [0, 180], [1]]) for (const place of around(angles)) { expect(place.x).toBeGreaterThan(150); expect(place.x).toBeLessThan(1320); expect(place.y).toBeGreaterThan(180); expect(place.y).toBeLessThan(640); }
    for (const count of ALL) { const { places, more } = insideArc(range(count).map(() => 60)); expect(places.length + more).toBe(count); if (count <= 100) expect(more).toBe(0); }
  });
  it('brings the winner in last and is done in time', () => {
    for (const count of ALL) { const times = range(count).map(rank => arrival(rank, count)); expect(times[0]).toBe(Math.max(...times)); expect(times[0]).toBeLessThanOrEqual(2.5); }
  });
});
