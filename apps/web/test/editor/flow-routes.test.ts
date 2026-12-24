import { describe, expect, it } from 'vitest';
import { CARD_HEIGHT, CARD_WIDTH, PORT_Y, snap, type Point } from '../../src/editor/model.js';
import { autoRoute, cornersToKeep, middleOf, movePiece, pieceAt, routeArrow, routePath, routePaths, sideBySide, type CardBox, type MapLine } from '../../src/editor/flow/routes.js';

const card = (x: number, y: number): CardBox => ({ x, y, width: CARD_WIDTH, height: CARD_HEIGHT });
const out = (box: CardBox): Point => ({ x: box.x + box.width, y: box.y + PORT_Y }); const into = (box: CardBox): Point => ({ x: box.x, y: box.y + PORT_Y });
/** Straight pieces only, right out of the one card and right into the other, no piece back over the one before. */
function expectNeat(line: Point[], what = '') {
  line.slice(1).forEach((point, index) => expect((point.x === line[index]!.x) !== (point.y === line[index]!.y), what).toBe(true));
  line.slice(2).forEach((point, index) => expect((point.x === line[index + 1]!.x) !== (line[index + 1]!.x === line[index]!.x), what).toBe(true));
  expect(line[1]!.x, what).toBeGreaterThan(line[0]!.x); expect(line.at(-2)!.x, what).toBeLessThan(line.at(-1)!.x);
}
const behind = (line: Point[], boxes: CardBox[]) => boxes.filter(box => line.some((b, index) => { const a = line[index - 1]; return a && Math.max(a.x, b.x) > box.x + 1 && Math.min(a.x, b.x) < box.x + box.width - 1 && Math.max(a.y, b.y) > box.y + 1 && Math.min(a.y, b.y) < box.y + box.height - 1; }));

describe('arrows that find their own way', () => {
  it('go straight, or step halfway, when nothing is in the way', () => {
    const a = card(0, 0); const b = card(480, 0); const c = card(480, 240);
    expect(autoRoute(out(a), into(b), [a, b])).toEqual([out(a), into(b)]);
    const step = autoRoute(out(a), into(c), [a, c]); expect(step).toHaveLength(4); expect(step[1]!.x).toBe(384); expect(middleOf(step)).toEqual({ x: 384, y: 180 });
  });
  it('go back through the gap between two rows, not round the outside', () => {
    const boxes = [card(1224, 24), card(0, 528)]; const line = autoRoute(out(boxes[0]!), into(boxes[1]!), boxes);
    expectNeat(line); expect(line).toHaveLength(6); expect(line[1]!.x).toBe(out(boxes[0]!).x + 24); expect(line[4]!.x).toBe(-24); expect(line[2]!.y).toBeGreaterThan(216); expect(line[2]!.y).toBeLessThan(528);
  });
  it('never run behind a card, however the scenes lie', () => {
    let seed = 7; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647; let checked = 0;
    for (let map = 0; map < 60; map++) {
      const boxes: CardBox[] = [];
      for (let tries = 0; tries < 80 && boxes.length < 14; tries++) { const box = card(snap(random() * 2400), snap(random() * 1600)); if (boxes.every(other => Math.abs(other.x - box.x) >= CARD_WIDTH + 48 || Math.abs(other.y - box.y) >= CARD_HEIGHT + 24)) boxes.push(box); }
      for (let index = 1; index < boxes.length; index++) { const line = autoRoute(out(boxes[index - 1]!), into(boxes[index]!), boxes); const what = `map ${map}, arrow ${index}`; expectNeat(line, what); expect(behind(line, boxes), what).toEqual([]); checked++; }
    }
    expect(checked).toBeGreaterThan(400);
  });
});

/** The longest stretch two arrows share, apart from the pieces at a port they have in common. */
function shared(a: Point[], b: Point[]) {
  let most = 0;
  a.slice(1).forEach((q, i) => b.slice(1).forEach((s, j) => {
    const p = a[i]!; const r = b[j]!; const flat = p.y === q.y; if (flat !== (r.y === s.y) || (flat ? p.y !== r.y : p.x !== r.x)) return;
    if (i === 0 && j === 0 && p.x === r.x && p.y === r.y || i === a.length - 2 && j === b.length - 2 && q.x === s.x && q.y === s.y) return;
    const [k, l, m, n] = flat ? [p.x, q.x, r.x, s.x] : [p.y, q.y, r.y, s.y]; most = Math.max(most, Math.min(Math.max(k, l), Math.max(m, n)) - Math.max(Math.min(k, l), Math.min(m, n)));
  })); return most;
}
describe('arrows through the same gap', () => {
  const left = [card(0, 0), card(0, 240), card(0, 480)]; const right = [card(480, 0), card(480, 240), card(480, 480)]; const all = [...left, ...right];
  const between = (from: number, to: number, placed?: boolean): MapLine => ({ id: `${from}-${to}`, line: autoRoute(out(left[from]!), into(right[to]!), all), ...(placed ? { placed } : {}) });
  it('run side by side, none on top of another', () => {
    const drawn = [...sideBySide([between(0, 2), between(1, 2), between(0, 1)], all).values()];
    drawn.forEach((line, index) => { expectNeat(line); expect(behind(line, all)).toEqual([]); drawn.slice(index + 1).forEach(other => expect(shared(line, other)).toBe(0)); });
    // Arrows that swap places or chase each other round cannot all be free: what is left is a short step at a port.
    for (const pairs of [[[0, 2], [1, 0], [2, 1]], [[0, 2], [1, 2], [2, 0]]] as const) {
      const round = [...sideBySide(pairs.map(([from, to]) => between(from, to)), all).values()];
      round.forEach((line, index) => round.slice(index + 1).forEach(other => expect(shared(line, other)).toBeLessThanOrEqual(24)));
    }
  });
  it('arrows that share nothing, and the one its author placed, stay exactly where they are', () => {
    const apart = [between(0, 1), { ...between(1, 2), line: movePiece(between(1, 2).line, 1, 336, all)! }]; expect([...sideBySide(apart, all).values()]).toEqual(apart.map(({ line }) => line));
    const mine = between(1, 0, true); const drawn = sideBySide([between(0, 2), mine], all); expect(drawn.get('1-0')).toEqual(mine.line); expect(drawn.get('0-2')).not.toEqual(between(0, 2).line);
  });
  it('on a big, busy map hardly ever share a stretch, never go behind a scene, and are ready in time', () => {
    const boxes = Array.from({ length: 60 }, (_, index) => card((index % 10) * 360, Math.floor(index / 10) * 288)); let seed = 11; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const lines = boxes.map((box, index): MapLine => ({ id: String(index), line: autoRoute(out(box), into(boxes[index % 5 === 0 ? (index + 1 + Math.floor(random() * 15)) % 60 : (index + 1) % 60]!), boxes) }));
    const begin = performance.now(); const drawn = [...sideBySide(lines, boxes).values()]; expect(performance.now() - begin).toBeLessThan(500);
    const count = (list: Point[][]) => list.reduce((sum, line, index) => sum + list.slice(index + 1).filter(other => shared(line, other) > 2).length, 0);
    drawn.forEach(line => { expectNeat(line); expect(behind(line, boxes)).toEqual([]); });
    const before = count(lines.map(({ line }) => line)); const after = count(drawn); expect(before).toBeGreaterThan(5); expect(after).toBe(0);
  });
});

describe('arrows that cross', () => {
  const flat = [{ x: 0, y: 50 }, { x: 200, y: 50 }]; const upright = (x: number) => [{ x: x - 40, y: 0 }, { x, y: 0 }, { x, y: 100 }, { x: x + 40, y: 100 }];
  it('the flat one bumps up over the upright one, whichever way it runs', () => {
    const paths = routePaths(new Map([['flat', flat], ['back', [...flat].reverse().map(({ x, y }) => ({ x, y: y + 10 }))], ['up', upright(100)]]));
    expect(paths.get('flat')).toBe('M 0 50 L 94 50 A 6 6 0 0 1 106 50 L 200 50'); expect(paths.get('back')).toBe('M 200 60 L 106 60 A 6 6 0 0 0 94 60 L 0 60');
    expect(paths.get('up')).toBe(routePath(upright(100)));
  });
  it('one bump for two arrows on the same line, one each for two side by side, none where they only meet', () => {
    const bumps = (others: Point[][], line = flat) => routePaths(new Map([['flat', line], ...others.map((other, index) => [String(index), other] as [string, Point[]])])).get('flat')!.split('A').length - 1;
    expect(bumps([upright(100), upright(100)])).toBe(1); expect(bumps([upright(100), upright(112)])).toBe(2);
    expect(bumps([[{ x: 60, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 50 }, { x: 200, y: 50 }]])).toBe(0);
  });
  it('a corner right beside a bump leaves room for it', () => {
    expect(routePaths(new Map([['a', [{ x: 0, y: 50 }, { x: 112, y: 50 }, { x: 112, y: 200 }]], ['up', upright(100)]])).get('a')).toBe('M 0 50 L 94 50 A 6 6 0 0 1 106 50 L 106 50 Q 112 50 112 56 L 112 200');
  });
});

describe('an arrow its author moved', () => {
  const a = card(0, 0); const b = card(720, 240); const boxes = [a, b]; const line = autoRoute(out(a), into(b), boxes);
  it('moves only the dragged piece, on the grid, and keeps it', () => {
    const moved = movePiece(line, 1, 601, boxes)!; expect(moved[1]!.x).toBe(600); expect(moved).toHaveLength(4);
    const kept = cornersToKeep(moved, boxes); expect(routeArrow(out(a), into(b), kept, boxes)).toEqual(moved);
    // Its scenes can move: the piece stays, the ends go along.
    const lower = card(720, 480); expect(routeArrow(out(a), into(lower), kept, [a, lower])).toEqual([out(a), { x: 600, y: 72 }, { x: 600, y: 552 }, into(lower)]);
  });
  it('a straight arrow can be pulled down, and back again', () => {
    const c = card(480, 0); const straight = [out(a), into(c)]; const down = movePiece(straight, 0, 300, [a, c])!;
    expectNeat(down); expect(down).toHaveLength(6); expect(down[2]!.y).toBe(312);
    const back = movePiece(down, 2, 76, [a, c])!; expect(back).toEqual(straight); expect(cornersToKeep(back, [a, c])).toEqual([]);
  });
  it('lands beside a card, never behind it', () => {
    const between = card(480, 96); const all = [a, between, card(960, 0)]; const straight = autoRoute(out(a), into(all[2]!), all);
    for (let piece = 0; piece < straight.length - 1; piece++) for (let wanted = -400; wanted <= 1400; wanted += 25) { const moved = movePiece(straight, piece, wanted, all); if (moved) { expectNeat(moved); expect(behind(moved, all)).toEqual([]); } }
  });
  it('goes round a card that is put on it, and comes back when the card leaves', () => {
    const kept = cornersToKeep(movePiece(line, 1, 600, boxes)!, boxes); const inTheWay = card(456, 100);
    const round = routeArrow(out(a), into(b), kept, [...boxes, inTheWay]); expect(behind(round, [...boxes, inTheWay])).toEqual([]);
    expect(routeArrow(out(a), into(b), kept, boxes)[1]!.x).toBe(600);
  });
  it('a bend point saved before (a loose point) no longer makes a stub or runs behind a scene', () => {
    // The owner's map of 24 December: Street view back up to Pick teams, with one bend point low on the left.
    const street = card(0, 312); const teams = card(120, 0); const both = [street, teams];
    const now = routeArrow(out(street), into(teams), [{ x: 48, y: 624 }], both); expectNeat(now); expect(behind(now, both)).toEqual([]);
    // One that was fine still leads the arrow through its point.
    const fine = routeArrow(out(a), into(b), [{ x: 480, y: 480 }], boxes); expectNeat(fine); expect(fine.some(point => point.x === 480)).toBe(true);
  });
  it('knows which piece the pointer is on, and draws round corners', () => {
    expect(pieceAt(line, { x: 300, y: 80 })).toBe(0); expect(pieceAt(line, { x: line[1]!.x + 5, y: 200 })).toBe(1);
    expect(routePath([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 50 }])).toBe('M 0 0 L 90 0 Q 100 0 100 10 L 100 50');
  });
});
