import { translate, type TextKeyOf } from '../i18n/texts.js';

export type MomentText = TextKeyOf<'small-moments'>;
export const momentText = (key: MomentText, values?: Record<string, string | number>) => translate('small-moments', key, values);
