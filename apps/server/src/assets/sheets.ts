import { randomUUID } from 'node:crypto';
import { Readable } from 'node:stream';
import { crc32, deflateRawSync } from 'node:zlib';
import { AnswerSheetSchema, LIBRARY_LIMITS, nameKey, SHEET_TYPES, type AnswerSheet, type BeforeAnswer, type BeforeAnswerInput } from '@party/contracts';
import type { PrismaClient } from '../generated/prisma/client.js';
import { RoomError } from '../rooms/security.js';
import { LIBRARY_FOLDER } from './library.js';
import { removeStored, storeUpload, type UploadRules } from './media.js';
import { lockMediaLibrary } from './usage.js';
import { whoWroteResults } from '../game/show/who-wrote.js';

/**
 * Spreadsheets in the media library (kind SHEET): the answers given before the game as a host uploaded them (CSV or
 * Excel, with the answers the browser read from it in `answers`), and each Who wrote this? round's results, written
 * here as an Excel file. The browser reads uploaded files; the server only checks what a file is.
 */
type SheetType = { kind: 'sheet'; contentType: string };

/** What a spreadsheet is, from its bytes: an Excel file (a zip), or a CSV (UTF-8 text). Null: neither. */
export function sniffSheet(bytes: Uint8Array): SheetType | null {
  if (!bytes.length || bytes.length > LIBRARY_LIMITS.sheet) return null;
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) return { kind: 'sheet', contentType: SHEET_TYPES.xlsx };
  if (bytes.includes(0)) return null;
  try { new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return null; }
  return { kind: 'sheet', contentType: SHEET_TYPES.csv };
}

/** A spreadsheet into the library. `answers`: the answers in it (null for a results sheet). */
export async function addSheet(client: PrismaClient, directory: string, { name, bytes, answers, personId }: {
  name: string; bytes: Uint8Array; answers: BeforeAnswer[] | null; personId: string | null;
}) {
  const type = sniffSheet(bytes);
  if (!type) throw new RoomError('UNSUPPORTED_MEDIA');
  const rules: UploadRules<SheetType> = { sniff: () => type, limit: () => LIBRARY_LIMITS.sheet, max: LIBRARY_LIMITS.sheet };
  const id = randomUUID();
  const file = await storeUpload(Readable.from([Buffer.from(bytes)]), directory, LIBRARY_FOLDER, id, rules);
  if (!file) throw new RoomError('UNSUPPORTED_MEDIA');
  try {
    return await client.$transaction(async tx => {
      await lockMediaLibrary(tx);
      const total = await tx.gameMedia.aggregate({ where: { removedAt: null }, _sum: { byteSize: true } });
      if ((total._sum.byteSize ?? 0) + file.byteSize > LIBRARY_LIMITS.total) throw new RoomError('STORAGE_FULL');
      return tx.gameMedia.create({ data: { id, kind: 'SHEET', contentType: file.contentType, byteSize: file.byteSize, sha256: file.sha256,
        name: name.slice(0, 120), personId, ...(answers ? { answers } : {}) } });
    }, { isolationLevel: 'ReadCommitted' });
  } catch (error) {
    await removeStored(directory, LIBRARY_FOLDER, id).catch(() => undefined);
    throw error;
  }
}

const escapeXml = (text: string) => text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const column = (index: number): string => (index >= 26 ? column(Math.floor(index / 26) - 1) : '') + String.fromCharCode(65 + (index % 26));

/** A zip of the given files, each deflated (the Excel format is a zip of XML files). */
function zip(files: { name: string; data: Buffer }[]): Buffer {
  const parts: Buffer[] = []; const central: Buffer[] = []; let offset = 0;
  for (const file of files) {
    const name = Buffer.from(file.name, 'utf8'); const packed = deflateRawSync(file.data); const crc = crc32(file.data);
    const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6); local.writeUInt16LE(8, 8);
    local.writeUInt32LE(crc, 14); local.writeUInt32LE(packed.length, 18); local.writeUInt32LE(file.data.length, 22); local.writeUInt16LE(name.length, 26);
    const entry = Buffer.alloc(46); entry.writeUInt32LE(0x02014b50, 0); entry.writeUInt16LE(20, 4); entry.writeUInt16LE(20, 6); entry.writeUInt16LE(0x0800, 8); entry.writeUInt16LE(8, 10);
    entry.writeUInt32LE(crc, 16); entry.writeUInt32LE(packed.length, 20); entry.writeUInt32LE(file.data.length, 24); entry.writeUInt16LE(name.length, 28); entry.writeUInt32LE(offset, 42);
    parts.push(local, name, packed); central.push(entry, name);
    offset += local.length + name.length + packed.length;
  }
  const directory = Buffer.concat(central);
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(directory.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, directory, end]);
}

/** An Excel file with one sheet: the rows as text, the first row in bold (the headings). */
export function writeXlsx(sheetName: string, rows: string[][]): Buffer {
  const xml = (text: string) => Buffer.from(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n${text}`, 'utf8');
  const cells = rows.map((row, at) => `<row r="${at + 1}">${row.map((value, index) => `<c r="${column(index)}${at + 1}" t="inlineStr"${at === 0 ? ' s="1"' : ''}><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`).join('')}</row>`).join('');
  return zip([
    { name: '[Content_Types].xml', data: xml('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>') },
    { name: '_rels/.rels', data: xml('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>') },
    { name: 'xl/workbook.xml', data: xml(`<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${escapeXml(sheetName.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31) || 'Sheet1')}" sheetId="1" r:id="rId1"/></sheets></workbook>`) },
    { name: 'xl/_rels/workbook.xml.rels', data: xml('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>') },
    { name: 'xl/styles.xml', data: xml('<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs></styleSheet>') },
    { name: 'xl/worksheets/sheet1.xml', data: xml(`<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${cells}</sheetData></worksheet>`) },
  ]);
}

/** Answers read from a file, as kept: each with its own id (its card), and one id per name (its person). */
export function answersWithIds(entries: BeforeAnswerInput[]): BeforeAnswer[] {
  const people = new Map<string, string>();
  return entries.map(entry => { const key = nameKey(entry.name); if (!people.has(key)) people.set(key, randomUUID()); return { ...entry, id: randomUUID(), personId: people.get(key)! }; });
}

/** The library's spreadsheets of answers, newest first: name, how many answers, when added (not the answers). */
export async function answerSheets(client: PrismaClient): Promise<AnswerSheet[]> {
  const rows = await client.$queryRaw<{ id: string; name: string; answers: number; createdAt: Date }[]>`
    SELECT id::text AS id, name, jsonb_array_length(answers)::int AS answers, "createdAt" FROM game_media
    WHERE kind = 'SHEET' AND "removedAt" IS NULL AND jsonb_typeof(answers) = 'array' AND jsonb_array_length(answers) > 0
    ORDER BY "createdAt" DESC LIMIT 200`;
  return rows.map(row => AnswerSheetSchema.parse({ id: row.id, name: row.name, answers: row.answers, createdAt: row.createdAt.toISOString() }));
}

/**
 * After a Who wrote this? round's last card: its results (every card, who wrote it, who guessed whom) as an Excel file
 * in the media library, named after the game and the day. Runs after the command commits, one at a time and never on
 * the game's path; a failure is logged and the game goes on.
 */
export function keepWhoWroteResults(client: PrismaClient, directory: string, log: { info: (details: object, message: string) => void; warn: (details: object, message: string) => void }) {
  let queue = Promise.resolve();
  return {
    whoWroteDone(sessionId: string, runId: string) {
      queue = queue.then(async () => {
        const table = await whoWroteResults(client, sessionId, runId);
        if (!table) return;
        const day = new Date().toISOString().slice(0, 10);
        const name = `Who wrote this – ${table.title.slice(0, 80)} – ${day}.xlsx`;
        const row = await addSheet(client, directory, { name, bytes: writeXlsx('Who wrote this', table.rows), answers: null, personId: null });
        log.info({ event: 'library_media_added', kind: 'SHEET', byteSize: row.byteSize }, 'Who wrote this? results kept in the library');
      }).catch((error: unknown) => { log.warn({ event: 'who_wrote_results_failed', code: error instanceof RoomError ? error.code : 'FAILED' }, 'Who wrote this? results not kept'); });
    },
  };
}
