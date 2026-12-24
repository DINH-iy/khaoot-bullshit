import { GRID, snap, type Point } from '../model.js';

/**
 * How an arrow runs over the map: straight pieces and corners, out of a card's right side and into the next one's left.
 * By itself it goes round every card. An author can drag a piece (up and down, or sideways); the corners are then kept
 * with the arrow (model.ts, bends) and used as long as no card is in the way.
 */
export interface CardBox { x: number; y: number; width: number; height: number }
/** The shortest piece at a port, so an arrow always visibly leaves and arrives. */
const STUB = GRID;
/** What a corner costs next to a pixel of length: a little longer is better than a zigzag. */
const CORNER_COST = 60;
/** How close to a card an arrow that finds its own way may run. */
const ROOM = 6;

/** Whether a straight piece runs through a card (grown by `room`; its edge itself is free, for the ports). */
function crosses(a: Point, b: Point, box: CardBox, room = -1): boolean {
  return Math.max(a.x, b.x) > box.x - room && Math.min(a.x, b.x) < box.x + box.width + room
    && Math.max(a.y, b.y) > box.y - room && Math.min(a.y, b.y) < box.y + box.height + room;
}
/** The cards a line runs through. With `room` it also keeps that far away, except at its two ports. */
const inTheWay = (line: Point[], boxes: readonly CardBox[], room = -1) => boxes.filter(box =>
  line.some((point, index) => index > 0 && crosses(line[index - 1]!, point, box, index === 1 || index === line.length - 1 ? -1 : room)));

/** The same line without double points, points along a straight piece, and pieces that run back over themselves. */
function tidy(line: Point[]): Point[] {
  const out: Point[] = [];
  for (const point of line) {
    out.push(point);
    for (;;) {
      const [a, b, c] = out.slice(-3); const last = out.at(-1)!; const before = out.at(-2);
      if (before && before.x === last.x && before.y === last.y) { out.pop(); continue; }
      if (a && b && c && (a.x === b.x && b.x === c.x || a.y === b.y && b.y === c.y)) { out.splice(-2, 1); continue; }
      break;
    }
  }
  return out;
}

/** The plain way: across, one step up or down halfway, across; or back round under the card when the next one is not to the right. */
function plain(from: Point, to: Point): Point[] {
  if (to.x - from.x >= STUB) { const middle = snap((from.x + to.x) / 2); const x = middle > from.x && middle < to.x ? middle : (from.x + to.x) / 2; return tidy([from, { x, y: from.y }, { x, y: to.y }, to]); }
  const lane = snap(Math.max(from.y, to.y) + GRID * 7);
  return tidy([from, { x: from.x + STUB, y: from.y }, { x: from.x + STUB, y: lane }, { x: to.x - STUB, y: lane }, { x: to.x - STUB, y: to.y }, to]);
}

/** The shortest way with few corners round these cards, along lines beside and between them; null when there is none. */
function around(from: Point, to: Point, boxes: readonly CardBox[]): Point[] | null {
  // Lines beside a card cost a little more than lines halfway between two, so an arrow runs through the middle of a gap.
  const xs = new Map<number, number>(); const ys = new Map<number, number>();
  const add = (lines: Map<number, number>, at: number, cost: number) => { const value = Math.round(at); lines.set(value, Math.min(lines.get(value) ?? Infinity, cost)); };
  const start = { x: Math.round(from.x + STUB), y: from.y }; const end = { x: Math.round(to.x - STUB), y: to.y };
  add(xs, start.x, 0); add(xs, end.x, 0); ys.set(start.y, 0); ys.set(end.y, 0);
  for (const box of boxes) {
    for (const gap of [STUB, STUB / 2]) { const cost = gap === STUB ? 1 : 4; add(xs, box.x - gap, cost); add(xs, box.x + box.width + gap, cost); add(ys, box.y - gap, cost); add(ys, box.y + box.height + gap, cost); }
    for (const other of boxes) {
      if (other.x > box.x + box.width) add(xs, (box.x + box.width + other.x) / 2, 0);
      if (other.y > box.y + box.height) add(ys, (box.y + box.height + other.y) / 2, 0);
    }
  }
  const X = [...xs.keys()].sort((a, b) => a - b); const Y = [...ys.keys()].sort((a, b) => a - b);
  // A state is a crossing and the way it was reached (0 across, 1 up or down).
  const id = (x: number, y: number, way: number) => (y * X.length + x) * 2 + way;
  const best = new Map<number, number>(); const cameFrom = new Map<number, number>();
  const pointAt = (state: number): Point => { const cell = state >> 1; return { x: X[cell % X.length]!, y: Y[Math.floor(cell / X.length)]! }; };
  const left = (point: Point) => Math.abs(point.x - end.x) + Math.abs(point.y - end.y);
  const first = id(X.indexOf(start.x), Y.indexOf(start.y), 0); const goal = id(X.indexOf(end.x), Y.indexOf(end.y), 0) >> 1;
  const queue: { state: number; cost: number; total: number }[] = [];
  const push = (item: typeof queue[number]) => { let at = queue.push(item) - 1; while (at > 0) { const up = (at - 1) >> 1; if (queue[up]!.total <= item.total) break; queue[at] = queue[up]!; at = up; } queue[at] = item; };
  const pop = () => {
    const top = queue[0]!; const item = queue.pop()!; if (!queue.length) return top; let at = 0;
    for (;;) { let down = at * 2 + 1; if (down >= queue.length) break; if (down + 1 < queue.length && queue[down + 1]!.total < queue[down]!.total) down++; if (queue[down]!.total >= item.total) break; queue[at] = queue[down]!; at = down; }
    queue[at] = item; return top;
  };
  best.set(first, 0); push({ state: first, cost: 0, total: left(start) });
  while (queue.length) {
    const { state, cost } = pop(); if (cost > best.get(state)!) continue;
    if (state >> 1 === goal) {
      const line = [to]; for (let at: number | undefined = state; at !== undefined; at = cameFrom.get(at)) line.unshift(pointAt(at));
      return tidy([from, ...line]);
    }
    const way = state & 1; const cell = state >> 1; const x = cell % X.length; const y = Math.floor(cell / X.length); const here = { x: X[x]!, y: Y[y]! };
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx; const ny = y + dy; if (nx < 0 || ny < 0 || nx >= X.length || ny >= Y.length) continue;
      // Never straight back into the port it came from.
      if (state === first && dx === -1) continue;
      // Nor past the other port and back into it.
      const arrives = id(nx, ny, 0) >> 1 === goal; if (arrives && dx === -1) continue;
      const there = { x: X[nx]!, y: Y[ny]! }; if (boxes.some(box => crosses(here, there, box, ROOM))) continue;
      const turn = dx ? 0 : 1; const next = id(nx, ny, turn);
      const price = cost + Math.abs(there.x - here.x) + Math.abs(there.y - here.y) + (turn === way ? 0 : CORNER_COST + (turn ? xs.get(here.x)! : ys.get(here.y)!)) + (arrives && turn ? CORNER_COST : 0);
      if (price < (best.get(next) ?? Infinity)) { best.set(next, price); cameFrom.set(next, state); push({ state: next, cost: price, total: price + left(there) }); }
    }
  }
  return null;
}

/** An arrow that finds its own way: straight on when that is free, else round the cards (or back between them). */
export function autoRoute(from: Point, to: Point, boxes: readonly CardBox[]): Point[] {
  const simple = plain(from, to); let found = inTheWay(simple, boxes, ROOM); if (!found.length && to.x - from.x >= STUB) return simple;
  // Only cards that turn out to be in the way are looked at, so a big game costs no more than a small one.
  const known = new Set(boxes.filter(box => Math.abs(box.x + box.width - from.x) < 1 && from.y > box.y && from.y < box.y + box.height || Math.abs(box.x - to.x) < 1 && to.y > box.y && to.y < box.y + box.height));
  for (let pass = 0; pass < 30; pass++) {
    const size = known.size; for (const box of found) known.add(box); if (pass && known.size === size) break;
    const line = around(from, to, [...known]); if (!line) break;
    found = inTheWay(line, boxes, ROOM); if (!found.length) return line;
  }
  return simple;
}

/** The line through an arrow's kept corners. Its first and last corner go along with their cards; older bends are joined with a corner. */
function throughCorners(from: Point, to: Point, corners: readonly Point[]): Point[] {
  const kept = corners.map(point => ({ ...point })); const count = kept.length;
  if (count > 1 && kept[0]!.x === kept[1]!.x) kept[0]!.y = from.y;
  if (count > 1 && kept[count - 1]!.x === kept[count - 2]!.x) kept[count - 1]!.y = to.y;
  const line = [from]; const first = kept[0]!; const last = kept[count - 1]!;
  if (first.y !== from.y) line.push(...(first.x >= from.x + STUB ? [{ x: first.x, y: from.y }] : [{ x: from.x + STUB, y: from.y }, { x: from.x + STUB, y: first.y }]));
  for (const point of kept) { const before = line.at(-1)!; if (before.x !== point.x && before.y !== point.y) line.push({ x: point.x, y: before.y }); line.push(point); }
  if (last.y !== to.y) line.push(...(last.x <= to.x - STUB ? [{ x: last.x, y: to.y }] : [{ x: to.x - STUB, y: last.y }, { x: to.x - STUB, y: to.y }]));
  return tidy([...line, to]);
}
/** Whether a line leaves its port to the right and arrives from the left. */
const facesPorts = (line: Point[]) => line.length > 1 && line[1]!.x > line[0]!.x && line[1]!.y === line[0]!.y && line.at(-2)!.x < line.at(-1)!.x && line.at(-2)!.y === line.at(-1)!.y;

/** The points of an arrow: as its author left it, or by itself when it was never moved or a card is in the way now. */
export function routeArrow(from: Point, to: Point, corners: readonly Point[], boxes: readonly CardBox[]): Point[] {
  if (corners.length) { const line = throughCorners(from, to, corners); if (facesPorts(line) && !inTheWay(line, boxes).length) return line; }
  return autoRoute(from, to, boxes);
}

/** An arrow with one of its pieces moved to `wanted` (a height for a piece across, else a place sideways), beside any card there; null when it cannot go. */
export function movePiece(line: readonly Point[], piece: number, wanted: number, boxes: readonly CardBox[]): Point[] | null {
  const points = line.map(point => ({ ...point })); const from = points[0]!; const to = points.at(-1)!;
  const across = points[piece]!.y === points[piece + 1]!.y; const at = (point: Point) => across ? point.y : point.x;
  // The piece left at a port: a stub, or a share of a piece too short for one (a straight arrow keeps one at either end).
  const stub = (length: number) => Math.min(STUB, Math.round(length / (line.length === 2 ? 3 : 2)));
  const atEnd = to.x - stub(to.x - points.at(-2)!.x); const atStart = from.x + stub(points[1]!.x - from.x);
  // The pieces at the ports stay on their ports: moving one makes a corner just beside the card.
  if (piece === points.length - 2) points.splice(points.length - 1, 0, { x: atEnd, y: to.y }, { x: atEnd, y: to.y });
  if (piece === 0) { points.splice(1, 0, { x: atStart, y: from.y }, { x: atStart, y: from.y }); piece = 2; }
  const place = (value: number) => {
    const next = points.map((point, index) => index === piece || index === piece + 1 ? across ? { x: point.x, y: value } : { x: value, y: point.y } : point);
    const result = tidy(next); return facesPorts(result) && !inTheWay(result, boxes).length ? result : null;
  };
  // Level with a port or the next piece when near it (that takes the corners out), else on the grid; a card in the way: just beside it.
  const near = points.filter((_, index) => index !== piece && index !== piece + 1).map(at).find(value => Math.abs(value - wanted) <= GRID / 2);
  const free = place(near ?? snap(wanted)); if (free) return free;
  const beside = boxes.flatMap(box => across ? [box.y - STUB, box.y + box.height + STUB] : [box.x - STUB, box.x + box.width + STUB])
    .filter(value => Math.abs(value - wanted) < 400).sort((a, b) => Math.abs(a - wanted) - Math.abs(b - wanted));
  for (const value of beside) { const result = place(value); if (result) return result; }
  return null;
}
/** What is kept of a moved arrow: its corners, or nothing when it runs as it would by itself. */
export function cornersToKeep(line: readonly Point[], boxes: readonly CardBox[]): Point[] {
  const own = autoRoute(line[0]!, line.at(-1)!, boxes);
  return own.length === line.length && own.every((point, index) => point.x === line[index]!.x && point.y === line[index]!.y) ? [] : line.slice(1, -1).map(({ x, y }) => ({ x: Math.round(x), y: Math.round(y) }));
}

/** How far apart arrows run that would otherwise lie on top of each other. */
const APART = 12;
export interface MapLine { id: string; line: Point[]; /** Placed by its author: the others make room for it. */ placed?: boolean }
/** How much two arrows lie on top of each other, and how often they cross. Arrows of one port share the piece at it. */
function meeting(line: readonly Point[], other: readonly Point[]): { over: number; crossings: number } {
  let over = 0; let crossings = 0;
  for (let i = 1; i < line.length; i++) for (let j = 1; j < other.length; j++) {
    const a = line[i - 1]!; const b = line[i]!; const c = other[j - 1]!; const d = other[j]!; const flat = a.y === b.y; const alsoFlat = c.y === d.y;
    if (flat !== alsoFlat) {
      const [h1, h2, v1, v2] = flat ? [a, b, c, d] : [c, d, a, b];
      if (v1.x > Math.min(h1.x, h2.x) && v1.x < Math.max(h1.x, h2.x) && h1.y > Math.min(v1.y, v2.y) && h1.y < Math.max(v1.y, v2.y)) crossings++;
      continue;
    }
    const same = (p: Point, q: Point) => p.x === q.x && p.y === q.y;
    if (i === 1 && j === 1 && same(a, c) || i === line.length - 1 && j === other.length - 1 && same(b, d)) continue;
    if (Math.abs(flat ? a.y - c.y : a.x - c.x) >= APART - 2) continue;
    const [p, q, r, s] = flat ? [a.x, b.x, c.x, d.x] : [a.y, b.y, c.y, d.y];
    const shared = Math.min(Math.max(p, q), Math.max(r, s)) - Math.max(Math.min(p, q), Math.min(r, s)); if (shared > 2) over += 100 + shared;
  }
  return { over, crossings };
}
/** The line with a piece between two corners moved aside, when that leaves its shape and the cards alone. */
function aside(line: readonly Point[], piece: number, by: number, boxes: readonly CardBox[]): Point[] | null {
  const flat = line[piece]!.y === line[piece + 1]!.y;
  const next = line.map((point, index) => index === piece || index === piece + 1 ? flat ? { x: point.x, y: point.y + by } : { x: point.x + by, y: point.y } : point);
  for (const index of [piece - 1, piece + 1]) {
    const along = (points: readonly Point[]) => flat ? points[index + 1]!.y - points[index]!.y : points[index + 1]!.x - points[index]!.x;
    if (Math.sign(along(next)) !== Math.sign(along(line)) || Math.abs(along(next)) < APART - 2) return null;
  }
  return inTheWay(next, boxes, 3).length ? null : next;
}
/**
 * All arrows of the map with none on top of another: where two share a stretch, one moves aside, to the side that
 * crosses the fewest others. Straight arrows and the ones their author placed stay; only what is drawn changes.
 */
export function sideBySide(lines: readonly MapLine[], boxes: readonly CardBox[]): Map<string, Point[]> {
  const rank = ({ line, placed }: MapLine) => line.length < 4 ? 0 : placed ? 1 : 2;
  const done = new Map<string, Point[]>();
  for (const { id, line } of [...lines].sort((a, b) => rank(a) - rank(b))) {
    const others = [...done.values()];
    const cost = (candidate: readonly Point[]) => others.reduce((sum, other) => { const { over, crossings } = meeting(candidate, other); return { over: sum.over + over, total: sum.total + over * 10 + crossings * 30 }; }, { over: 0, total: 0 });
    let best = line; let now = cost(best);
    // Every piece between two corners may have to move, and moving one can free or block the next.
    for (let round = 0; round < 2 && now.over > 0; round++) for (let piece = 1; piece < line.length - 2 && now.over > 0; piece++) {
      const from = best; let lowest = now.total;
      for (let step = 1; step <= 8; step++) for (const by of [step * APART, -step * APART]) {
        const candidate = aside(from, piece, by, boxes); if (!candidate) continue;
        const price = cost(candidate); if (price.total + step < lowest) { lowest = price.total + step; best = candidate; now = price; }
      }
    }
    done.set(id, best);
  }
  return new Map(lines.map(({ id }) => [id, done.get(id)!]));
}

const lengthOf = (a: Point, b: Point) => Math.abs(b.x - a.x) + Math.abs(b.y - a.y);
export const routeLength = (line: readonly Point[]) => line.reduce((sum, point, index) => index ? sum + lengthOf(line[index - 1]!, point) : 0, 0);
/** The point this far along an arrow. */
export function pointAlong(line: readonly Point[], distance: number): Point {
  for (let index = 1; index < line.length; index++) {
    const a = line[index - 1]!; const b = line[index]!; const length = lengthOf(a, b);
    if (length && distance <= length) { const share = Math.max(0, distance) / length; return { x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share }; }
    distance -= length;
  }
  return line.at(-1)!;
}
export const middleOf = (line: readonly Point[]) => pointAlong(line, routeLength(line) / 2);
/** The piece of an arrow nearest to a point. */
export function pieceAt(line: readonly Point[], point: Point): number {
  let nearest = 0; let distance = Infinity;
  for (let index = 1; index < line.length; index++) {
    const a = line[index - 1]!; const b = line[index]!;
    const x = Math.min(Math.max(point.x, Math.min(a.x, b.x)), Math.max(a.x, b.x)); const y = Math.min(Math.max(point.y, Math.min(a.y, b.y)), Math.max(a.y, b.y));
    const away = (point.x - x) ** 2 + (point.y - y) ** 2; if (away < distance) { distance = away; nearest = index - 1; }
  }
  return nearest;
}
/** Half the width of the bump where an arrow hops over another. */
const HOP = 6;
/** The arrow as an SVG path, with rounded corners; `hops` are the points of its flat pieces where it bumps over a line it crosses. */
export function routePath(line: readonly Point[], hops: readonly Point[] = [], radius = 10): string {
  const on = (a: Point, b: Point) => a.y !== b.y ? [] : hops.filter(hop => hop.y === a.y && Math.min(Math.abs(hop.x - a.x), Math.abs(hop.x - b.x)) >= HOP + 1 && (hop.x - a.x) * (hop.x - b.x) < 0)
    .sort((p, q) => Math.abs(p.x - a.x) - Math.abs(q.x - a.x))
    // Two crossings too close together for a bump each: the first gets it.
    .filter((hop, index, all) => !index || Math.abs(hop.x - all[index - 1]!.x) >= HOP * 2);
  // A corner is rounded less when a bump is right beside it.
  const roundness = (index: number) => { const point = line[index]; const before = line[index - 1]; const after = line[index + 1]; if (!point || !before || !after) return 0;
    return Math.min(radius, lengthOf(before, point) / 2, lengthOf(point, after) / 2, ...[...on(before, point), ...on(point, after)].map(hop => Math.abs(hop.x - point.x) - HOP)); };
  return line.map((point, index) => {
    const before = line[index - 1]; const after = line[index + 1]; if (!before) return `M ${point.x} ${point.y}`;
    const way = Math.sign(point.x - before.x);
    const bumps = on(before, point).map(hop => `L ${hop.x - way * HOP} ${hop.y} A ${HOP} ${HOP} 0 0 ${way > 0 ? 1 : 0} ${hop.x + way * HOP} ${hop.y} `).join('');
    if (!after) return `${bumps}L ${point.x} ${point.y}`;
    const round = roundness(index); const toward = (other: Point) => `${point.x + Math.sign(other.x - point.x) * round} ${point.y + Math.sign(other.y - point.y) * round}`;
    return `${bumps}L ${toward(before)} Q ${point.x} ${point.y} ${toward(after)}`;
  }).join(' ');
}
/** All arrows as paths. Where two cross, the flat one hops over the upright one, so it is clear they do not join. */
export function routePaths(lines: ReadonlyMap<string, readonly Point[]>): Map<string, string> {
  const upright = [...lines].flatMap(([id, line]) => line.slice(1).flatMap((b, index) => { const a = line[index]!; return a.x === b.x ? [{ id, x: a.x, top: Math.min(a.y, b.y), bottom: Math.max(a.y, b.y) }] : []; }));
  return new Map([...lines].map(([id, line]) => [id, routePath(line, line.slice(1).flatMap((b, index) => {
    const a = line[index]!; if (a.y !== b.y) return [];
    const found = upright.filter(piece => piece.id !== id && piece.top < a.y && piece.bottom > a.y && (piece.x - a.x) * (piece.x - b.x) < 0).map(({ x }) => ({ x, y: a.y }));
    // Arrows into the same scene can share an upright piece: one bump for both.
    return found.filter((hop, at) => found.findIndex(other => other.x === hop.x) === at);
  }))]));
}
