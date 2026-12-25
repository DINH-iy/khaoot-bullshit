import { DEFAULT_MEDIA_LAYOUT, type MinigameKey, type MinigameSettings } from '@party/contracts';
import type { Stage } from '../results/model.js';
import { bettingDuel, isAuthoredSlide } from '../room/question-stage.js';
import { minigameVotes } from './games.js';
import { undercoverOf } from './status.js';

/** A picture or video the maker made bigger, smaller, turned or put elsewhere: their scene stays exactly as they laid it out. */
const placedMedia = (stage: Stage) => { const layout = stage.mediaLayout; return Boolean(layout && (stage.media || stage.youtube) && (layout.position !== DEFAULT_MEDIA_LAYOUT.position || layout.size !== DEFAULT_MEDIA_LAYOUT.size || layout.imageWidth !== undefined || layout.imageRotation)); };

function game(stage: Stage, offset: number): boolean {
  const { minigame } = stage; if (!minigame) return false;
  switch (minigame.game as MinigameKey) {
    // Its drawings are on the screen: the vote, and Draw together's guessing, are a show of their own.
    case 'relay-drawing': return Boolean(minigame.relay && stage.teams && !stage.teams.forming) && !minigameVotes(stage, offset);
    case 'draw-together': return Boolean(minigame.together && ['ready', 'draw', 'scene'].includes(minigame.together.phase));
    // One bus for everybody: the four real cards are the game.
    case 'bus': return !(minigame.settings as Partial<MinigameSettings<'bus'>>).oneBus;
    case 'undercover': { const view = undercoverOf(stage); return Boolean(view && !view.tooFew && view.phase !== 'done'); }
    default: return true;
  }
}
/** Whether the shared screen shows this round's page-64 screen while it is played: not a slide the maker laid out, and not a round with its own show. */
export function playsOnBoard(stage: Stage, offset: number): boolean {
  if (stage.revealed || stage.info || isAuthoredSlide(stage) || placedMedia(stage)) return false;
  switch (stage.kind) {
    case 'collect': return Boolean(stage.input);
    case 'minigame': return game(stage, offset);
    case 'vote': return Boolean(stage.ballot?.length);
    case 'whowrote': return Boolean(stage.whoWrote) && !stage.media && !stage.youtube;
    case 'aboutplayer': return Boolean(stage.aboutPlayer?.options.length) && !stage.media && !stage.youtube;
    case 'mostlikely': return Boolean(stage.mostLikely) && !stage.media && !stage.youtube;
    case 'challenge': return true;
    case 'route': return Boolean(stage.route && (stage.route.method === 'players' || stage.route.method === 'captains') && !stage.route.pending && !stage.route.decision);
    // Closed for the host to say who won: the same screen, under the stamp.
    case 'duel': return bettingDuel(stage) || Boolean(stage.status === 'CLOSED' && stage.duel?.contest.kind === 'host' && stage.duel.duelistIds && !stage.duel.winnerId && !stage.duel.tie);
    default: return false;
  }
}
