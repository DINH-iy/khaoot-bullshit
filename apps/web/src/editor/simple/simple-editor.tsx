import { useEffect, useMemo, useState } from 'react';
import { MAX_ANSWER_LABEL_LENGTH, MAX_HOST_NOTES_LENGTH, type AnswerOption } from '@party/contracts';
import { Icon } from '../controls/icons.js';
import { ActionMenu } from '../controls/action-menu.js';
import { ConfirmDialog } from '../controls/confirm-dialog.js';
import { Dialog } from '../../ui/dialog.js';
import { useTexts } from '../../i18n/texts.js';
import { cardText, uniqueKey, updateStage, type Definition, type Node, type Stage } from '../model.js';
import type { DraftState } from '../shell/use-draft.js';
import { PHONE, useMatches } from '../shell/bar-model.js';
import { sceneOrder } from '../scene/scene-view.js';
import { ScenePreview } from '../scene/scene-preview.js';
import type { SceneContentTarget } from '../scene/text-edits.js';
import { MediaField } from '../scene/fields/media-field.js';
import { MinigameFields } from '../scene/fields/minigame-fields.js';
import { SceneMusicFields } from '../scene/fields/music-fields.js';
import { setAnswerLabel } from '../scene/answer-edits.js';
import { SIMPLE_TEXTS } from './simple.text.js';
import { MINIGAME_COUNT, TEMPLATES, addPart, lineOf, movePart, partKind, removePart, type Template } from './simple-model.js';
import './simple.css';

const TIMES: Record<'short' | 'long', (number | null)[]> = { short: [10, 20, 30, null], long: [30, 60, 90, null] };
const POINTS = [['less', '5000'], ['normal', '10000'], ['double', '20000']] as const;
let moreOpen = false;

/**
 * The Simple editor (canvas page 34): the same game, with fewer choices. The parts in one list, the scene as the TV
 * shows it, and on the right only what a part needs: its words, its answers, its time. Points, a picture, music and
 * notes are behind "More options"; "Start a room" publishes and opens the room in one go. A part that uses something
 * only the full editor has (routes, several parts in one scene, a duel, a wheel) is shown, not changed.
 */
export function SimpleEditor({ d, gamesHref }: { d: DraftState; gamesHref: string | undefined }) {
  const t = useTexts(SIMPLE_TEXTS); const phone = useMatches(PHONE);
  const definition = d.definition!; const positions = d.positions; const readOnly = d.readOnly;
  // One line of parts when the game is one; a game with routes (made in the full editor) is listed in play order and its order is left alone.
  const line = useMemo(() => lineOf(definition), [definition]);
  const order = useMemo(() => line ?? (() => { const { rows, loose } = sceneOrder(definition); return [...rows.map(row => row.node.key), ...loose.map(node => node.key)]; })(), [definition, line]);
  const [chosen, setChosen] = useState<string>(); const current = definition.nodes.find(node => node.key === chosen) ?? definition.nodes.find(node => node.key === order[0]);
  const [adding, setAdding] = useState(false); const [removing, setRemoving] = useState(false); const [more, setMoreState] = useState(moreOpen); const setMore = (next: boolean) => { moreOpen = next; setMoreState(next); };
  const [mediaOpen, setMediaOpen] = useState(false); const [selectedText, setSelectedText] = useState<SceneContentTarget>('promptStyle'); const [selectedAnswer, setSelectedAnswer] = useState<string>();
  useEffect(() => { setMediaOpen(false); setSelectedText('promptStyle'); setSelectedAnswer(undefined); }, [current?.key]);
  // Undo and redo with the usual keys, as in the full editor.
  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'z' || (event.target as HTMLElement).closest('input, textarea, [contenteditable]')) return;
      event.preventDefault(); if (event.shiftKey) d.redo(); else d.undo();
    };
    window.addEventListener('keydown', keys); return () => window.removeEventListener('keydown', keys);
  }, [d]);
  const problemsOf = (key: string) => d.issues.filter(issue => issue.nodeKey === key).length;
  const title = (node: Node) => { const text = cardText(definition, node); return text.banner || text.title; };
  const pick = (template: Template) => { setAdding(false); if (!line) return; const added = addPart(definition, positions, line, current?.key, template, t); d.change(added.definition, added.positions); setChosen(added.key); };
  const things = d.issues.length === 1 ? t('oneThing') : t('things', { count: d.issues.length });
  const state = d.save === 'saved' ? t('savedItself') : d.save === 'saving' ? t('saving') : t('notSaved');
  const number = current ? order.indexOf(current.key) + 1 : 0;
  return <main className={`simple-editor${phone ? ' on-phone' : ''}`}>
    <header className="simple-bar"><h1 className="visually-hidden">{definition.title}</h1>
      {gamesHref ? <a className="simple-brand" href={gamesHref} aria-label={t('backToGames')} title={t('backToGames')}><span aria-hidden="true" data-mark="p." /></a> : <span className="simple-brand" aria-hidden="true"><span data-mark="p." /></span>}
      <div className="simple-names"><input className="simple-title" aria-label={t('gameName')} value={definition.title} maxLength={160} disabled={readOnly} onChange={event => d.change({ ...definition, title: event.target.value }, undefined, 'title')} />
        <p role="status"><Icon name={d.save === 'saved' ? 'check' : 'circle-dashed'} size={12} />{state}</p></div>
      <button type="button" className="simple-try ui-press" disabled={d.busy || d.issues.length > 0} onClick={() => d.rehearse(null)}><Icon name="play" size={12} />{t('tryIt')}</button>
      <button type="button" className="simple-start ui-press" disabled={d.busy || d.issues.length > 0 || d.save !== 'saved'} title={d.issues.length ? t('startRoomWhy', { count: things }) : undefined} onClick={d.startRoom}>{t('startRoom')}</button>
    </header>
    {d.issues.length > 0 && <p className="simple-why" role="status"><Icon name="triangle-alert" size={14} />{t('startRoomWhy', { count: things })}</p>}
    <nav className="simple-parts" aria-label={t('parts')}>
      <h2>{t('yourGame')} <span>· {order.length === 1 ? t('partsOne') : t('partsMany', { count: order.length })}</span></h2>
      <ol>{order.map((key, index) => { const node = definition.nodes.find(entry => entry.key === key); if (!node) return null; const kind = partKind(node, key === definition.startNodeKey); const wrong = problemsOf(key);
        return <li key={key}><button type="button" className={`simple-part${current?.key === key ? ' current' : ''}`} aria-current={current?.key === key ? 'true' : undefined} onClick={() => setChosen(key)}>
          <span className="simple-number" aria-hidden="true">{index + 1}</span><span className="simple-icon" aria-hidden="true"><Icon name={kind.icon} size={16} /></span>
          <span className="simple-part-text"><span>{title(node)}</span><small>{t(kind.name)}</small></span>
          {wrong > 0 && <span className="simple-wrong" role="img" aria-label={t('needsFix')} />}</button></li>; })}</ol>
      {order.length === 0 && <p className="simple-hint">{t('empty')}</p>}
      {!readOnly && line && <button type="button" className="simple-add ui-press" aria-haspopup="dialog" onClick={() => setAdding(true)}><Icon name="plus" size={15} />{t('addPart')}</button>}
      {!line && <p className="simple-hint">{t('hasRoutes')}</p>}
    </nav>
    <section className="simple-stage" aria-label={t('tvShowsLocked')}>
      {current && <><ScenePreview key={current.key} definition={definition} node={current} index={0} device="sharedScreen" phonePicker={false}
        canvas={phone || !partKind(current).simple ? undefined : { readOnly, selectedText, selectText: setSelectedText, selectedImage: undefined, selectImage: () => {}, selectedAnswer, selectAnswer: setSelectedAnswer, editMedia: () => setMediaOpen(true),
          edit: (update, field) => d.change(updateStage(definition, current.key, 0, update), undefined, `${current.key}:0:${field}`) }} />
        <p className="simple-hint">{t(phone || readOnly || !partKind(current).simple ? 'tvShowsLocked' : 'tvShows')}</p></>}
      {d.notice && <p role="status" className="simple-notice">{d.notice}</p>}
    </section>
    {current && <aside className="simple-panel" aria-labelledby="simple-part-name">
      <div className="simple-panel-head"><Icon name={partKind(current).icon} size={18} /><h2 id="simple-part-name">{t('partN', { kind: t(partKind(current, current.key === definition.startNodeKey).name), number })}</h2>
        {!readOnly && line && <ActionMenu dots label={t('partActions')} actions={[
          ...(line ? [{ label: t('moveUp'), icon: 'arrow-up' as const, disabled: number <= 1, onSelect: () => { const moved = movePart(definition, positions, line, current.key, -1); if (moved) d.change(moved.definition, moved.positions); } },
            { label: t('moveDown'), icon: 'arrow-down' as const, disabled: number >= order.length, onSelect: () => { const moved = movePart(definition, positions, line, current.key, 1); if (moved) d.change(moved.definition, moved.positions); } }] : []),
          ...(line ? [{ label: t('remove'), icon: 'trash-2' as const, danger: true, disabled: order.length <= 1, onSelect: () => setRemoving(true) }] : [])]} />}</div>
      {partKind(current).simple ? <fieldset className="simple-fields" disabled={readOnly}>
        <PartFields definition={definition} node={current} problems={d.issues.filter(issue => issue.nodeKey === current.key).map(issue => issue.message)} onChange={(next, field) => d.change(next, undefined, `${current.key}:0:${field}`)} onPick={setSelectedAnswer} onTry={() => d.rehearse(current.key, true)} />
        <button type="button" className="simple-more ui-press" aria-expanded={more} onClick={() => setMore(!more)}><span><strong>{t('more')}</strong>{' '}<small>{t('moreSub')}</small></span><Icon name="chevron-down" size={16} turn={more ? 180 : 0} /></button>
        {more && <MoreFields definition={definition} node={current} mediaOpen={mediaOpen} setMediaOpen={setMediaOpen} onChange={(next, field) => d.change(next, undefined, `${current.key}:0:${field}`)} />}
      </fieldset> : <p className="simple-locked"><Icon name="lock" size={15} />{t('fullOnly')}</p>}
      <p className="simple-hint">{t('askFull')}</p>
    </aside>}
    {adding && <Dialog title={t('whatNext')} width={764} surface={phone ? 'phone' : 'desktop'} onClose={() => setAdding(false)}>
      <div className="simple-templates">{TEMPLATES.map(template => <button key={template.key} type="button" className="ui-press" onClick={() => pick(template)}>
        <span className="simple-icon" aria-hidden="true"><Icon name={template.icon} size={18} /></span><strong>{t(template.name)}</strong><small>{t(template.description, { count: MINIGAME_COUNT })}</small></button>)}</div>
      <p className="simple-hint">{t('startsFilled')}</p>
    </Dialog>}
    {removing && current && <ConfirmDialog title={t('removeAsk', { title: title(current) })} text={t('removeText')} confirm={t('removeConfirm')} onCancel={() => setRemoving(false)}
      onConfirm={() => { setRemoving(false); if (!line) return; const next = removePart(definition, positions, line, current.key); d.change(next.definition, next.positions); setChosen(undefined); }} />}
  </main>;
}

type Change = (next: Definition, field: string) => void;

/** What a part needs: its words, its answers, its time. */
function PartFields({ definition, node, onChange, onPick, onTry, problems }: { definition: Definition; node: Node; onChange: Change; onPick: (key: string) => void; onTry: () => void; problems: string[] }) {
  const t = useTexts(SIMPLE_TEXTS); const stage = node.stages[0]!;
  const edit = (change: (current: Stage) => Stage, field: string) => onChange(updateStage(definition, node.key, 0, change), field);
  const input = stage['input'] as { kind?: string; options?: AnswerOption[]; items?: { key: string; label: string }[] } | undefined;
  const scoring = stage['scoring'] as { kind?: string; correctChoiceKey?: string; awardMilli?: string } | undefined;
  const quiz = stage.kind === 'collect' && input?.kind === 'choice'; const ordering = stage.kind === 'collect' && input?.kind === 'order';
  const timed = stage.kind === 'collect' || stage.kind === 'vote' || stage.kind === 'challenge';
  const times = TIMES[quiz || ordering ? 'short' : 'long']; const seconds = typeof stage.durationMs === 'number' ? Math.round(stage.durationMs / 1000) : null;
  const setItems = (items: { key: string; label: string }[]) => edit(current => ({ ...current, input: { ...input, items }, scoring: { ...(current['scoring'] as object), kind: 'correct-order', correctOrder: items.map(item => item.key) } }), 'items');
  return <>
    {problems.length > 0 && <ul className="simple-problems" role="alert">{problems.map((message, index) => <li key={index}>{message}</li>)}</ul>}
    {stage.kind === 'minigame' && <MinigameFields part="card" onTry={onTry} definition={definition} node={node} index={0} onChange={(next, group) => onChange(next, group ?? 'game')} />}
    {stage.kind === 'info' && <label className="simple-field">{t('title')}<input value={String(stage.title ?? '')} maxLength={120} onChange={event => edit(current => ({ ...current, title: event.target.value }), 'title')} /></label>}
    <label className="simple-field">{t(quiz ? 'question' : stage.kind === 'info' ? 'text' : stage.kind === 'scoreboard' ? 'heading' : stage.kind === 'minigame' ? 'title' : 'instruction')}
      <textarea rows={2} value={stage.prompt ?? ''} maxLength={2000} onChange={event => edit(current => ({ ...current, prompt: event.target.value }), 'prompt')} /></label>
    {quiz && <div className="simple-answers" role="group" aria-label={t('answers')}><p className="simple-label">{t('answers')} <span>· {t('tapRight')}</span></p>
      {(input.options ?? []).map((option, position) => { const right = scoring?.kind === 'correct-choice' && scoring.correctChoiceKey === option.key;
        return <div key={option.key} className="simple-answer"><span className={`simple-mark mark-${position % 6}`} aria-hidden="true" />
          <input aria-label={t('answerN', { number: position + 1 })} value={option.label} maxLength={MAX_ANSWER_LABEL_LENGTH} onFocus={() => onPick(option.key)}
            onChange={event => { const { value, selectionEnd } = event.currentTarget; edit(current => setAnswerLabel(current, option.key, value, selectionEnd), `option-${option.key}`); }} />
          {scoring?.kind === 'correct-choice' && <button type="button" className="simple-tick ui-press" aria-pressed={right} aria-label={t(right ? 'rightAnswer' : 'makeRight', { answer: option.label || t('answerN', { number: position + 1 }) })}
            onClick={() => edit(current => ({ ...current, scoring: { ...scoring, correctChoiceKey: option.key } }), 'correct')}><Icon name="check" size={16} /></button>}
          <button type="button" className="simple-x ui-press" aria-label={t('removeAnswer', { number: position + 1 })} disabled={(input.options ?? []).length <= 2} onClick={() => edit(current => {
            const options = input.options!.filter(entry => entry.key !== option.key);
            return { ...current, input: { ...input, options }, ...(scoring?.kind === 'correct-choice' && scoring.correctChoiceKey === option.key ? { scoring: { ...scoring, correctChoiceKey: options[0]!.key } } : {}) };
          }, 'answers')}><Icon name="x" size={14} /></button></div>; })}
      {(input.options ?? []).length < 12 && <button type="button" className="simple-link ui-press" onClick={() => edit(current => ({ ...current, input: { ...input, options: [...input.options!, { key: uniqueKey('answer', input.options!.map(entry => entry.key)), label: t('newAnswer') }] } }), 'answers')}><Icon name="plus" size={14} />{t('addAnswer')}</button>}
    </div>}
    {ordering && <div className="simple-answers" role="group" aria-label={t('items')}><p className="simple-label">{t('items')}</p>
      {(input.items ?? []).map((item, position) => <div key={item.key} className="simple-answer"><span className="simple-order" aria-hidden="true">{position + 1}</span>
        <input aria-label={t('itemN', { number: position + 1 })} value={item.label} maxLength={240} onChange={event => setItems(input.items!.map(entry => entry.key === item.key ? { ...entry, label: event.target.value } : entry))} />
        <button type="button" className="simple-tick ui-press" aria-label={t('itemUp', { number: position + 1 })} disabled={position === 0} onClick={() => { const items = [...input.items!]; [items[position - 1], items[position]] = [items[position]!, items[position - 1]!]; setItems(items); }}><Icon name="arrow-up" size={15} /></button>
        <button type="button" className="simple-x ui-press" aria-label={t('removeItem', { number: position + 1 })} disabled={(input.items ?? []).length <= 2} onClick={() => setItems(input.items!.filter(entry => entry.key !== item.key))}><Icon name="x" size={14} /></button></div>)}
      {(input.items ?? []).length < 8 && <button type="button" className="simple-link ui-press" onClick={() => setItems([...input.items!, { key: uniqueKey('item', input.items!.map(entry => entry.key)), label: t('newItem') }])}><Icon name="plus" size={14} />{t('addItem')}</button>}
      <p className="simple-hint">{t('shuffled')}</p></div>}
    {timed && <div className="simple-times"><p className="simple-label" id={`${node.key}-time`}>{t('time')}</p>
      <div className="simple-seg" role="group" aria-labelledby={`${node.key}-time`}>{(times.includes(seconds) ? times : [...times.slice(0, -1), seconds, null]).map(value =>
        <button key={String(value)} type="button" aria-pressed={seconds === value} onClick={() => edit(current => ({ ...current, durationMs: value === null ? null : value * 1000 }), 'timer')}>{value === null ? t('noLimit') : t('seconds', { count: value })}</button>)}</div></div>}
  </>;
}

/** Behind "More options": points (for a question with a right answer), a picture, music, and notes for the host. */
function MoreFields({ definition, node, onChange, mediaOpen, setMediaOpen }: { definition: Definition; node: Node; onChange: Change; mediaOpen: boolean; setMediaOpen: (open: boolean) => void }) {
  const t = useTexts(SIMPLE_TEXTS); const stage = node.stages[0]!;
  const edit = (change: (current: Stage) => Stage, field: string) => onChange(updateStage(definition, node.key, 0, change), field);
  const scoring = stage['scoring'] as { kind?: string; awardMilli?: string } | undefined; const scored = scoring?.kind === 'correct-choice' || scoring?.kind === 'correct-order';
  const media = ['collect', 'challenge', 'info'].includes(stage.kind);
  return <div className="simple-more-fields">
    {scored && <div className="simple-row"><p className="simple-label" id={`${node.key}-points`}>{t('points')}</p>
      <div className="simple-seg" role="group" aria-labelledby={`${node.key}-points`}>{POINTS.map(([name, milli]) => <button key={name} type="button" aria-pressed={scoring.awardMilli === milli} onClick={() => edit(current => ({ ...current, scoring: { ...scoring, awardMilli: milli } }), 'points')}>{t(name)}</button>)}</div></div>}
    {media && <div className="simple-row top"><p className="simple-label">{t('picture')}</p><MediaField stage={stage} inline open={mediaOpen} editCurrent={false} onOpen={() => setMediaOpen(true)} onClose={() => setMediaOpen(false)} onSlideImage={undefined} onChange={next => edit(() => next, 'media')} /></div>}
    <div className="simple-row top"><p className="simple-label">{t('music')}</p><SceneMusicFields stage={stage} definition={definition} onChange={next => edit(() => next, 'music')} onPlaylistChange={next => onChange(next, 'playlist')} /></div>
    <label className="simple-field">{t('notes')}<textarea rows={3} maxLength={MAX_HOST_NOTES_LENGTH} value={String(stage['hostNotes'] ?? '')} onChange={event => { const value = event.target.value; edit(current => { const next = { ...current }; if (value.length) next['hostNotes'] = value; else delete next['hostNotes']; return next; }, 'hostNotes'); }} /></label>
    <p className="simple-hint">{t('notesHint')}</p>
  </div>;
}
