import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { isMinigameKey, parseMinigameSettings, type GeoSettings, type MinigameKey, type MinigameSettings } from '@party/contracts';
import { useLanguage } from '../../i18n/language.js';
import { useTexts } from '../../i18n/texts.js';
import { isDefaultGraphQuestion } from '../../minigames/draw-the-graph/graph-question.js';
import { Icon } from '../controls/icons.js';
import { MAP_GAME, mapPresetFor, mapPresetOf, mapPresetSettings } from '../controls/map-presets.js';
import { storedGraphs } from '../graph-library/stored-graphs.js';
import { updateStage, withMinigame, type Definition, type Stage } from '../model.js';
import { GraphDataImport, type GraphImport } from '../scene/fields/graph-data-import.js';
import { SavedGraphSelect } from '../scene/fields/saved-graph-select.js';
import { ScenePreviewDialog } from '../scene/scene-preview.js';
import { setUpButtons, type SetUpButton } from './buttons.js';
import { SetUpScreens } from './screens.js';
import { wallCard } from './wall-cards.js';
import { GamePicture, MinigameWall, useModal } from './wall.js';
import './set-up.css';
import './fields.css';

/** The card a scene stands for on the wall: its minigame, or the way its map is played. */
export function chosenCard(stage: Stage): string | undefined {
  const game = String(stage['game'] ?? ''); if (!isMinigameKey(game)) return undefined;
  return game === MAP_GAME ? mapPresetFor(stage['settings'] as Partial<GeoSettings> | undefined) : game;
}
/** The scene with another game chosen on the wall. It keeps nothing of the old game's settings; the same card changes nothing. */
export function withCard(stage: Stage, key: string, definition: Definition): Stage {
  if (key === chosenCard(stage)) return stage; const preset = mapPresetOf(key);
  if (preset) return { ...withMinigame(stage, MAP_GAME, definition), settings: mapPresetSettings(preset) };
  if (key === MAP_GAME && stage['game'] === MAP_GAME) { const copy = { ...stage }; delete copy['settings']; return copy; }
  return withMinigame(stage, key as MinigameKey, definition);
}

type View = 'wall' | 'set-up' | 'import';
type Props = { definition: Definition; nodeKey: string; index: number; onApply: (stage: Stage, graphs: GraphImport[]) => void; onClose: () => void };

/**
 * Choosing and setting up a minigame (canvas page 67): the wall of pictures, and one window with the real shared screen and
 * phone and a button per setting. Everything happens on a draft: Cancel throws it away, Done is one step in the history.
 */
export function MinigameSetUp({ definition, nodeKey, index, start, onApply, onClose, inDraw }: Props & { start: 'wall' | 'set-up'; /** One game of a *Minigame draw*: the text, the points and the teams are the scene's, and `inDraw` says which games are not free. */ inDraw?: ((key: string) => boolean) | undefined }) {
  const t = useTexts('minigame-set-up'); const graphText = useTexts('draw-the-graph'); const language = useLanguage(); const title = useId(); const box = useModal(); const [host] = useState(() => document.querySelector('.editor') ?? document.body);
  const [initial] = useState(() => definition.nodes.find(node => node.key === nodeKey)!.stages[index]!); const [draft, setDraft] = useState(initial); const [added, setAdded] = useState<GraphImport[]>([]);
  const [view, setView] = useState<View>(start === 'wall' || !chosenCard(initial) ? 'wall' : 'set-up'); const [seen, setSeen] = useState(view === 'set-up'); const [trying, setTrying] = useState(false); const place = useRef(0);
  const game = String(draft['game'] ?? ''); const known = isMinigameKey(game); const parsed = known ? parseMinigameSettings(game, draft['settings']) : null;
  const draftDefinition = useMemo(() => updateStage(definition, nodeKey, index, () => draft), [definition, nodeKey, index, draft]);
  // Focus goes to the window's name when another view comes, so a screen reader says where it is.
  const heading = useRef<HTMLHeadingElement>(null); const first = useRef(true);
  useLayoutEffect(() => { if (view === 'set-up' && !(first.current && start === 'set-up')) heading.current?.focus({ preventScroll: true }); first.current = false; }, [view, start]);

  const pick = (key: string) => { setDraft(current => withCard(current, key, definition)); setSeen(true); setView('set-up'); };
  // Escape first closes the setting that is open, wherever the focus is; only then the window.
  const closeSetting = useRef<(() => void) | null>(null);
  const leave = () => { if (view === 'import' || (view === 'wall' && seen)) setView('set-up'); else onClose(); };
  const setGraph = ({ graph, question }: GraphImport) => setDraft(current => ({ ...current, settings: { ...(current['settings'] as MinigameSettings<'draw-the-graph'> | undefined), graph }, ...(question && isDefaultGraphQuestion(current.prompt) ? { prompt: question } : {}) }));
  const saved = game === 'draw-the-graph' ? [...storedGraphs(definition), ...added] : [];
  const buttons = parsed && view === 'set-up' ? setUpButtons({ definition: draftDefinition, nodeKey, index, stage: draft, settings: parsed, edit: change => setDraft(change),
    graphSource: <><button type="button" className="setup-action ui-press" aria-haspopup="dialog" onClick={() => setView('import')}><Icon name="chart-column" size={18} />{graphText('importData')}</button><SavedGraphSelect entries={saved} onPick={setGraph} /></> }).filter(button => !inDraw || !['text', 'points', 'teams'].includes(button.key)) : [];
  const card = chosenCard(draft); const about = useMemo(() => card ? wallCard(card) : null, [card, language]);

  // On the editor itself, not in the panel it was opened from: a panel's own look for its fields stays out of it.
  return createPortal(<dialog ref={box} className={`setup-window ${view === 'wall' ? 'is-wall' : 'is-set-up'}`} aria-labelledby={title} data-game={known ? game : undefined}
    onCancel={event => { if (event.target !== event.currentTarget) return; event.preventDefault(); event.stopPropagation(); if (closeSetting.current) closeSetting.current(); else leave(); }}
    onKeyDown={event => event.stopPropagation()} onClick={event => { event.stopPropagation(); if (event.target === event.currentTarget && view === 'wall') leave(); }}>
    {view === 'wall' && <MinigameWall value={card} titleId={title} place={place} without={inDraw} onPick={pick} onClose={leave} />}
    {view === 'import' && <div className="setup-import"><header className="setup-head"><button type="button" className="setup-back ui-press" aria-label={t('back')} title={t('back')} onClick={leave}><Icon name="chevron-left" size={20} /></button><h2 id={title}>{graphText('importData')}</h2></header>
      <div className="setup-import-body"><GraphDataImport definition={draftDefinition} pending={added} gameId={new URLSearchParams(location.search).get('edit') ?? undefined} destination="scene"
        onImport={(picked, others) => { if (picked) setGraph(picked); setAdded(current => [...current, ...others]); setView('set-up'); }} /></div></div>}
    {view === 'set-up' && about && <div className="setup-set-up">
      <header className="setup-head">
        <button type="button" className="setup-back is-phone ui-press" aria-label={t('cancel')} title={t('cancel')} onClick={onClose}><Icon name="chevron-left" size={22} /></button>
        <GamePicture key={about.key} of={about.how} className="setup-head-picture" /><h2 id={title} ref={heading} tabIndex={-1}>{about.name}</h2>
        <button type="button" className="setup-action setup-another ui-press" onClick={() => setView('wall')}><Icon name="refresh-cw" size={17} />{t('another')}</button><span className="setup-head-space" />
        <button type="button" className="setup-action setup-try ui-press" aria-haspopup="dialog" disabled={!parsed} onClick={() => setTrying(true)}><Icon name="play" size={17} />{t('tryIt')}</button>
        <button type="button" className="setup-action setup-cancel ui-press" onClick={onClose}>{t('cancel')}</button>
        <button type="button" className="setup-done ui-press" disabled={!parsed} onClick={() => { if (draft !== initial || added.length) onApply(draft, added); onClose(); }}>{t('done')}</button></header>
      <SetUpScreens definition={draftDefinition} nodeKey={nodeKey} index={index} stage={draft} />
      {parsed ? <Settings key={card} buttons={buttons} closeOpen={closeSetting} />
        : <p className="setup-misfit" role="alert"><Icon name="triangle-alert" size={18} />{t('misfit')} <button type="button" className="setup-action ui-press" onClick={() => setDraft(current => { const copy = { ...current }; delete copy['settings']; return copy; })}>{t('standardSettings')}</button></p>}
      <div className="setup-foot"><button type="button" className="setup-action ui-press" onClick={() => setView('wall')}><Icon name="refresh-cw" size={17} />{t('another')}</button>
        <button type="button" className="setup-action ui-press" aria-haspopup="dialog" disabled={!parsed} onClick={() => setTrying(true)}><Icon name="play" size={17} />{t('tryIt')}</button></div>
    </div>}
    {trying && <ScenePreviewDialog definition={draftDefinition} node={draftDefinition.nodes.find(node => node.key === nodeKey)!} index={index} initialDevice={game === 'count-the-dots' ? 'sharedScreen' : 'phone'} onClose={() => setTrying(false)} />}
  </dialog>, host);
}

/** The row of buttons, and the one setting that is open right above its button (a sheet from below on a narrow window). */
export function Settings({ buttons, closeOpen, startAt }: { buttons: SetUpButton[]; /** The setting that is open from the start. */ startAt?: string | undefined; closeOpen: { current: (() => void) | null } }) {
  const t = useTexts('minigame-set-up'); const id = useId(); const [open, setOpen] = useState<string | null>(startAt ?? null); const row = useRef<HTMLDivElement>(null); const popup = useRef<HTMLDivElement>(null); const inside = useRef(false);
  const [spot, setSpot] = useState<CSSProperties>(); const shown = buttons.find(button => button.key === open);
  const close = (back = true) => { if (back) row.current?.querySelector<HTMLElement>(`[data-setting="${open}"]`)?.focus(); setOpen(null); };
  useEffect(() => { closeOpen.current = shown ? () => close() : null; return () => { closeOpen.current = null; }; });
  useLayoutEffect(() => {
    if (!open) return; const element = popup.current; const button = row.current?.querySelector<HTMLElement>(`[data-setting="${open}"]`); const frame = element?.closest('dialog'); if (!element || !button || !frame) return;
    // Right above its button: along its left side, or along its right side when that does not fit. Never over Done and Cancel.
    const put = () => { const area = frame.getBoundingClientRect(); const own = button.getBoundingClientRect(); const width = element.offsetWidth; const left = own.left - area.left; const right = own.right - area.left - width;
      const x = left + width <= area.width - 16 ? left : right >= 16 ? right : Math.max(16, area.width - 16 - width); const up = own.top - area.top; const head = (frame.querySelector('.setup-head')?.getBoundingClientRect().bottom ?? area.top) - area.top;
      setSpot({ '--left': `${x}px`, '--bottom': `${area.height - up + 14}px`, '--most': `${Math.max(160, up - 14 - head - 8)}px` } as CSSProperties); };
    put();
    // The focus goes in: to the first control, and in a row of choices to the chosen one.
    const start = element.querySelector<HTMLElement>('.setup-popup-body :is(input:not([type=hidden]), textarea, button, summary)');
    (start?.closest('[role="group"]')?.querySelector<HTMLElement>('[aria-pressed="true"]') ?? start ?? element).focus({ preventScroll: true });
    const watch = new ResizeObserver(put); watch.observe(element); watch.observe(frame); return () => watch.disconnect();
  }, [open]);
  useEffect(() => {
    if (!open) return;
    // Anything outside closes it; what it opens itself (a list, a dialog of its own) is inside it for React.
    const outside = (event: PointerEvent) => { const was = inside.current; inside.current = false; if (!was && !(event.target as HTMLElement).closest('.setup-buttons')) setOpen(null); };
    window.addEventListener('pointerdown', outside); return () => window.removeEventListener('pointerdown', outside);
  }, [open]);
  const onKey = (event: KeyboardEvent) => { if (event.key !== 'Escape' || event.defaultPrevented || (event.target as HTMLElement).closest('dialog') !== row.current?.closest('dialog')) return; event.preventDefault(); event.stopPropagation(); close(); };
  return <><div className="setup-buttons" ref={row} role="group" aria-label={t('settings')} onKeyDown={event => { if (open) onKey(event); }}>
    {buttons.map(button => <button key={button.key} type="button" className={`setup-button ui-press${button.missing ? ' is-missing' : ''}`} data-setting={button.key} aria-expanded={open === button.key} aria-haspopup="dialog" aria-controls={open === button.key ? id : undefined} title={button.missing}
      onClick={() => setOpen(current => current === button.key ? null : button.key)}>
      <span className="setup-button-icon" aria-hidden="true"><Icon name={button.missing ? 'triangle-alert' : button.icon} size={21} /></span>
      <span className="setup-button-text"><small>{button.name}</small>{' '}<strong>{button.missing ?? button.value}</strong></span></button>)}</div>
    {shown && <><div className="setup-sheet-shade" aria-hidden="true" />
      <div key={shown.key} ref={popup} id={id} className="setup-popup" role="dialog" tabIndex={-1} aria-label={shown.name} style={spot} onPointerDown={() => { inside.current = true; }} onKeyDown={onKey}>
        <div className="setup-sheet-head"><strong>{shown.name}</strong><button type="button" className="setup-action ui-press" onClick={() => close()}>{t('done')}</button></div>
        {shown.missing && <p className="setup-missing" role="status"><Icon name="triangle-alert" size={16} />{shown.missing}</p>}
        <div className="setup-popup-body">{shown.body}</div></div></>}</>;
}
