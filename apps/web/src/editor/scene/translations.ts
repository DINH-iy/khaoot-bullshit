import type { SceneScreen, SceneTranslations } from '@party/contracts';
import { screensOf } from './scene-screens.js';
import { GAME_LANGUAGE_NAMES, type GameLanguage } from '../../i18n/game-language.js';
import { cardText, updateStage, type Definition, type Stage } from '../model.js';

// Every text of a game that can be translated, and reading and writing one translation. A stage keeps its own
// translations ({ nl: { prompt, title, explanation, labels, screens: { intro: { <box key>: text } } } }); nothing here changes that shape.

export type TextField = 'prompt' | 'title' | 'explanation' | `label:${string}` | `screen:${SceneScreen}:${string}`;
export interface TextRow { id: string; nodeKey: string; stageIndex: number; scene: string; kind: string; part: number | null; field: TextField; labelKind: 'option' | 'answer' | 'item' | null; number: number; original: string }

const labelsOf = (stage: Stage): { kind: 'option' | 'answer' | 'item'; list: { key: string; label: string }[] } | null => {
  const input = stage['input'] as { options?: { key: string; label: string }[]; items?: { key: string; label: string }[] } | undefined;
  if (stage.kind === 'route') return { kind: 'option', list: (stage['options'] as { key: string; label: string }[] | undefined) ?? [] };
  if (input?.options) return { kind: 'answer', list: input.options };
  if (input?.items) return { kind: 'item', list: input.items };
  return null;
};

/** The game's texts in scene order: per part its title (info scenes), its text, its intro and its answers. */
export function textRows(definition: Definition, order: string[]): TextRow[] {
  const rows: TextRow[] = [];
  const nodes = [...definition.nodes].sort((a, b) => (order.indexOf(a.key) + 1 || 1e6) - (order.indexOf(b.key) + 1 || 1e6));
  for (const node of nodes) {
    const text = cardText(definition, node); const scene = text.banner || text.title;
    node.stages.forEach((stage, stageIndex) => {
      const base = { nodeKey: node.key, stageIndex, scene, kind: text.kind, part: node.stages.length > 1 ? stageIndex + 1 : null, labelKind: null, number: 0 };
      const add = (field: TextField, original: unknown, extra: Partial<TextRow> = {}) => { if (typeof original === 'string' && original.trim()) rows.push({ ...base, ...extra, id: `${node.key}:${stage.key}:${field}`, field, original }); };
      if (stage.kind === 'info') add('title', stage.title);
      add('prompt', stage.prompt);
      add('explanation', (stage['explain'] as { text?: string } | undefined)?.text);
      const labels = labelsOf(stage);
      labels?.list.forEach((entry, position) => add(`label:${entry.key}`, entry.label, { labelKind: labels.kind, number: position + 1 }));
      // The intro's and the results' own text boxes (scene-screens.ts); a box of places fills itself.
      for (const screen of ['intro', 'results'] as const) screensOf(stage)[screen]?.textBoxes?.forEach((box, position) => {
        if (box.source !== 'places') add(`screen:${screen}:${box.key}`, box.text, { number: position + 1 });
      });
    });
  }
  return rows;
}

export function translationOf(definition: Definition, row: TextRow, language: GameLanguage): string {
  const entry = ((definition.nodes.find(node => node.key === row.nodeKey)?.stages[row.stageIndex]?.['translations'] ?? {}) as SceneTranslations)[language];
  if (!entry) return '';
  if (row.field.startsWith('label:')) return entry.labels?.[row.field.slice(6)] ?? '';
  const box = screenField(row.field);
  if (box) return entry.screens?.[box.screen]?.[box.key] ?? '';
  return (entry as Record<string, unknown>)[row.field] as string | undefined ?? '';
}

/** One stage with one translation set (or, empty, removed); empty entries and languages are left out, as the panel always did. */
export function withTranslation(stage: Stage, language: GameLanguage, field: TextField, value: string): Stage {
  const translations = { ...((stage['translations'] ?? {}) as SceneTranslations) };
  const entry: Record<string, unknown> = { ...(translations[language] ?? {}) };
  const box = screenField(field);
  if (box) {
    const screens = { ...(entry['screens'] as Record<string, Record<string, string>> | undefined) };
    const boxes = { ...screens[box.screen] };
    if (value.trim()) boxes[box.key] = value; else delete boxes[box.key];
    if (Object.keys(boxes).length) screens[box.screen] = boxes; else delete screens[box.screen];
    if (Object.keys(screens).length) entry['screens'] = screens; else delete entry['screens'];
  } else if (field.startsWith('label:')) {
    const labels = { ...(entry['labels'] as Record<string, string> | undefined) };
    if (value.trim()) labels[field.slice(6)] = value; else delete labels[field.slice(6)];
    if (Object.keys(labels).length) entry['labels'] = labels; else delete entry['labels'];
  } else if (value.trim()) entry[field] = value; else delete entry[field];
  if (Object.keys(entry).length) translations[language] = entry as NonNullable<SceneTranslations[GameLanguage]>; else delete translations[language];
  const next = { ...stage };
  if (Object.keys(translations).length) next['translations'] = translations; else delete next['translations'];
  return next;
}

/** A screen's text box field ("screen:intro:hello"): which screen, which box. */
export function screenField(field: TextField): { screen: SceneScreen; key: string } | null {
  const match = /^screen:(intro|results):(.+)$/.exec(field);
  return match ? { screen: match[1] as SceneScreen, key: match[2]! } : null;
}

export const setTranslation = (definition: Definition, row: TextRow, language: GameLanguage, value: string): Definition =>
  updateStage(definition, row.nodeKey, row.stageIndex, stage => withTranslation(stage, language, row.field, value));

/** The languages this game has at least one translated text in, in the app's order. */
export function gameLanguages(definition: Definition): GameLanguage[] {
  const used = new Set<string>();
  for (const node of definition.nodes) for (const stage of node.stages) for (const code of Object.keys((stage['translations'] ?? {}) as object)) used.add(code);
  return (Object.keys(GAME_LANGUAGE_NAMES) as GameLanguage[]).filter(code => used.has(code));
}

/** Every text of one language gone, in every scene. */
export function withoutLanguage(definition: Definition, language: GameLanguage): Definition {
  return { ...definition, nodes: definition.nodes.map(node => ({ ...node, stages: node.stages.map(stage => {
    const translations = (stage['translations'] ?? {}) as SceneTranslations; if (!translations[language]) return stage;
    const kept = { ...translations }; delete kept[language]; const next = { ...stage };
    if (Object.keys(kept).length) next['translations'] = kept; else delete next['translations'];
    return next;
  }) })) };
}

/** Scene keys roughly in play order: along the arrows from the start, scenes not connected last. */
export function playOrder(definition: Definition): string[] {
  const seen: string[] = []; const queue = [definition.startNodeKey];
  while (queue.length) { const key = queue.shift()!; if (seen.includes(key)) continue; seen.push(key); for (const edge of definition.edges) if (edge.from === key) queue.push(edge.to); }
  return seen;
}
