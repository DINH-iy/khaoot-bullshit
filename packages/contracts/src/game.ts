import { PartyExtrasSchema, TeamCelebrationSchema } from './party-extras.js';
import { TeamColorSchema } from './team-colors.js';
import { PhoneMenuIconsSchema } from './phone-menu.js';
import { z } from 'zod';
import { NextSceneViewSchema } from './next-scene.js';
import { DrawAnswerSchema, HeadToHeadKeySchema, HeadToHeadMoveSchema, HeadToHeadViewSchema } from './head-to-head.js';
import { TimerStyleSchema, ColorSchema, GAME_LANGUAGES, PresentationSchema, ThemeSchema, AnimationChoiceSchema, TranslatedTextsSchema } from './presentation.js';
import { MINIGAME_KEYS, MinigameRevealSchema, MinigameValueSchema, PublicMinigameSchema, StepsViewSchema, type MinigameKey } from './minigames/shared/catalog.js';
import { GraphPlaybackActionSchema, GraphPlaybackSchema } from './minigames/draw-the-graph/graph.js';
import { GeoLobbyPhotosSchema, GeoRevealActionSchema, GeoRevealSchema } from './minigames/where-in-the-world/geo.js';
import { BattleValueSchema, TerritoryStepSchema, TerritoryViewSchema, type TerritoryStep } from './geo/territory.js';
import { QUIZ_BOARD_STEPS, QuizBoardAnswerSchema, QuizBoardBetSchema, QuizBoardPlaceSchema, QuizBoardTurnSchema, QuizBoardViewSchema } from './quiz-board.js';
import { PoolBallBehaviorSchema, PoolMatchSecondsSchema, PoolStartSchema } from './minigames/eight-ball/pool.js';
import { PlayerLookSchema } from './players.js';
import { DrawingSchema } from './drawing.js';
import { SlideImagesSchema, type SlideImage } from './slide-images.js';
import { GameKeySchema } from './game-key.js';
import { DRAW_FRAMES_MAX, DRAW_PHASES, DRAW_VERDICTS, DrawGuessSchema, DrawTogetherViewSchema } from './minigames/draw-together/draw-together.js';
import { RoundPartsSchema, ScenePrimaryTextPlacementSchema, SceneTextBoxPlacementSchema, SceneTextMarksSchema, ScenePromptSchema, SceneTextBoxesSchema, SceneTextStyleSchema, SceneTitleSchema, type SceneTextBox } from './scene-text.js';
import { MediaLayoutSchema, PublicMusicSchema, PublicSceneMediaSchema, YouTubeClipSchema } from './media.js';

/** How team captains are picked: assigned (by the host, else at random) or elected by their teammates. */
export const CAPTAIN_PICKS = ['assigned', 'elected'] as const;
export type CaptainPick = typeof CAPTAIN_PICKS[number];
export { GameKeySchema } from './game-key.js';
export const GameIdSchema = z.string().uuid().transform(value => value.toLowerCase());
export const RevisionSchema = z.number().int().min(0).max(2_147_483_646);
// Public JSON represents exact fixed-point points as decimal integer strings.
// Stage time limits and host adjustments share one bound: one second to one hour.
export const StageDurationSchema = z.number().int().min(1000).max(3_600_000);
export const AwardMilliSchema = z.string().regex(/^(0|[1-9][0-9]{0,11})$/);
// Host score corrections may be negative, never zero.
export const AdjustmentMilliSchema = z.string().regex(/^-?[1-9][0-9]{0,11}$/);
/**
 * Points by place: a list (1st, 2nd, 3rd…), or a total the server splits over a
 * number of places. `curve`: `even` steps down evenly (3, 2, 1 parts), `steep`
 * halves each place (4, 2, 1), `equal` gives every place the same. Equal
 * results share a place and each get its points.
 */
/**
 * Judging criteria of a judged round (a challenge, or an open round the host scores): each a name and its points, given
 * by the host to one winner (or several, tied: each gets the points). They replace the round's places.
 */
// A generous ceiling only (the author decides how many); it keeps one game definition a sensible size.
export const MAX_CRITERIA = 50;
export const JudgingCriteriaSchema = z.array(z.object({ key: GameKeySchema, name: z.string().trim().min(1).max(40), awardMilli: AwardMilliSchema }).strict())
  .min(1).max(MAX_CRITERIA).refine(criteria => new Set(criteria.map(entry => entry.key)).size === criteria.length, 'Criteria keys must be unique');
export type JudgingCriterion = z.infer<typeof JudgingCriteriaSchema>[number];
export const PlacesSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('list'), pointsMilli: z.array(AwardMilliSchema).min(1).max(12) }).strict(),
  z.object({ kind: z.literal('split'), totalMilli: AwardMilliSchema, places: z.number().int().min(1).max(12), curve: z.enum(['even', 'steep', 'equal']) }).strict(),
]);
export type Places = z.infer<typeof PlacesSchema>;
/**
 * The points for 1st, 2nd, 3rd… A split total is shared by weight, in whole
 * points when the total is a whole number of points; whatever does not divide
 * goes to 1st place, so the parts always add up to the total.
 */
export function placePoints(places: Places): string[] {
  if (places.kind === 'list') return places.pointsMilli;
  const count = places.places; const total = BigInt(places.totalMilli);
  const weights = Array.from({ length: count }, (_, index) => places.curve === 'equal' ? 1n : places.curve === 'steep' ? 1n << BigInt(count - 1 - index) : BigInt(count - index));
  const sum = weights.reduce((a, b) => a + b, 0n);
  const unit = total % 1000n === 0n ? 1000n : 1n;
  const shares = weights.map(weight => total * weight / sum / unit * unit);
  shares[0]! += total - shares.reduce((a, b) => a + b, 0n);
  return shares.map(String);
}
/**
 * What a round's intro shows about its points (pointsAtStake). `round`: the most one player (or team) can
 * earn in the round; `upTo` when it depends on speed, place or the host. `vote`: points for every vote an
 * answer gets, plus an extra for the most-voted answer (`bonusMilli`, null when there is none).
 */
export const StakePointsSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('round'), milli: AwardMilliSchema, upTo: z.boolean() }).strict(),
  z.object({ kind: z.literal('vote'), perVoteMilli: AwardMilliSchema, bonusMilli: AwardMilliSchema.nullable() }).strict(),
]);
export type StakePoints = z.infer<typeof StakePointsSchema>;
/**
 * How a scene scores, as one chip on the shared screen (owner, 15 Dec 2026: in place of “Up to 3 points”). `right`: points for
 * a right answer (`fastest`: the extra for the fastest right answers); `upTo`: at most this many; `places`: points by place;
 * `perVote`: points for every vote (`bonus`: the extra for the most votes, by place).
 */
export const ScoreChipSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('right'), milli: AwardMilliSchema, fastest: z.array(AwardMilliSchema).max(12).optional() }).strict(),
  z.object({ kind: z.literal('upTo'), milli: AwardMilliSchema }).strict(),
  z.object({ kind: z.literal('places'), amounts: z.array(AwardMilliSchema).min(1).max(12) }).strict(),
  z.object({ kind: z.literal('perVote'), milli: AwardMilliSchema, bonus: z.array(AwardMilliSchema).max(12).optional() }).strict(),
]);
export type ScoreChip = z.infer<typeof ScoreChipSchema>;
/** The chips a scene can hide on the shared screen (its Chips tab): what the scene is, the question count, how it scores, that the host judges. */
// `captains`: the line in a captains' round (owner, 16 Dec 2026: removable per scene).
// `teams`: the teams as chips in the head line of a scene played in teams (owner, 17 Dec 2026).
export const SCENE_CHIPS = ['label', 'count', 'points', 'judges', 'captains', 'teams'] as const;
export type SceneChip = typeof SCENE_CHIPS[number];
export const HideChipsSchema = z.array(z.enum(SCENE_CHIPS)).min(1).max(SCENE_CHIPS.length);
export const MediaKindSchema = z.enum(['image', 'gif', 'video']);
// Show answers (see ShownAnswersSchema): how its cards are laid out and whether names show.
export const SHOWN_ANSWER_LAYOUTS = ['one', 'all'] as const;
export const SHOWN_ANSWER_NAMES = ['shown', 'hidden', 'host'] as const;
export const MAX_ANSWER_SOURCES = 8;
export const MAX_SHOWN_ANSWERS = 800;
/** The most result cards a round can step through (uploads, drawings or voted answers); a click on a tile names its place. */
export const MAX_RESULT_CARDS = 800;
// Who wrote this? (see WhoWroteSchema): at most this many cards, each its own run.
export const MAX_WHO_WROTE_CARDS = 100;
// Quiz about a player: options per card (the person's own answer and up to this many minus one others).
export const MAX_ABOUT_OPTIONS = 6;
export type MediaKind = z.infer<typeof MediaKindSchema>;
export const MAX_ANSWER_LABEL_LENGTH = 240;
/** Lengths that still read well on the shared screen: the editor counts against them and warns past them (owner, 11 Dec 2026). */
export const SOFT_QUESTION_LENGTH = 120;
export const SOFT_ANSWER_LENGTH = 75;
/**
 * A Round scene's graphic besides the standard turning beams (absent): curtains opening on a spotlight, the number slammed
 * in, a neon sign, an old film countdown; and three for the occasion, in their own colours: Christmas (snow and lights),
 * New Year's Eve (fireworks at midnight) and a birthday (bunting, balloons and confetti).
 */
export const ROUND_GRAPHICS = ['spotlight', 'slam', 'neon', 'film', 'christmas', 'newyear', 'birthday', 'warp', 'vinyl', 'arcade', 'jungle', 'swamp', 'orbit', 'premiere', 'panels', 'horizon', 'romania', 'elf', 'snowglobe'] as const;
export const RoundGraphicSchema = z.enum(ROUND_GRAPHICS);
export type RoundGraphic = z.infer<typeof RoundGraphicSchema>;
/**
 * A scene's three screens (owner, 14 Dec 2026): the intro (its explanation), play and the results. Play is the scene
 * itself; the intro and the results can each have their own look, and are the same as before when left out. Each one
 * has its own background (style and colours), a round graphic behind it (`beams` or one of ROUND_GRAPHICS), its own
 * pictures and its own text boxes, which show over that screen on the shared screen.
 */
export const SCENE_SCREENS = ['intro', 'results'] as const;
export type SceneScreen = typeof SCENE_SCREENS[number];
export const SceneScreenLookSchema = z.object({
  background: ThemeSchema.shape.background, backgroundMotion: ThemeSchema.shape.backgroundMotion,
  colors: z.object({ background: ColorSchema.optional(), background2: ColorSchema.optional() }).strict().optional(),
  graphic: z.enum(['beams', ...ROUND_GRAPHICS]).optional(),
  textBoxes: SceneTextBoxesSchema.optional(),
  slideImages: SlideImagesSchema.optional(),
}).strict();
export type SceneScreenLook = z.infer<typeof SceneScreenLookSchema>;
/**
 * What a scene's phones show of it (owner, 14 Dec 2026): their own title in place of the question or the slide's title,
 * a line of text under it, whether a quiz or poll question shows on the phones (left out: the game's choice), and the
 * size (percent) and colour of that title and text. The scene's own button texts are its look's texts (`presentation.texts`).
 */
export const ScenePhoneSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  text: z.string().trim().min(1).max(500).optional(),
  question: z.boolean().optional(),
  scale: SceneTextStyleSchema.shape.scale, color: SceneTextStyleSchema.shape.color,
}).strict();
export type ScenePhone = z.infer<typeof ScenePhoneSchema>;
export const SceneScreensSchema = z.object({ intro: SceneScreenLookSchema.optional(), results: SceneScreenLookSchema.optional() }).strict();
export type SceneScreens = z.infer<typeof SceneScreensSchema>;
/**
 * What a playable scene shows before its question and after its reveal (owner, 15 Dec 2026), each step a screen of its
 * own that the host moves on from; all off by default. Before: a title card with the kind of scene, then the scoreboard
 * (the explanation, `explain`, comes after them). After, in this order: who got it right, the points this scene gave,
 * the scoreboard, and the leader alone. They show in the intro's and the results' own look (`screens`).
 */
/**
 * A Pick teams scene's own words on the shared screen (owner, 16 Dec 2026): for Make teams and Set up the small line
 * (`kick`) and the heading (`title`) over the teams, for Final teams the small line (its heading is the scene's title);
 * the three steps' names in the chip top right (an empty one keeps its standard name) and `hideSteps` to leave the chip out.
 */
const TeamScreenText = z.object({ kick: z.string().trim().min(1).max(40).optional(), title: z.string().trim().min(1).max(120).optional() }).strict();
export const TeamScreenSchema = z.object({ make: TeamScreenText.optional(), setup: TeamScreenText.optional(), final: TeamScreenText.pick({ kick: true }).optional(),
  steps: z.array(z.string().trim().max(24)).max(3).optional(), hideSteps: z.literal(true).optional() }).strict();
export type TeamScreen = z.infer<typeof TeamScreenSchema>;
export const BEFORE_STEPS = ['title', 'scores', 'custom'] as const;
// 'territory': Territory's step (page 46, board 12); only offered while Territory is on in Game settings › Teams.
export const AFTER_STEPS = ['right', 'points', 'scores', 'leader', 'territory', 'custom'] as const;
export type BeforeStep = typeof BEFORE_STEPS[number];
export type AfterStep = typeof AFTER_STEPS[number];
/**
 * Steps with settings (board ST_editor, 16 Dec 2026) are an object instead of `true`; `true` (games saved before) keeps the
 * standard. Title card: `text` in place of the kind of scene, `line` under it in place of the standard line.
 * Who got it right: `order` (left out: fastest first on a timed scene, else most points), `answer: false` (nobody got it:
 * no right answer shown again), `times: false` (no answer times under the faces). Leader: `when` (LeaderStepSchema).
 */
/**
 * What the author makes their own on any step (owner, 16 Dec 2026: "Texts + own boxes", this scene only): `heading` in
 * place of the step's big heading, `line` in place of the small line over it, and text boxes and pictures over the step.
 * The step's own parts (faces, lists, the leader) stay where the design puts them.
 */
export const StepOwnSchema = z.object({ heading: z.string().trim().min(1).max(60).optional(), line: z.string().trim().min(1).max(120).optional(),
  textBoxes: SceneTextBoxesSchema.optional(), slideImages: SlideImagesSchema.optional() }).strict();
// Named types: the step schemas sit in every scene of a game, so their inferred types are spelled out once here (the
// game's schema would otherwise grow past what the compiler writes out).
export type StepOwn = { heading?: string | undefined; line?: string | undefined; textBoxes?: SceneTextBox[] | undefined; slideImages?: SlideImage[] | undefined };
export type TitleStep = { text?: string | undefined; line?: string | undefined; textBoxes?: SceneTextBox[] | undefined; slideImages?: SlideImage[] | undefined };
export type RightStep = StepOwn & { order?: 'fastest' | 'points' | undefined; answer?: false | undefined; times?: false | undefined };
/** `when: 'new'`: only after a scene in which somebody new takes the lead (else the step is passed over); left out: always. */
export type LeaderStep = StepOwn & { when?: 'new' | undefined };
export type CustomStep = { textBoxes?: SceneTextBox[] | undefined; slideImages?: SlideImage[] | undefined };
export const TitleStepSchema = z.object({ text: z.string().trim().min(1).max(40).optional(), line: z.string().trim().min(1).max(120).optional(),
  textBoxes: SceneTextBoxesSchema.optional(), slideImages: SlideImagesSchema.optional() }).strict();
export const RightStepSchema = StepOwnSchema.extend({ order: z.enum(['fastest', 'points']).optional(), answer: z.literal(false).optional(), times: z.literal(false).optional() }).strict();
export const LeaderStepSchema = StepOwnSchema.extend({ when: z.literal('new').optional() }).strict();
const OwnStep = z.union([z.literal(true), StepOwnSchema as z.ZodType<StepOwn>]);
/** A step of the author's own (owner, 16 Dec 2026): an empty slide in the side's look with their own text boxes and pictures. */
export const CustomStepSchema = z.object({ textBoxes: SceneTextBoxesSchema.optional(), slideImages: SlideImagesSchema.optional() }).strict();
/** As many slides of the author's own on a side as they want (owner, 16 Dec 2026), up to this many. */
export const MAX_CUSTOM_SLIDES = 6;
export type CustomSlide = true | CustomStep;
/** One slide (games saved before), or a list of them played in order. */
export type CustomSlides = CustomSlide | CustomSlide[];
export type SceneBefore = { title?: true | TitleStep | undefined; scores?: true | StepOwn | undefined; custom?: CustomSlides | undefined };
export type SceneAfter = { right?: true | RightStep | undefined; points?: true | StepOwn | undefined; scores?: true | StepOwn | undefined; leader?: true | LeaderStep | undefined; territory?: true | TerritoryStep | undefined; custom?: CustomSlides | undefined };
const CustomSlide = z.union([z.literal(true), CustomStepSchema as z.ZodType<CustomStep>]);
const CustomSlidesSchema = z.union([CustomSlide, z.array(CustomSlide).min(1).max(MAX_CUSTOM_SLIDES)]);
export const SceneBeforeSchema: z.ZodType<SceneBefore> = z.object({ title: z.union([z.literal(true), TitleStepSchema]).optional(), scores: OwnStep.optional(), custom: CustomSlidesSchema.optional() }).strict();
export const SceneAfterSchema: z.ZodType<SceneAfter> = z.object({ right: z.union([z.literal(true), RightStepSchema]).optional(), points: OwnStep.optional(), scores: OwnStep.optional(), leader: z.union([z.literal(true), LeaderStepSchema as z.ZodType<LeaderStep>]).optional(),
  territory: z.union([z.literal(true), TerritoryStepSchema as z.ZodType<TerritoryStep>]).optional(), custom: CustomSlidesSchema.optional() }).strict();
/** A side's own slides in order (none, one from games saved before, or the list). */
export const customSlides = (value: CustomSlides | undefined): CustomSlide[] => Array.isArray(value) ? value : value ? [value] : [];
/** A step's settings: its object, or none for `true`. */
export const stepSettings = <T extends object>(value: true | T | undefined): Partial<T> => (value && value !== true ? value : {});
/** The steps switched on, in the order they play; the author's own slide once per slide. */
export const beforeSteps = (before: SceneBefore | undefined): BeforeStep[] =>
  BEFORE_STEPS.flatMap(step => step === 'custom' ? customSlides(before?.custom).map(() => step) : before?.[step] ? [step] : []);
export const afterSteps = (after: SceneAfter | undefined): AfterStep[] =>
  AFTER_STEPS.flatMap(step => step === 'custom' ? customSlides(after?.custom).map(() => step) : after?.[step] ? [step] : []);
export const ChoiceOptionSchema = z.object({ key: GameKeySchema, label: z.string().trim().min(1).max(MAX_ANSWER_LABEL_LENGTH) }).strict();
export const MIN_ANSWER_WIDTH_PERCENT = 8;
export const MIN_ANSWER_HEIGHT_PERCENT = 5;
export const AnswerPlacementSchema = SceneTextBoxPlacementSchema.extend({
  width: z.number().min(MIN_ANSWER_WIDTH_PERCENT).max(100),
  height: z.number().min(MIN_ANSWER_HEIGHT_PERCENT).max(100),
  rotation: z.number().int().min(-180).max(180).optional(),
});
export type AnswerPlacement = z.infer<typeof AnswerPlacementSchema>;
export const AnswerOptionSchema = ChoiceOptionSchema.extend({
  // Keep offsets relative to the submitted text until its outer whitespace is removed.
  label: z.string().refine(label => ChoiceOptionSchema.shape.label.safeParse(label).success, 'Invalid answer label'),
  placement: AnswerPlacementSchema.optional(),
  marks: SceneTextMarksSchema.optional(),
}).refine(option => !option.marks || option.marks.length <= MAX_ANSWER_LABEL_LENGTH && option.marks.every(mark => mark.end <= option.label.length),
  { path: ['marks'], message: 'Answer formatting ranges must fit inside the answer.' })
  .transform(({ label, marks, ...option }) => {
    const trimmed = label.trim();
    if (!marks?.length) return { ...option, label: trimmed };
    const offset = label.length - label.trimStart().length;
    const visible = marks.flatMap(mark => {
      const start = Math.max(0, mark.start - offset);
      const end = Math.min(trimmed.length, mark.end - offset);
      return start < end ? [{ ...mark, start, end }] : [];
    });
    return { ...option, label: trimmed, ...(visible.length ? { marks: visible } : {}) };
  });
export type AnswerOption = z.infer<typeof AnswerOptionSchema>;
/**
 * How a question's answers are laid out. The author's own choice stays; where it was left open, the number of
 * answers decides: up to six are tiles, seven and more a list.
 */
export const choiceLayout = (input: { layout?: 'list' | 'tiles' | undefined; options: readonly unknown[] }): 'list' | 'tiles' =>
  input.layout ?? (input.options.length <= 6 ? 'tiles' : 'list');
/** Columns of answer tiles on a phone: three answers go under each other at full width, every other count two across. */
export const tileColumns = (count: number): 1 | 2 => count === 3 ? 1 : 2;
/** Columns of answer tiles on the shared screen: three across for three answers and for five or more, else two. */
export const screenTileColumns = (count: number): 2 | 3 => count === 3 || count >= 5 ? 3 : 2;

/** The largest number a Guess the number round works with (either way from 0). */
export const NUMBER_LIMIT = 1_000_000_000;
export const GuessNumberSchema = z.number().finite().min(-NUMBER_LIMIT).max(NUMBER_LIMIT);
export const NumberInputSchema = z.object({ kind: z.literal('number'), min: GuessNumberSchema, max: GuessNumberSchema,
  step: z.number().finite().positive().max(NUMBER_LIMIT).optional(), unit: z.string().trim().min(1).max(20).optional() }).strict()
  .refine(input => input.min < input.max, 'The lowest number must be below the highest')
  .refine(input => (input.max - input.min) / (input.step ?? 1) <= 1_000_000, 'Too many steps between the lowest and highest number');
export type NumberInput = z.infer<typeof NumberInputSchema>;
/** A guess as the slider gives it: inside the range, on a step (counted from the lowest number). */
export function snapGuess(input: Pick<NumberInput, 'min' | 'max' | 'step'>, value: number): number {
  const step = input.step ?? 1; const steps = Math.round((Math.min(input.max, Math.max(input.min, value)) - input.min) / step);
  // Rounded to the step's decimals, so 0.1 steps give 0.3 and not 0.30000000000000004.
  const decimals = Math.min(10, (String(step).split('.')[1] ?? '').length);
  return Math.min(input.max, Number((input.min + steps * step).toFixed(decimals)));
}
/**
 * The points one guess earns in a Guess the number round: the closest guess (or guesses) get all of `awardMilli`;
 * the others get less the further off they are, and nothing from a quarter of the range away.
 */
export function guessPoints(awardMilli: bigint, distance: number, closest: number, span: number): bigint {
  if (distance <= closest) return awardMilli;
  const share = Math.max(0, 1 - distance / (span / 4));
  return BigInt(Math.floor(Number(awardMilli) * share / 1000)) * 1000n;
}

export const InputSchema = z.discriminatedUnion('kind', [
  // `layout` is how the phone presents the options: a compact list or large
  // pressable tiles. Optional so existing saved definitions keep their hash.
  z.object({ kind: z.literal('choice'), options: z.array(AnswerOptionSchema).min(2).max(12), layout: z.enum(['list', 'tiles']).optional() }).strict().refine(
    input => new Set(input.options.map(option => option.key)).size === input.options.length, 'Choice keys must be unique',
  ),
  // The player arranges every item into an order.
  z.object({ kind: z.literal('order'), items: z.array(ChoiceOptionSchema).min(2).max(8) }).strict().refine(
    input => new Set(input.items.map(item => item.key)).size === input.items.length, 'Item keys must be unique',
  ),
  z.object({ kind: z.literal('text'), maxLength: z.number().int().min(1).max(2000) }).strict(),
  // The player uploads one picture, GIF or video; each round lists what it accepts.
  z.object({ kind: z.literal('media'), accept: z.array(MediaKindSchema).min(1).max(3) }).strict().refine(input => new Set(input.accept).size === input.accept.length, 'Accepted media kinds must be unique'),
  // The player draws (strokes, see drawing.ts). `blind`: the player cannot see their own drawing until it is sent.
  // `start`: a doodle everyone gets to finish. Both optional, so earlier definitions keep their hash.
  z.object({ kind: z.literal('drawing'), maxStrokes: z.number().int().min(1).max(600), blind: z.boolean().optional(), start: DrawingSchema.optional() }).strict(),
  // Guess the number: the player picks a number from `min` to `max` (in steps of `step`, 1 when left out) with a slider.
  // `unit`: a word shown with the number (“m”, “years”). The right number is in the round's scoring, never here.
  NumberInputSchema,
]);
export const ResultCardsSchema = z.union([z.literal('manual'), z.number().int().min(1).max(60)]);
export const VotingModeSchema = z.enum(['single', 'multi', 'ranked']);
export const MAX_BALLOT_SELECTIONS = 8;
/** A player's own line with a picture, video or drawing they sent (page 41, owner 23 Dec 2026): shown once the results are. */
export const PlayerCaptionSchema = z.string().trim().min(1).max(80);
/** How long a sent video plays (measured on the phone, so only used for how long its result card stays on screen). */
export const VideoLengthSchema = z.number().int().min(1).max(600_000);
export const SubmissionValueSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('choice'), choiceKey: GameKeySchema }).strict(),
  z.object({ kind: z.literal('order'), keys: z.array(GameKeySchema).min(2).max(8) }).strict(),
  z.object({ kind: z.literal('number'), value: GuessNumberSchema }).strict(),
  z.object({ kind: z.literal('text'), text: z.string().trim().min(1).max(2000) }).strict(),
  z.object({ kind: z.literal('drawing'), assetId: GameIdSchema, caption: PlayerCaptionSchema.optional() }).strict(),
  z.object({ kind: z.literal('media'), assetId: GameIdSchema, caption: PlayerCaptionSchema.optional(), durationMs: VideoLengthSchema.optional() }).strict(),
  // A vote names one entry of the ballot shown for this stage.
  z.object({ kind: z.literal('vote'), submissionId: GameIdSchema }).strict(),
  // Who wrote this?: the player a guesser thinks wrote the card on show (or the person, for an answer given before the game by someone not in the room).
  z.object({ kind: z.literal('author'), playerId: GameIdSchema }).strict(),
  // Quiz about a player: the option (by its place in the card's list) a guesser thinks is the person's own answer.
  z.object({ kind: z.literal('pick'), index: z.number().int().min(0).max(MAX_ABOUT_OPTIONS - 1) }).strict(),
  // Most likely to…: the player a voter picks for the statement on show (never themselves).
  z.object({ kind: z.literal('likely'), playerId: GameIdSchema }).strict(),
  z.object({ kind: z.literal('vote-list'), submissionIds: z.array(GameIdSchema).min(1).max(MAX_BALLOT_SELECTIONS).refine(ids => new Set(ids).size === ids.length) }).strict(),
  // A minigame result, measured on the phone and checked by the server.
  MinigameValueSchema,
  // A bet in a duel: the duelist this player thinks will win.
  z.object({ kind: z.literal('bet'), playerId: GameIdSchema }).strict(),
]);
export type SubmissionValue = z.infer<typeof SubmissionValueSchema>;
export function voteChoices(value: SubmissionValue | undefined): readonly string[] {
  return value?.kind === 'vote' ? [value.submissionId] : value?.kind === 'vote-list' ? value.submissionIds : [];
}

const envelope = { formatVersion: z.literal(1), commandId: GameIdSchema, sessionId: GameIdSchema };
const hostEnvelope = { ...envelope, expectedRevision: RevisionSchema };
export const GameCommandSchema = z.discriminatedUnion('type', [
  z.object({ ...hostEnvelope, type: z.literal('session.create'), expectedRevision: z.literal(0), gameVersionId: GameIdSchema, mode: z.enum(['LIVE', 'REHEARSAL']) }).strict(),
  z.object({ ...hostEnvelope, type: z.literal('session.start') }).strict(),
  z.object({ ...hostEnvelope, type: z.literal('minigame.tryout'), game: GameKeySchema,
    poolPlayers: z.union([z.tuple([GameIdSchema]), z.tuple([GameIdSchema, GameIdSchema])]).optional(),
    poolSeconds: PoolMatchSecondsSchema.optional(), poolBallBehavior: PoolBallBehaviorSchema.optional(), poolStart: PoolStartSchema.optional() }).strict(),
  z.object({ ...hostEnvelope, type: z.literal('session.pause') }).strict(),
  z.object({ ...hostEnvelope, type: z.literal('session.resume') }).strict(),
  z.object({ ...hostEnvelope, type: z.literal('stage.close'), stageRunId: GameIdSchema }).strict(),
  z.object({ ...hostEnvelope, type: z.literal('stage.advance'), stageRunId: GameIdSchema }).strict(),
  z.object({ ...hostEnvelope, type: z.literal('stage.judge'), stageRunId: GameIdSchema, playerId: GameIdSchema, amountMilli: AwardMilliSchema }).strict(),
  // The host stays in control of a running clock: add time, replace the remaining
  // time, or remove the limit. Allowed while the room is running or paused.
  z.object({ ...hostEnvelope, type: z.literal('stage.timer'), stageRunId: GameIdSchema, change: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('add'), ms: StageDurationSchema }).strict(),
    z.object({ kind: z.literal('set'), ms: StageDurationSchema }).strict(),
    z.object({ kind: z.literal('clear') }).strict(),
  ]) }).strict(),
  z.object({ ...hostEnvelope, type: z.literal('stage.reopen'), stageRunId: GameIdSchema, durationMs: StageDurationSchema.nullable() }).strict(),
  // Shows the closed stage's answer, awards and updated scores to everyone.
  z.object({ ...hostEnvelope, type: z.literal('stage.reveal'), stageRunId: GameIdSchema }).strict(),
  z.object({ ...envelope, type: z.literal('stage.autoReveal'), stageRunId: GameIdSchema }).strict(),
  // Wait stops the count to an automatic reveal (`hold`), Go on starts it again.
  z.object({ ...hostEnvelope, type: z.literal('stage.hold'), stageRunId: GameIdSchema, hold: z.boolean() }).strict(),
  // The host goes on from a vote's winner to its result cards (page 41).
  z.object({ ...hostEnvelope, type: z.literal('stage.winnerShown'), stageRunId: GameIdSchema }).strict(),
  // The shared screen could not play a video card for 8 s: the room skips it (sent by the server for the screen, page 41).
  z.object({ ...envelope, type: z.literal('stage.cardFailed'), stageRunId: GameIdSchema, cardId: GameIdSchema }).strict(),
  // The host plays a Round scene's graphic entrance again on every screen (owner, 16 Dec 2026).
  z.object({ ...hostEnvelope, type: z.literal('stage.replayGraphic'), stageRunId: GameIdSchema }).strict(),
  z.object({ ...hostEnvelope, type: z.literal('stage.graphPlayback'), stageRunId: GameIdSchema, action: GraphPlaybackActionSchema }).strict(),
  // Where in the world?: the reveal's step on the shared screen (1 everyone's pins, 2 the answer, 3 closest three), or Replay.
  z.object({ ...hostEnvelope, type: z.literal('stage.geoReveal'), stageRunId: GameIdSchema, action: GeoRevealActionSchema }).strict(),
  // Territory (page 44 item 7, page 48 boards 15–19). Players: tap a country to take (the moving team) or guess where it
  // goes (the others); answer a battle question (`lock`: the captain's answer for the team); guess who wins a battle.
  // The host: decide a battle, ask another question, or let the move go.
  z.object({ ...envelope, type: z.literal('territory.pick'), stageRunId: GameIdSchema, code: z.string().regex(/^[A-Z0-9]{3}$/), take: z.literal(true).optional() }).strict(),
  z.object({ ...envelope, type: z.literal('territory.answer'), stageRunId: GameIdSchema, value: BattleValueSchema, lock: z.literal(true).optional() }).strict(),
  z.object({ ...envelope, type: z.literal('territory.winner'), stageRunId: GameIdSchema, teamId: GameIdSchema }).strict(),
  z.object({ ...hostEnvelope, type: z.literal('territory.decide'), stageRunId: GameIdSchema, teamId: GameIdSchema }).strict(),
  z.object({ ...hostEnvelope, type: z.literal('territory.another'), stageRunId: GameIdSchema }).strict(),
  z.object({ ...hostEnvelope, type: z.literal('territory.skip'), stageRunId: GameIdSchema }).strict(),
  // Quiz board (page 70). A player picks a square (`after`: the questions played so far) or buzzes; the rest is the host's.
  // The host's carry no expected revision: any phone's tap changes that, and each names its question (and player) instead,
  // so a late or repeated one is refused by the board itself. The host ends the board early with stage.close.
  z.object({ ...envelope, type: z.literal('quizBoard.pick'), stageRunId: GameIdSchema, after: QuizBoardTurnSchema.or(z.literal(0)), place: QuizBoardPlaceSchema }).strict(),
  z.object({ ...envelope, type: z.literal('quizBoard.buzz'), stageRunId: GameIdSchema, turn: QuizBoardTurnSchema }).strict(),
  // Everybody answers and the last question (page 70): a player's own answer and bet.
  z.object({ ...envelope, type: z.literal('quizBoard.answer'), stageRunId: GameIdSchema, turn: QuizBoardTurnSchema, answer: QuizBoardAnswerSchema }).strict(),
  z.object({ ...envelope, type: z.literal('quizBoard.bet'), stageRunId: GameIdSchema, turn: QuizBoardTurnSchema, amount: QuizBoardBetSchema }).strict(),
  // The host: on from a step (`at`: which answer of the last question is open), and back to the answers after the points.
  z.object({ ...envelope, type: z.literal('quizBoard.step'), stageRunId: GameIdSchema, turn: QuizBoardTurnSchema, from: z.enum(QUIZ_BOARD_STEPS), at: z.number().int().min(0).max(1000).optional() }).strict(),
  // Steal, swap and freeze: who it is about; null skips it. Also for the host.
  z.object({ ...envelope, type: z.literal('quizBoard.choose'), stageRunId: GameIdSchema, turn: QuizBoardTurnSchema, seat: GameIdSchema.nullable() }).strict(),
  z.object({ ...envelope, type: z.literal('quizBoard.recheck'), stageRunId: GameIdSchema, turn: QuizBoardTurnSchema }).strict(),
  z.object({ ...envelope, type: z.literal('quizBoard.pickFor'), stageRunId: GameIdSchema, after: QuizBoardTurnSchema.or(z.literal(0)), place: QuizBoardPlaceSchema }).strict(),
  z.object({ ...envelope, type: z.literal('quizBoard.open'), stageRunId: GameIdSchema, turn: QuizBoardTurnSchema }).strict(),
  z.object({ ...envelope, type: z.literal('quizBoard.judge'), stageRunId: GameIdSchema, turn: QuizBoardTurnSchema, playerId: GameIdSchema, right: z.boolean() }).strict(),
  z.object({ ...envelope, type: z.literal('quizBoard.change'), stageRunId: GameIdSchema, turn: QuizBoardTurnSchema, playerId: GameIdSchema, right: z.boolean() }).strict(),
  z.object({ ...envelope, type: z.literal('quizBoard.show'), stageRunId: GameIdSchema, turn: QuizBoardTurnSchema }).strict(),
  z.object({ ...envelope, type: z.literal('quizBoard.next'), stageRunId: GameIdSchema, turn: QuizBoardTurnSchema }).strict(),
  z.object({ ...envelope, type: z.literal('quizBoard.back'), stageRunId: GameIdSchema, turn: QuizBoardTurnSchema }).strict(),
  z.object({ ...envelope, type: z.literal('quizBoard.more'), stageRunId: GameIdSchema, turn: QuizBoardTurnSchema }).strict(),
  // A map scene drawn live: the host draws another place for the one coming up (`current` before it starts, `next` after a reveal).
  z.object({ ...hostEnvelope, type: z.literal('stage.geoRedraw'), stageRunId: GameIdSchema, which: z.enum(['current', 'next']) }).strict(),
  // A map scene's Places (page 48, board 13): `swap` a place for another from the pack (the one being played starts again),
  // `skip` the place being played (nobody gets points for it), `remove` a place to come.
  z.object({ ...hostEnvelope, type: z.literal('stage.geoPlaces'), stageRunId: GameIdSchema, action: z.enum(['swap', 'skip', 'remove', 'still']), index: z.number().int().min(0).max(99) }).strict(),
  // The next result card, or with `back` the one before (owner, 16 Dec 2026: back and forward through the cards).
  // `index` (page 40): straight to that card (a click on its tile); `back` and `index` are not sent together.
  z.object({ ...hostEnvelope, type: z.literal('stage.nextResult'), stageRunId: GameIdSchema, back: z.literal(true).optional(), index: z.number().int().min(0).max(MAX_RESULT_CARDS).optional() }).strict()
    .refine(command => !(command.back && command.index !== undefined), 'Back or a card, not both'),
  // One result card (page 40; `cardId`: the upload's or drawing's asset, or the voted answer's submission): `skipped` leaves it
  // out of the one-by-one show, `hidden` takes it away from the room (screen and phones, also all at once), `named: false`
  // shows it without its maker's name. Each can be set back. `index`: in the one-by-one show, the card to show next in the
  // same step (Skip this one moves on; a skipped tile brought back is shown).
  z.object({ ...hostEnvelope, type: z.literal('stage.resultCard'), stageRunId: GameIdSchema, cardId: GameIdSchema, skipped: z.boolean().optional(), hidden: z.boolean().optional(), named: z.boolean().optional(),
    index: z.number().int().min(0).max(MAX_RESULT_CARDS - 1).optional() }).strict()
    .refine(command => command.skipped !== undefined || command.hidden !== undefined || command.named !== undefined, 'Choose what to change'),
  // The host shows a revealed upload, drawing or vote round's results one by one or all at once (overrides the scene's setting).
  z.object({ ...hostEnvelope, type: z.literal('stage.resultCards'), stageRunId: GameIdSchema, show: z.enum(['one', 'all']) }).strict(),
  // Show answers: which card is shown (one at a time), and per card: skip it (or bring it back) or show who wrote it.
  z.object({ ...hostEnvelope, type: z.literal('answers.show'), stageRunId: GameIdSchema, index: z.number().int().min(0).max(MAX_SHOWN_ANSWERS - 1) }).strict(),
  z.object({ ...hostEnvelope, type: z.literal('answers.card'), stageRunId: GameIdSchema, submissionId: GameIdSchema, skipped: z.boolean().optional(), named: z.literal(true).optional() }).strict(),
  // The host skips the round card of a scene that starts a new round.
  z.object({ ...hostEnvelope, type: z.literal('stage.skipRoundCard'), stageRunId: GameIdSchema }).strict(),
  // To the next scene: end the animation that plays now, on every screen (nothing plays: nothing happens), or take a
  // different one that fits for the coming scene (`stageRunId`: the round whose result is on).
  z.object({ ...hostEnvelope, type: z.literal('nextScene.skip') }).strict(),
  z.object({ ...hostEnvelope, type: z.literal('nextScene.another'), stageRunId: GameIdSchema }).strict(),
  // A minigame draw in one scene: the host draws a game (`index` absent: at random) or picks one (`index`: its place in the draw).
  z.object({ ...hostEnvelope, type: z.literal('stage.draw'), stageRunId: GameIdSchema, index: z.number().int().min(0).max(7).optional() }).strict(),
  // Takes back the host's latest Close answers, Reveal or Next (`stepCommandId`: that step's commandId), within
  // UNDO_SECONDS and only while nothing else happened since. Points it gave are taken back with new score entries.
  z.object({ ...hostEnvelope, type: z.literal('stage.undo'), stepCommandId: GameIdSchema }).strict(),
  // Test bench only (practice rooms, never a real game): go to any question of the game, earlier or later, and play it
  // from the start. The question on screen ends without points; earlier points of the chosen one are taken back.
  // In the lobby it starts the game at that question.
  z.object({ ...hostEnvelope, type: z.literal('stage.jump'), nodeKey: GameKeySchema, stageKey: GameKeySchema }).strict(),
  // A correction is a new ledger entry; earlier awards and judgments are never edited.
  // The host overrules a quiz or ordering round on one answer (after the reveal): correct, not correct, or null: back to the round's own scoring.
  z.object({ ...hostEnvelope, type: z.literal('score.verdict'), submissionId: GameIdSchema, correct: z.boolean().nullable() }).strict(),
  z.object({ ...hostEnvelope, type: z.literal('score.adjust'), playerId: GameIdSchema, amountMilli: AdjustmentMilliSchema, reason: z.string().trim().min(1).max(120) }).strict(),
  // Team forming before a team round starts. The host can always change the
  // proposal; players may pick a team only when the round lets them choose.
  z.object({ ...hostEnvelope, type: z.literal('teams.shuffle'), stageRunId: GameIdSchema, method: z.literal('skill').optional() }).strict(),
  z.object({ ...hostEnvelope, type: z.literal('teams.assign'), stageRunId: GameIdSchema, playerId: GameIdSchema, teamIndex: z.number().int().min(0).max(11).nullable() }).strict(),
  z.object({ ...hostEnvelope, type: z.literal('teams.captain'), stageRunId: GameIdSchema, playerId: GameIdSchema }).strict(),
  // Captains assigned (the host picks; otherwise one at random) or elected (each player votes for a teammate). The host can switch while teams are made.
  z.object({ ...hostEnvelope, type: z.literal('teams.startTotal'), stageRunId: GameIdSchema, teamIndex: z.number().int().min(0).max(11), amountMilli: z.string().regex(/^-?(0|[1-9][0-9]{0,11})$/) }).strict(),
  z.object({ ...hostEnvelope, type: z.literal('teams.captainPick'), stageRunId: GameIdSchema, pick: z.enum(CAPTAIN_PICKS) }).strict(),
  // An elected captain: a player's vote for a teammate (changeable until the teams are confirmed).
  z.object({ ...envelope, type: z.literal('teams.vote'), stageRunId: GameIdSchema, playerId: GameIdSchema }).strict(),
  z.object({ ...hostEnvelope, type: z.literal('teams.confirm'), stageRunId: GameIdSchema }).strict(),
  // Teams in three steps (owner, 15 Dec 2026): make the teams, then each team names itself and picks its colour (`naming`;
  // its captain when it has one; the host can still change them), then the host shows them (teams.confirm). `make` goes back.
  z.object({ ...hostEnvelope, type: z.literal('teams.step'), stageRunId: GameIdSchema, step: z.enum(['make', 'naming']) }).strict(),
  // A scene that explains itself first: the host starts it once everyone has read it (players tap “Got it”).
  z.object({ ...hostEnvelope, type: z.literal('stage.explained'), stageRunId: GameIdSchema }).strict(),
  // Skip steps (board ST_parts, host): before the question, past the steps (and How it works) straight to the round; after the
  // reveal, past the steps that are left to the next scene.
  z.object({ ...hostEnvelope, type: z.literal('stage.skipSteps'), stageRunId: GameIdSchema }).strict(),
  // Back one step before the scene or after its reveal (owner, 16 Dec 2026); from the first step after it, back to the reveal.
  z.object({ ...hostEnvelope, type: z.literal('stage.stepBack'), stageRunId: GameIdSchema }).strict(),
  // A round the host judged after its reveal: show the winning team (or teams) on every screen before moving on (owner, 16 Dec 2026).
  z.object({ ...hostEnvelope, type: z.literal('stage.celebrate'), stageRunId: GameIdSchema }).strict(),
  z.object({ ...envelope, type: z.literal('stage.understood'), stageRunId: GameIdSchema }).strict(),
  // The host adds a team (up to 12) or removes one; a removed team's players become unassigned.
  z.object({ ...hostEnvelope, type: z.literal('teams.add'), stageRunId: GameIdSchema }).strict(),
  z.object({ ...hostEnvelope, type: z.literal('teams.remove'), stageRunId: GameIdSchema, teamIndex: z.number().int().min(0).max(11) }).strict(),
  // The game's teams changed mid-game by the host (Players → Edit teams): who is in which team, captains, names and colours,
  // teams added or removed. A new lineup from the next team round on; every total stays as it was.
  z.object({ ...hostEnvelope, type: z.literal('teams.edit'), teams: z.array(z.object({ teamId: GameIdSchema.nullable(), name: z.string().trim().min(1).max(30), color: TeamColorSchema,
    memberIds: z.array(GameIdSchema).max(500), captainId: GameIdSchema.nullable() }).strict()).min(1).max(12) }).strict(),
  z.object({ ...envelope, type: z.literal('teams.choose'), stageRunId: GameIdSchema, teamIndex: z.number().int().min(0).max(11) }).strict(),
  // A team's colour while teams are made: the host picks any colour; a member picks one of the swatches for their own team when the scene lets teams choose.
  z.object({ ...envelope, type: z.literal('teams.color'), stageRunId: GameIdSchema, teamIndex: z.number().int().min(0).max(11), color: TeamColorSchema }).strict(),
  // A team's name while teams are made: the host renames any team; a team names itself (its captain when it has one) when the scene lets teams choose.
  z.object({ ...envelope, type: z.literal('teams.name'), stageRunId: GameIdSchema, teamIndex: z.number().int().min(0).max(11), name: z.string().trim().min(1).max(30) }).strict(),
  // A team's winning celebration while teams are made: a member for their own team, or the host for any.
  z.object({ ...envelope, type: z.literal('teams.celebration'), stageRunId: GameIdSchema, teamIndex: z.number().int().min(0).max(11), celebration: TeamCelebrationSchema.nullable() }).strict(),
  // In a team round the host judges each team.
  z.object({ ...hostEnvelope, type: z.literal('stage.judgeTeam'), stageRunId: GameIdSchema, teamId: GameIdSchema, amountMilli: AwardMilliSchema }).strict(),
  // Give the rest 0 (page 40): every player (or team) not judged yet gets 0 points.
  z.object({ ...hostEnvelope, type: z.literal('stage.judgeRest'), stageRunId: GameIdSchema }).strict(),
  // A judging criterion's winners (players, or teams in a team round; several: tied, each gets its points). Sent again
  // with others, or none, it replaces the earlier choice: those points are taken back.
  z.object({ ...hostEnvelope, type: z.literal('stage.criterion'), stageRunId: GameIdSchema, criterionKey: GameKeySchema, playerIds: z.array(GameIdSchema).max(100), teamIds: z.array(GameIdSchema).max(24) }).strict(),
  // The host picks a route at any time before one is recorded: while voting
  // (which closes the vote), on a tie, or when nobody voted. Final once recorded.
  z.object({ ...hostEnvelope, type: z.literal('route.decide'), stageRunId: GameIdSchema, optionKey: GameKeySchema }).strict(),
  // Closes a stage whose server deadline has passed. Valid only after that
  // deadline, so it carries no revision and cannot end a stage early.
  z.object({ ...envelope, type: z.literal('stage.timeout'), stageRunId: GameIdSchema }).strict(),
  // Concurrent players do not depend on a global session revision. The stage ID
  // binds the answer to its original stage, including after a reconnect.
  z.object({ ...envelope, type: z.literal('submission.submit'), stageRunId: GameIdSchema, value: SubmissionValueSchema }).strict(),
  // A player's own line with the picture, video or drawing they sent (null takes it away), until the results are shown.
  z.object({ ...envelope, type: z.literal('submission.caption'), stageRunId: GameIdSchema, caption: PlayerCaptionSchema.nullable() }).strict(),
  // A choice tapped but not sent yet (a room without Save on tap): the server keeps it, and counts it as the answer
  // if the round closes before it is sent. Only the player's own latest pick is kept; it is never shown to anyone.
  z.object({ ...envelope, type: z.literal('submission.pick'), stageRunId: GameIdSchema, choiceKey: GameKeySchema }).strict(),
  // A player changes their own look (character parts only), at any time.
  z.object({ ...envelope, type: z.literal('player.look'), look: PlayerLookSchema }).strict(),
  // The host takes away a player's photo or drawn picture (the character stays).
  z.object({ ...hostEnvelope, type: z.literal('player.removePicture'), playerId: GameIdSchema }).strict(),
  // The host renames a player, gives them a new photo, sets their look in the character builder, or gives them a new random look.
  z.object({ ...hostEnvelope, type: z.literal('player.moderate'), playerId: GameIdSchema, displayName: z.string().trim().min(1).max(40).optional(),
    photoId: GameIdSchema.optional(), look: PlayerLookSchema.optional(), randomLook: z.literal(true).optional() }).strict()
    .refine(command => command.displayName !== undefined || command.photoId !== undefined || command.look !== undefined || command.randomLook !== undefined, 'Choose a name, photo or look'),
  // The host spins the wheel of fortune set on this scene (again, if they like); the server picks the entry.
  z.object({ ...hostEnvelope, type: z.literal('wheel.spin'), stageRunId: GameIdSchema }).strict(),
  // The host closes the spun wheel on every screen: its result stays up until then (the result stays in the corner).
  z.object({ ...hostEnvelope, type: z.literal('wheel.close'), stageRunId: GameIdSchema }).strict(),
  // The host clears the last wheel result (the note in the corner) from every screen; the next spin brings a new one.
  z.object({ ...hostEnvelope, type: z.literal('wheel.clear'), stageRunId: GameIdSchema }).strict(),
  // A duel: the host picks the two duelists (when the scene lets the host pick, or again before anyone bets),
  // and later the winner, which pays the winner, the loser's place and every right bet at once.
  z.object({ ...hostEnvelope, type: z.literal('duel.pick'), stageRunId: GameIdSchema, playerIds: z.tuple([GameIdSchema, GameIdSchema]) }).strict(),
  // The host names the winner, or calls a tie (page 40; owner, 21 Dec 2026: nobody gets the places, no bet pays).
  z.object({ ...hostEnvelope, type: z.literal('duel.decide'), stageRunId: GameIdSchema, winnerId: GameIdSchema.optional(), tie: z.literal(true).optional() }).strict()
    .refine(command => (command.winnerId === undefined) !== (command.tie === undefined), 'Name a winner or a tie, not both.'),
  // A duel played as a head-to-head game: the duelists' moves (once betting has closed), or giving up.
  z.object({ ...envelope, type: z.literal('duel.move'), stageRunId: GameIdSchema, move: HeadToHeadMoveSchema }).strict(),
  z.object({ ...envelope, type: z.literal('duel.resign'), stageRunId: GameIdSchema }).strict(),
  // Chess: offering a draw, or answering the other duelist's offer.
  z.object({ ...envelope, type: z.literal('duel.draw'), stageRunId: GameIdSchema, answer: DrawAnswerSchema }).strict(),
  // One turn of a relay drawing (Pass the pencil): the strokes this player added in turn `turn`.
  z.object({ ...envelope, type: z.literal('minigame.part'), stageRunId: GameIdSchema, turn: z.number().int().min(0).max(63), assetId: GameIdSchema }).strict(),
  // A team step game (Drive the bus…): a move for the team's step `step`. Applied at once, or in a team vote a member's vote;
  // `decide`: count the votes cast so far now (only someone who voted).
  z.object({ ...envelope, type: z.literal('minigame.move'), stageRunId: GameIdSchema, step: z.number().int().min(0).max(63), option: z.string().min(1).max(40), decide: z.literal(true).optional() }).strict(),
  // A team vote's time ran out (sent by the server's timer), or the host decides it now: the votes cast decide.
  // Undercover: `clued` (the speaker gave their clue), `vote` for `playerId`, `guess` (a voted-out Mr. White guesses the word), or `next`
  // (move on: the host any time, a player once the clue, vote or guess time is up).
  z.object({ ...envelope, type: z.literal('undercover.act'), stageRunId: GameIdSchema, action: z.enum(['clued', 'vote', 'guess', 'next']), round: z.number().int().min(1).max(64),
    playerId: GameIdSchema.optional(), guess: z.string().trim().min(1).max(60).optional() }).strict(),
  // Draw together. A player: `pick` an idea, `ready`, `done` (a part with its pictures), `change` (draw on), `take` (the part of
  // someone who left), `guess`, `vote` for a guess, `bet`, `verdict` (when the team that drew decides). The host: `next`,
  // `verdict`, `answer`, `ideas` (three new ones for a team), `replay`. `away`: the server says whose phone is gone.
  z.object({ ...envelope, type: z.literal('together.act'), stageRunId: GameIdSchema, action: z.enum(['pick', 'ready', 'done', 'change', 'take', 'guess', 'vote', 'bet', 'verdict', 'next', 'answer', 'ideas', 'replay', 'away']),
    phase: z.enum(DRAW_PHASES).optional(), turn: z.number().int().min(0).max(99).optional(), show: z.number().int().min(0).max(63).optional(), idea: z.number().int().min(0).max(9).optional(),
    paper: z.number().int().min(0).max(255).optional(), part: z.number().int().min(0).max(255).optional(), assets: z.array(GameIdSchema).max(DRAW_FRAMES_MAX).optional(),
    yes: z.boolean().optional(), text: DrawGuessSchema.optional(), playerId: GameIdSchema.optional(), teamId: GameIdSchema.optional(), verdict: z.enum(DRAW_VERDICTS).optional(),
    players: z.array(GameIdSchema).max(512).optional() }).strict(),
  z.object({ ...envelope, type: z.literal('minigame.decide'), stageRunId: GameIdSchema, side: z.string().min(1).max(80), step: z.number().int().min(0).max(63), now: z.literal(true).optional() }).strict(),
]);
export type GameCommand = z.infer<typeof GameCommandSchema>;
/** How long the host's Undo toast offers to take back Close answers, Reveal or Next (the server allows a little longer, for a slow connection). */
export const UNDO_SECONDS = 6;
/** The host steps that can be undone, as the room offers them. */
export const UNDO_STEPS = ['close', 'reveal', 'next'] as const;
export type UndoStep = typeof UNDO_STEPS[number];
/** How long the stamp (“Everybody's in!”) lies on a round that just closed, before the question comes. */
export const CLOSING_STAMP_MS = 2500;
/** Round commands available to the phone holding delegated host controls. */
export const HOST_PHONE_COMMANDS = ['session.start', 'session.pause', 'session.resume', 'stage.close', 'stage.advance', 'stage.explained', 'stage.skipSteps', 'stage.stepBack', 'stage.celebrate', 'stage.reveal', 'stage.hold', 'stage.nextResult', 'stage.resultCards', 'stage.winnerShown', 'answers.show', 'answers.card', 'nextScene.skip', 'nextScene.another'] as const;
/** Whether the phone with the host controls may send this as the host. Draw together's own moves stay the player's; only going on is the host's. */
export const hostPhoneMay = (command: { type?: string | undefined; action?: unknown }) => (HOST_PHONE_COMMANDS as readonly string[]).includes(command.type ?? '')
  || (command.type === 'together.act' && (command.action === 'next' || command.action === 'answer'));
const WITH_REVISION: ReadonlySet<string> = new Set(GameCommandSchema.options.filter(option => 'expectedRevision' in option.shape).map(option => option.shape.type.value));
/** Whether a command names the room's revision it was given on. The others guard themselves (a quiz board by its turn), so a tap by somebody else a moment before does not refuse them. */
export const namesRevision = (type: string): boolean => WITH_REVISION.has(type);
/** Commands available to an ordinary player. */
export const PLAYER_COMMANDS: readonly GameCommand['type'][] = ['submission.submit', 'submission.caption', 'submission.pick', 'teams.choose', 'teams.color', 'teams.name', 'teams.celebration', 'teams.vote', 'stage.understood', 'player.look', 'minigame.part', 'minigame.move', 'undercover.act', 'together.act', 'duel.move', 'duel.resign', 'duel.draw', 'territory.pick', 'territory.answer', 'territory.winner', 'quizBoard.pick', 'quizBoard.buzz', 'quizBoard.answer', 'quizBoard.bet', 'quizBoard.choose'];
export const CommandReceiptSchema = z.object({
  formatVersion: z.literal(1), commandId: GameIdSchema, sessionId: GameIdSchema,
  revision: RevisionSchema, type: z.enum(GameCommandSchema.options.map(option => option.shape.type.value)),
  stageRunId: GameIdSchema.nullable(), submissionId: GameIdSchema.nullable(),
}).strict();
export type CommandReceipt = z.infer<typeof CommandReceiptSchema>;

export const GameErrorCodeSchema = z.enum([
  'INVALID_COMMAND', 'INVALID_DEFINITION', 'UNSUPPORTED_FEATURE', 'FORBIDDEN', 'NOT_FOUND',
  'REVISION_CONFLICT', 'COMMAND_KEY_REUSED', 'INVALID_STATE', 'INELIGIBLE',
  'ALREADY_SUBMITTED', 'ALREADY_JUDGED', 'INVALID_SUBMISSION', 'GAME_UNAVAILABLE', 'TOO_LATE', 'ALREADY_DECIDED', 'DECISION_PENDING',
]);
export type GameErrorCode = z.infer<typeof GameErrorCodeSchema>;

const SignedMilliSchema = z.string().regex(/^-?(0|[1-9][0-9]*)$/);
/** The most of one written answer a result screen gets. */
export const SHOWN_TEXT_LENGTH = 400;
// Present only after the host reveals a closed stage.
export const StageRevealSchema = z.object({
  answer: z.discriminatedUnion('kind', [
    // `correctIds`: the players whose own answer was the right one, fastest first (absent in older views, for a poll, and where a team answers as one).
    z.object({ kind: z.literal('choice'), correctChoiceKey: GameKeySchema.nullable(), counts: z.array(z.object({ choiceKey: GameKeySchema, count: z.number().int().min(0) }).strict()),
      correctIds: z.array(GameIdSchema).optional(),
      // A poll answered by each player (no right answer, no team answers): who picked each answer, shown once revealed (page 53).
      pickers: z.array(z.object({ choiceKey: GameKeySchema, playerIds: z.array(GameIdSchema) }).strict()).optional(),
      // Where a team answers as one: each team's answer, in the order they came in (page 60: the teams stand on their answer).
      teamPicks: z.array(z.object({ teamId: GameIdSchema, choiceKey: GameKeySchema }).strict()).optional() }).strict(),
    // `scores`: each answer's places that were right (0 is the first), in the order they came in; the wrong ones are never sent as answered.
    z.object({ kind: z.literal('order'), correctOrder: z.array(GameKeySchema).nullable(),
      scores: z.array(z.object({ playerId: GameIdSchema.nullable(), teamId: GameIdSchema.nullable(), right: z.array(z.number().int().min(0)) }).strict()).optional(),
      // Without a right order: the order chosen most (the first of equals) and who chose it.
      popular: z.object({ keys: z.array(GameKeySchema), by: z.array(z.object({ playerId: GameIdSchema.nullable(), teamId: GameIdSchema.nullable() }).strict()) }).strict().optional() }).strict(),
    // A writing round whose answers are not voted on, guessed or shown without names later: what everyone wrote, for the shared screen
    // (a long answer is cut). Phones only get it when no screen is connected.
    z.object({ kind: z.literal('text'), entries: z.array(z.object({ submissionId: GameIdSchema, playerId: GameIdSchema.nullable(), teamId: GameIdSchema.nullable(), text: z.string().max(SHOWN_TEXT_LENGTH) }).strict()) }).strict(),
    // Guess the number: the right number (null for a round without one) and the closest guesses, closest first.
    z.object({ kind: z.literal('number'), answer: GuessNumberSchema.nullable(), closest: z.array(z.object({ playerId: GameIdSchema.nullable(), teamId: GameIdSchema.nullable(), value: GuessNumberSchema }).strict()).max(12),
      // Everyone's guess, closest first (page 60: everyone stands on the line), or lowest first without a right number; absent in older views.
      guesses: z.array(z.object({ playerId: GameIdSchema.nullable(), teamId: GameIdSchema.nullable(), value: GuessNumberSchema }).strict()).optional(),
      count: z.number().int().min(0) }).strict(),
    // Uploaded answers are shown to everyone once revealed.
    // `caption`: the maker's own line, `durationMs`: a video's length (page 41); both only when there is one.
    z.object({ kind: z.literal('vote'), entries: z.array(z.object({ submissionId: GameIdSchema, playerId: GameIdSchema.nullable(), teamId: GameIdSchema.nullable(), votes: z.number().int().min(0), caption: PlayerCaptionSchema.optional() }).strict()) }).strict(),
    z.object({ kind: z.literal('media'), entries: z.array(z.object({ playerId: GameIdSchema, assetId: GameIdSchema, mediaKind: MediaKindSchema, caption: PlayerCaptionSchema.optional(), durationMs: VideoLengthSchema.optional() }).strict()) }).strict(),
    MinigameRevealSchema,
    z.object({ kind: z.literal('drawing'), entries: z.array(z.object({ playerId: GameIdSchema.nullable(), teamId: GameIdSchema.nullable(), assetId: GameIdSchema, caption: PlayerCaptionSchema.optional() }).strict()) }).strict(),
    // Who wrote this?: the card's author and each guess (who guessed whom), in the order they came in.
    z.object({ kind: z.literal('whoWrote'), authorId: GameIdSchema, guesses: z.array(z.object({ playerId: GameIdSchema, guessId: GameIdSchema }).strict()) }).strict(),
    // Quiz about a player: which option is the person's own answer, and each player's pick, in the order they came in.
    // Most likely to…: the player(s) with the most votes (`top`, empty without votes) and each vote, in the order they came in.
    z.object({ kind: z.literal('mostLikely'), top: z.array(GameIdSchema), votes: z.array(z.object({ playerId: GameIdSchema, votedId: GameIdSchema }).strict()) }).strict(),
    z.object({ kind: z.literal('aboutPlayer'), answerIndex: z.number().int().min(0), picks: z.array(z.object({ playerId: GameIdSchema, index: z.number().int().min(0) }).strict()) }).strict(),
  ]).nullable(),
  awards: z.array(z.object({ playerId: GameIdSchema, amountMilli: SignedMilliSchema }).strict()),
  teamAwards: z.array(z.object({ teamId: GameIdSchema, amountMilli: SignedMilliSchema }).strict()),
  // When it was revealed (server time): an arcade map round moves on to its next place a few seconds later.
  at: z.string().datetime().optional(),
  // Answers the host overruled (quiz and ordering rounds): whose, and whether it now counts as correct.
  verdicts: z.array(z.object({ playerId: GameIdSchema.nullable(), teamId: GameIdSchema.nullable(), correct: z.boolean() }).strict()).optional(),
  // The host only: every answer of a quiz or ordering round, to overrule one. `correct`: what the round itself
  // decided; `verdict`: the host's (null: none). `choiceKey` / `keys`: what was answered.
  answers: z.array(z.object({ submissionId: GameIdSchema, playerId: GameIdSchema.nullable(), teamId: GameIdSchema.nullable(),
    choiceKey: GameKeySchema.optional(), keys: z.array(GameKeySchema).optional(), correct: z.boolean(), verdict: z.boolean().nullable() }).strict()).optional(),
}).strict();
// One entry players can vote for. Authors stay hidden until the vote is revealed;
// `own` only tells a player which entry is theirs.
/**
 * Show answers (a show-only scene): answers from earlier rounds again. `layout`: one card at a time (the host moves
 * on) or all at once; `names`: who wrote each is always shown, never shown, or shown when the host taps it.
 */
export const ShownAnswerContentSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('text'), text: z.string().max(2000) }).strict(),
  z.object({ kind: z.literal('media'), assetId: GameIdSchema, mediaKind: MediaKindSchema }).strict(),
  z.object({ kind: z.literal('drawing'), assetId: GameIdSchema }).strict(),
]);
// One card. `playerId`/`teamId`: who wrote it, when this screen may know. `skipped` and `named` reach the host only.
export const ShownAnswerSchema = z.object({ submissionId: GameIdSchema, content: ShownAnswerContentSchema,
  playerId: GameIdSchema.optional(), teamId: GameIdSchema.optional(), skipped: z.literal(true).optional(), named: z.literal(true).optional() }).strict();
// `index`: the card shown (one at a time), counted in `entries`; others get the cards up to it, the host every card.
export const ShownAnswersSchema = z.object({ layout: z.enum(SHOWN_ANSWER_LAYOUTS), names: z.enum(SHOWN_ANSWER_NAMES), index: z.number().int().min(0), total: z.number().int().min(0),
  entries: z.array(ShownAnswerSchema).max(MAX_SHOWN_ANSWERS) }).strict();
export type ShownAnswers = z.infer<typeof ShownAnswersSchema>;
/**
 * Who wrote this?: one card of an earlier round's answers, its number among the scene's cards, and the players
 * who may have written it (every card's author; a viewer's own name is left out). `authorId` only once revealed,
 * and to the author themselves, who sits this card out (`own`).
 */
export const WhoWroteSchema = z.object({ content: ShownAnswerContentSchema, index: z.number().int().min(0), total: z.number().int().min(0).max(MAX_WHO_WROTE_CARDS),
  candidates: z.array(GameIdSchema).max(MAX_WHO_WROTE_CARDS), own: z.literal(true).optional(), authorId: GameIdSchema.optional(),
  // An answer given before the game: the question it answered. `people`: the names to pick that are not players in the room.
  question: z.string().max(200).optional(), people: z.array(z.object({ id: GameIdSchema, name: z.string().max(60) }).strict()).max(MAX_WHO_WROTE_CARDS).optional() }).strict();
export type WhoWrote = z.infer<typeof WhoWroteSchema>;
/**
 * Quiz about a player: one card asks a question about one person (`subjectId`: a player, or a person from the answers
 * given before the game, named in `name`); the options are that person's own answer mixed with other people's answers
 * to the same question. `answerIndex` only once revealed, and to the person themselves, who sits this card out (`own`).
 */
export const AboutPlayerSchema = z.object({ index: z.number().int().min(0), total: z.number().int().min(0).max(MAX_WHO_WROTE_CARDS),
  subjectId: GameIdSchema, name: z.string().max(60).optional(), question: z.string().max(2000),
  options: z.array(z.string().max(2000)).min(2).max(MAX_ABOUT_OPTIONS), own: z.literal(true).optional(), answerIndex: z.number().int().min(0).optional() }).strict();
export type AboutPlayer = z.infer<typeof AboutPlayerSchema>;
/** Most likely to…: the statement on show (“…forget their keys”) and its number among the scene's cards. */
export const MAX_LIKELY_STATEMENTS = 50;
export const MostLikelySchema = z.object({ index: z.number().int().min(0), total: z.number().int().min(0).max(MAX_WHO_WROTE_CARDS), statement: z.string().max(2000) }).strict();
export type MostLikely = z.infer<typeof MostLikelySchema>;
export const BallotEntrySchema = z.object({
  submissionId: GameIdSchema, own: z.boolean(),
  content: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('text'), text: z.string().max(2000) }).strict(),
    z.object({ kind: z.literal('media'), assetId: GameIdSchema, mediaKind: MediaKindSchema, durationMs: VideoLengthSchema.optional() }).strict(),
    z.object({ kind: z.literal('drawing'), assetId: GameIdSchema }).strict(),
  ]),
}).strict();
// The teams of a team round. While `forming`, teams are a proposal (no team IDs
// yet) that the host confirms; afterwards they are the round's fixed lineup.
/**
 * The team scores when the game's teams are made again: keep them with the team names, start fresh, start
 * from the members' own scores, share the old totals out (each old team's total divided over its members,
 * whose shares then add up in their new team), or start from totals the host types in.
 */
export const CARRYOVERS = ['keep', 'fresh', 'members', 'redistribute', 'manual'] as const;
export type Carryover = typeof CARRYOVERS[number];
export const StageTeamsSchema = z.object({
  forming: z.boolean(), formation: z.enum(['random', 'skill', 'host', 'players']), scope: z.enum(['game', 'round']),
  answers: z.enum(['everyone', 'captain']), points: z.enum(['team', 'members', 'both']),
  // `color`: the team's colour (picked by the host, or by the team when the scene allows it). `colorsBy`: who may pick it now.
  colorsBy: z.enum(['host', 'teams']).optional(),
  // `namesBy`: whether a team names itself while teams are made (its captain when it has one); the host always can.
  namesBy: z.enum(['host', 'teams']).optional(),
  // `naming`: the teams are made and each names itself and picks its colour (the second of the three steps).
  naming: z.literal(true).optional(),
  // While forming with captains: how they are picked. Elected: each team's votes per teammate, and whom this viewer voted for.
  captainPick: z.enum(CAPTAIN_PICKS).optional(), ownCaptainVote: GameIdSchema.nullable().optional(),
  teams: z.array(z.object({ index: z.number().int().min(0), name: z.string().min(1).max(30), color: TeamColorSchema, teamId: GameIdSchema.nullable(), targetSize: z.number().int().min(1).nullable(),
    memberIds: z.array(GameIdSchema), captainId: GameIdSchema.nullable(), celebration: TeamCelebrationSchema.nullable().optional(),
    captainVotes: z.array(z.object({ playerId: GameIdSchema, count: z.number().int().min(1) }).strict()).optional(),
    // While forming with shared-out or typed totals: the points the team starts with (hidden while scores are secret).
    startMilli: SignedMilliSchema.optional() }).strict()),
  // While forming: how the team scores carry over (absent in older views and for one-round teams).
  carryover: z.enum(CARRYOVERS).optional(),
  unassignedIds: z.array(GameIdSchema), ownTeamIndex: z.number().int().min(0).nullable(),
}).strict();
// A route choice as a screen sees it. Never contains where routes lead, later
// scenes or the tie rules. Players see counts only as the game allows, and the
// decision only once the host announces it; the host sees everything at once.
const DrawGameSchema = z.enum(MINIGAME_KEYS as [MinigameKey, ...MinigameKey[]]);
export const PublicRouteSchema = z.object({
  // `draw`: a minigame draw; nobody votes and the server draws one route at random. `random`: a party choice left to chance, the same without the draw's show.
  method: z.enum(['players', 'captains', 'host', 'draw', 'random']), options: z.array(ChoiceOptionSchema).min(2).max(8), canVote: z.boolean(),
  // A minigame draw: the minigame each option leads to (null: not a minigame), so the cards show the game's cover.
  games: z.array(DrawGameSchema.nullable()).max(8).optional(),
  counts: z.array(z.object({ optionKey: GameKeySchema, count: z.number().int().min(0) }).strict()).nullable(),
  pending: z.enum(['tie', 'no-votes', 'host']).nullable(), leaders: z.array(GameKeySchema).nullable(),
  // `at`: when a draw was made (draws only), so all screens play its animation together.
  decision: z.object({ optionKey: GameKeySchema, reason: z.enum(['vote', 'host', 'tie-break', 'fallback', 'draw']), resolution: z.enum(['majority', 'host', 'default', 'random', 'draw']), at: z.string().datetime().optional() }).strict().nullable(),
}).strict();
// A duel as screens see it: the two duelists (null until picked), the bets on each
// (live, for everyone), the points at stake and, once decided, the winner.
export const PublicDuelSchema = z.object({
  duelistIds: z.tuple([GameIdSchema, GameIdSchema]).nullable(), pick: z.enum(['random', 'host', 'teams']),
  practicePlayerId: GameIdSchema.optional(),
  poolTie: z.literal(true).optional(),
  teamIds: z.tuple([GameIdSchema, GameIdSchema]).optional(),
  bets: z.array(z.object({ playerId: GameIdSchema, count: z.number().int().min(0) }).strict()),
  // Who bet on each duelist, only once the duel is decided and shown (page 60: they stand under their duelist).
  backers: z.array(z.object({ playerId: GameIdSchema, ids: z.array(GameIdSchema) }).strict()).optional(),
  placesMilli: z.array(AwardMilliSchema), betMilli: AwardMilliSchema, winnerId: GameIdSchema.nullable(),
  // The host called it a tie: no winner, nobody gets the places and no bet pays.
  tie: z.literal(true).optional(),
  // How the duel is won: the host names the winner, or a head-to-head game on the duelists' phones (its board as this viewer sees it).
  contest: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('host') }).strict(),
    z.object({ kind: z.literal('game'), game: HeadToHeadKeySchema, view: HeadToHeadViewSchema.nullable(),
      // The wins a match goes to, where the scene sets it: How it works says it before there is a board.
      firstTo: z.number().int().min(1).optional() }).strict(),
  ]),
}).strict();
export const SceneTranslationsSchema = z.partialRecord(z.enum(GAME_LANGUAGES), z.object({
  prompt: ScenePromptSchema.optional(),
  title: SceneTitleSchema.optional(),
  explanation: z.string().trim().min(1).max(1000).optional(),
  labels: z.record(GameKeySchema, z.string().trim().min(1).max(240)).refine(labels => Object.keys(labels).length <= 12).optional(),
  // The intro's and the results' own text boxes (SceneScreensSchema), by box key.
  screens: z.object({ intro: z.record(GameKeySchema, ScenePromptSchema), results: z.record(GameKeySchema, ScenePromptSchema) }).partial().strict().optional(),
}).strict());
export type SceneTranslations = z.infer<typeof SceneTranslationsSchema>;
export const MAX_HOST_NOTES_LENGTH = 4000;
export const HostNotesSchema = z.string().max(MAX_HOST_NOTES_LENGTH);
/** What phones show of a scene's texts and media (On phones): only the title, or nothing but “Look at the screen”. Left out: everything. */
export const PHONE_SHOWS = ['title', 'nothing'] as const;
export const PhoneShowsSchema = z.enum(PHONE_SHOWS);
export type PhoneShows = z.infer<typeof PhoneShowsSchema>;
export const PublicStageSchema = z.object({
  id: GameIdSchema, nodeKey: GameKeySchema, stageKey: GameKeySchema,
  kind: z.enum(['collect', 'challenge', 'vote', 'route', 'info', 'scoreboard', 'minigame', 'duel', 'teams', 'answers', 'whowrote', 'aboutplayer', 'mostlikely', 'quizboard']), prompt: z.string().min(1).max(2000),
  translations: SceneTranslationsSchema.optional(),
  textBoxes: SceneTextBoxesSchema.optional(),
  slideImages: SlideImagesSchema.optional(),
  // The intro's and the results' own look (SceneScreensSchema); the results only once they are shown.
  screens: SceneScreensSchema.optional(),
  // What phones show of the scene (ScenePhoneSchema).
  phone: ScenePhoneSchema.optional(),
  boxPlaceAwards: z.object({ amounts: z.array(AwardMilliSchema).max(12), bonus: z.boolean() }).strict().optional(),
  textBoxPhoneColumns: z.boolean().optional(),
  // How the scene scores (scoreChip) and the chips it hides (its Chips tab); the score chip is left out when hidden.
  scoreChip: ScoreChipSchema.optional(), hideChips: HideChipsSchema.optional(),
  // Phones only: what they show of the scene's texts and media (the scene's On phones).
  phoneShows: PhoneShowsSchema.optional(),
  promptStyle: SceneTextStyleSchema.optional(),
  titleStyle: SceneTextStyleSchema.optional(),
  promptPlacement: ScenePrimaryTextPlacementSchema.optional(),
  titlePlacement: ScenePrimaryTextPlacementSchema.optional(),
  timerPlacement: ScenePrimaryTextPlacementSchema.optional(),
  // Where the score chip sits on the shared screen (moved on the canvas); without it, at the screen's bottom middle.
  chipPlacement: ScenePrimaryTextPlacementSchema.optional(),
  // Where the captains line sits on the shared screen (moved on the canvas); without it, under the question.
  captainsPlacement: ScenePrimaryTextPlacementSchema.optional(),
  sharedTimerStyle: TimerStyleSchema.optional(),
  hostNotes: HostNotesSchema.optional(),
  input: InputSchema.nullable(), status: z.enum(['ACTIVE', 'CLOSED', 'VOID']),
  // Server clock. A running timed stage has deadlineAt; a paused one keeps the
  // frozen remainder instead. Both are null when the stage has no time limit.
  deadlineAt: z.string().datetime().nullable(), pausedRemainingMs: z.number().int().min(0).nullable(),
  // The scene's own timer length, so a clock can show how much of it is left (absent in older views; null: no timer).
  timerMs: z.number().int().min(0).nullable().optional(),
  // A challenge whose clock the host starts (`hostClock`): the shared screen shows it big. `clockWaitMs`: the time it starts with, while it waits for the host.
  hostClock: z.literal(true).optional(), clockWaitMs: z.number().int().min(1).optional(),
  // The round this scene plays in (numbered along the path played; absent before the first round), and while a scene that
  // starts it opens, until when its round card shows (server clock).
  round: z.object({ number: z.number().int().min(1), name: z.string().min(1).max(40).optional(), final: z.literal(true).optional(), chip: z.literal(false).optional() }).strict().optional(), roundCardUntil: z.string().datetime().optional(),
  // A Round scene (the round's intro): shown in a round graphic (`graphic`, the turning beams when absent), or `style: 'own'` as an ordinary info scene
  // (`backdrop`: over the graphic's background);
  // `number: false` leaves the big number out; `final`: shown as the final round; `auto`: it moves on by itself when its countdown ends.
  // `plain`: a show scene (such as the game's start) shown in a round graphic without being a round: its title big, no round number or name.
  roundIntro: z.object({ style: z.literal('own').optional(), graphic: RoundGraphicSchema.optional(), parts: RoundPartsSchema.optional(), backdrop: z.literal(true).optional(), number: z.literal(false).optional(), final: z.literal(true).optional(), auto: z.literal(true).optional(), plain: z.literal(true).optional(),
    /** How many times the host replayed the graphic's entrance (owner, 16 Dec 2026): each screen plays it again when it changes. */ replay: z.number().int().min(1).max(999).optional() }).strict().optional(),
  // Progress is public; what was answered is not.
  submittedCount: z.number().int().min(0), eligibleCount: z.number().int().min(0),
  // Who has answered so far, in the order the answers came in (players only; absent in older views and where a team answers as one).
  answeredIds: z.array(GameIdSchema).optional(),
  // Team rounds where captains answer: the teams whose answer is in (never what they answered).
  answeredTeamIds: z.array(GameIdSchema).optional(),
  // The scene has several parts: which one this is, counted from 1 (absent for a scene with one part and in older views).
  part: z.object({ index: z.number().int().min(1), count: z.number().int().min(2) }).strict().optional(),
  // `placesMilli`: points for 1st, 2nd… when the challenge pays by place (the host picks each player's place).
  // `criteria`: the round's judging criteria and who won each (the host sees them as given; others once revealed).
  // `given` (the host only, page 40): what each judged player got, for “+10 · 1st” on the host's rows.
  challenge: z.object({ maxAwardMilli: AwardMilliSchema, placesMilli: z.array(AwardMilliSchema).nullable(), judgedPlayerIds: z.array(GameIdSchema), judgedTeamIds: z.array(GameIdSchema),
    given: z.array(z.object({ playerId: GameIdSchema, amountMilli: AwardMilliSchema }).strict()).optional(),
    criteria: z.array(z.object({ key: GameKeySchema, name: z.string(), awardMilli: AwardMilliSchema, playerIds: z.array(GameIdSchema), teamIds: z.array(GameIdSchema) }).strict()).optional() }).strict().nullable(),
  teams: StageTeamsSchema.nullable(),
  // Shown before the round starts, until the host continues: the scene's own text (null: the minigame's standard
  // “how to play” from the game's texts) and who has tapped “Got it”.
  // The intro may also show the points at stake and a picture; `screenOnly`: only the shared screen shows it,
  // phones wait without “Got it” (all optional: absent in older views).
  // `auto`: the Ready moment of a minigame (game kit): play starts by itself when everyone is ready or at the stage's
  // deadline (15 s, paused with the room), and the host may start it sooner.
  // `wait`: the round starts by itself once everyone has tapped Got it! (the scene's *Wait for everyone's Got it!*).
  explain: z.object({ text: z.string().max(1000).nullable(), readyIds: z.array(GameIdSchema), auto: z.literal(true).optional(), wait: z.literal(true).optional(),
    // Where the big screen's poster is (page 58): how long the Ready moment lasts in all, or, when the host starts the round,
    // since when the explanation is on. A screen that joins late then goes straight to the steps.
    readyMs: z.number().int().positive().optional(), since: z.iso.datetime().optional(),
    // It is about Territory, not this scene's own game: once per game, before the first round with a Territory step.
    // With what the game's settings make of it, for the text the host reads out loud (`region`: points for a whole region).
    territory: z.object({ who: z.enum(['best', 'turns']), battles: z.boolean(), region: z.number().int().min(0) }).strict().optional(),
    points: StakePointsSchema.optional(), picture: PublicSceneMediaSchema.optional(), screenOnly: z.boolean().optional(),
    // The author's own heading in place of How it works, and text boxes and pictures over the shared screen's intro (StepOwnSchema).
    heading: z.string().max(60).optional(), textBoxes: SceneTextBoxesSchema.optional(), slideImages: SlideImagesSchema.optional() }).strict().nullable(),
  // A step before the scene or after its reveal is on screen (owner, 15 Dec 2026; SceneBeforeSchema, SceneAfterSchema): it
  // shows instead of the scene. `awards`: after the reveal, what this scene gave each player (most first).
  // `scene`: where the scene is in the game (`count` only when the way to the end is certain).
  // `awards`: per player, `ms`: how long their answer took (a scene with answers). `teamAwards`: a team round's points per team.
  // `timed`: the scene had a clock. `title`, `right`: the step's settings (TitleStepSchema, RightStepSchema).
  // `index`: where the step is on its side (the author's own slides can be there more than once).
  step: z.object({ side: z.enum(['before', 'after']), name: z.enum([...BEFORE_STEPS, ...AFTER_STEPS]), index: z.number().int().min(0).max(16).optional(),
    awards: z.array(z.object({ playerId: GameIdSchema, amountMilli: SignedMilliSchema, ms: z.number().int().min(0).optional() }).strict()).max(500).optional(),
    teamAwards: z.array(z.object({ teamId: GameIdSchema, amountMilli: SignedMilliSchema }).strict()).max(100).optional(),
    scene: z.object({ number: z.number().int().min(1), count: z.number().int().min(1).optional() }).strict().optional(),
    timed: z.literal(true).optional(), title: TitleStepSchema.optional(), right: RightStepSchema.optional(), custom: CustomStepSchema.optional(),
    // `own`: the step's own heading, line, text boxes and pictures (StepOwnSchema), for every step but the title card and the author's own.
    own: StepOwnSchema.optional() }).strict().optional(),
  // A scene with steps: every step on each side, in order ('explain' is How it works, before the question), for the step dots
  // and the host's list (absent for a scene without steps).
  sceneSteps: z.object({ before: z.array(z.enum([...BEFORE_STEPS, 'explain'])).max(16), after: z.array(z.enum(AFTER_STEPS)).max(16) }).strict().optional(),
  route: PublicRouteSchema.nullable(),
  // The scene's picture, video or song from the media library (absent in older views).
  youtube: YouTubeClipSchema.optional(),
  mediaLayout: MediaLayoutSchema.optional(),
  media: PublicSceneMediaSchema.nullable().optional(),
  // A zoom-out picture on the shared screen: phones are told it is there, without the picture, until the reveal.
  // `speed`: faster right answers earn more (the phone says “Answer early for more points”).
  zoomOut: z.object({ speed: z.boolean() }).strict().optional(),
  // Show-only scenes: an info scene's title, a scoreboard scene's standings selection.
  info: z.object({ title: z.string().min(1).max(120) }).strict().nullable(),
  scoreboard: z.object({ show: z.enum(['players', 'teams', 'both']), round: z.literal(true).optional() }).strict().nullable(),
  ballot: z.array(BallotEntrySchema).nullable(),
  answers: ShownAnswersSchema.optional(),
  whoWrote: WhoWroteSchema.optional(),
  aboutPlayer: AboutPlayerSchema.optional(),
  mostLikely: MostLikelySchema.optional(),
  countdownUntil: z.string().datetime().optional(),
  voteMode: VotingModeSchema.optional(), voteLimit: z.number().int().min(1).max(MAX_BALLOT_SELECTIONS).optional(),
  graphPlayback: GraphPlaybackSchema.optional(),
  // Where in the world?: the reveal's step (screens and the host, once revealed).
  geoReveal: GeoRevealSchema.optional(),
  // Territory's step after a team round, and its end screen (TerritoryViewSchema).
  territory: TerritoryViewSchema.optional(),
  // A quiz board as this viewer sees it (QuizBoardViewSchema).
  quizBoard: QuizBoardViewSchema.optional(),
  // `index`: the card on show among the cards this screen gets (the room never gets skipped or hidden ones, page 40).
  resultCards: z.object({ mode: ResultCardsSchema, revealedAt: z.string().datetime(), index: z.number().int().min(0) }).strict().optional(),
  // The host's marks per result card (page 40, stage.resultCard), one by one or all at once: `skipped` and `hidden` reach
  // the host only (the room never gets those cards), `unnamed` everyone. Absent without marks and in older views.
  resultMarks: z.object({ skipped: z.array(GameIdSchema).optional(), hidden: z.array(GameIdSchema).optional(), unnamed: z.array(GameIdSchema) }).strict().optional(),
  // A Pick teams scene's own words on the shared screen (TeamScreenSchema).
  teamScreen: TeamScreenSchema.optional(),
  // The host showed the round's winning team (stage.celebrate): the screens play its celebration.
  celebrate: z.literal(true).optional(),
  // A revealed vote on pictures, drawings or videos opens on the answer with the most votes (page 41, owner 23 Dec 2026)
  // until the host goes on (stage.winnerShown). Absent once shown, without votes, and in older views.
  resultWinner: z.literal(true).optional(),
  minigame: PublicMinigameSchema.nullable(),
  // A minigame draw in one scene: the games in it, and once drawn which one, when (server clock, so every screen runs the
  // same shuffle), until when the draw stays on screen before the game's Ready moment, and whether the host picked it.
  // While nothing is drawn yet `minigame` is null (the game is not known) and `deadlineAt` is when the timer draws.
  minigameDraw: z.object({ games: z.array(DrawGameSchema).min(2).max(8),
    drawn: z.object({ index: z.number().int().min(0).max(7), at: z.string().datetime().nullable(), until: z.string().datetime().nullable(), chosen: z.literal(true).optional() }).strict().nullable() }).strict().optional(),
  duel: PublicDuelSchema.nullable(),
  // True when a later vote shows these answers without names; they are revealed by that vote.
  revealAfterVote: z.boolean(),
  // The answers wait for a Who wrote this? scene (not a vote): phones say so instead.
  guessAfter: z.literal(true).optional(),
  revealed: z.boolean(), reveal: StageRevealSchema.nullable(),
  // Closed and not revealed yet: since when (server clock; after a pause or Go on, from where the count goes on), why
  // (`all`: every answer is in, `time`: the clock ran out, `host`), how long until the result comes by itself (absent:
  // the host decides), and where the count stands still (`wait`: the host stopped it). `nobody`: not one answer, turn or move came in. `poll`: a choice without a right answer, so nobody asks who knew it. Absent in older views.
  closing: z.object({ at: z.string().datetime(), by: z.enum(['all', 'time', 'host']), revealMs: z.number().int().min(0).optional(), heldMs: z.number().int().min(0).optional(), wait: z.literal(true).optional(), nobody: z.literal(true).optional(), poll: z.literal(true).optional() }).strict().optional(),
}).strict();
/** Statistics for the end-of-game show; the author picks which ones appear and in which order. */
export const FINALE_STATS = ['winner', 'teamWinner', 'mostCorrect', 'mostWrong', 'fastest', 'slowest', 'mostVotes', 'minigameChamp', 'luckiest', 'mostReactions'] as const;
export type FinaleStat = typeof FINALE_STATS[number];
// Every rule an award can follow: the statistics above, the most points in one chosen scene, and the fewest points.
export const AWARD_RULES = [...FINALE_STATS, 'scene', 'fewest'] as const;
export type AwardRule = typeof AWARD_RULES[number];
// One award as the screens show it: its rule, the author's own title when given, the winners and their score.
// `team`: the winning team (Team winner), shown above its members.
/**
 * The end screen's own look (owner, 14 Dec 2026: every game ends on it, it cannot be removed, its text and graphic
 * can be changed): `title` over the podium (left out: “<game>: the winners”), `confetti: false` without the confetti,
 * and `picture`, a library picture shown above the title.
 */
/** The break screen's own picture or GIF from the media library, in place of the drawn mug (owner, 14 Dec 2026). */
export const BreakPictureSchema = z.object({ id: z.uuid(), kind: z.literal('image') }).strict();
/** End screen music (owner, 16 Dec 2026): `music` what the background music does (left out: keeps playing; `quiet`, `stop`, or a
 * library song of its own); `dip: false` keeps it at full volume under the drumroll and fanfare (left out: it dips). */
export const FinaleMusicSchema = z.union([z.enum(['quiet', 'stop']), z.object({ id: z.uuid(), kind: z.literal('audio') }).strict()]);
export type FinaleMusic = z.infer<typeof FinaleMusicSchema>;
export const FinaleLookSchema = z.object({ title: z.string().trim().min(1).max(80).optional(), confetti: z.literal(false).optional(),
  picture: z.object({ id: z.uuid(), kind: z.literal('image') }).strict().optional(), music: FinaleMusicSchema.optional(), dip: z.literal(false).optional() }).strict();
export type FinaleLook = z.infer<typeof FinaleLookSchema>;
export const FinaleSlideSchema = z.object({ stat: z.enum(AWARD_RULES), title: z.string().max(60).optional(), playerIds: z.array(GameIdSchema), value: z.string().max(60),
  team: z.object({ name: z.string().min(1).max(60), color: TeamColorSchema }).strict().optional() }).strict();
// The wheel of fortune as screens see it: a spin on the current scene (with every entry, to draw the wheel),
// and the last result, which stays in a corner until the next spin or until a scene clears it. `ready`: the wheel this
// scene spins, before its spin, for the shared screen to show standing still (as the editor shows it).
/** How long a wheel result stays in the corner after its scene: `once` (only that scene), `round` (until the next round) or `never` (no note at all: the
 * spin shows its result, nothing stays on the phones or the screen; owner, 15 Dec 2026); else until the host clears it. */
export const WHEEL_NOTES = ['once', 'round', 'never'] as const;
export const WheelViewSchema = z.object({
  canSpin: z.boolean(),
  ready: z.object({ title: z.string(), entries: z.array(z.string()), colors: z.array(ColorSchema).max(8).optional() }).strict().nullable().optional(),
  spin: z.object({ title: z.string(), entries: z.array(z.string()), index: z.number().int().min(0), label: z.string(), spunAt: z.string().datetime(), seconds: z.number().int(),
    colors: z.array(ColorSchema).max(8).optional(), closed: z.boolean().optional(),
    // How long the result stays in the corner (the scene's choice; absent: until the host clears it), for the line under it.
    note: z.enum(WHEEL_NOTES).optional() }).strict().nullable(),
  current: z.object({ title: z.string(), label: z.string() }).strict().nullable(),
}).strict();
export const SessionViewSchema = z.object({
  formatVersion: z.literal(1), sessionId: GameIdSchema, revision: RevisionSchema,
  status: z.enum(['LOBBY', 'RUNNING', 'PAUSED', 'RECOVERING', 'FINISHED']),
  title: z.string().min(1).max(160), stage: PublicStageSchema.nullable(),
  // Lets a device show a countdown against the server clock, not its own.
  serverTime: z.string().datetime(),
  ownSubmission: z.object({ id: GameIdSchema, value: SubmissionValueSchema }).strict().nullable(),
  // A revealed minigame: this player's best ever result in it (live rooms, people with an account; absent otherwise).
  ownBest: z.number().int().optional(),
  // Only revealed-stage scores and host corrections are visible; awards on an open or unrevealed stage are private.
  standings: z.array(z.object({ playerId: GameIdSchema, amountMilli: SignedMilliSchema }).strict()),
  // What the last revealed round that gave points gave each player: the “+850” and the ↑1 on a scoreboard
  // (absent in older views, before any such round, and wherever the standings are hidden).
  lastAwards: z.array(z.object({ playerId: GameIdSchema, amountMilli: SignedMilliSchema }).strict()).optional(),
  // The look and texts for this moment: the game's, with the current scene's changes on top.
  presentation: z.object({ texts: z.record(z.string(), z.string()), translations: TranslatedTextsSchema.optional(), animations: z.record(z.string(), AnimationChoiceSchema), phoneMenuIcons: PhoneMenuIconsSchema.optional(), themes: z.array(ThemeSchema).max(2) }).strict(),
  // The animation that brought (or is bringing) the scene, or the end awards, on screen; absent: none.
  nextScene: NextSceneViewSchema.optional(),
  wheel: WheelViewSchema,
  // The room's music (absent in older views; null: the game has none).
  music: PublicMusicSchema.nullable().optional(),
  // The game's own reactions and soundboard sounds (see party-extras.ts).
  party: PartyExtrasSchema.optional(),
  phoneEffects: z.boolean().optional(),
  // The game shows a quiz or poll question on the phones too (left out: phones show only the answers).
  phoneQuestion: z.boolean().optional(),
  // Once the game is finished: the slides of the end-of-game show (empty when the author switched it off).
  awards: z.array(FinaleSlideSchema).nullable(),
  // Once the game is finished: the end screen's own title, confetti and picture (left out: the standard).
  finaleLook: FinaleLookSchema.optional(),
  breakPicture: BreakPictureSchema.optional(),
  // In the lobby, when the game has a scene of players' photos (page 42): this player's own photos, or to the host the count.
  geoPhotos: GeoLobbyPhotosSchema.optional(),
  // Totals of the game's current teams, following that lineup's carryover rule.
  teamStandings: z.array(z.object({ teamId: GameIdSchema, name: z.string().min(1).max(60), color: TeamColorSchema, memberIds: z.array(GameIdSchema), captainId: GameIdSchema.nullable().optional(), amountMilli: SignedMilliSchema, celebration: TeamCelebrationSchema.nullable().optional() }).strict()),
}).strict();
export type SessionView = z.infer<typeof SessionViewSchema>;

export const SessionChangedSchema = z.object({
  formatVersion: z.literal(1), type: z.literal('session.changed'), sessionId: GameIdSchema, revision: RevisionSchema,
}).strict();
// A player answered an open question and nothing else changed for the other phones (server game/answer-progress.ts):
// the new count and who is in, to put into the view they have. A phone whose view is not the one just before reads the room.
export const SessionProgressSchema = z.object({
  formatVersion: z.literal(1), type: z.literal('session.progress'), sessionId: GameIdSchema, revision: RevisionSchema,
  stageRunId: GameIdSchema, submittedCount: z.number().int().nonnegative(), answeredIds: z.array(GameIdSchema).max(500),
}).strict();
export type SessionProgress = z.infer<typeof SessionProgressSchema>;
// The same, to the phone that answered, just before its answer is confirmed: with its answer as its view shows it, so
// that phone does not read the room either. Only ever sent to that phone (its answer is nobody else's business).
export const SessionOwnProgressSchema = SessionProgressSchema.extend({ ownSubmission: z.object({ id: GameIdSchema, value: SubmissionValueSchema }).strict() }).strict();
export type SessionOwnProgress = z.infer<typeof SessionOwnProgressSchema>;
// A phone's answer confirmed from the room as the server holds it in memory, before it is written (server
// game/answer-desk.ts): its answer as its view shows it, put into the view the phone has without a new revision. The
// count follows when the answers are written. Only ever sent to that phone.
export const SessionOwnAnswerSchema = z.object({
  formatVersion: z.literal(1), type: z.literal('session.own-answer'), sessionId: GameIdSchema, stageRunId: GameIdSchema,
  ownSubmission: z.object({ id: GameIdSchema, value: SubmissionValueSchema }).strict(),
}).strict();
export type SessionOwnAnswer = z.infer<typeof SessionOwnAnswerSchema>;
// Such an answer the room refused after all when it was written (the player left, the round was changed meanwhile): the
// phone takes it back out of its view and says so. Rare: every other command waits for the answers in memory first.
export const SessionAnswerRefusedSchema = z.object({
  formatVersion: z.literal(1), type: z.literal('session.answer-refused'), sessionId: GameIdSchema, stageRunId: GameIdSchema,
  commandId: GameIdSchema, submissionId: GameIdSchema, code: GameErrorCodeSchema,
}).strict();
export type SessionAnswerRefused = z.infer<typeof SessionAnswerRefusedSchema>;
// The host gave an open question more (or less) time and nothing else changed (server game/answer-progress.ts): the
// new end, to put into the view the phone has. A phone whose view is not the one just before reads the room.
export const SessionClockSchema = z.object({
  formatVersion: z.literal(1), type: z.literal('session.clock'), sessionId: GameIdSchema, revision: RevisionSchema,
  stageRunId: GameIdSchema, deadlineAt: z.string().datetime().nullable(), pausedRemainingMs: z.number().int().nonnegative().nullable(),
}).strict();

// A move that changed nothing but one part of its round's play (server minigames/shared/notice.ts): Draw together's
// table, a step game's sides (Hangman, Speed run, Lucky doors, Left or right…) or a quiz board. The outbox row names
// the round and the part; each phone is sent that part as its own view shows it, to put into the view it has
// (`stage.minigame.together`, `stage.minigame.steps`, `stage.quizBoard`). A phone whose view is not the one just before
// reads the room.
export const PLAY_PARTS = ['together', 'steps', 'quizBoard'] as const;
export const SessionPlaySchema = z.object({
  formatVersion: z.literal(1), type: z.literal('session.play'), sessionId: GameIdSchema, revision: RevisionSchema, stageRunId: GameIdSchema, part: z.enum(PLAY_PARTS),
  // Sent for a run of such notices (server rooms/play-runs.ts): a view at any revision from `from` - 1 on takes it.
  from: RevisionSchema.optional(),
  // Draw together and step games: the round's time now (a step that goes on sets a new one), put into the stage.
  clock: z.object({ deadlineAt: z.string().datetime().nullable(), pausedRemainingMs: z.number().int().nonnegative().nullable() }).strict().optional(),
}).strict();
export const SessionPlayViewSchema = z.discriminatedUnion('part', [
  SessionPlaySchema.extend({ part: z.literal('together'), together: DrawTogetherViewSchema }).strict(),
  SessionPlaySchema.extend({ part: z.literal('steps'), steps: StepsViewSchema }).strict(),
  SessionPlaySchema.extend({ part: z.literal('quizBoard'), quizBoard: QuizBoardViewSchema }).strict(),
]);
export type SessionPlayView = z.infer<typeof SessionPlayViewSchema>;

export { PresentationSchema };
