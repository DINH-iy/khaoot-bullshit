import { SwitchRow } from '../../../ui/switch-row.js';
import { HangmanWordSchema, normalizeHangmanWord, UndercoverPairSchema, DEFAULT_REVEAL_EASING, RevealEasingSchema, isMinigameKey, isSharedPrediction, MINIGAMES, minigameScoring, minigameTiebreak, parseMinigameSettings, placePoints, PlacesSchema, ROULETTE_BET_FLOOR, type MinigameKey, type MinigameSettings, type Places } from '@party/contracts';
import { PlacesFields } from './places-fields.js';
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { updateStage, type Definition, type Node, type Stage } from '../../model.js';
import { Segmented } from '../../controls/segmented.js';
import { TogetherPoints } from '../../../minigames/draw-together/editor-fields.js';
import { translate, useTexts, type TextKeyOf } from '../../../i18n/texts.js';
import { Dropdown } from '../../../ui/dropdown.js';
const t = (key: TextKeyOf<'editor-fields'>, values?: Record<string, string | number>) => translate('editor-fields', key, values);
import { GeoPointsFields } from '../../../minigames/where-in-the-world/editor-points.js';
import { editorPlaces } from '../../../minigames/where-in-the-world/place-view.js';

type Change = (next: Definition, group?: string) => void;
const toPoints = (milli: string) => String(Number(milli) / 1000);
const toMilli = (text: string) => { const value = Math.round(Number(text)); return Number.isFinite(value) && value >= 0 ? String(Math.min(value, 999_999_999) * 1000) : '0'; };

/**
 * A minigame's settings (`part="settings"`) or its points (`part="points"`). Which
 * minigame it is, is chosen on the wall (editor/minigame/).
 */
/** How the counting speeds up, drawn as its curve (page 55, “with a sample”). */
const curve = (path: string): CSSProperties => ({ background: `#272219 center / 26px 16px no-repeat url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 26 16'><path d='${path}' fill='none' stroke='#ff9f84' stroke-width='1.8' stroke-linecap='round'/></svg>`)}")` });
const EASING_SAMPLES: Record<typeof RevealEasingSchema.options[number], CSSProperties> = {
  'ease-in': curve('M2 14 C14 14 20 8 24 2'), 'ease-out': curve('M2 14 C6 8 12 2 24 2'), 'ease-in-out': curve('M2 14 C12 14 14 2 24 2'),
  linear: curve('M2 14 L24 2'), instant: curve('M2 14 L2 2 L24 2'),
};

export function MinigameFields({ part, definition, node, index, onChange }: {
  part: 'points'; definition: Definition; node: Node; index: number; onChange: Change;
}) {
    const stage = node.stages[index]!; const game = String(stage['game'] ?? '');
  const edit = (change: (current: Stage) => Stage, field: string) => onChange(updateStage(definition, node.key, index, change), `${node.key}:${index}:${field}`);
  const known = isMinigameKey(game);
  // Played in teams: the round's own teams, or the game's (from a Pick teams scene).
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
  return null;
}

/** Whether this minigame is played in teams: the round's own teams, or the game's (from a Pick teams scene). */
export const minigameInTeams = (definition: Definition, stage: Stage) => (stage['play'] as { kind?: string } | undefined)?.kind === 'teams' || ((definition['play'] as { kind?: string } | undefined)?.kind === 'teams' && (stage['play'] as { kind?: string } | undefined)?.kind !== 'solo');

/** How the number or the line appears on the reveal. */
export function RevealEasingField({ settings, onChange }: { settings: MinigameSettings<'count-the-dots' | 'draw-the-graph'>; onChange: (next: MinigameSettings, field: string) => void }) {
  return <label>{t('revealEasing')}
    <Dropdown value={settings.revealEasing ?? DEFAULT_REVEAL_EASING} onChange={value => onChange({ ...settings, revealEasing: RevealEasingSchema.parse(value) } as MinigameSettings, 'reveal-easing')}
      options={RevealEasingSchema.options.map(value => ({ value, label: t(value), sample: EASING_SAMPLES[value] }))} />
  </label>;
}

/** A step game in a team round: how the team decides each move, and the time for a team vote. */
export function TeamDecideFields({ stage, edit }: { stage: Stage; edit: (change: (current: Stage) => Stage, field: string) => void }) {
  return <div className="step-decide-fields">
    <Segmented label={t('teamDecides')} stacked value={String(stage['decide'] ?? 'anyone')} onChange={decide => edit(current => { const copy: Stage = { ...current }; if (decide === 'anyone') delete copy['decide']; else copy['decide'] = decide; return copy; }, 'decide')}
      choices={[{ value: 'anyone', label: t('anyoneTaps'), hint: t('anyoneHint') }, { value: 'vote', label: t('teamVotes'), hint: t('teamVotesHint') },
        { value: 'captain', label: t('captainDecides'), hint: t('captainHint') }]} />
    {stage['decide'] === 'vote' && <label className="ed-inline">{t('perVote')}<span className="ed-unit"><input type="number" min={5} max={120} value={Number(stage['voteSeconds'] ?? 20)}
      onChange={event => edit(current => ({ ...current, voteSeconds: Math.round(Math.min(120, Math.max(5, Number(event.target.value) || 20))) }), 'vote-seconds')} />{t('sec')}</span></label>}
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
export function HangmanFields({ settings, only, onChange }: { settings: MinigameSettings<'hangman'>; /** One part of it, for its button in the set-up window. */ only?: 'words' | 'language'; onChange: (next: MinigameSettings<'hangman'>, field: string) => void }) {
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
    {!only && <label className="ed-inline">{t('livesLabel')}<input type="number" min={3} max={12} value={settings.lives}
      onChange={event => onChange({ ...settings, lives: Math.round(Math.min(12, Math.max(3, Number(event.target.value) || 7))) }, 'lives')} /></label>}
    {only !== 'language' && <><label>{t('ownWords')}<textarea rows={4} value={text} aria-describedby="hangman-words-hint" onChange={event => setWords(event.target.value)} /></label>
    <p className="hint" id="hangman-words-hint">{t('ownWordsHint')}</p></>}
    {only !== 'words' && !settings.words?.length && <Segmented label={t('wordLanguage')} value={settings.wordLanguage ?? 'en'} onChange={wordLanguage => onChange({ ...settings, wordLanguage: wordLanguage as MinigameSettings<'hangman'>['wordLanguage'] }, 'word-language')}
      choices={[{ value: 'en', label: t('langEn') }, { value: 'nl', label: t('langNl') }, { value: 'de', label: t('langDe') }, { value: 'ro', label: t('langRo') }]} />}
    {only !== 'language' && !settings.words?.length && <SwitchRow label={difficulty('hardWords')} hint={difficulty('hardWordsHint')} on={settings.hardWords === true}
      onChange={on => { const next = { ...settings }; if (on) next.hardWords = true; else delete next.hardWords; onChange(next, 'hard-words'); }} />}
    {!only && <p className="hint">{t('hangmanHint')}</p>}
  </div>;
}

/** Undercover / Mr. White: how many undercover players, Mr. White, the clue and vote times, and the word pairs. */
export function UndercoverFields({ settings, only, onChange }: { settings: MinigameSettings<'undercover'>; /** One part of it, for its button in the set-up window. */ only?: 'words'; onChange: (next: MinigameSettings<'undercover'>, field: string) => void }) {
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
    {!only && <><Segmented label={t('ucUndercovers')} value={String(settings.undercovers)} onChange={value => onChange({ ...settings, undercovers: Number(value) }, 'undercovers')}
      choices={[{ value: '1', label: '1' }, { value: '2', label: '2' }, { value: '3', label: '3' }]} />
    <label className="choice"><input type="checkbox" checked={settings.mrWhite} onChange={event => onChange({ ...settings, mrWhite: event.target.checked }, 'mr-white')} />{t('ucWhite')}</label>
    <div className="field-pair">
      <label>{t('ucTurn')}<span className="ed-unit"><input type="number" min={10} max={120} value={settings.turnSeconds} onChange={event => onChange({ ...settings, turnSeconds: seconds(event.target.value, 10, 120, 30) }, 'turn')} />{t('sec')}</span></label>
      <label>{t('ucVote')}<span className="ed-unit"><input type="number" min={15} max={180} value={settings.voteSeconds} onChange={event => onChange({ ...settings, voteSeconds: seconds(event.target.value, 15, 180, 45) }, 'vote')} />{t('sec')}</span></label>
    </div></>}
    <label>{t('ucPairs')}<textarea rows={4} value={text} aria-describedby="undercover-pairs-hint" onChange={event => setPairs(event.target.value)} /></label>
    <p className="hint" id="undercover-pairs-hint">{t('ucPairsHint')}</p>
    {!settings.pairs?.length && <Segmented label={t('wordLanguage')} value={settings.wordLanguage ?? 'en'} onChange={wordLanguage => onChange({ ...settings, wordLanguage: wordLanguage as MinigameSettings<'undercover'>['wordLanguage'] }, 'word-language')}
      choices={[{ value: 'en', label: t('langEn') }, { value: 'nl', label: t('langNl') }, { value: 'de', label: t('langDe') }, { value: 'ro', label: t('langRo') }]} />}
    {!only && <p className="hint">{t('ucHint')}</p>}
  </div>;
}
