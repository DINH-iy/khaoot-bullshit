import { describe, expect, it } from 'vitest';
import { parseKlipy } from '../../src/room-extras/klipy.js';

const file = (host: string) => ({
  sm: { webp: { url: `https://${host}/sm.webp`, width: 200, height: 150 } },
  md: { gif: { url: `https://${host}/md.gif`, width: 400, height: 300 } },
});

describe('KLIPY results on the phone', () => {
  it('keeps KLIPY order, uses a small preview and a medium GIF to send, and drops media that is not on KLIPY', () => {
    const body = { result: true, data: { has_next: true, data: [
      { id: 1, slug: 'oops-1', title: 'Oops', file: file('static.klipy.com') },
      { id: 2, slug: 'elsewhere', title: 'Elsewhere', file: file('evil.example') },
      { id: 3, slug: 'no-file', title: 'No file' },
      { id: 4, slug: 'oops-4', title: '', file: { xs: { gif: { url: 'https://static.klipy.com/xs.gif', width: 90, height: 90 } } } },
    ] } };
    const { items, more } = parseKlipy(body);
    expect(more).toBe(true);
    expect(items.map(item => item.slug)).toEqual(['oops-1', 'oops-4']);
    expect(items[0]).toMatchObject({ preview: { url: 'https://static.klipy.com/sm.webp' }, send: { url: 'https://static.klipy.com/md.gif', width: 400 } });
    expect(items[1]!.send.url).toBe('https://static.klipy.com/xs.gif');
  });
  it('gives nothing for an answer of another shape', () => {
    expect(parseKlipy({ result: false })).toEqual({ items: [], more: false });
    expect(parseKlipy(null)).toEqual({ items: [], more: false });
  });
});
