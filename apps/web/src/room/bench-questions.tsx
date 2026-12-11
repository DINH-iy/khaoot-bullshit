import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import type { BenchQuestion } from '@party/contracts';
import { Icon } from '../presentation/icons.js';
import { useTexts } from '../i18n/texts.js';
import { popoverOrigin } from '../ui/motion.js';
import { showToast } from '../ui/toasts.js';
import { newId } from './api.js';
import { useRoom } from './use-room.js';
import { rowName } from './host/running-order.js';
import '../ui/motion.css';

/** Keys of the bench (outside the frames): Shift + ← / → for the previous / next question, G then Q for the list (like the editor's G chords). */
export const BENCH_KEYS = { previous: 'Shift + ←', next: 'Shift + →', list: 'G Q' } as const;

/**
 * Question navigation on the test bench (a deliberate addition, DIFFERENCES.md): previous and next as icon buttons
 * around a button that opens every question of the game in a popover; the host screen's running order goes there too.
 * The server decides (`stage.jump`, bench rooms only): the question on screen ends as the host's Next ends it
 * (revealed, its points given), the chosen one starts fresh, and points it gave before are replaced. Phones follow by
 * themselves. Shown only when the room offers it (its host gets `benchQuestions`).
 */
export function BenchQuestions({ sessionId }: { sessionId: string }) {
  const room = useRoom(sessionId);
  const t = useTexts('host-room');
  const questions = room.snapshot?.benchQuestions;
  const view = room.snapshot?.view; const stage = view?.stage;
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null); const list = useRef<HTMLDivElement>(null);
  const at = questions && stage ? questions.findIndex(question => question.nodeKey === stage.nodeKey && question.stageKey === stage.stageKey) : -1;
  const finished = view?.status === 'FINISHED';
  const busy = Boolean(room.pending) || room.saving || room.connection !== 'Connected';
  // From the lobby, Next starts the game at question 1; after the end, Previous goes back to the last question.
  const previous = at > 0 ? at - 1 : finished && questions?.length ? questions.length - 1 : -1;
  const next = at >= 0 ? (questions && at + 1 < questions.length ? at + 1 : -1) : view?.status === 'LOBBY' && questions?.length ? 0 : -1;
  const go = (index: number) => {
    const question = questions?.[index];
    if (!question || !view || busy) return;
    setOpen(false);
    room.send({ formatVersion: 1, type: 'stage.jump', commandId: newId(), sessionId, expectedRevision: view.revision, nodeKey: question.nodeKey, stageKey: question.stageKey });
  };
  const goRef = useRef(go); goRef.current = go;
  const stateRef = useRef({ previous, next }); stateRef.current = { previous, next };

  // A refusal (a vote whose answers were never given, a team round without teams…) says so, and can be put aside.
  const shownMessage = useRef('');
  useEffect(() => {
    if (!room.message || room.message === shownMessage.current) return;
    shownMessage.current = room.message;
    showToast({ id: `bench-jump:${sessionId}`, tone: 'error', text: room.message, ...(room.pending ? { action: { label: 'Cancel', run: () => room.discard() } } : {}) });
  }, [room.message, room.pending, room, sessionId]);

  // Keys on the bench itself (a frame keeps its own keys while it has the focus).
  useEffect(() => {
    let chord = 0;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || target?.closest('input, textarea, select, [contenteditable="true"], [role="combobox"]')) return;
      if (event.shiftKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
        const index = event.key === 'ArrowLeft' ? stateRef.current.previous : stateRef.current.next;
        if (index >= 0) { event.preventDefault(); goRef.current(index); }
        return;
      }
      if (!event.shiftKey && event.key.toLowerCase() === 'g') { chord = Date.now(); return; }
      if (!event.shiftKey && event.key.toLowerCase() === 'q' && Date.now() - chord < 1200) { chord = 0; event.preventDefault(); setOpen(true); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // The list grows from its button, opens with the current question in view and focused, and closes on Escape or a click outside.
  useLayoutEffect(() => {
    const element = list.current; const button = trigger.current;
    if (!open || !element || !button) return;
    element.style.transformOrigin = popoverOrigin(button.getBoundingClientRect(), element.getBoundingClientRect());
    const current = element.querySelector<HTMLButtonElement>('[aria-current="step"]') ?? element.querySelector<HTMLButtonElement>('button');
    current?.scrollIntoView({ block: 'center' }); current?.focus({ preventScroll: true });
    const away = (event: PointerEvent) => { if (!element.contains(event.target as Node) && !button.contains(event.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', away);
    window.addEventListener('blur', () => setOpen(false), { once: true });
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);
  const onListKey = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const items = [...(list.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])];
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    const move = (to: number) => { event.preventDefault(); items[Math.max(0, Math.min(items.length - 1, to))]?.focus(); };
    if (event.key === 'Escape') { event.preventDefault(); setOpen(false); trigger.current?.focus(); }
    else if (event.key === 'ArrowDown') move(index + 1); else if (event.key === 'ArrowUp') move(index - 1);
    else if (event.key === 'Home') move(0); else if (event.key === 'End') move(items.length - 1);
  };

  if (!questions?.length || !view || room.snapshot?.tryout) return null;
  const label = at >= 0 ? `Question ${at + 1} of ${questions.length}` : finished ? 'Game over' : view.status === 'LOBBY' ? 'Not started' : `${questions.length} questions`;
  const name = (question: BenchQuestion) => rowName({ key: question.nodeKey, state: 'next', kind: question.kind, parts: question.parts, ...(question.title ? { title: question.title } : {}), ...(question.game ? { game: question.game } : {}) }, t);
  return <div className="bench-nav" role="group" aria-label="Questions">
    <button type="button" className="bench-ico ui-press" aria-label="Previous question" title={`Previous question (${BENCH_KEYS.previous})`} disabled={busy || previous < 0} onClick={() => go(previous)}><Icon name="chevron-left" size={16} /></button>
    <button ref={trigger} type="button" className="bench-nav-pick ui-press" aria-haspopup="dialog" aria-expanded={open} title={`All questions (${BENCH_KEYS.list})`} onClick={() => setOpen(value => !value)}>
      <Icon name="list-ordered" size={14} /><span className="bench-nav-label">{label}</span><Icon name="chevron-down" size={12} />
    </button>
    <button type="button" className="bench-ico ui-press" aria-label={view.status === 'LOBBY' ? 'Start at question 1' : 'Next question'} title={`Next question (${BENCH_KEYS.next})`} disabled={busy || next < 0} onClick={() => go(next)}><Icon name="chevron-right" size={16} /></button>
    {open && <div ref={list} className="bench-pop ui-pop-in" role="dialog" aria-label="Go to a question" onKeyDown={onListKey}>
      <p className="bench-pop-head"><span>Go to a question</span><span className="bench-pop-keys">{BENCH_KEYS.previous} · {BENCH_KEYS.next}</span></p>
      <div className="bench-pop-list">{questions.map((question, index) => {
        const current = index === at;
        return <button type="button" key={`${question.nodeKey}:${question.stageKey}`} className={`bench-pop-row ui-press${current ? ' is-now' : ''}`} aria-current={current ? 'step' : undefined} disabled={busy} onClick={() => go(index)}>
          <span className="bench-pop-num">{index + 1}</span>
          <span className="bench-pop-text" title={question.prompt}><span className="bench-pop-name">{question.prompt || name(question)}</span>
            <span className="bench-pop-sub">{[question.prompt ? name(question) : '', question.parts > 1 ? `Question ${question.part} of ${question.parts}` : ''].filter(Boolean).join(' · ')}</span></span>
          {current ? <span className="bench-pop-tag">Now</span> : <Icon name={index < at ? 'rotate-cw' : 'chevron-right'} size={14} />}
        </button>;
      })}</div>
      <p className="bench-pop-foot">Leaving a question reveals it and gives its points. Playing one again replaces its points; its answers start fresh.</p>
    </div>}
  </div>;
}
