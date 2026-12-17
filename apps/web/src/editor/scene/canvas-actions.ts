import { createContext, useContext } from 'react';
import type { RoundPart } from '@party/contracts';
import type { Stage } from '../model.js';
import { sceneTextBoxes, type HeadChip, type SceneTextTarget } from './text-edits.js';
import { translate } from '../../i18n/texts.js';
import { roundPartOf } from './round-parts.js';
import { sceneSlideImages } from './slide-image-edits.js';
import type { CanvasItem } from './layout-reset.js';

/**
 * What the scene canvas's tools share (the toolbar over a selected item, the panel's Layout part, the canvas's
 * right-click menu and the command menu): one Reset, one Undo toast. Provided by the Scene editor.
 */
export interface CanvasActions {
  /** Puts one item back in its own place, or with no item every item of the current part. Shows Undo. */
  reset: (item?: CanvasItem) => void;
  /** A short message with Undo, after a change made from the canvas (such as removing a picture). */
  notify: (text: string) => void;
  deselect: () => void;
  /** The texts the shared screen shrinks a lot now (small-texts.ts), and Suggest a fit for one of them. */
  small?: readonly (CanvasItem | 'answers')[];
  fit?: (item: SceneTextTarget | 'answers') => void;
}

export const CanvasActionsContext = createContext<CanvasActions | undefined>(undefined);
export const useCanvasActions = () => useContext(CanvasActionsContext);

type Translate = (key: 'question' | 'title' | 'timer' | 'scoreChip' | 'captainsLine' | 'media' | 'answer' | 'picture' | 'textBox' | `roundPart_${RoundPart}`, values?: Record<string, string | number>) => string;

/** How an item is called in the toolbar, the menus and the Undo toast. */
export function canvasItemName(stage: Stage, item: CanvasItem, t: Translate): string {
  if (item === 'promptStyle') return t('question');
  if (item === 'titleStyle') return t('title');
  if (item === 'timer') return t('timer');
  if (item === 'chip') return t('scoreChip');
  if (item === 'captains') return t('captainsLine');
  if (item.startsWith('head:')) return translate('scene-chips', item.slice(5) as HeadChip);
  if (item === 'media') return t('media');
  if (item.startsWith('round:')) return t(`roundPart_${roundPartOf(item)!}`);
  if (item.startsWith('answer:')) {
    const options = (stage['input'] as { options?: { key: string }[] } | undefined)?.options ?? [];
    return t('answer', { number: options.findIndex(option => `answer:${option.key}` === item) + 1 });
  }
  if (item.startsWith('image:')) return t('picture', { number: sceneSlideImages(stage).findIndex(image => `image:${image.key}` === item) + 1 });
  return t('textBox', { number: sceneTextBoxes(stage).findIndex(box => `box:${box.key}` === item) + 1 });
}
