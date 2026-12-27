import { at, Crown, f, Face, Points, u } from '../parts.js';
import type { Entrant } from '../model.js';

/** One card under a result's map. `none`: they have no answer on it. */
export interface RowEntry { entrant: Entrant; how: string; none: boolean }
const LEFT = 64; const WIDTH = 1312; const GAP = 18; const MORE = 150;
/** Up to so many everybody has a card; with more the best five do. */
export const MOST_CARDS = 6; export const BEST_CARDS = 5;

/** Places of the cards on the board, and whether how close it was still fits in them. */
export function rowPlaces(count: number): { shown: number; more: number; width: number; lefts: number[]; narrow: boolean } {
  const many = count > MOST_CARDS; const shown = many ? BEST_CARDS : count; const width = many ? (WIDTH - MORE) / shown - GAP : Math.min(400, (WIDTH - GAP * (shown - 1)) / Math.max(1, shown));
  const left = many ? LEFT : LEFT + (WIDTH - shown * width - (shown - 1) * GAP) / 2;
  return { shown, more: count - shown, width, lefts: Array.from({ length: shown }, (_, index) => left + index * (width + GAP)), narrow: shown >= 5 };
}
/** About how wide a name with its points is: enough to choose a card's shape before it is drawn. The line itself is measured, and may get a little smaller (`data-fit`). */
const wide = ({ name, milli }: Entrant) => [...name].length * 14.5 + (milli ? 111 : 0);

/** Words that get smaller until their line fits. */
const small = (size: number) => ({ fontSize: `calc(${f(size)} * var(--less, 1))` });

/** Everybody under the map, best first: face, name, how close and points. */
export function MapRow({ entries, shown: opacity = 1, shift = 0 }: { entries: readonly RowEntry[]; /** 0 to 1 while it comes up, `shift` board units from its place. */ shown?: number; shift?: number }) {
  const { shown, more, width, lefts, narrow } = rowPlaces(entries.length); const cards = entries.slice(0, shown);
  // A long name does not fit beside the points: then all of them stand a line lower, beside how close it was.
  const under = !narrow && cards.some(({ entrant }) => wide(entrant) * .85 > width - 133);
  return <div className="mr-row" style={{ opacity, transform: `translateY(${u(shift)})` }} aria-hidden="true">
    {cards.map(({ entrant, how, none }, index) => {
      const face = narrow || under ? 76 : 94; const points = <Points milli={entrant.milli} size={narrow ? 23 : under ? 22 : 28} />;
      const name = <b className="mr-name" style={small(narrow ? 25 : under ? 26 : 29)}>{entrant.name}</b>; const close = <span className="res-value" style={small(under ? 22 : 25)}>{how}</span>; const best = entrant.winner && !none;
      return <div key={entrant.key} className={`mr-card${best ? ' is-best' : ''}${none ? ' is-none' : ''}`} style={{ ...at(lefts[index]!, 656, width, 122), gap: u(narrow ? 11 : 14), padding: `0 ${u(11)} 0 ${u(14)}` }}>
        <span className="res-person-face"><Face entrant={entrant} size={face} out={none} />{best && <Crown size={45} style={{ position: 'absolute', left: u(face / 2 - 22.5), top: u(narrow ? -44 : (face - 180) / 2) }} />}</span>
        <span className="mr-words">
          <span className="mr-line" data-fit={`row${index}`}>{name}{!narrow && !under && points}</span>
          <span className="mr-line" data-fit={`how${index}`}>{narrow ? entrant.milli ? points : <span className="res-value" style={{ fontSize: f(23) }}>{none ? '–' : '0'}</span> : <>{under && points}{close}</>}</span>
        </span>
      </div>;
    })}
    {more > 0 && <div className="mr-card is-more" style={at(LEFT + WIDTH - MORE, 656, MORE, 122)}><b className="res-head" style={{ fontSize: f(44) }}>+{more}</b></div>}
  </div>;
}
