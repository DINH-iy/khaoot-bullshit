import { describe, expect, it } from 'vitest';
import type { LogSummary } from '@party/contracts';
import { translate } from '../../src/i18n/texts.js';
import { areaOf } from '../../src/admin/system/actions-page.js';
import { levelOf, whoWords } from '../../src/admin/system/logs-page.js';
import { openFor } from '../../src/admin/system/rooms-page.js';

const t = (key: Parameters<typeof translate<'admin-system'>>[1], values?: Record<string, string | number>) => translate('admin-system', key, values, 'en');
const log = (change: Partial<LogSummary>): LogSummary => ({ id: 'a', source: 'device', reason: 'game_over', summary: 'Game over', sessionId: null, lobbyId: null, place: null,
  who: 'Player Mila', requestId: null, createdAt: '2026-12-21T20:00:00.000Z', reconnects: 0, userAgent: null, ...change });

describe('Admin › System words (boards Adm_rooms, Adm_logs, Adm_actions)', () => {
  it('sorts every action the server logs under the board’s tabs', () => {
    expect(['person.added', 'role.removed', 'person.simple_editor_on'].map(areaOf)).toEqual(['people', 'people', 'people']);
    expect(['game.published', 'room.closed', 'media.removed', 'feedback.deleted', 'storage.cleanup', 'health.retry-updates'].map(areaOf))
      .toEqual(['games', 'rooms', 'content', 'content', 'system', 'system']);
  });

  it('gives a log its level and who sent it', () => {
    expect(levelOf(log({ source: 'server', reason: 'server_error' }))).toBe('ERROR');
    expect(levelOf(log({ reason: 'problem' }))).toBe('ERROR');
    expect(levelOf(log({ reconnects: 2 }))).toBe('WARN');
    expect(levelOf(log({}))).toBe('INFO');
    const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1';
    expect(whoWords(t, log({ userAgent: iphone }))).toBe('Mila · iPhone');
    expect(whoWords(t, log({ who: 'Shared screen', userAgent: 'Mozilla/5.0 (X11; Linux x86_64) Chrome/120.0 Safari/537.36' }))).toBe('TV · Chrome');
    expect(whoWords(t, log({ source: 'server', who: 'Server' }))).toBe('Server');
  });

  it('says how long a room is open as the board does', () => {
    const now = Date.parse('2026-12-21T21:00:00Z');
    expect(openFor(t, '2026-12-21T20:18:00Z', now)).toBe('42 min');
    expect(openFor(t, '2026-12-21T19:50:00Z', now)).toBe('1 h 10');
    expect(openFor(t, '2026-12-18T20:00:00Z', now)).toBe('3 d');
  });
});
