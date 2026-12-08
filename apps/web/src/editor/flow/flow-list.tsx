import type { DefinitionIssue } from '@party/contracts';
import { Icon, sceneIcon } from '../controls/icons.js';
import { cardText, type Definition } from '../model.js';
import { sceneOrder } from '../scene/scene-view.js';
import { translate } from '../../i18n/texts.js';
import { FLOW_TEXTS } from './flow.text.js';

const t = (key: keyof typeof FLOW_TEXTS.en, values?: Record<string, string | number>) => translate(FLOW_TEXTS, key, values);
const DOTS = ['#f59e0b', '#22c55e', '#3b82f6', '#ec4899', '#8b5cf6', '#14b8a6'];
const TINT: Record<string, string> = { info: 'violet', route: 'violet', teams: 'violet', scoreboard: 'violet', minigame: 'green', duel: 'green', wheel: 'green', draw: 'green' };

/**
 * The game as a list on a phone (board FlowPhone): the scenes in play order, each route's scenes indented under its
 * name, a + after every scene to add one there. Tapping a scene opens its sheet. Scenes nothing leads to come last.
 */
export function FlowList({ definition, problems, selected, readOnly, onSelect, onAddAfter }: {
  definition: Definition; problems: Map<string, DefinitionIssue[]>; selected: string[]; readOnly: boolean; onSelect: (key: string) => void; onAddAfter: (key: string) => void;
}) {
  const { rows, loose } = sceneOrder(definition); let route = 0;
  const card = (node: Definition['nodes'][number], depth: number, via: string | null) => {
    const text = cardText(definition, node); const wrong = problems.get(node.key)?.length ?? 0; const name = text.banner || text.title;
    const leads = definition.edges.some(edge => edge.from === node.key); const comes = definition.edges.some(edge => edge.to === node.key);
    return <li key={node.key} style={{ marginLeft: Math.min(depth, 3) * 22 }}>
      {via && <p className="list-route"><span aria-hidden="true" style={{ background: DOTS[route++ % DOTS.length] }} />{text.label}</p>}
      <button type="button" className={`list-card ui-press${selected.includes(node.key) ? ' selected' : ''}`} aria-pressed={selected.includes(node.key)} onClick={() => onSelect(node.key)}>
        <span className={`picker-icon tint-${TINT[text.kind] ?? 'pink'}`} aria-hidden="true"><Icon name={sceneIcon(text.kind, text.input)} size={20} /></span>
        <span className="list-text"><span className="list-kind">{via ? '' : text.label}{definition.startNodeKey === node.key ? <i>{t('startFlag')}</i> : comes && !leads && <i>{t('end')}</i>}</span>
          <strong>{name}</strong><small>{text.line}</small></span>
        {wrong > 0 && <span className="list-problem"><Icon name="triangle-alert" size={13} /><span className="visually-hidden">{t('problemsN', { count: wrong })}</span></span>}
      </button>
      {!readOnly && text.kind !== 'route' && definition.edges.filter(edge => edge.from === node.key).length < 2 && <button type="button" className="list-plus ui-press" aria-label={t('addAfter', { name })} onClick={() => onAddAfter(node.key)}><Icon name="plus" size={14} /></button>}
    </li>;
  };
  return <ol className="flow-list" aria-label={t('gameFlow')}>
    {rows.map(row => card(row.node, row.depth, row.via))}
    {loose.length > 0 && <li className="list-loose"><p>{t('notConnected')}</p></li>}
    {loose.map(node => card(node, 0, null))}
  </ol>;
}
