import { useEffect, useMemo, useRef, useState } from 'react';
import './geo.css';
import { compassWord, geoBearing, GEO_REVEAL_END_S, GEO_STEP_START_S, geoCircle, geoDistanceKm, geoRevealTime, measurePin, type GeoAnswer, type GeoPoint, type GeoReveal, type GeoRevealAction, type MinigameSettings, type RoomSnapshot } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { Avatar } from '../../players/avatar.js';
import { Icon } from '../../presentation/icons.js';
import { GameMap, type MapApi, type MapCamera, type Padding } from '../../maps/game-map.js';
import { geoKm, geoPoints, playerPin } from './people.js';
import { useHostTurn, type TurnLink } from './host-turn.js';
import { mapTitle, MapTitle, RankPoints } from './reveal-title.js';
import { lastView } from '../../while-playing/map-camera.js';
import { useScreenBleed } from './screen-bleed.js';
import { useLanguage } from '../../i18n/language.js';
import { asGameLanguage } from '../../i18n/game-language.js';
import { COMPASS_KEYS } from './compass.js';
import { countQuestion, formatCount } from './count.js';
import { NumberLine } from './number-line.js';
import { cameraBetween, ease, eastOf, lateStartMs, revealFrame, stepEnd, turnStart } from './reveal-timeline.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Answer = Extract<NonNullable<Stage['reveal']>['answer'], { kind: 'minigame' }>;
interface Row { id: string; name: string; color: string; label: string; look: RoomSnapshot['players'][number]['look']; pin: GeoPoint | null; to: GeoPoint | null; inside: boolean; tenths: number | null; points: string; late?: boolean; said?: number | undefined }
/** A team in a team round's ranks (board 09): its result, its best member (best pin counts) and its points. */
interface TeamRow { id: string; name: string; color: string; tenths: number | null; best: Row | null; points: string; inside: boolean }
/** The most rows the ranked list shows; past it, eight and “and N more” (page 48, board 06). */
const RANK_ROWS = 9;

const STEPS = [1, 2, 3] as const;
/** How long the map takes from where it was during the question to the reveal's own place. */
const SETTLE_S = 1.6;
const between = (from: Padding, to: Padding, k: number): Padding => { const at = (side: keyof Padding) => Math.round(from[side] + (to[side] - from[side]) * k); return { top: at('top'), right: at('right'), bottom: at('bottom'), left: at('left') }; };
const WHOLE_FLAT = { lat: 15, lon: 10 };
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * The shared screen's reveal (board GG, first and third rows; GEO “2 the reveal”): everyone's pins on the globe, then
 * the flag or the gold area with flight paths along great circles, then a flight in to the closest three with their
 * tags, the 300 and 1,000 km rings and the ranked list. The host moves the three steps (or Replays); every screen
 * plays the same time from the room's step and its start, so they stay together. Reduced motion shows each step's end.
 */
export function GeoScreenReveal({ state, stage, answer, offset, onAction, disabled, link }: {
  state: RoomSnapshot; stage: Stage; answer: Answer; offset: number; onAction?: ((action: GeoRevealAction) => void) | undefined; disabled: boolean; link?: TurnLink | undefined;
}) {
  const g = useTexts('where-in-the-world');
  const target = answer.geoAnswer as GeoAnswer | undefined;
  const settings = (stage.minigame?.settings ?? {}) as Partial<MinigameSettings<'where-in-the-world'>>;
  const insideCounts = settings.inside !== false;
  const isArea = Boolean(target && target.kind !== 'spot' && insideCounts);
  const halve = stage.minigame?.scoring?.kind === 'halve' ? stage.minigame.scoring.distance : null;
  // Which way? (board 07): every arrow from city A against the real one. Where & how many (board 32): the number too.
  const language = asGameLanguage(useLanguage()) ?? 'en';
  const compassFrom = settings.play === 'compass' && settings.start ? { at: settings.start.at, name: settings.start.names?.[language] ?? settings.start.name } : null;
  const countView = settings.count && stage.minigame?.geoCount ? countQuestion(settings.count, stage.minigame.geoCount.question, target?.names?.[language] ?? target?.name ?? '', language) : null;
  const number = settings.count && answer.geoNumber && stage.minigame?.geoCount ? { value: answer.geoNumber.value, source: answer.geoNumber.source, scale: stage.minigame.geoCount.scale, ask: settings.count.ask,
    text: formatCount(answer.geoNumber.value, stage.minigame.geoCount.scale, settings.count.ask, language) } : null;

  const rows = useMemo<Row[]>(() => {
    const points = new Map<string, bigint>();
    for (const award of stage.reveal?.awards ?? []) points.set(award.playerId, (points.get(award.playerId) ?? 0n) + BigInt(award.amountMilli));
    return answer.entries.filter(entry => entry.playerId).map(entry => {
      const person = playerPin(state, entry.playerId);
      const measured = entry.pin && target ? measurePin(target, entry.pin, insideCounts) : null;
      return { id: entry.playerId!, name: person.name, color: person.color, label: person.label, look: person.look, pin: entry.pin ?? null, to: measured?.to ?? null,
        inside: Boolean(measured?.inside), tenths: entry.pin ? entry.value : null, points: geoPoints(points.get(entry.playerId!) ?? 0n), said: entry.geo?.number };
    }).sort((a, b) => (a.tenths ?? Infinity) - (b.tenths ?? Infinity) || a.name.localeCompare(b.name));
  }, [answer.entries, stage.reveal?.awards, state.players, target, insideCounts]);
  // Everyone else in the room at the bottom (board 04): no pin (0 points, no line), then who joined too late for this place.
  const lateIds = new Set(stage.minigame?.geoLate ?? []);
  const listed = useMemo<Row[]>(() => {
    const seen = new Set(rows.map(row => row.id));
    const rest = state.players.filter(player => !seen.has(player.id)).map(player => { const person = playerPin(state, player.id);
      return { id: player.id, name: person.name, color: person.color, label: person.label, look: person.look, pin: null, to: null, inside: false, tenths: null, points: '0', late: lateIds.has(player.id) }; })
      .sort((a, b) => Number(a.late) - Number(b.late));
    return [...rows, ...rest];
  }, [rows, state.players, stage.minigame?.geoLate?.join()]);
  // A team round (board 09): the teams ranked. Best pin counts: the team's best pin big with its line, the rest small.
  const teamList = stage.teams && !stage.teams.forming ? stage.teams.teams.filter(team => team.teamId) : null;
  const teamRule = stage.minigame?.teamResult ?? 'best';
  const teamRows = useMemo<TeamRow[] | null>(() => {
    if (!teamList) return null;
    const points = new Map((stage.reveal?.teamAwards ?? []).map(award => [award.teamId, BigInt(award.amountMilli)]));
    return teamList.map(team => {
      const entry = answer.entries.find(row => !row.playerId && row.teamId === team.teamId);
      const members = rows.filter(row => team.memberIds.includes(row.id) && row.tenths !== null);
      return { id: team.teamId!, name: team.name, color: team.color, tenths: entry?.value ?? members[0]?.tenths ?? null, best: members[0] ?? null,
        points: geoPoints(points.get(team.teamId!) ?? 0n), inside: Boolean(members[0]?.inside && teamRule === 'best') };
    }).sort((a, b) => (a.tenths ?? Infinity) - (b.tenths ?? Infinity) || a.name.localeCompare(b.name));
  }, [teamList?.map(team => team.teamId).join(), answer.entries, rows, stage.reveal?.teamAwards, teamRule]);
  const bestIds = teamRows && teamRule === 'best' ? new Set(teamRows.flatMap(team => team.best ? [team.best.id] : [])) : null;
  const pinned = rows.filter((row): row is Row & { pin: GeoPoint; to: GeoPoint } => Boolean(row.pin && row.to));
  // The closest three with tags (in teams: the teams' best pins).
  const tagged = bestIds ? pinned.filter(row => bestIds.has(row.id)).slice(0, 3) : pinned.slice(0, 3);

  // The reveal's clock: the room's step and when it started, played on this screen's own frames.
  // (The server always sends it to shared screens once revealed; an older room plays from when this screen saw it.)
  const [seen] = useState(() => new Date(Date.now() + offset).toISOString());
  const reveal: GeoReveal = stage.geoReveal ?? { step: 1, since: seen };
  // The author's reveal (page 46, board 03): its speed, and which of pins dropping in, lines and the fly-in it plays.
  const shown = settings.reveal ?? {};
  const pace = shown.speed === 'slow' ? 0.7 : shown.speed === 'fast' ? 1.5 : 1;
  const stepStop = reveal.through ? GEO_REVEAL_END_S : stepEnd(reveal.step);
  // The step this screen came in on waits for its map (null: not there yet); the host's later steps find the map ready.
  const [cameIn] = useState(reveal.since); const [late, setLate] = useState<number | null>(null);
  const wait = reveal.since === cameIn ? late : 0;
  const timeAt = () => { if (reducedMotion()) return stepStop; if (wait === null) return GEO_STEP_START_S[reveal.step];
    const now = Date.now() + offset - wait;
    return pace === 1 ? geoRevealTime(reveal, now) : Math.min(stepStop, GEO_STEP_START_S[reveal.step] + Math.max(0, now - Date.parse(reveal.since)) / 1000 * pace); };
  const [time, setTime] = useState(timeAt);
  useEffect(() => {
    let frame = 0;
    const tick = () => { const now = timeAt(); setTime(now); if (now < (reveal.through ? GEO_REVEAL_END_S : stepEnd(reveal.step))) frame = requestAnimationFrame(tick); };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [reveal.step, reveal.since, reveal.through, offset, wait]);
  const frame = revealFrame(time, pinned);
  const base = { ...frame, drops: shown.pins === false ? frame.drops.map(() => 1) : frame.drops, fly: shown.fly === false ? 0 : frame.fly };
  // Fog of war (page 44, board 30): step 1 is the fog lifting from the answer outward; a pin pops in as it reaches it,
  // so the closest come first. From step 2 the full map shows, as in every reveal.
  // (The host's step decides, not the frame's: step 1 holds at its end, where the frame already counts as step 2.)
  const fogged = settings.map?.see === 'fog' && (reveal.through ? base.step === 1 : reveal.step === 1) && Boolean(target);
  const farthest = Math.max(1000, ...pinned.map(row => target ? geoDistanceKm(row.pin, target.at) : 0));
  // How far the fog has cleared (fully clear, km from the answer): past the farthest pin by the end of the step.
  const reachKm = fogged ? 250 + Math.min(1, Math.max(0, (time - GEO_STEP_START_S[1]) / (stepEnd(1) - 0.6))) * (farthest + 200) : 0;
  // The hole's soft edge reaches further than its clear middle (fog.tsx: clear to 55 % of the radius).
  const fogKm = reachKm / 0.55;
  const reached = (row: { pin: GeoPoint }) => !fogged || !target || geoDistanceKm(row.pin, target.at) <= reachKm;
  const view = fogged ? { ...base, drops: pinned.map(row => reached(row) ? 1 : 0) } : base;
  // The host's step is the one shown pressed (a held step ends where the next begins); Replay moves through all three.
  const shownStep = reveal.through ? view.step : reveal.step;

  // The camera: turn from over the pins to the answer, then fly in to the closest three (and the area).
  const api = useRef<MapApi | null>(null); const [ready, setReady] = useState(false);
  // The map fills the whole screen behind the head (board GG: the globe is sized and placed against the full screen),
  // its centre kept left of where the ranked list comes and a little low.
  const { card, bleed, box } = useScreenBleed();
  // The host may turn the globe with the mouse; the shared screens follow until the next step.
  const hand = useHostTurn({ host: state.role === 'host', stageRunId: stage.id, since: reveal.since, link, api, ready, height: box.height });
  // Board GG: the globe about 0.37–0.39 of the screen high; the flat map the whole world across the screen.
  const flat = settings.view === 'flat';
  const world = flat ? Math.log2(Math.max(1, box.width) / 512) : Math.log2(Math.max(1, 0.395 * Math.max(1, box.height) * 2 * Math.PI / 512));
  const ownPadding = flat ? { top: 0, right: 0, bottom: 0, left: 0 } : { top: Math.round(box.height * 0.086), right: Math.round(box.width * 0.194), bottom: 0, left: 0 };
  // It begins where the map of the question was (page 60: nothing jumps) and settles into the reveal's own place.
  const [before] = useState(() => { const seen = lastView(stage.id); return seen && seen.flat === (settings.view === 'flat') ? seen : null; });
  const settled = !before || reveal.since !== cameIn || reveal.step !== 1 ? 1 : ease((time - GEO_STEP_START_S[1]) / SETTLE_S);
  const viewPadding = settled < 1 ? between(before!.padding, ownPadding, settled) : ownPadding;
  // Where step 1 starts: also the map's first camera, so a screen that is still drawing shows the right globe at once.
  // (The flat map does not turn: steps 1 and 2 show the whole world, board GG “flat map · 2”.)
  const start = target ? { center: flat ? WHOLE_FLAT : eastOf(turnStart(target.at, pinned.map(row => row.pin)), -20), zoom: world } : null;
  const cameras = useMemo(() => {
    if (!ready || !api.current || !target || !box.height) return null;
    const corners = isArea && target.kind !== 'spot' ? outlineCorners(target.outline) : [];
    // The fly-in frames the answer with its 1,000 km ring and those of the closest three near enough to share the view
    // (a pin across the globe cannot: it stays out, as in the board's Joris at 1,719 km).
    const near = pinned.slice(0, 3).filter(row => geoDistanceKm(row.pin, target.at) < 4000).map(row => row.pin);
    const ring = isArea ? [] : geoCircle(target.at, 1100, 8).map(([lon, lat]) => ({ lat: lat!, lon: lon! }));
    const close: MapCamera = api.current.cameraFor([target.at, ...corners, ...ring, ...near],
      // (the map's own view padding is added to these, so it is taken off again)
      { top: Math.max(0, Math.round(box.height * 0.3) - ownPadding.top), right: Math.max(0, Math.min(380, Math.round(box.width * 0.3)) - ownPadding.right),
        bottom: Math.round(box.height * 0.14), left: Math.round(box.width * 0.06) }, isArea ? 11 : 8)
      ?? { center: target.at, zoom: world + 2 };
    const over = turnStart(target.at, pinned.map(row => row.pin));
    const whole = (center: GeoPoint) => ({ center, zoom: world });
    return flat ? { from: start!, past: start!, answer: start!, close } : { from: start!, past: whole(eastOf(over, 20)), answer: whole(target.at), close };
  }, [ready, box.width, box.height, target, isArea, pinned.map(row => row.id).join()]);
  useEffect(() => {
    if (!api.current || !cameras || hand.held()) return;
    const go = (camera: MapCamera) => api.current!.jumpTo(settled < 1 ? cameraBetween(before!, camera, settled) : camera);
    if (fogged) { go(cameras.answer); return; }
    go(view.fly > 0 ? cameraBetween(cameras.answer, cameras.close, view.fly)
      : view.turn > 0 ? cameraBetween(cameras.past, cameras.answer, view.turn) : cameraBetween(cameras.from, cameras.past, view.drift));
  }, [cameras, view.fly, view.turn, view.drift, fogged, reveal.since, settled]);

  if (!target) return null;
  const distance = (row: Row) => row.tenths === null ? g('noPin') : row.inside ? g('inside') : g(isArea ? 'kmOutside' : 'kmOff', { distance: geoKm(row.tenths) });
  const tagDistance = (row: Row) => row.inside ? g('inside') : geoKm(row.tenths ?? 0);
  const insideCount = rows.filter(row => row.inside).length;
  const host = state.role === 'host' && onAction;
  const answerName = `${target.name ?? g('theAnswer')}${number ? ` · ${number.text}` : ''}`;
  const answerWords = `${compassFrom ? g('compassWas', { km: Math.round(geoDistanceKm(compassFrom.at, target.at)).toLocaleString('en-US'), direction: g(COMPASS_KEYS[compassWord(geoBearing(compassFrom.at, target.at))]), from: compassFrom.name }) : number ? g('countSub')
    : g(target.kind === 'spot' || !insideCounts ? 'wasAnswer' : target.kind === 'city' ? 'cityWasAnswer' : target.kind === 'region' ? 'regionWasAnswer' : 'countryWasAnswer')}${stage.minigame?.geoBy ? ` · ${g('photoBy', { name: playerPin(state, stage.minigame.geoBy).name })}` : ''}`;
  // Once the ranks are in, the title says who was closest and the answer goes under it (page 60).
  const ranked = view.ranks.opacity > 0 && !fogged ? mapTitle(teamRows ? teamRows.map(team => ({ name: team.name, rank: team.tenths })) : rows.map(row => ({ name: row.name, rank: number ? row.points : row.tenths })), !number && (teamRows ?? rows)[0]?.tenths === 0) : null;
  // Top right (boards 04, 06, 09): which place this is, how many played, or how a team's result counts.
  const placeOf = stage.minigame?.geoPlace && stage.minigame.geoPlace.count > 1 ? stage.minigame.geoPlace : null;
  const chip = teamRows ? g(teamRule === 'best' ? 'teamsBest' : 'teamsAverage') : placeOf ? g('placeNofM', { n: placeOf.index + 1, count: placeOf.count })
    : listed.length > RANK_ROWS ? g('playersCount', { count: listed.length }) : null;
  return <section ref={card} className="results-card mg-results-board geo-reveal" aria-label={g('screenMapLabel')} {...hand.take}>
    <GameMap view={settings.view ?? 'globe'} label={g('screenMapLabel')} interactive={hand.interactive} names={false} pinSize={[28, 40]} style={bleed} viewPadding={viewPadding}
      initial={(settled < 1 ? before : null) ?? start ?? { center: target.at, zoom: world }} cluster={bestIds ? false : { open: pinned[0]?.id ?? null }} onReady={map => { api.current = map; setReady(true); setLate(before => before ?? lateStartMs(cameIn, Date.now() + offset)); }}
      fog={fogged ? { clears: [], km: 0, from: { at: target.at, km: fogKm }, onGlobe: settings.map?.fogLines !== false } : null}
      pins={pinned.map((row, index) => ({ id: row.id, at: row.pin, color: row.color, label: row.label, drop: view.drops[index] ?? 1, ...(bestIds ? { scale: bestIds.has(row.id) ? 1.3 : 0.62 } : {}) }))}
      flag={!isArea && (view.answer > 0 || fogged) ? { at: target.at, scale: fogged ? 1 : view.answer } : null}
      area={isArea && view.answer > 0 && target.kind !== 'spot' ? target.outline : null}
      rings={!isArea && view.labels > 0 ? { center: target.at, opacity: view.labels } : null}
      paths={compassFrom ? [...pinned.map((row, index) => ({ id: row.id, from: compassFrom.at, to: row.pin, color: row.color, progress: view.paths[index]?.progress ?? 0, opacity: view.paths[index]?.opacity ?? 0, arrow: true, width: 2.5 })),
        ...(view.answer > 0 ? [{ id: 'real', from: compassFrom.at, to: target.at, color: '#FFC53D', progress: view.answer, opacity: 1, arrow: true, width: 6 }] : [])]
        : shown.lines === false ? [] : pinned.flatMap((row, index) => row.inside || (bestIds && !bestIds.has(row.id)) ? [] : [{ id: row.id, from: row.pin, to: row.to, color: row.color, progress: view.paths[index]?.progress ?? 0, opacity: view.paths[index]?.opacity ?? 0 }])}
      tags={view.labels > 0 ? [...(compassFrom ? [{ id: 'from', at: compassFrom.at, text: compassFrom.name, opacity: 1 }] : []), { id: 'answer', at: target.at, text: target.name ?? g('theAnswer'), opacity: view.labels },
        ...tagged.map(row => ({ id: row.id, at: row.pin, text: `${row.name} · ${tagDistance(row)}`, points: row.points, opacity: view.labels }))] : []} />
      {fogged && <div className="geo-reveal-title is-fog"><strong>{g('fogLifts')}</strong><span>{g('fogLiftsSub')}</span></div>}
      {fogged && <ol className="geo-ranks" aria-live="polite">
        {pinned.filter(reached).map((row, index) => <li key={row.id} className={index === 0 ? 'is-first' : undefined}>
          <span className="geo-rank-number">{index + 1}</span><Avatar look={row.look} size={30} />
          <span className="geo-rank-who"><strong>{row.name}</strong><span>{distance(row)}</span></span>
          <RankPoints text={row.points} /></li>)}
        {pinned.some(row => !reached(row)) && <li><span className="geo-rank-number">{pinned.filter(reached).length + 1}</span><span className="geo-rank-fog" aria-hidden="true">…</span>
          <span className="geo-rank-who"><strong>…</strong><span>{g('stillInFog')}</span></span></li>}
      </ol>}
      <div className={`geo-reveal-title${ranked ? ' is-stacked is-ranked' : ''}`} style={{ opacity: view.answer > 0 && !fogged ? 1 : 0 }}>
        {/* Street view (page 45): the street stays as a small picture next to the answer. */}
        {(stage.minigame?.settings as { clue?: string } | undefined)?.clue === 'street' && stage.media?.kind === 'image' && <img className="geo-reveal-still" src={stage.media.url} alt="" />}
        {ranked && <MapTitle text={ranked} />}
        {ranked ? <span>{answerName}{compassFrom || number ? ' · ' : ' '}{answerWords}</span> : <><strong>{answerName}</strong><span>{answerWords}</span></>}
      </div>
      {chip && <p className="geo-reveal-chip" style={{ opacity: view.answer > 0 && !fogged ? 1 : 0 }}>{chip}</p>}
      <ol className="geo-ranks" hidden={fogged} style={{ opacity: view.ranks.opacity, transform: `translateX(${view.ranks.shift}px)` }} aria-hidden={view.ranks.opacity === 0}>
        {teamRows ? cap(teamRows).shown.map((team, index) => <li key={team.id} className={index === 0 && team.tenths !== null ? 'is-first' : undefined}>
          <span className="geo-rank-number">{team.tenths === null ? '–' : index + 1}</span>
          <span className="geo-rank-team" style={{ background: team.color }} aria-hidden="true">{[...team.name][0]?.toLocaleUpperCase()}</span>
          <span className="geo-rank-who"><strong>{team.name}</strong><span>{team.tenths === null ? g('noPin') : teamRule === 'best' && team.best ? `${team.best.name} · ${tagDistance(team.best)}` : g('teamAverage', { distance: geoKm(team.tenths) })}</span></span>
          <RankPoints text={team.points} />
        </li>) : cap(listed).shown.map((row, index) => <li key={row.id} className={`${index === 0 && row.tenths !== null ? 'is-first' : ''}${row.tenths === null ? ' is-none' : ''}`.trim() || undefined}>
          <span className="geo-rank-number">{row.tenths === null ? '–' : index + 1}</span>
          <Avatar look={row.look} size={30} />
          <span className="geo-rank-who"><strong>{row.name}</strong><span>{row.late ? g('joinedJustNow') : number && row.said !== undefined ? `${distance(row)} · ${g('said', { number: formatCount(row.said, number.scale, number.ask) })}` : distance(row)}</span></span>
          <RankPoints text={row.points} />
        </li>)}
        {(teamRows ? cap(teamRows).more : cap(listed).more) > 0 && <li className="geo-rank-more">{g('rankMore', { count: teamRows ? cap(teamRows).more : cap(listed).more })}</li>}
      </ol>
      {number && countView && <NumberLine view={number} rows={pinned.length ? rows : []} question={countView} />}
      <div className="geo-reveal-foot">
        <div className="geo-steps" role="group" aria-label={g('revealSteps')}>
          {STEPS.map(step => {
            const content = <><span className="geo-step-number" aria-hidden="true">{step}</span>{g(step === 1 ? 'stepPins' : step === 2 ? 'stepAnswer' : 'stepClosest')}</>;
            return host ? <button key={step} type="button" className="geo-step" aria-pressed={shownStep === step} disabled={disabled} onClick={() => onAction(String(step) as GeoRevealAction)}>{content}</button>
              : <span key={step} className="geo-step" aria-current={shownStep === step ? 'step' : undefined}>{content}</span>;
          })}
          {host && <button type="button" className="geo-step" disabled={disabled} onClick={() => onAction('replay')}><Icon name="rotate-ccw" />{g('replay')}</button>}
        </div>
        {isArea && halve !== null && view.labels > 0 && <p className="geo-area-chip" style={{ opacity: view.labels }}><span aria-hidden="true" />{g('areaChip', { count: insideCount, distance: geoKm(halve * 10) })}</p>}
      </div>
  </section>;
}

/** The ranks shown: all of them up to RANK_ROWS, otherwise the first eight and how many more. */
function cap<T>(list: T[]): { shown: T[]; more: number } {
  return list.length > RANK_ROWS ? { shown: list.slice(0, RANK_ROWS - 1), more: list.length - (RANK_ROWS - 1) } : { shown: list, more: 0 };
}

/** Two corners of an outline's box, so the camera keeps the whole area in view. */
function outlineCorners(outline: Extract<GeoAnswer, { outline: unknown }>['outline']): GeoPoint[] {
  const rings = outline.type === 'Polygon' ? outline.coordinates : outline.coordinates.flat();
  let south = 90, north = -90, west = 180, east = -180;
  for (const ring of rings) for (const [lon, lat] of ring) { south = Math.min(south, lat!); north = Math.max(north, lat!); west = Math.min(west, lon!); east = Math.max(east, lon!); }
  return east - west > 180 ? [] : [{ lat: south, lon: west }, { lat: north, lon: east }];
}
