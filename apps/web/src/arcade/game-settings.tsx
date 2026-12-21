import { BrickMapFields } from '../minigames/brick-rally/map-fields.js';
import { BrickLivesField } from '../minigames/brick-rally/rule-fields.js';
import type { ReactNode } from 'react';
import {
  ARCADE_SECONDS_MAX, ARCADE_SECONDS_MIN, BRICK_MAX_SECONDS, DOT_COUNT_MAX, DOT_VIEW_MAX_SECONDS, DOT_VIEW_MIN_SECONDS, POOL_FELTS, POOL_SHOT_SECONDS, ROULETTE_BET_FLOOR, arcadeSettings,
  isHeadToHeadKey, type ArcadeGame, type ArcadeGameSettings, type BrickSettings,
} from '@party/contracts';
import { Icon } from '../presentation/icons.js';
import { translate, useTexts } from '../i18n/texts.js';
import { POOL_FELT_COLORS } from '../head-to-head/eight-ball/table.js';

// A game's own settings in the arcade: the main ones of each game (as an author sets them on a scene), in phone-sized
// controls. The leader changes them; everyone else sees them read-only. The server checks them again.

type Values = Record<string, unknown>;
type Change = (next: ArcadeGameSettings) => void;

/** Whether this game has anything to set (every minigame has at least its round time). */
export const hasArcadeSettings = (game: ArcadeGame) => !(game === 'tictactoe' || game === 'chess');

/** Whether the leader changed anything from the standard settings. */
export const settingsChanged = (chosen: ArcadeGameSettings | undefined) => Boolean(chosen && (chosen.seconds !== undefined || Object.keys(chosen.values ?? {}).length));

/** The chosen settings that differ from the standard ones, in a few words for the card ("30 s · Race 15 s", board Arc_leadTeams). */
export function arcadeSettingsSummary(game: ArcadeGame, chosen: ArcadeGameSettings | undefined): string {
  if (!chosen || !settingsChanged(chosen)) return '';
  const now = arcadeSettings(game, chosen); if (!now) return '';
  const own = Object.keys(chosen.values ?? {});
  // Tap race's race length has a short name of its own; any other changed setting reads as "Own settings".
  const race = game === 'tap-race' && own.includes('seconds') ? translate('arcade-settings', 'race', { count: Number(now.values['seconds']) }) : '';
  return [now.seconds !== null && chosen.seconds !== undefined ? translate('arcade-settings', 'seconds', { count: now.seconds }) : '', race,
    own.some(key => !(race && key === 'seconds')) ? translate('arcade-settings', 'ownSettings') : ''].filter(Boolean).join(' · ');
}

/** − value + for a number; the value and its unit sit between the buttons. */
function Stepper({ label, hint, value, min, max, step = 1, unit = '', disabled, onChange, format }: {
  label: string; hint?: string; value: number; min: number; max: number; step?: number; unit?: string; disabled: boolean; onChange: (value: number) => void; format?: (value: number) => string;
}) {
  const shown = format ? format(value) : String(value);
  const set = (next: number) => onChange(Math.min(max, Math.max(min, Math.round(next / step) * step)));
  return <div className="arcade-stepper" role="group" aria-label={label}>
    <span className="arcade-stepper-label">{label}{hint && <small>{hint}</small>}</span>
    <button type="button" aria-label={translate('arcade-settings', 'less', { label: label.toLowerCase() })} disabled={disabled || value <= min} onClick={() => set(value - step)}><Icon name="minus" /></button>
    <output aria-live="polite">{shown}{unit && ` ${unit}`}</output>
    <button type="button" aria-label={translate('arcade-settings', 'more', { label: label.toLowerCase() })} disabled={disabled || value >= max} onClick={() => set(value + step)}><Icon name="plus" /></button>
  </div>;
}

/** A short choice of a few named options, one lit. */
function Choice<T extends string | number>({ label, value, options, disabled, onChange }: { label: string; value: T; options: { value: T; text: ReactNode; name?: string }[]; disabled: boolean; onChange: (value: T) => void }) {
  return <div className="arcade-segment-row"><span className="arcade-segment-label" aria-hidden="true">{label}</span>
    <div className="arcade-segments" role="group" aria-label={label}>{options.map(option =>
      <button key={String(option.value)} type="button" aria-pressed={option.value === value} aria-label={option.name} disabled={disabled} onClick={() => onChange(option.value)}>{option.text}</button>)}</div></div>;
}

const seconds = (ms: number) => (ms / 1000).toLocaleString(undefined, { maximumFractionDigits: 1 });
const points = (milli: unknown) => Math.round(Number(milli ?? 0) / 1000);

/**
 * The settings of one game. `chosen` is what the leader picked (left out: the standard settings); every change hands
 * the whole new choice to `onChange`. `disabled` for everyone but the leader.
 */
export function ArcadeGameSettingsFields({ game, chosen, disabled, onChange }: { game: ArcadeGame; chosen: ArcadeGameSettings | undefined; disabled: boolean; onChange: Change }) {
  const t = useTexts('arcade-settings');
  const randomFixed = [{ value: 'random' as const, text: t('random') }, { value: 'fixed' as const, text: t('fixed') }];
  const onOff = (on: string, off: string) => [{ value: 'on', text: t('on'), name: on }, { value: 'off', text: t('off'), name: off }];
  const wordLanguages = [{ value: 'en', text: 'EN', name: t('wordsEn') }, { value: 'nl', text: 'NL', name: t('wordsNl') }, { value: 'de', text: 'DE', name: t('wordsDe') }, { value: 'ro', text: 'RO', name: t('wordsRo') }];
  const now = arcadeSettings(game, chosen) ?? arcadeSettings(game)!;
  const values = now.values as Values;
  const own = chosen?.values ?? {};
  // A setting set to undefined goes back to the standard one (a random target, no fixed dot count).
  const setValues = (patch: Values) => onChange({ ...chosen, values: Object.fromEntries(Object.entries({ ...own, ...patch }).filter(([, value]) => value !== undefined)) as ArcadeGameSettings['values'] });
  const fields: ReactNode[] = [];
  const add = (node: ReactNode) => fields.push(node);
  if (now.seconds !== null) add(<Stepper key="seconds" label={t('roundTime')} value={now.seconds} min={ARCADE_SECONDS_MIN} max={game === 'brick-rally' ? BRICK_MAX_SECONDS : ARCADE_SECONDS_MAX} step={5} unit="s" disabled={disabled}
    onChange={value => onChange({ ...chosen, seconds: value })} />);
  switch (game) {
    case 'brick-rally':
      add(<BrickLivesField key="lives" value={(values as BrickSettings).lives} disabled={disabled} onChange={lives => setValues({ lives })} />);
      add(<BrickMapFields key="map" settings={values as BrickSettings} disabled={disabled} onChange={setValues} />);
      break;
    case 'reaction': {
      const min = Number(values['minWaitMs']); const max = Number(values['maxWaitMs']);
      add(<Stepper key="min" label={t('goEarliest')} value={min} min={1000} max={Math.min(10_000, max)} step={500} unit="s" format={seconds} disabled={disabled} onChange={minWaitMs => setValues({ minWaitMs })} />);
      add(<Stepper key="max" label={t('goLatest')} value={max} min={Math.max(1000, min)} max={15_000} step={500} unit="s" format={seconds} disabled={disabled} onChange={maxWaitMs => setValues({ maxWaitMs })} />);
      break;
    }
    case 'tap-race': add(<Stepper key="race" label={t('raceLength')} hint={t('raceHint')} value={Number(values['seconds'])} min={3} max={60} unit="s" disabled={disabled} onChange={value => setValues({ seconds: value })} />); break;
    case 'perfect-circle': add(<Stepper key="draw" label={t('drawingTime')} value={Number(values['seconds'])} min={3} max={30} unit="s" disabled={disabled} onChange={value => setValues({ seconds: value })} />); break;
    case 'stop-clock': {
      const target = Number(values['targetMs']); const visible = Number(values['visibleMs']);
      add(<Stepper key="target" label={t('stopAt')} value={target} min={2000} max={60_000} step={500} unit="s" format={seconds} disabled={disabled}
        onChange={targetMs => setValues({ targetMs, visibleMs: Math.min(visible, targetMs - 500) })} />);
      add(<Stepper key="visible" label={t('clockVanishes')} value={visible} min={0} max={target - 500} step={500} unit="s" format={seconds} disabled={disabled} onChange={visibleMs => setValues({ visibleMs })} />);
      break;
    }
    case 'cut-the-line': {
      const target = values['target'] as { mode: 'exact'; value: number } | undefined;
      add(<Choice key="mode" label={t('target')} value={target ? 'fixed' : 'random'} disabled={disabled} options={randomFixed}
        onChange={mode => setValues({ target: mode === 'fixed' ? { mode: 'exact', value: 37 } : undefined })} />);
      if (target?.mode === 'exact') add(<Stepper key="value" label={t('cutAt')} value={target.value} min={0} max={100} unit="%" disabled={disabled} onChange={value => setValues({ target: { mode: 'exact', value } })} />);
      break;
    }
    case 'count-the-dots': {
      const count = values['count'] as { mode: 'exact'; value: number } | undefined;
      add(<Choice key="mode" label={t('dots')} value={count?.mode === 'exact' ? 'fixed' : 'random'} disabled={disabled} options={randomFixed}
        onChange={mode => setValues({ count: mode === 'fixed' ? { mode: 'exact', value: 80 } : undefined })} />);
      if (count?.mode === 'exact') add(<Stepper key="count" label={t('howManyDots')} value={count.value} min={1} max={DOT_COUNT_MAX} step={5} disabled={disabled} onChange={value => setValues({ count: { mode: 'exact', value: Math.max(1, value) } })} />);
      add(<Stepper key="view" label={t('dotsShownFor')} value={Number(values['viewSeconds'])} min={DOT_VIEW_MIN_SECONDS} max={DOT_VIEW_MAX_SECONDS} unit="s" disabled={disabled} onChange={viewSeconds => setValues({ viewSeconds })} />);
      break;
    }
    case 'lucky-doors': {
      // The doors as a count and the best prize, spread evenly from nothing (the editor sets each door; here a few taps).
      const doors = (values['doorsMilli'] as string[]).map(points); const best = Math.max(1, ...doors);
      const spread = (count: number, top: number) => Array.from({ length: count }, (_, index) => String(Math.round(top * index / (count - 1)) * 1000));
      add(<Stepper key="doors" label={t('doors')} value={doors.length} min={2} max={8} disabled={disabled} onChange={count => setValues({ doorsMilli: spread(count, best) })} />);
      add(<Stepper key="best" label={t('bestDoor')} value={best} min={1} max={100} unit="pts" disabled={disabled} onChange={top => setValues({ doorsMilli: spread(doors.length, top) })} />);
      break;
    }
    case 'relay-drawing':
      add(<Stepper key="turn" label={t('timePerTurn')} value={Number(values['secondsPerTurn'])} min={5} max={60} step={5} unit="s" disabled={disabled} onChange={secondsPerTurn => setValues({ secondsPerTurn })} />);
      add(<Stepper key="vote" label={t('votingTime')} value={Number(values['voteSeconds'])} min={10} max={120} step={5} unit="s" disabled={disabled} onChange={voteSeconds => setValues({ voteSeconds })} />);
      break;
    case 'bus': {
      const sips = values['sips'] as number[];
      [t('redOrBlack'), t('higherOrLower'), t('insideOrOutside'), t('theSuit')].forEach((label, index) => add(<Stepper key={`sips-${index}`} label={t('sips', { label })} value={sips[index] ?? 0} min={0} max={20} disabled={disabled}
        onChange={value => setValues({ sips: sips.map((entry, at) => at === index ? value : entry) })} />));
      add(<Choice key="rainbow" label={t('rainbow')} value={values['rainbow'] === false ? 'off' : 'on'} disabled={disabled} options={onOff(t('rainbowOn'), t('rainbowOff'))}
        onChange={value => setValues({ rainbow: value === 'on' })} />);
      break;
    }
    case 'hangman':
      add(<Stepper key="lives" label={t('wrongLetters')} value={Number(values['lives'] ?? 7)} min={3} max={12} disabled={disabled} onChange={lives => setValues({ lives })} />);
      add(<Choice key="words" label={t('wordsIn')} value={String(values['wordLanguage'] ?? 'en')} disabled={disabled}
        options={wordLanguages}
        onChange={wordLanguage => setValues({ wordLanguage })} />);
      break;
    case 'undercover':
      add(<Choice key="undercovers" label={t('undercovers')} value={Number(values['undercovers'] ?? 1)} disabled={disabled} options={[1, 2, 3].map(value => ({ value, text: String(value), name: t('undercoverN', { count: value }) }))} onChange={undercovers => setValues({ undercovers })} />);
      add(<Choice key="white" label={t('mrWhite')} value={values['mrWhite'] === false ? 'off' : 'on'} disabled={disabled} options={onOff(t('mrWhiteOn'), t('mrWhiteOff'))} onChange={value => setValues({ mrWhite: value === 'on' })} />);
      add(<Stepper key="turn" label={t('timePerClue')} value={Number(values['turnSeconds'] ?? 30)} min={10} max={120} step={5} unit="s" disabled={disabled} onChange={turnSeconds => setValues({ turnSeconds })} />);
      add(<Stepper key="vote" label={t('votingTime')} value={Number(values['voteSeconds'] ?? 45)} min={15} max={180} step={5} unit="s" disabled={disabled} onChange={voteSeconds => setValues({ voteSeconds })} />);
      add(<Choice key="words" label={t('wordsIn')} value={String(values['wordLanguage'] ?? 'en')} disabled={disabled}
        options={wordLanguages}
        onChange={wordLanguage => setValues({ wordLanguage })} />);
      break;
    case 'red-or-black-roulette': add(<Stepper key="floor" label={t('betFloor')} value={Number(values['betFloor'] ?? ROULETTE_BET_FLOOR)} min={0} max={1000} step={5} unit="pts" disabled={disabled} onChange={betFloor => setValues({ betFloor })} />); break;
    case 'rps': add(<Choice key="first" label={t('firstTo')} value={Number(values['firstTo'])} disabled={disabled} options={[1, 2, 3, 4, 5].map(value => ({ value, text: String(value), name: t('firstToN', { count: value }) }))} onChange={firstTo => setValues({ firstTo })} />); break;
    case 'creature-duel': add(<Choice key="size" label={t('creatures')} value={Number(values['size'])} disabled={disabled} options={[{ value: 1, text: t('one') }, { value: 3, text: t('teamOf3') }]} onChange={size => setValues({ size })} />); break;
    case 'eight-ball': {
      const behavior = (values['ballBehavior'] as { preset?: string } | undefined)?.preset ?? 'realistic';
      add(<Choice key="felt" label={t('table')} value={String(values['felt'] ?? 'green')} disabled={disabled}
        options={POOL_FELTS.map(felt => ({ value: felt, text: <span className="arcade-felt" style={{ background: POOL_FELT_COLORS[felt].base }} />, name: t('tableOf', { felt }) }))} onChange={felt => setValues({ felt })} />);
      add(<Choice key="balls" label={t('balls')} value={behavior === 'custom' ? 'realistic' : behavior} disabled={disabled}
        options={[{ value: 'realistic', text: t('real') }, { value: 'arcade', text: t('arcade') }, { value: 'heavy', text: t('heavy') }]} onChange={preset => setValues({ ballBehavior: { preset } })} />);
      add(<Choice key="clock" label={t('shotClock')} value={Number(values['shotSeconds'] ?? 30)} disabled={disabled}
        options={POOL_SHOT_SECONDS.map(value => ({ value, text: value ? t('shotN', { count: value }) : t('off'), name: value ? t('shotSeconds', { count: value }) : t('noShotClock') }))} onChange={shotSeconds => setValues({ shotSeconds })} />);
      break;
    }
    default: break;
  }
  // Back to standard sits in the sheet's foot (board Arc_settings), next to Done.
  return <div className="arcade-game-settings">
    {fields}
    {!isHeadToHeadKey(game) && fields.length === 1 && <p className="arcade-meta">{t('noOther')}</p>}
  </div>;
}
