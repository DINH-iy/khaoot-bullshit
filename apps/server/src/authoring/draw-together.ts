import { DRAW_IDEA_LANGUAGES, DRAW_TOGETHER_DEFAULTS, DrawIdeaSchema, ideaKey, type DrawTogetherSettings } from '@party/contracts';

type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json => value !== null && typeof value === 'object' && !Array.isArray(value);
const LIMITS = { scenes: [1, 5], drawSeconds: [15, 300], choices: [2, 5], guessSeconds: [20, 180] } as const;

/**
 * Draw together's settings from the text import: only what differs from the standard round has to be written, in
 * `settings` or right next to `game`. Numbers are kept within their limits, ideas that cannot be used are left out.
 */
export function togetherFrom(raw: Json, settings: Json): DrawTogetherSettings {
  const from: Json = { ...settings }; for (const key of ['ideas', 'fill', 'wordLanguage', 'way', 'sees', 'moving', 'scenes', 'drawSeconds', 'choices', 'guessSeconds', 'decides', 'linesUp']) if (raw[key] !== undefined) from[key] = raw[key];
  const one = <T extends string>(key: string, options: readonly T[], standard: T) => options.find(option => option === from[key]) ?? standard; const standard = DRAW_TOGETHER_DEFAULTS;
  const whole = (value: unknown, [min, max]: readonly [number, number], fallback: number) => { const number = Number(value); return value === undefined || value === null || !Number.isFinite(number) ? fallback : Math.round(Math.min(max, Math.max(min, number))); };
  const way = one('way', ['paper', 'each'], standard.way); const sees = one('sees', ['everything', 'edge', 'nothing'], standard.sees);
  const given = isObject(from['points']) ? from['points'] : {}; const known = new Set<string>();
  const ideas = (Array.isArray(from['ideas']) ? from['ideas'] : []).flatMap(entry => { const idea = DrawIdeaSchema.safeParse(entry); if (!idea.success || known.has(ideaKey(idea.data))) return []; known.add(ideaKey(idea.data)); return [idea.data]; }).slice(0, 200);
  const language = DRAW_IDEA_LANGUAGES.find(entry => entry === from['wordLanguage']);
  return { way, sees, moving: typeof from['moving'] === 'boolean' ? from['moving'] : standard.moving,
    scenes: whole(from['scenes'], LIMITS.scenes, standard.scenes), drawSeconds: whole(from['drawSeconds'], LIMITS.drawSeconds, standard.drawSeconds), choices: whole(from['choices'], LIMITS.choices, standard.choices), guessSeconds: whole(from['guessSeconds'], LIMITS.guessSeconds, standard.guessSeconds),
    decides: one('decides', ['host', 'drawers'], standard.decides), linesUp: from['linesUp'] === true && way === 'paper' && sees !== 'everything',
    points: Object.fromEntries(Object.entries(standard.points).map(([key, value]) => [key, whole(given[key], [0, 1000], value)])) as DrawTogetherSettings['points'],
    ...(ideas.length ? { ideas } : {}), ...(from['fill'] === false ? { fill: false } : {}), ...(language ? { wordLanguage: language } : {}) };
}
