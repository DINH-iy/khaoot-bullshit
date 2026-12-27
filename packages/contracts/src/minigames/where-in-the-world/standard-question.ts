/**
 * The names of the pin games as a new scene's question starts with them (“Where in the world?!”, “Street view”), in every
 * app language. They are names, no questions: a scene that still has one asks where its place is. Anything else is the
 * maker's own text. apps/web/test/minigames/map-round-moments.test.ts compares this list with the app's texts.
 */
const NAMES = new Set(['Where in the world', 'Waar ter wereld', 'Wo auf der Welt', 'Unde în lume', 'Street view', 'Where and how many', 'Waar en hoeveel', 'Wo und wie viele', 'Unde și câți'].map(name => name.toLowerCase()));
/** Whether a map round's question is nothing but the game's name (or empty). */
export const isMapGameName = (question: string | null | undefined): boolean => { const text = (question ?? '').trim().replace(/[?!\s]+$/, '').toLowerCase(); return text === '' || NAMES.has(text); };
