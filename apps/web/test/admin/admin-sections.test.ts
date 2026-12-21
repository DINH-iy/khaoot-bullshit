import { describe, expect, it } from 'vitest';
import { ADMIN_GROUPS, ADMIN_SECTIONS, adminHref, adminSection } from '../../src/admin/admin-sections.js';

describe('admin sidebar pages', () => {
  it('reads every page from its address, and /?admin alone as Feedback', () => {
    expect(adminSection('?admin')).toBe('feedback');
    expect(adminSection('?admin=feedback')).toBe('feedback');
    for (const section of ADMIN_SECTIONS) expect(adminSection(adminHref(section).slice(1))).toBe(section);
    // A person's page and the People tabs stay on People.
    expect(adminSection('?admin=people&person=abc&tab=groups')).toBe('people');
  });
  it('knows no other pages (main.tsx sends those home) and is no admin address without ?admin', () => {
    expect(adminSection('?admin=covers')).toBeNull();
    expect(adminSection('?admin=__proto__')).toBeNull();
    expect(adminSection('?host=1')).toBeNull();
  });
  it('groups People / Content / System, each page once, the GIF keys under Content', () => {
    expect(ADMIN_GROUPS.map(group => group.key)).toEqual(['people', 'content', 'system']);
    expect(new Set(ADMIN_SECTIONS).size).toBe(ADMIN_SECTIONS.length);
    expect(ADMIN_GROUPS.find(group => group.key === 'content')!.items.map(item => item.key)).toContain('gifs');
    // Board Adm_covers' order: Feedback, Chips & packs, Minigames, Join screen.
    expect(ADMIN_GROUPS.find(group => group.key === 'content')!.items.map(item => item.key).slice(0, 4)).toEqual(['feedback', 'packs', 'minigames', 'look']);
  });
});
