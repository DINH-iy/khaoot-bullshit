/**
 * A ring that runs past ±180° (a circle round Queenstown, with continuous longitudes) split for the map: MapLibre
 * draws a polygon with longitudes beyond 180 across the whole globe. The fill gets the ring cut at the date line into
 * a part on each side; the outline gets the same pieces as open lines, so the cut itself never shows as an edge.
 */
type Position = [number, number];

export function splitAtDateLine(ring: readonly Position[]): { polygons: Position[][][]; lines: Position[][] } {
  const east = Math.max(...ring.map(([lon]) => lon)); const west = Math.min(...ring.map(([lon]) => lon));
  const shift = east > 180 ? -360 : west < -180 ? 360 : 0;
  if (!shift) return { polygons: [[[...ring]]], lines: [[...ring]] };
  // `inside` keeps the side of the date line the ring mostly sits on; the rest moves over by a whole turn.
  const edge = shift < 0 ? 180 : -180;
  const near = (lon: number) => shift < 0 ? lon <= edge : lon >= edge;
  const polygons = [clip(ring, near, edge, 0), clip(ring, lon => !near(lon), edge, shift)].filter(part => part.length >= 4).map(part => [part]);
  return { polygons, lines: [...pieces(ring, near, edge, 0), ...pieces(ring, lon => !near(lon), edge, shift)] };
}

/** Where the segment a → b crosses the meridian `edge`. */
const crossing = (a: Position, b: Position, edge: number): Position => {
  const k = (edge - a[0]) / (b[0] - a[0]);
  return [edge, a[1] + (b[1] - a[1]) * k];
};

/** One side of a closed ring (Sutherland–Hodgman against one meridian), moved by `shift` degrees. */
function clip(ring: readonly Position[], keep: (lon: number) => boolean, edge: number, shift: number): Position[] {
  const out: Position[] = [];
  for (let index = 0; index < ring.length - 1; index++) {
    const a = ring[index]!; const b = ring[index + 1]!;
    if (keep(a[0])) out.push(a);
    if (keep(a[0]) !== keep(b[0])) out.push(crossing(a, b, edge));
  }
  if (out.length) out.push(out[0]!);
  return out.map(([lon, lat]) => [lon + shift, lat]);
}

/** The ring's open stretches on one side, ending on the date line, moved by `shift` degrees. */
function pieces(ring: readonly Position[], keep: (lon: number) => boolean, edge: number, shift: number): Position[][] {
  const lines: Position[][] = []; let current: Position[] = [];
  for (let index = 0; index < ring.length - 1; index++) {
    const a = ring[index]!; const b = ring[index + 1]!;
    if (keep(a[0])) current.push(a);
    if (keep(a[0]) !== keep(b[0])) {
      current.push(crossing(a, b, edge));
      if (keep(a[0])) { lines.push(current); current = []; }
    }
  }
  if (keep(ring.at(-1)![0])) current.push(ring.at(-1)!);
  // A stretch that runs through the ring's first point is one line, not two.
  if (current.length && lines.length && keep(ring[0]![0])) lines[0] = [...current, ...lines[0]!.slice(1)];
  else if (current.length > 1) lines.push(current);
  return lines.filter(line => line.length > 1).map(line => line.map(([lon, lat]) => [lon + shift, lat] as Position));
}
