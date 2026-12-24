import { useEffect, useMemo, useState } from 'react';
import { MAX_ANSWER_LABEL_LENGTH, MAX_HOST_NOTES_LENGTH, MediaLibrarySchema, SceneMediaSchema, answerMark, mergePresentationTexts, type AnswerOption, type SceneMusic } from '@party/contracts';
import { Icon } from '../controls/icons.js';
import { ActionMenu } from '../controls/action-menu.js';
import { ConfirmDialog } from '../controls/confirm-dialog.js';
import { Dialog } from '../../ui/dialog.js';
import { useTexts } from '../../i18n/texts.js';
import { Dropdown } from '../../ui/dropdown.js';
import { cardText, uniqueKey, updateStage, type Definition, type Node, type Stage } from '../model.js';
import type { DraftState } from '../shell/use-draft.js';
import { PHONE, useMatches } from '../shell/bar-model.js';
import { sceneOrder } from '../scene/scene-view.js';
import { ScenePreview } from '../scene/scene-preview.js';
import type { SceneContentTarget } from '../scene/text-edits.js';
import { MediaLibraryDialog } from '../scene/fields/media-field.js';
import { MinigameFields } from '../scene/fields/minigame-fields.js';
import { setAnswerLabel } from '../scene/answer-edits.js';
import { Mark } from '../../presentation/mark-icons.js';
import { buildLook } from '../../presentation/look.js';
import { layerOf } from '../look/layer.js';
import { useLanguage } from '../../i18n/language.js';
import { roomApi } from '../../room/api.js';
import { MINIGAME_COUNT, TEMPLATES, addPart, lineOf, movePart, partKind, removePart, type Template } from './simple-model.js';
import './simple.css';
import { GuessNumberFields } from '../scene/fields/guess-number-fields.js';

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
  const t = useTexts('editor-simple'); const phone = useMatches(PHONE);
  const definition = d.definition!; const positions = d.positions; const readOnly = d.readOnly;
  // One line of parts when the game is one; a game with routes (made in the full editor) is listed in play order and its order is left alone.
  const line = useMemo(() => lineOf(definition), [definition]);
  const order = useMemo(() => line ?? (() => { const { rows, loose } = sceneOrder(definition); return [...rows.map(row => row.node.key), ...loose.map(node => node.key)]; })(), [definition, line]);
  const [chosen, setChosen] = useState<string>(); const current = definition.nodes.find(node => node.key === chosen) ?? definition.nodes.find(node => node.key === order[0]);
  const [adding, setAdding] = useState(false); const [removing, setRemoving] = useState(false); const [more, setMoreState] = useState(moreOpen); const setMore = (next: boolean) => { moreOpen = next; setMoreState(next); };
  // On a phone (Simple_phone) the parts list is its own screen first; tapping a part opens it, the arrow goes back.
  const [listing, setListing] = useState(true); const showList = !phone || listing; const showPart = !phone || !listing;
  useEffect(() => { if (phone) window.scrollTo(0, 0); }, [phone, listing]);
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
  const kindName = current ? t(partKind(current, current.key === definition.startNodeKey).name) : '';
  const partMenu = current && !readOnly && line && <ActionMenu dots label={t('partActions')} actions={[
    { label: t('moveUp'), icon: 'arrow-up' as const, disabled: number <= 1, onSelect: () => { const moved = movePart(definition, positions, line, current.key, -1); if (moved) d.change(moved.definition, moved.positions); } },
    { label: t('moveDown'), icon: 'arrow-down' as const, disabled: number >= order.length, onSelect: () => { const moved = movePart(definition, positions, line, current.key, 1); if (moved) d.change(moved.definition, moved.positions); } },
    { label: t('remove'), icon: 'trash-2' as const, danger: true, disabled: order.length <= 1, onSelect: () => setRemoving(true) }]} />;
  const start = <button type="button" className="simple-start ui-press" disabled={d.busy || d.issues.length > 0 || d.save !== 'saved'} title={d.issues.length ? t('startRoomWhy', { count: things }) : undefined} onClick={d.startRoom}>{t('startRoom')}</button>;
  const add = !readOnly && line && <button type="button" className="simple-add ui-press" aria-haspopup="dialog" onClick={() => setAdding(true)}><Icon name="plus" size={15} />{t('addPart')}</button>;
  return <main className={`simple-editor${phone ? ` on-phone ${listing ? 'listing' : 'part'}` : ''}`}>
    <header className="simple-bar"><h1 className="visually-hidden">{definition.title}</h1>
      {phone && !listing && current ? <>
        <button type="button" className="simple-back ui-press" aria-label={t('allParts')} title={t('allParts')} onClick={() => setListing(true)}><Icon name="chevron-left" size={20} /></button>
        <div className="simple-names"><p className="simple-part-name">{t('partOf', { kind: kindName, number, count: order.length })}</p>
          <p role="status"><Icon name={d.save === 'saved' ? 'check' : 'circle-dashed'} size={12} />{state}</p></div>
        {partMenu}
        <button type="button" className="simple-try ui-press" disabled={d.busy || d.issues.length > 0} onClick={() => d.rehearse(null)}><Icon name="play" size={12} />{t('tryIt')}</button>
      </> : <>
      {gamesHref ? <a className="simple-brand" href={gamesHref} aria-label={t('backToGames')} title={t('backToGames')}><span aria-hidden="true" data-mark="p." /></a> : <span className="simple-brand" aria-hidden="true"><span data-mark="p." /></span>}
      <div className="simple-names"><input className="simple-title" aria-label={t('gameName')} value={definition.title} maxLength={160} disabled={readOnly} onChange={event => d.change({ ...definition, title: event.target.value }, undefined, 'title')} />
        <p role="status"><Icon name={d.save === 'saved' ? 'check' : 'circle-dashed'} size={12} />{state}</p></div>
      <button type="button" className="simple-try ui-press" disabled={d.busy || d.issues.length > 0} onClick={() => d.rehearse(null)}><Icon name="play" size={12} />{t('tryIt')}</button>
      {!phone && start}</>}
    </header>
    {d.issues.length > 0 && <p className="simple-why" role="status"><Icon name="triangle-alert" size={14} />{t('startRoomWhy', { count: things })}</p>}
    {showList && <nav className="simple-parts" aria-label={t('parts')}>
      <h2>{t('yourGame')} <span>· {order.length === 1 ? t('partsOne') : t('partsMany', { count: order.length })}</span></h2>
      <ol>{order.map((key, index) => { const node = definition.nodes.find(entry => entry.key === key); if (!node) return null; const kind = partKind(node, key === definition.startNodeKey); const wrong = problemsOf(key);
        return <li key={key}><button type="button" className={`simple-part${current?.key === key ? ' current' : ''}`} aria-current={current?.key === key ? 'true' : undefined} onClick={() => { setChosen(key); setListing(false); }}>
          <span className="simple-number" aria-hidden="true">{index + 1}</span><span className="simple-icon" aria-hidden="true"><Icon name={kind.icon} size={16} /></span>
          <span className="simple-part-text"><span>{title(node)}</span><small>{t(kind.name)}</small></span>
          {wrong > 0 && <span className="simple-wrong" role="img" aria-label={t('needsFix')} />}</button></li>; })}</ol>
      {order.length === 0 && <p className="simple-hint">{t('empty')}</p>}
      {!phone && add}
      {!line && <p className="simple-hint">{t('hasRoutes')}</p>}
    </nav>}
    {showPart && <section className="simple-stage" aria-label={t('tvShowsLocked')}>
      {current && <><ScenePreview key={current.key} definition={definition} node={current} index={0} device="sharedScreen" phonePicker={false}
        canvas={phone || !partKind(current).simple ? undefined : { readOnly, selectedText, selectText: setSelectedText, selectedImage: undefined, selectImage: () => {}, selectedAnswer, selectAnswer: setSelectedAnswer, selectedMedia: false, selectMedia: () => {}, editMedia: () => setMediaOpen(true),
          edit: (update, field) => d.change(updateStage(definition, current.key, 0, update), undefined, `${current.key}:0:${field}`) }} />
        <p className="simple-hint">{t(phone || readOnly || !partKind(current).simple ? 'tvShowsLocked' : 'tvShows')}</p></>}
      {d.notice && <p role="status" className="simple-notice">{d.notice}</p>}
    </section>}
    {showPart && current && <aside className="simple-panel" aria-labelledby="simple-part-name">
      <div className="simple-panel-head"><Icon name={partKind(current).icon} size={18} /><h2 id="simple-part-name">{t('partN', { kind: kindName, number })}</h2>{!phone && partMenu}</div>
      {partKind(current).simple ? <fieldset className="simple-fields" disabled={readOnly}>
        <PartFields definition={definition} node={current} problems={d.issues.filter(issue => issue.nodeKey === current.key).map(issue => issue.message)} onChange={(next, field) => d.change(next, undefined, `${current.key}:0:${field}`)} onPick={setSelectedAnswer} />
        <button type="button" className="simple-more ui-press" aria-expanded={more} onClick={() => setMore(!more)}><span><strong>{t('more')}</strong>{' '}<small>{t('moreSub')}</small></span><Icon name="chevron-down" size={16} turn={more ? 180 : 0} /></button>
        {more && <MoreFields definition={definition} node={current} mediaOpen={mediaOpen} setMediaOpen={setMediaOpen} onChange={(next, field) => d.change(next, undefined, `${current.key}:0:${field}`)} />}
      </fieldset> : <p className="simple-locked"><Icon name="lock" size={15} />{t('fullOnly')}</p>}
      <p className="simple-hint">{t('askFull')}</p>
    </aside>}
    {phone && <footer className="simple-foot">{add}{start}</footer>}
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
function PartFields({ definition, node, onChange, onPick, problems }: { definition: Definition; node: Node; onChange: Change; onPick: (key: string) => void; problems: string[] }) {
  const t = useTexts('editor-simple'); const stage = node.stages[0]!; const language = useLanguage();
  const edit = (change: (current: Stage) => Stage, field: string) => onChange(updateStage(definition, node.key, 0, change), field);
  // The answers' marks as the TV shows them (Look & feel › answer marks): shapes, letters or numbers.
  const gameLook = layerOf(definition, { kind: 'game' }); const sceneLook = layerOf(definition, { kind: 'scene', nodeKey: node.key, stageIndex: 0 });
  const { theme } = buildLook({ ...mergePresentationTexts(gameLook, sceneLook), themes: [gameLook.theme, sceneLook.theme] }, language);
  const input = stage['input'] as { kind?: string; options?: AnswerOption[]; items?: { key: string; label: string }[] } | undefined;
  const scoring = stage['scoring'] as { kind?: string; correctChoiceKey?: string; awardMilli?: string } | undefined;
  const quiz = stage.kind === 'collect' && input?.kind === 'choice'; const ordering = stage.kind === 'collect' && input?.kind === 'order'; const guessing = stage.kind === 'collect' && input?.kind === 'number';
  const timed = stage.kind === 'collect' || stage.kind === 'vote' || stage.kind === 'challenge';
  const times = TIMES[quiz || ordering || guessing ? 'short' : 'long']; const seconds = typeof stage.durationMs === 'number' ? Math.round(stage.durationMs / 1000) : null;
  const setItems = (items: { key: string; label: string }[]) => edit(current => ({ ...current, input: { ...input, items }, scoring: { ...(current['scoring'] as object), kind: 'correct-order', correctOrder: items.map(item => item.key) } }), 'items');
  return <>
    {problems.length > 0 && <ul className="simple-problems" role="alert">{problems.map((message, index) => <li key={index}>{message}</li>)}</ul>}
    {stage.kind === 'minigame' && <MinigameFields part="card" definition={definition} node={node} index={0} onChange={(next, group) => onChange(next, group ?? 'game')} />}
    {stage.kind === 'info' && <label className="simple-field">{t('title')}<input value={String(stage.title ?? '')} maxLength={120} onChange={event => edit(current => ({ ...current, title: event.target.value }), 'title')} /></label>}
    <label className="simple-field">{t(quiz ? 'question' : stage.kind === 'info' ? 'text' : stage.kind === 'scoreboard' ? 'heading' : stage.kind === 'minigame' ? 'title' : 'instruction')}
      <textarea rows={2} value={stage.prompt ?? ''} maxLength={2000} onChange={event => edit(current => ({ ...current, prompt: event.target.value }), 'prompt')} /></label>
    {quiz && <div className="simple-answers" role="group" aria-label={t('answers')}><p className="simple-label">{t('answers')} <span>· {t('tapRight')}</span></p>
      {(input.options ?? []).map((option, position) => { const right = scoring?.kind === 'correct-choice' && scoring.correctChoiceKey === option.key;
        return <div key={option.key} className="simple-answer"><span className={`simple-mark mark-${position % 6}`} aria-hidden="true">{(() => { const mark = answerMark(theme, position, input.options!.length); return mark && <Mark text={mark} />; })()}</span>
          <input data-placeholders="" aria-label={t('answerN', { number: position + 1 })} value={option.label} maxLength={MAX_ANSWER_LABEL_LENGTH} onFocus={() => onPick(option.key)}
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
        <input data-placeholders="" aria-label={t('itemN', { number: position + 1 })} value={item.label} maxLength={240} onChange={event => setItems(input.items!.map(entry => entry.key === item.key ? { ...entry, label: event.target.value } : entry))} />
        <button type="button" className="simple-tick ui-press" aria-label={t('itemUp', { number: position + 1 })} disabled={position === 0} onClick={() => { const items = [...input.items!]; [items[position - 1], items[position]] = [items[position]!, items[position - 1]!]; setItems(items); }}><Icon name="arrow-up" size={15} /></button>
        <button type="button" className="simple-x ui-press" aria-label={t('removeItem', { number: position + 1 })} disabled={(input.items ?? []).length <= 2} onClick={() => setItems(input.items!.filter(entry => entry.key !== item.key))}><Icon name="x" size={14} /></button></div>)}
      {(input.items ?? []).length < 8 && <button type="button" className="simple-link ui-press" onClick={() => setItems([...input.items!, { key: uniqueKey('item', input.items!.map(entry => entry.key)), label: t('newItem') }])}><Icon name="plus" size={14} />{t('addItem')}</button>}
      <p className="simple-hint">{t('shuffled')}</p></div>}
    {guessing && <div className="simple-number"><GuessNumberFields stage={stage} edit={edit} className="simple-number-row" /></div>}
    {timed && <div className="simple-times"><p className="simple-label" id={`${node.key}-time`}>{t('time')}</p>
      <div className="simple-seg" role="group" aria-labelledby={`${node.key}-time`}>{(times.includes(seconds) ? times : [...times.slice(0, -1), seconds, null]).map(value =>
        <button key={String(value)} type="button" aria-pressed={seconds === value} onClick={() => edit(current => ({ ...current, durationMs: value === null ? null : value * 1000 }), 'timer')}>{value === null ? t('noLimit') : t('seconds', { count: value })}</button>)}</div></div>}
  </>;
}

/** Behind "More options": points (for a question with a right answer), a picture, music, and notes for the host. */
function MoreFields({ definition, node, onChange, mediaOpen, setMediaOpen }: { definition: Definition; node: Node; onChange: Change; mediaOpen: boolean; setMediaOpen: (open: boolean) => void }) {
  const t = useTexts('editor-simple'); const stage = node.stages[0]!;
  const edit = (change: (current: Stage) => Stage, field: string) => onChange(updateStage(definition, node.key, 0, change), field);
  const scoring = stage['scoring'] as { kind?: string; awardMilli?: string } | undefined; const scored = scoring?.kind === 'correct-choice' || scoring?.kind === 'correct-order' || scoring?.kind === 'closest-number';
  const media = ['collect', 'challenge', 'info'].includes(stage.kind);
  return <div className="simple-more-fields">
    {scored && <div className="simple-row"><p className="simple-label" id={`${node.key}-points`}>{t('points')}</p>
      <div className="simple-seg" role="group" aria-labelledby={`${node.key}-points`}>{POINTS.map(([name, milli]) => <button key={name} type="button" aria-pressed={scoring.awardMilli === milli} onClick={() => edit(current => ({ ...current, scoring: { ...scoring, awardMilli: milli } }), 'points')}>{t(name)}</button>)}</div></div>}
    {media && <SimplePicture stage={stage} open={mediaOpen} setOpen={setMediaOpen} onChange={next => edit(() => next, 'media')} />}
    <SimpleMusic stage={stage} onChange={next => edit(() => next, 'music')} />
    <label className="simple-field">{t('notes')}<textarea rows={3} maxLength={MAX_HOST_NOTES_LENGTH} value={String(stage['hostNotes'] ?? '')} onChange={event => { const value = event.target.value; edit(current => { const next = { ...current }; if (value.length) next['hostNotes'] = value; else delete next['hostNotes']; return next; }, 'hostNotes'); }} /></label>
    <p className="simple-hint">{t('notesHint')}</p>
  </div>;
}

/** Picture (board Simple_more): one button that opens the library; with a picture, its name, Change and a red Remove. Where it sits and how big are the full editor's. */
function SimplePicture({ stage, open, setOpen, onChange }: { stage: Stage; open: boolean; setOpen: (open: boolean) => void; onChange: (next: Stage) => void }) {
  const t = useTexts('editor-simple'); const media = SceneMediaSchema.safeParse(stage['media']).data; const video = Boolean(stage['youtube']);
  const [name, setName] = useState<string>();
  useEffect(() => {
    if (!media) return; let current = true;
    void roomApi('/api/host/media').then(data => { if (current) setName(MediaLibrarySchema.parse(data).items.find(item => item.id === media.id)?.name); }).catch(() => undefined);
    return () => { current = false; };
  }, [media?.id]);
  const set = (source: Partial<Pick<Stage, 'media'>>) => { const copy = { ...stage }; delete copy['media']; delete copy['youtube']; onChange({ ...copy, ...source }); };
  const has = Boolean(media) || video;
  return <div className="simple-row"><p className="simple-label">{t('picture')}</p>
    <div className="simple-row-end">{has && <span className="simple-media-name" title={name}>{video ? t('aVideo') : name ?? t(media?.kind === 'image' ? 'aPicture' : media?.kind === 'video' ? 'aVideo' : 'aSong')}</span>}
      <button type="button" className="simple-button ui-press" onClick={() => setOpen(true)}>{t(has ? 'change' : 'addPicture')}</button>
      {has && <button type="button" className="simple-x danger ui-press" aria-label={t('removePicture')} title={t('removePicture')} onClick={() => set({})}><Icon name="trash-2" size={15} /></button>}</div>
    {open && <MediaLibraryDialog current={media?.id} only="image" title={t('addPicture')} onPick={item => { set({ media: { id: item.id, kind: 'image' } }); setOpen(false); }} onClose={() => setOpen(false)} />}
  </div>;
}

/** Music (board Simple_more): one select: the game's playlist, softer, silence, or a song of its own. The mix and timing stay in the full editor. */
function SimpleMusic({ stage, onChange }: { stage: Stage; onChange: (next: Stage) => void }) {
  const t = useTexts('editor-simple'); const music = (stage['music'] as SceneMusic | undefined) ?? { mode: 'keep' as const };
  const [choosing, setChoosing] = useState(false);
  const set = (next: SceneMusic | undefined) => { const copy: Stage = { ...stage }; if (!next) delete copy['music']; else copy['music'] = next; onChange(copy); };
  return <div className="simple-row"><label className="simple-label" htmlFor="simple-music">{t('music')}</label>
    <Dropdown id="simple-music" className="simple-select" value={music.mode} onChange={value => {
      const mode = value as SceneMusic['mode'];
      if (mode === 'play') setChoosing(true); else set(mode === 'keep' ? undefined : { mode });
    }} options={[{ value: 'keep', label: t('musicKeep'), sub: t('musicKeepHint') }, { value: 'quiet', label: t('musicQuiet'), sub: t('musicQuietHint') },
      { value: 'stop', label: t('musicStop'), sub: t('musicStopHint') }, { value: 'play', label: t(music.mode === 'play' ? 'musicOwn' : 'musicPick'), sub: t('musicPickHint') }]} />
    {choosing && <MediaLibraryDialog current={music.mode === 'play' ? music.track.id : undefined} only="audio" title={t('musicPick')}
      onPick={item => { set({ mode: 'play', track: { id: item.id, kind: 'audio' } }); setChoosing(false); }} onClose={() => setChoosing(false)} />}
  </div>;
}
