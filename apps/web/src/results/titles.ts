import type { MinigameSettings } from '@party/contracts';
import { translate } from '../i18n/texts.js';
import { formatPoints } from '../room/results.js';
import { counted, resultText as t, type ResultText } from './words.js';
import type { Result } from './model.js';

/** What happened, in a few words: a winner, several, a tie or nobody (the table in prompts/results.md). */
const ONE: Partial<Record<Result['game'], ResultText>> = { reaction: 'reactionOne', 'tap-race': 'tapOne', 'speed-run': 'speedOne', 'perfect-circle': 'circleOne', 'cut-the-line': 'cutOne',
  'match-the-angle': 'angleOne', 'draw-the-graph': 'graphOne', 'relay-drawing': 'relayOne' };
/** Nobody has a result that counts. */
const NONE: Partial<Record<Result['game'], ResultText>> = { reaction: 'reactionNone', 'clap-beat': 'clapNone', 'tap-race': 'tapNone', 'speed-run': 'speedNone', 'brick-rally': 'brickNone', 'relay-drawing': 'relayNone' };
/** Nobody took part. */
const UNPLAYED: Partial<Record<Result['game'], ResultText>> = { 'tap-race': 'tapNone', 'stop-clock': 'clockNone', 'count-the-dots': 'dotsNone', 'perfect-circle': 'circleNone', 'cut-the-line': 'cutNone',
  'match-the-angle': 'angleNone', 'draw-the-graph': 'circleNone', 'relay-drawing': 'relayNone' };

export function minigameTitle(result: Result, perfect: number): string {
  const { game, answer, entrants, winners } = result; const count = winners.length; const first = winners[0]; const name = first?.name ?? '';
  if (game === 'heads-or-tails') return t(answer.coin === 'tails' ? 'tails' : 'heads');
  if (!entrants.length) return t(UNPLAYED[game] ?? 'noplay');
  if (game === 'lucky-doors') { const best = bestDoor(result); return best ? t('doors', { points: formatPoints(best.milli), n: best.index + 1 }) : t('noplay'); }
  if (game === 'red-or-black-roulette') return !count ? t('rouletteNone') : count === 1 ? t('rouletteOne', { name }) : counted('rouletteMany', { count });
  if (game === 'majority') {
    const left = entrants.filter(entrant => entrant.entry.value === 0).length; const right = entrants.filter(entrant => entrant.entry.value === 1).length;
    return left + right === 0 ? t('noplay') : left === right ? counted('against', { a: left, b: right }) : t(left > right ? 'left' : 'right');
  }
  if (game === 'undercover') return undercoverTitle(result);
  if (!count) return t(NONE[game] ?? 'noplay');
  if (count === 2) return t('tie');
  const value = first!.entry.value;
  if (count > 2) {
    if (game === 'reaction') return counted('reactionMany', { count });
    if (game === 'clap-beat' && value === perfect) return counted('clapMany', { count });
    if (game === 'brick-rally' && value !== null) return counted('brickMany', { count });
    if (game === 'bus') return counted('busMany', { count });
    if ((game === 'stop-clock' || game === 'count-the-dots') && spotOn(result)) return counted('spotOnMany', { count });
    return counted('tieMany', { count });
  }
  if (game === 'clap-beat') return t(value === perfect ? 'clapPerfect' : 'clapOne', { name });
  if (game === 'brick-rally') return t(value === null ? 'brickOne' : 'brickCleared', { name });
  if (game === 'stop-clock' || game === 'count-the-dots') return t(spotOn(result) ? 'spotOn' : 'closest', { name });
  if (game === 'bus') return t(value === 0 ? 'busZero' : 'busOne', { name });
  return t(ONE[game] ?? 'closest', { name });
}
/** Whether first place is exactly right. */
function spotOn({ game, winners, settings, combined }: Result): boolean {
  const value = winners[0]?.entry.value; return game === 'stop-clock' && !combined ? value === (settings as MinigameSettings<'stop-clock'>).targetMs : value === 0;
}
export function bestDoor({ answer }: Pick<Result, 'answer'>): { index: number; milli: string } | null {
  const doors = answer.doorsMilli; if (!doors?.length) return null;
  const index = doors.reduce((best, milli, at) => Number(milli) > Number(doors[best]) ? at : best, 0); return { index, milli: doors[index]! };
}
function undercoverTitle({ answer, entrants }: Result): string {
  const reveal = answer.undercover; if (!reveal?.winner) return t('stoppedEarly');
  const names = (role: (value: string) => boolean) => reveal.roles.filter(entry => role(entry.role)).map(entry => entrants.find(entrant => entrant.person?.id === entry.playerId)?.name ?? translate('play', 'formerPlayer'));
  if (reveal.winner === 'civilians') { const out = names(role => role !== 'civilian'); return out.length === 1 ? t('caught', { name: out[0]! }) : out.length === 2 ? t('caughtBoth') : counted('caughtMany', { count: out.length }); }
  // Mr. White who guesses the word wins alone; otherwise everyone who is not a civilian.
  const won = names(role => reveal.winner === 'white' ? role === 'white' : role !== 'civilian'); return won.length === 1 ? t('fooled', { name: won[0]! }) : counted('fooledMany', { count: won.length });
}
