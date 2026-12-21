import { z } from 'zod';
import { GameIdSchema } from './game.js';

/** Admin → Live rooms: every room still open, whose it is and how busy. */
export const AdminRoomsSchema = z.object({ rooms: z.array(z.object({
  sessionId: GameIdSchema, roomCode: z.string().nullable(), title: z.string(), status: z.enum(['LOBBY', 'RUNNING', 'PAUSED', 'FINISHED']),
  // `game`: a room the owner opened; `rehearsal`: an editor's or the owner's practice room; `tryout`: the minigame tryout; `arcade`: an arcade round.
  kind: z.enum(['game', 'rehearsal', 'tryout', 'arcade']), players: z.number().int().min(0),
  openedAt: z.string().datetime(), lastActiveAt: z.string().datetime(), yours: z.boolean(),
  // Board Adm_rooms' Host and second line: who runs it (null: the owner), the round it is in, an arcade round's
  // minigame and whether the test bench is open.
  host: z.string().nullable(), round: z.number().int().positive().nullable(), game: z.string().nullable(), testBench: z.boolean(),
}).strict()) }).strict();
export type AdminRooms = z.infer<typeof AdminRoomsSchema>;

/**
 * The admin sidebar's counts (step 9.1): people and roles, feedback still open (new, planned or in progress),
 * games open now (not rehearsals, tryouts or arcade rounds) and Health parts that are not ok; null when the server cannot tell.
 */
export const AdminCountsSchema = z.object({
  people: z.number().int().nonnegative(), roles: z.number().int().nonnegative(), openFeedback: z.number().int().nonnegative(),
  liveRooms: z.number().int().nonnegative(), healthWarnings: z.number().int().nonnegative().nullable(),
}).strict();
export type AdminCounts = z.infer<typeof AdminCountsSchema>;

/**
 * Admin → Storage (board Adm_storage): what the server keeps, in bytes, in five parts: the media library's files,
 * room history (the rooms' tables), players' uploads (files), device logs and the rest of the database. `canGo`:
 * what Clean up would remove now (files and their bytes, old room updates). `disk`: free space where files are kept.
 */
export const STORAGE_PARTS = ['library', 'history', 'uploads', 'logs', 'database'] as const;
const Bytes = z.number().nonnegative();
export const AdminStorageSchema = z.object({
  parts: z.object({ library: Bytes, history: Bytes, uploads: Bytes, logs: Bytes, database: Bytes }).strict(),
  libraryFiles: z.number().int().nonnegative(), uploadFiles: z.number().int().nonnegative(),
  canGo: z.object({ files: z.number().int().nonnegative(), bytes: Bytes, updates: z.number().int().nonnegative() }).strict(),
  disk: z.object({ free: Bytes, total: Bytes }).strict().nullable(), retentionDays: z.number().int(),
}).strict();
export type AdminStorage = z.infer<typeof AdminStorageSchema>;
/** What Clean up removed: files and their bytes, unfinished uploads, old room updates. */
export const AdminCleanUpSchema = z.object({ removed: z.number().int(), bytes: Bytes, partials: z.number().int(), updates: z.number().int() }).strict();
export type AdminCleanUp = z.infer<typeof AdminCleanUpSchema>;

/** Admin → Action log: newest first, kept for ACTION_LOG_DAYS (owner, 21 Dec 2026). */
export const ACTION_LOG_DAYS = 90;
export const AdminActionListSchema = z.object({ actions: z.array(z.object({
  id: GameIdSchema, at: z.string().datetime(), actor: z.string(), byOwner: z.boolean(), action: z.string(), subject: z.string(),
}).strict()) }).strict();
export type AdminActionList = z.infer<typeof AdminActionListSchema>;

/**
 * Admin → Health: how the server is doing now (board Adm_health): six parts, each with a verdict (ok, check, problem),
 * its one number for the card (`value`; null when not known) and the numbers behind it (`facts`).
 * Parts: server (uptime share of the last 30 days), database (answer time, ms), answers (median server answer over
 * the last hour, ms), rooms (room updates waiting), reconnects (last hour), errors (unreviewed server errors, 24 h).
 */
export const HEALTH_PARTS = ['server', 'database', 'answers', 'rooms', 'reconnects', 'errors'] as const;
export const HEALTH_LEVELS = ['ok', 'check', 'problem'] as const;
const HealthCount = z.number().int().nonnegative();
export const AdminHealthRecoverySchema = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('retry-updates') }),
  z.strictObject({ action: z.literal('clear-finished-updates') }),
  z.strictObject({ action: z.literal('review-problems'), checkedAt: z.iso.datetime() }),
]);
export const AdminHealthSchema = z.object({
  checkedAt: z.string().datetime(), version: z.string(), level: z.enum(HEALTH_LEVELS), uptimeSeconds: z.number().nonnegative(),
  parts: z.array(z.object({ key: z.enum(HEALTH_PARTS), level: z.enum(HEALTH_LEVELS), value: z.number().nullable(),
    facts: z.array(z.object({ label: z.string(), value: z.string() }).strict()) }).strict()),
  recovery: z.strictObject({ retryable: HealthCount, obsolete: HealthCount, unreviewed: HealthCount }).optional(),
}).strict();
export type AdminHealth = z.infer<typeof AdminHealthSchema>;
