export const COURSE_WIDTH = 7;
export const COURSE_HEIGHT = 5;
export const SPEED_RUN_COURSE = [
  'S...#..',
  '.##...#',
  '....#..',
  '##.#...',
  '......F',
] as const;

export const SPEED_RUN_START = 0;
export const SPEED_RUN_FINISH = COURSE_WIDTH * COURSE_HEIGHT - 1;
const DIRECTIONS = { up: [0, -1], left: [-1, 0], down: [0, 1], right: [1, 0] } as const;
export type RaceDirection = keyof typeof DIRECTIONS;

export function raceOptions(course: readonly string[], cell: number): { direction: RaceDirection; cell: number }[] {
  const x = cell % COURSE_WIDTH;
  const y = Math.floor(cell / COURSE_WIDTH);
  return (Object.keys(DIRECTIONS) as RaceDirection[]).flatMap(direction => {
    const [dx, dy] = DIRECTIONS[direction];
    const nextX = x + dx;
    const nextY = y + dy;
    const tile = nextX >= 0 ? course[nextY]?.[nextX] : undefined;
    return tile && tile !== '#' ? [{ direction, cell: nextY * COURSE_WIDTH + nextX }] : [];
  });
}

/** A maze from the start to the flag with one way through: every other tile is a crossing, joined by a random walk that never closes a loop. */
export function mazeCourse(random: (max: number) => number): string[] {
  const grid = Array.from({ length: COURSE_HEIGHT }, () => Array.from({ length: COURSE_WIDTH }, () => '#'));
  const trail: [number, number][] = [[0, 0]]; grid[0]![0] = '.';
  while (trail.length) {
    const [x, y] = trail[trail.length - 1]!;
    const ways = Object.values(DIRECTIONS).filter(([dx, dy]) => grid[y + 2 * dy]?.[x + 2 * dx] === '#');
    if (!ways.length) { trail.pop(); continue; }
    const [dx, dy] = ways[random(ways.length)]!;
    grid[y + dy]![x + dx] = '.'; grid[y + 2 * dy]![x + 2 * dx] = '.';
    trail.push([x + 2 * dx, y + 2 * dy]);
  }
  grid[0]![0] = 'S'; grid[COURSE_HEIGHT - 1]![COURSE_WIDTH - 1] = 'F';
  return grid.map(row => row.join(''));
}

export function raceCourseHasRoute(course: readonly string[]): boolean {
  const visited = new Set([SPEED_RUN_START]);
  const pending = [SPEED_RUN_START];
  for (const cell of pending) {
    if (cell === SPEED_RUN_FINISH) return true;
    for (const move of raceOptions(course, cell)) {
      if (visited.has(move.cell)) continue;
      visited.add(move.cell);
      pending.push(move.cell);
    }
  }
  return false;
}
