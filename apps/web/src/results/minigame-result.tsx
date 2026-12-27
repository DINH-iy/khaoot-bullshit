import { BusViewSchema, clapBeatCount, DEFAULT_REVEAL_EASING, GRAPH_REVEAL_MS, graphPlaybackPosition, HANGMAN_PARTS, hangmanParts, HangmanViewSchema, MINIGAMES, RevealEasingSchema, type BrickSettings, type MinigameKey, type MinigameSettings, type RoomSnapshot } from '@party/contracts';
import { useMemo, type CSSProperties, type ReactNode } from 'react';
import { howItWorks } from '../minigames/shared/frame/how-steps.js';
import { howTint } from '../how-it-works/shown.js';
import { useReducedMotion } from '../how-it-works/timeline.js';
import { GAME_COVERS } from '../presentation/game-covers.js';
import { gameName } from '../presentation/game-names.js';
import { Icon } from '../presentation/icons.js';
import { withRound } from '../room/question-stage.js';
import { DotReveal } from '../minigames/count-the-dots/dot-reveal.js';
import { translate } from '../i18n/texts.js';
import { NobodyResult, TieResult } from './cases.js';
import { useFresh } from './fresh.js';
import { AngleResult } from './games/angle.js';
import { DoorsResult } from './games/doors.js';
import { GraphResult } from './games/graph.js';
import { LanesResult } from './games/lanes.js';
import { LineResult, type LineSpec } from './games/line.js';
import { BrickPicture, CirclePicture, GallowsPicture, PlayCard } from './games/pictures.js';
import { RelayResult } from './games/relay.js';
import { RouletteResult, SPIN_SECONDS } from './games/roulette.js';
import { PilesResult, RowsResult, type Pile } from './games/rows.js';
import { Mask, SidePanel } from './games/sides.js';
import { WorksResult } from './games/works.js';
import { labelFor } from './labels.js';
import { FEW, pileRanges, reachFor, scaleFor } from './measure.js';
import { personOf, progressOf, resultOf, type Answer, type Entrant, type Result, type Stage } from './model.js';
import { at, f, Ranking, ResultScreen, u, when, type TitleLook } from './parts.js';
import { minigameTitle } from './titles.js';
import { resultText as t } from './words.js';

/** Games where two winners get the screen for a tie; the others keep their own picture, with two crowns. */
const TIE: ReadonlySet<MinigameKey> = new Set(['reaction', 'clap-beat', 'tap-race', 'speed-run', 'stop-clock', 'cut-the-line', 'match-the-angle', 'count-the-dots', 'bus']);
/** Games where nobody having a result that counts gets its own screen; the others have something to show. */
const NOBODY: ReadonlySet<MinigameKey> = new Set(['reaction', 'clap-beat', 'tap-race', 'speed-run', 'brick-rally', 'perfect-circle']);

/**
 * A minigame's result on the shared screen (page 60): everyone stands in the game they just played, and the title says
 * what happened. The map games and Draw together have their own reveal.
 */
export function MinigameResult({ state, stage, answer, offset, name }: { state: RoomSnapshot; stage: Stage; answer: Answer; offset: number; /** The maker's own title; else the game's name. */ name?: string | undefined }) {
  const result = useMemo(() => resultOf(state, stage, answer), [state, stage, answer]); const { game, settings, entrants, winners, combined } = result; const fresh = useFresh(stage.id); const reduced = useReducedMotion();
  const label = labelFor(result); const perfect = clapBeatCount(settings); const title = minigameTitle(result, perfect); const cover = GAME_COVERS[game]; const paused = state.view.status === 'PAUSED';
  const zero = winners.length > 0 && winners[0]!.entry.value === 0 && (game === 'clap-beat' || game === 'tap-race') && entrants.every(entrant => !entrant.milli);
  const nobody = !entrants.length || ((!winners.length || zero) && NOBODY.has(game)); const tie = !nobody && winners.length === 2 && (combined || TIE.has(game));
  const playback = game === 'draw-the-graph' ? stage.graphPlayback : null; const graph = playback ? graphPlaybackPosition(playback, Date.now() + offset) : GRAPH_REVEAL_MS;
  const playing = playback !== null && playback !== undefined && graph < GRAPH_REVEAL_MS;
  const wait = nobody || tie ? 0 : playing ? (GRAPH_REVEAL_MS - graph) / 1000 : game === 'heads-or-tails' ? 1.1 : game === 'red-or-black-roulette' && fresh ? SPIN_SECONDS : 0;
  const easing = RevealEasingSchema.safeParse((settings as { revealEasing?: unknown }).revealEasing).data ?? DEFAULT_REVEAL_EASING;
  const look = nobody ? { top: 110, size: 92 } : tie ? { top: 88, size: 92 } : titleLook(game, entrants.length, combined);
  const tint = { ...howTint(howItWorks(game, settings as Record<string, unknown>, false)), '--graph-time': `${GRAPH_REVEAL_MS}ms`, '--graph-at': `${-graph}ms`, '--graph-easing': easing } as CSSProperties;
  const everyone = <Ranking entrants={entrants} value={label} />;
  const screen = (children: ReactNode, heading: ReactNode = title) => <ResultScreen key={playback ? `${playback.playingSince}:${playback.positionMs}` : stage.id} icon={cover.icon} name={withRound(stage, name || gameName(game))} title={look ? heading : null} look={look} fresh={fresh || playing} paused={paused || (playing && !playback.playingSince)}
    wait={wait} tint={tint} className={playing && !reduced ? 'is-sweeping' : ''} ranking={<><p>{title}</p>{answer.word && <p>{answer.word}</p>}{everyone}</>}>{children}</ResultScreen>;
  if (nobody) { const people = entrants.length ? entrants : state.players.map((player): Entrant => ({ key: player.id, name: player.displayName, person: personOf(state, player.id), team: null, place: null, winner: false, milli: null, entry: { playerId: player.id, teamId: null, value: null, place: null } }));
    return screen(<NobodyResult people={people} icon={cover.icon} word={entrants.length && game === 'reaction' ? t('labelWait') : undefined} sentence={t(entrants.length ? 'noneLine' : 'noplayLine')} tilted={entrants.length > 0} />); }
  const body = tie ? <TieResult winners={winners} rest={entrants.filter(entrant => !entrant.winner)} restLabel={label} label={entrant => game === 'tap-race' ? t2(entrant, result) : game === 'clap-beat' ? t('labelHits', { count: entrant.entry.value ?? 0, total: perfect }) : label(entrant)} />
    : <Picture result={result} label={label} title={title} perfect={perfect} state={state} playing={playing} />;
  // Count the Dots: the dots are counted first, then everyone comes in.
  if (answer.dotReveal && !combined) return <DotReveal pattern={answer.dotReveal.pattern} startedAt={answer.dotReveal.startedAt} offset={offset} easing={easing}
    around={counting => screenShell(cover.icon, withRound(stage, name || gameName(game)), tint, counting)}>{screen(body)}</DotReveal>;
  if (game === 'hangman' && answer.word) return screen(<><WordTiles word={answer.word} many={entrants.length > FEW.rows} />{body}</>, null);
  return screen(body);
}
const t2 = (entrant: Entrant, result: Result) => result.combined ? labelFor(result)(entrant) : translate('minigame-kit', 'tapsN', { count: entrant.entry.value ?? 0 });
/** The screen while something is still being counted: only the game's name. */
const screenShell = (icon: Parameters<typeof Icon>[0]['name'], name: string, tint: CSSProperties, children: ReactNode) => <section className="res" style={tint}><div className="res-board"><p className="res-name"><Icon name={icon} size={28} /><span>{name}</span></p><div style={at(64, 110, 1312, 650)}>{children}</div></div></section>;

/** Where the title stands and how big it is, from the boards. */
function titleLook(game: MinigameKey, count: number, combined: boolean): TitleLook | undefined {
  if (combined) return { top: 86, size: 78 };
  switch (game) {
    case 'red-or-black-roulette': return undefined;
    case 'match-the-angle': return { top: 84, size: count > FEW.angle ? 72 : 76, left: true };
    case 'tap-race': case 'speed-run': return { top: 86, size: 78 };
    case 'clap-beat': case 'bus': return count > FEW.rows ? { top: 84, size: 76 } : { top: 88, size: 80 };
    case 'draw-the-graph': return { top: 84, size: 70 };
    case 'heads-or-tails': return count > 8 ? { top: 84, size: 88 } : { top: 96, size: 96 };
    case 'majority': return count > 8 ? { top: 84, size: 84 } : { top: 96, size: 92 };
    case 'undercover': return count > 8 ? { top: 84, size: 84 } : { top: 88, size: 84 };
    case 'relay-drawing': return count > 2 ? { top: 84, size: 68 } : { top: 88, size: 72 };
    default: return { top: 84, size: 76 };
  }
}

function WordTiles({ word, many }: { word: string; many: boolean }) {
  const letters = [...word.toUpperCase()]; const size = Math.min(1, 1312 / (letters.length * 98)); const [width, height, font] = many ? [82, 93, 51] : [86, 98, 53];
  return <h2 className="res-tiles" aria-label={word.toUpperCase()} style={{ ...at(64, many ? 100 : 104, 1312, 110), gap: u(12 * size) }}>{letters.map((letter, index) => <span key={index} aria-hidden="true" className={`res-in${/[\p{L}\p{N}]/u.test(letter) ? '' : ' is-gap'}`} style={{ width: u(width * size), height: u(height * size), fontSize: u(font * size), ...when(Math.min(1, index * .06)) }}>{letter}</span>)}</h2>;
}

function Picture({ result, label, title, perfect, state, playing }: { result: Result; label: (entrant: Entrant) => string; title: string; perfect: number; state: RoomSnapshot; playing: boolean }) {
  const { game, settings, stage, answer, entrants, combined } = result; const values = entrants.flatMap(entrant => entrant.entry.value ?? []);
  const best = values.length ? (MINIGAMES[game].better === 'lower' ? Math.min(...values) : Math.max(...values)) : 0; const worst = Math.max(...values, best);
  const lanes = <LanesResult entrants={entrants} label={label} share={entrant => { const { value } = entrant.entry; if (value === null) return game === 'speed-run' ? progressOf(result, entrant.entry) * .92 : 0;
    if (MINIGAMES[game].better !== 'lower') return best > 0 ? value / best : 1; return game === 'speed-run' || game === 'reaction' || game === 'brick-rally' ? best / Math.max(1, value) : 1 - .7 * (value - best) / (worst - best || 1); }} />;
  if (combined) return lanes;
  const sideOf = (entrant: Entrant) => stage.minigame?.steps?.sides.find(side => entrant.person ? side.playerId === entrant.person.id : side.teamId === entrant.team?.id)?.view;
  const line = (spec: LineSpec) => entrants.every(entrant => spec.spot(entrant) !== null || spec.go) ? <LineResult entrants={entrants} spec={spec} /> : lanes;
  switch (game) {
    case 'reaction': { const sorted = [...values].sort((a, b) => a - b); const most = sorted[Math.max(0, Math.ceil(sorted.length * .8) - 1)] ?? 300; const kept = sorted.filter(value => value <= most * 2);
      return line({ go: true, target: 0, targetLabel: t('labelGo'), spot: entrant => entrant.entry.value, label, scale: { from: 0, to: Math.max(...kept, 1) * 1.24 } }); }
    case 'stop-clock': { const target = (settings as MinigameSettings<'stop-clock'>).targetMs; const reach = reachFor(values, target, 500);
      return line({ target, targetLabel: label({ ...entrants[0]!, entry: { ...entrants[0]!.entry, value: target } }), spot: entrant => entrant.entry.value, label, scale: { from: target - reach, to: target + reach } }); }
    case 'cut-the-line': { const target = stage.minigame?.cutTarget ?? 0; return line({ bar: true, target: target * 10, targetLabel: `${target}%`, spot: entrant => entrant.entry.cut ?? null, label, scale: { from: 0, to: 1000 } }); }
    case 'count-the-dots': { const target = answer.dotCount ?? answer.dotReveal?.pattern.length ?? 0; const guesses = entrants.flatMap(entrant => entrant.entry.dotGuess ?? []); return line({ target, targetLabel: String(target), spot: entrant => entrant.entry.dotGuess ?? null, label, scale: scaleFor(guesses, target, 0) }); }
    case 'tap-race': case 'speed-run': return lanes;
    case 'perfect-circle': return <WorksResult entrants={entrants} label={label} paper work={(entrant, size) => entrant.entry.stroke ? <CirclePicture stroke={entrant.entry.stroke} ideal={size > 120} /> : null} />;
    case 'brick-rally': return <WorksResult entrants={entrants} label={label} work={entrant => entrant.entry.value === null && !entrant.entry.bricks ? null : <BrickPicture field={entrant.entry.bricks} settings={settings as BrickSettings} />} />;
    case 'match-the-angle': return entrants.every(entrant => entrant.entry.angle !== undefined) && stage.minigame?.angleTarget !== undefined ? <AngleResult entrants={entrants} target={stage.minigame.angleTarget * 10} label={label} /> : lanes;
    case 'draw-the-graph': return answer.graph ? <GraphResult entrants={entrants} graph={answer.graph} sweep={playing ? 'playback' : 'once'} /> : lanes;
    case 'red-or-black-roulette': return <RouletteResult entrants={entrants} pocket={answer.roulette ?? 0} title={title} />;
    case 'relay-drawing': return <RelayResult entrants={entrants} stage={stage} sessionId={state.view.sessionId} animation={Boolean((settings as MinigameSettings<'relay-drawing'>).animation)} />;
    case 'lucky-doors': return <DoorsResult result={result} />;
    case 'clap-beat': return entrants.length <= FEW.rows ? <RowsResult entrants={entrants} label={label} steps={(entrant, scale) => { const size = Math.min(58, 58 * scale, 420 / perfect - 10); const { beats } = entrant.entry;
      return beats && <span style={{ display: 'flex', gap: u(Math.min(16, size * .28)) }}>{Array.from({ length: perfect }, (_, index) => <span key={index} className={`res-dot res-in${beats.includes(index) ? '' : ' is-missed'}`} style={{ width: u(size), height: u(size), ...when(.5 + index * .1) }} />)}</span>; }} />
      : <PilesResult list={pilesOf(entrants, (from, to, first) => <PileWord>{first && from === to ? t('labelHits', { count: to, total: perfect }) : rangeText(from, to)}</PileWord>)} />;
    case 'bus': return entrants.length <= FEW.rows ? <RowsResult entrants={entrants} label={label} steps={(entrant, scale) => { const view = BusViewSchema.safeParse(sideOf(entrant)); return view.success && <span style={{ display: 'flex', gap: u(16) }}>{view.data.right.map((right, index) => view.data.cards[index] && <PlayCard key={index} card={view.data.cards[index]} right={right} scale={scale} />)}</span>; }} />
      : <PilesResult list={pilesOf(entrants, (from, to, first) => <PileWord>{first && from === to ? t(to === 1 ? 'labelSip' : 'labelSips', { count: to }) : rangeText(from, to)}</PileWord>)} />;
    case 'hangman': {
      const gallows = (entrant: Entrant) => { const view = HangmanViewSchema.safeParse(sideOf(entrant)); const hanged = view.success ? view.data.hanged : entrant.entry.value === null; return { hanged, parts: view.success ? hangmanParts(view.data.wrong, view.data.lives) : entrant.entry.value ?? HANGMAN_PARTS }; };
      const word = (entrant: Entrant) => entrant.entry.value === null && !gallows(entrant).hanged ? t('labelNotFound') : label(entrant);
      if (entrants.length <= FEW.rows) return <WorksResult entrants={entrants} label={word} hangman work={entrant => <GallowsPicture {...gallows(entrant)} />} />;
      const picture = (pile: readonly Entrant[], hanged: boolean) => <span style={{ display: 'grid', placeItems: 'center', width: u(62), height: u(78) }}><GallowsPicture parts={gallows(pile[0]!).parts} hanged={hanged} /></span>; const solved = entrants.filter(entrant => entrant.entry.value !== null); const out = entrants.filter(entrant => entrant.entry.value === null);
      return <PilesResult top={250} list={[...pilesOf(solved, (from, to, _first, people) => <>{picture(people, false)}<PileWord>{rangeText(from, to)}</PileWord></>, out.length ? 5 : 6), ...(out.length ? [{ key: 'out', entrants: out, label: <>{picture(out, gallows(out[0]!).hanged)}<PileWord>{t(out.some(entrant => gallows(entrant).hanged) ? 'labelOut' : 'labelNotFound')}</PileWord></>, won: false, out: true }] : [])]} />; }
    case 'heads-or-tails': case 'majority': case 'undercover': return <Sides result={result} />;
    default: return lanes;
  }
}
const PileWord = ({ children }: { children: ReactNode }) => <b className="res-head" style={{ fontSize: f(34) }}>{children}</b>;
const rangeText = (from: number, to: number) => from === to ? String(from) : `${Math.min(from, to)}–${Math.max(from, to)}`;
/** Everyone with the same result together, best first. */
function pilesOf(entrants: readonly Entrant[], label: (from: number, to: number, first: boolean, people: readonly Entrant[]) => ReactNode, most = 6): Pile[] {
  const values = [...new Set(entrants.map(entrant => entrant.entry.value ?? 0))]; const earned = new Set(entrants.filter(entrant => entrant.milli).map(entrant => entrant.entry.value ?? 0));
  return pileRanges(values, value => earned.has(value), most).map((range, index) => { const inside = entrants.filter(entrant => (entrant.entry.value ?? 0) >= range.from && (entrant.entry.value ?? 0) <= range.to); return { key: `${range.from}`, entrants: inside, won: inside.some(entrant => entrant.winner), label: label(range.from, range.to, index === 0, inside) }; });
}

function Sides({ result }: { result: Result }) {
  const { game, answer, entrants } = result; const many = entrants.length > 8; const pick = (value: number) => entrants.filter(entrant => entrant.entry.value === value);
  if (game === 'heads-or-tails') { const coin = answer.coin ?? 'heads'; const sides = (['heads', 'tails'] as const).map((side, index) => ({ side, people: pick(index), won: coin === side }));
    // The side it landed on gets the wider half with many players.
    const boxes: [number, number, number, number][] = many ? sides[0]!.won ? [[64, 212, 540, 540], [936, 212, 440, 540]] : [[64, 212, 440, 540], [836, 212, 540, 540]] : [[64, 250, 440, 430], [936, 250, 440, 430]];
    const size = many ? 240 : 300; const x = many ? (boxes[0]![0] + boxes[0]![2] + boxes[1]![0]) / 2 - 120 : 570;
    return <><span className="res-coin" style={{ ...at(x, many ? 350 : 300, size, size), fontSize: u(size / 2), fontWeight: 800 }} aria-hidden="true">{translate('coin', coin).charAt(0).toLocaleUpperCase()}</span>
      {sides.map(({ side, people, won }, index) => <SidePanel key={side} box={boxes[index]!} kind={won ? 'won' : 'plain'} entrants={people} word={translate('coin', side)} size={many ? 42 : 44} headHeight={54} gap={34} crowd={won ? 76 : 72} crowded={many} />)}</>; }
  if (game === 'majority') { const sides = [pick(0), pick(1)] as const; const even = sides[0].length === sides[1].length; const first = sides[0].length > sides[1].length;
    const boxes: [number, number, number, number][] = even ? [[64, 240, 624, 400], [752, 240, 624, 400]] : many ? first ? [[64, 212, 744, 540], [840, 212, 536, 540]] : [[64, 212, 536, 540], [632, 212, 744, 540]] : first ? [[64, 240, 680, 460], [784, 240, 592, 460]] : [[64, 240, 592, 460], [696, 240, 680, 460]];
    return <>{sides.map((people, index) => { const won = !even && first === (index === 0); const icon = many || even ? even ? 96 : 92 : 120;
      return <SidePanel key={index} box={boxes[index]!} kind={won ? 'won' : 'plain'} entrants={people} crowd={won ? 88 : 72} crowded={many} headHeight={icon + 54} gap={34} head={<span style={{ color: won ? 'var(--ac)' : 'var(--m)' }} className="res-arrow"><i style={{ width: u(icon), height: u(icon) }}><Icon name={index ? 'arrow-right' : 'arrow-left'} size={icon} /></i></span>}
        word={even ? t(index ? 'labelRightSide' : 'labelLeftSide') : t(index ? 'labelWentRight' : 'labelWentLeft', { count: people.length })} size={many && !even ? 42 : 44} />; })}
      {even && <p className="res-sentence res-in" style={{ ...at(320, 680, 800, 50), fontSize: f(30), ...when(.9) }}>{t('majorityTieLine')}</p>}</>; }
  const reveal = answer.undercover; const roles = new Map(reveal?.roles.map(entry => [entry.playerId, entry.role])); const civil = entrants.filter(entrant => (roles.get(entrant.person?.id ?? '') ?? 'civilian') === 'civilian'); const others = entrants.filter(entrant => !civil.includes(entrant));
  const caught = reveal?.winner === 'civilians'; const only = others.length > 0 && others.every(entrant => roles.get(entrant.person?.id ?? '') === 'white'); const small = (text: string) => !many && <span style={{ color: 'var(--m)', fontSize: f(26), fontWeight: 600 }}>{text}</span>;
  return <><SidePanel box={many ? [64, 212, 860, 540] : [64, 230, 680, 470]} kind={caught ? 'won' : 'plain'} entrants={civil} crowd={76} crowded={many} head={small(t('labelEveryonesWord'))} word={reveal?.words[0] ?? ''} size={many ? 42 : 44} headHeight={many ? 54 : 86} />
    <SidePanel box={many ? [956, 212, 420, 540] : [784, 230, 592, 470]} kind={reveal?.winner && !caught ? 'won' : 'bad'} entrants={others} crowded={false} gap={34} head={small(only && reveal?.guess ? t('labelGuessed', { word: reveal.guess }) : t('labelWordOf'))} word={only ? t('labelNoWord') : reveal?.words[1] ?? ''} size={many ? 42 : 44}
      headHeight={many ? 54 : 86} largest={many ? 130 : 200} mask={size => <Mask size={size} />} /></>;
}
