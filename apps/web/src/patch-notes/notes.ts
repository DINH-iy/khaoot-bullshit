import type { PatchNoteDay } from './updates.js';

/** The areas a change belongs to (board PatchDesktop's filters), in the filters' order. */
export const PATCH_AREAS = ['editor', 'host', 'players', 'games'] as const;
export type PatchArea = typeof PATCH_AREAS[number];
export type PatchChange = { text: string; area: PatchArea | null };
export type PatchDay = { date: string; changes: PatchChange[]; isNew: boolean };

// “All:” is written for a change that belongs to no one part (it shows under All only).
const WRITTEN: Record<string, PatchArea | null> = { editor: 'editor', host: 'host', players: 'players', games: 'games', all: null };
// Asked in this order: a minigame's name says Games even when it also says “host”.
const GUESSES: [PatchArea, RegExp][] = [
  ['games', /\b(minigames?|arcade|duels?|hangman|brick rally|roulette|undercover|chess|tic-tac-toe|8-ball|scoring|placement|bingo|head-to-head)\b/i],
  ['editor', /\b(editor|scenes?|look & feel|drafts?|import(ing)?|publish(ing)?|media library|flow|authors?|templates?|prefabs?)\b/i],
  ['host', /\b(hosts?|hosting|lobby|room settings|shared (screen|display)|admin|owner)\b/i],
  ['players', /\b(players?|phones?|join(ing)?|seats?|characters?|chips|packs)\b/i],
];

/** A change's area: written before it (“Host: …”, “All: …” for none), or else guessed from its words; null when nothing fits (shown under All only). */
export function readChange(change: string): PatchChange {
  const written = /^(editor|host|players|games|all):\s*/i.exec(change);
  if (written) return { text: change.slice(written[0].length), area: WRITTEN[written[1]!.toLowerCase()] ?? null };
  return { text: change, area: GUESSES.find(([, words]) => words.test(change))?.[0] ?? null };
}

/** Adds commit notes to the bundled ones: one day each, newest first, a change once (also when only its area prefix differs). */
export function mergeNotes(bundled: PatchNoteDay[], commits: PatchNoteDay[]): PatchNoteDay[] {
  const days = new Map(bundled.map(({ date, changes }) => [date, changes]));
  for (const { date, changes } of commits) {
    const known = new Set((days.get(date) ?? []).map(change => readChange(change).text));
    days.set(date, [...changes.filter(change => !known.has(readChange(change).text)), ...(days.get(date) ?? [])]);
  }
  return [...days].sort(([left], [right]) => right.localeCompare(left)).map(([date, changes]) => ({ date, changes: [...new Set(changes)] }));
}

/** Days newer than the last visit are new (none on a first visit: nothing to compare with). */
export function readDays(notes: PatchNoteDay[], lastSeen: string | null): PatchDay[] {
  return notes.map(({ date, changes }) => ({ date, changes: changes.map(readChange), isNew: lastSeen !== null && date > lastSeen }));
}

/** How many days show before Show older updates: the new ones, and at least this many. */
export const RECENT_DAYS = 4;
/**
 * What the list shows: the area's changes that match the search (any word, ignoring capitals), days without one
 * left out. Without `all`, only the recent days are looked at; `older` says whether more days are behind the button.
 */
export function showDays(days: PatchDay[], area: PatchArea | 'all', search: string, all: boolean): { days: PatchDay[]; older: boolean } {
  const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const recent = Math.max(RECENT_DAYS, days.filter(day => day.isNew).length);
  const looked = all ? days : days.slice(0, recent);
  const shown = looked.map(day => ({ ...day, changes: day.changes.filter(change => (area === 'all' || change.area === area)
    && words.every(word => change.text.toLowerCase().includes(word))) })).filter(day => day.changes.length > 0);
  return { days: shown, older: !all && days.length > recent };
}
