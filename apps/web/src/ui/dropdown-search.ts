/**
 * Search in a dropdown (page 55): without accents and case, “aland” finds Åland. The best match first: the start of
 * the name, then the start of a word in it, then anywhere (from three letters on). The shown name beats other names
 * (“Germany” before its Dutch name “Duitsland”).
 */
export function fold(text: string) { return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }

/** `name`: which of the names matched (0 = the shown one); `at`/`length`: where in it, to light the letters; lower `weight` is better. */
export interface Match { name: number; at: number; length: number; weight: number }

export function rankMatch(names: readonly string[], query: string): Match | null {
  const wanted = fold(query.trim()); if (!wanted) return null;
  let best: Match | null = null;
  names.forEach((name, index) => {
    if (!name) return;
    const folded = fold(name);
    let at = folded.indexOf(wanted); let kind = 3;
    // The first place that starts a word wins over a first place in the middle of one.
    for (let from = at; from >= 0; from = folded.indexOf(wanted, from + 1)) {
      const here = from === 0 ? 0 : /[^\p{L}\p{N}]/u.test(folded[from - 1]!) ? 1 : 2;
      if (here < kind) { kind = here; at = from; } if (kind === 0) break;
    }
    if (kind === 3 || (kind === 2 && wanted.length < 3)) return;
    const weight = kind * 2 + (index ? 1 : 0);
    // Positions are in the folded name; for the names in the app (Latin letters) they are the same as in the shown one.
    if (!best || weight < best.weight) best = { name: index, at, length: wanted.length, weight };
  });
  return best;
}
