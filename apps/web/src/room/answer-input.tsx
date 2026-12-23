import { AnswerOptionLabel } from '../presentation/scene-text.js';
import { useRef, useState, type PointerEvent } from 'react';
import type { RoomSnapshot, SubmissionValue } from '@party/contracts';
import { MediaUpload, type UploadedMedia } from './media-upload.js';
import { answerFit } from './answer-fit.js';
import { answerMark, choiceLayout, tileColumns } from '@party/contracts';
import { Icon } from '../presentation/icons.js';
import { useLook } from '../presentation/look.js';
import { translate, type TextKeyOf } from '../i18n/texts.js';
const p = (key: TextKeyOf<'play'>, values?: Record<string, string | number>) => translate('play', key, values);
import { Mark } from '../presentation/mark-icons.js';
import { NumberGuess, startGuess } from './number-input.js';

type Input = NonNullable<NonNullable<RoomSnapshot['view']['stage']>['input']>;
export interface Draft { text: string; order: string[]; media?: UploadedMedia | undefined; number?: number | undefined }
export const emptyDraft = (input: Input | null | undefined): Draft => ({ text: '', order: input?.kind === 'order' ? input.items.map(item => item.key) : [],
  ...(input?.kind === 'number' ? { number: startGuess(input) } : {}) });
export function draftValue(input: Input, draft: Draft): SubmissionValue | null {
  if (input.kind === 'choice') return draft.text ? { kind: 'choice', choiceKey: draft.text } : null;
  if (input.kind === 'text') return draft.text.trim() ? { kind: 'text', text: draft.text } : null;
  if (input.kind === 'order') return draft.order.length === input.items.length ? { kind: 'order', keys: draft.order } : null;
  if (input.kind === 'media') return draft.media ? { kind: 'media', assetId: draft.media.assetId, ...(draft.media.durationMs ? { durationMs: draft.media.durationMs } : {}) } : null;
  if (input.kind === 'number') return draft.number !== undefined ? { kind: 'number', value: draft.number } : null;
  return null;
}


/** The answer control for one round. Which one appears is set per round in the game. */
/**
 * `onPick`: the room saves an answer on the tap (the choice is sent at once). `saved`: an answer is in, so the others dim.
 * `locked`: nothing can be chosen (any more).
 */
export function AnswerInput({ sessionId, input, draft, onChange, legend, route = false, onPick, saved = false, locked = false, card, pickedBy }: {
  sessionId: string; input: Input; draft: Draft; onChange: (draft: Draft) => void; legend?: string; route?: boolean; onPick?: ((choiceKey: string) => void) | undefined; saved?: boolean; locked?: boolean;
  /** A writing round on the boards' card (board QPhone_text): a line inside the card, next to the count, and a tip under it. */
  card?: { note: string; tip?: string | undefined } | undefined;
  /** A team member's phone (board QPhone_memberIn): the captain's pick says who picked it, in place of the tick. */
  pickedBy?: string | undefined;
}) {
  const { theme, text: t } = useLook(); legend ??= t('answer.legend');
  if (input.kind === 'choice') {
    const pick = (key: string) => { onChange({ ...draft, text: key }); onPick?.(key); };
    // A route vote is a fork in the road: big tiles with arrows, always, so it is clear a direction is being chosen.
    if (route) return <fieldset className="tiles route-tiles" style={answerFit(input.options.map(option => option.label))}><legend>{legend}</legend>{input.options.map((option, index) => <label className="tile" key={option.key}>
      <input type="radio" name="answer" value={option.key} checked={draft.text === option.key} disabled={locked} onChange={() => pick(option.key)} />
      {(() => { const mark = answerMark(theme, index, input.options.length, true); return mark === null ? null : <span className="answer-mark route-arrow" aria-hidden="true"><Mark text={mark} /></span>; })()}<AnswerOptionLabel option={option} /></label>)}</fieldset>;
    // A question (canvas page 17): tiles two across (three answers under each other), or a list; the author's layout, else by the number of answers.
    const tiles = choiceLayout(input) === 'tiles';
    // (The grid is a box inside the fieldset: a fieldset does not stretch its rows to the height it is given.)
    return <fieldset className={tiles ? 'tiles q-answers' : 'q-answers'}><legend>{legend}</legend><div className={tiles ? 'q-tiles' : 'q-list'} data-fit-same data-columns={tiles ? tileColumns(input.options.length) : undefined} data-saved={saved || undefined}>{input.options.map((option, index) => {
      const on = draft.text === option.key; const mark = answerMark(theme, index, input.options.length);
      return <label className={tiles ? 'tile' : 'choice q-row'} key={option.key} data-on={on || undefined} data-fit-text={tiles ? 'line' : undefined}>
        <input type="radio" name="answer" value={option.key} checked={on} disabled={locked} onChange={() => pick(option.key)} />
        {tiles ? mark !== null && <span className="answer-mark tile-mark" aria-hidden="true"><Mark text={mark} /></span>
          : <span className="q-row-mark" aria-hidden="true">{mark !== null && <Mark text={mark} />}</span>}
        <AnswerOptionLabel option={option} />
        {tiles ? on && (pickedBy ? <span className="tile-picked"><Icon name="crown" size={14} />{pickedBy}</span> : <span className="tile-tick" aria-hidden="true"><Icon name="check" size={16} /></span>) : <span className="q-row-dot" aria-hidden="true">{on && <Icon name="check" size={13} />}</span>}
      </label>; })}</div></fieldset>;
  }
  if (input.kind === 'text' && card) return <><label className="q-text-card"><span className="visually-hidden">{legend}</span><textarea value={draft.text} readOnly={locked} onChange={event => onChange({ ...draft, text: event.target.value })} maxLength={input.maxLength} />
      <span className="q-text-foot"><span className="q-text-note">{card.note}</span>
        <span className={`char-count${draft.text.length >= input.maxLength ? ' full' : ''}`} aria-live={draft.text.length >= input.maxLength * 0.8 ? 'polite' : 'off'}>{draft.text.length} / {input.maxLength}</span></span></label>
    {card.tip && <p className="q-text-tip">{card.tip}</p>}</>;
  if (input.kind === 'text') return <><label>{legend}<textarea value={draft.text} readOnly={locked} onChange={event => onChange({ ...draft, text: event.target.value })} maxLength={input.maxLength} /></label>
    {/* How much room is left, so the limit never comes as a surprise. */}
    <span className={`char-count${draft.text.length >= input.maxLength ? ' full' : ''}`} aria-live={draft.text.length >= input.maxLength * 0.8 ? 'polite' : 'off'}>{draft.text.length} / {input.maxLength}</span></>;
  if (input.kind === 'order') return <OrderInput order={draft.order} items={input.items} onChange={order => onChange({ ...draft, order })} />;
  if (input.kind === 'number') return <NumberGuess input={input} value={draft.number ?? startGuess(input)} locked={locked} onChange={number => onChange({ ...draft, number })} />;
  if (input.kind === 'media') return <MediaUpload sessionId={sessionId} accept={input.accept} value={draft.media} onChange={media => onChange({ ...draft, media })} />;
  return <p>{p('noDrawing')}</p>;
}

function OrderInput({ order, items, onChange }: { order: string[]; items: Extract<Input, { kind: 'order' }>['items']; onChange: (order: string[]) => void }) {
  const labels = new Map(items.map(item => [item.key, item.label]));
  const list = useRef<HTMLOListElement>(null);
  const active = useRef<{ pointer: number; from: number } | null>(null);
  const [preview, setPreview] = useState<{ from: number; to: number } | null>(null);

  const move = (from: number, to: number) => {
    if (from === to) return;
    const next = [...order];
    const [key] = next.splice(from, 1);
    next.splice(to, 0, key!);
    onChange(next);
  };
  const target = ({ clientX, clientY }: PointerEvent) => {
    const element = list.current;
    if (!element) return null;
    const bounds = element.getBoundingClientRect();
    if (clientX < bounds.left || clientX > bounds.right || clientY < bounds.top || clientY > bounds.bottom) return null;
    const rows = Array.from(element.children);
    const at = rows.findIndex(row => clientY <= row.getBoundingClientRect().bottom);
    return at < 0 ? rows.length - 1 : at;
  };
  const start = (event: PointerEvent<HTMLSpanElement>, from: number) => {
    if (active.current || !event.isPrimary || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    active.current = { pointer: event.pointerId, from };
    setPreview({ from, to: from });
  };
  const track = (event: PointerEvent) => {
    const drag = active.current;
    if (drag?.pointer !== event.pointerId) return;
    setPreview({ from: drag.from, to: target(event) ?? drag.from });
  };
  const finish = (event: PointerEvent, drop = false) => {
    const drag = active.current;
    if (drag?.pointer !== event.pointerId) return;
    active.current = null;
    setPreview(null);
    const to = drop ? target(event) : null;
    if (to !== null) move(drag.from, to);
  };

  return <fieldset><legend>{p('privateOrder')}</legend><p className="order-hint">{p('orderDrag')}</p>
    <ol ref={list} className="order-list">{order.map((key, index) => <li key={key} data-dragging={preview?.from === index || undefined}
      data-drop={preview?.to === index && preview.from !== index ? index < preview.from ? 'before' : 'after' : undefined}>
      <span className="order-label" onPointerDown={event => start(event, index)} onPointerMove={track}
        onPointerUp={event => finish(event, true)} onPointerCancel={event => finish(event)} onLostPointerCapture={event => finish(event)}>
        <span className="order-grip" aria-hidden="true" />{labels.get(key)}
      </span>
      <button type="button" className="order-move order-up" disabled={index === 0} aria-label={p('moveUp', { item: labels.get(key) ?? key })} onClick={() => move(index, index - 1)}><Icon name="chevron-up" size={16} /></button>
      <button type="button" className="order-move order-down" disabled={index === order.length - 1} aria-label={p('moveDown', { item: labels.get(key) ?? key })} onClick={() => move(index, index + 1)}><Icon name="chevron-down" size={16} /></button>
    </li>)}</ol><span className="visually-hidden" role="status">{order.map(key => labels.get(key)).join(', ')}</span></fieldset>;
}
