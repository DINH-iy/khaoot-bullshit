import { DRAWING_COLORS, DRAWING_SIZE, strokePath, type Gallery, type GalleryItem, type Stroke } from '@party/contracts';
import { loadDrawing } from '../drawing/drawing-view.js';
import { assetUrl } from '../room/media-upload.js';
import { makeZip, type ZipEntry } from './zip.js';

/** The texts the files are written with (the page passes its own, in the person's language). */
export interface FileWords {
  round: (number: number) => string; pictures: string; sounds: string; chat: string; answers: string; results: string;
  place: string; name: string; points: string; teams: string; awards: string;
}

const EXTENSIONS: Record<string, string> = {
  'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov',
  'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/aac': 'aac', 'audio/ogg': 'ogg', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/flac': 'flac', 'audio/webm': 'weba',
};
/** A name every computer accepts as a file or folder name: no slashes or reserved signs, not too long. */
export function safeName(text: string, fallback = 'untitled') {
  // eslint-disable-next-line no-control-regex
  const clean = text.replace(/[\u0000-\u001f\u007f/\\:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').replace(/^[.\s]+/, '').slice(0, 60).trim();
  return clean || fallback;
}
const extensionOf = (item: GalleryItem) => item.kind === 'drawing' ? 'png' : EXTENSIONS[(item.contentType ?? '').split(';')[0]!.trim().toLowerCase()] ?? 'bin';
const points = (milli: string) => (Number(milli) / 1000).toLocaleString('en');

/** A drawing (a relay drawing is its turns on top of each other) as a PNG, on white as the game shows it. */
export async function drawingPng(sessionId: string, assetIds: readonly string[]): Promise<Blob> {
  const drawings = await Promise.all(assetIds.map(id => loadDrawing(sessionId, id)));
  return paint(context => strokesOn(context, drawings.flatMap(drawing => drawing.strokes)));
}
function strokesOn(context: CanvasRenderingContext2D, strokes: readonly Stroke[]) {
  for (const stroke of strokes) { context.strokeStyle = DRAWING_COLORS[stroke.c] ?? '#000000'; context.lineWidth = stroke.w; context.stroke(new Path2D(strokePath(stroke))); }
}
function paint(draw: (context: CanvasRenderingContext2D) => void): Promise<Blob> {
  const canvas = document.createElement('canvas'); canvas.width = DRAWING_SIZE; canvas.height = DRAWING_SIZE;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#ffffff'; context.fillRect(0, 0, DRAWING_SIZE, DRAWING_SIZE);
  context.lineCap = 'round'; context.lineJoin = 'round';
  draw(context);
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('NO_PNG')), 'image/png'));
}

/** A scene of Draw together as a PNG: every part's first picture, cut off at the part's edges as on the paper. */
async function filmPng(sessionId: string, film: NonNullable<GalleryItem['film']>): Promise<Blob> {
  const parts = await Promise.all(film.parts.filter(part => part.assets.length).map(async part => ({ part, drawing: await loadDrawing(sessionId, part.assets[0]!) })));
  return paint(context => { for (const { part, drawing } of parts) { context.save(); context.beginPath(); context.rect(part.x, part.y, part.w, part.h); context.clip(); strokesOn(context, drawing.strokes); context.restore(); } });
}

/** One item's file: the stored bytes, or a drawing made into a PNG. */
export async function itemBlob(sessionId: string, item: GalleryItem): Promise<Blob> {
  if (item.film) return filmPng(sessionId, item.film);
  if (item.kind === 'drawing') return drawingPng(sessionId, item.assetIds ?? []);
  const response = await fetch(assetUrl(sessionId, item.assetIds![0]!), { credentials: 'same-origin' });
  if (!response.ok) throw new Error(String(response.status));
  return response.blob();
}
export const itemFileName = (item: GalleryItem, index: number) => `${String(index + 1).padStart(2, '0')} ${safeName(item.by, 'player')}.${extensionOf(item)}`;

/** Saves a file through the browser's own download. */
export function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob); const link = document.createElement('a');
  link.href = url; link.download = name; document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** A round's folder: its number (padded, so folders sort in playing order) and its question. */
const roundFolder = (gallery: Gallery, round: Gallery['rounds'][number], words: FileWords) => {
  const width = String(gallery.rounds.at(-1)?.number ?? 1).length;
  return safeName(`${String(round.number).padStart(width, '0')} ${round.title || words.round(round.number)}`);
};

/** All written answers, round by round, as plain text. */
export function writtenAnswers(gallery: Gallery, words: FileWords): string | null {
  const rounds = gallery.rounds.map(round => ({ round, texts: round.items.filter(item => item.kind === 'text') })).filter(entry => entry.texts.length);
  if (!rounds.length) return null;
  return `${gallery.title}\n\n${rounds.map(({ round, texts }) => `${words.round(round.number)}${round.title ? `: ${round.title}` : ''}\n${texts.map(item => `- ${item.by}: ${item.text ?? ''}`).join('\n')}`).join('\n\n')}\n`;
}

const escape = (text: string) => text.replace(/[&<>"']/g, sign => `&#${sign.charCodeAt(0)};`);
/** The final scores and awards as a small page that opens in any browser and prints well. */
export function resultsPage(gallery: Gallery, words: FileWords): string {
  const { players, teams, awards } = gallery.results;
  const table = (head: string[], rows: string[][]) => `<table><thead><tr>${head.map(cell => `<th>${escape(cell)}</th>`).join('')}</tr></thead><tbody>${rows.map(row => `<tr>${row.map(cell => `<td>${escape(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escape(gallery.title)} - ${escape(words.results)}</title>
<style>body{font:16px/1.5 system-ui,sans-serif;max-width:720px;margin:32px auto;padding:0 16px;color:#18181b}h1{font-size:24px}h2{font-size:18px;margin-top:28px}table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid #e4e4e8}td:last-child,th:last-child{text-align:right;font-variant-numeric:tabular-nums}</style></head><body>
<h1>${escape(gallery.title)}</h1>
<h2>${escape(words.results)}</h2>${table([words.place, words.name, words.points], players.map(row => [String(row.place), row.name, points(row.amountMilli)]))}
${teams.length ? `<h2>${escape(words.teams)}</h2>${table([words.name, words.points], teams.map(row => [row.name, points(row.amountMilli)]))}` : ''}
${awards.length ? `<h2>${escape(words.awards)}</h2>${table([words.awards, words.name, ''], awards.map(award => [award.title, award.names.join(', '), award.value]))}` : ''}
</body></html>`;
}

/** Every file of the gallery, in folders, ready to pack: one per round, then pictures, sounds and chat photos. */
export function galleryFiles(gallery: Gallery, words: FileWords): { path: string; item: GalleryItem }[] {
  const files: { path: string; item: GalleryItem }[] = [];
  for (const round of gallery.rounds) {
    const folder = roundFolder(gallery, round, words);
    round.items.filter(item => item.kind !== 'text').forEach((item, index) => files.push({ path: `${folder}/${itemFileName(item, index)}`, item }));
  }
  for (const [folder, items] of [[words.pictures, gallery.pictures], [words.sounds, gallery.sounds], [words.chat, gallery.chat]] as const)
    items.forEach((item, index) => files.push({ path: `${safeName(folder)}/${itemFileName(item, index)}`, item }));
  return files;
}

/**
 * Downloads the whole gallery as one ZIP: every file (drawings as PNG), the written answers and the results.
 * Three files are fetched at a time; a file that is gone (cleaned up) is left out and counted.
 */
export async function downloadAll(gallery: Gallery, words: FileWords, progress: (done: number, total: number) => void): Promise<{ missing: number }> {
  const files = galleryFiles(gallery, words); const entries: (ZipEntry | null)[] = new Array(files.length).fill(null);
  const encoder = new TextEncoder(); let done = 0; let next = 0; let missing = 0;
  progress(0, files.length);
  const worker = async () => {
    while (next < files.length) {
      const index = next++; const file = files[index]!;
      try { entries[index] = { name: file.path, data: new Uint8Array(await (await itemBlob(gallery.sessionId, file.item)).arrayBuffer()) }; }
      catch { missing++; }
      progress(++done, files.length);
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  const answers = writtenAnswers(gallery, words);
  const extra: ZipEntry[] = [
    ...(answers ? [{ name: `${safeName(words.answers)}.txt`, data: encoder.encode(answers) }] : []),
    { name: `${safeName(words.results)}.html`, data: encoder.encode(resultsPage(gallery, words)) },
  ];
  saveBlob(makeZip([...entries.filter(entry => entry !== null), ...extra]), `${safeName(gallery.title, 'game')}.zip`);
  return { missing };
}
