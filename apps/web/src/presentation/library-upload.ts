import { LibraryItemSchema, type LibraryItem } from '@party/contracts';

/** Uploads the file itself to the shared media library, which validates the bytes. */
export async function uploadLibraryFile(file: File, kind?: 'audio'): Promise<LibraryItem> {
  const query = new URLSearchParams({ name: file.name, ...(kind ? { kind } : {}) });
  const response = await fetch(`/api/host/media?${query}`, {
    method: 'POST', credentials: 'same-origin',
    headers: { 'x-party-request': '1', 'content-type': 'application/octet-stream' }, body: file,
  });
  const reply = await response.json().catch(() => ({ ok: false, error: { code: response.status === 413 ? 'FILE_TOO_LARGE' : 'GAME_UNAVAILABLE' } })) as {
    ok: boolean; data?: unknown; error?: { code: string };
  };
  if (!reply.ok) throw new Error(reply.error?.code ?? 'GAME_UNAVAILABLE');
  return LibraryItemSchema.parse(reply.data);
}
