import { z } from 'zod';
import { DRAW_FRAMES_MAX, PartSchema } from './minigames/draw-together/draw-together.js';
import { GameIdSchema } from './game.js';
import { PlayerLookSchema } from './players.js';

const SignedMilliSchema = z.string().regex(/^-?(0|[1-9][0-9]*)$/);

/**
 * The gallery of a finished game (owner, 20 Dec 2026): everything players made in it, for everyone who played
 * and for the host, each item with who made it, to look at and download. Files are fetched from the room
 * (`/api/rooms/<session>/assets/<asset>`) by those who were in it, or from the owner's played games afterwards.
 */
export const GALLERY_KINDS = ['image', 'gif', 'video', 'drawing', 'audio', 'text'] as const;
export const GalleryItemSchema = z.object({
  id: GameIdSchema, kind: z.enum(GALLERY_KINDS),
  // The player's name, or the team's for a team answer or a relay drawing.
  by: z.string().max(200),
  // The stored file; a relay drawing is its turns, drawn on top of each other in order.
  assetIds: z.array(GameIdSchema).max(60).optional(),
  contentType: z.string().max(64).optional(),
  // A written answer.
  text: z.string().max(2000).optional(),
  // The maker's own line with a picture, video or drawing (page 41).
  caption: z.string().max(80).optional(),
  // A video's length as the phone measured it when sending (videos sent from 23 Dec 2026 on).
  durationMs: z.number().int().min(1).max(600_000).optional(),
  // One scene of Draw together: its parts with their pictures (they move when there is more than one), and everyone who drew it.
  film: z.object({ parts: z.array(PartSchema.extend({ assets: z.array(GameIdSchema).max(DRAW_FRAMES_MAX) }).strict()).max(64), by: z.array(z.string().max(200)).max(64) }).strict().optional(),
  // The player who made it (a team's item has none): their face comes from `faces`.
  playerId: GameIdSchema.optional(),
}).strict();
export type GalleryItem = z.infer<typeof GalleryItemSchema>;

export const GalleryRoundSchema = z.object({
  number: z.number().int().min(1), title: z.string().max(2000), items: z.array(GalleryItemSchema).max(500),
}).strict();
export const GallerySchema = z.object({
  sessionId: GameIdSchema, title: z.string().max(160), startedAt: z.iso.datetime(), endedAt: z.iso.datetime().nullable(),
  // Until when the files are kept (the server's clean-up removes them afterwards; the gallery then has no files).
  keptUntil: z.iso.datetime().nullable(),
  rounds: z.array(GalleryRoundSchema).max(500),
  pictures: z.array(GalleryItemSchema).max(500),
  sounds: z.array(GalleryItemSchema).max(100),
  chat: z.array(GalleryItemSchema).max(500),
  // How many played, and each player's face for the items they made (page 41).
  playerCount: z.number().int().min(0).optional(),
  faces: z.array(z.object({ playerId: GameIdSchema, look: PlayerLookSchema }).strict()).max(500).optional(),
  results: z.object({
    players: z.array(z.object({ name: z.string().max(60), place: z.number().int().min(1), amountMilli: SignedMilliSchema }).strict()).max(500),
    teams: z.array(z.object({ name: z.string().max(60), amountMilli: SignedMilliSchema }).strict()).max(60),
    awards: z.array(z.object({ title: z.string().max(120), names: z.array(z.string().max(60)).max(500), value: z.string().max(60) }).strict()).max(60),
  }).strict(),
}).strict();
export type Gallery = z.infer<typeof GallerySchema>;

/** The owner's finished games: My games → Played games. `keptUntil`: null once its files are gone (its answers stay). */
export const PlayedRoomsSchema = z.array(z.object({
  sessionId: GameIdSchema, title: z.string().max(160), endedAt: z.iso.datetime(), keptUntil: z.iso.datetime().nullable(),
  players: z.number().int().min(0), files: z.number().int().min(0),
}).strict()).max(500);
export type PlayedRooms = z.infer<typeof PlayedRoomsSchema>;

/** Every answer of a played game: a column per question, a row per player (or team) with their answer to each, null for none. */
export const PlayedAnswersSchema = z.object({
  title: z.string().max(160), endedAt: z.iso.datetime(), questions: z.array(z.string()),
  rows: z.array(z.object({ name: z.string().max(60), answers: z.array(z.string().nullable()) }).strict()),
}).strict();
export type PlayedAnswers = z.infer<typeof PlayedAnswersSchema>;
