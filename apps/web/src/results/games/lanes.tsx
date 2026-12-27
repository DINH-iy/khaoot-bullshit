import type { CSSProperties, ReactNode } from 'react';
import { Avatar } from '../../players/avatar.js';
import { arrival, barLength, fitFaces, lanes, teamLane } from '../measure.js';
import { at, Crown, f, Face, More, Points, Small, u, when } from '../parts.js';
import type { Entrant } from '../model.js';

/** Most or fastest wins: a lane each, as long as the result. From six the first five, then everyone in order of their place. */
export function LanesResult({ entrants, share, label, foot, extra }: { entrants: readonly Entrant[]; /** How long the bar is, 0 to 1. */ share: (entrant: Entrant) => number; label: (entrant: Entrant) => ReactNode;
  /** Everyone else in a row under the lanes: the players under their teams on a scoreboard, with a small word. */ foot?: { entrants: readonly Entrant[]; word: (entrant: Entrant) => ReactNode } | undefined; /** Something on a face (a reaction). */ extra?: ((entrant: Entrant) => ReactNode) | undefined }) {
  const teams = entrants.every(entrant => entrant.team); const lane = lanes(entrants.length, teams, Boolean(foot)); const rest = foot?.entrants ?? entrants.slice(lane.shown); const thin = !teams && entrants.length > 5;
  const size = lane.height / (teams ? 150 : 116); const number = (value: number, small: number) => thin ? small : Math.round(value * Math.min(1, size));
  const row = lane.rest && fitFaces(rest.length, foot && rest.length > 20 ? 1150 : 1312, lane.rest.height - (foot ? 24 : 0), { largest: 45, gap: foot ? 14 : 5 });
  return <>
    {entrants.slice(0, lane.shown).map((entrant, index) => {
      const { team } = entrant; const face = team ? number(93, 85) : number(130, 85); const names = team ? number(entrants.length > 2 ? 40 : 46, 27) : number(42, 27); const length = barLength(share(entrant), lane);
      const fits = team ? teamLane(length, lane.longest, team.members.length, face, { letters: team.name.length, size: names }) : { bar: length, shown: 0, more: 0, wide: face }; const { bar, more, wide } = fits; const shown = team?.members.slice(0, fits.shown) ?? [];
      return <div key={entrant.key} className="res-lane" style={{ ...at(64, lane.tops[index]!, 1312, lane.height), ...(thin ? { borderRadius: `min(${u(21)}, calc(var(--r) * 1.6))` } : team ? { borderRadius: `min(${u(42)}, calc(var(--r) * 1.6))` } : {}) }}>
        <span className={`res-bar${entrant.winner && !team ? ' is-won' : ''}`} style={{ width: u(bar), ...when(arrival(index, lane.shown, 0)), ...(team ? { background: team.color } : {}) }} />
        <b className={`res-lane-name${team ? ' is-team' : entrant.winner ? ' is-won' : ''}`} style={{ fontSize: f(names), width: u(Math.max(80, bar - 30 - wide - 16)) }}><span className="res-cut">{entrant.name}</span></b>
        {team ? <span className="res-lane-faces res-in" style={{ left: u(bar - wide - 18), top: u((lane.height - face) / 2), ...when(arrival(index, lane.shown, .7)) }}>
          {shown.map((member, at) => <span key={member.id} className="res-face" style={{ width: u(face), height: u(face), marginLeft: at ? u(-16) : 0 } as CSSProperties}><Avatar look={member.look} size={face} /></span>)}
          {more > 0 && <b className="res-lane-name is-team" style={{ position: 'static', width: u(60), fontSize: f(26), justifyContent: 'center' }}>+{more}</b>}</span>
          : <span className="res-small res-in" style={{ position: 'absolute', left: u(bar - face - (thin ? 4 : 5)), top: u((lane.height - face) / 2 - (thin ? 4 : 7) * Math.min(1, size)), ...when(arrival(index, lane.shown, .7)) }}><Face entrant={entrant} size={face} />
            {entrant.winner && <Crown size={face * .3} style={{ position: 'absolute', left: u(face * .35), top: u(-face * .2) }} />}{extra?.(entrant)}</span>}
        <span className="res-lane-value res-in" data-fit="lane-value" style={{ left: u(bar + 22), maxWidth: u(1312 - bar - 22 - 20), ...when(arrival(index, lane.shown, .7)) }}><b className="res-head" style={{ fontSize: f(team ? number(entrants.length > 2 ? 59 : 72, 38) : number(58, 38)) }}>{label(entrant)}</b><Points milli={entrant.milli} size={thin ? 20 : 30} /></span>
      </div>;
    })}
    {lane.rest && row && <div className="res-faces" style={{ ...at(64, lane.rest.top, 1312, lane.rest.height), gap: u(foot ? 14 : 5), ...(foot ? { flexWrap: 'nowrap' as const, alignItems: 'center' } : {}) }}>
      {rest.slice(0, row.shown).map((entrant, index) => foot ? <span key={entrant.key} className="res-column res-in" style={{ flex: 'none', ...when(arrival(index, row.shown, .4)) }}><span className="res-small"><Face entrant={entrant} size={row.size} />{extra?.(entrant)}</span><b style={{ fontSize: u(17), lineHeight: 1.25 }}>{foot.word(entrant)}</b></span> : <Small key={entrant.key} entrant={entrant} size={row.size} delay={arrival(index, row.shown, .4)} />)}<More count={row.more} /></div>}
  </>;
}
