import { translate, type TextKeyOf } from '../i18n/texts.js';
import type { NextSceneKey } from '@party/contracts';

export type NextSceneText = TextKeyOf<'next-scene'>;
export const nextSceneText = (key: NextSceneText, values?: Record<string, string | number>) => translate('next-scene', key, values);
/** An animation's name, and what it does in a few words. */
export const nextSceneName = (key: NextSceneKey) => nextSceneText(`name.${key}`);
export const nextSceneAbout = (key: NextSceneKey) => nextSceneText(`about.${key}`);
