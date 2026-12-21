import { useState, type CSSProperties } from 'react';
import { CREATURE_MAX_HP, type HeadToHeadMove, type HeadToHeadView } from '@party/contracts';
import { useTexts } from '../i18n/texts.js';
import { h } from './h2h-words.js';

export const CREATURE_NAMES = {
  emberwing: 'Emberwing', reedrunner: 'Reedrunner', stormshell: 'Stormshell',
  moonmoth: 'Moonmoth', stonehorn: 'Stonehorn', brambletail: 'Brambletail',
} as const;
export const CREATURE_ICONS = { emberwing: '🔥', reedrunner: '🌿', stormshell: '🌩️', moonmoth: '🌙', stonehorn: '🪨', brambletail: '🌵' } as const;
// Each move keeps its colour (board H2H_creature): hits in slate, purple and red, Guard in blue, Mend in green, Switch in grey.
const MOVE_COLOURS = { jab: '#475569', surge: '#6d28d9', crush: '#b91c1c', guard: '#1d4ed8', mend: '#047857' } as const;
type Board = Extract<HeadToHeadView['board'], { game: 'creature-duel' }>;

/** A move's text is “Name · what it does”: the name large, the rest under it. */
const split = (text: string) => { const [name, ...rest] = text.split(' · '); return [name ?? text, rest.join(' · ')] as const; };

// Creature duel (board H2H_creature): the other team on top, yours below, the creature in play first and larger;
// then your moves as big coloured tiles, and a tile to switch to each creature still standing.
export function CreatureBoard({ view, board, names, canMove, onMove }: { view: HeadToHeadView; board: Board; names: [string, string]; canMove: boolean; onMove: (move: HeadToHeadMove) => void }) {
  const t = useTexts('creature-duel');
  const [switching, setSwitching] = useState(false);
  const myTurn = canMove && view.seat === view.turn;
  const me = view.seat ?? 0; const them = me === 0 ? 1 : 0;
  const team = (seat: 0 | 1) => {
    const order = board.teams[seat].map((creature, index) => ({ creature, index })).sort((a, b) => Number(b.index === board.active[seat]) - Number(a.index === board.active[seat]));
    return <section className="creature-team" aria-label={seat === view.seat ? h('yourTeam') : h('theirTeam', { name: names[seat] })}>
      <h4>{seat === view.seat ? h('yourTeam') : h('theirTeam', { name: names[seat] })}</h4>
      <div className={`creature-row size-${order.length}`}>{order.map(({ creature, index }) => {
        const active = board.active[seat] === index; const name = CREATURE_NAMES[creature.kind]; const share = creature.hp / CREATURE_MAX_HP;
        return <div key={creature.kind} className={`creature-card${active ? ` active ${seat === view.seat ? 'mine' : 'theirs'}` : ''}${creature.hp ? '' : ' fallen'}`}>
          <span className="creature-card-top"><span className="creature-icon" aria-hidden="true">{CREATURE_ICONS[creature.kind]}</span>{active && board.guards[seat] && <span className="creature-tag">{t('guarding')}</span>}</span>
          <strong>{name}</strong>
          <span className="creature-hp" role="meter" aria-label={name} aria-valuemin={0} aria-valuemax={CREATURE_MAX_HP} aria-valuenow={creature.hp}>
            <span style={{ width: `${share * 100}%`, background: share > .5 ? '#22c55e' : share > .25 ? '#fbbf24' : '#ef4444' }} /></span>
          <small>{creature.hp ? `${creature.hp} / ${CREATURE_MAX_HP}` : t('fallen')}</small>
        </div>;
      })}</div>
    </section>;
  };
  const active = board.teams[me][board.active[me]];
  const benched = board.teams[me].map((creature, index) => ({ creature, index })).filter(({ creature, index }) => index !== board.active[me] && creature.hp > 0);
  return <div className="creature-battle">
    {team(them)}
    {team(me)}
    {myTurn && active && <>
      <p className="creature-pick">{h('pickMove', { name: CREATURE_NAMES[active.kind] })}</p>
      <div className="creature-moves" role="group" aria-label={t('moves')}>
        {switching ? <>
          {benched.map(({ creature, index }) => <button type="button" key={creature.kind} style={{ '--move': '#374151' } as CSSProperties}
            onClick={() => { setSwitching(false); onMove({ game: 'creature-duel', pick: index }); }}><strong>{CREATURE_NAMES[creature.kind]}</strong><small>{creature.hp} / {CREATURE_MAX_HP}</small></button>)}
          <button type="button" className="creature-back" onClick={() => setSwitching(false)}><strong>{h('cancel')}</strong></button>
        </> : <>
          {board.moves.map(pick => { const [name, what] = split(t(pick));
            return <button type="button" key={pick} style={{ '--move': MOVE_COLOURS[pick] } as CSSProperties} onClick={() => onMove({ game: 'creature-duel', pick })}><strong>{name}</strong>{what && <small>{what}</small>}</button>; })}
          {/* One Switch tile: straight to the only other creature standing, or a choice between two. */}
          {benched.length > 0 && <button type="button" style={{ '--move': '#374151' } as CSSProperties}
            aria-label={benched.length === 1 ? t('switch', { name: CREATURE_NAMES[benched[0]!.creature.kind] }) : undefined}
            onClick={() => { if (benched.length === 1) onMove({ game: 'creature-duel', pick: benched[0]!.index }); else setSwitching(true); }}>
            <strong>{h('switchTitle')}</strong><small>{h('switchTo', { name: benched.map(({ creature }) => CREATURE_NAMES[creature.kind]).join(h('or')) })}</small></button>}
        </>}
      </div></>}
  </div>;
}
