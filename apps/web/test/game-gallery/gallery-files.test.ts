import { describe, expect, it } from 'vitest';
import type { Gallery } from '@party/contracts';
import { crc32, makeZip } from '../../src/game-gallery/zip.js';
import { galleryFiles, resultsPage, safeName, writtenAnswers, type FileWords } from '../../src/game-gallery/files.js';

/** Reads a stored ZIP back the way an unzip tool does: from the end record through the central directory to each file. */
async function readZip(blob: Blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer()); const view = new DataView(bytes.buffer); const decoder = new TextDecoder();
  const end = bytes.length - 22; expect(view.getUint32(end, true)).toBe(0x06054b50);
  const count = view.getUint16(end + 10, true); let at = view.getUint32(end + 16, true);
  const files: { name: string; data: string; crcOk: boolean; utf8: boolean }[] = [];
  for (let index = 0; index < count; index++) {
    expect(view.getUint32(at, true)).toBe(0x02014b50);
    const nameLength = view.getUint16(at + 28, true); const local = view.getUint32(at + 42, true); const size = view.getUint32(at + 24, true);
    const name = decoder.decode(bytes.subarray(at + 46, at + 46 + nameLength));
    expect(view.getUint32(local, true)).toBe(0x04034b50);
    const start = local + 30 + view.getUint16(local + 26, true); const data = bytes.subarray(start, start + size);
    files.push({ name, data: decoder.decode(data), crcOk: crc32(data) === view.getUint32(at + 16, true), utf8: (view.getUint16(at + 8, true) & 0x0800) !== 0 });
    at += 46 + nameLength;
  }
  return files;
}

const words: FileWords = { round: number => `Round ${number}`, pictures: 'Player pictures', sounds: 'Team sounds', chat: 'Chat photos', answers: 'Written answers',
  results: 'Results', place: 'Place', name: 'Name', points: 'Points', teams: 'Teams', awards: 'Awards' };
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const gallery: Gallery = {
  sessionId: id(1), title: 'Kerst: quiz', startedAt: '2026-12-20T10:00:00.000Z', endedAt: '2026-12-20T11:00:00.000Z', keptUntil: '2027-01-03T11:00:00.000Z',
  rounds: [
    { number: 2, title: 'Draw a cat / dog?', items: [{ id: id(2), kind: 'drawing', by: 'Zoë', assetIds: [id(3)], contentType: 'application/json' }, { id: id(4), kind: 'image', by: 'Ben', assetIds: [id(5)], contentType: 'image/jpeg' }] },
    { number: 11, title: 'Your best line', items: [{ id: id(6), kind: 'text', by: 'Ada', text: 'Ho ho <ho>' }] },
  ],
  pictures: [{ id: id(7), kind: 'image', by: 'Ada', assetIds: [id(7)], contentType: 'image/png' }], sounds: [], chat: [{ id: id(8), kind: 'image', by: 'Ben', assetIds: [id(8)], contentType: 'image/jpeg' }],
  results: { players: [{ name: 'Ada', place: 1, amountMilli: '1500000' }, { name: '<Ben>', place: 2, amountMilli: '0' }], teams: [], awards: [{ title: 'Fastest fingers', names: ['Ada'], value: '1.2 s' }] },
};

describe('the gallery download', () => {
  it('packs files into a ZIP any unzip tool reads: names in UTF-8, contents and checksums intact', async () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
    const files = await readZip(makeZip([{ name: 'Ronde 1/Zoë.txt', data: new TextEncoder().encode('één') }, { name: 'leeg.txt', data: new Uint8Array() }]));
    expect(files).toEqual([{ name: 'Ronde 1/Zoë.txt', data: 'één', crcOk: true, utf8: true }, { name: 'leeg.txt', data: '', crcOk: true, utf8: true }]);
  });

  it('names folders by round in playing order and files by who made them, never with signs a computer refuses', () => {
    expect(galleryFiles(gallery, words).map(file => file.path)).toEqual([
      '02 Draw a cat dog/01 Zoë.png', '02 Draw a cat dog/02 Ben.jpg', 'Player pictures/01 Ada.png', 'Chat photos/01 Ben.jpg',
    ]);
    expect(safeName('../..\\secret')).toBe('secret');
    expect(safeName('  ')).toBe('untitled');
  });

  it('writes the written answers and a results page with every name escaped', () => {
    expect(writtenAnswers(gallery, words)).toBe('Kerst: quiz\n\nRound 11: Your best line\n- Ada: Ho ho <ho>\n');
    const page = resultsPage(gallery, words);
    expect(page).toContain('<td>&#60;Ben&#62;</td>'); expect(page).not.toContain('<Ben>');
    expect(page).toContain('<td>1,500</td>'); expect(page).toContain('Fastest fingers');
  });
});
