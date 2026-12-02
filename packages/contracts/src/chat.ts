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
}).strict();
/** The most a chat photo may weigh (the phone sends a JPEG of at most 1280 px). */
export const CHAT_PICTURE_MAX_BYTES = 1_500_000;
export const ChatViewSchema = z.object({
  messages: z.array(ChatMessageSchema).max(100), canTeam: z.boolean(), muted: z.array(z.uuid()),
}).strict();
export type ChatMessage = z.infer<typeof ChatMessageSchema>;
