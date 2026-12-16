import { ROUND_PARTS, type RoundPart, type RoundPartPlacement } from '@party/contracts';

/**
 * A part's height on the round board, in percent of the board's width (`cqi`), at its own size: the font sizes and line
 * heights of round-card.css. `words`: the number is a word (*The final round*, or the title big); `mud`: the swamp's
 * number drawn in mud (an image 600 × 135).
 */
function partHeight(part: RoundPart, words: boolean, mud: boolean): number {
  if (part === 'number') return mud ? 51 * 135 / 600 : words ? 8.5 : 21.4 * .9;
  return part === 'title' ? 2.8 * 1.2 : part === 'name' ? 3.9 * 1.2 : 2.25 * 1.3;
}

type Parts = { [part in RoundPart]?: RoundPartPlacement | undefined };

const GAP = 1.5; // cqi between two parts
const HEIGHT_PERCENT = 16 / 9; // one cqi in percent of the 16:9 board's height

/**
 * Where a part goes that has no place of its own while others were moved (owner, 16 Dec 2026): a round name or text added
 * after the author moved the number would otherwise sit in the graphic's middle, behind it. It follows the part before it
 * (the name under the number, the text under the name), or goes over the part after it when it is the first one shown.
 * Placements are the centre of the part, in percent of the board.
 */
export function followingPlacements(shown: readonly RoundPart[], parts: Parts, words: boolean, mud: boolean): Parts {
  const ordered = ROUND_PARTS.filter(part => shown.includes(part));
  if (!ordered.some(part => parts[part]) || ordered.every(part => parts[part])) return parts;
  const placed: Parts = { ...parts };
  const half = (part: RoundPart) => partHeight(part, words, mud) * (placed[part]?.scale ?? 1) / 2;
  const next = (from: RoundPart, to: RoundPart, direction: 1 | -1): RoundPartPlacement => {
    const anchor = placed[from]!;
    const y = anchor.y + direction * (half(from) + GAP + partHeight(to, words, mud) / 2) * HEIGHT_PERCENT;
    return { x: anchor.x, y: Math.min(98, Math.max(2, Math.round(y * 10) / 10)), width: Math.max(anchor.width, 60) };
  };
  ordered.forEach((part, index) => { const before = ordered[index - 1]; if (!placed[part] && before && placed[before]) placed[part] = next(before, part, 1); });
  for (let index = ordered.length - 1; index >= 0; index--) {
    const part = ordered[index]!; const after = ordered[index + 1];
    if (!placed[part] && after) placed[part] = next(after, part, -1);
  }
  return placed;
}
