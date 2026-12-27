import { putOnBoard, placeQuizBoardText, QUIZ_BOARD_LIMITS, QUIZ_BOARD_POWERS, QUIZ_BOARD_SECONDS, QuizBoardLastSchema, QuizBoardSchema, SceneMediaSchema, YouTubeClipSchema, readQuizBoardText, type PastedQuestion, type QuizBoard, type QuizBoardLast, type QuizBoardPower, type QuizBoardPowerKind, type QuizBoardSurprise } from '@party/contracts';

type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json => value !== null && typeof value === 'object' && !Array.isArray(value);
const words = (value: unknown) => typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
const amount = (value: unknown) => { const number = typeof value === 'number' || (typeof value === 'string' && value.trim()) ? Math.round(Number(value)) : NaN; return Number.isFinite(number) && number >= 0 ? Math.min(number, QUIZ_BOARD_LIMITS.points) : undefined; };

/**
 * A quiz board in the text import: `"board"` as the same text the editor's Paste questions takes (a category on its own
 * line, then `100 question = answer`, and `| wrong | wrong` behind it when everybody chooses), or `"categories"`: a list of { name, questions: [{ points, question, answer, wrong, media }] },
 * where a question without `points` takes the row it is in. `"wrongPoints"`: what wrong costs, one number for every row
 * or a list from the top (left out: the same as right). `"answerSeconds"`: seconds to answer after a buzz, 0 for no clock.
 * `"answering": "everybody"`: everybody answers on their phone. `"lastQuestion"`: { category, question, answer, media }.
 * `"power"` in a question: the power-up under its square; `"surprise"`: how many the app hides itself.
 * An exact board (with `rows`, as exported games carry it) passes through. What has no room on 8 by 8 is left out.
 */
/** A library file or a YouTube clip with a question. One that cannot be shown is left out; the words stay. */
function sourceOf(entry: Json): Pick<QuizBoardLast, 'media' | 'youtube'> {
  const media = SceneMediaSchema.safeParse(entry['media']).data; if (media) { const { zoomOut: _zoom, trim, crop, ...file } = media; return { media: { ...file, ...(media.kind === 'image' ? crop && { crop } : trim && { trim }) } }; }
  const youtube = YouTubeClipSchema.safeParse(entry['youtube']).data; return youtube ? { youtube } : {};
}
const cut = (value: unknown, most: number) => words(value).slice(0, most).trim();
function lastFrom(raw: unknown): { last?: QuizBoardLast } {
  if (!isObject(raw)) return {}; const texts = { category: cut(raw['category'], QUIZ_BOARD_LIMITS.name), question: cut(raw['question'], QUIZ_BOARD_LIMITS.question), answer: cut(raw['answer'], QUIZ_BOARD_LIMITS.answer) };
  const last = QuizBoardLastSchema.safeParse({ ...Object.fromEntries(Object.entries(texts).filter(([, text]) => text)), ...sourceOf(raw), ...(raw['off'] === true ? { off: true } : {}) }).data;
  return last && Object.keys(last).length ? { last } : {};
}

const kindOf = (value: unknown): QuizBoardPowerKind | undefined => QUIZ_BOARD_POWERS.find(kind => kind === words(value).toLowerCase());
const ownWords = (raw: Json) => { const name = cut(raw['name'], QUIZ_BOARD_LIMITS.powerName); const text = cut(raw['text'], QUIZ_BOARD_LIMITS.powerText); return { ...(name ? { name } : {}), ...(text ? { text } : {}) }; };
/** `"power"`: a kind, or for your own { "kind": "own", "name", "text" }. One the app does not know is left out. */
function powerFrom(raw: unknown): { power?: QuizBoardPower } {
  const kind = kindOf(isObject(raw) ? raw['kind'] : raw); return kind ? { power: { kind, ...(kind === 'own' && isObject(raw) ? ownWords(raw) : {}) } } : {};
}
/** `"surprise"`: how many the app hides, or { count, kinds, own }; without `kinds` all but Swap and your own. */
function surpriseFrom(raw: unknown): { surprise?: QuizBoardSurprise } {
  const given = isObject(raw) ? raw : { count: raw === true ? 4 : raw }; const count = amount(given['count'] ?? (isObject(raw) ? 4 : undefined)); if (!count) return {};
  const kinds = (Array.isArray(given['kinds']) ? given['kinds'] : QUIZ_BOARD_POWERS.filter(kind => kind !== 'swap' && kind !== 'own')).flatMap(kind => kindOf(kind) ?? []);
  return { surprise: { count: Math.min(count, QUIZ_BOARD_LIMITS.categories * QUIZ_BOARD_LIMITS.rows), kinds: [...new Set(kinds)], ...(isObject(given['own']) ? { own: ownWords(given['own']) } : {}), ...(given['off'] === true ? { off: true as const } : {}) } };
}

export function quizBoardFrom(raw: Json): QuizBoard | Json {
  const given = raw['board']; if (isObject(given) && Array.isArray(given['rows'])) return given;
  const sources = new Map<PastedQuestion, Pick<QuizBoardLast, 'media' | 'youtube'> & { power?: QuizBoardPower }>();
  const questions: PastedQuestion[] = typeof given === 'string' ? readQuizBoardText(given).questions
    : (Array.isArray(raw['categories']) ? raw['categories'] : []).filter(isObject).flatMap(category => (Array.isArray(category['questions']) ? category['questions'] : []).filter(isObject).flatMap((entry, row) => {
      const question = words(entry['question']).slice(0, QUIZ_BOARD_LIMITS.question); const answer = words(entry['answer']).slice(0, QUIZ_BOARD_LIMITS.answer);
      const source = { ...sourceOf(entry), ...powerFrom(entry['power']) }; const wrong = (Array.isArray(entry['wrong']) ? entry['wrong'] : []).map(text => cut(text, QUIZ_BOARD_LIMITS.answer)).filter(Boolean).slice(0, QUIZ_BOARD_LIMITS.wrong);
      if (!question && !source.media && !source.youtube && source.power?.kind !== 'lucky') return [];
      const found: PastedQuestion = { line: 0, category: words(category['name'] ?? category['category']).slice(0, QUIZ_BOARD_LIMITS.name) || 'Category', points: amount(entry['points']) ?? (row + 1) * 100, question, ...(answer ? { answer } : {}), ...(wrong.length ? { wrong } : {}) }; sources.set(found, source); return [found]; }));
  const names = [...new Set(questions.map(entry => entry.category))];
  const start: QuizBoard = { rows: [{ right: 100 }], categories: [{ name: names[0] ?? 'Category 1', squares: [null] }] };
  const plan = placeQuizBoardText(start, questions, () => false); const board = putOnBoard(plan);
  for (const { question, place, result } of plan.placed) { const source = sources.get(question); if (!place || result !== 'new' || !source) continue;
    const { question: text, ...rest } = board.categories[place.category]!.squares[place.row]!; board.categories[place.category]!.squares[place.row] = { ...(text ? { question: text } : {}), ...rest, ...source }; }
  const wrong = raw['wrongPoints']; const cost = (row: number) => amount(Array.isArray(wrong) ? wrong[row] : wrong); const seconds = amount(raw['answerSeconds']);
  const result = { ...board, rows: board.rows.map((row, index) => { const lost = cost(index); return lost === undefined || lost === row.right ? { right: row.right } : { right: row.right, wrong: lost }; }),
    ...(seconds === undefined ? {} : { answerSeconds: Math.min(QUIZ_BOARD_SECONDS.max, seconds) }), ...(words(raw['answering']) === 'everybody' ? { answering: 'everybody' as const } : {}), ...lastFrom(raw['lastQuestion'] ?? raw['last']), ...surpriseFrom(raw['surprise']) };
  return QuizBoardSchema.safeParse(result).data ?? start;
}
