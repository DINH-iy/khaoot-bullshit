import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GUIDES, TOPICS, stepKey, subKey, titleKey } from '../../src/editor/guides/guide-book.js';

// The Guides (board page 38) are words in texts.json and targets in the editor's markup. These checks catch a guide
// that lost its words, a Related link to a topic that is gone, and a Show me whose target was renamed in the code.
const texts = JSON.parse(readFileSync(join(import.meta.dirname, '../../src/i18n/texts.json'), 'utf8')) as { texts: Record<string, { en?: string }> };
const english = (key: string) => texts.texts[`guides.${key}`]?.en;
const sourceDir = join(import.meta.dirname, '../../src');
const sources = (readdirSync(sourceDir, { recursive: true }) as string[]).filter(file => file.endsWith('.tsx')).map(file => readFileSync(join(sourceDir, file), 'utf8')).join('\n');
const topics = GUIDES.flatMap(chapter => chapter.topics);

describe('the Guides', () => {
  it('has the words of every chapter, topic and step in English, and no words left over', () => {
    const used = new Set<string>();
    for (const chapter of GUIDES) for (const key of [titleKey(chapter.id), subKey(chapter)]) { used.add(key); expect(english(key), `guides.${key}`).toBeTruthy(); }
    for (const topic of topics) {
      used.add(titleKey(topic.id)); expect(english(titleKey(topic.id)), `guides.${topic.id}`).toBeTruthy();
      topic.steps.forEach((_, index) => { const key = stepKey(topic, index); used.add(key); expect(english(key), `guides.${key}`).toBeTruthy(); });
    }
    const unused = Object.keys(texts.texts).filter(key => key.startsWith('guides.')).map(key => key.slice('guides.'.length)).filter(key => !used.has(key));
    expect(unused, 'texts in group guides that no guide uses').toEqual([]);
  });

  it('gives every chapter and topic its own id, and links only to topics that exist', () => {
    const ids = [...GUIDES.map(chapter => chapter.id), ...topics.map(topic => topic.id)];
    expect(new Set(ids).size).toBe(ids.length);
    for (const topic of topics) for (const id of topic.related ?? []) expect(TOPICS.has(id), `${topic.id} links to ${id}`).toBe(true);
    for (const topic of topics) expect(topic.steps.length, topic.id).toBeGreaterThan(0);
  });

  it('points every Show me at something the editor marks', () => {
    // Names made from a list (menu-settings, view-flow…) are written as templates in the markup.
    const templated: [prefix: string, template: string][] = [['menu-', 'data-guide={`menu-${row.key}`}'], ['view-', 'data-guide={`view-${entry.view}`}'], ['look-', 'data-guide={`look-${key}`}'], ['mp-tab-', 'data-guide={`mp-tab-${value}`}']];
    const missing: string[] = [];
    for (const topic of topics) for (const step of topic.steps) for (const target of (step.show ?? []).flatMap(entry => entry.split(' || '))) {
      if (/^[.[#]/.test(target)) {
        const classes = [...target.matchAll(/\.([\w-]+)/g)].map(match => match[1]!); const attributes = [...target.matchAll(/data-(\w+)="([\w-]+)"/g)];
        if (!classes.every(name => sources.includes(name)) || !attributes.every(([, name, value]) => sources.includes(`data-${name}`) && sources.includes(`'${value}'`))) missing.push(`${topic.id}: ${target}`);
        continue;
      }
      const template = templated.find(([prefix]) => target.startsWith(prefix));
      const found = template ? sources.includes(template[1]) && sources.includes(`'${target.slice(template[0].length)}'`) : sources.includes(`data-guide="${target}"`) || sources.includes(`'${target}'`);
      if (!found) missing.push(`${topic.id}: ${target}`);
    }
    expect(missing, 'Show me targets no markup has').toEqual([]);
  });
});
