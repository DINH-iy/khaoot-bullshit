import { useMemo } from 'react';
import { isMinigameKey, MINIGAMES, scenePlaceAwards, scoreChip, type MinigameKey, type MinigameSettings, type RoomSnapshot } from '@party/contracts';
import { knownDrawing } from '../../drawing/drawing-view.js';
import { translate } from '../../i18n/texts.js';
import { TogetherEnd } from '../../minigames/draw-together/screen.js';
import { sampleTogether } from '../../minigames/draw-together/sample-view.js';
import { GeoScreenReveal } from '../../minigames/where-in-the-world/screen-reveal.js';
import { MinigameResult } from '../../results/minigame-result.js';
import type { Answer } from '../../results/model.js';
import { RoundResult } from '../../results/round-result.js';
import { madeOf, PicturesResult } from '../../results/rounds/made.js';
import { duelBoard } from '../../results/samples/duel-boards.js';
import { drawings, KEYS, sample } from '../../results/samples/minigames.js';
import { ScoresResult } from '../../results/rounds/scores.js';
import { showEntries, type ShowEntry } from '../../room/showcase/entries.js';
import { useText } from '../../presentation/look.js';
import { sampleMapRoom } from '../look/sample-room.js';

type RoomStage = NonNullable<RoomSnapshot['view']['stage']>;
const milli = (points: number) => String(points * 1000);
const entryId = (index: number) => `5c0a1e00-0000-4000-8000-0000000001${index}0`;
const SHORT = Object.fromEntries(Object.entries(KEYS).map(([short, game]) => [game, short])) as Partial<Record<MinigameKey, string>>;
const DUELS: Record<string, string> = { rps: 'rps', tictactoe: 'ttt', chess: 'chess', 'creature-duel': 'creature', 'eight-ball': 'pool', 'country-duel': 'cduel' };

/** Four example players in the room's own result (page 60), with the scene's own question, answers and settings. `picture`: a made-up drawing or photo. */
export function ResultPreview({ stage, prompt, gameTitle, picture }: { stage: Record<string, unknown>; prompt: string; gameTitle: string; picture: (index: number) => React.ReactNode }) {
  const game = typeof stage['game'] === 'string' && isMinigameKey(stage['game']) && stage['kind'] === 'minigame' ? stage['game'] : null;
  return <div className="canvas-result" data-results="" data-sample="" inert>{game ? <GameSample stage={stage} game={game} prompt={prompt} /> : <RoundSample stage={stage} prompt={prompt} gameTitle={gameTitle} picture={picture} />}</div>;
}

function GameSample({ stage, game, prompt }: { stage: Record<string, unknown>; game: MinigameKey; prompt: string }) {
  const key = SHORT[game]; const own = { ...MINIGAMES[game].defaults, ...(stage['settings'] as object | undefined) } as MinigameSettings; const target = game === 'stop-clock' ? (own as MinigameSettings<'stop-clock'>).targetMs : null;
  const made = useMemo(() => {
    if (!key) return null; for (const [assetId, drawing] of Object.entries(drawings)) knownDrawing('bench', assetId, drawing as never);
    const { state, answer } = sample(key, 4, { teams: game === 'relay-drawing' ? 2 : 0 }); const given = answer as Answer; if (target === null) return { state, answer: given };
    // The example times stay around the scene's own target.
    (state.view.stage!.minigame as { settings: object }).settings = own; return { state, answer: { ...given, entries: given.entries.map(entry => ({ ...entry, value: entry.value === null ? null : Math.round(entry.value * target / 10_000) })) } };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, game, target]);
  if (game === 'draw-together') return <TogetherSample />;
  if (game === 'where-in-the-world') { const state = sampleMapRoom({ title: '', role: 'display' }); const shown = { ...state.view.stage!, geoReveal: { step: 3 as const, since: new Date(0).toISOString() } }; return <GeoScreenReveal state={state} stage={shown} answer={shown.reveal!.answer as Answer} offset={0} disabled />; }
  return made && <MinigameResult state={made.state} stage={made.state.view.stage!} answer={made.answer} offset={0} name={prompt.trim() || undefined} />;
}
function TogetherSample() { const { state, stage, view } = useMemo(() => sampleTogether({ phase: 'end', as: 'screen' }), []); return <TogetherEnd state={state as RoomSnapshot} stage={stage} view={view} />; }

/** What the scene's own points give the four example players: the first does best, then the second. */
export function samplePoints(stage: Record<string, unknown>): string[] {
  if (stage['kind'] === 'duel') return scenePlaceAwards(stage)?.amounts ?? [];
  const chip = scoreChip(stage); if (!chip) return []; const plus = (one: string, other = '0') => String(BigInt(one) + BigInt(other));
  switch (chip.kind) {
    case 'places': return chip.amounts.slice(0, 3);
    case 'perVote': return [plus(String(BigInt(chip.milli) * 3n), chip.bonus?.[0]), plus(chip.milli, chip.bonus?.[1])];
    case 'right': return [plus(chip.milli, chip.fastest?.[0]), plus(chip.milli, chip.fastest?.[1])];
    case 'upTo': return [10n, 7n, 5n, 3n].map(part => String(BigInt(chip.milli) / 1000n * part / 10n * 1000n));
  }
}
/** A round that is not a minigame, revealed: the first two did best. */
export function sampleRound(stage: Record<string, unknown>, prompt: string, gameTitle: string): { state: RoomSnapshot; stage: RoomStage } {
  const { state } = sample('clock', 4); const ids = state.players.map(player => player.id); const at = (index: number) => ids[index]!; const input = (stage['input'] ?? null) as { kind?: string; options?: { key: string }[]; items?: { key: string }[]; min?: number; max?: number } | null; const scoring = (stage['scoring'] ?? {}) as { kind?: string; correctChoiceKey?: string; answer?: number };
  const awards = samplePoints(stage).map((amountMilli, index) => ({ playerId: at(index), amountMilli })).filter(award => award.amountMilli !== '0'); const texts = [translate('editor-fields', 'sampleAnswerOne'), translate('editor-fields', 'sampleAnswerTwo')];
  let answer: unknown = null; const more: Record<string, unknown> = {};
  if (input?.kind === 'choice') {
    const options = input.options ?? []; const right = scoring.kind === 'correct-choice' ? scoring.correctChoiceKey ?? null : null; const first = right ?? options[0]?.key; const other = options.find(option => option.key !== first)?.key; const picks = ids.map((id, index) => ({ id, key: index < 2 || !other ? first : index === 2 ? other : options.at(-1)?.key }));
    const by = (key: string) => picks.filter(pick => pick.key === key).map(pick => pick.id);
    answer = { kind: 'choice', correctChoiceKey: right, counts: options.map(({ key }) => ({ choiceKey: key, count: by(key).length })), ...(right ? { correctIds: by(right) } : { pickers: options.map(({ key }) => ({ choiceKey: key, playerIds: by(key) })) }) };
  } else if (input?.kind === 'order') { const keys = (input.items ?? []).map(item => item.key); answer = { kind: 'order', correctOrder: keys, scores: ids.map((playerId, index) => ({ playerId, teamId: null, right: index < 2 ? keys.map((_, place) => place) : keys.map((_, place) => place).filter(place => (place + index) % 2 === 0) })) }; }
  else if (input?.kind === 'number') { const right = typeof scoring.answer === 'number' ? scoring.answer : null; const middle = right ?? Math.round(((input.min ?? 0) + (input.max ?? 100)) / 2); const step = Math.max(1, Math.round(Math.abs(middle) * .02)); const guesses = [0, 1, -3, 5].map((off, index) => ({ playerId: at(index), teamId: null, value: middle + off * step })); answer = { kind: 'number', answer: right, closest: right === null ? [] : guesses, guesses, count: 4 }; }
  else if (stage['kind'] === 'vote') { answer = { kind: 'vote', entries: texts.map((_, index) => ({ submissionId: entryId(index), playerId: at(index), teamId: null, votes: 3 - index * 2 })) }; more['ballot'] = texts.map((text, index) => ({ submissionId: entryId(index), own: false, content: { kind: 'text', text } })); }
  else if (input?.kind === 'text') answer = { kind: 'text', entries: texts.map((text, index) => ({ submissionId: entryId(index), playerId: at(index), teamId: null, text })) };
  else if (input?.kind === 'media' || input?.kind === 'drawing') answer = { kind: input.kind, entries: ids.map((playerId, index) => ({ playerId, teamId: null, assetId: entryId(index), ...(input.kind === 'media' ? { mediaKind: 'image' } : {}) })) };
  if (stage['kind'] === 'challenge') { const criteria = (stage['criteria'] as { key: string; name: string; awardMilli: string }[] | undefined)?.map((criterion, index) => ({ ...criterion, playerIds: [at(index % 4)], teamIds: [] }));
    more['challenge'] = { maxAwardMilli: String(stage['maxAwardMilli'] ?? '0'), placesMilli: null, judgedPlayerIds: [], judgedTeamIds: [], criteria: criteria?.length ? criteria : null }; }
  if (stage['kind'] === 'duel') { const contest = stage['contest'] as { kind?: string; game?: string } | undefined; const board = contest?.kind === 'game' ? duelBoard(DUELS[contest.game ?? ''] ?? '', '') : null;
    more['duel'] = { duelistIds: [at(0), at(1)], pick: 'random', bets: [], backers: [{ playerId: at(0), ids: [at(2)] }, { playerId: at(1), ids: [at(3)] }], placesMilli: [], betMilli: '0', winnerId: at(0), contest: board ? { kind: 'game', game: board['game'], view: { game: board['game'], seat: null, turn: null, outcome: { kind: 'win', seat: 0, reason: 'played' }, replay: null, board } } : { kind: 'host' } }; }
  const shown = { ...state.view.stage!, id: 'preview-result', kind: stage['kind'], prompt, input, minigame: null, media: null, revealed: true, status: 'CLOSED', ...more, reveal: { answer, awards, teamAwards: [] } } as unknown as RoomStage;
  return { state: { ...state, view: { ...state.view, title: gameTitle, stage: shown } }, stage: shown };
}
function RoundSample({ stage: given, prompt, gameTitle, picture }: { stage: Record<string, unknown>; prompt: string; gameTitle: string; picture: (index: number) => React.ReactNode }) {
  const { state, stage } = sampleRound(given, prompt, gameTitle); const { answer } = stage.reveal!;
  if (answer?.kind !== 'media' && answer?.kind !== 'drawing') return <RoundResult state={state} stage={stage} />;
  // There is no file to show here: each card holds a made-up picture.
  const shows: ShowEntry[] = (showEntries(state, stage) ?? []).map((entry, index) => ({ ...entry, sample: picture(index) }));
  return <PicturesResult state={state} stage={stage} made={madeOf(state, stage, shows)} />;
}

/** The totals on the shared screen with four example players, or two teams. `heading`: what the scene or step is called. */
export function ScoresPreview({ show, heading }: { show: 'players' | 'teams' | 'both'; heading: React.ReactNode }) {
  const text = useText(); const { state } = sample('clock', 4, { teams: show === 'players' ? 0 : 2 }); const totals = [74, 66, 51, 38]; const gains = [10, 6, 3, 0]; const teams = state.view.stage!.teams?.teams ?? [];
  const view = { ...state.view, standings: state.players.map((player, index) => ({ playerId: player.id, amountMilli: milli(totals[index]!) })), lastAwards: state.players.map((player, index) => ({ playerId: player.id, amountMilli: milli(gains[index]!) })), teamStandings: teams.map((team, index) => ({ ...team, amountMilli: milli([125, 104][index]!) })) };
  return <div className="canvas-result" data-sample="" inert={typeof heading === 'string'}><ScoresResult state={{ ...state, view } as unknown as RoomSnapshot} show={show} heading={heading || text('scores.title')} id="preview-scores" /></div>;
}
