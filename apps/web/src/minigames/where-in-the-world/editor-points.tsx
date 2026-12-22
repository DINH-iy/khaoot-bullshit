import { GEO_FULL_POINTS_MILLI, MINIGAMES, minigameScoring, type MinigameScoring } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { Segmented } from '../../editor/controls/segmented.js';
import { StepperRow } from '../../ui/stepper-row.js';
import { SwitchRow } from '../../ui/switch-row.js';

const points = (milli: string) => Math.round(Number(milli) / 1000);
const milli = (value: number) => String(Math.max(0, Math.round(value)) * 1000);
/** The bars of board 09: spot on, a third of the halving distance, the distance, twice it and 3⅓ times it. */
const BAR_SHARES = [0, 1 / 3, 1, 2, 10 / 3];

/**
 * Where in the world?'s points (page 46, board 09): By distance (the full points spot on, halved every so many km, with
 * the chart of what a pin earns), Close enough: full points, Faster scores more; or the older Close enough / Sliding scale.
 */
export function GeoPointsFields({ scoring: stored, onScoring, places, split, onSplit }: { scoring: unknown; onScoring: (next: MinigameScoring) => void;
  /** How many places the scene plays; with more than one, the points are for each place or a total split evenly. */ places: number; split: boolean; onSplit: (split: boolean) => void }) {
  const g = useTexts('where-in-the-world');
  const closeness = MINIGAMES['where-in-the-world'].closeness!;
  const scoring = minigameScoring('where-in-the-world', stored) ?? { kind: 'halve' as const, distance: closeness.halve!, pointsMilli: GEO_FULL_POINTS_MILLI };
  const top = points(scoring.pointsMilli);
  const choose = (kind: string) => onScoring(kind === 'halve' ? { kind, distance: closeness.halve!, pointsMilli: scoring.pointsMilli }
    : { kind: kind as 'within' | 'scale', distance: closeness[kind as 'within' | 'scale'], pointsMilli: scoring.pointsMilli });
  const km = (value: number) => value.toLocaleString('en');
  const summary = scoring.kind === 'halve' ? g('ptSummaryHalve', { points: km(top), km: km(scoring.distance) })
    : g(scoring.kind === 'within' ? 'ptSummaryWithin' : 'ptSummaryScale', { points: km(top), km: km(scoring.distance) });
  const bars = scoring.kind === 'halve' ? BAR_SHARES.map(share => {
    const off = share * scoring.distance;
    const value = scoring.full !== undefined && off <= scoring.full ? top : Math.round(top * 0.5 ** (off / scoring.distance));
    return { off, value };
  }) : [];
  return <div className="geo-points">
    <p className="geo-points-summary">{summary}</p>
    {places > 1 && <Segmented label={g('ptOverPlaces')} value={split ? 'split' : 'each'} onChange={value => onSplit(value === 'split')}
      choices={[{ value: 'each', label: g('ptEachPlace') }, { value: 'split', label: g('ptSplit') }]} />}
    {places > 1 && split && <p className="hint">{g('ptSplitHint', { points: km(Math.floor(top / places)), count: places })}</p>}
    <Segmented cards label={g('ptHow')} value={scoring.kind} onChange={choose} choices={[
      { value: 'halve', label: g('ptByDistance') }, { value: 'within', label: g('ptWithin') }, { value: 'scale', label: g('ptScale') }]} />
    <StepperRow label={g('ptSpotOn')} min={1} max={100_000} step={100} value={top} onChange={value => onScoring({ ...scoring, pointsMilli: milli(value), ...(scoring.kind === 'halve' && scoring.quickMilli ? { quickMilli: milli(value / 5) } : {}) })} />
    <StepperRow label={g(scoring.kind === 'halve' ? 'ptHalves' : scoring.kind === 'within' ? 'ptWithinKm' : 'ptScaleKm')} unit="km" min={1} max={closeness.max}
      step={scoring.distance >= 500 ? 100 : scoring.distance >= 50 ? 10 : 1} value={scoring.distance} onChange={distance => onScoring({ ...scoring, distance: Math.round(distance) })} />
    {scoring.kind === 'halve' && <>
      <div className="geo-points-bars" role="img" aria-label={g('ptChart', { list: bars.map(bar => `${km(Math.round(bar.off))} km: ${bar.value}`).join(', ') })}>
        {bars.map((bar, index) => <span key={index}><b>{bar.value}</b><i style={{ height: `${Math.max(3, 48 * bar.value / Math.max(1, top))}px` }} />
          <small>{index === 0 ? g('ptSpot') : index === 1 ? `${km(Math.round(bar.off))} km` : km(Math.round(bar.off))}</small></span>)}
      </div>
      <StepperRow label={g('ptFull')} unit="km" min={0} max={closeness.max} step={5} value={scoring.full ?? 0}
        onChange={value => { const { full: _full, ...rest } = scoring; onScoring(value > 0 ? { ...rest, full: Math.round(value) } : rest); }} />
      <SwitchRow label={g('ptQuick')} hint={g('ptQuickHint', { points: km(Math.round(top / 5)) })} on={scoring.quickMilli !== undefined}
        onChange={on => { const { quickMilli: _quick, ...rest } = scoring; onScoring(on ? { ...rest, quickMilli: milli(top / 5) } : rest); }} />
    </>}
  </div>;
}
