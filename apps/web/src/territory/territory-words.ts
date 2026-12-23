import { BATTLE_RANGES, countryName, type BattleUnit, type GameLanguage, type TerritoryRegion, type TerritoryView } from '@party/contracts';
import { translate, type TextKeyOf } from '../i18n/texts.js';
import { teamById } from './territory-map.js';

type Battle = NonNullable<TerritoryView['battle']>;
export type BattleValue = NonNullable<Battle['ownPick']>;
type T = (key: TextKeyOf<'territory'>, values?: Record<string, string | number>) => string;

/** The question, a choice or the source in the viewer's language (English when it has none). */
export const inLanguage = (texts: Battle['question']['text'], language: GameLanguage) => texts[language] ?? texts.en;
const REGION_KEYS: Record<TerritoryRegion, TextKeyOf<'territory'>> = {
  benelux: 'regionBenelux', nordics: 'regionNordics', baltics: 'regionBaltics', iberia: 'regionIberia', british: 'regionBritish', alps: 'regionAlps', balkans: 'regionBalkans',
  central: 'regionCentral', gulf: 'regionGulf', southeast: 'regionSoutheast', caucasus: 'regionCaucasus', south: 'regionSouth', maghreb: 'regionMaghreb', horn: 'regionHorn',
  east: 'regionEast', southern: 'regionSouthern', antilles: 'regionAntilles', north: 'regionNorth', cone: 'regionCone', andes: 'regionAndes', guianas: 'regionGuianas',
  anz: 'regionAnz', melanesia: 'regionMelanesia', polynesia: 'regionPolynesia', micronesia: 'regionMicronesia',
  europe: 'mapEurope', asia: 'mapAsia', africa: 'mapAfrica', 'north-america': 'mapNorthAmerica', 'south-america': 'mapSouthAmerica', oceania: 'mapOceania',
};
export const regionName = (region: TerritoryRegion, t: T = (key, values) => translate('territory', key, values)) => t(REGION_KEYS[region]);
export const MAP_KEYS: Record<TerritoryView['map'], TextKeyOf<'territory'>> = { europe: 'mapEurope', asia: 'mapAsia', africa: 'mapAfrica', 'north-america': 'mapNorthAmerica', 'south-america': 'mapSouthAmerica', oceania: 'mapOceania', world: 'mapWorld' };

/** A number in a battle question's unit (“9 million”, “41,300 km²”, “4,634 m”). */
export function formatAmount(value: number, unit: BattleUnit | undefined, language: GameLanguage): string {
  const locale = language === 'en' ? 'en-GB' : language;
  if (unit === 'people' && value >= 1_000_000) return translate('territory', 'millions', { count: new Intl.NumberFormat(locale, { maximumFractionDigits: value >= 10_000_000 ? 0 : 1 }).format(value / 1_000_000) });
  const text = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(value);
  return unit === 'km2' ? `${text} km²` : unit === 'km' ? `${text} km` : unit === 'm' ? `${text} m` : text;
}
/** A team's (or the right) answer as words: the choice, the number, or “a pin”. */
export function valueText(battle: Battle, value: BattleValue | { choice: number } | { number: number } | { at: unknown } | null | undefined, language: GameLanguage, t: T): string {
  if (!value) return t('noAnswer');
  if ('choice' in value) return battle.question.choices?.[value.choice] ? inLanguage(battle.question.choices[value.choice]!, language) : '?';
  if ('number' in value) return formatAmount(value.number, battle.question.unit, language);
  return t('aPin');
}
/** The slider of a number question: from its unit, never from the answer (so it gives nothing away). */
export function sliderRange(unit: BattleUnit | undefined) { return BATTLE_RANGES[unit ?? 'count']; }
export const fromSlider = (position: number, unit: BattleUnit | undefined) => {
  const range = sliderRange(unit);
  if (!range.log) return Math.round(range.min + (range.max - range.min) * position);
  const value = range.min * (range.max / range.min) ** position; const step = 10 ** Math.max(0, Math.floor(Math.log10(value)) - 1);
  return Math.round(value / step) * step;
};
export const toSlider = (value: number, unit: BattleUnit | undefined) => {
  const range = sliderRange(unit);
  return range.log ? Math.log(Math.max(range.min, value) / range.min) / Math.log(range.max / range.min) : (value - range.min) / (range.max - range.min);
};

/** The country's name in the viewer's language, and whose it is. */
export const nameOf = (code: string | null | undefined, language: GameLanguage) => code ? countryName(code, language) : '';
export function ownerLine(view: TerritoryView, code: string, ownTeam: string | null | undefined, t: T): string {
  const owner = view.owners[code]; if (!owner) return t('free');
  return owner === ownTeam ? t('yoursBattle') : t('teamsCountry', { team: teamById(view, owner)?.name ?? '' });
}
/** The screens' heading and line for the step as it stands (board 46/12: “{team} won the round”). */
export function stepHeading(view: TerritoryView, language: GameLanguage, t: T): { chip: string; heading: string; line: string } {
  const mover = teamById(view, view.mover)?.name ?? ''; const target = nameOf(view.target, language);
  const battle = view.battle;
  if (view.phase === 'end') {
    // Level at the top without a tie question (none left): a shared win.
    const top = view.end?.[0]; const tie = !view.tiebreak?.winner && view.end && view.end.length > 1 && view.end[1]!.countries === top?.countries;
    return { chip: t('chipEnd'), heading: tie ? t('endTie') : t('endWins', { team: teamById(view, top?.teamId)?.name ?? '' }),
      line: t('endLine', { count: top?.countries ?? 0, points: view.perCountry ?? 0 }) };
  }
  if (view.tiebreak) {
    // The tie question at the end (owner, 23 Dec 2026): one number question for the teams level at the top.
    const tie = view.tiebreak; const chip = t('chipTie');
    if (tie.winner) return { chip, heading: t('tieWon', { team: teamById(view, tie.winner)?.name ?? '' }), line: t('theAnswer', { answer: formatAmount(tie.answer?.number ?? 0, tie.question.unit, language) }) };
    return { chip, heading: inLanguage(tie.question.text, language), line: t('tieLine', { teams: tie.teams.map(id => teamById(view, id)?.name ?? '').join(', ') }) };
  }
  if (battle && battle.number > 0 && view.taken === 'battle') {
    const chip = t('chipBattle', { country: target, number: battle.number });
    const attacker = teamById(view, battle.attacker)?.name ?? ''; const defender = teamById(view, battle.defender)?.name ?? '';
    if (battle.winner) return { chip, heading: battle.winner === battle.attacker ? t('takes', { team: attacker, country: target }) : t('keeps', { team: defender, country: target }),
      line: battle.answer ? t('theAnswer', { answer: valueText(battle, battle.answer, language, t) }) : t('noQuestionsLeft') };
    if (view.phase === 'result') return { chip, heading: t('level'), line: battle.question.kind === 'choice' ? t('levelChoice') : t('levelClose') };
    return { chip, heading: inLanguage(battle.question.text, language), line: battle.question.kind === 'choice' ? t('lineChoice') : battle.question.kind === 'number' ? t('lineNumber') : t('linePin') };
  }
  const chip = t('chipRound', { round: view.round });
  if (view.phase === 'result') {
    if (view.taken === 'free') return { chip, heading: t('takes', { team: mover, country: target }), line: t('takenFree') };
    if (view.why === 'nobody') return { chip, heading: t('nobody'), line: t('nobodyLine') };
    return { chip, heading: t('noMove'), line: view.mover && !view.candidates.length ? t('noCandidates', { team: mover }) : t('noMoveLine', { team: mover }) };
  }
  const heading = view.heading ? view.heading.replace('{team}', mover) : view.why === 'turns' ? t('turnOf', { team: mover }) : view.why === 'comeback' ? t('comeback', { team: mover }) : t('won', { team: mover });
  return { chip, heading, line: view.why === 'comeback' ? t('comebackLine') : view.battles ? t('pickLine') : t('pickLineFree') };
}
