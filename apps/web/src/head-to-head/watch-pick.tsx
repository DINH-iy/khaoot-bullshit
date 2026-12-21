import type { HeadToHeadKey, PlayerLook } from '@party/contracts';
import { Avatar } from '../players/avatar.js';
import { GameCover } from '../presentation/game-cover.js';
import { gameName } from '../presentation/game-names.js';
import { h } from './h2h-words.js';
import './head-to-head.css';

interface Duelist { id: string; name: string; look: PlayerLook | undefined; picks: number }

/**
 * Watching a room match and picking the winner (board H2H_pick): the game and the two players on top, then
 * two big cards to pick from, each with how many picked it. A tap picks at once; the pick then stays lit.
 */
export function WatchPick({ game, duelists, chosen, points, canPick, onPick }: { game: HeadToHeadKey; duelists: [Duelist, Duelist]; chosen: string | null;
  /** The points for a right pick, already formatted (empty when picks give none). */ points: string; canPick: boolean; onPick: (id: string) => void }) {
  return <div className="h2h h2h-framed h2h-watch">
    <div className="h2h-top">
      <p className="h2h-game"><span className="h2h-game-name"><GameCover game={game} className="h2h-cover" />{gameName(game)}</span><span>{h('roomMatchShort')}</span></p>
      <div className="h2h-versus" role="group" aria-label={h('versus', { first: duelists[0].name, second: duelists[1].name })}>
        {duelists.map((duelist, index) => <span key={duelist.id} className={`h2h-player${index ? ' end' : ''}`} style={{ order: index * 2 }}>
          {duelist.look ? <Avatar look={duelist.look} size={32} /> : <span className="h2h-avatar" aria-hidden="true">{duelist.name.trim()[0]?.toLocaleUpperCase()}</span>}
          <span className="h2h-player-text"><strong>{duelist.name}</strong></span></span>)}
        <span className="h2h-versus-mid" style={{ order: 1 }}>{h('vs')}</span>
      </div>
    </div>
    <div className="h2h-watch-body">
      <p className="h2h-watch-title">{h('whoWinsPool')}</p>
      <p className="h2h-hint">{points ? h('watchAndPick', { points }) : h('watchHere')}</p>
      <div className="h2h-watch-cards" role="radiogroup" aria-label={h('pickWinner')}>
        {duelists.map(duelist => <button key={duelist.id} type="button" role="radio" aria-checked={chosen === duelist.id} disabled={!canPick} onClick={() => onPick(duelist.id)}>
          {duelist.look ? <Avatar look={duelist.look} size={76} /> : <span className="h2h-avatar big" aria-hidden="true">{duelist.name.trim()[0]?.toLocaleUpperCase()}</span>}
          <strong>{duelist.name}</strong><small>{duelist.picks === 1 ? h('onePick') : h('pickCount', { count: duelist.picks })}</small></button>)}
      </div>
      <p className="h2h-hint small">{h(chosen ? 'pickedWait' : 'pickCloses')}</p>
    </div>
  </div>;
}
