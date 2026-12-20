import type { Translate, TextKeyOf } from '../../i18n/texts.js';
import { SIGNED_OUT_TEXT } from '../../owner/owner-session.js';

const CODES = {
  AUTH_UNAVAILABLE: 'errorNoOwner', NAME_TAKEN: 'errorNameTaken', INVALID_COMMAND: 'errorName', NOT_FOUND: 'errorGone',
  GROUP_FULL: 'errorGroupFull', RATE_LIMITED: 'errorTooMany', INVALID_STATE: 'errorRoleInUse',
} as const satisfies Record<string, TextKeyOf<'admin-people'>>;
/** What went wrong, in words, for the People pages' dialogs and lists. */
export function explainPeople(t: Translate<TextKeyOf<'admin-people'>>, cause: unknown) {
  const code = cause instanceof Error ? cause.message : '';
  if (code === 'UNAUTHORIZED') return SIGNED_OUT_TEXT;
  return code in CODES ? t(CODES[code as keyof typeof CODES]) : t('errorServer');
}
