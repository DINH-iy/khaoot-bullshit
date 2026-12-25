import type { GeoSettings } from '@party/contracts';
import { MAP_GAME, MAP_PRESETS, mapPresetFor, mapPresetHint, mapPresetKey, mapPresetName, mapPresetOf, mapPresetSettings } from '../../controls/map-presets.js';
import { GameSymbol } from '../../../presentation/game-symbol.js';
import { StepperRow } from '../../../ui/stepper-row.js';
import { SwitchRow } from '../../../ui/switch-row.js';
import { BrickMapFields } from '../../../minigames/brick-rally/map-fields.js';
import { BrickLivesField } from '../../../minigames/brick-rally/rule-fields.js';
import { HangmanWordSchema, normalizeHangmanWord, UndercoverPairSchema, DEFAULT_REVEAL_EASING, RevealEasingSchema, DOT_COUNT_MAX, DOT_RANDOM_MIN, DOT_RANDOM_MAX, DOT_VIEW_MAX_SECONDS, DOT_VIEW_MIN_SECONDS, isMinigameKey, isSharedPrediction, isStepMinigame, MINIGAME_KEYS, MINIGAMES, minigameScoring, minigameTiebreak, parseMinigameSettings, placePoints, PlacesSchema, ROULETTE_BET_FLOOR, type MinigameKey, type MinigameSettings, type Places } from '@party/contracts';
import { NumberChoiceFields } from './number-choice-fields.js';
import { storedGraphs } from '../../graph-library/stored-graphs.js';
import { SavedGraphSelect } from './saved-graph-select.js';
import { DifficultyField } from './difficulty-field.js';
import { GraphFields } from './graph-fields.js';
import { SpeedRunCourseFields } from './speed-run-course.js';
import { PlacesFields } from './places-fields.js';
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { MINIGAME_GROUPS } from '../../controls/minigame-groups.js';
import { ChoiceDialog } from '../../controls/choice-dialog.js';
import { updateStage, withMinigame, type Definition, type Node, type Stage } from '../../model.js';
import { Segmented } from '../../controls/segmented.js';
import { TogetherFields, TogetherPoints } from '../../../minigames/draw-together/editor-fields.js';
import { translate, useTexts, type TextKeyOf } from '../../../i18n/texts.js';
import { Dropdown } from '../../../ui/dropdown.js';
import { gameDescription, gameName } from '../../../presentation/game-names.js';
const t = (key: TextKeyOf<'editor-fields'>, values?: Record<string, string | number>) => translate('editor-fields', key, values);
import { InfoTip } from '../../controls/info-tip.js';
import { MinigameDrawFields } from './minigame-draw-fields.js';
import { GeoEditorFields } from '../../../minigames/where-in-the-world/editor-fields.js';
import { GeoPointsFields } from '../../../minigames/where-in-the-world/editor-points.js';
import { editorPlaces, geoCardLine } from '../../../minigames/where-in-the-world/place-view.js';

const rainbow = () => t('rainbow');
type Change = (next: Definition, group?: string) => void;
const toPoints = (milli: string) => String(Number(milli) / 1000);
const toMilli = (text: string) => { const value = Math.round(Number(text)); return Number.isFinite(value) && value >= 0 ? String(Math.min(value, 999_999_999) * 1000) : '0'; };
const seconds = (ms: number) => String(ms / 1000);
const ms = (text: string, min: number, max: number) => Math.round(Math.min(max, Math.max(min, Number(text) || 0)) * 1000);

/**
 * A minigame's settings (`part="settings"`) or its points (`part="points"`). Which
 * minigame is chosen when the scene is added; it is only asked here for a scene
 * whose minigame is still to be chosen (for example one imported from text).
 */
/** How the counting speeds up, drawn as its curve (page 55, “with a sample”). */
const curve = (path: string): CSSProperties => ({ background: `#272219 center / 26px 16px no-repeat url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 26 16'><path d='${path}' fill='none' stroke='#ff9f84' stroke-width='1.8' stroke-linecap='round'/></svg>`)}")` });
const EASING_SAMPLES: Record<typeof RevealEasingSchema.options[number], CSSProperties> = {
  'ease-in': curve('M2 14 C14 14 20 8 24 2'), 'ease-out': curve('M2 14 C6 8 12 2 24 2'), 'ease-in-out': curve('M2 14 C12 14 14 2 24 2'),
  linear: curve('M2 14 L24 2'), instant: curve('M2 14 L2 2 L24 2'),
};

export function MinigameFields({ part, definition, node, index, onChange, inDraw = false, compactGraph, graphSource, hideGame = false }: {
  hideGame?: boolean;
  part: 'settings' | 'points' | 'card'; definition: Definition; node: Node; index: number; onChange: Change; inDraw?: boolean; compactGraph?: boolean; graphSource?: ReactNode;
}) {
  const a = useTexts('animation-relay'); const b = useTexts('editor-bar'); const panel = useTexts('scene-panel'); const difficulty = useTexts('difficulty');
  const numberText = useTexts('minigame-number-settings');
  const stage = node.stages[index]!; const game = String(stage['game'] ?? '');
  const edit = (change: (current: Stage) => Stage, field: string) => onChange(updateStage(definition, node.key, index, change), `${node.key}:${index}:${field}`);
  const known = isMinigameKey(game); const [picking, setPicking] = useState(false);
  // Played in teams: the round's own teams, or the game's (from a Pick teams scene).
  const inTeams = (stage['play'] as { kind?: string } | undefined)?.kind === 'teams' || ((definition['play'] as { kind?: string } | undefined)?.kind === 'teams' && (stage['play'] as { kind?: string } | undefined)?.kind !== 'solo');
  const settings = known ? parseMinigameSettings(game, stage['settings']) : null;
  const setSettings = (next: MinigameSettings, field: string) => edit(current => ({ ...current, settings: next }), field);
  // Points by place: `places` (a list or a split total); older scenes keep `placementMilli` until changed here.
  const placement = (stage['placementMilli'] as string[] | undefined) ?? ['10000', '6000', '3000'];
  const places = (stage['places'] as Places | undefined) ?? { kind: 'list' as const, pointsMilli: placement };
  const setPlaces = (next: Places | undefined) => edit(current => { const copy: Stage = { ...current }; delete copy['placementMilli']; if (next) copy['places'] = next; else delete copy['places']; return copy; }, 'placement');
  if (part === 'points' && game === 'red-or-black-roulette') {
    // Roulette pays what the bets win, not points by place; the round only sets the minimum stake.
    const floor = (settings as MinigameSettings<'red-or-black-roulette'> | null)?.betFloor ?? ROULETTE_BET_FLOOR;
    return <>
      <label className="ed-inline">{t('betFloor')}<span className="ed-unit">
        <input type="number" min={0} max={10_000} value={floor} aria-describedby="roulette-floor-hint"
          onChange={event => { const value = Math.round(Number(event.currentTarget.value)); if (Number.isFinite(value)) setSettings({ betFloor: Math.min(10_000, Math.max(0, value)) }, 'bet-floor'); }} />{t('pts')}
      </span></label>
      <p className="hint" id="roulette-floor-hint">{t('betFloorHint')}</p>
    </>;
  }
  if (part === 'points' && isSharedPrediction(game)) {
    const parsed = PlacesSchema.safeParse(places);
    const amount = (parsed.success ? placePoints(parsed.data)[0] : placement[0]) ?? '0';
    return <label className="ed-inline">{t('coinPoints')}<span className="ed-unit">
      <input type="number" min={0} value={toPoints(amount)}
        onChange={event => setPlaces({ kind: 'list', pointsMilli: [toMilli(event.currentTarget.value)] })} />{t('pts')}
    </span></label>;
  }
  if (part === 'points' && game === 'draw-together') return settings && <TogetherPoints settings={settings as MinigameSettings<'draw-together'>} onChange={setSettings} />;
  if (part === 'points') return known && game !== 'lucky-doors' ? <>
    {game === 'where-in-the-world' ? <GeoPointsFields scoring={stage['scoring']} onScoring={next => edit(current => ({ ...current, scoring: next }), 'scoring')} {...geoSplit(stage, edit)} />
      : MINIGAMES[game].closeness ? <ClosenessFields game={game} stage={stage} placement={placement} edit={edit} places={<PlacesFields legend={t('byPlace')} hint={t('byPlaceHint')} required value={places} onChange={setPlaces} fallback={placement} />} />
      : <PlacesFields legend={t('byPlace')} hint={t('byPlaceHint')} required value={places} onChange={setPlaces} fallback={placement} />}
    {game !== 'relay-drawing' && game !== 'draw-the-graph' && <Segmented label={t('teamResult')} value={String(stage['teamResult'] ?? 'average')} onChange={teamResult => edit(current => ({ ...current, teamResult }), 'team-result')}
      choices={[{ value: 'average', label: t('average') }, { value: 'best', label: t('best') }, ...(MINIGAMES[game].better === 'higher' ? [{ value: 'total', label: t('added') }] : [])]} />}
    {/* Only for minigames where speed can settle a tie; leaving the standard removes the field. */}
    {MINIGAMES[game].tiebreak && !minigameScoring(game, stage['scoring']) && <Segmented label={t('tiebreak')} value={minigameTiebreak(game, stage['tiebreak'] === 'shared' ? 'shared' : undefined)}
      onChange={tiebreak => edit(current => { const copy: Stage = { ...current }; if (tiebreak === 'shared') copy['tiebreak'] = 'shared'; else delete copy['tiebreak']; return copy; }, 'tiebreak')}
      choices={[{ value: 'faster', label: t('tieFaster') }, { value: 'shared', label: t('tieShared') }]} />}
  </> : null;
  // A Flow draw's individual minigames are configured on stand-in stages.
  const drawChoice = !inDraw && Array.isArray(stage['draw']) && <MinigameDrawFields definition={definition} node={node} index={index} onChange={onChange}
    settingsFor={(standIn, onStage) => {
      const virtual = { ...definition, nodes: definition.nodes.map(entry => entry.key === node.key ? { ...entry, stages: entry.stages.map((current, at) => at === index ? standIn : current) } : entry) } as Definition;
      return <>
        {standIn['game'] === 'draw-the-graph' && <SavedGraphSelect entries={storedGraphs(definition)} onPick={({ graph }) => {
          onStage({ ...standIn, settings: { ...(standIn['settings'] as MinigameSettings<'draw-the-graph'> | undefined), graph } });
        }} />}
        <MinigameFields part="settings" inDraw definition={virtual} node={virtual.nodes.find(entry => entry.key === node.key)!} index={index}
          onChange={next => { const changed = next.nodes.find(entry => entry.key === node.key)?.stages[index]; if (changed) onStage(changed); }} />
      </>;
    }} />;
  if (!inDraw && Array.isArray(stage['draw'])) return <div className="minigame-fields">{drawChoice}</div>;
  const gameButton = !inDraw && <button type="button" className="small-button" onClick={() => setPicking(true)}>{t(known ? 'changeMinigame' : 'chooseMinigame')}</button>;
  const compact = compactGraph && game === 'draw-the-graph' && Boolean(settings);
  // The ten map games are one game with presets (map-presets.ts): the chosen one is read from the scene's settings.
  const chosen = known ? (game === MAP_GAME ? mapPresetFor(stage['settings'] as Partial<GeoSettings> | undefined) : game) : undefined;
  const chosenPreset = chosen ? mapPresetOf(chosen) : null;
  const chosenName = chosenPreset ? mapPresetName(chosenPreset) : known && game === MAP_GAME ? translate('where-in-the-world', 'presetPin') : known ? gameName(game) : '';
  const chosenHint = chosenPreset ? mapPresetHint(chosenPreset) : known ? gameDescription(game) : '';
  const picker = picking && <ChoiceDialog title={t('chooseTitle')} intro={t('chooseIntro')} value={chosen}
      choices={MINIGAME_KEYS.flatMap(key => [{ value: key, label: key === MAP_GAME ? translate('where-in-the-world', 'presetPin') : gameName(key), description: gameDescription(key), icon: 'gamepad-2' as const },
        ...(key === MAP_GAME ? MAP_PRESETS.map(preset => ({ value: mapPresetKey(preset), label: mapPresetName(preset), description: mapPresetHint(preset), icon: 'gamepad-2' as const })) : [])])}
      groups={MINIGAME_GROUPS.map(group => ({ key: group.key, name: group.name, values: group.games }))}
      onPick={next => { setPicking(false); if (next === chosen) return; const preset = mapPresetOf(next);
        if (preset) edit(current => ({ ...withMinigame(current, MAP_GAME, definition), settings: mapPresetSettings(preset) }), 'game');
        else if (next === MAP_GAME && game === MAP_GAME) edit(current => { const copy = { ...current }; delete copy['settings']; return copy; }, 'game');
        else edit(current => withMinigame(current, next as MinigameKey, definition), 'game'); }} onClose={() => setPicking(false)} />;
  // The game card on top of the Game tab (board Minigame): what it is, how long, and Change game… (Try alone went: the scene bar's Try does it).
  if (part === 'card') return <div className="game-card">
    {known ? <><div className="game-card-head"><span className="game-card-symbol" aria-hidden="true"><GameSymbol game={game} /></span>
      <span className="game-card-names"><strong>{chosenName}</strong><small>{[MINIGAME_GROUPS.find(group => group.games.includes(game))?.name, ...geoCardLine(game, settings, stage['durationMs'], b), ...(game === 'where-in-the-world' ? [] : [b('aboutSeconds', { seconds: MINIGAMES[game].defaultSeconds })])].filter(Boolean).join(' · ')}</small></span></div>
      <p>{chosenHint}</p></> : <p>{t('chooseIntro')}</p>}
    <div className="game-card-actions"><button type="button" className="ui-press" aria-haspopup="dialog" onClick={() => setPicking(true)}>{b(known ? 'changeGame' : 'chooseGame')}</button></div>
    {picker}
  </div>;
  return <div className="minigame-fields">
    {!compact && !hideGame && (known && !inDraw ? <div className="configuration-game"><strong>{gameName(game)}</strong>{gameButton}</div> : gameButton)}
    {/* A new minigame starts from its own defaults and a fitting timer; a team minigame gets round-only teams of two, which the host can change. */}
    {picker}
    {known && !settings && <p className="hint warn" role="alert">{t('misfit')} <button type="button" className="small-button" onClick={() => edit(current => { const copy = { ...current }; delete copy['settings']; return copy; }, 'reset')}>{t('standardSettings')}</button></p>}
    {known && settings && <DifficultyField game={game} settings={settings} onSettings={setSettings} />}
    {game === 'draw-the-graph' && settings && <GraphFields key={`${node.key}:${index}`} graph={(stage['settings'] as MinigameSettings<'draw-the-graph'> | undefined)?.graph}
      compactControls={compact ? <>{graphSource}{gameButton}</> : undefined} onChange={graph => edit(current => ({ ...current, settings: { ...(current['settings'] as MinigameSettings<'draw-the-graph'> | undefined), graph } }), 'graph-data')} />}
    {(game === 'count-the-dots' || game === 'draw-the-graph') && settings && <label>{t('revealEasing')}
      <Dropdown value={(settings as MinigameSettings<'count-the-dots' | 'draw-the-graph'>).revealEasing ?? DEFAULT_REVEAL_EASING}
        onChange={value => setSettings({ ...settings, revealEasing: RevealEasingSchema.parse(value) }, 'reveal-easing')}
        options={RevealEasingSchema.options.map(value => ({ value, label: t(value), sample: EASING_SAMPLES[value] }))} />
    </label>}
    {game === 'cut-the-line' && settings && <NumberChoiceFields label={numberText('target')}
      value={(settings as MinigameSettings<'cut-the-line'>).target} min={0} max={100} initial={37} range={[25, 75]}
      onChange={target => setSettings(target ? { target } : {}, 'cut-target')} />}
    {game === 'count-the-dots' && settings && (() => {
      const dots = settings as MinigameSettings<'count-the-dots'>;
      return <>
        <NumberChoiceFields label={numberText('count')} value={dots.count} min={1} max={DOT_COUNT_MAX} initial={20} range={[DOT_RANDOM_MIN, DOT_RANDOM_MAX]}
          onChange={count => setSettings({ ...dots, count }, 'dot-count')} />
        <label className="choice"><input type="checkbox" checked={dots.allowOverlap ?? false}
          onChange={event => setSettings({ ...dots, allowOverlap: event.currentTarget.checked }, 'dot-overlap')} />{numberText('overlap')}</label>
        <label className="ed-inline">{t('dotViewTime')}
          <span className="ed-unit"><input type="number" min={DOT_VIEW_MIN_SECONDS} max={DOT_VIEW_MAX_SECONDS} step={1}
            value={dots.viewSeconds} onChange={event => {
              const viewSeconds = event.currentTarget.valueAsNumber;
              if (Number.isInteger(viewSeconds) && viewSeconds >= DOT_VIEW_MIN_SECONDS && viewSeconds <= DOT_VIEW_MAX_SECONDS) setSettings({ ...dots, viewSeconds }, 'dot-view-time');
            }} />{t('sec')}</span>
        </label>
      </>;
    })()}

    {game === 'reaction' && settings && (() => { const value = settings as MinigameSettings<'reaction'>; return <div className="field-pair">
      <label>{t('earliest')}<input type="number" min={1} max={10} step={0.5} value={seconds(value.minWaitMs)} onChange={event => setSettings({ ...value, minWaitMs: ms(event.target.value, 1, 10) }, 'min')} /></label>
      <label>{t('latest')}<input type="number" min={1} max={15} step={0.5} value={seconds(value.maxWaitMs)} onChange={event => setSettings({ ...value, maxWaitMs: ms(event.target.value, 1, 15) }, 'max')} /></label>
    </div>; })()}
    {/* Board MinigameRule: one setting is a row, its name on the left and − value unit + on the right. */}
    {game === 'tap-race' && settings && <StepperRow label={panel('raceLength')} unit={panel('sec')} min={3} max={60} value={(settings as MinigameSettings<'tap-race'>).seconds}
      onChange={value => setSettings({ seconds: Math.round(Math.min(60, Math.max(3, value))) }, 'seconds')} />}
    {game === 'brick-rally' && settings && <>
      <BrickLivesField value={(settings as MinigameSettings<'brick-rally'>).lives}
        onChange={lives => setSettings({ ...settings, lives } as MinigameSettings<'brick-rally'>, 'brick-lives')} />
      <BrickMapFields card settings={settings as MinigameSettings<'brick-rally'>} onChange={value => setSettings(value, 'brick-map')} />
    </>}
    {game === 'speed-run' && settings && (() => { const value = settings as MinigameSettings<'speed-run'>;
      // Only what is set is kept: the built-in course and straight arrows are the defaults.
      const next = (course: string[] | undefined, scrambled: boolean, maze = value.maze === true) => ({ ...(course ? { course } : {}), ...(scrambled ? { scrambled: true } : {}), ...(maze ? { maze: true } : {}) });
      return <>
        <SwitchRow label={difficulty('maze')} hint={difficulty('mazeHint')} on={value.maze === true} onChange={on => setSettings(next(value.course, value.scrambled === true, on), 'maze')} />
        {!value.maze && <SpeedRunCourseFields key={`${node.key}:${index}`} course={value.course} onChange={course => setSettings(next(course, value.scrambled === true), 'course')} />}
        <SwitchRow label={panel('scrambledArrows')} hint={panel('scrambledArrowsHint')} on={value.scrambled === true} onChange={on => setSettings(next(value.course, on), 'scrambled')} />
      </>; })()}
    {game === 'stop-clock' && settings && (() => { const value = settings as MinigameSettings<'stop-clock'>; return <>
      <StepperRow label={panel('clockTarget')} unit={panel('sec')} min={2} max={60} step={0.5} value={value.targetMs / 1000} onChange={next => setSettings({ ...value, targetMs: ms(String(next), 2, 60) }, 'target')} />
      <StepperRow label={panel('clockGone')} unit={panel('sec')} min={0} max={60} step={0.5} value={value.visibleMs / 1000} onChange={next => setSettings({ ...value, visibleMs: ms(String(next), 0, 60) }, 'visible')} />
    </>; })()}
    {game === 'heads-or-tails' && settings && <Segmented label={t('coinFlip')} value={(settings as MinigameSettings<'heads-or-tails'>).flip ?? 'auto'}
      choices={[{ value: 'auto', label: t('flipAuto') }, { value: 'host', label: t('flipHost') }]}
      onChange={flip => setSettings(flip === 'host' ? { flip: 'host' } : {}, 'flip')} />}
    {game === 'lucky-doors' && settings && (() => { const doors = (settings as MinigameSettings<'lucky-doors'>).doorsMilli; return <div className="door-list">
      <Segmented label={t('behindDoor')} value={(settings as MinigameSettings<'lucky-doors'>).order ?? 'random'} choices={[{ value: 'random', label: t('shuffled') }, { value: 'fixed', label: t('asListed') }]}
        onChange={order => setSettings({ ...(settings as MinigameSettings<'lucky-doors'>), ...(order === 'fixed' ? { order: 'fixed' } : { order: undefined }) } as MinigameSettings<'lucky-doors'>, 'order')} />
      <p className="field-title">{t('doorPoints')}{t((settings as MinigameSettings<'lucky-doors'>).order === 'fixed' ? 'doorFixed' : 'doorShuffled')}</p>
      {doors.map((door, position) => <div key={position} className="option-row"><label>{t('door', { number: position + 1 })}<input type="number" min={0} value={toPoints(door)} onChange={event => setSettings({ ...(settings as MinigameSettings<'lucky-doors'>), doorsMilli: doors.map((entry, at) => at === position ? toMilli(event.target.value) : entry) }, `door-${position}`)} /></label>
        <button className="small-button" disabled={doors.length <= 2} aria-label={t('removeDoor', { number: position + 1 })} onClick={() => setSettings({ ...(settings as MinigameSettings<'lucky-doors'>), doorsMilli: doors.filter((_, at) => at !== position) }, 'doors')}>{t('remove')}</button></div>)}
      <button className="small-button" disabled={doors.length >= 8} onClick={() => setSettings({ ...(settings as MinigameSettings<'lucky-doors'>), doorsMilli: [...doors, '0'] }, 'doors')}>{t('addDoor')}</button>
    </div>; })()}

    {game === 'perfect-circle' && settings && <label>{t('circleTime')}<input type="number" min={3} max={30} value={(settings as MinigameSettings<'perfect-circle'>).seconds}
      onChange={event => setSettings({ seconds: Math.round(Math.min(30, Math.max(3, Number(event.target.value) || 3))) }, 'seconds')} /></label>}
    {game === 'relay-drawing' && settings && (() => { const value = settings as MinigameSettings<'relay-drawing'>; return <>
      <div className="field-pair">
        <label>{t('perTurn')}<input type="number" min={5} max={60} value={value.secondsPerTurn} onChange={event => setSettings({ ...value, secondsPerTurn: Math.round(Math.min(60, Math.max(5, Number(event.target.value) || 5))) }, 'turn')} /></label>
        <label>{t('toVote')}<input type="number" min={10} max={120} value={value.voteSeconds} onChange={event => setSettings({ ...value, voteSeconds: Math.round(Math.min(120, Math.max(10, Number(event.target.value) || 10))) }, 'vote')} /></label>
      </div>
      <label className="check"><input type="checkbox" checked={value.animation === true} onChange={event => setSettings({ ...value, animation: event.target.checked }, 'animation')} />{a('settings')}</label>
      <p className="hint">{value.animation ? a('settingsHint') : t('relayHint')}</p></>; })()}
    {game === 'draw-together' && settings && <TogetherFields settings={settings as MinigameSettings<'draw-together'>} onChange={setSettings} />}
    {game === 'bus' && settings && (() => { const sips = (settings as MinigameSettings<'bus'>).sips; return <div className="door-list">
      {/* Each team its own four cards, or one bus: the same cards for everyone, a card turning once every team has guessed it. */}
      <Segmented label={t('busCards')} value={(settings as MinigameSettings<'bus'>).oneBus ? 'one' : 'each'}
        onChange={cards => { const copy = { ...(settings as MinigameSettings<'bus'>) }; if (cards === 'one') copy.oneBus = true; else delete copy.oneBus; setSettings(copy, 'one-bus'); }}
        choices={[{ value: 'each', label: t('busEach') }, { value: 'one', label: t('busOne') }]} />
      <p className="hint">{(settings as MinigameSettings<'bus'>).oneBus ? t('busOneHint') : t('busEachHint')}</p>
      <p className="field-title">{t('sips')}</p>
      <div className="field-pair">{[t('redBlack'), t('higherLower'), t('insideOutside'), t('whichSuit')].map((round, position) => <label key={position}>{round}<input type="number" min={0} max={20} value={sips[position]}
        onChange={event => setSettings({ ...(settings as MinigameSettings<'bus'>), sips: sips.map((entry, at) => at === position ? Math.round(Math.min(20, Math.max(0, Number(event.target.value) || 0))) : entry) }, `sips-${position}`)} /></label>)}</div>
      <div className="check-row"><label className="choice"><input type="checkbox" aria-describedby="bus-rainbow-hint" checked={(settings as MinigameSettings<'bus'>).rainbow !== false} onChange={event => setSettings({ ...(settings as MinigameSettings<'bus'>), rainbow: event.target.checked }, 'rainbow')} />
        {t('rainbowRule')}</label><span id="bus-rainbow-hint" hidden>{rainbow()}</span><InfoTip label={t('aboutRainbow')}>{rainbow()}</InfoTip></div>
      <p className="hint">{t('busHint')}</p>
    </div>; })()}
    {game === 'where-in-the-world' && settings && <GeoEditorFields settings={settings as MinigameSettings<'where-in-the-world'>} compact={Boolean(hideGame)}
      onSettings={(next, field) => setSettings(next, field)} />}
    {game === 'majority' && <p className="hint">{t('majorityHint')}</p>}
    {game === 'undercover' && settings && <UndercoverFields settings={settings as MinigameSettings<'undercover'>} onChange={(next, field) => setSettings(next, field)} />}
    {game === 'hangman' && settings && <HangmanFields settings={settings as MinigameSettings<'hangman'>} onChange={(next, field) => setSettings(next, field)} />}
    {/* A step game in a team round: how the team decides each move, and the time for a team vote. */}
    {known && isStepMinigame(game) && inTeams && <div className="step-decide-fields">
      <Segmented label={t('teamDecides')} stacked value={String(stage['decide'] ?? 'anyone')} onChange={decide => edit(current => { const copy: Stage = { ...current }; if (decide === 'anyone') delete copy['decide']; else copy['decide'] = decide; return copy; }, 'decide')}
        choices={[{ value: 'anyone', label: t('anyoneTaps'), hint: t('anyoneHint') }, { value: 'vote', label: t('teamVotes'), hint: t('teamVotesHint') },
          { value: 'captain', label: t('captainDecides'), hint: t('captainHint') }]} />
      {stage['decide'] === 'vote' && <label className="ed-inline">{t('perVote')}<span className="ed-unit"><input type="number" min={5} max={120} value={Number(stage['voteSeconds'] ?? 20)}
        onChange={event => edit(current => ({ ...current, voteSeconds: Math.round(Math.min(120, Math.max(5, Number(event.target.value) || 20))) }), 'vote-seconds')} />{t('sec')}</span></label>}
    </div>}
  </div>;
}

/**
 * How a target minigame gives points: by place (the places fields), close enough (everyone within a
 * distance gets the same points) or a sliding scale (fewer points the further off). Distances are in
 * the game's unit; Stop the clock is edited in seconds and stored in milliseconds.
 */
/** Where in the world? with several places: points for each place, or a total split evenly (settings.split). */
function geoSplit(stage: Stage, edit: (change: (current: Stage) => Stage, field: string) => void) {
  const settings = (stage['settings'] ?? {}) as Record<string, unknown>;
  const draw = settings['draw'] as { live?: boolean; count?: number } | undefined;
  return { places: draw?.live ? draw.count ?? 1 : editorPlaces(stage), split: settings['split'] === true,
    onSplit: (split: boolean) => edit(current => { const { split: _split, ...rest } = (current['settings'] ?? {}) as Record<string, unknown>; return { ...current, settings: split ? { ...rest, split: true } : rest }; }, 'split') };
}

function ClosenessFields({ game, stage, placement, edit, places }: { game: MinigameKey; stage: Stage; placement: string[]; places: ReactNode;
  edit: (change: (current: Stage) => Stage, field: string) => void }) {
  const closeness = MINIGAMES[game].closeness!; const scoring = minigameScoring(game, stage['scoring'], stage['settings']);
  const seconds = closeness.unit === 'ms';
  const unit = closeness.unit === 'degrees' ? '°' : closeness.unit === 'dots' ? t('unitDots') : seconds ? t('unitSeconds') : closeness.unit === 'km' ? ' km' : '%';
  const choose = (kind: string) => edit(current => {
    const copy: Stage = { ...current };
    if (kind === 'within' || kind === 'scale') copy['scoring'] = { kind, distance: closeness[kind], pointsMilli: scoring?.pointsMilli ?? placement[0] ?? '10000' };
    else if (kind === 'halve' && closeness.halve) copy['scoring'] = { kind, distance: closeness.halve, pointsMilli: scoring?.pointsMilli ?? placement[0] ?? '10000' };
    else delete copy['scoring'];
    return copy;
  }, 'scoring');
  const change = (next: Partial<NonNullable<typeof scoring>>) => edit(current => ({ ...current, scoring: { ...scoring!, ...next } }), 'scoring');
  const lowest = scoring?.kind === 'scale' || scoring?.kind === 'halve' ? 1 : 0;
  return <>
    <Segmented label={t('scoring')} value={scoring?.kind ?? 'places'} onChange={choose}
      choices={[
        // Where in the world? always scores by distance (no scoring set means halving): no “by place” there.
        ...(game === 'where-in-the-world' ? [] : [{ value: 'places', label: t('byPlaceChoice') }]),
        { value: 'within', label: t('closeEnough') }, { value: 'scale', label: t('slidingScale') }, ...(closeness.halve ? [{ value: 'halve', label: t('halving') }] : [])]} />
    {scoring ? <>
      <label className="ed-inline">{t(scoring.kind === 'within' ? 'withinPoints' : scoring.kind === 'halve' ? 'halvePoints' : 'scalePoints')}<span className="ed-unit">
        <input type="number" min={0} value={toPoints(scoring.pointsMilli)} onChange={event => change({ pointsMilli: toMilli(event.currentTarget.value) })} />{t('pts')}
      </span></label>
      <label className="ed-inline">{t(scoring.kind === 'within' ? 'withinDistance' : scoring.kind === 'halve' ? 'halveDistance' : 'scaleDistance')}<span className="ed-unit">
        <input type="number" min={seconds ? lowest / 1000 : lowest} max={seconds ? closeness.max / 1000 : closeness.max} step={seconds ? 0.05 : 1} value={seconds ? scoring.distance / 1000 : scoring.distance}
          aria-describedby="closeness-hint"
          onChange={event => { const typed = Number(event.currentTarget.value); if (Number.isFinite(typed)) change({ distance: Math.min(closeness.max, Math.max(lowest, Math.round(seconds ? typed * 1000 : typed))) }); }} />{unit}
      </span></label>
      <p className="hint" id="closeness-hint">{t(scoring.kind === 'within' ? 'withinHint' : scoring.kind === 'halve' ? 'halveHint' : 'scaleHint')}</p>
    </> : places}
  </>;
}

/** Galgje: wrong letters allowed, the author's own words (one per line), or the built-in list's language. */
function HangmanFields({ settings, onChange }: { settings: MinigameSettings<'hangman'>; onChange: (next: MinigameSettings<'hangman'>, field: string) => void }) {
  const difficulty = useTexts('difficulty');
  const stored = (settings.words ?? []).join('\n');
  const [text, setText] = useState(stored);
  useEffect(() => { if (text.split('\n').map(normalizeHangmanWord).filter(Boolean).join('\n') !== stored) setText(stored); }, [stored]);
  const setWords = (raw: string) => {
    setText(raw);
    const words = raw.split('\n').map(line => HangmanWordSchema.safeParse(line)).flatMap(word => word.success ? [word.data] : []).slice(0, 200);
    const next: MinigameSettings<'hangman'> = { ...settings }; if (words.length) next.words = words; else delete next.words;
    onChange(next, 'words');
  };
  return <div className="hangman-fields">
    <label className="ed-inline">{t('livesLabel')}<input type="number" min={3} max={12} value={settings.lives}
      onChange={event => onChange({ ...settings, lives: Math.round(Math.min(12, Math.max(3, Number(event.target.value) || 7))) }, 'lives')} /></label>
    <label>{t('ownWords')}<textarea rows={4} value={text} aria-describedby="hangman-words-hint" onChange={event => setWords(event.target.value)} /></label>
    <p className="hint" id="hangman-words-hint">{t('ownWordsHint')}</p>
    {!settings.words?.length && <Segmented label={t('wordLanguage')} value={settings.wordLanguage ?? 'en'} onChange={wordLanguage => onChange({ ...settings, wordLanguage: wordLanguage as MinigameSettings<'hangman'>['wordLanguage'] }, 'word-language')}
      choices={[{ value: 'en', label: t('langEn') }, { value: 'nl', label: t('langNl') }, { value: 'de', label: t('langDe') }, { value: 'ro', label: t('langRo') }]} />}
    {!settings.words?.length && <SwitchRow label={difficulty('hardWords')} hint={difficulty('hardWordsHint')} on={settings.hardWords === true}
      onChange={on => { const next = { ...settings }; if (on) next.hardWords = true; else delete next.hardWords; onChange(next, 'hard-words'); }} />}
    <p className="hint">{t('hangmanHint')}</p>
  </div>;
}

/** Undercover / Mr. White: how many undercover players, Mr. White, the clue and vote times, and the word pairs. */
function UndercoverFields({ settings, onChange }: { settings: MinigameSettings<'undercover'>; onChange: (next: MinigameSettings<'undercover'>, field: string) => void }) {
  const stored = (settings.pairs ?? []).map(pair => pair.join(', ')).join('\n');
  const [text, setText] = useState(stored);
  const parse = (raw: string) => raw.split('\n').map(line => UndercoverPairSchema.safeParse(line.split(',').map(part => part.trim()))).flatMap(pair => pair.success ? [pair.data] : []).slice(0, 100);
  useEffect(() => { if (parse(text).map(pair => pair.join(', ')).join('\n') !== stored) setText(stored); }, [stored]);
  const setPairs = (raw: string) => {
    setText(raw); const pairs = parse(raw);
    const next: MinigameSettings<'undercover'> = { ...settings }; if (pairs.length) next.pairs = pairs; else delete next.pairs;
    onChange(next, 'pairs');
  };
  const seconds = (value: string, min: number, max: number, fallback: number) => Math.round(Math.min(max, Math.max(min, Number(value) || fallback)));
  return <div className="undercover-fields">
    <Segmented label={t('ucUndercovers')} value={String(settings.undercovers)} onChange={value => onChange({ ...settings, undercovers: Number(value) }, 'undercovers')}
      choices={[{ value: '1', label: '1' }, { value: '2', label: '2' }, { value: '3', label: '3' }]} />
    <label className="choice"><input type="checkbox" checked={settings.mrWhite} onChange={event => onChange({ ...settings, mrWhite: event.target.checked }, 'mr-white')} />{t('ucWhite')}</label>
    <div className="field-pair">
      <label>{t('ucTurn')}<span className="ed-unit"><input type="number" min={10} max={120} value={settings.turnSeconds} onChange={event => onChange({ ...settings, turnSeconds: seconds(event.target.value, 10, 120, 30) }, 'turn')} />{t('sec')}</span></label>
      <label>{t('ucVote')}<span className="ed-unit"><input type="number" min={15} max={180} value={settings.voteSeconds} onChange={event => onChange({ ...settings, voteSeconds: seconds(event.target.value, 15, 180, 45) }, 'vote')} />{t('sec')}</span></label>
    </div>
    <label>{t('ucPairs')}<textarea rows={4} value={text} aria-describedby="undercover-pairs-hint" onChange={event => setPairs(event.target.value)} /></label>
    <p className="hint" id="undercover-pairs-hint">{t('ucPairsHint')}</p>
    {!settings.pairs?.length && <Segmented label={t('wordLanguage')} value={settings.wordLanguage ?? 'en'} onChange={wordLanguage => onChange({ ...settings, wordLanguage: wordLanguage as MinigameSettings<'undercover'>['wordLanguage'] }, 'word-language')}
      choices={[{ value: 'en', label: t('langEn') }, { value: 'nl', label: t('langNl') }, { value: 'de', label: t('langDe') }, { value: 'ro', label: t('langRo') }]} />}
    <p className="hint">{t('ucHint')}</p>
  </div>;
}
