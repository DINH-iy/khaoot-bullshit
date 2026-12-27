import { useLayoutEffect, useRef, type RefObject } from 'react';
import type { SceneTextStyle } from '@party/contracts';
import type { Stage } from '../../model.js';
import { slidePercent } from '../../../presentation/slide-object.js';
import { placePrimaryText, placeSlideTextBox, primaryTextPlacement, sceneTextBoxes, sceneTextStyle, updateTextFormat, type SceneTextTarget } from '../text-edits.js';
import { frameOn, measureText, shownFit, slideOf, textFrame } from './text-measure.js';
import { clampScale, growthOf, scaledFormat } from './text-resize.js';
import type { TextChange } from './text-gesture.js';

type Edit = (change: (stage: Stage) => Stage, field: string) => void;

export const textFormatOf = (stage: Stage, target: SceneTextTarget): SceneTextStyle | undefined => target === 'promptStyle' || target === 'titleStyle'
  ? sceneTextStyle(stage, target) ?? {} : sceneTextBoxes(stage).find(box => `box:${box.key}` === target);
export const textPlacementOf = (stage: Stage, target: SceneTextTarget) => target === 'promptStyle' || target === 'titleStyle'
  ? primaryTextPlacement(stage, target) : sceneTextBoxes(stage).find(box => `box:${box.key}` === target)?.placement;

/** Puts a text in its place on the slide and sets the style that goes with it, in one change. */
export function changeText(stage: Stage, target: SceneTextTarget, { placement, format }: Partial<TextChange>): Stage {
  const placed = !placement ? stage : target === 'promptStyle' || target === 'titleStyle'
    ? placePrimaryText(stage, target, { ...primaryTextPlacement(stage, target), ...placement }) : placeSlideTextBox(stage, target.slice(4), placement);
  return format && Object.keys(format).length ? updateTextFormat(placed, target, format) : placed;
}

/** The text an edit changes, by the edit's field; `typed`: its words or style, so the box grows from its top. */
export function textOfField(field: string): { target: SceneTextTarget; typed: boolean } | undefined {
  if (/^prompt(-marks)?$/.test(field)) return { target: 'promptStyle', typed: true };
  if (/^title(-marks)?$/.test(field)) return { target: 'titleStyle', typed: true };
  const format = /^format-(promptStyle|titleStyle|box:.+)$/.exec(field); if (format) return { target: format[1] as SceneTextTarget, typed: true };
  const words = /^textBox-(.+)-(?:text|marks)$/.exec(field); if (words) return { target: `box:${words[1]!}`, typed: true };
  const place = /^(promptStyle|titleStyle)-placement$/.exec(field); if (place) return { target: place[1] as SceneTextTarget, typed: false };
  const layout = /^layout-([^:]+)$/.exec(field); return layout ? { target: `box:${layout[1]!}`, typed: false } : undefined;
}

/**
 * After a text's words, font, size or width change, its box follows (27 Dec 2026): a box with a set height gets the
 * lines the text now needs instead of shrinking it, and a text placed by hand grows down from its top (or up from its
 * bottom, as it is aligned) instead of in both directions. A text that was still shown shrunk in its box (an older game)
 * keeps the size it was shown at. Joined to the edit itself, before the page is drawn: one undo step, no jump.
 */
export function useTextSettle(root: RefObject<HTMLElement | null>, stage: Stage | undefined, edit: Edit): Edit {
  const latest = useRef({ stage, edit }); latest.current = { stage, edit };
  const pending = useRef<{ target: SceneTextTarget; field: string; typed: boolean; top: number; middle: number; bottom: number; fit: number }>(undefined);
  useLayoutEffect(() => {
    const before = pending.current; if (!before) return;
    pending.current = undefined;
    const { target, field, typed } = before;
    const settle = (fit: number) => {
      const { stage: now, edit: change } = latest.current; const frame = textFrame(root.current, target);
      const slide = frame && slideOf(frame); const format = now && textFormatOf(now, target);
      if (!frame || !slide || !format || (format.overflow ?? 'visible') !== 'visible') return;
      const placement = textPlacementOf(now, target);
      if (!placement && format.lines === undefined) return;
      const own = format.scale ?? 100; const scale = format.lines !== undefined && fit < .99 ? clampScale(own * fit) : own;
      const text = measureText(frame, { width: placement ? placement.width * slide.width / 100 : frame.offsetWidth, scale });
      const patch: SceneTextStyle = { ...scaledFormat(format, scale), ...(format.lines !== undefined && text.lines > format.lines ? { lines: Math.min(32, text.lines) } : {}) };
      const height = (format.lines === undefined ? text.height : (patch.lines ?? format.lines) * text.lineHeight) * 100 / slide.height;
      const growth = growthOf(format.verticalAlign);
      const y = slidePercent(growth === 1 ? before.top + height / 2 : growth === -1 ? before.bottom - height / 2 : before.middle);
      const moves = typed && placement && Math.abs(height - (before.bottom - before.top)) > .2 && Math.abs(y - placement.y) > .05;
      if (moves || Object.keys(patch).length) change(current => changeText(current, target, { format: patch, ...(moves ? { placement: { ...placement, y } } : {}) }), field);
    };
    settle(before.fit);
    // A font still on its way: once more with its own letters.
    if (document.fonts?.status === 'loading') void document.fonts.ready.then(() => settle(1));
  });
  return (change, field) => {
    const text = textOfField(field); const frame = text && textFrame(root.current, text.target); const slide = frame && slideOf(frame);
    if (text && frame && slide) {
      const { y, height } = frameOn(slide, frame); const percent = 100 / slide.height;
      pending.current = { ...text, field, middle: y * percent, top: (y - height / 2) * percent, bottom: (y + height / 2) * percent, fit: shownFit(frame) };
    }
    edit(change, field);
  };
}
