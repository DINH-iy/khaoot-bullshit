/** The faces an avatar stack shows: the first `max`, then “+N” for everyone else. No limit on the total. */
export function stackFaces<T>(people: readonly T[], max = 5, total = people.length): { shown: T[]; more: number } {
  const shown = people.slice(0, Math.max(0, Math.min(max, total)));
  return { shown, more: Math.max(0, total - shown.length) };
}

// Letter faces until profile pictures arrive: a colour from the name, the same name always the same colour.
export const FACE_COLOURS = ['#F59E0B', '#22C55E', '#3B82F6', '#EC4899', '#8B5CF6', '#14B8A6', '#EA580C', '#0EA5E9', '#65A30D'];
export function faceColour(name: string) {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return FACE_COLOURS[hash % FACE_COLOURS.length]!;
}
/** The first letter of a name (a whole emoji or accented letter, not half of one). */
export const initial = (name: string) => ([...name.trim()][0] ?? '?').toLocaleUpperCase();
