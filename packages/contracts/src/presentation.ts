import { UploadedFontSchema } from './fonts.js';
import { PhoneMenuIconsSchema } from './phone-menu.js';
import { z } from 'zod';
import { NextSceneChoiceSchema } from './next-scene.js';
import { MINIGAME_KEYS, MINIGAMES, type MinigameKey } from './minigames/shared/catalog.js';

// How a game looks, sounds (later) and moves. Everything players, the shared
// screen and the host see can be changed per game, and again per scene. These
// are public (never secret) and contain no code: colours, fonts from a fixed
// list, numbers within bounds, and texts. Custom styles or scripts are not
// accepted because they would run on every guest's device.

/** How to play each minigame (shown in its explanation and on the screens): changeable per game like every text. */
const HOW_TO_PLAY = Object.fromEntries(MINIGAME_KEYS.map(key => [`minigame.how.${key}`, MINIGAMES[key].howToPlay])) as { [K in MinigameKey as `minigame.how.${K}`]: string };
/** Every text the room screens show, with its default. `{name}` style placeholders are filled in. */
export const TEXT_DEFAULTS = {
  ...HOW_TO_PLAY,
  // The explanation a scene can show before it starts (until the host continues).
  'explain.title': 'How it works', 'explain.ok': 'Got it!', 'explain.waiting': 'Waiting for the host to start…', 'explain.ready': '{count} of {total} ready', 'explain.start': 'Start the round',
  'explain.atStake': 'At stake', 'explain.points': '{points} points', 'explain.upTo': 'Up to {points} points', 'explain.perVote': '{points} points per vote', 'explain.mostVotes': '+{points} for the most votes',
  'explain.lookUp': 'Look at the screen: the round starts soon.',
  'join.title': 'Join a game', 'join.code': 'Room code', 'join.name': 'Your name', 'join.button': 'Join', 'join.joining': 'Joining…',
  'join.reclaim': 'Phone died during a game?', 'join.reclaimButton': 'Take over my seat', 'join.notFound': 'No open room has that code. Check the big screen.',
  'join.codeMissing': 'Type the 6-character room code from the shared screen.', 'join.nameMissing': 'Type a name so the others know who you are.',
  'status.waiting': 'waiting to start', 'status.playing': 'playing', 'status.paused': 'paused', 'status.finished': 'finished',
  'lobby.playerTitle': 'You’re in, {name}!', 'lobby.playerText': 'Waiting for the host to start. Keep this screen open.',
  'lobby.screenTitle': 'Join on your phone', 'lobby.screenGo': 'Go to {host} and enter',
  'answer.legend': 'Your private answer', 'answer.submit': 'Save answer', 'answer.saved': 'Your answer is in!', 'answer.savedTeam': 'Your team’s answer is in!', 'answer.captainsOnly': 'Team round · only captains answer. Talk it over!',
  'vote.legend': 'Your private vote', 'vote.submit': 'Save vote', 'vote.saved': 'Your vote is in!', 'vote.savedTeam': 'Your team’s vote is in!',
  'timer.left': '{time} left', 'timer.up': 'Time is up', 'timer.none': 'No time limit', 'timer.paused': 'Paused · {time} left',
  'wait.screen': 'Watch the shared screen.', 'wait.challenge': 'Follow the host’s instructions.', 'wait.forming': 'Answers open once the host starts the round with these teams.',
  'wait.sitOut': 'You sit this team round out.', 'wait.captain': 'Your captain {captain} answers for {team}.', 'wait.lateVoter': 'You joined after voting opened, so you do not vote on this route.', 'wait.hostRoute': 'The host chooses the route.',
  'progress.answered': '{count} of {total} answered', 'progress.voted': '{count} of {total} voted', 'progress.locked': 'answers are locked',
  'results.title': 'Results', 'results.correct': 'Correct answer: {answer}', 'results.earned': 'You earned {points} points this round.', 'results.nothing': 'No points for you this round.',
  'results.points': 'Points this round', 'results.teamPoints': 'Team points this round', 'results.nobody': 'Nobody scored this round.',
  'scores.title': 'Scoreboard', 'scores.final': 'Final scores', 'scores.note': 'Scores include revealed rounds only.', 'scores.teams': 'Teams',
  'route.goes': 'The party goes: {route}', 'route.closed': 'Voting has closed. The host announces the route.', 'route.hostChoosing': 'The host is choosing the route.',
  'players.title': 'Players · {count}', 'players.changeLook': 'Change my look',
  'phase.teams': 'Picking teams', 'phase.answer': 'Answer now', 'phase.vote': 'Vote now', 'phase.route': 'Choose the route', 'phase.minigame': 'Minigame', 'phase.challenge': 'Challenge',
  'phase.locked': 'Answers are in', 'phase.results': 'Results', 'phase.paused': 'Paused', 'phase.allIn': 'Everyone has answered',
  'phase.duel': 'Place your bets', 'phase.duelOn': 'The duel is on',
  'duel.vs': '{a} vs {b}', 'duel.bet': 'Who wins? Bet on one', 'duel.youBet': 'You bet on {name}', 'duel.youDuel': 'You are in the duel against {name}!', 'duel.picking': 'The host picks two players…', 'duel.won': '{name} wins the duel!', 'duel.betRight': 'You bet right: +{points}', 'duel.betWrong': 'No luck with your bet this time.',
  'break.title': 'Smoke break!', 'break.icon': '🚬', 'break.text': 'The game is paused. Back in a moment.', 'break.vote': 'Break', 'break.voted': 'You voted for a break', 'break.host': 'Continue the game',
  'wheel.spin': 'Spin the wheel', 'wheel.again': 'Spin again', 'wheel.current': 'Now: {result}',
  'stat.title': 'The awards', 'stat.podium': 'The podium', 'stat.winner': 'Winner', 'stat.teamWinner': 'Winning team', 'stat.mostCorrect': 'Most correct answers', 'stat.mostWrong': 'Most wrong answers', 'stat.fastest': 'Fastest fingers', 'stat.slowest': 'Took their time',
  'stat.mostVotes': 'Crowd favourite', 'stat.minigameChamp': 'Minigame champion', 'stat.luckiest': 'Luckiest', 'stat.mostReactions': 'Most reactions', 'stat.scene': 'Best in one scene', 'stat.fewest': 'Wooden spoon',
  'scores.open': 'Show the scoreboard', 'scores.close': 'Close', 'react.open': 'Send a reaction', 'react.title': 'React on the big screen',
  'minigame.getReady': 'Get ready…', 'minigame.wait': 'Wait for it…', 'minigame.go': 'GO!', 'minigame.tooSoon': 'Too soon!', 'minigame.tap': 'TAP!',
  'minigame.stop': 'Stop', 'minigame.pickDoor': 'Pick a door', 'minigame.door': 'Door {number}', 'minigame.result': 'Your result: {result}', 'minigame.played': 'Done! Waiting for the others…', 'minigame.tieFaster': 'On a tie, whoever locked in first wins.', 'minigame.scoreWithin': 'Within {distance} of the target: {points} points.', 'minigame.scoreScale': 'The closer, the more points: {points} for spot on, none from {distance} off.', 'minigame.scoreHalve': '{points} points for spot on, half that for every {distance} further off.', 'minigame.unitDots': '{count} dots', 'minigame.paused': 'Paused. Waiting for the host to continue…',
  'minigame.places': 'Places', 'minigame.behindDoors': 'Behind the doors',
  'minigame.drawCircle': 'Draw one circle, in one go', 'minigame.yourTurn': 'Your turn! Add to the drawing', 'minigame.theirTurn': '{name} is drawing…', 'minigame.voteBest': 'Vote for the best drawing',
  'drawing.submit': 'Send my drawing', 'drawing.undo': 'Undo', 'drawing.clear': 'Start over', 'drawing.blind': 'Drawing blind: you see it when it is sent', 'drawing.blindTitle': 'BLIND ROUND', 'drawing.blindHint': 'Your lines stay hidden until you send it', 'drawing.colour': 'Colour', 'drawing.size': 'Pen size',
  'host.start': 'Start the game', 'host.close': 'Close answers', 'host.reveal': 'Reveal results', 'host.announce': 'Announce the route', 'host.next': 'Next', 'host.pause': 'Pause', 'host.resume': 'Resume', 'host.startTeams': 'Start round with these teams',
} as const;
export type TextKey = keyof typeof TEXT_DEFAULTS;
export const TEXT_KEYS = Object.keys(TEXT_DEFAULTS) as TextKey[];
/** Groups for the editor, in the order a game is played. */
export const TEXT_GROUPS: { title: string; prefix: string }[] = [
  { title: 'Joining', prefix: 'join.' }, { title: 'Room status', prefix: 'status.' }, { title: 'Lobby', prefix: 'lobby.' }, { title: 'Answering', prefix: 'answer.' },
  { title: 'Voting', prefix: 'vote.' }, { title: 'Timer', prefix: 'timer.' }, { title: 'Waiting', prefix: 'wait.' }, { title: 'Progress', prefix: 'progress.' },
  { title: 'Results', prefix: 'results.' }, { title: 'Scores', prefix: 'scores.' }, { title: 'Party choice', prefix: 'route.' }, { title: 'Players', prefix: 'players.' }, { title: 'Round phases', prefix: 'phase.' }, { title: 'Duels', prefix: 'duel.' }, { title: 'Break', prefix: 'break.' }, { title: 'Wheel of fortune', prefix: 'wheel.' }, { title: 'End-of-game awards', prefix: 'stat.' }, { title: 'Reactions', prefix: 'react.' }, { title: 'Minigames', prefix: 'minigame.' }, { title: 'Drawing', prefix: 'drawing.' }, { title: 'Host buttons', prefix: 'host.' },
  { title: 'Explanation before a round', prefix: 'explain.' },
];
/** A short name for a text whose standard wording is long (the editor shows it above the box). */
export const TEXT_LABELS: Partial<Record<TextKey, string>> = Object.fromEntries(MINIGAME_KEYS.map(key => [`minigame.how.${key}`, `${MINIGAMES[key].name}: how to play`]));
/** The text of a minigame's “how to play”. */
export const howToPlayKey = (game: MinigameKey) => `minigame.how.${game}` as TextKey;
export function fillText(template: string, values: Record<string, string | number> = {}): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) => name in values ? String(values[name]) : match);
}

// ---------- look ----------
/** A stored colour: `#rrggbb`, or `#rrggbbaa` when it is see-through (the last two digits are the opacity). */
export const HEX_COLOR = /^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/;
export const ColorSchema = z.string().regex(HEX_COLOR);
const Color = ColorSchema;
export const FONTS = { system: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', rounded: 'ui-rounded, "SF Pro Rounded", "Varela Round", "Nunito", system-ui, sans-serif',
  serif: 'Georgia, "Times New Roman", serif', slab: '"Rockwell", "Roboto Slab", Georgia, serif', mono: 'ui-monospace, Menlo, Consolas, monospace',
  condensed: '"Arial Narrow", "Roboto Condensed", "Helvetica Neue", sans-serif', playful: '"Chalkboard SE", "Comic Neue", "Comic Sans MS", cursive', elegant: '"Didot", "Bodoni 72", "Playfair Display", Georgia, serif' } as const;
export type FontName = keyof typeof FONTS;
const ThemeFontSchema = z.union([z.enum(Object.keys(FONTS) as [FontName, ...FontName[]]), UploadedFontSchema]);
export type ThemeFont = z.infer<typeof ThemeFontSchema>;
const FullColorsSchema = z.object({
  background: Color, background2: Color, surface: Color, text: Color, muted: Color, accent: Color, accentText: Color, success: Color, danger: Color,
  answers: z.array(Color).min(2).max(8), answerText: Color,
});
export const ColorsSchema = FullColorsSchema.partial().strict();
export const SLIDER_STYLES = ['blade', 'notch', 'ring', 'dial'] as const;
/** How a round's time left shows: as numbers (“1:25 left”) or as a round clock that empties and flashes red at the end. */
export const TIMER_STYLES = ['digits', 'clock', 'bar', 'ring', 'segments'] as const;
export const TimerStyleSchema = z.enum(TIMER_STYLES);
export type TimerStyle = z.infer<typeof TimerStyleSchema>;
/** Which way the clock's time runs out: clockwise like a clock hand (standard), or the other way. */
export const TIMER_TURNS = ['clockwise', 'counterclockwise'] as const;
/** The clock's own colours (left out: the look's text, accent and danger colours): its rim and hub, the time left, and the last seconds. */
export const TimerColorsSchema = z.object({ face: Color.optional(), time: Color.optional(), ending: Color.optional() }).strict();
/**
 * The map's own colours (Look › Map, page 47; left out: worked out from the style's colours): the sea, the land, the
 * borders and the glow around the globe. The answer's gold and the players' colours never change.
 */
export const MapColorsSchema = z.object({ sea: Color.optional(), land: Color.optional(), line: Color.optional(), glow: Color.optional() }).strict();
/**
 * A text type of the look (owner, 15 Dec 2026): headings, body text and small text each with their own font, size (a
 * share of the standard size, in percent), colour and weight, for every slide's texts of that type that do not set their own.
 */
export const TEXT_TYPES = ['heading', 'body', 'small'] as const;
export type TextType = typeof TEXT_TYPES[number];
export const TextTypeStyleSchema = z.object({ font: ThemeFontSchema.optional(), scale: z.number().int().min(50).max(300).optional(), color: Color.optional(), bold: z.boolean().optional() }).strict();
export type TextTypeStyle = z.infer<typeof TextTypeStyleSchema>;
export const TextTypesSchema = z.object({ heading: TextTypeStyleSchema.optional(), body: TextTypeStyleSchema.optional(), small: TextTypeStyleSchema.optional() }).strict();
export const ThemeSchema = z.object({
  preset: z.string().max(40).optional(),
  colors: ColorsSchema.optional(),
  font: ThemeFontSchema.optional(), headingFont: ThemeFontSchema.optional(),
  radius: z.number().int().min(0).max(40).optional(), textScale: z.number().min(.8).max(1.6).optional(),
  // `sliderStyle`: legacy, still read in older games and imports but used by nothing since Cut the Line got its scissors bar (owner, 14 Dec 2026).
  sliderStyle: z.enum(SLIDER_STYLES).optional(), timerStyle: TimerStyleSchema.optional(), timerTurn: z.enum(TIMER_TURNS).optional(),
  timerColors: TimerColorsSchema.optional(), timerShowNumbers: z.boolean().optional(),
  // The map (Look › Map): own colours, and the glow around the globe and the stars behind it (left out: as the style has them).
  mapColors: MapColorsSchema.optional(), mapGlow: z.boolean().optional(), mapStars: z.boolean().optional(),
  background: z.enum(['gradient', 'solid', 'dots', 'stripes', 'glow', 'grid']).optional(), tiles: z.enum(['filled', 'outline', 'glass', 'flat']).optional(),
  backgroundMotion: z.enum(['none', 'starlight', 'light-lines']).optional(),
  // A shine and glow on answer tiles and main buttons; off unless chosen.
  gradients: z.boolean().optional(),
  // The marks before each answer: letters (A B C), numbers, shapes or none; their shape and place; and whether
  // party choices keep their signpost arrows or use the same marks.
  markers: z.enum(['letters', 'numbers', 'shapes', 'custom', 'none']).optional(),
  // The author's own marks (with markers 'custom'): short texts or emoji, repeated when there are more answers.
  customMarks: z.array(z.string().trim().min(1).max(12)).max(8).optional(), markerShape: z.enum(['circle', 'square', 'rounded', 'plain']).optional(),
  markerPlace: z.enum(['start', 'end', 'top']).optional(), routeMarkers: z.enum(['arrows', 'answers']).optional(),
  uppercaseHeadings: z.boolean().optional(),
  textTypes: TextTypesSchema.optional(),
}).strict();
export type Theme = z.infer<typeof ThemeSchema>;
/** Theme settings kept only so older games still load: not offered in the editor, not in the AI instructions. */
export const LEGACY_THEME_FIELDS = ['sliderStyle'] as const;
export type FullTheme = { [K in Exclude<keyof Theme, 'preset' | 'colors' | 'timerShowNumbers' | 'mapGlow' | 'mapStars' | typeof LEGACY_THEME_FIELDS[number]>]-?: NonNullable<Theme[K]> } & { colors: z.infer<typeof FullColorsSchema> } & Pick<Theme, 'timerShowNumbers' | 'mapGlow' | 'mapStars'>;
// Defaults shared by the built-in styles. The timer is the ring, in the style's own accent (owner, 11 Dec 2026).
const PRESET_DEFAULTS = { textTypes: {} as z.infer<typeof TextTypesSchema>, markers: 'letters' as const, customMarks: [] as string[], markerShape: 'circle' as const, markerPlace: 'start' as const, routeMarkers: 'arrows' as const, backgroundMotion: 'none' as const, timerStyle: 'ring' as const, timerTurn: 'clockwise' as const, timerColors: {} as z.infer<typeof TimerColorsSchema>, mapColors: {} as z.infer<typeof MapColorsSchema> };
const SPACE: FullTheme = { ...PRESET_DEFAULTS, font: 'system', headingFont: 'condensed', radius: 14, textScale: 1, background: 'glow', backgroundMotion: 'starlight', tiles: 'glass', uppercaseHeadings: true, gradients: false,
    colors: { background: '#0a1024', background2: '#21113e', surface: '#18213c', text: '#f5f4ff', muted: '#bec9e8', accent: '#a3e6ff', accentText: '#081827', success: '#97f0ba', danger: '#ffa8bd',
      answers: ['#8c275c', '#23508e', '#795324', '#206754', '#584097', '#8c422e'], answerText: '#ffffff' } };
// Paper (page 62): a printed board game, by day and with the lights off. The two differ in their colours only.
const PAPER_ANSWERS = ['#c2372a', '#1f5fa8', '#8f6206', '#2c7a43', '#a83f74', '#0f6f6c'];
const paper = (colors: Omit<z.infer<typeof FullColorsSchema>, 'answers' | 'answerText'>): FullTheme => ({ ...PRESET_DEFAULTS, font: 'system', headingFont: 'slab', radius: 14, textScale: 1, background: 'dots', tiles: 'flat', uppercaseHeadings: false, gradients: false,
  markers: 'custom', customMarks: ['▲', '◆', '●', '■', '★', '⬟'], markerShape: 'plain', colors: { ...colors, answers: [...PAPER_ANSWERS], answerText: '#ffffff' } });
/** Starting points. Every value can be changed afterwards. */
export const THEME_PRESETS: Record<string, { name: string; theme: FullTheme }> = {
  // Paper, light and dark: one style with a switch (paperTone, withPaperTone). New games start with the dark one.
  paper: { name: 'Paper', theme: paper({ background: '#f6f0e4', background2: '#eee5d3', surface: '#fffdf8', text: '#23201b', muted: '#6c6456', accent: '#c23a1a', accentText: '#ffffff', success: '#2c7a43', danger: '#b3261e' }) },
  'paper-night': { name: 'Paper, dark', theme: paper({ background: '#1f1b16', background2: '#171410', surface: '#2e2821', text: '#f6f0e4', muted: '#b8ab96', accent: '#ff7a55', accentText: '#2a0b02', success: '#86d99a', danger: '#ff9486' }) },
  // Studio: the look the redesign's boards are drawn in (canvas-src/QStage.dc.html, look "studio"): near-black with a
  // violet glow, violet buttons, four clear answer colours with shapes, a ring timer.
  studio: { name: 'Studio', theme: { ...PRESET_DEFAULTS, font: 'system', headingFont: 'system', radius: 16, textScale: 1, background: 'gradient', tiles: 'flat', uppercaseHeadings: false, gradients: false,
    // The boards' own shapes in their order (triangle, diamond, circle, square, star), on flat tiles.
    markers: 'custom', customMarks: ['▲', '◆', '●', '■', '★', '⬟'], markerShape: 'plain', timerStyle: 'ring',
    colors: { background: '#231d3d', background2: '#0e0e13', surface: '#1c1b25', text: '#f4f4f6', muted: '#9c9cae', accent: '#a796ff', accentText: '#0e0e13', success: '#059669', danger: '#e11d48',
      answers: ['#e11d48', '#2563eb', '#b45309', '#047857', '#7c3aed', '#0e7490'], answerText: '#ffffff' } } },
  party: { name: 'Party', theme: { ...PRESET_DEFAULTS, font: 'system', headingFont: 'system', radius: 24, textScale: 1, background: 'glow', tiles: 'filled', uppercaseHeadings: false, gradients: false,
    colors: { background: '#241a4d', background2: '#0f1022', surface: '#2a2547', text: '#f6f3ff', muted: '#c3bce0', accent: '#ffcf4a', accentText: '#2a1d00', success: '#5ee6a8', danger: '#ff8a8a',
      answers: ['#c2185b', '#1d5fc2', '#8a6a00', '#137a52', '#6d3fd6', '#b4530f'], answerText: '#ffffff' } } },
  neon: { name: 'Neon night', theme: { ...PRESET_DEFAULTS, font: 'condensed', headingFont: 'condensed', radius: 6, textScale: 1.05, background: 'grid', tiles: 'outline', uppercaseHeadings: true, gradients: false,
    colors: { background: '#05010f', background2: '#120025', surface: '#120a24', text: '#f2fbff', muted: '#9fb3c8', accent: '#00f0ff', accentText: '#001417', success: '#39ff88', danger: '#ff4f81',
      answers: ['#ff2bd6', '#00c2ff', '#f5e000', '#22ff8a', '#a35bff', '#ff8a00'], answerText: '#05010f' } } },
  pub: { name: 'Pub quiz', theme: { ...PRESET_DEFAULTS, font: 'serif', headingFont: 'slab', radius: 10, textScale: 1, background: 'stripes', tiles: 'flat', uppercaseHeadings: false, gradients: false,
    colors: { background: '#2b1a10', background2: '#140b06', surface: '#3a2416', text: '#fbf1e1', muted: '#d7c2a5', accent: '#e8b04a', accentText: '#2b1a10', success: '#9ad17a', danger: '#ef8a6a',
      answers: ['#7a2e1f', '#1f4e5f', '#6b5b14', '#2f5e2e', '#4a2f5e', '#7a4a14'], answerText: '#fbf1e1' } } },
  clean: { name: 'Clean', theme: { ...PRESET_DEFAULTS, font: 'system', headingFont: 'system', radius: 16, textScale: 1, background: 'solid', tiles: 'filled', uppercaseHeadings: false, gradients: false,
    colors: { background: '#f5f6f8', background2: '#e9ebf0', surface: '#ffffff', text: '#16181d', muted: '#5b6070', accent: '#2251d1', accentText: '#ffffff', success: '#137a52', danger: '#b3261e',
      answers: ['#c2185b', '#1d5fc2', '#8a6a00', '#137a52', '#6d3fd6', '#b4530f'], answerText: '#ffffff' } } },
  retro: { name: 'Retro arcade', theme: { ...PRESET_DEFAULTS, font: 'mono', headingFont: 'mono', radius: 0, textScale: 1, background: 'dots', tiles: 'filled', uppercaseHeadings: true, gradients: false,
    colors: { background: '#1b1b3a', background2: '#0b0b1f', surface: '#26264f', text: '#fffbe6', muted: '#c8c3a3', accent: '#ff5c8a', accentText: '#1b1b3a', success: '#7cff6b', danger: '#ff6b6b',
      answers: ['#c62f3d', '#2459c4', '#8a6a00', '#1a7a42', '#8e44ad', '#a84300'], answerText: '#ffffff' } } },
  terminal: { name: 'ASCII Terminal', theme: { ...PRESET_DEFAULTS, font: 'mono', headingFont: 'mono', radius: 2, textScale: 1, background: 'grid', tiles: 'outline', uppercaseHeadings: false, gradients: false,
    markers: 'custom', customMarks: ['[A]', '[B]', '[C]', '[D]', '[E]', '[F]', '[G]', '[H]'], markerShape: 'plain',
    colors: { background: '#0b1510', background2: '#050b07', surface: '#13221a', text: '#dbffe6', muted: '#a3c9b0', accent: '#8cffa8', accentText: '#08170e', success: '#8cffa8', danger: '#ff9d95',
      answers: ['#8cffa8', '#9cddfb', '#f4d484', '#e6b9ff', '#ffb5c6', '#90e8d9'], answerText: '#08170e' } } },
  kids: { name: 'Bright & playful', theme: { ...PRESET_DEFAULTS, font: 'playful', headingFont: 'rounded', radius: 32, textScale: 1.1, background: 'dots', tiles: 'filled', uppercaseHeadings: false, gradients: false,
    colors: { background: '#fff7e0', background2: '#ffe2ef', surface: '#ffffff', text: '#2a2140', muted: '#6a5f80', accent: '#ff6f3c', accentText: '#2a1300', success: '#1d8a4a', danger: '#c62828',
      answers: ['#d81b60', '#1e63d6', '#8a6a00', '#2e7d32', '#7b3fd6', '#c2410c'], answerText: '#ffffff' } } },
  elegant: { name: 'Gala', theme: { ...PRESET_DEFAULTS, font: 'serif', headingFont: 'elegant', radius: 4, textScale: 1, background: 'gradient', tiles: 'glass', uppercaseHeadings: true, gradients: false,
    colors: { background: '#11131a', background2: '#05060a', surface: '#1b1e28', text: '#f4efe4', muted: '#b9b1a0', accent: '#d4b26a', accentText: '#15120a', success: '#8fcfa4', danger: '#e39a9a',
      answers: ['#8c2f39', '#2c4f7c', '#7d6a2b', '#2f6b52', '#5a3f7a', '#8a5a2b'], answerText: '#f4efe4' } } },
  space: { name: 'Space', theme: SPACE },
  mars: { name: 'Mars', theme: { ...SPACE, colors: { ...SPACE.colors, background: '#250f16', background2: '#471c1a', surface: '#391e25', text: '#fff4eb', muted: '#e2bdb7', accent: '#ffae85', accentText: '#32150f' } } },
  saturn: { name: 'Saturn', theme: { ...SPACE, colors: { ...SPACE.colors, background: '#211927', background2: '#43281e', surface: '#352934', text: '#fff7e8', muted: '#dfc8b6', accent: '#ffd697', accentText: '#301c12' } } },
  neptune: { name: 'Neptune', theme: { ...SPACE, colors: { ...SPACE.colors, background: '#071830', background2: '#153760', surface: '#102948', text: '#eff9ff', muted: '#b4cbe3', accent: '#91d8ff', accentText: '#0a2339' } } },
  ocean: { name: 'Ocean', theme: { ...PRESET_DEFAULTS, font: 'rounded', headingFont: 'rounded', radius: 20, textScale: 1, background: 'gradient', tiles: 'glass', uppercaseHeadings: false, gradients: false,
    colors: { background: '#023e5a', background2: '#011627', surface: '#0b3a52', text: '#eefaff', muted: '#a9d3e3', accent: '#5ce1e6', accentText: '#012030', success: '#7ef0b0', danger: '#ff9b9b',
      answers: ['#b0306a', '#1565c0', '#8a6d00', '#00796b', '#5e35b1', '#ad4a00'], answerText: '#ffffff' } } },
  // Christmas: deep green with snow (dots), gold buttons, red, green and blue tiles.
  christmas: { name: 'Christmas', theme: { ...PRESET_DEFAULTS, font: 'rounded', headingFont: 'serif', radius: 18, textScale: 1, background: 'dots', tiles: 'filled', uppercaseHeadings: false, gradients: false,
    colors: { background: '#0f3b2a', background2: '#071f16', surface: '#16503a', text: '#fffaf0', muted: '#d4e6d8', accent: '#f2c14e', accentText: '#2a1d00', success: '#9be7b0', danger: '#ffb0b0',
      answers: ['#b3122e', '#1f7a3f', '#1d4f91', '#8a5a00', '#6a2c91', '#a3341a'], answerText: '#ffffff' } } },
  // Birthday: light pink and yellow with confetti (dots), a pink button, bright tiles, playful titles.
  birthday: { name: 'Birthday', theme: { ...PRESET_DEFAULTS, font: 'rounded', headingFont: 'playful', radius: 28, textScale: 1.05, background: 'dots', tiles: 'filled', uppercaseHeadings: false, gradients: false,
    colors: { background: '#fff0f6', background2: '#fff7d6', surface: '#ffffff', text: '#2b1740', muted: '#6b5a7d', accent: '#d61f6f', accentText: '#ffffff', success: '#137a52', danger: '#b3261e',
      answers: ['#d6246e', '#2266d6', '#7a3fd6', '#0f7f6a', '#c2410c', '#8a6a00'], answerText: '#ffffff' } } },
  // MBO Utrecht's colours (from its website): deep brand blue, yellow buttons with black text as on the site,
  // orange, mint and light-blue answer tiles, near-square corners. Dark text on the tiles reads best.
  // (Background "Gradient" and the gradient effect suit it well; both are off to start.)
  mbou: { name: 'MBO Utrecht', theme: { ...PRESET_DEFAULTS, font: 'system', headingFont: 'condensed', radius: 4, textScale: 1, background: 'solid', tiles: 'filled', uppercaseHeadings: false, gradients: false,
    colors: { background: '#006aa6', background2: '#003a63', surface: '#0a4a75', text: '#ffffff', muted: '#d4edfc', accent: '#ffde00', accentText: '#000000', success: '#8ff0c0', danger: '#ffb3a8',
      answers: ['#f39200', '#7ac6b6', '#5fc3ef', '#ffde00', '#fab573', '#d4edfc'], answerText: '#1a1a1a' } } },
};
// What a stored game without a style of its own resolves to: unchanged, so no existing game changes its look.
export const DEFAULT_THEME = 'party';
/** The style a new game starts with, and the site's own look (join screen, arcade) until the owner sets one. */
export const NEW_GAME_THEME = 'paper-night';
/**
 * That style as plain values, for a new game's own look. Not `{ preset: 'paper-night' }`: a game on a built-in style makes
 * a saved style of yours at the first change, and new games should stay as simple to change as before.
 */
export const newGameTheme = (): Theme => structuredClone(THEME_PRESETS[NEW_GAME_THEME]!.theme);
/** A theme with every value filled in: the preset, then the game's changes, then the scene's. */
export function resolveTheme(...layers: (Theme | undefined)[]): FullTheme {
  let result: FullTheme = THEME_PRESETS[DEFAULT_THEME]!.theme;
  let font: ThemeFont | undefined;
  let headingFont: ThemeFont | undefined;
  for (const layer of layers) {
    if (!layer) continue;
    const base = layer.preset && THEME_PRESETS[layer.preset] ? THEME_PRESETS[layer.preset]!.theme : result;
    const { preset: _preset, colors, font: nextFont, headingFont: nextHeadingFont, timerColors, mapColors, textTypes, ...rest } = layer;
    font = nextFont ?? font;
    headingFont = nextHeadingFont ?? headingFont;
    result = { ...base, ...Object.fromEntries(Object.entries(rest).filter(([, value]) => value !== undefined)),
      font: font ?? base.font, headingFont: headingFont ?? base.headingFont, colors: { ...base.colors, ...(colors ?? {}) },
      // A scene can change one clock colour and keep the game's others.
      timerColors: { ...base.timerColors, ...(timerColors ?? {}) },
      // The same for the map's colours (a preset from before Look › Map has none).
      mapColors: { ...(base.mapColors ?? {}), ...(mapColors ?? {}) },
      // A scene can change one text type and keep the game's others.
      textTypes: { ...base.textTypes, ...(textTypes ?? {}) } } as FullTheme;
  }
  return result;
}
/** Paper's two sets of colours: Light | Dark in the style list, at the top of Look and in Room settings. */
export const PAPER_TONES = ['light', 'dark'] as const;
export type PaperTone = typeof PAPER_TONES[number];
export const PAPER_PRESETS = { light: 'paper', dark: 'paper-night' } as const satisfies Record<PaperTone, string>;
type FullColors = z.infer<typeof FullColorsSchema>;
const colorKey = (colors: FullColors) => (Object.keys(FullColorsSchema.shape) as (keyof FullColors)[]).map(key => String(colors[key]).toLowerCase()).join('|');
const PAPER_KEYS = PAPER_TONES.map(tone => [tone, colorKey(THEME_PRESETS[PAPER_PRESETS[tone]]!.theme.colors)] as const);
/** Which of Paper's two sets these colours are, exactly; null as soon as one of them is different. */
export const paperToneOf = (colors: FullColors): PaperTone | null => { const key = colorKey(colors); return PAPER_KEYS.find(([, own]) => own === key)?.[0] ?? null; };
export const paperTone = (theme: Theme | undefined): PaperTone | null => theme ? paperToneOf(resolveTheme(theme).colors) : null;
/** The same look in Paper's other set of colours: nothing but the colours changes (a look that is only the preset stays only a preset). */
export function withPaperTone(theme: Theme, tone: PaperTone): Theme {
  const target = PAPER_PRESETS[tone]; const onPaper = theme.preset === PAPER_PRESETS.light || theme.preset === PAPER_PRESETS.dark;
  const { colors, ...rest } = theme; const next: Theme = onPaper ? { ...rest, preset: target } : rest;
  return onPaper && !colors ? next : { ...next, colors: structuredClone(THEME_PRESETS[target]!.theme.colors) };
}
// Shape marks; screens draw each as an icon (apps/web/src/presentation/mark-icons.tsx).
const SHAPES = ['★', '●', '▲', '■', '◆', '♥', '✚', '⬟'];
const ROUTE_ARROWS: Record<number, string[]> = { 2: ['←', '→'], 3: ['←', '↑', '→'], 4: ['←', '↖', '↗', '→'], 5: ['←', '↖', '↑', '↗', '→'], 6: ['↙', '←', '↖', '↗', '→', '↘'], 7: ['↙', '←', '↖', '↑', '↗', '→', '↘'], 8: ['↙', '←', '↖', '↑', '↗', '→', '↘', '↓'] };
/** The mark before an answer (or route) as the theme wants it: a letter, number, shape or arrow; null for none. */
export function answerMark(theme: Pick<FullTheme, 'markers' | 'routeMarkers'> & { customMarks?: string[] | undefined }, index: number, count: number, route = false): string | null {
  if (route && theme.routeMarkers === 'arrows') return ROUTE_ARROWS[count]?.[index] ?? '➜';
  switch (theme.markers) {
    case 'numbers': return String(index + 1);
    case 'shapes': return SHAPES[index % SHAPES.length]!;
    case 'none': return null;
    case 'custom': if (theme.customMarks?.length) return theme.customMarks[index % theme.customMarks.length]!; return String.fromCharCode(65 + (index % 26));
    default: return String.fromCharCode(65 + (index % 26));
  }
}
/**
 * WCAG contrast ratio between two colours, for warnings in the editor. A see-through first
 * colour (`#rrggbbaa`) is mixed over the second, as it shows on screen.
 */
export function contrast(a: string, b: string): number {
  const rgb = (hex: string) => [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16) / 255);
  const alpha = a.length === 9 ? parseInt(a.slice(7, 9), 16) / 255 : 1;
  const front = rgb(a).map((value, index) => value * alpha + rgb(b)[index]! * (1 - alpha));
  const luminance = (channels: number[]) => {
    channels = channels.map(value => value <= .03928 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4);
    return .2126 * channels[0]! + .7152 * channels[1]! + .0722 * channels[2]!;
  };
  const [light, dark] = [luminance(front), luminance(rgb(b))].sort((x, y) => y - x) as [number, number];
  return (light + .05) / (dark + .05);
}

// ---------- motion ----------
export const MOMENTS = {
  sceneEnter: 'A new scene or question appears', answersEnter: 'The answers appear', answerSaved: 'A player’s answer is saved',
  mediaEnter: 'Scene media appears', teamsEnter: 'Teams appear', explanationEnter: 'An explanation appears',
  voteEnter: 'A ballot appears', routeEnter: 'A route choice appears', duelEnter: 'The duel begins',
  minigameEnter: 'Minigame controls appear', finaleEnter: 'Final awards appear',
  timerEnding: 'The last seconds of the timer', reveal: 'Results are revealed', scoreboard: 'The scoreboard appears', cutscene: 'A cutscene appears', lobbyJoin: 'Someone joins the lobby',
} as const;
export type Moment = keyof typeof MOMENTS;
const Keyframe = z.object({
  at: z.number().min(0).max(1), opacity: z.number().min(0).max(1).optional(), x: z.number().min(-600).max(600).optional(), y: z.number().min(-600).max(600).optional(),
  scale: z.number().min(0).max(4).optional(), rotate: z.number().min(-1080).max(1080).optional(), blur: z.number().min(0).max(40).optional(),
}).strict();
export const EASINGS = { smooth: 'cubic-bezier(.2,.7,.2,1)', linear: 'linear', 'ease-in': 'cubic-bezier(.5,0,.75,0)', 'ease-out': 'cubic-bezier(.25,1,.5,1)', springy: 'cubic-bezier(.34,1.56,.64,1)', snappy: 'cubic-bezier(.7,0,.2,1)' } as const;
export const CustomAnimationSchema = z.object({
  keyframes: z.array(Keyframe).min(2).max(8), durationMs: z.number().int().min(50).max(5000), delayMs: z.number().int().min(0).max(4000).optional(),
  easing: z.enum(Object.keys(EASINGS) as [keyof typeof EASINGS, ...(keyof typeof EASINGS)[]]), staggerMs: z.number().int().min(0).max(1000).optional(), repeat: z.number().int().min(1).max(10).optional(),
}).strict();
export type CustomAnimation = z.infer<typeof CustomAnimationSchema>;
export const AnimationChoiceSchema = z.union([z.object({ preset: z.string().max(40) }).strict(), z.object({ custom: CustomAnimationSchema, name: z.string().max(60).optional() }).strict()]);
export type AnimationChoice = z.infer<typeof AnimationChoiceSchema>;
const anim = (keyframes: z.infer<typeof Keyframe>[], durationMs: number, easing: keyof typeof EASINGS = 'smooth', extra: Partial<CustomAnimation> = {}): CustomAnimation => ({ keyframes, durationMs, easing, ...extra });
/** Ready-made animations. Any of them can be opened in the builder as a starting point. */
export const ANIMATION_PRESETS: Record<string, { name: string; animation: CustomAnimation | null }> = {
  none: { name: 'No animation', animation: null },
  fade: { name: 'Fade in', animation: anim([{ at: 0, opacity: 0 }, { at: 1, opacity: 1 }], 350) },
  rise: { name: 'Rise up', animation: anim([{ at: 0, opacity: 0, y: 40 }, { at: 1, opacity: 1, y: 0 }], 450) },
  drop: { name: 'Drop in', animation: anim([{ at: 0, opacity: 0, y: -60 }, { at: .7, opacity: 1, y: 8 }, { at: 1, y: 0 }], 550, 'ease-out') },
  zoom: { name: 'Zoom in', animation: anim([{ at: 0, opacity: 0, scale: .6 }, { at: 1, opacity: 1, scale: 1 }], 400) },
  pop: { name: 'Pop', animation: anim([{ at: 0, opacity: 0, scale: .4 }, { at: .6, opacity: 1, scale: 1.12 }, { at: 1, scale: 1 }], 450, 'springy') },
  slideLeft: { name: 'Slide from the right', animation: anim([{ at: 0, opacity: 0, x: 120 }, { at: 1, opacity: 1, x: 0 }], 450) },
  slideRight: { name: 'Slide from the left', animation: anim([{ at: 0, opacity: 0, x: -120 }, { at: 1, opacity: 1, x: 0 }], 450) },
  flip: { name: 'Flip', animation: anim([{ at: 0, opacity: 0, rotate: -90, scale: .8 }, { at: 1, opacity: 1, rotate: 0, scale: 1 }], 500, 'ease-out') },
  spin: { name: 'Spin in', animation: anim([{ at: 0, opacity: 0, rotate: -360, scale: .3 }, { at: 1, opacity: 1, rotate: 0, scale: 1 }], 700, 'ease-out') },
  blur: { name: 'Blur in', animation: anim([{ at: 0, opacity: 0, blur: 16 }, { at: 1, opacity: 1, blur: 0 }], 500) },
  bounce: { name: 'Bounce', animation: anim([{ at: 0, y: 0 }, { at: .3, y: -24 }, { at: .55, y: 0 }, { at: .75, y: -10 }, { at: 1, y: 0 }], 700, 'linear') },
  wobble: { name: 'Wobble', animation: anim([{ at: 0, rotate: 0 }, { at: .25, rotate: -6 }, { at: .5, rotate: 5 }, { at: .75, rotate: -3 }, { at: 1, rotate: 0 }], 600, 'linear') },
  shake: { name: 'Shake', animation: anim([{ at: 0, x: 0 }, { at: .2, x: -10 }, { at: .4, x: 10 }, { at: .6, x: -8 }, { at: .8, x: 8 }, { at: 1, x: 0 }], 450, 'linear') },
  pulse: { name: 'Pulse', animation: anim([{ at: 0, scale: 1 }, { at: .5, scale: 1.08 }, { at: 1, scale: 1 }], 600, 'smooth', { repeat: 3 }) },
  cascade: { name: 'One after another', animation: anim([{ at: 0, opacity: 0, y: 24 }, { at: 1, opacity: 1, y: 0 }], 350, 'ease-out', { staggerMs: 90 }) },
};
/** What each moment does unless the game says otherwise. */
export const DEFAULT_ANIMATIONS: Record<Moment, string> = {
  mediaEnter: 'fade', teamsEnter: 'fade', explanationEnter: 'fade', voteEnter: 'fade', routeEnter: 'fade', duelEnter: 'fade', minigameEnter: 'fade', finaleEnter: 'rise',
  sceneEnter: 'rise', answersEnter: 'cascade', answerSaved: 'pop', timerEnding: 'pulse', reveal: 'zoom', scoreboard: 'cascade', cutscene: 'zoom', lobbyJoin: 'pop',
};
export function resolveAnimation(choice: AnimationChoice | undefined, moment: Moment): CustomAnimation | null {
  if (choice && 'custom' in choice) return choice.custom;
  const preset = choice && 'preset' in choice ? choice.preset : DEFAULT_ANIMATIONS[moment];
  return (ANIMATION_PRESETS[preset] ?? ANIMATION_PRESETS[DEFAULT_ANIMATIONS[moment]]!).animation;
}

// ---------- everything together ----------
const TextsSchema = z.record(z.string(), z.string().max(400)).refine(texts => Object.keys(texts).every(key => key in TEXT_DEFAULTS), 'Unknown text');
export const GAME_LANGUAGES = ['en', 'nl', 'de', 'ro'] as const;
export type GameLanguage = typeof GAME_LANGUAGES[number];
export const TranslatedTextsSchema = z.partialRecord(z.enum(GAME_LANGUAGES), TextsSchema);
export type TranslatedTexts = z.infer<typeof TranslatedTextsSchema>;
const AnimationsSchema = z.record(z.string(), AnimationChoiceSchema).refine(animations => Object.keys(animations).every(key => key in MOMENTS), 'Unknown moment');
export const PresentationSchema = z.object({ texts: TextsSchema.optional(), translations: TranslatedTextsSchema.optional(), theme: ThemeSchema.optional(), animations: AnimationsSchema.optional(), phoneMenuIcons: PhoneMenuIconsSchema.optional(),
  // To the next scene (canvas page 66); left out: as before, the scene start animation (`sceneEnter`).
  nextScene: NextSceneChoiceSchema.optional() }).strict();
export type Presentation = z.infer<typeof PresentationSchema>;

export function mergePresentationTexts(game?: Presentation, scene?: Presentation) {
  const texts = { ...game?.texts, ...scene?.texts };
  const translations: TranslatedTexts = {};
  for (const language of GAME_LANGUAGES) {
    const layer = Object.fromEntries(Object.entries(game?.translations?.[language] ?? {}).filter(([key]) => !Object.hasOwn(scene?.texts ?? {}, key)));
    Object.assign(layer, scene?.translations?.[language]);
    if (Object.keys(layer).length) translations[language] = layer;
  }
  return { texts, ...(Object.keys(translations).length ? { translations } : {}) };
}

/**
 * The site's own look (Admin → Join screen): the screen where players type a room code and their name, before
 * they are in a room. Rooms and their scenes keep the look of their game.
 */
export const SITE_WELCOME_MAX = 60;
/**
 * Beyond the theme (step 9.3, board Adm_join): a background picture and a logo picture (media library files, by id),
 * the logo's emoji when there is no logo picture, and the welcome line that replaces “Join a game”. Each is shown
 * only before a room's look applies; nothing set keeps the join screen as it was.
 */
export const SiteLookSchema = z.object({
  theme: ThemeSchema.optional(),
  backgroundId: z.uuid().optional(), logoId: z.uuid().optional(), logoEmoji: z.string().trim().min(1).max(16).optional(),
  welcome: z.string().trim().min(1).max(SITE_WELCOME_MAX).optional(),
}).strict();
export type SiteLook = z.infer<typeof SiteLookSchema>;

/** A portable snapshot of the Look & feel layers, keyed by scene and part. */
export const GameStyleFileSchema = z.object({
  format: z.literal('party-game-style'),
  version: z.literal(1),
  game: PresentationSchema,
  scenes: z.array(z.object({
    key: z.string(),
    parts: z.array(PresentationSchema),
  }).strict()),
}).strict().refine(file => new Set(file.scenes.map(scene => scene.key)).size === file.scenes.length, 'Duplicate scene key');
