import { useEffect, useState } from 'react';
import type { IconName } from '../../presentation/icons.js';
import { modLabel } from '../flow/zoom-shortcuts.js';

// What the editor's frame shows, worked out once in editor-shell.tsx and drawn by the desktop bar, the command
// menu and the phone bar with its sheets (top-bar.tsx, command-menu.tsx, phone-bar.tsx).
export type BarView = 'flow' | 'scene' | 'look';
export type BarPanel = 'command' | 'rehearse' | 'publish' | 'menu' | 'problems' | 'people' | null;

/** One row of a menu or sheet: an action (`run`) or a link (`href`). `head` starts a named group above it. */
export interface BarRow {
  key: string; icon: IconName; label: string; sub?: string; kbd?: string; disabled?: boolean; href?: string; run?: () => void;
  checked?: boolean; problems?: number; head?: string; separated?: boolean;
  /** On a phone sheet, where the words differ from the laptop menu. */
  phone?: { label: string; sub: string };
}
export interface ProblemRow { key: string; scene: string; message: string; go: () => void }
export interface PublishModel {
  title: string; sub: string; phoneSub: string;
  mayPublish: boolean; publishLabel: string; canPublish: boolean; publish: () => void;
  mayPlay: boolean; playLabel: string; canPlay: boolean; play: () => void;
}
export interface Command { key: string; group: 'scenes' | 'add' | 'game' | 'goTo'; icon: IconName; label: string; hint?: string; kbd?: string; disabled?: boolean; run: () => void; always?: boolean }

const mac = modLabel === '⌘';
/** "Ctrl + Shift + L" as the bar shows keys: "Ctrl Shift L", or "⌘⇧L" on a Mac. */
export const barKeys = (label: string) => mac ? label.replace(/Shift/g, '⇧').replace(/Alt/g, '⌥').replace(/ \+ /g, '') : label.replace(/ \+ /g, ' ');
/** The frame's own keys, per platform (DESIGN.md §5). */
export const KEYS = {
  search: barKeys(`${modLabel} + K`), settings: barKeys(`${modLabel} + ,`), save: barKeys(`${modLabel} + S`), view: barKeys('Shift + V'), publish: barKeys('Shift + P'), music: barKeys('Shift + M'),
  rehearse: 'R', fromScene: barKeys('Shift + R'), addQuiz: 'A Q', addVote: 'A V', addGame: 'A M', flow: 'G F', scene: 'G S', look: 'G L',
} as const;

/** Whether the window is phone-sized: the bar becomes the phone bar with sheets (board EditorPhone). */
export const PHONE = '(max-width: 700px)';
export function useMatches(query: string) {
  const [matches, setMatches] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const media = matchMedia(query); const update = () => setMatches(media.matches);
    media.addEventListener('change', update); update();
    return () => media.removeEventListener('change', update);
  }, [query]);
  return matches;
}
