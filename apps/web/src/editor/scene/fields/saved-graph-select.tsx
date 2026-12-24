import { useTexts } from '../../../i18n/texts.js';
import { Dropdown } from '../../../ui/dropdown.js';
import type { GraphImport } from './graph-data-import.js';

export function SavedGraphSelect({ entries, onPick }: { entries: readonly GraphImport[]; onPick: (entry: GraphImport) => void }) {
  const t = useTexts('graph-authoring');
  const graph = useTexts('draw-the-graph');
  if (!entries.length) return null;
  return <label className="configuration-graph-source">{t('fromLibrary')}
    <Dropdown value="" placeholder={t('fromLibrary')} onChange={value => {
      const entry = entries[Number(value)];
      if (entry) onPick(entry);
    }} options={entries.map((entry, index) => ({ value: String(index), label: entry.question || entry.graph.yLabel || graph('trendQuestion') }))} />
  </label>;
}
