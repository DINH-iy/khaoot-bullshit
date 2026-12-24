import { clapBeatCount, COIN_SIDES, type MinigameKey, type MinigameSettings } from '@party/contracts';
import { currentLanguage } from '../../i18n/language.js';
import { translate, type TextKeyOf } from '../../i18n/texts.js';

/** Cut the Line and Match the Angle measure in tenths: 473 → "47.3", 470 → "47". */
export const tenths = (value: number) => (value / 10).toLocaleString(currentLanguage(), { maximumFractionDigits: 1 });

export function minigameResult(game: MinigameKey, value: number | null, settings: MinigameSettings, team = false, guess?: { cut?: number | undefined; angle?: number | undefined; dotGuess?: number | undefined }): string {
  const t = (key: TextKeyOf<'controls'>, values?: Record<string, string | number>) => translate('controls', key, values);
  if (value === null) return game === 'hangman' ? translate('hangman', 'hanged') : t(game === 'reaction' && !team ? 'falseStart' : 'noResult');
  if (game === 'hangman') return translate('hangman', 'wrongCount', { count: value });
  if (game === 'heads-or-tails') return translate('coin', COIN_SIDES[value] ?? 'heads');
  if (game === 'red-or-black-roulette') return value === 0 ? translate('roulette', 'freePick') : translate('roulette', 'bet', { amount: value });
  if (game === 'reaction') return `${value} ms`;
  if (game === 'speed-run' || game === 'brick-rally') return `${(value / 1000).toLocaleString(currentLanguage(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })} s`;
  if (game === 'clap-beat') return `${value} / ${clapBeatCount(settings)}`;
  if (game === 'tap-race') return t(value === 1 ? 'tap' : 'tapMany', { value });
  if (game === 'stop-clock') {
    const format = (ms: number) => new Intl.NumberFormat(currentLanguage(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(ms / 1000);
    const off = team ? value : Math.abs(value - (settings as MinigameSettings<'stop-clock'>).targetMs);
    const difference = t('off', { off: format(off) });
    return team ? difference : `${format(value)} s · ${difference}`;
  }
  if (game === 'perfect-circle') return t('round', { value: (value / 10).toLocaleString(currentLanguage(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }) });
  if (game === 'cut-the-line') {
    const off = t('cutOff', { value: tenths(value) });
    return guess?.cut === undefined ? off : `${tenths(guess.cut)}% · ${off}`;
  }
  if (game === 'match-the-angle') {
    const off = t('angleOff', { value: tenths(value) });
    return guess?.angle === undefined ? off : `${tenths(guess.angle)}° · ${off}`;
  }
  if (game === 'draw-the-graph') return translate('draw-the-graph', 'error', {
    value: (value / 100).toLocaleString(currentLanguage(), { maximumFractionDigits: 2 }),
  });
  if (game === 'count-the-dots') {
    const off = t('dotOff', { value });
    return guess?.dotGuess === undefined ? off : `${guess.dotGuess} · ${off}`;
  }
  if (game === 'relay-drawing' && (settings as MinigameSettings<'relay-drawing'>).animation) return `${value}%`;
  if (game === 'relay-drawing') return t(value === 1 ? 'vote' : 'voteMany', { value });
  if (game === 'bus') return translate('bus-controls', value === 1 ? 'sip' : 'sips', { count: value });
  if (game === 'majority') return t(value === 0 ? 'left' : 'right');
  if (game === 'lucky-doors') return t('door', { number: value + 1 });
  // A game without a one-line result (Where in the world?: its distance comes with the reveal) never borrows another's.
  return t('noResult');
}
