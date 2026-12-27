import { useEffect, useMemo, useRef, useState } from 'react';
import { HEAD_TO_HEAD_KEYS, isHeadToHeadKey, isSharedPrediction, MINIGAMES, minigameScoring, placePoints, PlacesSchema, type HeadToHeadKey, type MinigameKey, type Places } from '@party/contracts';
import { useTexts } from '../../../i18n/texts.js';
import { gameName } from '../../../presentation/game-names.js';
import { Icon, type IconName } from '../../controls/icons.js';
import type { SetUpButton } from '../../minigame/buttons.js';
import { SetUpWindow } from '../../minigame/card.js';
import { chosenCard } from '../../minigame/chosen-card.js';
import { withCard } from '../../minigame/set-up.js';
import { Card } from '../../minigame/wall.js';
import { foundCards, wallGroups } from '../../minigame/wall-cards.js';
import { withDuelContest, type Stage } from '../../model.js';
import { withAnswering } from '../../quiz-board/board-edits.js';
import { boardOf } from '../../quiz-board/preview.js';
import { wheelsOf, withWheels } from '../../shell/show-settings.js';
import { Chips, ChoiceRows, NumberChips, SwitchLine } from '../settings/atoms.js';
import type { SettingContext } from '../settings/context.js';
import { AfterSpin, drawOf, setBoardOf } from '../settings/games.js';
import { hasTime, TimeChips } from '../settings/play.js';
import { DuelPoints, PlaceBoxes, PointChips, toMilli, toPoints } from '../settings/points.js';
import { s } from './bodies.js';

// The steps of the scenes with a game in them (canvas page 71): the wall in three columns, a draw, a duel, a wheel, a quiz board.

/** The cards of the wall, small. `flat`: without the search, for the few map games. */
function Cards({ cards, chosen, off, onPick, search = true }: { cards?: 'maps' | readonly string[]; chosen: readonly string[]; off?: (key: string) => boolean; onPick: (key: string) => void; search?: boolean }) {
  const w = useTexts('minigame-wall'); const [query, setQuery] = useState(''); const list = useRef<HTMLDivElement>(null);
  const all = useMemo(() => { const groups = wallGroups().filter(group => cards !== 'maps' || group.key === 'maps'); if (!Array.isArray(cards)) return groups;
    // What was in the draw when the step opened comes first; it stays where it is when it is tapped off.
    return [{ key: 'all', name: '', icon: 'game' as IconName, cards: groups.flatMap(group => group.cards).toSorted((a, b) => place(cards, a.key) - place(cards, b.key)) }]; }, [w]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = useMemo(() => foundCards(all, query).flatMap(group => group.cards), [all, query]);
  useEffect(() => { if (cards !== undefined && cards !== 'maps') return; const box = list.current; const card = box?.querySelector<HTMLElement>('[aria-pressed="true"]'); if (box && card && box.scrollHeight > box.clientHeight) box.scrollTop += Math.max(0, card.getBoundingClientRect().bottom + 48 - box.getBoundingClientRect().bottom); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="walk-wall">{search && <label className="walk-search"><Icon name="search" size={18} /><input type="search" value={query} placeholder={w('search')} aria-label={w('search')} onChange={event => setQuery(event.currentTarget.value)}
      onKeyDown={event => { if (event.key !== 'Enter' || event.ctrlKey || event.metaKey || !query.trim()) return; event.preventDefault(); const first = shown.find(card => !off?.(card.key)); if (first) onPick(first.key); }} /></label>}
    <div ref={list} className="walk-cards">{shown.map(card => <Card key={card.key} card={card} chosen={chosen.includes(card.key)} disabled={!chosen.includes(card.key) && Boolean(off?.(card.key))} onPick={() => onPick(card.key)} />)}</div>
    {!shown.length && <p className="calm-note" role="status">{s('noGame')}</p>}</div>;
}
const place = (list: readonly string[], key: string) => { const at = list.indexOf(key); return at < 0 ? list.length : at; };

/** Step 1 of a minigame and of a map game: another game keeps nothing of the old one's settings. */
export function GameStep({ definition, stage, edit, kind }: SettingContext) {
  const now = chosenCard(stage); return <Cards {...(kind === 'map' ? { cards: 'maps' as const, search: false } : {})} chosen={now ? [now] : []} onPick={key => { if (key !== now) edit(current => withCard(current, key, definition), 'game'); }} />;
}
/** One button of the game's set-up window, with its fields; *All settings* is the window itself. */
export function ButtonStep({ context, buttons, all = true }: { context: SettingContext; buttons: readonly SetUpButton[]; all?: boolean }) {
  return <><div className="walk-game">{buttons.map(button => <div key={button.key} className="calm-game" data-button={button.key}>{button.missing && <p className="calm-problem"><Icon name="triangle-alert" size={18} /><span>{button.missing}</span></p>}{button.body}</div>)}</div>{all && <AllSettings {...context} />}</>;
}
export function AllSettings({ definition, node, index, change }: SettingContext) {
  const c = useTexts('scene-calm'); const [open, setOpen] = useState(false);
  return <><button type="button" className="walk-all ui-press" aria-haspopup="dialog" onClick={() => setOpen(true)}><Icon name="sliders-horizontal" size={19} />{c('allSettings')}</button>{open && <SetUpWindow definition={definition} nodeKey={node.key} index={index} start="set-up" onChange={change} onClose={() => setOpen(false)} />}</>;
}
/** The time of a minigame: around what is usual for it. A minigame always has one. */
export function GameTime({ stage, edit, readOnly }: SettingContext) {
  const c = useTexts('scene-calm'); const usual = MINIGAMES[stage['game'] as MinigameKey].defaultSeconds; const round = (value: number) => Math.max(5, Math.round(value / 5) * 5);
  return <NumberChips titled label={c('time')} presets={[...new Set([round(usual / 2), usual, round(usual * 1.5)])]} min={1} max={stage['game'] === 'brick-rally' ? 600 : 3600} unit={c('unit')} value={stage.durationMs ? stage.durationMs / 1000 : usual} readOnly={readOnly} name={value => c('sec', { count: value })}
    onChange={value => edit(current => ({ ...current, durationMs: (value ?? usual) * 1000 }), 'timer')} />;
}
/** Games whose points are simply given by place. The others keep the fields of their set-up window. */
const byPlace = (stage: Stage) => { const game = stage['game'] as MinigameKey; return !['majority', 'red-or-black-roulette', 'draw-together', 'where-in-the-world'].includes(game) && !MINIGAMES[game].closeness && !isSharedPrediction(game) && !minigameScoring(game, stage['scoring']); };
export function GamePointsStep({ context, points }: { context: SettingContext; points: SetUpButton }) {
  const { stage, edit, readOnly } = context; const game = stage['game'] as MinigameKey; if (!byPlace(stage)) return <ButtonStep context={context} buttons={[points]} all={false} />;
  const places = PlacesSchema.safeParse(stage['places'] ?? { kind: 'list', pointsMilli: stage['placementMilli'] ?? ['10000', '6000', '3000'] }).data;
  return <>{places && <PlaceBoxes bare value={{ kind: 'list', pointsMilli: placePoints(places) }} onChange={next => edit(current => { const { placementMilli: _old, ...rest } = current; return { ...rest, places: next } as Stage; }, 'placement')} />}
    {!['relay-drawing', 'draw-the-graph'].includes(game) && <Chips titled label={s('inTeamCount')} value={String(stage['teamResult'] ?? 'average')} readOnly={readOnly} onChange={teamResult => edit(current => ({ ...current, teamResult }), 'team-result')}
      choices={[{ value: 'average', label: s('average') }, { value: 'best', label: s('best') }, ...(MINIGAMES[game].better === 'higher' ? [{ value: 'total', label: s('total') }] : [])]} />}</>;
}

/** The games of a draw, tapped on and off: at least two, at most eight. */
export function DrawGamesStep(context: SettingContext) {
  const { games, cardAt, taken, pick, remove } = drawOf(context); const chosen = games.map((_, at) => cardAt(at)).filter(key => key !== null); const [first] = useState(chosen);
  return <Cards cards={first} chosen={chosen} off={key => games.length >= 8 || taken()(key)} onPick={key => { const at = chosen.indexOf(key); if (at < 0) pick('new', key); else if (games.length > 2) remove(games.findIndex((_, index) => cardAt(index) === key)); }} />;
}

const DUEL_ICONS: Record<HeadToHeadKey, IconName> = { rps: 'scissors', tictactoe: 'grid-3x3', chess: 'crown', 'creature-duel': 'paw-print', 'eight-ball': 'circle', 'country-duel': 'map' };
export function ContestStep({ stage, edit, readOnly }: SettingContext) {
  const contest = stage['contest'] as { kind?: string; game?: string } | undefined; const now = contest?.kind === 'game' && isHeadToHeadKey(contest.game) ? contest.game : 'host';
  return <div className="walk-short"><ChoiceRows label={s('howBattle')} value={now} readOnly={readOnly} choices={[...HEAD_TO_HEAD_KEYS.map(key => ({ value: key as string, label: gameName(key), icon: DUEL_ICONS[key] })), { value: 'host', label: s('anything'), icon: 'party-popper', hint: s('anythingHint') }]}
    onChange={value => edit(current => withDuelContest(current, value), 'contest')} /></div>;
}
/** For the winner, for a right bet, and the time to bet. Pool has its own names for them. */
export function DuelPointsStep(context: SettingContext) {
  const { stage, edit } = context; const pool = (stage['contest'] as { game?: string } | undefined)?.game === 'eight-ball'; const places = PlacesSchema.safeParse(stage['places']).data ?? { kind: 'list', pointsMilli: ['10000'] } satisfies Places; const now = placePoints(places);
  return <>{pool ? <DuelPoints stage={stage} edit={edit} /> : <><PointChips label={s('forWinner')} value={toPoints(now[0] ?? '10000')} onChange={value => edit(current => ({ ...current, places: { kind: 'list', pointsMilli: [toMilli(value), ...now.slice(1)] } }), 'places')} />
    <PointChips label={s('forBet')} presets={[1, 5, 10]} value={toPoints(stage['betMilli'])} onChange={value => edit(current => ({ ...current, betMilli: toMilli(value) }), 'bet')} /></>}
    {hasTime(stage) && <TimeChips {...context} titled />}</>;
}

/** What happens to the slice, and how long the result stays. The first is the wheel's own, so also elsewhere in the game. */
export function SpinningStep(context: SettingContext) {
  const { definition, stage, change, readOnly } = context; const wheels = wheelsOf(definition); const wheel = wheels.find(entry => entry.key === (stage['spin'] as { wheel?: string } | undefined)?.wheel);
  return <>{wheel && <SwitchLine label={s('takeOff')} on={wheel.removePicked} readOnly={readOnly} onChange={removePicked => change(withWheels(definition, wheels.map(entry => entry.key === wheel.key ? { ...entry, removePicked } : entry)), `wheel:${wheel.key}:remove`)} />}
    <div className="walk-short"><AfterSpin {...context} titled label={s('resultStays')} /></div></>;
}

export function AnsweringStep({ stage, edit, readOnly }: SettingContext) {
  const board = boardOf(stage); const c = useTexts('scene-calm'); if (!board) return null;
  return <ChoiceRows label={s('howAnswer')} value={board.answering ?? 'buzz'} readOnly={readOnly} choices={[{ value: 'buzz', label: c('firstToBuzz'), icon: 'bell-ring', hint: s('buzzHint') }, { value: 'everybody', label: s('everybodyAnswers'), icon: 'smartphone', hint: s('everybodyHint') }]}
    onChange={value => setBoardOf(edit)(withAnswering(board, value), 'answering')} />;
}
