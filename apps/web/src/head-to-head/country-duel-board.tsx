import { useEffect, useMemo, useRef, useState } from 'react';
import { COUNTRIES, type GeoPoint, type HeadToHeadMove, type HeadToHeadView, type PlayerLook } from '@party/contracts';
import { useTexts } from '../i18n/texts.js';
import { useLanguage } from '../i18n/language.js';
import { asGameLanguage } from '../i18n/game-language.js';
import { Avatar } from '../players/avatar.js';
import { Icon } from '../presentation/icons.js';
import { GameMap, type MapApi } from '../maps/game-map.js';
import type { MapMark, MapPin } from '../maps/types.js';
import { TERRITORY_GOLD, useShapes } from '../territory/territory-map.js';
import { formatAmount, fromSlider, inLanguage, nameOf, sliderRange, toSlider, type BattleValue } from '../territory/territory-words.js';
import '../territory/territory.css';
import './country-duel.css';

type Board = Extract<HeadToHeadView['board'], { game: 'country-duel' }>;
type Last = NonNullable<Board['last']>;
const SEAT_COLOURS = ['#f59e0b', '#22c55e'] as const;
const clock = (ms: number) => { const seconds = Math.ceil(ms / 1000); return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`; };
const labelOf = (code: string): GeoPoint => COUNTRIES.find(country => country.code === code)?.label ?? { lat: 0, lon: 0 };

/** Counts down from the board's own milliseconds, from when this phone got it. */
function useLeft(ms: number, key: string) {
  const [left, setLeft] = useState(ms);
  useEffect(() => {
    const start = Date.now(); setLeft(ms);
    if (ms <= 0) return;
    const timer = setInterval(() => { const next = Math.max(0, ms - (Date.now() - start)); setLeft(next); if (!next) clearInterval(timer); }, 250);
    return () => clearInterval(timer);
  }, [ms, key]);
  return left;
}

/**
 * The country duel (page 49, boards 23–24): the country on a map, the question with its time, and the answer: a choice
 * to tap, a slider for a number, or a pin on the map; Lock in sends it. Once both answered (or time is up) the answer shows
 * for a few seconds with both answers and who won the point, then the next question opens. When time runs out, the phone
 * claims it, so the duel never waits for a player who is gone.
 */
export function CountryDuelBoard({ view, board, names, canMove, onMove, looks }: { view: HeadToHeadView; board: Board; names: [string, string]; canMove: boolean; onMove: (move: HeadToHeadMove) => void;
  looks?: [PlayerLook | undefined, PlayerLook | undefined] | undefined }) {
  const t = useTexts('country-duel'); const language = asGameLanguage(useLanguage()) ?? 'en';
  const me = view.seat; const shapes = useShapes();
  const opensIn = useLeft(board.opensInMs, `${board.number}:open`);
  const left = useLeft(board.leftMs, `${board.number}:left`);
  const showingLast = Boolean(board.last && (opensIn > 0 || view.outcome || !board.question));
  const question = board.question;
  const [choice, setChoice] = useState<number | null>(null); const [number, setNumber] = useState<number | null>(null); const [pin, setPin] = useState<GeoPoint | null>(null);
  useEffect(() => { setChoice(null); setNumber(null); setPin(null); }, [board.number]);
  const mine = me === null ? null : board.yourValue;
  const locked = Boolean(mine);
  // Time up: either player's phone claims it (once per question), so a duel never waits for someone who left.
  const claimed = useRef(0);
  useEffect(() => {
    if (me === null || view.outcome || showingLast || !question || left > 0 || claimed.current === board.number) return;
    claimed.current = board.number; onMove({ game: 'country-duel', timeout: true, question: board.number });
  }, [left, me, view.outcome, showingLast, question, board.number, onMove]);

  const current: BattleValue | null = !question ? null : question.kind === 'choice' ? (choice === null ? null : { choice }) : question.kind === 'number' ? (number === null ? null : { number }) : pin ? { at: pin } : null;
  const outline = shapes?.find(shape => shape.code === board.country)?.outline;
  const marks: MapMark[] = useMemo(() => outline ? [{ id: `duel:${board.country}`, outline, color: TERRITORY_GOLD, fill: 0.28, line: 2.5 }] : [], [outline, board.country]);
  const last = showingLast ? board.last : null;
  const pins: MapPin[] = last && last.question.kind === 'pin' ? [
    ...([0, 1] as const).flatMap(seat => { const value = last.values[seat]; return value && 'at' in value ? [{ id: `seat:${seat}`, at: value.at, color: SEAT_COLOURS[seat], label: initial(names[seat]) }] : []; }),
    ...('at' in last.answer ? [{ id: 'answer', at: last.answer.at, color: TERRITORY_GOLD, label: '★' }] : []),
  ] : pin && me !== null ? [{ id: 'own', at: pin, color: SEAT_COLOURS[me], label: initial(names[me]), own: true }] : mine && 'at' in mine && me !== null ? [{ id: 'own', at: mine.at, color: SEAT_COLOURS[me], label: initial(names[me]), own: true }] : [];
  const api = useRef<MapApi | null>(null);
  // The whole country in view between the question on top and the answer below (its largest part: France without its islands far away).
  const fit = (target: MapApi) => {
    const main = !outline ? null : outline.type === 'Polygon' ? outline.coordinates[0]! : outline.coordinates.map(polygon => polygon[0]!).reduce((a, b) => b.length > a.length ? b : a);
    const points = main ? main.map(([lon, lat]) => ({ lat: lat!, lon: lon! })) : [labelOf(board.country)];
    const camera = target.cameraFor(points, { top: 170, right: 40, bottom: 260, left: 40 }, 6); if (camera) target.jumpTo(camera);
  };
  useEffect(() => { if (api.current) fit(api.current); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [board.country, outline]);
  const pinning = Boolean(question && question.kind === 'pin' && !showingLast && me !== null && !locked && canMove);
  const score = me === null ? t('score', { first: names[0], a: board.wins[0], second: names[1], b: board.wins[1], target: board.firstTo })
    : t('score', { first: t('you'), a: board.wins[me], second: names[me === 0 ? 1 : 0], b: board.wins[me === 0 ? 1 : 0], target: board.firstTo });
  const rule = !question ? '' : question.kind === 'choice' ? t('ruleChoice') : question.kind === 'number' ? t('ruleNumber') : t('rulePin');

  return <div className="cd-board">
    <GameMap view="flat" label={t('mapLabel', { country: nameOf(board.country, language) })} className="cd-map" marks={marks} pins={pins} cluster={false} names={false}
      interactive {...(pinning ? { onTap: (at: GeoPoint) => setPin(at) } : {})}
      initial={{ center: labelOf(board.country), zoom: 4 }} onReady={next => { api.current = next; fit(next); }} />
    <div className="cd-top">
      <span className="cd-icon" aria-hidden="true"><Icon name="swords" /></span>
      <span className="cd-top-text"><strong>{last ? inLanguage(last.question.text, language) : question ? inLanguage(question.text, language) : nameOf(board.country, language)}</strong><small>{score}</small></span>
      {!showingLast && question && !view.outcome && <b role="timer">{clock(left)}</b>}
    </div>
    {!showingLast && question && !view.outcome && <p className="cd-pill"><Icon name={question.kind === 'pin' ? 'hand' : 'target'} />{question.kind === 'pin' && me !== null && !locked ? t('tapMap') : rule}</p>}
    <div className="cd-bottom">
      {last ? <LastCard last={last} names={names} me={me} opensIn={view.outcome ? 0 : opensIn} language={language} />
        : question && !view.outcome && <div className="terr-sheet terr-question cd-question">
          {question.kind === 'choice' && question.choices && <ul className="terr-options">{question.choices.map((text, index) =>
            <li key={index}><button type="button" aria-pressed={(mine && 'choice' in mine ? mine.choice : choice) === index} disabled={me === null || locked || !canMove} onClick={() => setChoice(index)}>
              <span className="terr-letter-key">{String.fromCharCode(65 + index)}</span><span><strong>{inLanguage(text, language)}</strong></span></button></li>)}</ul>}
          {question.kind === 'number' && me !== null && (question.unit === 'own'
            ? <input className="terr-number-input" type="number" inputMode="numeric" min={0} value={number ?? ''} disabled={locked} aria-label={t('yourNumber')} onChange={event => { const value = Number(event.target.value); if (Number.isFinite(value) && value >= 0) setNumber(value); }} />
            : <div className="terr-slider"><output>{(mine && 'number' in mine ? mine.number : number) === null ? '—' : formatAmount((mine && 'number' in mine ? mine.number : number)!, question.unit, language)}</output>
              <input type="range" min={0} max={1000} step={1} value={Math.round(toSlider(number ?? fromSlider(0.5, question.unit), question.unit) * 1000)} disabled={locked} aria-label={t('yourNumber')}
                onChange={event => setNumber(fromSlider(Number(event.target.value) / 1000, question.unit))} />
              <span className="terr-ticks"><span>{formatAmount(sliderRange(question.unit).min, question.unit, language)}</span><span>{formatAmount(sliderRange(question.unit).max, question.unit, language)}</span></span></div>)}
          {me === null && <p className="cd-note" role="status">{board.answered.map((done, seat) => t(done ? 'answered' : 'thinking', { name: names[seat as 0 | 1] })).join(' · ')}</p>}
        </div>}
      {me !== null && !last && question && !view.outcome && (locked
        // Locked in (step 10.9): your answer stays above, and who is still answering, with their face.
        ? <p className="terr-take is-quiet cd-waiting" role="status">{looks?.[me === 0 ? 1 : 0] ? <Avatar look={looks[me === 0 ? 1 : 0]!} size={30} /> : <Icon name="lock" />}{t('waitingFor', { name: names[me === 0 ? 1 : 0] })}</p>
        : <button type="button" className="terr-take is-accent" disabled={!current || !canMove} onClick={() => current && onMove({ game: 'country-duel', value: current })}><Icon name="lock" />{t('lockIn')}</button>)}
    </div>
  </div>;
}
const initial = (name: string) => name.trim()[0]?.toLocaleUpperCase() ?? '?';

/** A decided question (board 24): who won the point, both answers and how far off, the right answer; the next question's countdown. */
function LastCard({ last, names, me, opensIn, language }: { last: Last; names: [string, string]; me: 0 | 1 | null; opensIn: number; language: 'en' | 'nl' | 'de' | 'ro' }) {
  const t = useTexts('country-duel');
  const text = (value: Last['values'][number], seat: 0 | 1) => {
    if (!value) return t('noAnswer');
    if ('choice' in value) return last.question.choices?.[value.choice] ? inLanguage(last.question.choices[value.choice]!, language) : '?';
    if ('number' in value) return formatAmount(value.number, last.question.unit, language);
    return t('km', { count: Math.round(last.misses[seat] ?? 0).toLocaleString(language === 'en' ? 'en-GB' : language) });
  };
  const answer = 'choice' in last.answer ? (last.question.choices?.[last.answer.choice] ? inLanguage(last.question.choices[last.answer.choice]!, language) : '') : 'number' in last.answer ? formatAmount(last.answer.number, last.question.unit, language) : null;
  const heading = last.winner === null ? t('level') : last.winner === me ? t('youPoint') : t('pointTo', { name: names[last.winner] });
  return <div className="terr-sheet cd-last" role="status">
    <h2>{heading}</h2>
    {last.question.kind === 'pin' && last.values[0] && last.values[1] ? <p>{t('against', { a: text(last.values[0], 0), b: text(last.values[1], 1) })}</p> : answer && <p>{t('answerWas', { answer })}</p>}
    <ul className="terr-answers">{([0, 1] as const).map(seat => <li key={seat} className={last.winner === seat ? 'is-won' : ''}>
      <span className="terr-dot" style={{ background: SEAT_COLOURS[seat], width: 24, height: 24 }} aria-hidden="true">{initial(names[seat])}</span>
      <span>{seat === me ? t('you') : names[seat]}</span><b>{text(last.values[seat], seat)}</b></li>)}</ul>
    {opensIn > 0 && <p className="cd-note">{t('nextIn', { seconds: Math.ceil(opensIn / 1000) })}</p>}
  </div>;
}

/**
 * The shared screen during a country duel: the country, the question being played (never its answer) and who has
 * answered; once decided, who won the point and both answers.
 */
export function CountryDuelScreen({ board, names }: { board: Board; names: [string, string] }) {
  const t = useTexts('country-duel'); const language = asGameLanguage(useLanguage()) ?? 'en';
  const opensIn = useLeft(board.opensInMs, `${board.number}:open`);
  const last = board.last && (opensIn > 0 || !board.question) ? board.last : null;
  return <div className="cd-screen">
    <p className="cd-screen-country"><Icon name="flag" />{nameOf(board.country, language)}</p>
    {last ? <LastCard last={last} names={names} me={null} opensIn={opensIn} language={language} />
      : board.question && <div className="terr-sheet"><h2>{inLanguage(board.question.text, language)}</h2>
        {board.question.choices && <ol className="terr-choices">{board.question.choices.map((choice, index) => <li key={index}><span>{String.fromCharCode(65 + index)}</span>{inLanguage(choice, language)}</li>)}</ol>}
        <p className="cd-note">{board.answered.map((done, seat) => t(done ? 'answered' : 'thinking', { name: names[seat as 0 | 1] })).join(' · ')}</p></div>}
  </div>;
}
