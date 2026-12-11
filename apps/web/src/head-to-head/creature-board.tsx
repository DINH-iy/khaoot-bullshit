import { CREATURE_MAX_HP, type HeadToHeadMove, type HeadToHeadView } from '@party/contracts';
import { useTexts } from '../i18n/texts.js';

export const CREATURE_NAMES = {
  emberwing: 'Emberwing', reedrunner: 'Reedrunner', stormshell: 'Stormshell',
  moonmoth: 'Moonmoth', stonehorn: 'Stonehorn', brambletail: 'Brambletail',
} as const;
const ICONS = { emberwing: '🔥', reedrunner: '🌿', stormshell: '🌩️', moonmoth: '🌙', stonehorn: '🪨', brambletail: '🌵' } as const;
type Board = Extract<HeadToHeadView['board'], { game: 'creature-duel' }>;

export function CreatureBoard({ view, board, names, canMove, onMove }: { view: HeadToHeadView; board: Board; names: [string, string]; canMove: boolean; onMove: (move: HeadToHeadMove) => void }) {
  const t = useTexts('creature-duel');
  const myTurn = canMove && view.seat === view.turn;
  return <div className="creature-battle">
    <div className="creature-teams">{([0, 1] as const).map(seat => <section key={seat} aria-label={names[seat]}>
      <h4>{names[seat]}</h4>
      {board.teams[seat].map((creature, index) => {
        const active = board.active[seat] === index;
        const name = CREATURE_NAMES[creature.kind];
        return <div className={`creature-card${active ? ' active' : ''}`} key={creature.kind}>
          <span aria-hidden="true">{ICONS[creature.kind]}</span><strong>{name}</strong>
          <meter aria-label={name} min={0} max={CREATURE_MAX_HP} value={creature.hp} />
          <small>{creature.hp} / {CREATURE_MAX_HP}{!creature.hp ? ` · ${t('fallen')}` : active && board.guards[seat] ? ` · ${t('guarding')}` : ''}</small>
          {myTurn && view.seat === seat && !active && creature.hp > 0 && <button type="button" className="small-button"
            onClick={() => onMove({ game: 'creature-duel', pick: index })}>{t('switch', { name })}</button>}
        </div>;
      })}
    </section>)}</div>
    {myTurn && <div className="actions creature-moves" role="group" aria-label={t('moves')}>{board.moves.map(pick =>
      <button type="button" key={pick} onClick={() => onMove({ game: 'creature-duel', pick })}>{t(pick)}</button>)}</div>}
  </div>;
}
