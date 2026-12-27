import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useTexts } from '../../../i18n/texts.js';
import { ConfirmDialog } from '../../controls/confirm-dialog.js';
import { Icon } from '../../controls/icons.js';
import { useModal } from '../../minigame/wall.js';
import type { Stage } from '../../model.js';
import type { DraftState } from '../../shell/use-draft.js';
import type { MediaStart, SettingContext } from '../settings/context.js';
import { BoardWindow } from '../settings/games.js';
import { WhoPlays } from '../settings/play.js';
import { sceneName } from '../../shell/history-labels.js';
import { SceneLibrary } from '../settings/more.js';
import { settingChanges } from '../settings/setting-changes.js';
import { settingKind, type SettingKind } from '../settings/setting-list.js';
import { voteOn } from '../settings/who-wins.js';
import { ScenePreview, ScenePreviewDialog } from '../scene-preview.js';
import { SmallScreen } from '../steps/small-screen.js';
import { practiceOnly } from '../try-alone.js';
import { setStepsOn, useStepsOn } from './memory.js';
import { setupSteps, type SetupStep } from './steps.js';
import { whereNow, type SetupTarget } from './target.js';
import '../settings/calm.css';
import './setup.css';

/** Scenes that begin with something to say: a new one without it asks once whether it can stay. */
const WORDS = new Set<SettingKind>(['quiz', 'writing', 'upload', 'drawing', 'order', 'number', 'challenge', 'route', 'info']);
/** Scenes one often wants more of. */
const AGAIN = { quiz: 'question', order: 'question', number: 'question', writing: 'round', upload: 'round', drawing: 'round', challenge: 'challenge' } as const satisfies Partial<Record<SettingKind, string>>;
const wordsOf = (stage: Stage) => JSON.stringify([stage.prompt, stage['title'], stage['media'], stage['youtube'], (stage['input'] as { options?: unknown; items?: unknown } | undefined)?.options, (stage['input'] as { items?: unknown } | undefined)?.items]);

/**
 * Setting up a scene step by step (canvas page 71): one question at a time on the left, the real shared screen on the
 * right. The scene is in the game already; every step changes it at once, and the whole visit is one step in Undo.
 */
export function SetupWindow({ d, target, phone, inFlow, onAnother, onNext, onOpen, onClose }: { d: DraftState; target: SetupTarget; phone: boolean; inFlow: boolean; /** Adds one like it and goes on with that. */ onAnother: (nodeKey: string, index: number) => void; /** Scenes made on the way get their own steps, one after another. */ onNext: (nodeKeys: readonly string[]) => void; /** From the map: opens the scene itself. */ onOpen: (nodeKey: string) => void; /** `gone`: the scene itself was taken away. */ onClose: (nodeKey: string | null) => void }) {
  const t = useTexts('scene-setup'); const definition = d.definition!; const id = useId(); const always = useStepsOn(); const box = useModal(); const [host] = useState(() => document.querySelector('.editor') ?? document.body);
  // The scene can get another key while somebody else adds one too.
  const last = useRef<Stage>(undefined); const known = useRef<ReadonlySet<string>>(new Set()); const [place, setPlace] = useState<Pick<SetupTarget, 'nodeKey' | 'stageKey'>>(target); const now = whereNow(definition, place, last.current, known.current);
  const node = now && definition.nodes.find(entry => entry.key === now.nodeKey); const index = now?.index ?? 0; const stage = node?.stages[index];
  useLayoutEffect(() => { if (stage && node && (node.key !== place.nodeKey || stage.key !== place.stageKey)) setPlace({ nodeKey: node.key, stageKey: stage.key }); last.current = stage; known.current = new Set(definition.nodes.map(entry => entry.key)); });
  const [first] = useState(() => stage && wordsOf(stage)); const [at, setAt] = useState<string>(); const [seen, setSeen] = useState<ReadonlySet<string>>(new Set(target.picked ? ['game'] : [])); const [done, setDone] = useState(false); const [asking, setAsking] = useState(false); const [trying, setTrying] = useState(false);
  const [library, setLibrary] = useState<{ editCurrent: boolean; start?: MediaStart | undefined }>(); const [made, setMade] = useState<readonly string[]>(target.queue ?? []); const [filling, setFilling] = useState(false); const heading = useRef<HTMLHeadingElement>(null); const body = useRef<HTMLDivElement>(null);
  const gone = !stage || d.readOnly; const closing = useRef(onClose); closing.current = onClose;
  useEffect(() => { if (gone) closing.current(null); }, [gone]);
  const kind = stage && node ? settingKind(stage, definition.startNodeKey === node.key && index === 0) : 'quiz';
  const context: SettingContext | null = stage && node ? { definition, node, index, stage, kind, readOnly: false, phone, ...settingChanges(d, node.key, index), open: () => undefined, toScene: () => undefined, toFlow: () => undefined, addTeams: () => undefined,
    later: key => setMade(before => [...before, key]),
    media: { open: Boolean(library), editCurrent: library?.editCurrent ?? false, start: library?.start, into: box.current, show: (editCurrent = false, start) => setLibrary({ editCurrent, start }), close: () => setLibrary(undefined), selected: undefined, select: () => undefined }, texts: { target: 'promptStyle', select: () => undefined } } : null;
  const steps = context ? setupSteps(context) : []; const begin = target.picked && steps.length > 1 ? 1 : 0; const position = at === undefined ? begin : Math.max(0, steps.findIndex(step => step.key === at)); const step = steps[position]; const shown = done ? 'done' : step?.key;
  // A new step is read out, and its box is ready to type in: words that came with a new scene are typed over.
  useEffect(() => { const field = !done && step?.words && !phone ? body.current?.querySelector<HTMLTextAreaElement>('textarea, input') : null; (field ?? heading.current)?.focus({ preventScroll: true }); if (field && stage && wordsOf(stage) === first) field.select(); body.current?.scrollTo?.({ top: 0 }); }, [shown]); // eslint-disable-line react-hooks/exhaustive-deps
  const typing = useKeyboard(phone);
  if (!context || !stage || !node || !step) return null;

  const go = (key: string) => { setSeen(before => new Set([...before, step.key])); setDone(false); setAt(key); };
  const next = () => { const following = steps[position + 1]; if (following) go(following.key); else if (kind === 'quizboard') setFilling(true); else { setSeen(before => new Set([...before, step.key])); setDone(true); } };
  const leave = () => { if (target.fresh && WORDS.has(kind) && wordsOf(stage) === first) setAsking(true); else onClose(node.key); };
  const tryIt = () => { if (!practiceOnly(stage) && d.can('game.rehearse')) { if (!d.busy) d.tryOnBench(node.key, stage.key); } else setTrying(true); };
  // Enter goes on; in a list it adds a row there, and with Ctrl or Cmd it goes on from anywhere.
  const keys = (event: KeyboardEvent<HTMLElement>) => {
    event.stopPropagation(); const element = event.target as HTMLElement;
    if (event.key !== 'Enter' || event.defaultPrevented || event.nativeEvent.isComposing || event.shiftKey || event.altKey || element.closest('dialog, [role=dialog], [role=alertdialog]') !== box.current) return;
    if (done || (!event.ctrlKey && !event.metaKey && element.closest('button, a, select, summary, [role=combobox]') && !element.matches('[role=radio][aria-checked=true]'))) return;
    event.preventDefault(); next();
  };
  const waiting = made.filter(key => definition.nodes.some(entry => entry.key === key)); const onto = waiting[0];
  const vote = step.screen === 'vote' && !done ? voteOn(definition, node.key, stage.key) : null; const voteNode = vote && definition.nodes.find(entry => entry.key === vote.nodeKey);
  const screen = <Screen>{width => <SmallScreen width={width}><ScenePreview key={vote ? 'vote' : step.screen ?? 'play'} definition={definition} node={voteNode ?? node} index={vote?.index ?? index} device="sharedScreen" phonePicker={false} {...(step.screen === 'results' && !done ? { screen: { name: 'results' as const } } : {})} /></SmallScreen>}</Screen>;
  const again = AGAIN[kind as keyof typeof AGAIN]; const place3 = t('stepOf', { number: position + 1, count: steps.length }); const title = done ? t(`ready_${again ?? 'scene'}`) : step.title;
  const close = <button type="button" className="walk-close ui-press" aria-label={t('close')} title={t('close')} onClick={leave}><Icon name="x" size={21} /></button>;
  return createPortal(<dialog ref={box} className={`walk-window${done ? ' is-done' : ''}${typing ? ' is-typing' : ''}`} style={typing ? { height: typing } : undefined} aria-label={done ? title : `${title} ${place3}`} data-kind={kind} data-step={shown}
    onCancel={event => { if (event.target !== event.currentTarget) return; event.preventDefault(); event.stopPropagation(); leave(); }} onClose={event => { if (event.target === event.currentTarget && !event.currentTarget.open) onClose(node.key); }} onKeyDown={keys}>
    <p className="visually-hidden" role="status">{done ? title : `${place3} ${title}`}</p>
    {done ? <div className="walk-done"><h2 ref={heading} tabIndex={-1}>{title}</h2>{screen}
      <div className="walk-done-buttons"><button type="button" className="walk-button ui-press" disabled={d.busy} onClick={tryIt}>{t('tryIt')}</button>
        {onto && <button type="button" className="walk-button is-main ui-press" onClick={() => onNext(waiting)}>{t('onToNew', { name: sceneName(definition, onto) })}</button>}
        {again && !onto && <button type="button" className="walk-button is-main ui-press" onClick={() => onAnother(node.key, index)}>{t(`another_${again}`)}</button>}
        {inFlow && <button type="button" className="walk-button ui-press" onClick={() => onOpen(node.key)}>{t('toScene')}</button>}
        <button type="button" className={`walk-button ui-press${again || onto ? '' : ' is-main'}`} onClick={() => onClose(node.key)}>{t(inFlow ? 'toMap' : 'toScene')}</button></div>
      {again && !onto && <p className="walk-done-note">{t('sameNext')}</p>}</div>
      : <><div className="walk-left calm">
        {steps.length > 1 && <Progress steps={steps} now={position} seen={seen} go={go} label={t('steps')} />}
        <div className="walk-body" ref={body}><h2 ref={heading} tabIndex={-1} id={id}>{step.title}</h2>{step.hint && <p className="walk-hint">{step.hint}</p>}<div key={step.key} className="walk-fields" data-step={step.key}>{step.body}</div>
          {position === begin && <label className="walk-always"><span>{t('always')}</span><button type="button" role="switch" className="ui-switch ui-press" aria-checked={always} aria-label={t('always')} onClick={() => setStepsOn(!always)} /></label>}</div>
        <div className="walk-foot">{position > 0 && <button type="button" className="walk-button ui-press" onClick={() => go(steps[position - 1]!.key)}>{t('back')}</button>}<span className="walk-space" />
          {step.skip && <button type="button" className="walk-button walk-skip ui-press" onClick={next}>{t('skip')}</button>}
          <button type="button" className="walk-button is-main ui-press" onClick={next}>{t(position === steps.length - 1 ? 'done' : 'next')}</button></div></div>
        <div className="walk-right">{screen}</div></>}
    {close}
    <SceneLibrary context={context} />
    {filling && <BoardWindow context={{ ...context, tryIt }} play={<WhoPlays {...context} />} onClose={() => { setFilling(false); setDone(true); }} />}
    {asking && <ConfirmDialog safe title={t('keepIt')} text={t('keepText')} confirm={t('removeIt')} onCancel={() => onClose(node.key)} onConfirm={() => { d.undo(); onClose(null); }} />}
    {trying && <ScenePreviewDialog definition={definition} node={node} index={index} initialDevice={stage['game'] === 'count-the-dots' ? 'sharedScreen' : 'phone'} onClose={() => setTrying(false)} />}
  </dialog>, host);
}

/** The steps in a row: a bar for each, with its name under it. The ones already seen can be tapped to go back to. */
function Progress({ steps, now, seen, go, label }: { steps: readonly SetupStep[]; now: number; seen: ReadonlySet<string>; go: (key: string) => void; label: string }) {
  return <ol className="walk-steps" aria-label={label}>{steps.map((step, at) => { const past = at !== now && seen.has(step.key);
    return <li key={step.key} data-on={at <= now || undefined}><button type="button" aria-current={at === now ? 'step' : undefined} disabled={at !== now && !past} onClick={() => { if (at !== now) go(step.key); }}>{past && <Icon name="check" size={15} />}<span>{step.name}</span></button></li>; })}</ol>;
}
/** On a phone: how high the part above the on-screen keyboard is, while that is open. */
function useKeyboard(phone: boolean) {
  const [height, setHeight] = useState<number>();
  useEffect(() => { const view = window.visualViewport; if (!phone || !view) return; const measure = () => setHeight(view.scale === 1 && window.innerHeight - view.height > 120 ? Math.round(view.height) : undefined);
    measure(); view.addEventListener('resize', measure); return () => { view.removeEventListener('resize', measure); setHeight(undefined); }; }, [phone]);
  return height;
}
/** The shared screen as wide as the place it has. */
function Screen({ children }: { children: (width: number) => ReactNode }) {
  const box = useRef<HTMLDivElement>(null); const [width, setWidth] = useState(0);
  useLayoutEffect(() => { const element = box.current; if (!element) return; const measure = () => setWidth(element.clientWidth); measure(); const watch = new ResizeObserver(measure); watch.observe(element); return () => watch.disconnect(); }, []);
  return <div className="walk-screen" ref={box}>{width > 0 && children(width)}</div>;
}
