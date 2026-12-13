import { z } from 'zod';
import { GameIdSchema } from './game.js';

/**
 * Answers people gave before the game (Who wrote this? with `beforeGame`): the host uploads a form or sheet export in
 * the room; the browser reads the file (before-answers.ts in the web app) and sends one entry per answer.
 */
export const MAX_BEFORE_ANSWERS = 300;
export const BeforeAnswerInputSchema = z.object({ name: z.string().trim().min(1).max(60), question: z.string().trim().max(200), text: z.string().trim().min(1).max(500) }).strict();
/**
 * The file itself, as uploaded (CSV or Excel), to keep in the media library: its name and its bytes in base64. The
 * server checks what it is from its first bytes.
 */
export const MAX_SHEET_BYTES = 2 * 1024 * 1024;
export const SheetFileSchema = z.object({ name: z.string().trim().min(1).max(120), data: z.base64().max(Math.ceil(MAX_SHEET_BYTES / 3) * 4) }).strict();
/** A spreadsheet of answers into the media library (the editor's Who wrote this? scene, or the library itself). */
export const SheetUploadSchema = z.object({ file: SheetFileSchema, entries: z.array(BeforeAnswerInputSchema).min(1).max(MAX_BEFORE_ANSWERS) }).strict();
/**
 * The room's answers: read from a file (`entries`, with the file to keep in the library), or one of the library's
 * spreadsheets (`sheetId`). An empty list takes them away.
 */
export const BeforeAnswersUploadSchema = z.union([
  z.object({ entries: z.array(BeforeAnswerInputSchema).max(MAX_BEFORE_ANSWERS), file: SheetFileSchema.optional() }).strict(),
  z.object({ sheetId: GameIdSchema }).strict(),
]);
/** A library spreadsheet of answers, as the room's host may pick it. */
export const AnswerSheetSchema = z.object({ id: GameIdSchema, name: z.string().max(120), answers: z.number().int().min(0), createdAt: z.string() }).strict();
export type AnswerSheet = z.infer<typeof AnswerSheetSchema>;
export type BeforeAnswerInput = z.infer<typeof BeforeAnswerInputSchema>;
// As the room keeps them: each answer with its own id (its card) and one id per person (their name to pick when no player has it).
export const BeforeAnswerSchema = BeforeAnswerInputSchema.extend({ id: GameIdSchema, personId: GameIdSchema }).strict();
export type BeforeAnswer = z.infer<typeof BeforeAnswerSchema>;

/** A name as it is compared: no accents, no case, single spaces. */
export const nameKey = (name: string) => name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();

/**
 * The player a name from the file belongs to: the same name, else the one player whose name is that name's first word
 * (“Sam” for “Sam de Vries”) or whose first word it is. Null when no player, or more than one, fits.
 */
export function matchName<T extends { id: string; displayName: string }>(name: string, players: readonly T[]): T | null {
  const wanted = nameKey(name);
  const same = players.filter(player => nameKey(player.displayName) === wanted);
  if (same.length === 1) return same[0]!;
  if (same.length > 1) return null;
  const first = (value: string) => value.split(' ')[0] ?? value;
  const near = players.filter(player => { const key = nameKey(player.displayName); return key === first(wanted) || first(key) === wanted; });
  return near.length === 1 ? near[0]! : null;
}
