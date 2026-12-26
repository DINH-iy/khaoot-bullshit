import { BrickMapFields } from '../minigames/brick-rally/map-fields.js';
import { BrickLivesField } from '../minigames/brick-rally/rule-fields.js';
import type { ReactNode } from 'react';
import {
  ARCADE_GEO_PACKS, ARCADE_GEO_PLACES, ARCADE_SECONDS_MAX, ARCADE_SECONDS_MIN, BRICK_MAX_SECONDS, GEO_FOG_KM, PACK_AREAS, TAP_PLAYS, arcadeGeoPlay, chosenWithDifficulty, difficultiesOf, difficultyOf, isMinigameKey, type Difficulty, type MinigameSettings, geoNoBorders, geoTapStandard, type GeoMap, type GeoPlay, type PackDraw, DOT_COUNT_MAX, DOT_VIEW_MAX_SECONDS, DOT_VIEW_MIN_SECONDS, POOL_FELTS, POOL_SHOT_SECONDS, ROULETTE_BET_FLOOR, arcadeSettings,
  isHeadToHeadKey, type ArcadeGame, type ArcadeGameSettings, type BrickSettings,
  ARCADE_TERRITORY_DEFAULTS, ARCADE_TERRITORY_TURNS, COUNTRY_DUEL_SECONDS, HEAD_TO_HEAD_DEFAULTS, TERRITORY_MAPS, TERRITORY_SECONDS, type TerritoryMapKey,
} from '@party/contracts';
import { MAP_KEYS } from '../territory/territory-words.js';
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
  // Territory (board 16: “Europe”): always its map, then whatever else differs.
  if (game === 'territory') {
    const now = arcadeSettings(game, chosen) ?? arcadeSettings(game)!; const own = Object.keys(chosen?.values ?? {});
    return [translate('territory', MAP_KEYS[now.values['map'] as TerritoryMapKey]), own.includes('turns') ? translate('arcade-settings', 'turnsN', { count: Number(now.values['turns']) }) : '',
      own.some(key => key !== 'map' && key !== 'turns') ? translate('arcade-settings', 'ownSettings') : ''].filter(Boolean).join(' · ');
  }
  if (!chosen || !settingsChanged(chosen)) return '';
  const now = arcadeSettings(game, chosen); if (!now) return '';
  // Easy or hard says it all for the settings it fills in; what is changed besides still shows.
  const difficulty = isMinigameKey(game) ? difficultyOf(game, now.values as MinigameSettings) : null;
  const level = difficulty === 'easy' || difficulty === 'hard' ? translate('difficulty', difficulty) : '';
  // A map round (page 49, board 04: “Fog, 700 km”): what differs from the standard, in the board's few words.
  if (game === 'where-in-the-world') {
    const map = now.values['map'] as GeoMap | undefined; const draw = now.values['draw'] as PackDraw;
    const tap = TAP_PLAYS.includes(arcadeGeoPlay(chosen.values) as GeoPlay);
    const play = arcadeGeoPlay(chosen.values) as GeoPlay; const borders = geoNoBorders(play, map) ? 'coast' : 'full';
    const see = level ? '' : tap ? borders === geoTapStandard(play) ? '' : borders === 'coast' ? translate('where-in-the-world', 'mapNoBorders') : translate('arcade-settings', 'mapFull') : map?.see && map.see !== 'full' ? translate('arcade-settings', map.see === 'coast' ? 'mapCoast' : map.see === 'fog' ? 'mapFog' : 'mapBlind') : '';
    return [level, see && map?.see === 'fog' ? `${see}, ${(map.fogKm ?? GEO_FOG_KM.standard).toLocaleString('en')} km` : see,
      typeof draw.area === 'string' ? translate('where-in-the-world', `plArea_${draw.area}` as never) : '', chosen.values?.['draw'] && (chosen.values['draw'] as Values)['count'] !== undefined ? translate('arcade-settings', 'mapSummary', { count: draw.count }) : '',
      chosen.seconds !== undefined ? translate('arcade-settings', 'seconds', { count: now.seconds ?? 0 }) : ''].filter(Boolean).join(' · ') || translate('arcade-settings', 'ownSettings');
  }
  const filled = level && isMinigameKey(game) ? chosenWithDifficulty(game, chosen.values ?? {}, now.values as MinigameSettings, 'normal') : chosen.values;
  const own = Object.keys(filled ?? {});
  // Tap race's race length has a short name of its own; any other changed setting reads as "Own settings".
  const race = game === 'tap-race' && own.includes('seconds') ? translate('arcade-settings', 'race', { count: Number(now.values['seconds']) }) : '';
  return [level, now.seconds !== null && chosen.seconds !== undefined ? translate('arcade-settings', 'seconds', { count: now.seconds }) : '', race,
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
  const t = useTexts('arcade-settings'); const geo = useTexts('where-in-the-world'); const difficulty = useTexts('difficulty');
  const randomFixed = [{ value: 'random' as const, text: t('random') }, { value: 'fixed' as const, text: t('fixed') }];
  const onOff = (on: string, off: string) => [{ value: 'on', text: t('on'), name: on }, { value: 'off', text: t('off'), name: off }];
  const wordLanguages = [{ value: 'en', text: 'EN', name: t('wordsEn') }, { value: 'nl', text: 'NL', name: t('wordsNl') }, { value: 'de', text: 'DE', name: t('wordsDe') }, { value: 'ro', text: 'RO', name: t('wordsRo') }];
  const now = arcadeSettings(game, chosen) ?? arcadeSettings(game)!;
  const values = now.values as Values;
  const own = chosen?.values ?? {};
  // A setting set to undefined goes back to the standard one (a random target, no fixed dot count).
  const setValues = (patch: Values) => onChange({ ...chosen, values: Object.fromEntries(Object.entries({ ...own, ...patch }).filter(([, value]) => value !== undefined)) as ArcadeGameSettings['values'] });
  const drawing = useTexts('draw-together');
  const fields: ReactNode[] = [];
  const add = (node: ReactNode) => fields.push(node);
  const levels = isMinigameKey(game) ? difficultiesOf(game, values as MinigameSettings) : [];
  if (isMinigameKey(game) && levels.length) {
    const level = difficultyOf(game, values as MinigameSettings);
    add(<Choice<Difficulty | 'own'> key="difficulty" label={difficulty('label')} value={level ?? 'own'} disabled={disabled} options={levels.map(value => ({ value, text: difficulty(value) }))}
      onChange={value => { if (value !== 'own') onChange({ ...chosen, values: chosenWithDifficulty(game, own, values as MinigameSettings, value) as ArcadeGameSettings['values'] }); }} />);
    if (!level) add(<p key="difficulty-own" className="arcade-meta">{difficulty('ownHint')}</p>);
  }
  if (now.seconds !== null && game !== 'where-in-the-world' && game !== 'draw-together') add(<Stepper key="seconds" label={t('roundTime')} value={now.seconds} min={ARCADE_SECONDS_MIN} max={game === 'brick-rally' ? BRICK_MAX_SECONDS : ARCADE_SECONDS_MAX} step={5} unit="s" disabled={disabled}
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
    case 'draw-together': {
      const paper = values['way'] !== 'each'; const scenes = Number(values['scenes']);
      add(<Choice key="way" label={drawing('set.way')} value={String(values['way'])} disabled={disabled} options={[{ value: 'paper', text: drawing('set.paper') }, { value: 'each', text: drawing('set.each') }]} onChange={way => setValues({ way, ...(way === 'each' ? { linesUp: false } : {}) })} />);
      if (paper) add(<Choice key="sees" label={drawing('set.sees')} value={String(values['sees'])} disabled={disabled}
        options={[{ value: 'everything', text: drawing('set.everything') }, { value: 'edge', text: drawing('set.edge') }, { value: 'nothing', text: drawing('set.nothing') }]} onChange={sees => setValues({ sees, ...(sees === 'everything' ? { linesUp: false } : {}) })} />);
      add(<Choice key="moving" label={drawing('set.moving')} value={values['moving'] === false ? 'off' : 'on'} disabled={disabled} options={onOff(t('on'), t('off'))} onChange={value => setValues({ moving: value === 'on' })} />);
      if (paper) add(<Stepper key="scenes" label={drawing('set.scenes')} value={scenes} min={1} max={5} disabled={disabled} onChange={value => setValues({ scenes: value })} />);
      add(<Stepper key="draw" label={drawing(paper && scenes > 1 ? 'set.perScene' : 'set.toDraw')} value={Number(values['drawSeconds'])} min={15} max={300} step={15} unit="s" disabled={disabled} onChange={drawSeconds => setValues({ drawSeconds })} />);
      add(<Stepper key="guess" label={drawing('set.toGuess')} value={Number(values['guessSeconds'])} min={20} max={180} step={5} unit="s" disabled={disabled} onChange={guessSeconds => setValues({ guessSeconds })} />);
      add(<Choice key="words" label={drawing('ideas.language')} value={String(values['wordLanguage'] ?? 'en')} disabled={disabled} options={wordLanguages} onChange={wordLanguage => setValues({ wordLanguage })} />);
      break;
    }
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
      add(<Choice key="hard-words" label={difficulty('hardWords')} value={values['hardWords'] === true ? 'on' : 'off'} disabled={disabled} options={onOff(difficulty('hardWords'), t('off'))}
        onChange={value => setValues({ hardWords: value === 'on' ? true : undefined })} />);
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
    case 'where-in-the-world': {
      // A map round without a host (page 49, board 03): where the server draws the places from, how hard, the map, how
      // many places and the time for each. Never the places themselves: the leader plays along.
      const play = arcadeGeoPlay(own); const draw = values['draw'] as PackDraw; const map = (values['map'] ?? {}) as GeoMap;
      const ownDraw = (own['draw'] ?? {}) as Values; const ownMap = (own['map'] ?? {}) as Values;
      const setDraw = (patch: Values) => setValues({ draw: Object.fromEntries(Object.entries({ ...ownDraw, ...patch }).filter(([, value]) => value !== undefined)) });
      const setMap = (patch: Values) => { const next = Object.fromEntries(Object.entries({ ...ownMap, ...patch }).filter(([, value]) => value !== undefined)); setValues({ map: Object.keys(next).length ? next : undefined }); };
      const packs = ARCADE_GEO_PACKS[play];
      if (packs.length > 1) add(<Choice key="pack" label={t('mapPlaces')} value={draw.pack} disabled={disabled} options={packs.map(pack => ({ value: pack, text: geo(`plPack_${pack}` as never) }))}
        onChange={pack => setDraw({ pack: pack === packs[0] ? undefined : pack })} />);
      if (draw.pack !== 'netherlands') add(<Choice key="area" label={t('mapWhere')} value={typeof draw.area === 'string' ? draw.area : 'world'} disabled={disabled}
        options={PACK_AREAS.map(area => ({ value: area, text: area === 'world' ? t('mapWorld') : geo(`plArea_${area}` as never) }))} onChange={area => setDraw({ area: area === 'world' ? undefined : area })} />);
      add(<Choice key="level" label={t('mapHowHard')} value={draw.level ?? 'medium'} disabled={disabled}
        options={[{ value: 'easy', text: t('mapEasy') }, { value: 'medium', text: t('mapMedium') }, { value: 'hard', text: t('mapHard') }]} onChange={level => setDraw({ level: level === 'medium' ? undefined : level })} />);
      add(<Choice key="clue" label={t('mapClue')} value="name" disabled options={[{ value: 'name', text: t('mapClueName') }]} onChange={() => {}} />);
      add(<p key="clue-note" className="arcade-meta">{t('mapClueNote')}</p>);
      // The tap games: borders on or none (the standard of Neighbours).
      if (TAP_PLAYS.includes(play as GeoPlay)) add(<Choice key="map" label={t('mapTheMap')} value={geoNoBorders(play as GeoPlay, map) ? 'coast' : 'full'} disabled={disabled}
        options={[{ value: 'full', text: t('mapFull') }, { value: 'coast', text: geo('mapNoBorders') }]} onChange={value => setMap({ see: value === geoTapStandard(play as GeoPlay) ? undefined : value, fogKm: undefined })} />);
      if (play === 'pin' || play === 'count' || play === 'compass') {
        const see = map.see ?? 'full';
        add(<Choice key="map" label={t('mapTheMap')} value={see} disabled={disabled}
          options={[{ value: 'full', text: t('mapFull') }, { value: 'coast', text: t('mapCoast') }, { value: 'fog', text: t('mapFog') }, { value: 'blind', text: t('mapBlind') }]}
          onChange={value => setMap({ see: value === 'full' ? undefined : value, ...(value === 'fog' ? {} : { fogKm: undefined, fogLines: undefined }) })} />);
        if (see === 'fog') add(<Choice key="fog-lines" label={geo('mapFogLines')} value={map.fogLines === false ? 'off' : 'on'} disabled={disabled} options={onOff(t('fogLinesOn'), t('fogLinesOff'))}
          onChange={value => setMap({ fogLines: value === 'on' ? undefined : false })} />);
        if (see === 'fog') add(<Stepper key="fog" label={t('mapTapClears')} value={map.fogKm ?? GEO_FOG_KM.standard} min={GEO_FOG_KM.min} max={GEO_FOG_KM.max} step={100} unit="km" disabled={disabled}
          format={value => value.toLocaleString('en')} onChange={fogKm => setMap({ fogKm: fogKm === GEO_FOG_KM.standard ? undefined : fogKm })} />);
      }
      add(<Stepper key="count" label={t('mapHowMany')} value={draw.count} min={ARCADE_GEO_PLACES.min} max={ARCADE_GEO_PLACES.max} disabled={disabled} onChange={count => setDraw({ count })} />);
      if (now.seconds !== null) add(<Stepper key="seconds" label={t('mapTimeEach')} value={now.seconds} min={ARCADE_SECONDS_MIN} max={120} step={5} unit="s" disabled={disabled}
        onChange={value => onChange({ ...chosen, seconds: value })} />);
      add(<p key="nobody" className="arcade-meta">{t('mapNobodyKnows')}</p>);
      break;
    }
    case 'territory': {
      // Territory as one game (board 17): the map, the turns, battles, the time to pick and which short map question each turn plays.
      const words = (key: string) => translate('territory', key as never);
      add(<Choice key="map" label={t('mapTheMap')} value={values['map'] as TerritoryMapKey} disabled={disabled} options={TERRITORY_MAPS.map(map => ({ value: map, text: words(MAP_KEYS[map]) }))}
        onChange={map => setValues({ map: map === ARCADE_TERRITORY_DEFAULTS.map ? undefined : map })} />);
      add(<Stepper key="turns" label={t('turns')} value={Number(values['turns'])} min={ARCADE_TERRITORY_TURNS.min} max={ARCADE_TERRITORY_TURNS.max} disabled={disabled}
        onChange={turns => setValues({ turns: turns === ARCADE_TERRITORY_DEFAULTS.turns ? undefined : turns })} />);
      add(<Choice key="battles" label={t('battles')} value={values['battles'] ? 'on' : 'off'} disabled={disabled} options={onOff(t('battlesOn'), t('battlesOff'))}
        onChange={value => setValues({ battles: value === 'on' ? undefined : false })} />);
      add(<Stepper key="pick" label={t('timeToPick')} value={Number(values['seconds'])} min={TERRITORY_SECONDS.min} max={TERRITORY_SECONDS.max} step={5} unit="s" disabled={disabled}
        onChange={seconds => setValues({ seconds: seconds === ARCADE_TERRITORY_DEFAULTS.seconds ? undefined : seconds })} />);
      add(<Choice key="questions" label={t('questions')} value={values['questions'] as string} disabled={disabled}
        options={[{ value: 'all', text: t('questionsAll') }, { value: 'flag', text: t('questionsFlags') }, { value: 'pin', text: t('questionsPlaces') }, { value: 'shape', text: t('questionsShapes') }]}
        onChange={questions => setValues({ questions: questions === 'all' ? undefined : questions })} />);
      break;
    }
    case 'country-duel': {
      // The country duel (page 49, board 23): the map its country is drawn from, the points to win, the time per question.
      const standard = HEAD_TO_HEAD_DEFAULTS['country-duel'];
      add(<Choice key="map" label={t('mapTheMap')} value={values['map'] as TerritoryMapKey} disabled={disabled} options={TERRITORY_MAPS.map(map => ({ value: map, text: translate('territory', MAP_KEYS[map]) }))}
        onChange={map => setValues({ map: map === standard.map ? undefined : map })} />);
      add(<Choice key="first" label={t('firstTo')} value={Number(values['firstTo'])} disabled={disabled} options={[1, 2, 3, 4, 5].map(value => ({ value, text: String(value), name: t('firstToN', { count: value }) }))}
        onChange={firstTo => setValues({ firstTo: firstTo === standard.firstTo ? undefined : firstTo })} />);
      add(<Stepper key="seconds" label={t('perQuestion')} value={Number(values['seconds'])} min={COUNTRY_DUEL_SECONDS.min} max={COUNTRY_DUEL_SECONDS.max} step={5} unit="s" disabled={disabled}
        onChange={seconds => setValues({ seconds: seconds === standard.seconds ? undefined : seconds })} />);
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
