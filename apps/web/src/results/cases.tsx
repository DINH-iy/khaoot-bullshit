import type { ReactNode } from 'react';
import { Icon, type IconName } from '../presentation/icons.js';
import { fitFaces } from './measure.js';
import { at, Crown, Face, f, More, Points, Small, u, when } from './parts.js';
import type { Entrant } from './model.js';

/** Two in first place stand side by side; the others in one row under them. */
export function TieResult({ winners, rest, label, restLabel }: { winners: readonly Entrant[]; rest: readonly Entrant[]; label: (entrant: Entrant) => ReactNode; restLabel: (entrant: Entrant) => ReactNode }) {
  const named = rest.length <= 4; const row = fitFaces(rest.length, 1312, 56, { largest: 52, gap: 6 });
  return <>
    <div className="res-card is-won res-faces res-in" style={{ ...at(64, 240, 1312, 450), gap: u(110), flexWrap: 'nowrap', alignItems: 'center', ...when(.2) }}>{winners.map((entrant, index) => <span key={entrant.key} style={{ display: 'contents' }}>
      {index > 0 && <b style={{ color: 'var(--ac)', fontSize: u(110), fontWeight: 800, lineHeight: 1 }}>=</b>}
      <span className="res-person res-in" style={{ minWidth: u(260), maxWidth: u(500), ...when(.6) }}><Crown size={101} style={{ marginBottom: u(-14) }} /><Face entrant={entrant} size={240} />
        <b className="res-person-name" style={{ fontSize: f(38) }}>{entrant.name}</b><span className="res-person-line"><span className="res-value" style={{ fontSize: f(34) }}>{label(entrant)}</span><Points milli={entrant.milli} size={32} /></span></span></span>)}</div>
    <div className="res-faces" style={{ ...at(64, 704, 1312, 56), gap: u(named ? 40 : 6), alignItems: 'center' }}>{named ? rest.map(entrant => <span key={entrant.key} className="res-in" style={{ display: 'flex', alignItems: 'center', gap: u(12), ...when(.4) }}>
      <Face entrant={entrant} size={52} /><b className="res-cut" style={{ maxWidth: u(170), fontSize: f(24) }}>{entrant.name}</b><span className="res-value" style={{ fontSize: f(24) }}>{restLabel(entrant)}</span><Points milli={entrant.milli} size={20} /></span>)
      : <>{rest.slice(0, row.shown).map(entrant => <Small key={entrant.key} entrant={entrant} size={row.size} delay={.4} />)}<More count={row.more} /></>}</div>
  </>;
}

const PLACES = [[170, 300, -16], [370, 420, 12], [890, 420, -12], [1090, 300, 16]] as const;
/** Nobody scored or nobody played: everyone around the game's sign, and one sentence. */
export function NobodyResult({ people, icon, word, sentence, tilted }: { people: readonly Entrant[]; icon: IconName; /** In the middle instead of the game's icon (Reaction: “Wait”). */ word?: string | undefined; sentence: string; tilted: boolean }) {
  const half = Math.ceil(people.length / 2); const sides = people.length > 4 ? [people.slice(0, half), people.slice(half)] : [];
  return <>
    <div className="res-middle res-in" style={{ ...at(570, 270, 300, 300), ...(word ? { background: '#FF6B6B', color: '#fff' } : { background: 'color-mix(in srgb, var(--t) 10%, transparent)', color: 'var(--m)' }), ...when(.1) }}>
      {word ? <b data-fit="word" style={{ width: '88%', textAlign: 'center', whiteSpace: 'nowrap', fontSize: 'calc(84 * var(--qu) * var(--fit, 1))', fontWeight: 800 }}>{word}</b> : <span className="res-big-icon"><Icon name={icon} size={150} /></span>}</div>
    {people.length <= 4 ? people.map((entrant, index) => { const [x, y, turn] = PLACES[people.length === 1 ? 0 : people.length === 2 ? index * 3 : index]!; return <div key={entrant.key} className="res-hang" style={{ ...at(x, y, 180), justifyContent: 'flex-start' }}>
      <span className="res-person res-in" style={when(.4 + index * .12)}><span style={tilted ? { transform: `rotate(${turn}deg)` } : undefined}><Face entrant={entrant} size={140} /></span><b className="res-person-name" style={{ maxWidth: u(200), fontSize: f(26) }}>{entrant.name}</b></span></div>; })
      : sides.map((side, index) => { const fit = fitFaces(side.length, 456, 400, { largest: 100, gap: 12 }); return <div key={index} className="res-faces" style={{ ...at(index ? 920 : 64, 220, 456, 440), gap: u(12) }}>{side.slice(0, fit.shown).map((entrant, place) => <Small key={entrant.key} entrant={entrant} size={fit.size} delay={.4 + Math.min(1.5, place * .03)} />)}<More count={fit.more} /></div>; })}
    <p className="res-sentence res-in" style={{ ...at(320, 680, 800, 50), fontSize: f(30), ...when(.9) }}>{sentence}</p>
  </>;
}
