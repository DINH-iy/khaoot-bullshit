import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GAME_LANGUAGES, type BattleKind, type BattleTexts, type BattleUnit, type GameLanguage, type GeoPoint, type TerritorySettings } from '@party/contracts';

/**
 * Territory's battle questions (page 46, board 13): made once by scripts/geo/build-battle-questions.ts from data in the
 * repo, one file per language, committed; read here and never fetched while playing. They stay on the server: a phone
 * gets a question's text and choices, and its answer only once the question is decided.
 */
export interface BattleQuestion {
  id: string; country: string; kind: BattleKind; texts: BattleTexts;
  /** A choice's options, the right one first (shuffled when asked). */
  choices?: BattleTexts[];
  number?: number; unit?: BattleUnit; at?: GeoPoint; source: string; year?: number; own?: true;
}
interface FileQuestion { id: string; country: string; kind: BattleKind; text: string; number?: number; unit?: BattleUnit; choices?: string[]; at?: [number, number]; source: string; year: number }

const FOLDER = fileURLToPath(new URL('../../../data/battle-questions/', import.meta.url));
let loaded: Map<string, BattleQuestion> | null = null;
/** Every ready-made question by id, with its text in each language it has (English always). */
export function readyQuestions(): Map<string, BattleQuestion> {
  if (loaded) return loaded;
  const all = new Map<string, BattleQuestion>();
  for (const language of GAME_LANGUAGES as readonly GameLanguage[]) {
    let file: { questions: FileQuestion[] };
    try { file = JSON.parse(readFileSync(`${FOLDER}${language}.json`, 'utf8')) as { questions: FileQuestion[] }; } catch { continue; }
    for (const question of file.questions) {
      const known = all.get(question.id);
      if (known) {
        known.texts[language] = question.text;
        question.choices?.forEach((choice, index) => { if (known.choices?.[index]) known.choices[index]![language] = choice; });
        continue;
      }
      if (language !== 'en') continue;
      all.set(question.id, { id: question.id, country: question.country, kind: question.kind, texts: { en: question.text }, source: question.source, year: question.year,
        ...(question.choices ? { choices: question.choices.map(choice => ({ en: choice })) } : {}), ...(question.number !== undefined ? { number: question.number } : {}),
        ...(question.unit ? { unit: question.unit } : {}), ...(question.at ? { at: { lat: question.at[0], lon: question.at[1] } } : {}) });
    }
  }
  loaded = all;
  return all;
}

/** The fewest number questions a country keeps switched on, so a battle can always end (page 46, board 13). */
export const MIN_NUMBER_QUESTIONS = 3;
/**
 * The questions a battle about `country` can ask: the ready-made ones not switched off (but never fewer than three numbers:
 * switched-off numbers come back first-made first), and the author's own.
 */
export function questionsFor(country: string, settings: Pick<TerritorySettings, 'off' | 'own'>): BattleQuestion[] {
  const off = new Set(settings.off ?? []);
  const ready = [...readyQuestions().values()].filter(question => question.country === country);
  const kept = ready.filter(question => !off.has(question.id));
  const numbers = kept.filter(question => question.kind === 'number').length;
  const back = ready.filter(question => question.kind === 'number' && off.has(question.id)).slice(0, Math.max(0, MIN_NUMBER_QUESTIONS - numbers));
  const own: BattleQuestion[] = (settings.own ?? []).filter(question => question.country === country).map(question => ({
    id: question.id, country, kind: question.kind, texts: { en: question.text }, source: 'own', own: true,
    ...(question.kind === 'number' ? { number: question.number!, unit: 'own' as const } : { choices: question.choices!.map(choice => ({ en: choice })) }),
  }));
  return [...kept, ...back, ...own];
}
/** How many ready-made questions each country has (the editor's list, board 13). */
export const questionCounts = (): Record<string, number> => {
  const counts: Record<string, number> = {};
  for (const question of readyQuestions().values()) counts[question.country] = (counts[question.country] ?? 0) + 1;
  return counts;
};
