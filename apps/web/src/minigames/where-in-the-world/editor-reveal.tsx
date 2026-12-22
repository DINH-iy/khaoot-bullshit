import type { MinigameSettings } from '@party/contracts';
import './editor-places.css';
import { useTexts } from '../../i18n/texts.js';
import { Segmented } from '../../editor/controls/segmented.js';
import { SwitchRow } from '../../ui/switch-row.js';
import type { Stage } from '../../editor/model.js';

type Reveal = NonNullable<MinigameSettings<'where-in-the-world'>['reveal']>;

/**
 * The map's reveal (page 46, board 03): everyone's pins dropping in, the lines to the answer, the flight to the closest
 * three, and how fast it goes. All on by default; only what differs is kept.
 */
export function GeoRevealFields({ stage, edit, readOnly }: { stage: Stage; edit: (change: (current: Stage) => Stage, field?: string) => void; readOnly: boolean }) {
  const g = useTexts('where-in-the-world');
  const settings = stage['settings'] as MinigameSettings<'where-in-the-world'> | undefined;
  if (!settings) return null;
  const reveal: Reveal = settings.reveal ?? {};
  const set = (change: Partial<Reveal>, field: string) => edit(current => {
    const next: Reveal = { ...reveal, ...change };
    for (const key of ['pins', 'lines', 'fly'] as const) if (next[key] !== false) delete next[key];
    if (next.speed === 'normal') delete next.speed;
    const { reveal: _old, ...rest } = current['settings'] as MinigameSettings<'where-in-the-world'>;
    return { ...current, settings: Object.keys(next).length ? { ...rest, reveal: next } : rest };
  }, field);
  return <div className="geo-reveal-fields">
    <p className="field-title">{g('rvTitle')}</p>
    <SwitchRow label={g('rvPins')} hint={g('rvPinsHint')} disabled={readOnly} on={reveal.pins !== false} onChange={on => set({ pins: on }, 'reveal-pins')} />
    <SwitchRow label={g('rvLines')} hint={g('rvLinesHint')} disabled={readOnly} on={reveal.lines !== false} onChange={on => set({ lines: on }, 'reveal-lines')} />
    <SwitchRow label={g('rvFly')} hint={g('rvFlyHint')} disabled={readOnly} on={reveal.fly !== false} onChange={on => set({ fly: on }, 'reveal-fly')} />
    <Segmented label={g('rvSpeed')} value={reveal.speed ?? 'normal'} onChange={speed => set({ speed }, 'reveal-speed')}
      choices={[{ value: 'slow', label: g('rvSlow') }, { value: 'normal', label: g('rvNormal') }, { value: 'fast', label: g('rvFast') }]} />
  </div>;
}
