import type { CSSProperties } from 'react';
import sprite from './flag-sprite.json';
import spriteUrl from './flag-sprite.webp';

/**
 * The flags of the Places window's Area list (page 55): one small picture with all of them (npm run geo:flags), placed by
 * the dropdown's .ed-dropdown-flag. Only the editor and the host ever import this: a player's phone or the shared screen
 * never loads it, because in Whose flag? it would help them (test/minigames/flag-sprite.test.ts keeps it that way).
 * A country without a flag file (Oman, Saint Barthélemy: their files are not public domain) gets a plain box.
 */
const AT = new Map(sprite.codes.map((code, index) => [code, index]));
export function flagStyle(code: string): CSSProperties {
  const index = AT.get(code); if (index === undefined) return {};
  return { backgroundImage: `url(${spriteUrl})`, '--fx': index % sprite.perRow, '--fy': Math.floor(index / sprite.perRow) } as CSSProperties;
}
