import type { ReactNode } from 'react';
import type { IconName } from '../../controls/icons.js';
import type { Definition, Node, Stage } from '../../model.js';
import type { SceneContentTarget } from '../text-edits.js';
import type { Winner } from './who-wins.js';
import type { SettingKind } from './setting-list.js';

export type MediaStart = 'image' | 'video' | 'audio' | 'youtube';
/** The scene a setting belongs to, and how to change it. The calm screen (page 73) and the steps (page 71) both make one. */
export interface SettingContext {
  definition: Definition; node: Node; index: number; stage: Stage; kind: SettingKind; readOnly: boolean; phone: boolean;
  /** Changes this scene; changes of one field that follow each other are one step in the history. */ edit: (change: (current: Stage) => Stage, field?: string) => void;
  /** Changes anything else in the game: a wheel, the playlist, another scene. */ change: (next: Definition, group?: string, /** Scenes it adds, which get a place on the Flow canvas. */ added?: readonly string[]) => void;
  /** Who wins this round: adds its Vote scene, or takes that away. */ setWinner: (winner: Winner) => void;
  /** Opens another setting of this scene in the same panel. */ open: (key: string) => void;
  /** The library, for the scene's picture, video or song. */ media: { open: boolean; editCurrent: boolean; show: (editCurrent?: boolean, start?: MediaStart) => void; /** What the library opens on. */ start?: MediaStart | undefined; /** The window the library has to be in to be on top of it. */ into?: Element | null | undefined; close: () => void; selected: string | undefined; select: (key?: string) => void; /** Selects the picture on the canvas. */ onCanvas?: (() => void) | undefined };
  texts: { target: SceneContentTarget; select: (target: SceneContentTarget) => void };
  /** In the steps: a scene that was made on the way, whose own steps come after these. */ later?: ((nodeKey: string) => void) | undefined;
  addTeams: (stage: Stage) => void; /** Opens another scene. */ toScene: (key: string) => void; /** Shows this scene in Flow. */ toFlow: () => void; /** Adds a part after this one. */ addPart?: (() => void) | undefined; tryIt?: (() => void) | undefined;
}
export type Edit = SettingContext['edit'];

/** One setting as it stands on the screen: a line with its icon, name and value now, and what opens behind it. */
export interface SettingView {
  key: string; icon: IconName; name: string; /** What it is now; empty for a line that only does something. */ value: string; body: ReactNode;
  /** Shown in its place on the screen itself, with the body behind it (the picture of a cutscene). */ card?: ReactNode;
  /** Words of the game (a title, a language): never marked as "not the standard". */ words?: boolean;
  /** Not at its standard; without it, its fields are compared with those of a new scene. */ own?: boolean;
  /** What does not work yet, in words. */ missing?: string | undefined; /** Does something instead of opening. */ run?: () => void;
}
/** What a setting is worth to a new view. `null`: this scene does not have it now. */
export type SettingMaker = (context: SettingContext) => Omit<SettingView, 'key'> | null;
