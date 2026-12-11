import { useTexts } from '../../../i18n/texts.js';
import type { GraphImport } from './graph-data-import.js';

export function SavedGraphSelect({ entries, onPick }: { entries: readonly GraphImport[]; onPick: (entry: GraphImport) => void }) {
  const t = useTexts('graph-authoring');
  const graph = useTexts('draw-the-graph');
  if (!entries.length) return null;
  return <label className="configuration-graph-source">{t('fromLibrary')}
    <select value="" onChange={event => {
      const entry = entries[Number(event.currentTarget.value)];
      if (entry) onPick(entry);
    }}>
      <option value="" disabled>{t('fromLibrary')}</option>
      {entries.map((entry, index) => <option key={index} value={index}>{entry.question || entry.graph.yLabel || graph('trendQuestion')}</option>)}
    </select>
  </label>;
}
