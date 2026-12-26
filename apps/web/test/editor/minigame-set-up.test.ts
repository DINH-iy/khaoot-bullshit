import { describe, expect, it } from 'vitest';
import { MINIGAME_KEYS, MINIGAMES, parseMinigameSettings, type MinigameKey } from '@party/contracts';
import { setUpButtons } from '../../src/editor/minigame/buttons.js';
import { newMinigame, takeNewMinigame } from '../../src/editor/minigame/new-scene.js';
import { loopMs, playingRoom } from '../../src/editor/minigame/playing.js';
import { chosenCard, withCard } from '../../src/editor/minigame/set-up.js';
import { foundCards, wallGroups } from '../../src/editor/minigame/wall-cards.js';
import { MAP_PRESETS, mapPresetKey } from '../../src/editor/controls/map-presets.js';
import { minigamePrompt, minigameStage, type Definition, type Stage } from '../../src/editor/model.js';

const cards = wallGroups().flatMap(group => group.cards.map(card => card.key));
const game = (stage: Stage) => ({ schemaVersion: 1, title: 'Night', startNodeKey: 'a', edges: [], nodes: [{ key: 'a', kind: 'activity', stages: [stage] }] }) as unknown as Definition;
const stageOf = (card: string): Stage => { const start = minigameStage('majority', game({} as Stage)); return withCard(start, card, game(start)); };
const buttonsOf = (stage: Stage) => setUpButtons({ definition: game(stage), nodeKey: 'a', index: 0, stage, settings: parseMinigameSettings(stage['game'] as MinigameKey, stage['settings'])!, edit: () => undefined });

describe('the wall of minigames', () => {
  it('has a card for every minigame and every map game, once', () => {
    expect([...cards].sort()).toEqual([...MINIGAME_KEYS, ...MAP_PRESETS.map(mapPresetKey)].sort());
  });
  it('finds a game by its name or description, whatever the accents or capitals', () => {
    const found = (query: string) => foundCards(wallGroups(), query).flatMap(group => group.cards.map(card => card.key));
    expect(found('LÚCKY')).toEqual(['lucky-doors']); expect(found('majority wins')).toEqual(['majority']); expect(found('')).toEqual(cards); expect(found('zzz')).toEqual([]);
  });
});

describe('choosing another game', () => {
  it.each(cards)('%s: valid settings of its own, and the same card again changes nothing', card => {
    const stage = stageOf(card); expect(parseMinigameSettings(stage['game'] as MinigameKey, stage['settings'])).not.toBeNull(); expect(chosenCard(stage)).toBe(card); expect(withCard(stage, card, game(stage))).toBe(stage);
  });
  it('keeps nothing of the old game', () => {
    const old = { ...stageOf('stop-clock'), settings: { targetMs: 7000, visibleMs: 1000 }, scoring: { kind: 'within' }, tiebreak: 'shared' } as unknown as Stage;
    const next = withCard(old, 'reaction', game(old)); expect(next).toMatchObject({ game: 'reaction', prompt: minigamePrompt('reaction') }); for (const key of ['settings', 'scoring', 'tiebreak']) expect(next).not.toHaveProperty(key);
  });
});

/** The order of docs/design/redesign/prompts/choose-and-set-up.md (Which way? has no setting for *Distance*). */
const ORDER: Record<string, string> = {
  reaction: 'wait points text', 'tap-race': 'race points text', 'clap-beat': 'beat points text', 'speed-run': 'course arrows time points text', 'brick-rally': 'lives bricks time points text', 'stop-clock': 'target visible points text',
  'cut-the-line': 'cut time points text', 'match-the-angle': 'who time text', 'count-the-dots': 'dots view overlap time points text', 'perfect-circle': 'circle points text', 'draw-the-graph': 'graph easing time points text', 'relay-drawing': 'turn voting animation points text teams',
  'draw-together': 'paper sees moves scenes ideas drawing points', 'lucky-doors': 'doors mix time text', majority: 'points time text', 'heads-or-tails': 'coin points time text', 'red-or-black-roulette': 'points time text', hangman: 'words mistakes language time points text',
  undercover: 'undercovers white words turn voting text', bus: 'cards sips rainbow time text', 'where-in-the-world': 'places clue look also map time points', 'where-in-the-world:street': 'places around walk look map time points', 'where-in-the-world:flag': 'countries hard near map time points',
  'where-in-the-world:shape': 'countries turned near map time points', 'where-in-the-world:compass': 'from to hard time points', 'where-in-the-world:neighbours': 'countries each wrong map time', 'where-in-the-world:hot-cold': 'places within distance map time points',
  'where-in-the-world:paint': 'areas brushes outside time points', 'where-in-the-world:border': 'borders hard map time points', 'where-in-the-world:count': 'countries ask steps map time points',
};
describe('the buttons of the set-up window', () => {
  it.each(cards)('%s: its settings in the order of the plan, each with what is chosen now', card => {
    const stage = stageOf(card); const buttons = buttonsOf(stage); const teams = stage['play'] ? [] : ['teams'];
    expect(buttons.map(button => button.key).filter(key => key !== 'teams')).toEqual(ORDER[card]!.split(' ').filter(key => key !== 'teams' || teams.length));
    for (const button of buttons) { expect(button.name, button.key).not.toMatch(/^minigame-set-up/); expect(button.value, button.key).toBeTruthy(); expect(button.value).not.toMatch(/[{}]|undefined|NaN/); }
  });
  it('says what is missing', () => {
    const street = stageOf('where-in-the-world:street'); expect(buttonsOf(street)[0]).toMatchObject({ key: 'places', missing: 'Choose streets' });
    const together = { ...stageOf('draw-together'), settings: { ...MINIGAMES['draw-together'].defaults, ideas: ['A cat'], fill: false } } as Stage;
    expect(buttonsOf(together).find(button => button.key === 'ideas')?.missing).toBe('At least 3 ideas');
  });
  it('knows the standard text in every language, and shows an own one as such', () => {
    const text = (prompt: string) => buttonsOf({ ...stageOf('lucky-doors'), prompt }).at(-1)!.value;
    expect(text(minigamePrompt('lucky-doors', 'nl'))).toBe('Standard'); expect(text(minigamePrompt('lucky-doors', 'ro'))).toBe('Standard'); expect(text('Choose wisely')).toBe('My own');
  });
});

describe('the two screens', () => {
  it.each(cards.filter(card => card !== 'draw-together'))('%s: a round being played, that never gives the answer away', card => {
    const stage = stageOf(card); const room = playingRoom({ definition: game(stage), nodeKey: 'a', stage, role: 'player', startedAt: 0 })!;
    expect(room.stage.kind).toBe('minigame'); expect(room.state.role).toBe('player'); expect(JSON.stringify(room.stage.minigame ?? {})).not.toContain('"secret"');
    const loop = loopMs(stage['game'] as MinigameKey, parseMinigameSettings(stage['game'] as MinigameKey, stage['settings'])!); if (loop !== null) expect(loop).toBeGreaterThan(1000);
  });
});

it('opens the set-up window once, for the scene that was just added', () => {
  newMinigame('where-in-the-world:flag'); expect(takeNewMinigame('reaction')).toBe(false); expect(takeNewMinigame('where-in-the-world')).toBe(true); expect(takeNewMinigame('where-in-the-world')).toBe(false);
});
