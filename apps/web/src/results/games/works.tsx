import type { ReactNode } from 'react';
import { arrival, FEW, wall, works } from '../measure.js';
import { at, Crown, f, Face, More, Points, u, when } from '../parts.js';
import { placesShown, type Entrant } from '../model.js';

interface Works { entrants: readonly Entrant[]; label: (entrant: Entrant) => ReactNode; /** What somebody made, in a square this big. */ work: (entrant: Entrant, size: number) => ReactNode; paper?: boolean; /** Photos and videos fill their card, without a tint behind them. */ media?: boolean; hangman?: boolean; out?: (entrant: Entrant) => boolean }

/** What you made: a card each, the winner's biggest. From five the first three, and a wall with everyone's. */
export function WorksResult(props: Works) {
  const { entrants, label, work, paper = false, media = false, hangman = false } = props; if (entrants.length > (hangman ? FEW.rows : FEW.works)) return <Wall {...props} />;
  return <>{works(placesShown(entrants), hangman).map((card, index) => { const entrant = entrants[index]!; const won = entrant.winner; const face = won ? 106 : 88;
    return <div key={entrant.key} className="res-in" style={{ ...at(card.x, card.y, card.size), ...when(arrival(index, entrants.length)) }}>
      <span className={`res-card res-work${won ? ' is-won' : ''}${paper ? ' is-paper' : ''}${media ? ' is-media' : ''}`} style={at(0, 0, card.size, card.size)}>{work(entrant, card.size)}</span>
      <Corner entrant={entrant} size={face} left={-14} bottom={-34} card={card.size} crown={58} />
      <span style={{ position: 'absolute', left: u(6), top: u(card.size + (hangman ? 40 : 40)), width: u(Math.min(card.size + 40, 1376 - card.x)) }}>
        <span className="res-work-line" data-fit="work" style={{ width: u(card.size + (hangman ? 40 : 30)) }}><b className="res-head" style={{ fontSize: f(won ? 56 : 40) }}>{label(entrant)}</b><Points milli={entrant.milli} size={24} /></span>
        <span className="res-cut res-value" style={{ display: 'block', fontSize: f(26), fontWeight: 600 }}>{entrant.name}</span></span>
    </div>; })}</>;
}
function Corner({ entrant, size, left, bottom, card, crown }: { entrant: Entrant; size: number; left: number; bottom: number; card: number; crown: number }) {
  return <span className="res-work-face" style={{ left: u(left), top: u(card - size - bottom) }}>{entrant.winner && crown > 0 && <Crown size={crown} style={{ position: 'absolute', left: u((size - crown) / 2), top: u(-crown * .7) }} />}<Face entrant={entrant} size={size} /></span>;
}

function Wall({ entrants, label, work, paper = false, media = false }: Works) {
  const rest = entrants.slice(3); const fit = wall(rest.length); const card = `res-card res-work${paper ? ' is-paper' : ''}${media ? ' is-media' : ''}`; const [first, ...next] = entrants.slice(0, 3);
  return <>
    <div className="res-in" style={{ ...at(72, 216, 380), ...when(1.5) }}><span className={`${card} is-won`} style={at(0, 0, 380, 380)}>{work(first!, 380)}</span><Corner entrant={first!} size={104} left={-12} bottom={-26} card={380} crown={56} />
      <span style={{ position: 'absolute', left: u(0), top: u(412), width: u(410) }}><span className="res-work-line" data-fit="work" style={{ gap: u(12) }}><b className="res-head" style={{ fontSize: f(54) }}>{label(first!)}</b><Points milli={first!.milli} size={26} /></span>
        <span className="res-cut res-value" style={{ display: 'block', fontSize: f(28), fontWeight: 600 }}>{first!.name}</span></span></div>
    {next.map((entrant, index) => <div key={entrant.key} className="res-in" style={{ ...at(500, 206 + index * 268, 208), ...when(1.3 - index * .2) }}><span className={`${card}${entrant.winner ? ' is-won' : ''}`} style={at(0, 0, 208, 208)}>{work(entrant, 208)}</span>
      <Corner entrant={entrant} size={72} left={-10} bottom={-22} card={208} crown={40} />
      <span className="res-work-line" data-fit="next" style={{ position: 'absolute', left: u(68), top: u(214), gap: u(10), width: u(176) }}><b className="res-head" style={{ fontSize: f(28) }}>{label(entrant)}</b><Points milli={entrant.milli} size={19} /></span>
      <span className="res-cut res-value" style={{ position: 'absolute', left: u(68), top: u(243), width: u(160), fontSize: f(17), fontWeight: 600 }}>{entrant.name}</span></div>)}
    {rest.slice(0, fit.shown).map((entrant, index) => <span key={entrant.key} className="res-in" style={{ ...at(fit.left + index % fit.columns * fit.step, fit.top + Math.floor(index / fit.columns) * fit.step, fit.card, fit.card), ...when(arrival(index, fit.shown, .3)) }}>
      <span className={card} style={{ ...at(0, 0, fit.card, fit.card), borderRadius: `min(${u(12)}, var(--r))` }}>{work(entrant, fit.card)}</span>
      <span style={{ position: 'absolute', right: u(-8), bottom: u(-8) }}><Face entrant={entrant} size={fit.face} /></span></span>)}
    <More count={fit.more} style={{ position: 'absolute', right: u(64), top: u(730) }} />
  </>;
}
