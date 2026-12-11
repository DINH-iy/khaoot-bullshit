import { translate, type TextKeyOf } from '../i18n/texts.js';

/** A duel game's text (group `head-to-head` in i18n/texts.json); lists joined by | are split by `listItem`. */
export const h = (key: TextKeyOf<'head-to-head'>, values?: Record<string, string | number>) => translate('head-to-head', key, values);
export const listItem = (key: 'picks' | 'pieces', index: number) => h(key).split('|')[index] ?? '';
