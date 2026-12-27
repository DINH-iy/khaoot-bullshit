import { useEffect, useState } from 'react';
import { MAX_ABOUT_OPTIONS, MAX_ANSWER_SOURCES, MAX_LIKELY_STATEMENTS, MediaLibrarySchema, type LibraryItem } from '@party/contracts';
import { roomApi } from '../../../room/api.js';
import { Icon } from '../../controls/icons.js';
import { MediaLibraryDialog } from './media-library.js';
import { translate, type TextKeyOf } from '../../../i18n/texts.js';
import { Segmented } from '../../controls/segmented.js';
import { isShowable, isTypedRound, isVotable, type Definition, type Stage } from '../../model.js';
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

/**
 * A Who wrote this? scene's settings: the writing, upload and drawing rounds whose answers are guessed (rounds without
 * points; one that a vote or another Who wrote this? uses is not offered), and the answers given before the game,
 * which the host uploads in the room.
 */
export function WhoWroteFields({ definition, nodeKey, stage, edit }: { definition: Definition; nodeKey: string; stage: Stage; edit: (change: (current: Stage) => Stage, field?: string) => void }) {
  const sources = (stage['sources'] as Source[] | undefined) ?? [];
  const has = (source: Source) => sources.some(entry => entry.nodeKey === source.nodeKey && entry.stageKey === source.stageKey);
  const id = (source: Source) => `${source.nodeKey}/${source.stageKey}`;
  // Rounds a vote or another Who wrote this? already uses: their names wait for that scene.
  // (also a quiz about a player). A quiz about a player asks about writing rounds only, and also sets its options a card.
  const quiz = stage.kind === 'aboutplayer';
  const held = new Set(definition.nodes.flatMap(node => node.key === nodeKey ? [] : node.stages.flatMap(part => part.kind === 'vote' ? [part['source'] as Source]
    : part.kind === 'whowrote' || part.kind === 'aboutplayer' ? (part['sources'] as Source[] | undefined) ?? [] : [])).map(id));
  const rounds = definition.nodes.flatMap(node => node.stages.filter(quiz ? isTypedRound : isVotable).map(part => ({ nodeKey: node.key, stageKey: part.key,
    label: `${sceneName(definition, node.key)}${node.stages.length > 1 ? t('answersPart', { number: node.stages.indexOf(part) + 1 }) : ''}` }))).filter(round => !held.has(id(round)));
  const toggle = (source: Source, on: boolean) => edit(current => ({ ...current, sources: on ? [...sources, { nodeKey: source.nodeKey, stageKey: source.stageKey }]
    : sources.filter(entry => entry.nodeKey !== source.nodeKey || entry.stageKey !== source.stageKey) }), 'sources');
  const before = stage['beforeGame'] === true;
  return <><fieldset className="answers-sources"><legend>{t(quiz ? 'aboutFrom' : 'whoWroteFrom')}</legend>
    <div className="ed-checks">{rounds.map(round => <label key={id(round)} className="choice">
      <input type="checkbox" checked={has(round)} disabled={!has(round) && sources.length >= MAX_ANSWER_SOURCES} onChange={event => toggle(round, event.target.checked)} />{round.label}</label>)}
      <label className="choice"><input type="checkbox" checked={before} onChange={event => edit(current => { const next: Stage = { ...current };
        if (event.target.checked) next['beforeGame'] = true; else { delete next['beforeGame']; delete next['answersFile']; } return next; }, 'beforeGame')} />{t('whoWroteBefore')}</label></div>
    {!rounds.length && <p className="hint">{t(quiz ? 'aboutNoRounds' : 'whoWroteNoRounds')}</p>}
    <p className="hint">{before ? t('whoWroteBeforeHint') : t(quiz ? 'aboutFromHint' : 'whoWroteFromHint')}</p>
    {before && <AnswersSheetField id={stage['answersFile'] as string | undefined}
      change={next => edit(current => { const changed: Stage = { ...current }; if (next) changed['answersFile'] = next; else delete changed['answersFile']; return changed; }, 'answersFile')} />}</fieldset>
    {quiz && <label className="ed-inline">{t('aboutChoices')}<input type="number" min={2} max={MAX_ABOUT_OPTIONS} value={Number(stage['choices'] ?? 4)}
      onChange={event => { const value = Math.round(Number(event.target.value)); if (value >= 2 && value <= MAX_ABOUT_OPTIONS) edit(current => ({ ...current, choices: value }), 'choices'); }} /></label>}</>;
}

/**
 * The library spreadsheet of answers a Who wrote this? scene comes with (board-less: a row under the sources): its name
 * and count, Choose (the media library, spreadsheets of answers only; upload one there) and Remove. Rooms start with it.
 */
export function AnswersSheetField({ id, change }: { id: string | undefined; change: (id: string | undefined) => void }) {
  const [item, setItem] = useState<LibraryItem | null>(); const [choosing, setChoosing] = useState(false);
  useEffect(() => {
    if (!id) { setItem(undefined); return; }
    let live = true;
    void roomApi('/api/host/media').then(data => { if (live) setItem(MediaLibrarySchema.parse(data).items.find(entry => entry.id === id) ?? null); }).catch(() => { if (live) setItem(null); });
    return () => { live = false; };
  }, [id]);
  return <div className="answers-sheet">
    <span className="answers-sheet-label">{t('whoWroteSheet')}</span>
    <span className="answers-sheet-name">{!id ? t('whoWroteSheetNone') : item === undefined ? '…' : item ? `${item.name} · ${t('whoWroteSheetCount', { count: item.answers ?? 0 })}` : t('whoWroteSheetGone')}</span>
    <div className="answers-sheet-actions">
      <button type="button" onClick={() => setChoosing(true)}><Icon name="grid-3x3" size={15} />{id ? t('whoWroteSheetChange') : t('whoWroteSheetChoose')}</button>
      {id && <button type="button" className="danger" aria-label={t('whoWroteSheetRemove')} title={t('whoWroteSheetRemove')} onClick={() => change(undefined)}><Icon name="trash-2" size={15} /></button>}
    </div>
    <p className="hint">{t('whoWroteSheetHint')}</p>
    {choosing && <MediaLibraryDialog current={id} only="sheet" title={t('whoWroteSheetPick')} onPick={picked => { change(picked.id); setItem(picked); setChoosing(false); }} onClose={() => setChoosing(false)} />}
  </div>;
}

/**
 * Most likely to…: the statements (one per line; each a card, in this order) and the writing rounds where players
 * write more (added after them, shuffled), and whether every card is shuffled.
 */
export function MostLikelyFields({ definition, nodeKey, stage, edit }: { definition: Definition; nodeKey: string; stage: Stage; edit: (change: (current: Stage) => Stage, field?: string) => void }) {
  const statements = (stage['statements'] as string[] | undefined) ?? [];
  const [draft, setDraft] = useState(statements.join('\n'));
  useEffect(() => { if (draft.split('\n').map(line => line.trim()).filter(Boolean).join('\n') !== statements.join('\n')) setDraft(statements.join('\n')); }, [statements.join('\n')]); // eslint-disable-line react-hooks/exhaustive-deps
  const sources = (stage['sources'] as Source[] | undefined) ?? [];
  const id = (source: Source) => `${source.nodeKey}/${source.stageKey}`;
  const has = (source: Source) => sources.some(entry => id(entry) === id(source));
  const rounds = definition.nodes.flatMap(node => node.key === nodeKey ? [] : node.stages.filter(isTypedRound).map(part => ({ nodeKey: node.key, stageKey: part.key,
    label: `${sceneName(definition, node.key)}${node.stages.length > 1 ? t('answersPart', { number: node.stages.indexOf(part) + 1 }) : ''}` })));
  const save = (text: string) => edit(current => ({ ...current, statements: text.split('\n').map(line => line.trim().slice(0, 200)).filter(Boolean).slice(0, MAX_LIKELY_STATEMENTS) }), 'statements');
  return <fieldset className="answers-sources"><legend>{t('likelyStatements')}</legend>
    <textarea rows={6} value={draft} aria-label={t('likelyStatements')} placeholder={t('likelyPlaceholder')} onChange={event => { setDraft(event.target.value); save(event.target.value); }} />
    <p className="hint">{t('likelyHint', { count: statements.length, max: MAX_LIKELY_STATEMENTS })}</p>
    {rounds.length > 0 && <><p className="hint">{t('likelyFrom')}</p><div className="ed-checks">{rounds.map(round => <label key={id(round)} className="choice">
      <input type="checkbox" checked={has(round)} disabled={!has(round) && sources.length >= MAX_ANSWER_SOURCES}
        onChange={event => edit(current => ({ ...current, sources: event.target.checked ? [...sources, { nodeKey: round.nodeKey, stageKey: round.stageKey }] : sources.filter(entry => id(entry) !== id(round)) }), 'sources')} />{round.label}</label>)}</div></>}
    <label className="choice"><input type="checkbox" checked={stage['shuffle'] === true}
      onChange={event => edit(current => { const next: Stage = { ...current }; if (event.target.checked) next['shuffle'] = true; else delete next['shuffle']; return next; }, 'shuffle')} />{t('likelyShuffle')}</label>
  </fieldset>;
}
