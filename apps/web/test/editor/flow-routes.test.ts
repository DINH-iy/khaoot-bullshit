import { describe, expect, it } from 'vitest';
import { CARD_HEIGHT, CARD_WIDTH, PORT_Y, snap, type Point } from '../../src/editor/model.js';
import { autoRoute, cornersToKeep, middleOf, movePiece, pieceAt, routeArrow, routePath, type CardBox } from '../../src/editor/flow/routes.js';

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
