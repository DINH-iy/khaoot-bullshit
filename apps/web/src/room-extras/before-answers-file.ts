import { MAX_BEFORE_ANSWERS, MAX_SHEET_BYTES, type BeforeAnswerInput } from '@party/contracts';

/**
 * Reading answers given before the game from a file the host picks: a CSV (Google Forms, Microsoft Forms, any sheet
 * saved as CSV) or an Excel workbook (.xlsx, its first sheet). Read in the browser without a library: a CSV is text,
 * an .xlsx a zip of XML files that the browser unzips (DecompressionStream).
 *
 * The format: the first row names the columns. One column holds each person's name (a header with "name" or "naam";
 * else the first column); every other column is a question, each filled cell an answer. Columns such as a timestamp
 * or an e-mail address are left out.
 */
const NAME_HEADER = /\b(name|naam|nom|nombre|wie|who)\b/i;
const SKIPPED_HEADER = /time ?stamp|tijdstempel|zeitstempel|horodat|e-?mail|^date$|^datum$|^id$|^start time$|^completion time$|^last modified time$|begintijd|eindtijd/i;
export const LIMITS = { name: 60, question: 200, text: 500 } as const;

export interface FileAnswers { entries: BeforeAnswerInput[]; people: number; questions: string[]; withoutName: number; shortened: number; leftOut: number }

/** The rows of a CSV: quoted fields (with "" for a quote, and line breaks), a comma, semicolon or tab between fields. */
export function parseCsv(text: string): string[][] {
  const body = text.replace(/^﻿/, '');
  const firstLine = body.split(/\r?\n/, 1)[0] ?? '';
  const delimiter = [',', ';', '\t'].map(mark => ({ mark, count: firstLine.split(mark).length })).sort((a, b) => b.count - a.count)[0]!.mark;
  const rows: string[][] = []; let row: string[] = []; let field = ''; let quoted = false;
  for (let at = 0; at < body.length; at++) {
    const char = body[at]!;
    if (quoted) {
      if (char === '"' && body[at + 1] === '"') { field += '"'; at++; } else if (char === '"') quoted = false; else field += char;
    } else if (char === '"' && field === '') quoted = true;
    else if (char === delimiter) { row.push(field); field = ''; }
    else if (char === '\n' || char === '\r') { if (char === '\r' && body[at + 1] === '\n') at++; row.push(field); rows.push(row); row = []; field = ''; }
    else field += char;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows;
}

/** The files inside a zip (an .xlsx), by name: only those asked for, unpacked. */
async function unzip(bytes: Uint8Array, wanted: (name: string) => boolean): Promise<Map<string, string>> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = bytes.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error('not a zip');
  const count = view.getUint16(end + 10, true); let at = view.getUint32(end + 16, true);
  const files = new Map<string, string>(); const decoder = new TextDecoder();
  for (let index = 0; index < count; index++) {
    if (view.getUint32(at, true) !== 0x02014b50) throw new Error('broken zip');
    const method = view.getUint16(at + 10, true); const size = view.getUint32(at + 20, true);
    const nameLength = view.getUint16(at + 28, true); const extra = view.getUint16(at + 30, true); const comment = view.getUint16(at + 32, true);
    const local = view.getUint32(at + 42, true);
    const name = decoder.decode(bytes.subarray(at + 46, at + 46 + nameLength));
    at += 46 + nameLength + extra + comment;
    if (!wanted(name)) continue;
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    const data = bytes.slice(start, start + size);
    if (method === 0) files.set(name, decoder.decode(data));
    else if (method === 8) files.set(name, await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text());
  }
  return files;
}

/** Column letters (A, B, …, AA) as a number from 0. */
const columnOf = (reference: string) => [...reference.replace(/\d+$/, '')].reduce((sum, letter) => sum * 26 + letter.charCodeAt(0) - 64, 0) - 1;

/** The rows of an Excel workbook's first sheet, as text. */
export async function parseXlsx(bytes: Uint8Array): Promise<string[][]> {
  const files = await unzip(bytes, name => name === 'xl/sharedStrings.xml' || name === 'xl/workbook.xml' || name === 'xl/_rels/workbook.xml.rels' || /^xl\/worksheets\/sheet\d+\.xml$/.test(name));
  const xml = (text: string | undefined) => text ? new DOMParser().parseFromString(text, 'application/xml') : null;
  const shared = [...(xml(files.get('xl/sharedStrings.xml'))?.getElementsByTagName('si') ?? [])]
    .map(item => [...item.getElementsByTagName('t')].filter(node => node.parentElement?.localName !== 'rPh').map(node => node.textContent ?? '').join(''));
  // The first sheet in the workbook's order (its file is named in the workbook's relations), else sheet1.
  const relation = xml(files.get('xl/workbook.xml'))?.getElementsByTagName('sheet')[0]?.getAttribute('r:id');
  const target = [...(xml(files.get('xl/_rels/workbook.xml.rels'))?.getElementsByTagName('Relationship') ?? [])].find(node => node.getAttribute('Id') === relation)?.getAttribute('Target');
  const sheet = xml(files.get(target ? `xl/${target.replace(/^\/?xl\//, '')}` : 'xl/worksheets/sheet1.xml') ?? files.get('xl/worksheets/sheet1.xml'));
  if (!sheet) throw new Error('no sheet');
  return [...sheet.getElementsByTagName('row')].map(row => {
    const cells: string[] = [];
    for (const cell of row.getElementsByTagName('c')) {
      const type = cell.getAttribute('t'); const value = cell.getElementsByTagName('v')[0]?.textContent ?? '';
      const text = type === 's' ? shared[Number(value)] ?? '' : type === 'inlineStr' ? [...cell.getElementsByTagName('t')].map(node => node.textContent ?? '').join('') : type === 'b' ? (value === '1' ? 'TRUE' : 'FALSE') : value;
      cells[columnOf(cell.getAttribute('r') ?? 'A')] = text;
    }
    return Array.from(cells, cell => cell ?? '');
  });
}

const clean = (value: string | undefined) => (value ?? '').replace(/\s+/g, ' ').trim();
const shorten = (value: string, limit: number) => value.length > limit ? `${value.slice(0, limit - 1)}…` : value;

/** The answers in a table: one per filled cell under a question, with the name in that row. */
export function answersFromRows(rows: string[][]): FileAnswers {
  const filled = rows.filter(row => row.some(cell => clean(cell)));
  const header = (filled[0] ?? []).map(clean);
  const nameColumn = Math.max(0, header.findIndex(title => NAME_HEADER.test(title)));
  const questions = header.map((title, column) => ({ column, title })).filter(({ column, title }) => column !== nameColumn && !SKIPPED_HEADER.test(title)
    && filled.slice(1).some(row => clean(row[column])));
  const entries: BeforeAnswerInput[] = []; let withoutName = 0; let shortened = 0; let leftOut = 0;
  for (const row of filled.slice(1)) {
    const name = clean(row[nameColumn]);
    const answers = questions.filter(({ column }) => clean(row[column]));
    if (!name) { if (answers.length) withoutName++; continue; }
    for (const { column, title } of answers) {
      const text = clean(row[column]);
      if (name.length > LIMITS.name || title.length > LIMITS.question || text.length > LIMITS.text) shortened++;
      if (entries.length >= MAX_BEFORE_ANSWERS) { leftOut++; continue; }
      entries.push({ name: shorten(name, LIMITS.name), question: shorten(title, LIMITS.question), text: shorten(text, LIMITS.text) });
    }
  }
  return { entries, people: new Set(entries.map(entry => entry.name.toLowerCase())).size, questions: questions.map(({ title }) => title), withoutName, shortened, leftOut };
}

/** A file the host picked: an .xlsx by its name or type, anything else as CSV text. */
export async function readAnswersFile(file: File): Promise<FileAnswers> {
  const excel = /\.xlsx$/i.test(file.name) || file.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  return answersFromRows(excel ? await parseXlsx(new Uint8Array(await file.arrayBuffer())) : parseCsv(await file.text()));
}

/** The example file the host can download: the format in one look. */
export const EXAMPLE_CSV = 'Name,Your most embarrassing moment,Your secret talent\nSam,Fell asleep in a job interview,Juggling\nZoë,Waved back at someone waving at someone else,Whistling with two fingers\n';

/** A file as it goes into the media library with its answers: its name and its bytes in base64. Null: too large to keep. */
export async function sheetFile(file: File): Promise<{ name: string; data: string } | null> {
  if (file.size > MAX_SHEET_BYTES) return null;
  const bytes = new Uint8Array(await file.arrayBuffer()); let binary = '';
  for (let at = 0; at < bytes.length; at += 0x8000) binary += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
  return { name: file.name.slice(0, 120) || 'answers.csv', data: btoa(binary) };
}
/** Whether a file is one the answers reader takes (by its name or type), rather than a picture, video or song. */
export const isAnswersFile = (file: File) => /\.(csv|tsv|txt|xlsx)$/i.test(file.name) || ['text/csv', 'text/tab-separated-values', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'].includes(file.type);
export const ANSWERS_ACCEPT = '.csv,.tsv,.txt,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
