import { MAX_CRITERIA, placePoints, PlacesSchema, type JudgingCriterion, type Places } from '@party/contracts';
import { ordinal } from '../../../i18n/ordinal.js';
import { translate, useTexts, type TextKeyOf } from '../../../i18n/texts.js';
import { Icon } from '../../controls/icons.js';
import type { Stage } from '../../model.js';
import { ChoiceRows, Field, NumberBox, NumberChips, RowList, SwitchLine } from './atoms.js';
import type { SettingContext, SettingMaker } from './context.js';

const f = (key: TextKeyOf<'editor-fields'>, values?: Record<string, string | number>) => translate('editor-fields', key, values);
const t = (key: TextKeyOf<'scene-calm'>, values?: Record<string, string | number>) => translate('scene-calm', key, values);
const MOST = 999_999;
export const toPoints = (milli: unknown) => typeof milli === 'string' ? Number(milli) / 1000 : 0;
export const toMilli = (points: number | null) => String(Math.max(0, Math.min(MOST, Math.round(points ?? 0))) * 1000);
/** The points of the first places, or null when there are none. */
export const placesNow = (value: unknown): number[] | null => { const parsed = PlacesSchema.safeParse(value); return parsed.success ? placePoints(parsed.data).map(entry => Number(entry) / 1000) : null; };
export const withPlaces = <T extends object>(base: T, places: Places | undefined): T => { const copy = { ...base } as Record<string, unknown>; if (places) copy['places'] = places; else delete copy['places']; return copy as T; };
export type Scoring = { kind?: string; awardMilli?: string; maxAwardMilli?: string; places?: Places; correctChoiceKey?: string; answer?: number };
export const scoringOf = (stage: Stage) => (stage['scoring'] as Scoring | undefined) ?? {};

/** Points per place: a box for every place with a + after them, or a total that is shared out. */
export function PlaceBoxes({ value, onChange, plus = false, bare = false, fallback }: { /** Only the boxes: the steps ask for sharing out in their own way. */ bare?: boolean; value: Places; onChange: (next: Places) => void; /** Extra points, written as +5. */ plus?: boolean; fallback?: string[] }) {
  const now = placePoints(value); const list = value.kind === 'list' ? value.pointsMilli : null;
  return <div className="calm-places">
    {list ? <div className="calm-place-boxes" role="group" aria-label={f('eachPlace')}>{list.map((amount, at) => <span key={at} className="calm-place"><label><span>{ordinal(at + 1)}</span>
      <input {...(plus ? { type: 'text' } : { type: 'number', min: 0 })} inputMode="numeric" aria-label={f('place', { ordinal: ordinal(at + 1) })} value={plus ? `+${toPoints(amount)}` : toPoints(amount)} onChange={event => { const text = event.currentTarget.value.replace(/[^\d.]/g, ''); onChange({ kind: 'list', pointsMilli: list.map((entry, position) => position === at ? toMilli(Number(text) || 0) : entry) }); }} /></label>
      {list.length > 1 && <button type="button" className="calm-place-remove" aria-label={f('removePlace', { ordinal: ordinal(at + 1) })} title={f('removePlace', { ordinal: ordinal(at + 1) })} onClick={() => onChange({ kind: 'list', pointsMilli: list.filter((_, position) => position !== at) })}><Icon name="x" size={12} /></button>}</span>)}
      {list.length < 12 && <button type="button" className="calm-place-add ui-press" aria-label={f('addPlace')} title={f('addPlace')} onClick={() => onChange({ kind: 'list', pointsMilli: [...list, '0'] })}><Icon name="plus" size={18} /></button>}</div>
      : value.kind === 'split' && <><div className="calm-pair"><NumberBox label={f('total')} value={toPoints(value.totalMilli)} min={0} max={MOST} onChange={points => onChange({ ...value, totalMilli: toMilli(points) })} />
        <NumberBox label={f('numberPlaces')} value={value.places} min={1} max={12} onChange={places => onChange({ ...value, places })} /></div>
        <ChoiceRows titled label={f('howSplit')} value={value.curve} choices={[{ value: 'even', label: f('even'), hint: f('evenHint') }, { value: 'steep', label: f('steep'), hint: f('steepHint') }, { value: 'equal', label: f('equal') }]} onChange={curve => onChange({ ...value, curve })} />
        <p className="calm-note" aria-live="polite">{now.map((amount, at) => f('previewPlace', { ordinal: ordinal(at + 1), points: toPoints(amount) })).join(' · ')}</p></>}
    {!bare && <SwitchLine label={t('shareTotal')} hint={t('shareTotalHint')} on={value.kind === 'split'} onChange={on => onChange(on ? { kind: 'split', totalMilli: String(now.reduce((sum, entry) => sum + Number(entry), 0)), places: now.length, curve: 'even' }
      : { kind: 'list', pointsMilli: now.length ? now : fallback ?? ['10000'] })} />}
  </div>;
}
/** What extra for the first places starts with. */
export const extraStart = (): Places => ({ kind: 'list', pointsMilli: ['5000', '3000', '1000'] });
/** Extra points for the first places, off until asked for. */
export function ExtraPlaces({ label, value, onChange }: { label: string; value: Places | undefined; onChange: (next: Places | undefined) => void }) {
  return <><SwitchLine label={label} on={Boolean(value)} onChange={on => onChange(on ? extraStart() : undefined)} />{value && <PlaceBoxes plus value={value} onChange={onChange} />}</>;
}

/** The usual amounts for one thing, and any other. */
export function PointChips({ label, value, onChange, presets = [5, 10, 20], hidden = false }: { label: string; value: number; onChange: (value: number) => void; presets?: readonly number[]; hidden?: boolean }) {
  return <NumberChips titled={!hidden} label={label} value={value} presets={presets} max={MOST} onChange={next => onChange(next ?? 0)} />;
}

// ---------- judging: the three ways the host gives points ----------
export type Judging = 'places' | 'criteria' | 'player';
export const judged = (stage: Stage) => stage.kind === 'challenge' ? { max: stage['maxAwardMilli'], places: stage['places'] as Places | undefined } : { max: scoringOf(stage).maxAwardMilli, places: scoringOf(stage).places };
export const judgingOf = (stage: Stage): Judging => stage['criteria'] ? 'criteria' : judged(stage).places ? 'places' : 'player';
export const setPlaces = (stage: Stage, places: Places | undefined): Stage => stage.kind === 'challenge' ? withPlaces(stage, places) : { ...stage, scoring: withPlaces(scoringOf(stage), places) };
export function withJudging(stage: Stage, way: Judging): Stage {
  if (way === judgingOf(stage)) return stage; const { criteria: _criteria, ...rest } = stage; const plain = setPlaces(rest as Stage, undefined);
  return way === 'player' ? plain : way === 'places' ? setPlaces(plain, { kind: 'list', pointsMilli: ['10000', '6000', '3000'] }) : { ...plain, criteria: [{ key: 'c1', name: f('criterionExample'), awardMilli: '5000' }] };
}
export function JudgingRows({ stage, edit, label = t('judging'), titled = false, hints }: Pick<SettingContext, 'stage' | 'edit'> & { label?: string; titled?: boolean; /** What each way is, in a few words (the steps). */ hints?: Record<Judging, string> }) {
  return <ChoiceRows titled={titled} label={label} value={judgingOf(stage)} choices={[{ value: 'places', label: t('judgePlaces'), icon: 'list-ordered', hint: hints?.places }, { value: 'criteria', label: t('judgeCategories'), icon: 'tag', hint: hints?.criteria }, { value: 'player', label: t('judgePlayer'), icon: 'star', hint: hints?.player }]}
    onChange={way => edit(current => withJudging(current, way), 'judging')} />;
}
const freshKey = (criteria: readonly JudgingCriterion[]) => { let index = criteria.length + 1; while (criteria.some(entry => entry.key === `c${index}`)) index += 1; return `c${index}`; };
/** What the host's points are, for the way chosen under Judging. */
export function JudgedPoints({ stage, edit, titled = true, addShown = false }: Pick<SettingContext, 'stage' | 'edit'> & { titled?: boolean; addShown?: boolean }) {
  const way = judgingOf(stage); const { max, places } = judged(stage); const criteria = (stage['criteria'] as JudgingCriterion[] | undefined) ?? [];
  const setCriteria = (next: JudgingCriterion[], field = 'criteria') => edit(current => ({ ...current, criteria: next }), field);
  const most = <PointChips label={t('mostPlayer')} value={toPoints(max)} onChange={value => edit(current => current.kind === 'challenge' ? { ...current, maxAwardMilli: toMilli(value) } : { ...current, scoring: { ...scoringOf(current), maxAwardMilli: toMilli(value) } }, 'points')} />;
  if (way === 'criteria') return <RowList label={t('youJudgeOn')} titled={titled} max={MAX_CRITERIA} min={1} maxLength={40} rows={criteria.map((entry, at) => ({ key: entry.key, value: entry.name, placeholder: f('criterionName', { number: at + 1 }),
    after: <input className="calm-input calm-amount" type="number" inputMode="numeric" min={0} aria-label={f('criterionPointsFor', { name: entry.name || String(at + 1) })} value={toPoints(entry.awardMilli)}
      onChange={event => { const text = event.currentTarget.value; setCriteria(criteria.map(other => other.key === entry.key ? { ...other, awardMilli: toMilli(Number(text) || 0) } : other), `criterion-${entry.key}-points`); }} /> }))}
    words={{ field: number => f('criterionName', { number }), remove: number => f('removeCriterion', { name: criteria[number - 1]?.name || String(number) }), add: f('addCriterion'), addShown }}
    onType={(key, name) => setCriteria(criteria.map(entry => entry.key === key ? { ...entry, name } : entry), `criterion-${key}`)} onRemove={key => setCriteria(criteria.filter(entry => entry.key !== key))}
    onAdd={() => setCriteria([...criteria, { key: freshKey(criteria), name: f('criterionName', { number: criteria.length + 1 }), awardMilli: '5000' }])} />;
  if (way === 'places') return <><Field group label={f('eachPlace')}><PlaceBoxes value={places!} onChange={next => edit(current => setPlaces(current, next), 'places')} /></Field>{most}</>;
  return most;
}
export const judgingName = (stage: Stage) => t(({ places: 'judgePlaces', criteria: 'judgeCategories', player: 'judgePlayer' } as const)[judgingOf(stage)]);

// ---------- the Points line of every kind ----------
/** Right or no right answer, the points for it, and extra for the first ones. */
function RightPoints({ stage, edit, label, extra, kinds, none }: Pick<SettingContext, 'stage' | 'edit'> & { label: string; extra?: string; kinds?: { off: string; hint: string }; none?: () => Scoring }) {
  const scoring = scoringOf(stage); const on = scoring.kind !== 'none' && Boolean(scoring.kind);
  return <>
    {on && <><PointChips label={label} value={toPoints(scoring.awardMilli)} onChange={value => edit(current => ({ ...current, scoring: { ...scoringOf(current), awardMilli: toMilli(value) } }), 'points')} />
      {extra && <ExtraPlaces label={extra} value={scoring.places} onChange={places => edit(current => ({ ...current, scoring: withPlaces(scoringOf(current), places) }), 'places')} />}</>}
    {/* No right answer at all: under it, as the boards leave it out. */}
    {kinds && <SwitchLine label={kinds.off} hint={kinds.hint} on={!on} onChange={off => edit(current => ({ ...current, scoring: off ? { kind: 'none' } : none!() }), 'scoring')} />}</>;
}
function VotePoints({ stage, edit }: Pick<SettingContext, 'stage' | 'edit'>) {
  return <><PointChips label={t('everyVote')} presets={[1, 5, 10]} value={toPoints(stage['awardPerVoteMilli'])} onChange={value => edit(current => ({ ...current, awardPerVoteMilli: toMilli(value) }), 'points')} />
    <ExtraPlaces label={t('extraVotes')} value={stage['places'] as Places | undefined} onChange={places => edit(current => withPlaces(current, places), 'places')} /></>;
}
/** The points of a guess, and the other side's: the writer who fooled somebody, the player others knew. */
function GuessPoints({ stage, edit, other }: Pick<SettingContext, 'stage' | 'edit'> & { other?: { field: 'foolMilli' | 'knownMilli'; label: string } }) {
  const hint = useTexts('editor-inspector');
  return <><PointChips label={t('rightAnswer')} value={toPoints(stage['awardMilli'])} onChange={value => edit(current => ({ ...current, awardMilli: toMilli(value) }), 'points')} />
    {other && <PointChips label={other.label} presets={[0, 2, 5]} value={toPoints(stage[other.field])} onChange={value => edit(current => ({ ...current, [other.field]: toMilli(value) }), other.field)} />}
    <p className="calm-note">{hint(stage.kind === 'whowrote' ? 'whoWrotePointsHint' : stage.kind === 'aboutplayer' ? 'aboutPointsHint' : 'likelyPointsHint')}</p></>;
}
export function DuelPoints({ stage, edit }: Pick<SettingContext, 'stage' | 'edit'>) {
  const pool = useTexts('hosted-pool'); const isPool = (stage['contest'] as { game?: string } | undefined)?.game === 'eight-ball'; const teams = stage['pick'] === 'teams'; const places = PlacesSchema.safeParse(stage['places']).data ?? { kind: 'list' as const, pointsMilli: ['10000'] };
  const bet = !(isPool && teams) && <PointChips label={isPool ? pool('pickAward') : t('rightBet')} presets={[1, 5, 10]} value={toPoints(stage['betMilli'])} onChange={value => edit(current => ({ ...current, betMilli: toMilli(value) }), 'bet')} />;
  if (isPool) return <><PointChips label={pool(teams ? 'teamAward' : 'winnerAward')} value={toPoints(placePoints(places)[0] ?? '10000')} onChange={value => edit(current => ({ ...current, places: { kind: 'list', pointsMilli: [toMilli(value)] } }), 'places')} />{bet}</>;
  return <><Field group label={t('duelPlaces')}><PlaceBoxes value={places} onChange={next => edit(current => ({ ...current, places: next }), 'places')} /></Field>{bet}</>;
}

const list = (places: number[]) => places.slice(0, 3).join(', ') + (places.length > 3 ? '…' : '');
const points = (value: string, body: React.ReactNode) => ({ icon: 'star' as const, name: t('points'), value, body });
/** The Points line: what it says now, and its fields. */
export const pointsSetting: SettingMaker = context => {
  const { stage, edit, kind } = context; const scoring = scoringOf(stage); const extra = placesNow(kind === 'vote' ? stage['places'] : scoring.places); const award = toPoints(scoring.awardMilli);
  const parts = { stage, edit }; const none = (scoring.kind ?? 'none') === 'none';
  switch (kind) {
    case 'quiz': return points(none ? t('noPoints') : extra ? t('fastest', { points: award, extra: extra[0] ?? 0 }) : String(award), <RightPoints {...parts} label={t('rightAnswer')} extra={t('extraFastest')} kinds={{ off: t('noRight'), hint: t('noRightHint') }}
      none={() => ({ kind: 'correct-choice', correctChoiceKey: (stage['input'] as { options: { key: string }[] }).options[0]!.key, awardMilli: '10000' })} />);
    case 'order': return points(extra ? t('fastest', { points: award, extra: extra[0] ?? 0 }) : String(award), <RightPoints {...parts} label={t('rightOrder')} extra={t('extraFastest')} />);
    case 'number': return points(none ? t('noPoints') : t('closest', { points: award }), <RightPoints {...parts} label={t('closestGuess')} kinds={{ off: t('noRight'), hint: translate('editor-inspector', 'estimateHint') }}
      none={() => ({ kind: 'closest-number', answer: (stage['input'] as { min: number }).min, awardMilli: '10000' })} />);
    case 'vote': return points(t(extra ? 'perVoteExtra' : 'perVote', { points: toPoints(stage['awardPerVoteMilli']), extra: extra?.[0] ?? 0 }), <VotePoints {...parts} />);
    case 'whowrote': return points(t('fooling', { points: toPoints(stage['awardMilli']), other: toPoints(stage['foolMilli']) }), <GuessPoints {...parts} other={{ field: 'foolMilli', label: t('forFooling') }} />);
    case 'aboutplayer': return points(t('known', { points: toPoints(stage['awardMilli']), other: toPoints(stage['knownMilli']) }), <GuessPoints {...parts} other={{ field: 'knownMilli', label: t('forKnown') }} />);
    case 'mostlikely': return points(String(toPoints(stage['awardMilli'])), <GuessPoints {...parts} />);
    case 'duel': { const won = placesNow(stage['places']) ?? [10]; const teams = stage['pick'] === 'teams'; return points(teams ? list(won) : t('bet', { points: list(won), other: toPoints(stage['betMilli']) }), <DuelPoints {...parts} />); }
    default: return null;
  }
};
/** Extra for the closest guesses (behind More: the closest already gets the most). */
export const closestPlaces: SettingMaker = ({ stage, edit }) => { const scoring = scoringOf(stage); if (scoring.kind !== 'closest-number') return null; const now = placesNow(scoring.places);
  return { icon: 'medal', name: t('extraClosest'), value: now ? `+${list(now)}` : t('none'), body: <ExtraPlaces label={t('extraClosest')} value={scoring.places} onChange={places => edit(current => ({ ...current, scoring: withPlaces(scoringOf(current), places) }), 'places')} /> }; };
/** What stands open on a challenge: the points of the way it is judged. */
export const challengePoints: SettingMaker = ({ stage, edit }) => ({ icon: 'star', name: t('points'), value: '', body: <JudgedPoints stage={stage} edit={edit} /> });
export const judgingSetting: SettingMaker = ({ stage, edit, kind }) => kind !== 'challenge' && scoringOf(stage).kind !== 'judged' ? null : { icon: 'trophy', name: t('judging'), value: judgingName(stage), body: <JudgingRows stage={stage} edit={edit} /> };
