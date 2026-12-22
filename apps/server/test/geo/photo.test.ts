import { describe, expect, it } from 'vitest';
import { photoLocation, withoutMetadata } from '../../src/geo/photo.js';

/** A small TIFF block (little-endian) with only a GPS directory: 52° 22' 12" N, 4° 54' 0" E (Amsterdam), or the given refs. */
function gpsTiff(latRef = 'N', lonRef = 'E', lat = [52, 22, 12], lon = [4, 54, 0]) {
  const tiff = Buffer.alloc(128);
  tiff.write('II', 0, 'latin1'); tiff.writeUInt16LE(42, 2); tiff.writeUInt32LE(8, 4);
  // IFD0 at 8: one entry, the GPS pointer to 26.
  tiff.writeUInt16LE(1, 8); tiff.writeUInt16LE(0x8825, 10); tiff.writeUInt16LE(4, 12); tiff.writeUInt32LE(1, 14); tiff.writeUInt32LE(26, 18); tiff.writeUInt32LE(0, 22);
  // GPS IFD at 26: refs and the two rational triples (at 80 and 104).
  tiff.writeUInt16LE(4, 26);
  const entry = (index: number, tag: number, type: number, count: number, value: (at: number) => void) => {
    const at = 28 + index * 12; tiff.writeUInt16LE(tag, at); tiff.writeUInt16LE(type, at + 2); tiff.writeUInt32LE(count, at + 4); value(at + 8);
  };
  entry(0, 1, 2, 2, at => tiff.write(latRef, at, 'latin1'));
  entry(1, 2, 5, 3, at => tiff.writeUInt32LE(80, at));
  entry(2, 3, 2, 2, at => tiff.write(lonRef, at, 'latin1'));
  entry(3, 4, 5, 3, at => tiff.writeUInt32LE(104, at));
  [...lat, ...lon].forEach((value, index) => { tiff.writeUInt32LE(value, 80 + index * 8); tiff.writeUInt32LE(1, 84 + index * 8); });
  return tiff;
}
const segment = (marker: number, body: Buffer) => { const head = Buffer.from([0xff, marker, 0, 0]); head.writeUInt16BE(body.length + 2, 2); return Buffer.concat([head, body]); };
const IMAGE = Buffer.from([0xff, 0xda, 0, 2, 1, 2, 3, 0xff, 0xd9]); // start of scan, a few bytes, end of image
function jpeg(tiff = gpsTiff()) {
  return Buffer.concat([Buffer.from([0xff, 0xd8]),
    segment(0xe0, Buffer.from('JFIF\0\x01\x01\0\0\x01\0\x01\0\0', 'latin1')),
    segment(0xe1, Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), tiff])),
    segment(0xe1, Buffer.from('http://ns.adobe.com/xap/1.0/\0<x:xmpmeta GPSLatitude="52"/>', 'latin1')),
    segment(0xfe, Buffer.from('Taken at home', 'latin1')),
    segment(0xdb, Buffer.alloc(65, 1)), IMAGE]);
}

describe("players' photos: where a photo was taken", () => {
  it('reads the GPS position of a JPEG, south and west as negative', () => {
    expect(photoLocation(jpeg())).toEqual({ lat: 52 + 22 / 60 + 12 / 3600, lon: 4.9 });
    const lima = photoLocation(jpeg(gpsTiff('S', 'W', [12, 3, 0], [77, 2, 24])))!;
    expect(lima.lat).toBeCloseTo(-12.05); expect(lima.lon).toBeCloseTo(-77.04);
  });

  it('finds no position without one, at 0, 0 or in a broken file', () => {
    expect(photoLocation(jpeg(gpsTiff('N', 'E', [0, 0, 0], [0, 0, 0])))).toBeNull();
    expect(photoLocation(Buffer.concat([Buffer.from([0xff, 0xd8]), IMAGE]))).toBeNull();
    expect(photoLocation(jpeg().subarray(0, 40))).toBeNull();
    expect(photoLocation(Buffer.from('not a picture'))).toBeNull();
  });

  it('stores a JPEG without its location, camera notes or comments, the picture itself unchanged', () => {
    const clean = withoutMetadata(jpeg())!;
    expect(photoLocation(clean)).toBeNull();
    const text = clean.toString('latin1');
    for (const gone of ['Exif', 'xmpmeta', 'Taken at home']) expect(text).not.toContain(gone);
    expect(text).toContain('JFIF');
    expect(clean.subarray(-IMAGE.length)).toEqual(IMAGE);
  });

  it('strips a PNG of its text and EXIF chunks, and refuses what it cannot clean', () => {
    const chunk = (type: string, body: Buffer) => { const head = Buffer.alloc(8); head.writeUInt32BE(body.length); head.write(type, 4, 'latin1'); return Buffer.concat([head, body, Buffer.alloc(4)]); };
    const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', Buffer.alloc(13)),
      chunk('eXIf', gpsTiff()), chunk('tEXt', Buffer.from('Location\0Home', 'latin1')), chunk('IDAT', Buffer.alloc(5, 7)), chunk('IEND', Buffer.alloc(0))]);
    const clean = withoutMetadata(png)!.toString('latin1');
    expect(clean).toContain('IDAT'); expect(clean).toContain('IEND');
    expect(clean).not.toContain('eXIf'); expect(clean).not.toContain('Location');
    // A broken JPEG or PNG, or another kind of picture, is not stored at all.
    expect(withoutMetadata(jpeg().subarray(0, 40))).toBeNull();
    expect(withoutMetadata(png.subarray(0, png.length - 12))).toBeNull();
    expect(withoutMetadata(Buffer.from('RIFF\0\0\0\0WEBPVP8 ', 'latin1'))).toBeNull();
  });
});
