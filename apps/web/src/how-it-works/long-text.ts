import type { HeadToHeadKey, MinigameKey, TextKey } from '@party/contracts';
import type { RoomSnapshot } from '@party/contracts';
import { howToPlay } from '../minigames/shared/how-to-play.js';
import { howSteps } from '../minigames/shared/frame/how-steps.js';
import { gameHowToPlay } from '../presentation/game-names.js';
import { formatPoints } from '../room/results.js';
import { translate } from '../i18n/texts.js';
import { explainedGame } from './shown.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Text = (key: TextKey, values?: Record<string, string | number>) => string;

/**
 * The whole explanation in words: the maker's own text, or the game's “how to play” with how the round pays. The shared
 * screen only shows it to screen readers (page 58); the host reads it out loud.
 */
export function longText(t: Text, stage: Stage): string {
  if (stage.explain?.territory) return territoryText(stage.explain.territory);
  if (stage.explain?.text) return stage.explain.text;
  if (stage.minigame) return howToPlay(t, { ...stage.minigame, game: stage.minigame.game as MinigameKey });
  const about = explainedGame(stage); if (!about) return '';
  const key = about.game as HeadToHeadKey; const firstTo = Number(about.settings?.['firstTo'] ?? 0);
  // The country duel's text names its standard 3 points; the scene may ask for more or fewer.
  const how = key === 'country-duel' && firstTo ? gameHowToPlay(key).replace(/\b3\b/, String(firstTo)) : gameHowToPlay(key);
  return [how, ...(key === 'rps' ? [`${howSteps(about.game, about.settings).at(-1)!.text}.`] : []), ...(stage.duel ? duelPays(stage.duel) : [])].join(' ');
}

const k = (key: Parameters<typeof translate<'minigame-kit'>>[1], milli?: string | undefined) => translate('minigame-kit', key, milli === undefined ? undefined : { points: formatPoints(milli) });
const worth = (milli: string | undefined) => milli !== undefined && BigInt(milli) > 0n;
/** Who plays and who bets, and what winning, coming second and a right bet are worth. */
function duelPays(duel: NonNullable<Stage['duel']>): string[] {
  const [first, second] = duel.placesMilli; const teams = duel.pick === 'teams';
  return [...(teams ? [] : [k('duelBets')]), ...(worth(first) ? [k(teams ? 'duelTeam' : 'duelWinner', first)] : []), ...(worth(second) && !teams ? [k('duelSecond', second)] : []),
    ...(worth(duel.betMilli) ? [k('duelRightBet', duel.betMilli)] : [])];
}
/** Territory by the game's own settings: who takes a country, what happens to another team's, and how it is won. */
function territoryText({ who, battles, region }: NonNullable<NonNullable<Stage['explain']>['territory']>): string {
  return [k(`howTerritory.${who}`), k(battles ? 'howTerritory.battle' : 'howTerritory.free'), ...(region ? [k('howTerritory.region', String(region * 1000))] : []), k('howTerritory.end')].join(' ');
}
