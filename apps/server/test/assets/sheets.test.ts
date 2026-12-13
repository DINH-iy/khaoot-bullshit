import { inflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { SHEET_TYPES } from '@party/contracts';
import { sniffSheet, writeXlsx } from '../../src/assets/sheets.js';

/** The files in a zip, read through its central directory. */
function unzip(zip: Buffer): Map<string, string> {
  const files = new Map<string, string>();
  const end = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  let at = zip.readUInt32LE(end + 16);
  for (let index = 0; index < zip.readUInt16LE(end + 10); index++) {
    const nameLength = zip.readUInt16LE(at + 28); const name = zip.subarray(at + 46, at + 46 + nameLength).toString('utf8');
    const local = zip.readUInt32LE(at + 42); const size = zip.readUInt32LE(at + 20);
    const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
    files.set(name, inflateRawSync(zip.subarray(start, start + size)).toString('utf8'));
    at += 46 + nameLength + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
  }
  return files;
}

describe('library spreadsheets', () => {
  it('tells an Excel file and a CSV from anything else', () => {
    expect(sniffSheet(Buffer.from('Name,Talent\nZoë,Juggling\n'))?.contentType).toBe(SHEET_TYPES.csv);
    expect(sniffSheet(writeXlsx('Sheet', [['a']]))?.contentType).toBe(SHEET_TYPES.xlsx);
    expect(sniffSheet(Buffer.from([0xff, 0xd8, 0xff, 0x00]))).toBeNull();
    expect(sniffSheet(Buffer.from([0xc3, 0x28]))).toBeNull();
    expect(sniffSheet(Buffer.alloc(0))).toBeNull();
  });

  it('writes an Excel workbook with the rows as text and nothing unescaped', () => {
    const files = unzip(writeXlsx('Who wrote: this?', [['Card', 'Answer'], ['1', 'Fish & <chips> "now"']]));
    expect([...files.keys()]).toEqual(['[Content_Types].xml', '_rels/.rels', 'xl/workbook.xml', 'xl/_rels/workbook.xml.rels', 'xl/styles.xml', 'xl/worksheets/sheet1.xml']);
    const sheet = files.get('xl/worksheets/sheet1.xml')!;
    expect(sheet).toContain('<c r="B2" t="inlineStr"><is><t xml:space="preserve">Fish &amp; &lt;chips&gt; &quot;now&quot;</t></is></c>');
    expect(sheet).toContain('<c r="A1" t="inlineStr" s="1">');
    expect(files.get('xl/workbook.xml')).toContain('name="Who wrote  this "');
  });
});
