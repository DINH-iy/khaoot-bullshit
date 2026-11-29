import { useTexts } from '../../../i18n/texts.js';
import { GRAPH_TEXTS } from '../../../minigames/draw-the-graph/graph.text.js';
import type { GraphImport } from './graph-data-import.js';
import { GRAPH_EDITOR_TEXTS } from './graph-editor.text.js';

export function SavedGraphSelect({ entries, onPick }: { entries: readonly GraphImport[]; onPick: (entry: GraphImport) => void }) {
  const t = useTexts(GRAPH_EDITOR_TEXTS);
  const graph = useTexts(GRAPH_TEXTS);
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
