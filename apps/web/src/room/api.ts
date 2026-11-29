import type { RoomReply } from '@party/contracts';
import { seatHeaders } from './test-seat.js';
export class RoomApiError extends Error {
  constructor(error: Extract<RoomReply<never>, { ok: false }>['error']) {
    super(error.code);
    this.existingName = error.existingName;
  }
  readonly existingName: string | undefined;
}
export async function roomApi<T>(path: string, body?: unknown, method: 'POST' | 'PUT' = 'POST', timeoutMs = 8000): Promise<T> {
  const controller = new AbortController(); const timeout = setTimeout(() => controller.abort(new DOMException('No answer in time', 'TimeoutError')), timeoutMs);
  try {
    const response = await fetch(path, { method: body === undefined ? 'GET' : method, credentials: 'same-origin', headers: { 'x-party-request': '1', ...seatHeaders(), ...(body === undefined ? {} : { 'content-type': 'application/json' }) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: controller.signal });
    const reply = await response.json() as RoomReply<T>;
    if (!reply.ok) throw new RoomApiError(reply.error); return reply.data;
  } finally { clearTimeout(timeout); }
}
export function newId() { return crypto.randomUUID(); }
