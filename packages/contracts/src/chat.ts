import { z } from 'zod';

export const ChatSendSchema = z.discriminatedUnion('channel', [
  z.object({ channel: z.literal('room'), text: z.string().trim().min(1).max(240) }).strict(),
  z.object({ channel: z.literal('team'), text: z.string().trim().min(1).max(240) }).strict(),
  z.object({ channel: z.literal('private'), recipientId: z.uuid(), text: z.string().trim().min(1).max(240) }).strict(),
]);
export type ChatSend = z.infer<typeof ChatSendSchema>;
export const ChatModerationSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('report'), messageId: z.uuid() }).strict(),
  z.object({ action: z.literal('show'), messageId: z.uuid() }).strict(),
  z.object({ action: z.literal('mute'), playerId: z.uuid(), muted: z.boolean() }).strict(),
  // The host takes a picture out of the chat (canvas page 21).
  z.object({ action: z.literal('remove'), messageId: z.uuid() }).strict(),
]);
const ChatMessageSchema = z.object({
  id: z.uuid(), from: z.uuid(), name: z.string().max(40), channel: z.enum(['room', 'team', 'private']),
  text: z.string().max(240), at: z.iso.datetime(), recipientId: z.uuid().optional(), reported: z.literal(true).optional(),
  // A photo sent in the chat (optional, newer servers): fetched from the room, kept only while the chat keeps the message.
  picture: z.object({ id: z.uuid(), width: z.number().int().min(1).max(4096), height: z.number().int().min(1).max(4096) }).strict().optional(),
  // A KLIPY GIF (optional, newer servers): only its KLIPY address; every phone loads it from KLIPY itself.
  gif: z.object({ url: z.string().max(600), width: z.number().int().min(1).max(4096), height: z.number().int().min(1).max(4096) }).strict().optional(),
}).strict();
/** The most a chat photo may weigh (the phone sends a JPEG of at most 1280 px). */
export const CHAT_PICTURE_MAX_BYTES = 1_500_000;
export const ChatViewSchema = z.object({
  messages: z.array(ChatMessageSchema).max(100), canTeam: z.boolean(), muted: z.array(z.uuid()),
  // The owner has added a KLIPY key: players get the GIF button.
  gifs: z.literal(true).optional(),
}).strict();
export type ChatMessage = z.infer<typeof ChatMessageSchema>;

/** KLIPY serves its media from its own https hosts; a chat GIF must be one of those, as KLIPY returned it. */
export function isKlipyUrl(value: string) {
  try { const url = new URL(value); return url.protocol === 'https:' && (url.hostname === 'klipy.com' || url.hostname.endsWith('.klipy.com')) && !url.username && !url.password; }
  catch { return false; }
}
/** A GIF to the whole room: its KLIPY address and size. */
export const ChatGifSendSchema = z.object({
  url: z.string().max(600).refine(isKlipyUrl), width: z.number().int().min(1).max(4096), height: z.number().int().min(1).max(4096),
}).strict();
export type ChatGifSend = z.infer<typeof ChatGifSendSchema>;

/** The owner's KLIPY API keys (Admin → GIFs): several, so a phone can move on when one hits its rate limit. */
export const KLIPY_KEYS_MAX = 10;
export const KlipyKeyAddSchema = z.object({ key: z.string().trim().min(8).max(200).regex(/^[A-Za-z0-9_-]+$/) }).strict();
export const KlipyKeyListSchema = z.array(z.object({ id: z.uuid(), ending: z.string().max(4), addedAt: z.iso.datetime() }).strict()).max(KLIPY_KEYS_MAX);
export type KlipyKeyListed = z.infer<typeof KlipyKeyListSchema>[number];
/** What a phone in a room with chat on gets: the keys, in the order to try them. */
export const KlipyKeysForPhoneSchema = z.object({ keys: z.array(z.string()).max(KLIPY_KEYS_MAX) }).strict();
