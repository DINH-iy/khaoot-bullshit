import type { ReactNode } from 'react';
import type { Challenge } from '@party/contracts';
import { Avatar } from '../players/avatar.js';
import './challenge-row.css';
import { gameName } from '../presentation/game-names.js';
import type { ChallengePlayer } from './challenge-pickers.js';
import { chips, isMyTurn, st } from './side-api.js';

/** The other player of a challenge. */
export const otherOf = (entry: Challenge) => entry.mine === 'challenger' ? entry.opponentId : entry.challengerId;

/** The score of a finished game seen from this player ("2–1"), where the game has one. */
function scoreOf(entry: Challenge) {
  if (entry.game === 'brick-rally') return '';
  const board = entry.view.board; const me = entry.view.seat ?? 0;
  return board.game === 'rps' || board.game === 'country-duel' ? `${board.wins[me]}–${board.wins[me === 0 ? 1 : 0]}` : '';
}

/**
 * What one row says about a challenge (boards 51/06 and 51/21): a big line (what is asked of you, or how it ended)
 * and a small one (who, the game, the stake).
 */
export function challengeLines(entry: Challenge, name: string): { title: string; line: string } {
  const game = gameName(entry.game);
  const stake = entry.stake ? chips(entry.stake) : '';
  const withStake = stake ? st('cGameStake', { game, amount: stake }) : game;
  if (entry.status === 'INVITED') return entry.mine === 'opponent'
    ? { title: st('cInvite', { game }), line: stake ? st('cFromChips', { name, amount: stake }) : st('cFromFun', { name }) }
    : { title: st('cWaitingFor', { name }), line: withStake };
  if (entry.status === 'DECLINED') return { title: entry.mine === 'challenger' ? st('cTheySaidNo', { name }) : st('cYouSaidNo'), line: withStake };
  if (entry.status === 'CANCELLED') return { title: entry.mine === 'challenger' ? st('cYouTookBack') : st('cTheyTookBack', { name }), line: withStake };
  const versus = st('withName', { game, name });
  if (entry.status === 'PLAYING') return { title: isMyTurn(entry) ? st('cYourMove') : st('cTheirMove', { name }), line: stake ? `${versus} · ${stake}` : versus };
  const outcome = entry.view.outcome; const score = scoreOf(entry);
  const seat = entry.game === 'brick-rally' ? entry.view.seat : entry.view.seat ?? 0;
  const title = !outcome || outcome.kind === 'draw' ? st('cDrawWith', { name })
    : outcome.seat === seat ? (score ? st('cYouBeatScore', { name, score }) : st('cYouBeat', { name }))
    : score ? st('cBeatYouScore', { name, score }) : st('cBeatYou', { name });
  return { title, line: withStake };
}

/** One challenge in one row: the other player's avatar, two lines, and its buttons on the right. */
export function ChallengeRow({ player, title, line, highlight = false, children }: {
  player: ChallengePlayer | undefined; title: string; line: string; highlight?: boolean; children?: ReactNode;
}) {
  return <div className={`challenge-row${highlight ? ' is-incoming' : ''}`}>
    {player ? <Avatar look={player.look} size={40} className="challenge-row-avatar" /> : <span className="challenge-row-avatar" aria-hidden="true" />}
    <p className="challenge-row-text"><strong>{title}</strong><small>{line}</small></p>
    {children && <span className="challenge-row-actions">{children}</span>}
  </div>;
}
