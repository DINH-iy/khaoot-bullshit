import { translate, type TextKeyOf } from '../i18n/texts.js';
import type { Closing } from './moment.js';

export type BeforeText = TextKeyOf<'before-results'>;
export const beforeText = (key: BeforeText, values?: Record<string, string | number>) => translate('before-results', key, values);
/** The question of a game: for a room, for one player, and for teams. Left out: the same as for a room. */
export interface Question { all: BeforeText; one?: BeforeText; teams?: BeforeText; /** Only two teams (“faster”). */ two?: BeforeText }
export function questionFor(question: Question, people: number, teams: number, values?: Record<string, string | number>): string {
  const key = teams > 1 ? (teams === 2 ? question.two : undefined) ?? question.teams ?? question.all : people === 1 ? question.one ?? question.all : question.all;
  return beforeText(key, values);
}
/** What the stamp says. Tap race always runs until its time is up: its phones send at the end. */
export const stampWords = (closing: Closing, untilTheEnd: boolean) => beforeText(closing.by === 'host' ? 'stampHost' : closing.by === 'time' || untilTheEnd ? 'stampTime' : 'stampAll');
