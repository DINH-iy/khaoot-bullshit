/**
 * Whose shape?'s outline drawn with soft corners (owner, 1 Jan 2027: not blocky): the server's path (straight lines
 * between its points, M…L…Z rings in a 1000 box) becomes curves through the middle of each line, with every point as a
 * curve's pull. The same points, so nothing more is sent; only how they are drawn. Anything it does not read stays as it is.
 */
export function smoothShape(path: string): string {
  const rings = path.split('Z').map(ring => [...ring.matchAll(/[ML]\s*(-?\d+(?:\.\d+)?)[\s,]+(-?\d+(?:\.\d+)?)/g)].map(match => [Number(match[1]), Number(match[2])] as const)).filter(ring => ring.length >= 3);
  if (!rings.length) return path;
  const mid = (a: readonly [number, number], b: readonly [number, number]) => `${((a[0] + b[0]) / 2).toFixed(1)} ${((a[1] + b[1]) / 2).toFixed(1)}`;
  return rings.map(ring => {
    const last = ring.at(-1)!; const first = ring[0]!;
    // A ring that repeats its first point at its end: once is enough.
    const points = last[0] === first[0] && last[1] === first[1] ? ring.slice(0, -1) : ring;
    return `M${mid(points.at(-1)!, points[0]!)}` + points.map((point, index) => `Q${point[0]} ${point[1]} ${mid(point, points[(index + 1) % points.length]!)}`).join('') + 'Z';
  }).join('');
}
