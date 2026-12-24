import { useMemo } from 'react';
import { COUNTRIES, GAME_LANGUAGES, PACK_AREAS, PACK_LEVELS, type GameLanguage, type PackArea, type PackLevel, type PlacePackKey } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { useLanguage } from '../../i18n/language.js';
import { Icon, type IconName } from '../../presentation/icons.js';
import { Dropdown, type DropdownOption } from '../../ui/dropdown.js';
import { COUNTED_PACKS, countFor, packCountries } from './pack-counts.js';
import { flagStyle } from './flags.js';
import { useAreaMaps } from './area-maps.js';

/**
 * Places' Pack, Level and Area (page 55, board DD_board): the app's dropdown with each pack's icon, the levels with a
 * line under them, and Area with six small maps, every country with its flag, and search in all four languages.
 * Every row says how many places this pack and level have there (pack-counts.ts); none: dimmed and not to choose.
 * The pack The Netherlands has one country, so Area is fixed with a lock (`areaFor`); the choice before it comes back.
 */
const PACK_ICONS: Record<string, IconName> = { 'world-cities': 'building-2', capitals: 'star', landmarks: 'camera', islands: 'waves', netherlands: 'flag', mountains: 'triangle', countries: 'globe', stadiums: 'trophy' };
const areaValue = (area: PackArea | undefined) => !area ? 'world' : typeof area === 'string' ? area : `country:${area.country}`;
const areaFrom = (value: string): PackArea | undefined => value === 'world' ? undefined : value.startsWith('country:') ? { country: value.slice(8) } : value as PackArea;

/** A pack of one country fixes the area to it (Area shows it with a lock); for the others the area as chosen. */
export function fixedCountry(pack: PlacePackKey) { const countries = packCountries(pack); return countries.length === 1 ? countries[0]! : null; }
/** The area a draw asks for: none for a pack of one country (it has only that), else the one chosen. */
export const areaFor = (pack: PlacePackKey, area: PackArea | undefined) => fixedCountry(pack) ? undefined : area;

export function PlacePicks({ pack, level, area, want, onChoose, drawButton }: {
  pack: PlacePackKey; level: PackLevel; area: PackArea | undefined; want: number;
  onChoose: (change: Partial<{ pack: PlacePackKey; level: PackLevel; area: PackArea | undefined }>) => void; drawButton?: React.ReactNode;
}) {
  const g = useTexts('where-in-the-world'); const language = useLanguage() as GameLanguage; const maps = useAreaMaps();
  const fixed = fixedCountry(pack); const drawArea = areaFor(pack, area);
  const number = (count: number, warn = true) => ({ text: count ? count.toLocaleString(language) : g('plNone'), spoken: count === 1 ? g('plOnePlace') : g('plPlaces', { count }), warn: warn && count > 0 && count < want });
  // Paint it's `areas` is no pack to draw places from; a scene saved with it still shows it.
  const packs = COUNTED_PACKS.includes(pack) ? COUNTED_PACKS : [...COUNTED_PACKS, pack];
  const packOptions: DropdownOption[] = packs.map(key => ({ value: key, label: g(`plPack_${key}` as never), icon: PACK_ICONS[key], count: number(countFor(key, areaFor(key, area), level), false) }));
  const levelOptions: DropdownOption[] = PACK_LEVELS.map(key => ({ value: key, label: g(`plLevel_${key}` as never), sub: g(`plLevelHint_${key}` as never), count: number(countFor(pack, drawArea, key), false) }));
  const countries = useMemo(() => [...COUNTRIES].filter(country => country.answer).sort((a, b) => (a.names[language] ?? a.names.en).localeCompare(b.names[language] ?? b.names.en, language)), [language]);
  const areaOptions: DropdownOption[] = [
    ...PACK_AREAS.map(key => { const count = countFor(pack, key === 'world' ? undefined : key, level); const chosen = areaValue(area) === key;
      return { value: key, label: key === 'world' ? g('plWorldShort') : g(`plArea_${key}` as never), tile: maps ? { backgroundImage: chosen ? maps[key].lit : maps[key].soft } : {}, count: number(count, false), disabled: !count }; }),
    ...countries.map(country => { const count = countFor(pack, { country: country.code }, level);
      return { value: `country:${country.code}`, label: country.names[language] ?? country.names.en, group: g('plAreaCountry'), flag: flagStyle(country.code), count: number(count), disabled: !count,
        keywords: GAME_LANGUAGES.filter(other => other !== language).map(other => country.names[other]).filter(name => name && name !== (country.names[language] ?? country.names.en)), rank: country.kind === 'country' ? 0 : 1 }; }),
  ];
  // The field of a fixed area: the pack's country with its flag and a lock.
  const fixedOptions: DropdownOption[] = fixed ? [{ value: `country:${fixed}`, label: COUNTRIES.find(country => country.code === fixed)?.names[language] ?? fixed, flag: flagStyle(fixed) }] : [];
  const have = countFor(pack, drawArea, level);
  return <>
    <div className="places-picks">
      <label><span>{g('plPack')}</span><Dropdown value={pack} options={packOptions} onChange={value => onChoose({ pack: value as PlacePackKey })} listSize={{ width: 270 }} plainField /></label>
      <label><span>{g('plLevel')}</span><Dropdown value={level} options={levelOptions} onChange={value => onChoose({ level: value as PackLevel })} listSize={{ width: 270 }} /></label>
      <div className="places-area">
        <label><span>{g('plArea')}</span>{fixed ? <Dropdown value={`country:${fixed}`} options={fixedOptions} onChange={() => undefined} locked title={g('plAreaFixed')} />
        : <Dropdown value={areaValue(area)} options={areaOptions} onChange={value => onChoose({ area: areaFrom(value) })} search listSize={{ width: 400, height: 500 }}
          searchLabel={g('plFindCountry')} nothingFound={query => g('plNoCountry', { query })} />}</label>
        {/* Too few places for the rounds wanted: said under Area as soon as the choice is made. */}
        <p className="places-fewer" role="status">{have < want && <><Icon name="triangle-alert" size={14} />{have === 1 ? g('plHereFewOne', { want }) : g('plHereFew', { count: have, want })}</>}</p>
      </div>
      {drawButton}
    </div>
  </>;
}
