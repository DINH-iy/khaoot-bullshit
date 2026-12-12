import { MAX_ANSWER_SOURCES } from '@party/contracts';
import { translate, type TextKeyOf } from '../../../i18n/texts.js';
import { Segmented } from '../../controls/segmented.js';
import { isShowable, type Definition, type Stage } from '../../model.js';
import { sceneName } from '../inspector.js';
const t = (key: TextKeyOf<'editor-fields'>, values?: Record<string, string | number>) => translate('editor-fields', key, values);

type Source = { nodeKey: string; stageKey: string };

/**
 * A Show answers scene's settings: the rounds it shows (any writing, upload, drawing or quiz round; on a branching
 * game, one not played adds nothing), one card at a time or all at once, and whether names show.
 */
export function AnswersFields({ definition, stage, edit }: { definition: Definition; stage: Stage; edit: (change: (current: Stage) => Stage, field?: string) => void }) {
  const sources = (stage['sources'] as Source[] | undefined) ?? [];
  const has = (source: Source) => sources.some(entry => entry.nodeKey === source.nodeKey && entry.stageKey === source.stageKey);
  const rounds = definition.nodes.flatMap(node => node.stages.filter(isShowable).map(part => ({ nodeKey: node.key, stageKey: part.key,
    label: `${sceneName(definition, node.key)}${node.stages.length > 1 ? t('answersPart', { number: node.stages.indexOf(part) + 1 }) : ''}` })));
  const toggle = (source: Source, on: boolean) => edit(current => ({ ...current, sources: on ? [...sources, { nodeKey: source.nodeKey, stageKey: source.stageKey }]
    : sources.filter(entry => entry.nodeKey !== source.nodeKey || entry.stageKey !== source.stageKey) }), 'sources');
  return <>
    <fieldset className="answers-sources"><legend>{t('answersFrom')}</legend>
      {rounds.length ? <div className="ed-checks">{rounds.map(round => <label key={`${round.nodeKey}/${round.stageKey}`} className="choice">
        <input type="checkbox" checked={has(round)} disabled={!has(round) && sources.length >= MAX_ANSWER_SOURCES} onChange={event => toggle(round, event.target.checked)} />{round.label}</label>)}</div>
        : <p className="hint">{t('answersNoRounds')}</p>}
      <p className="hint">{t('answersFromHint')}</p></fieldset>
    <Segmented label={t('answersLayout')} value={String(stage['layout'] ?? 'one')} onChange={layout => edit(current => ({ ...current, layout }), 'layout')}
      choices={[{ value: 'one', label: t('answersOne') }, { value: 'all', label: t('answersAll') }]} />
    <Segmented label={t('answersNames')} stacked value={String(stage['names'] ?? 'host')} onChange={names => edit(current => ({ ...current, names }), 'names')}
      choices={[{ value: 'host', label: t('answersNamesHost'), hint: t('answersNamesHostHint') }, { value: 'shown', label: t('answersNamesShown') }, { value: 'hidden', label: t('answersNamesHidden') }]} />
  </>;
}
