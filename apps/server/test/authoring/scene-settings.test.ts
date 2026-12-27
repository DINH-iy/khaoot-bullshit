import { describe, expect, it } from 'vitest';
import { GameDefinitionSchema } from '../../src/game/definition.js';
import { newStage, SCENE_TYPES, type Definition } from '../../../web/src/editor/model.js';
import { ELSEWHERE, settingKind, SETTINGS, type SettingKind } from '../../../web/src/editor/scene/settings/setting-list.js';

// Every field a scene can have has one place in the editor: on top of the scene's panel, a line, behind More, or somewhere
// else that is named. A new field in the scene schema without a place fails here.
type Shape = Record<string, unknown>;
type Schema = { shape?: Shape; options?: readonly Schema[]; unwrap?: () => Schema };
/** The object (or the choices of objects) inside optional and nullable. */
const inner = (schema: Schema): Schema => { let at = schema; while (!at.shape && !at.options && at.unwrap) at = at.unwrap(); return at; };
const kindIn = (schema: Schema, key: string) => ((inner(schema).shape![key] as { value?: string }).value ?? '');
const stages = (GameDefinitionSchema.shape.nodes.element.shape.stages.element as unknown as Schema).options!;
const part = (schema: Schema, key: string) => inner(inner(schema).shape![key] as Schema);
const fieldsOf = (schema: Schema): string[] => [...new Set((inner(schema).options ?? [inner(schema)]).flatMap(choice => Object.keys(inner(choice).shape!)))];

const STAGE: Record<SettingKind, string> = { quiz: 'collect', writing: 'collect', upload: 'collect', drawing: 'collect', order: 'collect', number: 'collect', challenge: 'challenge', vote: 'vote', whowrote: 'whowrote', aboutplayer: 'aboutplayer',
  mostlikely: 'mostlikely', minigame: 'minigame', map: 'minigame', draw: 'minigame', 'draw-routes': 'route', duel: 'duel', wheel: 'info', quizboard: 'quizboard', intro: 'info', info: 'info', round: 'info', scoreboard: 'scoreboard', points: 'scoreboard',
  answers: 'answers', route: 'route', teams: 'teams', 'end-teams': 'info' };
const INPUT: Partial<Record<SettingKind, string>> = { quiz: 'choice', writing: 'text', upload: 'media', drawing: 'drawing', order: 'order', number: 'number' };
const SCORING: Partial<Record<SettingKind, string>> = { quiz: 'correct-choice', writing: 'judged', upload: 'judged', drawing: 'judged', order: 'correct-order', number: 'closest-number' };

/** What the schema allows but this kind of scene cannot have or does not use, and why. */
const NO_MEDIA = ['media', 'youtube', 'mediaLayout'];
const UNUSED: Record<SettingKind, readonly string[]> = {
  // Judged points and their categories are only for open rounds; result cards for what people made.
  quiz: ['criteria', 'resultCards'], writing: ['resultCards'], upload: [], drawing: [], order: ['criteria', 'resultCards', 'scoring.kind'], number: ['criteria', 'resultCards'],
  // A 3-2-1 needs a round with answers or a minigame.
  challenge: ['countdownSeconds', 'resultCards'], vote: ['countdownSeconds', ...NO_MEDIA],
  whowrote: ['teamAnswers', 'hideChips', 'phone', 'phoneShows', ...NO_MEDIA], aboutplayer: ['teamAnswers', 'hideChips', 'phone', 'phoneShows', ...NO_MEDIA], mostlikely: ['teamAnswers', 'hideChips', 'phone', 'phoneShows', ...NO_MEDIA],
  minigame: ['resultCards', 'draw', 'hideChips', 'phone', 'phoneShows', ...NO_MEDIA], map: ['resultCards', 'draw', 'hideChips', 'phone', 'phoneShows', ...NO_MEDIA], draw: ['resultCards', 'hideChips', 'phone', 'phoneShows', ...NO_MEDIA],
  // Its method is what makes it a draw; nobody votes in it.
  'draw-routes': ['decide.method', 'decide.tie', 'decide.noVotes', 'decide.counts', 'defaultOptionKey', 'teamAnswers', 'hideChips', 'phone', 'phoneShows', ...NO_MEDIA],
  duel: ['teamAnswers', 'hideChips', 'phone', 'phoneShows', ...NO_MEDIA],
  // A wheel has no timer. A round, the graphic of an intro and End teams are kinds of their own.
  wheel: ['durationMs', 'newRound', 'graphic', 'endTeams', 'wheelClear', 'teamAnswers', 'hideChips'],
  // The time of a board is its time to answer; its canvas is the board itself.
  quizboard: ['durationMs', 'hideChips', 'phone', 'phoneShows', 'slideImages', 'textBoxes', 'textBoxPhoneColumns', ...NO_MEDIA],
  intro: ['newRound', 'endTeams', 'teamAnswers', 'hideChips'], info: ['newRound', 'endTeams', 'teamAnswers', 'hideChips'], 'end-teams': ['newRound', 'endTeams', 'teamAnswers', 'hideChips'],
  // The parts of a round graphic are moved on the canvas.
  round: ['graphic', 'endTeams', 'newRound.parts', 'teamAnswers', 'hideChips'],
  scoreboard: ['durationMs', 'teamAnswers', 'hideChips', 'phone', 'phoneShows', ...NO_MEDIA], points: ['durationMs', 'teamAnswers', 'hideChips', 'phone', 'phoneShows', ...NO_MEDIA], answers: ['durationMs', 'teamAnswers', 'hideChips', 'phone', 'phoneShows', ...NO_MEDIA],
  route: ['teamAnswers', 'hideChips', 'phone', 'phoneShows', ...NO_MEDIA], teams: ['durationMs', 'teamAnswers', 'hideChips', 'phone', 'phoneShows', ...NO_MEDIA],
};

/** Every field of a kind, with the parts that are spread over settings opened up (`form.names`). */
function schemaFields(kind: SettingKind): string[] {
  const stage = stages.find(schema => kindIn(schema, 'kind') === STAGE[kind])!;
  const open = (key: string): string[] => {
    if (key === 'input' && INPUT[kind]) return fieldsOf(part(stage, key).options!.find(choice => kindIn(choice, 'kind') === INPUT[kind])!).filter(field => field !== 'kind').map(field => `input.${field}`);
    if (key === 'scoring' && SCORING[kind]) return fieldsOf(part(stage, key).options!.find(choice => kindIn(choice, 'kind') === SCORING[kind])!).map(field => `scoring.${field}`);
    if (key === 'spin' || key === 'form' || key === 'board' || key === 'contest' || (key === 'decide' && STAGE[kind] === 'route') || (key === 'newRound' && kind === 'round')) return fieldsOf(part(stage, key)).map(field => `${key}.${field}`);
    return [key];
  };
  return Object.keys(inner(stage).shape!).flatMap(open);
}
const kinds = Object.keys(SETTINGS) as SettingKind[];

describe('every setting of a scene has one place', () => {
  it.each(kinds)('%s: every field, once', kind => {
    const placed = SETTINGS[kind].flatMap(setting => setting.fields); const fields = schemaFields(kind);
    expect(placed.filter((field, at) => placed.indexOf(field) !== at), 'in two places').toEqual([]);
    expect(fields.filter(field => !placed.includes(field) && !(field in ELSEWHERE) && !UNUSED[kind].includes(field)), 'without a place').toEqual([]);
    expect(placed.filter(field => !fields.includes(field)), 'not a field of this scene').toEqual([]);
    expect(UNUSED[kind].filter(field => placed.includes(field) || !fields.includes(field)), 'has a place, or does not exist').toEqual([]);
  });
  it.each(kinds)('%s: names each setting once, and says why one has no fields', kind => {
    const keys = SETTINGS[kind].map(setting => setting.key);
    expect(new Set(keys).size).toBe(keys.length); expect(SETTINGS[kind].some(setting => setting.place === 'top')).toBe(true);
    expect(SETTINGS[kind].filter(setting => !setting.fields.length && !setting.note)).toEqual([]);
  });
  it('knows the kind of every scene one can add', () => {
    const game = { formatVersion: 2, title: 'Night', startNodeKey: 'a', nodes: [], edges: [] } as Definition;
    for (const { type } of SCENE_TYPES) {
      // The wheel itself is chosen as the scene is added (addScene).
      const stage = { ...newStage(type, game), ...(type === 'wheel' ? { spin: { wheel: 'wheel-1' } } : {}) };
      expect(settingKind(stage, type === 'intro'), type).toBe(type);
    }
    expect(settingKind(newStage('minigame', game, 'where-in-the-world'))).toBe('map');
  });
});
