import { translate, type TextKeyOf } from '../i18n/texts.js';

export type PlayText = TextKeyOf<'while-playing'>;
export const playText = (key: PlayText, values?: Record<string, string | number>) => translate('while-playing', key, values);
