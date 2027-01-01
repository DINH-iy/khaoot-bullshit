import { LibraryItemSchema, type LibraryItem } from '@party/contracts';

/** A library picture's longest side at most (a 4K TV shows it sharp; phones get a fraction of the original). */
export const PICTURE_MAX_SIDE = 2560;
/** Worth a smaller copy: a still picture over this size (the media library's *Make pictures smaller*). */
export const LARGE_PICTURE_BYTES = 1024 * 1024;

/**
 * A still picture redrawn at most PICTURE_MAX_SIDE on its longest side, as WebP (transparency kept): owner, 1 Jan 2027,
 * so a game's pictures load quickly on phones and the shared screen. Null when it would not be clearly smaller, when the
 * browser cannot write WebP, or for a GIF (it may move). The server checks the bytes again.
 */
export async function shrinkPicture(file: Blob): Promise<Blob | null> {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return null;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, PICTURE_MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d'); if (!context) { bitmap.close(); return null; }
    context.imageSmoothingQuality = 'high'; context.drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close();
    const blob = await new Promise<Blob | null>(done => canvas.toBlob(done, 'image/webp', 0.86));
    return blob && blob.type === 'image/webp' && blob.size < file.size * 0.9 ? blob : null;
  } catch { return null; }
}

async function sendToLibrary(path: string, body: Blob): Promise<LibraryItem> {
  const response = await fetch(path, {
    method: 'POST', credentials: 'same-origin',
    headers: { 'x-party-request': '1', 'content-type': 'application/octet-stream' }, body,
  });
  const reply = await response.json().catch(() => ({ ok: false, error: { code: response.status === 413 ? 'FILE_TOO_LARGE' : 'GAME_UNAVAILABLE' } })) as {
    ok: boolean; data?: unknown; error?: { code: string };
  };
  if (!reply.ok) throw new Error(reply.error?.code ?? 'GAME_UNAVAILABLE');
  return LibraryItemSchema.parse(reply.data);
}

/** Uploads the file itself to the shared media library, which validates the bytes; a still picture goes smaller first. */
export async function uploadLibraryFile(file: File, kind?: 'audio'): Promise<LibraryItem> {
  const query = new URLSearchParams({ name: file.name, ...(kind ? { kind } : {}) });
  const smaller = kind ? null : await shrinkPicture(file);
  return sendToLibrary(`/api/host/media?${query}`, smaller ?? file);
}

/** A library picture already there, made smaller in this browser and put back under the same id. Null: it was small enough. */
export async function makeLibraryPictureSmaller(id: string): Promise<LibraryItem | null> {
  const response = await fetch(`/api/media/${id}`, { credentials: 'same-origin' });
  if (!response.ok) throw new Error('GAME_UNAVAILABLE');
  const smaller = await shrinkPicture(await response.blob());
  return smaller ? sendToLibrary(`/api/host/media/${id}/smaller`, smaller) : null;
}
