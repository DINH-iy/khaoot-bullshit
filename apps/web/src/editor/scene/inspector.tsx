import { ResultCardsField } from './reveal-panel.js';
import { setAnswerLabel } from './answer-edits.js';
import { standardHeading, stepName } from '../../room/team-board.js';
import type { TeamScreen } from '@party/contracts';
import { createContext, Fragment, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { type JudgingCriterion, MAX_SLIDE_IMAGES, isSharedPrediction, MAX_HOST_NOTES_LENGTH, placePoints, PlacesSchema, type DefinitionIssue, type Places, type PrefabContent, MAX_ANSWER_LABEL_LENGTH, SOFT_ANSWER_LENGTH, type AnswerOption, type LibraryItem } from '@party/contracts';
import { LanguageRows } from './translations-dialog.js';
import { ActionMenu, type MenuAction } from '../controls/action-menu.js';
import { CardThumb } from '../flow/card-thumb.js';
import { ReplaceSceneDialog } from './replace-scene.js';
import { ConfirmDialog } from '../controls/confirm-dialog.js';
import { SavePrefab } from '../flow/save-prefab.js';
import { Segmented } from '../controls/segmented.js';
import { LengthCounter } from '../controls/length-counter.js';
import { Dropdown } from '../../ui/dropdown.js';
import { buildLook } from '../../presentation/look.js';
import { Mark } from '../../presentation/mark-icons.js';
import { useLanguage } from '../../i18n/language.js';
import { layerOf } from '../look/layer.js';
import { answerMark, mergePresentationTexts, ROUND_PARTS, type RoundGraphic } from '@party/contracts';
import { makeRoundOwn } from './round-parts.js';
import { measureTextPlacement } from './fields/text-box-handles.js';
import { Icon, sceneIcon, type IconName } from '../controls/icons.js';
import { WheelOfScene } from '../shell/show-settings.js';
import { PlacesFields } from './fields/places-fields.js';
import { ChipsFields, sceneChips } from './fields/chips-fields.js';
import { CriteriaChoice, CriteriaFields } from './fields/criteria-fields.js';
import { AnswersFields, MostLikelyFields, WhoWroteFields } from './fields/answers-fields.js';
import { MinigameFields } from './fields/minigame-fields.js';
import { MinigameCard, NewMinigameSetUp } from '../minigame/card.js';
import { MinigameDrawConfiguration } from './minigame-configuration.js';
import { PoolConfiguration } from './pool-configuration.js';
import { DrawingFields } from './fields/drawing-fields.js';
import { DuelFields } from './fields/duel-fields.js';
import { GuessNumberFields } from './fields/guess-number-fields.js';
import { translate, useTexts, type TextKeyOf } from '../../i18n/texts.js';
import type { SceneContentTarget } from './text-edits.js';
import { SceneTextSettings } from './fields/text-boxes.js';
import { defaultSlideImagePlace, sceneSlideImages, setSlideImages } from './slide-image-edits.js';
import { SlideImageSettings } from './fields/slide-image-settings.js';
import { MediaField } from './fields/media-field.js';
import { musicSummary, SceneMusicFields } from './fields/music-fields.js';
import { DEFAULT_TEAM_NAMES, defaultTeamColor, isMinigameKey, MINIGAME_KEYS, TEAM_MINIGAMES, type MinigameKey } from '@party/contracts';
import { gameName } from '../../presentation/game-names.js';
import { isRoundScene, drawGameOf, isDrawScene, stageLabel, withDrawGame, isWheelScene, isEndTeamsScene, followingScenes, followsTeams, playsInTeams, cardText, connect, connectProblem, deleteScene, disconnect, isRoute, isVotable, optionsOf, quizKind, setRouteOptions, uniqueKey, updateStage, withQuizKind, WRITING_STARTERS, type Definition, type Node, type Option, type Stage } from '../model.js';

type Change = (next: Definition, group?: string) => void;
type PanelTab = 'content' | 'look' | 'moving' | 'media' | 'deciding' | 'points' | 'chips' | 'team' | 'play' | 'music' | 'notes';
const TAB_ICONS: Record<PanelTab, IconName> = { content: 'pencil', look: 'palette', moving: 'arrow-right', media: 'image', deciding: 'vote', points: 'trophy', chips: 'bookmark', team: 'shield', play: 'timer', music: 'music', notes: 'message-square-text' };
export type PanelChoice = { part: string; tab: PanelTab };
// In the current language; the editor redraws its panels when the language changes.
const t = (key: TextKeyOf<'editor-inspector'>, values?: Record<string, string | number>) => translate('editor-inspector', key, values);
const toSeconds = (ms: unknown) => typeof ms === 'number' ? String(Math.round(ms / 1000)) : '';
const toMs = (text: string) => { const value = Number(text); return text.trim() === '' ? null : Number.isFinite(value) ? Math.round(Math.min(3600, Math.max(1, value))) * 1000 : null; };
const points = (milli: unknown) => typeof milli === 'string' ? String(Number(milli) / 1000) : '';
const milli = (text: string) => { const value = Math.round(Number(text)); return Number.isFinite(value) && value >= 0 ? String(value * 1000) : '0'; };
export const sceneName = (definition: Definition, key: string) => { const node = definition.nodes.find(candidate => candidate.key === key); return node ? cardText(definition, node).title : key; };

/** What the Points group says when closed: the main points and, when set, the points by place. */
function pointsSummary(stage: Stage): string {
  const placesOf = (value: unknown) => { const parsed = PlacesSchema.safeParse(value); return parsed.success ? placePoints(parsed.data).map(entry => Number(entry) / 1000).join('/') : null; };
  const scoring = stage['scoring'] as { kind?: string; awardMilli?: string; places?: unknown } | undefined;
  const withPlaces = (main: string, value: unknown, label: string) => { const list = placesOf(value); return list ? t('withPlaces', { main, label, list }) : main; };
  const criteria = stage['criteria'] as JudgingCriterion[] | undefined;
  if (criteria && (stage.kind === 'challenge' || scoring?.kind === 'judged')) return t('criteriaSummary', { list: criteria.map(entry => `${entry.name} ${points(entry.awardMilli)}`).join(' · ') });
  if (stage.kind === 'collect' && scoring?.kind === 'judged') return withPlaces(t('upTo', { count: points((scoring as { maxAwardMilli?: string }).maxAwardMilli) }), scoring.places, t('placesL'));
  if (stage.kind === 'collect') return scoring?.kind === 'none' || !scoring ? t('noPoints') : withPlaces(t('pointsN', { count: points(scoring.awardMilli) }), scoring.places, t('fastestL'));
  if (stage.kind === 'challenge') return withPlaces(t('upTo', { count: points(stage['maxAwardMilli']) }), stage['places'], t('placesL'));
  if (stage.kind === 'whowrote') return t('whoWroteSummary', { right: points(stage['awardMilli']), fooled: points(stage['foolMilli']) });
  if (stage.kind === 'mostlikely') return t('likelySummary', { right: points(stage['awardMilli']) });
  if (stage.kind === 'aboutplayer') return t('aboutSummary', { right: points(stage['awardMilli']), known: points(stage['knownMilli']) });
  if (stage.kind === 'vote') return withPlaces(t('perVote', { count: points(stage['awardPerVoteMilli']) }), stage['places'], t('mostVotesL'));
  if (stage.kind === 'minigame') return t('placesList', { list: placesOf(stage['places']) ?? ((stage['placementMilli'] as string[] | undefined) ?? ['10000', '6000', '3000']).map(entry => Number(entry) / 1000).join('/') });
  if (stage.kind === 'duel') return t('duelSummary', { winner: placesOf(stage['places'])?.split('/')[0] ?? '10', bet: points(stage['betMilli']) });
  return '';
}
/** The round's *Make it my own* button (off until it is reworked; see OPEN_POINTS.md). */
const MAKE_ROUND_OWN = false as boolean;

const scoreboardShows = () => [{ value: 'players', label: t('showPlayers') }, { value: 'teams', label: t('showTeams') }, { value: 'both', label: t('showBoth') }] as const;

/**
 * Every field of one part (stage) of a scene, in groups: what players see and do
 * (open), the points, and who plays. The kind of scene (which minigame, how a
 * duel is won) is chosen when adding it, so it is shown here, not asked again.
 */
export function StageFields({ definition, node, index, onChange, addTeams, mediaOpen, editCurrentMedia, openMedia, closeMedia, textTarget, selectText, selectedImage, selectImage, selectMedia, selectedAnswer, readOnly, extra, problems = 0, tabMemory }: { extra?: ReactNode; problems?: number; definition: Definition; node: Node; index: number; onChange: Change; addTeams: (stage: Stage) => void; mediaOpen: boolean; editCurrentMedia: boolean; openMedia: () => void; closeMedia: () => void; textTarget: SceneContentTarget; selectText: (target: SceneContentTarget) => void; selectedImage: string | undefined; selectImage: (key?: string) => void; selectMedia?: (() => void) | undefined; selectedAnswer: string | undefined; readOnly: boolean;
  /** The chosen tab, kept by the Scene editor so it is still chosen after a selected item's own panel. */
  tabMemory?: [PanelChoice | undefined, (choice: PanelChoice | undefined) => void] }) {
  const rounds = useTexts('roundControls');
  const stage = node.stages[index]!; const group = `${node.key}:${index}`;
  const edit = (change: (current: Stage) => Stage, field = '') => onChange(updateStage(definition, node.key, index, change), `${group}:${field}`);
  // A Round scene in the standard graphic shows no media: only its own design does.
  const roundScene = isRoundScene(stage);
  const roundGraphic = roundScene && (stage['newRound'] as { style?: string }).style !== 'own';
  const inlineMedia = ['collect', 'challenge', 'info'].includes(stage.kind) && !roundGraphic;
  const images = sceneSlideImages(stage);
  const addSlidePicture = (item: LibraryItem) => {
    const key = uniqueKey('picture', images.map(image => image.key));
    edit(current => setSlideImages(current, [...sceneSlideImages(current),
      { key, id: item.id, ...defaultSlideImagePlace(images.length) }]), 'slide-images');
    selectImage(key);
    closeMedia();
  };
  const input = stage['input'] as { kind?: string; options?: AnswerOption[]; items?: Option[]; layout?: string; maxLength?: number; accept?: string[] } | undefined;
  const scoring = stage['scoring'] as { kind?: string; correctChoiceKey?: string; correctOrder?: string[]; awardMilli?: string; places?: Places } | undefined;
  // Optional points by place on a stage (or its scoring): left out entirely when switched off.
  const criteria = stage['criteria'] as JudgingCriterion[] | undefined;
  const withPlaces = <T extends Record<string, unknown>>(base: T, places: Places | undefined): T => { const copy: Record<string, unknown> = { ...base }; if (places) copy['places'] = places; else delete copy['places']; return copy as T; };
  const fastest = (legendFor: string) => <PlacesFields legend={t('extraFastest', { what: legendFor })} hint={t('extraFastestHint')} value={scoring?.places} onChange={places => edit(current => ({ ...current, scoring: withPlaces(scoring ?? {}, places) }), 'places')} />;
  const poolStage = stage.kind === 'duel' && (stage['contest'] as { kind?: string; game?: string } | undefined)?.game === 'eight-ball';
  const timed = !poolStage && !(stage.kind === 'duel' && stage['pick'] === 'teams') && !(stage.kind === 'route' && (stage['decide'] as { method?: string }).method === 'host') && stage.kind !== 'scoreboard' && stage.kind !== 'answers' && stage.kind !== 'teams' && !isWheelScene(stage);
  const graphRound = stage.kind === 'minigame' && stage['game'] === 'draw-the-graph';
  const openRound = stage.kind === 'collect' && (input?.kind === 'text' || input?.kind === 'media' || input?.kind === 'drawing');
  // A Vote scene that votes on this round: it then gives no points of its own.
  // …or a Who wrote this? scene that guesses its answers (its names wait for that scene).
  const votedOn = definition.nodes.some(other => other.stages.some(part => (part.kind === 'vote' && (part['source'] as { nodeKey?: string; stageKey?: string } | undefined)?.nodeKey === node.key && (part['source'] as { stageKey?: string }).stageKey === stage.key)
    || ((part.kind === 'whowrote' || part.kind === 'aboutplayer') && ((part['sources'] as { nodeKey?: string; stageKey?: string }[] | undefined) ?? []).some(source => source.nodeKey === node.key && source.stageKey === stage.key))));
  const hasPoints = openRound || (stage.kind === 'collect' && (input?.kind === 'choice' || input?.kind === 'order' || input?.kind === 'number')) || stage.kind === 'challenge' || stage.kind === 'vote' || stage.kind === 'whowrote' || stage.kind === 'aboutplayer' || stage.kind === 'mostlikely' || (stage.kind === 'duel' && !poolStage) || (stage.kind === 'minigame' && stage['game'] !== 'lucky-doors');
  const hasPlay = ['collect', 'challenge', 'vote', 'minigame'].includes(stage.kind);
  const voting = stage['voteMode'] === 'multi' || stage['voteMode'] === 'ranked' ? stage['voteMode'] : 'single';
  const incoming = definition.edges.filter(edge => edge.to === node.key);
  const hasTeamSetup = node.stages.slice(0, index).some(part => part.kind === 'teams') ||
    (node.key !== definition.startNodeKey && incoming.length > 0 && incoming.every(edge =>
      definition.nodes.find(candidate => candidate.key === edge.from)?.stages.some(part => part.kind === 'teams')));
  const b = useTexts('editor-bar'); const panel = useTexts('scene-panel');
  const routeVotes = stage.kind === 'route' && (stage['decide'] as { method?: string }).method !== 'draw';
  const quiz = stage.kind === 'collect' && input?.kind === 'choice';
  // The timer sits with the players (or with who decides), except on a quiz question, where it is part of the question.
  // An info scene says how it moves on in its Content tab (board SceneType: Moving on), so it has no Players & time tab.
  const timerApart = (hasPlay && !quiz) || routeVotes;
  const timerField = timed && stage.kind !== 'minigame' && <><label className="ed-inline">{t(stage.kind === 'duel' ? 'bettingTime' : isDrawScene(stage) ? 'drawTimer' : 'timer')}
        <span className="ed-unit"><input type="number" inputMode="numeric" min={1} max={3600}
          placeholder={t('none')} value={toSeconds(stage.durationMs)}
          onChange={event => edit(current => ({ ...current, durationMs: toMs(event.target.value) }), 'timer')} />{t('sec')}</span></label>
    {/* A challenge's clock can wait for the host (Start the clock), then shows big on the shared screen. */}
    {stage.kind === 'challenge' && Boolean(stage.durationMs) && <>
      <Segmented label={t('clockStart')} value={stage['clockStart'] === 'host' ? 'host' : 'opens'} choices={[{ value: 'opens', label: t('clockOpens') }, { value: 'host', label: t('clockHost') }]}
        onChange={value => edit(current => { const next: Stage = { ...current }; if (value === 'host') next['clockStart'] = 'host'; else delete next['clockStart']; return next; }, 'clock-start')} />
      {stage['clockStart'] === 'host' && <p className="hint">{t('clockHostHint')}</p>}</>}</>;
  const whoPlays = hasPlay && !graphRound && !(stage.kind === 'minigame' && isSharedPrediction(String(stage['game'])));
  const hasMedia = (inlineMedia || !readOnly) && !roundGraphic;
  // A Round scene (owner, 13 Dec 2026): Round (its name, what it shows, its texts), Design (round graphic or own design; not “Look”, the editor's Look view) and Moving on.
  const tabs = (roundScene ? [
    ['content', b('tabRound'), b('tipRound')], ['look', b('tabDesign'), b('tipRoundLook')], ['moving', panel('movingOn'), b('tipMoving')],
    ...(hasMedia ? [['media', b('tabMedia'), b('tipMedia')]] : []),
    ['music', b('tabMusic'), b('tipMusic')], ['notes', b('tabNotes'), b('tipNotes')],
  ] : [
    ['content', b(quiz ? 'tabQuestion' : stage.kind === 'minigame' ? 'tabGame' : stage.kind === 'teams' ? 'tabTeams' : 'tabContent'), b(stage.kind === 'teams' ? 'tipTeams' : stage.kind === 'minigame' ? 'tipGame' : 'tipContent')],
    ...(hasMedia ? [['media', b('tabMedia'), b('tipMedia')]] : []),
    ...(routeVotes ? [['deciding', b('tabDeciding'), b('tipDeciding')]] : []),
    ...(hasPoints ? [['points', b('tabPoints'), b('tipPoints')]] : []),
    ...(sceneChips(stage).length ? [['chips', b('tabChips'), b('tipChips')]] : []),
    ...(whoPlays && playsInTeams(definition, node.key, stage) ? [['team', b('tabTeam'), b('tipTeam')]] : []),
    ...(whoPlays || (timerApart && timed && !routeVotes) ? [['play', b('tabPlay'), b('tipPlay')]] : []),
    ['music', b('tabMusic'), b('tipMusic')], ['notes', b('tabNotes'), b('tipNotes')],
  ]) as [PanelTab, string, string][];
  const movingOn = <section className="panel-group" aria-label={panel('movingOn')}>{!roundScene && <h3 className="panel-group-head">{panel('movingOn')}</h3>}
        <Segmented label={panel('movesOn')} value={stage.durationMs ? 'timer' : 'host'} choices={[{ value: 'host', label: panel('hostContinues') }, { value: 'timer', label: panel('afterTimer') }]}
          onChange={value => edit(current => {
            // A Round scene moves on by itself after its seconds; other info scenes only show the countdown.
            const next: Stage = { ...current }; const round = current['newRound'] as Record<string, unknown> | undefined;
            if (value === 'timer') { next.durationMs = current.durationMs || (round ? 5000 : 30_000); if (round) next['newRound'] = { ...round, auto: true }; }
            else { next.durationMs = null; if (round) { const { auto: _auto, ...rest } = round; next['newRound'] = rest; } }
            return next; }, 'timer')} />
        {Boolean(stage.durationMs) && <label className="ed-inline">{panel('shownFor')}<span className="ed-unit"><input type="number" inputMode="numeric" min={1} max={3600}
          value={toSeconds(stage.durationMs)} onChange={event => { const ms = toMs(event.target.value); if (ms) edit(current => ({ ...current, durationMs: ms }), 'timer'); }} />{panel('sec')}</span></label>}
      </section>;
  // On phones: a scene with a lot of text can keep it on the shared screen. Answers, votes and games stay on the phones.
  const phonesShow = <section className="panel-group" aria-label={panel('onPhones')}><h3 className="panel-group-head">{panel('onPhones')}</h3>
    <Segmented label={panel('phonesShow')} value={stage['phoneShows'] === 'title' || stage['phoneShows'] === 'nothing' ? stage['phoneShows'] : 'everything'}
      choices={[{ value: 'everything', label: panel('phonesEverything') }, { value: 'title', label: panel('phonesTitle') }, { value: 'nothing', label: panel('phonesNothing') }]}
      onChange={value => edit(current => { const next: Stage = { ...current }; if (value === 'everything') delete next['phoneShows']; else next['phoneShows'] = value; return next; }, 'phone-shows')} />
    <p className="hint">{panel(stage['phoneShows'] === 'nothing' ? 'phonesNothingHint' : stage['phoneShows'] === 'title' ? 'phonesTitleHint' : 'phonesEverythingHint')}</p>
  </section>;
  // A round graphic on phones (owner, 16 Dec 2026): the graphic itself, or “Eyes on the screen” (board MPhone_zoom) while it plays.
  const graphicOnPhones = <section className="panel-group" aria-label={panel('onPhones')}><h3 className="panel-group-head">{panel('onPhones')}</h3>
    <Segmented label={panel('phonesShow')} value={stage['phoneShows'] === 'nothing' ? 'nothing' : 'everything'}
      choices={[{ value: 'everything', label: panel('phonesGraphic') }, { value: 'nothing', label: panel('phonesEyes') }]}
      onChange={value => edit(current => { const next: Stage = { ...current }; if (value === 'everything') delete next['phoneShows']; else next['phoneShows'] = 'nothing'; return next; }, 'phone-shows')} />
    <p className="hint">{panel(stage['phoneShows'] === 'nothing' ? 'phonesEyesHint' : 'phonesGraphicHint')}</p>
  </section>;
  const ownChoice = useState<PanelChoice>();
  const [chosen, setChosen] = tabMemory ?? ownChoice;
  // The open tab stays open on the next scene that has it (owner, 15 Dec 2026: Points stays Points while you go through scenes).
  const tab = chosen && tabs.some(entry => entry[0] === chosen.tab) ? chosen.tab : 'content';
  const setTab = (next: PanelTab) => setChosen({ part: group, tab: next });
  // A text or an answer picked on the canvas is edited on the first tab; a picture or Add media opens the Media tab.
  const picked = `${textTarget}|${selectedAnswer ?? ''}`; const lastPicked = useRef(picked);
  useEffect(() => { if (lastPicked.current !== picked) { lastPicked.current = picked; setChosen(undefined); } }, [picked]);
  useEffect(() => { if ((mediaOpen || selectedImage) && hasMedia) setChosen({ part: group, tab: 'media' }); }, [mediaOpen, selectedImage]);
  const tabKeys = (event: React.KeyboardEvent) => {
    const at = tabs.findIndex(entry => entry[0] === tab); const to = event.key === 'ArrowRight' ? at + 1 : event.key === 'ArrowLeft' ? at - 1 : event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : -1;
    const next = tabs[(to + tabs.length) % tabs.length]; if (to === -1 && event.key !== 'ArrowLeft' || !next) return;
    event.preventDefault(); setTab(next[0]); (event.currentTarget.querySelector(`[data-tab="${next[0]}"]`) as HTMLElement | null)?.focus();
  };
  return <div className="stage-fields">
    <div className="panel-tabs" role="tablist" aria-label={b('settingsFor')} onKeyDown={tabKeys}>{tabs.map(([key, label, tip]) =>
      <button key={key} type="button" role="tab" id={`${group}-tab-${key}`} data-tab={key} aria-selected={tab === key} aria-controls={`${group}-panel`} tabIndex={tab === key ? 0 : -1} title={`${label} · ${tip}`} aria-label={label} onClick={() => setTab(key)}>
        {/* An icon per tab, the open one also named (owner, 15 Dec 2026: the names fell off the panel); one row, the open tab's name
            shortened when the row is full (owner, 16 Dec 2026: no second row). */}
        <Icon name={TAB_ICONS[key]} size={15} />{tab === key && <span className="panel-tab-name">{label}</span>}{key === 'content' && problems > 0 && <span className="panel-tab-dot" role="img" aria-label={b('hasProblem')} />}</button>)}</div>
    <div className={`panel-tab-body tab-${tab}`} role="tabpanel" id={`${group}-panel`} aria-labelledby={`${group}-tab-${tab}`}>
    {tab === 'look' && roundScene && <><RoundFields part="look" stage={stage} edit={edit} readOnly={Boolean(readOnly)} />{roundGraphic ? graphicOnPhones : phonesShow}</>}
    {tab === 'moving' && roundScene && movingOn}
    {tab === 'content' && <>
      {stage.kind === 'duel' && !poolStage && <DuelFields part="card" stage={stage} onChange={(next, field) => edit(() => next, field)} />}
      {stage.kind === 'minigame' && !Array.isArray(stage['draw']) && <><MinigameCard key={`${node.key}:${stage.key}`} definition={definition} nodeKey={node.key} index={index} onChange={onChange} /><h3 className="panel-group-head">{b('onScreens')}</h3>
        <MinigameTitle stage={stage} readOnly={readOnly} onChange={prompt => edit(current => ({ ...current, prompt }), 'prompt')} /></>}
      {stage.kind === 'info' && textTarget !== 'titleStyle' && <label className="info-title">{t('title')}<input value={String(stage.title ?? '')} maxLength={120} disabled={readOnly}
        onChange={event => edit(current => ({ ...current, title: event.target.value }), 'title')} /></label>}
      {/* A Round scene (owner, 13 Dec 2026): it starts the round and is its intro; the round lasts until the next one. */}
      {roundScene && <RoundFields part="round" stage={stage} edit={edit} readOnly={Boolean(readOnly)} />}
      {/* A show scene such as the game's start can be drawn in a round graphic (owner, 15 Dec 2026), without being a round. */}
      {stage.kind === 'info' && !roundScene && !isWheelScene(stage) && <SceneGraphicField stage={stage} edit={edit} readOnly={Boolean(readOnly)} />}
      <SceneTextSettings key={group} stage={stage} selectedTarget={textTarget} onSelect={selectText} edit={edit} readOnly={readOnly} />
      {stage.kind === 'collect' && input?.kind === 'text' && textTarget === 'promptStyle' && <div className="writing-starters" role="group" aria-label={t('writingStarters')}>
        <p className="field-title">{t('writingStarters')}</p>
        <div>{WRITING_STARTERS.map(starter => <button key={starter.key} type="button" className="starter-chip" title={starter.prompt}
          onClick={() => edit(current => ({ ...current, prompt: starter.prompt }), 'writing-starter')}>{starter.name}</button>)}</div>
      </div>}
      {['info', 'collect', 'challenge', 'vote'].includes(stage.kind) && !roundScene && phonesShow}
      {/* A scene from before the Round scene that starts a round itself: it can only be switched off here. */}
      {stage.kind !== 'info' && Boolean(stage['newRound']) && <section className="panel-group" aria-label={panel('roundGroup')}><h3 className="panel-group-head">{panel('roundGroup')}</h3>
        <label className="choice"><input type="checkbox" checked disabled={readOnly}
          onChange={() => edit(current => { const next: Stage = { ...current }; delete next['newRound']; return next; }, 'new-round')} />{panel('startsRound')}</label>
        <p className="hint">{panel('oldRoundHint')}</p>
      </section>}
      {!timerApart && !quiz && stage.kind !== 'info' && timerField}
      {isEndTeamsScene(stage) && <p className="hint">{t('endTeamsHint')}</p>}
      {stage.kind === 'info' && !isWheelScene(stage) && !roundScene && movingOn}

      {stage.kind === 'collect' && input?.kind === 'choice' && <QuizAnswerFields definition={definition} node={node} index={index} input={input} scoring={scoring} timerField={!timerApart && timed ? toSeconds(stage.durationMs) : null}
        readOnly={Boolean(readOnly)} edit={edit} />}
      {stage.kind === 'collect' && input?.kind === 'order' && <fieldset><legend>{t('itemsOrder')}</legend>
        {(input.items ?? []).map((item, position) => <div key={item.key} className="option-row">
          <span className="order-number">{position + 1}.</span>
          <input data-placeholders="" aria-label={t('item', { number: position + 1 })} value={item.label} maxLength={240} onChange={event => edit(current => ({ ...current, input: { ...input, items: input.items!.map(entry => entry.key === item.key ? { ...entry, label: event.target.value } : entry) } }), `item-${item.key}`)} />
          <button className="icon-button" aria-label={t('moveItemUp', { number: position + 1 })} disabled={position === 0} onClick={() => edit(current => { const items = [...input.items!]; [items[position - 1], items[position]] = [items[position]!, items[position - 1]!]; return { ...current, input: { ...input, items }, scoring: { ...scoring, kind: 'correct-order', correctOrder: items.map(entry => entry.key) } }; })}>↑</button>
          <button className="icon-button danger-icon" aria-label={t('removeItem', { number: position + 1 })} disabled={(input.items ?? []).length <= 2} onClick={() => edit(current => { const items = input.items!.filter(entry => entry.key !== item.key); return { ...current, input: { ...input, items }, scoring: { ...scoring, kind: 'correct-order', correctOrder: items.map(entry => entry.key) } }; })}>×</button></div>)}
        <button className="small-button" disabled={(input.items ?? []).length >= 8} onClick={() => edit(current => { const items = [...input.items!, { key: uniqueKey('item', input.items!.map(entry => entry.key)), label: t('newItem') }]; return { ...current, input: { ...input, items }, scoring: { ...scoring, kind: 'correct-order', correctOrder: items.map(entry => entry.key) } }; })}>{t('addItem')}</button>
        <p className="hint">{t('shuffled')}</p>
      </fieldset>}
      {stage.kind === 'collect' && input?.kind === 'number' && <GuessNumberFields stage={stage} edit={edit} readOnly={Boolean(readOnly)} />}
      {stage.kind === 'collect' && input?.kind === 'text' && <label className="ed-inline">{t('longest')}<span className="ed-unit"><input type="number" min={1} max={2000} value={input.maxLength ?? 240} onChange={event => edit(current => ({ ...current, input: { ...input, maxLength: Math.max(1, Math.min(2000, Math.round(Number(event.target.value) || 1))) } }), 'length')} />{t('chars')}</span></label>}
      {stage.kind === 'collect' && input?.kind === 'media' && <fieldset><legend>{t('mayUpload')}</legend><div className="ed-checks">{(['image', 'gif', 'video'] as const).map(kind => <label key={kind} className="choice"><input type="checkbox" checked={(input.accept ?? []).includes(kind)}
        disabled={(input.accept ?? []).length === 1 && (input.accept ?? []).includes(kind)}
        onChange={event => edit(current => ({ ...current, input: { ...input, accept: event.target.checked ? [...(input.accept ?? []), kind] : (input.accept ?? []).filter(entry => entry !== kind) } }))} />{t(({ image: 'pictures', gif: 'gifs', video: 'videos' } as const)[kind])}</label>)}</div></fieldset>}
      {stage.kind === 'collect' && input?.kind === 'drawing' && <DrawingFields stage={stage} onChange={(next, field) => edit(() => next, field)} />}
      {stage.kind === 'vote' && <label>{t('voteOn')}<Dropdown value={`${(stage['source'] as { nodeKey: string }).nodeKey}/${(stage['source'] as { stageKey: string }).stageKey}`} placeholder={t('chooseSource')}
        onChange={value => { const [nodeKey, stageKey] = value.split('/'); edit(current => ({ ...current, source: { nodeKey, stageKey } })); }}
        options={definition.nodes.flatMap(other => other.stages.filter(isVotable).map(source => ({ value: `${other.key}/${source.key}`, label: `${sceneName(definition, other.key)}${other.stages.length > 1 ? t('partN', { number: other.stages.indexOf(source) + 1 }) : ''}` })))} /></label>}
      {stage.kind === 'vote' && <>
        <Segmented label={b('votesPerPlayer')} value={voting} onChange={voteMode => edit(current => ({ ...current, voteMode }), 'vote-mode')}
          choices={[{ value: 'single', label: b('voteOne') }, { value: 'multi', label: b('voteSeveral') }, { value: 'ranked', label: b('voteRanked') }]} />
        {voting !== 'single' && <label>{rounds('limit')}<input type="number" min={2} max={8} value={Number(stage['voteLimit'] ?? 3)}
          onChange={event => { const value = Number(event.target.value); if (Number.isInteger(value) && value >= 2 && value <= 8) edit(current => ({ ...current, voteLimit: value }), 'vote-limit'); }} /></label>}
      </>}
      {(stage.kind === 'vote' || (stage.kind === 'collect' && (input?.kind === 'media' || input?.kind === 'drawing'))) && <>
        <ResultCardsField stage={stage} edit={edit} />
      </>}
      {/* "Get ready" before this round: empty uses the game's countdown (Game settings › Host tools). */}
      {stage.kind === 'collect' && input && <label>{rounds('countdown')}
        <input type="number" min={0} max={15} value={typeof stage['countdownSeconds'] === 'number' ? stage['countdownSeconds'] : ''}
          placeholder={t('gameCountdown', { seconds: Number(definition['getReadySeconds'] ?? 0) })}
          onChange={event => { const raw = event.target.value; const value = Number(raw);
            if (raw === '') edit(current => { const { countdownSeconds: _gone, ...rest } = current; return rest as typeof current; }, 'countdown');
            else if (Number.isInteger(value) && value >= 0 && value <= 15) edit(current => ({ ...current, countdownSeconds: value }), 'countdown'); }} /></label>}
      {/* The totals, or Points this round (what the last scored round gave each player; players only). */}
      {stage.kind === 'scoreboard' && <Segmented label={t('scorePoints')} value={stage['round'] === true ? 'round' : 'total'} choices={[{ value: 'total', label: t('scoreTotals') }, { value: 'round', label: t('scoreRound') }]}
        onChange={value => edit(current => { const next: Stage = { ...current }; if (value === 'round') { next['round'] = true; next['show'] = 'players'; } else delete next['round']; return next; }, 'round')} />}
      {stage.kind === 'answers' && <AnswersFields definition={definition} stage={stage} edit={edit} />}
      {stage.kind === 'mostlikely' && <MostLikelyFields definition={definition} nodeKey={node.key} stage={stage} edit={edit} />}
      {(stage.kind === 'whowrote' || stage.kind === 'aboutplayer') && <WhoWroteFields definition={definition} nodeKey={node.key} stage={stage} edit={edit} />}
      {stage.kind === 'scoreboard' && stage['round'] !== true && <Segmented label={t('show')} value={String(stage['show'] ?? 'players')} choices={scoreboardShows()} onChange={show => edit(current => ({ ...current, show }), 'show')} />}
      {stage.kind === 'minigame' && !Array.isArray(stage['draw']) && <section className="panel-group game-rules" aria-label={b('rules')}><h3 className="panel-group-head">{b('rules')}</h3>
        <MinigameFields part="settings" definition={definition} node={node} index={index} onChange={onChange} /></section>}
      {stage.kind === 'minigame' && Array.isArray(stage['draw']) && <MinigameDrawConfiguration key={stage.key} definition={definition} node={node} index={index} onApply={next => onChange(updateStage(definition, node.key, index, () => next), `${node.key}:${index}:minigame-configuration`)} />}
      {poolStage ? <PoolConfiguration key={`${node.key}:${stage.key}`} stage={stage} onChange={(next, field) => edit(() => next, field)}
        addTeams={hasTeamSetup ? undefined : addTeams} />
        : stage.kind === 'duel' && <DuelFields part="settings" stage={stage} onChange={(next, field) => edit(() => next, field)} />}
      {stage.kind === 'route' && <RouteFields part="options" definition={definition} node={node} stage={stage} onChange={onChange} />}
      {stage.kind === 'teams' && <PickTeamsFields definition={definition} node={node} stage={stage} onChange={(next, field) => edit(() => next, field)} />}
      {isWheelScene(stage) && <WheelOfScene definition={definition} stage={stage} onChange={onChange} onStage={change => edit(change, 'spin')} />}
      {extra}
    </>}
    {/* The scene's picture, video or song and the pictures on the slide: a tab of their own (owner, 13 Dec 2026). */}
    {tab === 'media' && <MediaField stage={stage} inline={inlineMedia} open={mediaOpen} editCurrent={editCurrentMedia} onOpen={openMedia} onClose={closeMedia}
      context={`${translate('editor-media', 'forGame', { game: definition.title })} · ${stageLabel(stage)}`}
      onSlideImage={images.length < MAX_SLIDE_IMAGES ? addSlidePicture : undefined} onSettings={selectMedia} onChange={next => edit(() => next, 'media')}>
      {!readOnly && <SlideImageSettings key={`pictures-${group}`} stage={stage} selected={selectedImage} select={selectImage} edit={edit} />}
    </MediaField>}
    {tab === 'deciding' && <>
      <RouteFields part="deciding" definition={definition} node={node} stage={stage} onChange={onChange} />
      {timed && timerField}
    </>}
    {tab === 'notes' && <>
      <label>{t('hostScript')}<textarea data-placeholders="" rows={4} maxLength={MAX_HOST_NOTES_LENGTH} value={String(stage['hostNotes'] ?? '')}
        placeholder={t('hostNotesPlaceholder')} onChange={event => {
          const value = event.target.value;
          edit(current => {
            const next = { ...current };
            if (value.length) next['hostNotes'] = value;
            else delete next['hostNotes'];
            return next;
          }, 'hostNotes');
        }} /></label>
      <p className="hint">{t('hostNotesHint')}</p>
      <LanguageRows definition={definition} onChange={onChange} readOnly={readOnly} />
    </>}
    {tab === 'chips' && <ChipsFields stage={stage} edit={edit} readOnly={readOnly} />}
    {tab === 'team' && <TeamAnswerFields definition={definition} node={node} index={index} onChange={onChange} />}
    {tab === 'points' && hasPoints && <>
      {/* Where in the world? says its own line (its points are by distance, board 09). */}
      {stage['game'] !== 'where-in-the-world' && <p className="panel-summary">{pointsSummary(stage)}</p>}
      {stage.kind === 'collect' && input?.kind === 'choice' && <>
        <Segmented label={t('scoring')} stacked value={scoring?.kind === 'correct-choice' ? 'correct' : 'none'} choices={[{ value: 'correct', label: t('correctGives') }, { value: 'none', label: t('noPoints'), hint: t('opinion') }]}
          onChange={value => edit(current => ({ ...current, scoring: value === 'correct' ? { kind: 'correct-choice', correctChoiceKey: input.options![0]!.key, awardMilli: '10000' } : { kind: 'none' } }))} />
        {scoring?.kind === 'correct-choice' && <><label className="ed-inline">{t('pointsCorrect')}<input type="number" min={0} value={points(scoring.awardMilli)} onChange={event => edit(current => ({ ...current, scoring: { ...scoring, awardMilli: milli(event.target.value) } }), 'points')} /></label>{fastest(t('correctAnswers'))}</>}
      </>}
      {stage.kind === 'collect' && input?.kind === 'order' && scoring?.kind === 'correct-order' && <>
        <label className="ed-inline">{t('pointsOrder')}<input type="number" min={0} value={points(scoring.awardMilli)} onChange={event => edit(current => ({ ...current, scoring: { ...scoring, awardMilli: milli(event.target.value) } }), 'points')} /></label>
        {fastest(t('correctOrders'))}</>}
      {stage.kind === 'collect' && input?.kind === 'number' && <>
        <Segmented label={t('scoring')} stacked value={scoring?.kind === 'closest-number' ? 'closest' : 'none'} choices={[{ value: 'closest', label: t('closestGives') }, { value: 'none', label: t('estimateOnly'), hint: t('estimateHint') }]}
          onChange={value => edit(current => { const range = current['input'] as { min: number; max: number }; return { ...current, scoring: value === 'closest' ? { kind: 'closest-number', answer: range.min, awardMilli: '10000' } : { kind: 'none' } }; }, 'scoring')} />
        {scoring?.kind === 'closest-number' && <><label className="ed-inline">{t('pointsClosest')}<input type="number" min={0} value={points(scoring.awardMilli)} onChange={event => edit(current => ({ ...current, scoring: { ...scoring, awardMilli: milli(event.target.value) } }), 'points')} /></label>
          <p className="hint">{t('pointsClosestHint')}</p>
          <PlacesFields legend={t('extraClosest')} hint={t('extraFastestHint')} value={scoring.places} onChange={places => edit(current => ({ ...current, scoring: withPlaces(scoring, places) }), 'places')} /></>}
      </>}
      {openRound && <>
        <Segmented label={t('scoring')} stacked value={scoring?.kind === 'judged' ? 'host' : 'none'} choices={[{ value: 'none', label: t('openNone'), hint: t('openNoneHint') }, { value: 'host', label: t('openHost'), hint: t('openHostHint') }]}
          onChange={value => { if (value === 'host' && votedOn) return; edit(current => { const { criteria: _old, ...rest } = current; return { ...rest, scoring: value === 'host' ? { kind: 'judged', maxAwardMilli: '10000' } : { kind: 'none' } }; }, 'scoring'); }} />
        {votedOn && scoring?.kind !== 'judged' && <p className="hint">{t('votedOn')}</p>}
        {scoring?.kind === 'judged' && <>
          <CriteriaChoice value={criteria} onChange={next => edit(current => { const { criteria: _old, ...rest } = current; return next ? { ...rest, criteria: next, scoring: withPlaces(scoring, undefined) } : rest; }, 'criteria')} />
          {criteria ? <CriteriaFields value={criteria} onChange={next => edit(current => ({ ...current, criteria: next }), 'criteria')} /> : <>
          <label className="ed-inline">{t('mostHost')}<input type="number" min={0} value={points((scoring as { maxAwardMilli?: string }).maxAwardMilli)} onChange={event => edit(current => ({ ...current, scoring: { ...scoring, maxAwardMilli: milli(event.target.value) } }), 'points')} /></label>
          <PlacesFields legend={t('byPlace')} hint={t('byPlaceHint')} value={scoring.places} onChange={places => edit(current => ({ ...current, scoring: withPlaces(scoring, places) }), 'places')} /></>}</>}
      </>}
      {stage.kind === 'challenge' && <>
        <CriteriaChoice value={criteria} onChange={next => edit(current => { const { criteria: _old, ...rest } = current; return next ? { ...withPlaces(rest, undefined), criteria: next } : rest; }, 'criteria')} />
        {criteria ? <CriteriaFields value={criteria} onChange={next => edit(current => ({ ...current, criteria: next }), 'criteria')} /> : <>
        <label className="ed-inline">{t('mostHost')}<input type="number" min={0} value={points(stage['maxAwardMilli'])} onChange={event => edit(current => ({ ...current, maxAwardMilli: milli(event.target.value) }), 'points')} /></label>
        <PlacesFields legend={t('byPlace')} hint={t('byPlaceHint')} value={stage['places'] as Places | undefined} onChange={places => edit(current => withPlaces(current, places), 'places')} /></>}</>}
      {stage.kind === 'vote' && <>
        <label className="ed-inline">{t('perVoteLabel')}<input type="number" min={0} value={points(stage['awardPerVoteMilli'])} onChange={event => edit(current => ({ ...current, awardPerVoteMilli: milli(event.target.value) }), 'points')} /></label>
        <PlacesFields legend={t('extraVoted')} hint={t('extraVotedHint')} value={stage['places'] as Places | undefined} onChange={places => edit(current => withPlaces(current, places), 'places')} /></>}
      {stage.kind === 'whowrote' && <>
        <label className="ed-inline">{t('whoWroteRight')}<input type="number" min={0} value={points(stage['awardMilli'])} onChange={event => edit(current => ({ ...current, awardMilli: milli(event.target.value) }), 'points')} /></label>
        <label className="ed-inline">{t('whoWroteFooled')}<input type="number" min={0} value={points(stage['foolMilli'])} onChange={event => edit(current => ({ ...current, foolMilli: milli(event.target.value) }), 'points')} /></label>
        <p className="hint">{t('whoWrotePointsHint')}</p></>}
      {stage.kind === 'mostlikely' && <>
        <label className="ed-inline">{t('likelyRight')}<input type="number" min={0} value={points(stage['awardMilli'])} onChange={event => edit(current => ({ ...current, awardMilli: milli(event.target.value) }), 'points')} /></label>
        <p className="hint">{t('likelyPointsHint')}</p></>}
      {stage.kind === 'aboutplayer' && <>
        <label className="ed-inline">{t('aboutRight')}<input type="number" min={0} value={points(stage['awardMilli'])} onChange={event => edit(current => ({ ...current, awardMilli: milli(event.target.value) }), 'points')} /></label>
        <label className="ed-inline">{t('aboutKnown')}<input type="number" min={0} value={points(stage['knownMilli'])} onChange={event => edit(current => ({ ...current, knownMilli: milli(event.target.value) }), 'points')} /></label>
        <p className="hint">{t('aboutPointsHint')}</p></>}
      {stage.kind === 'minigame' && <MinigameFields part="points" definition={definition} node={node} index={index} onChange={onChange} />}
      {stage.kind === 'duel' && <DuelFields part="points" stage={stage} onChange={(next, field) => edit(() => next, field)} />}
    </>}
    {tab === 'play' && <>
      {timed && timerField}
      {whoPlays && <section className="panel-group" aria-label={t('whoPlays')}><PlayFields definition={definition} node={node} index={index} onChange={onChange} /></section>}
    </>}
    {tab === 'music' && <><p className="panel-summary">{musicSummary(stage)}</p><SceneMusicFields stage={stage} definition={definition}
      onChange={next => edit(() => next, 'music')} onPlaylistChange={onChange} /></>}
    </div>
  </div>;
}

/**
 * A Pick teams scene: how many teams, how they are made, captains, and (when teams are made again) what happens
 * to the team scores. The rounds after it play in these teams when their "Who plays" says so.
 */
/** Which of a Pick teams scene's steps the panel is for (the scene bar's Make teams › Set up › Final teams); none: all of it. */
export const TeamPartContext = createContext<'make' | 'setup' | 'final' | undefined>(undefined);
export function PickTeamsFields({ definition, node, stage, onChange, part: own }: { definition: Definition; node: Node; stage: Stage; onChange: (next: Stage, field: string) => void; part?: 'make' | 'setup' | 'final' }) {
  const chosen = useContext(TeamPartContext); const part = own ?? chosen;
  const shows = (which: 'make' | 'setup' | 'final') => !part || part === which;
  const form = stage['form'] as Form; const set = (key: string, value: unknown) => { const copy: Stage = { ...stage }; if (value === undefined) delete copy[key]; else copy[key] = value; onChange(copy, key); };
  // Making teams again later in the game: the team scores can start over or carry on.
  const again = definition.nodes.some(other => other.key !== node.key && other.stages.some(part => part.kind === 'teams'));
  return <>
    {shows('make') && <>
    <FormFields form={form} onChange={next => set('form', withNames(next))} />
    <TeamNameFields form={form} onChange={next => set('form', next)} />
    </>}
    {shows('setup') && <>
    <label className="choice"><input type="checkbox" checked={stage['captains'] === true} onChange={event => set('captains', event.target.checked ? true : undefined)} />{t('captains')}</label>
    {stage['captains'] === true && <CaptainPickField form={form} onChange={next => set('form', next)} />}
    <Segmented label={t('colorsBy')} value={form.colors === 'teams' ? 'teams' : 'host'} choices={[{ value: 'host', label: t('colorsHost') }, { value: 'teams', label: t('colorsTeams') }]}
      onChange={value => { const next = { ...form }; if (value === 'teams') next.colors = 'teams'; else delete next.colors; set('form', next); }} />
    {form.colors === 'teams' && <p className="hint">{t('colorsHint')}</p>}
    <Segmented label={t('namesBy')} value={form.naming === 'teams' ? 'teams' : 'host'} choices={[{ value: 'host', label: t('namesHost') }, { value: 'teams', label: t('namesTeams') }]}
      onChange={value => { const next = { ...form }; if (value === 'teams') next.naming = 'teams'; else delete next.naming; set('form', next); }} />
    {form.naming === 'teams' && <p className="hint">{t('namesHint')}</p>}
    </>}
    {shows('final') && <>
    <label className="choice"><input type="checkbox" checked={stage['follow'] === true} onChange={event => set('follow', event.target.checked ? true : undefined)} />{t('followTeams')}</label>
    <p className="hint">{t(stage['follow'] !== true ? 'followOffHint' : stage['captains'] === true ? 'followCaptainsHint' : 'followHint')}</p>
    {again && <Segmented label={t('scoresAgain')} stacked value={String(stage['carryover'] ?? 'fresh')} choices={carryover()} onChange={value => set('carryover', value === 'fresh' ? undefined : value)} />}
    <p className="hint">{t('teamsHint')}</p>
    </>}
    <TeamScreenFields stage={stage} form={form} part={part} onChange={next => set('teamScreen', next)} />
  </>;
}

/**
 * A Pick teams scene's own words on the shared screen (owner, 16 Dec 2026): the small line and heading of the step the
 * panel is for (Final teams: its small line; its heading is the scene title), the steps chip's names and a switch to hide it.
 * An empty field keeps the standard words, shown greyed as its placeholder.
 */
function TeamScreenFields({ stage, form, part, onChange }: { stage: Stage; form: Form; part: 'make' | 'setup' | 'final' | undefined; onChange: (next: TeamScreen | undefined) => void }) {
  const own = (stage['teamScreen'] ?? {}) as TeamScreen;
  const rules = { answers: stage['captains'] === true ? 'captain' : 'everyone', captainPick: (form as { captainPick?: string }).captainPick, formation: form.formation ?? 'random' } as Parameters<typeof standardHeading>[0];
  const save = (next: TeamScreen) => { const clean = JSON.parse(JSON.stringify(next)) as TeamScreen;
    for (const key of ['make', 'setup', 'final'] as const) if (clean[key] && !Object.keys(clean[key]!).length) delete clean[key];
    if (clean.steps && !clean.steps.some(Boolean)) delete clean.steps;
    onChange(Object.keys(clean).length ? clean : undefined); };
  const text = (value: string) => value.trim() ? value : undefined;
  const words = (step: 'make' | 'setup' | 'final') => { const [kick, title] = standardHeading(rules, step);
    const mine = own[step] as { kick?: string; title?: string } | undefined;
    return <div className="team-screen-words">
      <label>{t('teamScreenKick')}<input value={mine?.kick ?? ''} placeholder={step === 'final' ? translate('play', 'tpKickFinal') : kick} maxLength={40}
        onChange={event => save({ ...own, [step]: { ...mine, kick: text(event.target.value) } })} /></label>
      {step !== 'final' && <label>{t('teamScreenTitle')}<input value={mine?.title ?? ''} placeholder={title} maxLength={120}
        onChange={event => save({ ...own, [step]: { ...mine, title: text(event.target.value) } })} /></label>}
    </div>; };
  const steps = [0, 1, 2].map(index => own.steps?.[index] ?? '');
  return <fieldset className="team-screen-fields"><legend>{t('teamScreenWords')}</legend>
    {(['make', 'setup', 'final'] as const).filter(step => !part || part === step).map(step => <Fragment key={step}>{words(step)}</Fragment>)}
    <p className="hint">{t('teamScreenHint')}</p>
    <label className="choice"><input type="checkbox" checked={!own.hideSteps} onChange={event => save({ ...own, hideSteps: event.target.checked ? undefined : true })} />{t('teamStepsShow')}</label>
    {!own.hideSteps && <div className="team-screen-steps" role="group" aria-label={t('teamSteps')}>{steps.map((name, index) =>
      <label key={index}>{t('teamStepName', { number: index + 1 })}<input value={name} placeholder={stepName(index)} maxLength={24}
        onChange={event => save({ ...own, steps: steps.map((other, at) => at === index ? event.target.value : other) })} /></label>)}</div>}
  </fieldset>;
}

const formCount = (form: Form) => form.split.kind === 'count' ? form.split.teams : form.split.sizes.length;
/** Own team names follow the number of teams: a new team gets a standard name nobody uses yet. */
function withNames(form: Form): Form {
  if (!form.names) return form;
  const names = form.names.slice(0, formCount(form));
  for (const name of DEFAULT_TEAM_NAMES) { if (names.length >= formCount(form)) break; if (!names.some(taken => taken.toLowerCase() === name.toLowerCase())) names.push(name); }
  return { ...form, names };
}
/**
 * The team names of a Pick teams scene, one field per team. An empty field is the standard name (shown greyed);
 * all standard names again means no own names at all.
 */
/**
 * Board Minigame, On the screens: the title the screens show. Empty shows the game's own name (in grey) and saves it,
 * as a scene always has a title.
 */
function MinigameTitle({ stage, readOnly, onChange }: { stage: Stage; readOnly: boolean; onChange: (prompt: string) => void }) {
  const panel = useTexts('scene-panel');
  const standard = typeof stage['game'] === 'string' && isMinigameKey(stage['game']) ? gameName(stage['game']) : '';
  const saved = String(stage['prompt'] ?? '');
  const [typed, setTyped] = useState(saved === standard ? '' : saved);
  useEffect(() => setTyped(current => (current.trim() || standard) === saved ? current : saved === standard ? '' : saved), [saved, standard]);
  return <label>{panel('minigameTitle')}<input value={typed} placeholder={standard} maxLength={120} disabled={readOnly}
    onChange={event => { setTyped(event.target.value); onChange(event.target.value.trim() ? event.target.value : standard || saved); }} /></label>;
}

function TeamNameFields({ form, onChange }: { form: Form; onChange: (form: Form) => void }) {
  const count = formCount(form); const standard = DEFAULT_TEAM_NAMES.slice(0, count);
  const stored = Array.from({ length: count }, (_, index) => form.names?.[index] ?? standard[index]!);
  // What is typed, so a field can be empty for a moment; empty fields are saved as the standard name.
  const [typed, setTyped] = useState(() => stored.map((name, index) => name === standard[index] ? '' : name));
  const key = stored.join('|');
  useEffect(() => setTyped(stored.map((name, index) => name === standard[index] ? '' : name)), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const change = (index: number, value: string) => {
    const next = typed.map((name, at) => at === index ? value : name); setTyped(next);
    const names = next.map((name, at) => name.trim() || standard[at]!);
    const copy: Form = { ...form }; if (names.every((name, at) => name === standard[at])) delete copy.names; else copy.names = names;
    onChange(copy);
  };
  const shown = Array.from({ length: count }, (_, index) => (typed[index] ?? '').trim() || standard[index]!);
  const repeated = new Set(shown.map(name => name.toLowerCase())).size !== shown.length;
  const panel = useTexts('scene-panel');
  const [dragged, setDragged] = useState<number | null>(null);
  // Board SceneTypeTeams: a row per team (grip, its colour, its name, remove) and + Add team under them.
  const withTeams = (names: string[], split: Form['split']) => {
    const copy: Form = { ...form, split };
    const standardNow = DEFAULT_TEAM_NAMES.slice(0, names.length);
    if (names.every((name, at) => name === standardNow[at])) delete copy.names; else copy.names = names;
    onChange(copy);
  };
  const remove = (index: number) => {
    const names = shown.filter((_, at) => at !== index);
    withTeams(names, form.split.kind === 'count' ? { kind: 'count', teams: count - 1 } : { kind: 'sizes', sizes: form.split.sizes.filter((_, at) => at !== index) });
  };
  const add = () => {
    const name = DEFAULT_TEAM_NAMES.find(candidate => !shown.some(taken => taken.toLowerCase() === candidate.toLowerCase())) ?? `${count + 1}`;
    withTeams([...shown, name], form.split.kind === 'count' ? { kind: 'count', teams: count + 1 }
      : { kind: 'sizes', sizes: [...form.split.sizes.filter(size => size !== 'rest'), form.split.sizes.includes('rest') ? 'rest' : (form.split.sizes.at(-1) ?? 2)] });
  };
  const move = (from: number, to: number) => {
    if (to < 0 || to >= count || from === to) return;
    const names = [...shown]; const [name] = names.splice(from, 1); names.splice(to, 0, name!);
    withTeams(names, form.split);
  };
  return <fieldset className="team-name-fields answer-rows"><legend>{t('teamNames')}</legend>
    {Array.from({ length: count }, (_, index) => <div key={index} className={`option-row answer-row team-row${dragged === index ? ' dragging' : ''}`}
      onDragOver={event => { if (dragged !== null && dragged !== index) { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; } }}
      onDrop={event => { event.preventDefault(); if (dragged !== null) move(dragged, index); setDragged(null); }}>
      <button type="button" className="answer-grip" draggable aria-label={panel('moveTeam', { number: index + 1 })}
        onDragStart={event => { setDragged(index); event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', String(index)); }} onDragEnd={() => setDragged(null)}
        onKeyDown={event => { if (event.key === 'ArrowUp') { event.preventDefault(); move(index, index - 1); } else if (event.key === 'ArrowDown') { event.preventDefault(); move(index, index + 1); } }}><Icon name="grip" size={14} /></button>
      <span className="team-dot" aria-hidden="true" style={{ background: defaultTeamColor(shown[index]!, index) }} />
      <input aria-label={t('teamNameN', { number: index + 1 })} value={typed[index] ?? ''} placeholder={standard[index]} maxLength={30} onChange={event => change(index, event.target.value)} />
      <button type="button" className="icon-button danger-icon" disabled={count <= 2} aria-label={panel('removeTeam', { number: index + 1 })} onClick={() => remove(index)}><Icon name="x" size={14} /></button>
    </div>)}
    <button type="button" className="small-button team-add" disabled={count >= DEFAULT_TEAM_NAMES.length} onClick={add}><Icon name="plus" size={14} />{panel('addTeam')}</button>
    {repeated && <p role="alert" className="error">{t('sameNames')}</p>}
    <p className="hint">{t('teamNamesHint')}</p>
  </fieldset>;
}

// What happens to the team scores when teams are made again.
const carryover = () => [{ value: 'fresh', label: t('cFresh') }, { value: 'keep', label: t('cKeep') }, { value: 'members', label: t('cMembers') }, { value: 'redistribute', label: t('cRedistribute') }, { value: 'manual', label: t('cManual') }];
/** Solo or teams for one part; empty means it follows the game's setting. */
function PlayFields({ definition, node, index, onChange }: { definition: Definition; node: Node; index: number; onChange: Change }) {
  const stage = node.stages[index]!; const play = stage['play'] as { kind: string; lineup?: { kind: string; form?: Form; carryover?: string }; answers?: string; points?: string } | undefined;
  // Without a game-wide default (games made with Pick teams scenes), no setting means everyone for themselves.
  const gameDefault = Boolean(definition['play']); const b = useTexts('editor-bar');
  // After a Pick teams scene whose later scenes follow its teams: no setting means those teams (until End teams).
  const following = !gameDefault && followingScenes(definition).has(node.key);
  const mode = !play ? (gameDefault ? 'game-default' : following ? 'follow' : 'solo') : play.kind === 'solo' ? 'solo' : play.lineup?.kind ?? 'game';
  // A solo game has no teams to play in: that choice appears once the game has a Pick teams scene.
  const teamScenes = definition.nodes.some(other => other.stages.some(part => part.kind === 'teams'));
  const set = (next: unknown) => onChange(updateStage(definition, node.key, index, current => { const copy: Stage = { ...current }; if (next === undefined) delete copy['play']; else copy['play'] = next; return copy; }));
  const teamsWith = (lineup: unknown) => ({ kind: 'teams', lineup, answers: play?.answers ?? 'everyone', points: play?.points ?? 'both' });
  const defaultForm: Form = { split: { kind: 'count', teams: 2 }, formation: 'random' };
  return <fieldset className="plain-fields"><legend className="visually-hidden">{t('whoPlaysThis')}</legend>
    <Segmented label={t('whoPlays')} value={mode} choices={[
      ...(gameDefault ? [{ value: 'game-default', label: b('whoGame') }] : []), ...(following ? [{ value: 'follow', label: b('whoFollow') }] : []), { value: 'solo', label: b('whoSolo') },
      ...(teamScenes || mode === 'game' ? [{ value: 'game', label: b('whoTeams') }] : []),
      { value: 'round', label: b('whoSpecial') }, ...(mode === 'reform' ? [{ value: 'reform', label: t('reform') }] : [])]}
      onChange={value => set(value === 'game-default' || value === 'follow' ? undefined : value === 'solo' ? (gameDefault || following ? { kind: 'solo' } : undefined) : value === 'game' ? teamsWith({ kind: 'game' })
        : value === 'round' ? teamsWith({ kind: 'round', form: play?.lineup?.form ?? defaultForm }) : teamsWith({ kind: 'reform', form: play?.lineup?.form ?? defaultForm, carryover: 'fresh' }))} />
    <p className="hint">{mode === 'follow' ? b('whoFollowHint') : mode === 'solo' ? b('whoSoloHint') : mode === 'game' ? b('whoTeamsHint') : mode === 'round' ? b('whoSpecialHint') : mode === 'game-default' ? b('whoGameHint') : ''}</p>
    {mode === 'game' && !teamScenes && <p className="hint warn">{t('noTeamScene')}</p>}
    {play?.kind === 'teams' && <>
      {(play.lineup?.kind === 'round' || play.lineup?.kind === 'reform') && <FormFields form={play.lineup.form ?? defaultForm} onChange={form => set({ ...play, lineup: { ...play.lineup, form } })} />}
      {play.lineup?.kind === 'reform' && <Segmented label={t('teamScores')} stacked value={play.lineup.carryover ?? 'fresh'} choices={carryover()} onChange={carryover => set({ ...play, lineup: { ...play.lineup, carryover } })} />}
    </>}
  </fieldset>;
}

/**
 * The Teams tab (owner, 15 Dec 2026): how a scene played in teams answers and scores. Its own teams: who answers and
 * where the points go. Following a Pick teams scene with captains: the captain, or everyone (`teamAnswers`), where each
 * right answer gives that player its points and the team the sum.
 */
function TeamAnswerFields({ definition, node, index, onChange }: { definition: Definition; node: Node; index: number; onChange: Change }) {
  const stage = node.stages[index]!; const play = stage['play'] as { kind: string; lineup?: { kind: string; form?: Form; carryover?: string }; answers?: string; points?: string } | undefined;
  const set = (change: (copy: Stage) => void) => onChange(updateStage(definition, node.key, index, current => { const copy: Stage = { ...current }; change(copy); return copy; }));
  const defaultForm: Form = { split: { kind: 'count', teams: 2 }, formation: 'random' };
  const answerChoices = [{ value: 'captain', label: t('answersCaptain'), hint: t('answersCaptainHint') }, { value: 'everyone', label: t('answersEveryone'), hint: t('answersEveryoneHint') }];
  if (play?.kind === 'teams') return <fieldset className="plain-fields"><legend className="visually-hidden">{t('whoAnswers')}</legend>
    <Segmented label={t('whoAnswers')} stacked value={play.answers === 'captain' ? 'captain' : 'everyone'} choices={answerChoices} onChange={answers => set(copy => { copy['play'] = { ...play, answers }; })} />
    {play.answers === 'captain' && (play.lineup?.kind === 'round' || play.lineup?.kind === 'reform') && <CaptainPickField form={play.lineup.form ?? defaultForm}
      onChange={form => set(copy => { copy['play'] = { ...play, lineup: { ...play.lineup, form } }; })} />}
    <Segmented label={t('pointsGo')} value={play.points ?? 'both'} choices={[{ value: 'both', label: t('teamAndMembers') }, { value: 'team', label: t('theTeam') }, { value: 'members', label: t('eachMember') }]}
      onChange={points => set(copy => { copy['play'] = { ...play, points }; })} />
  </fieldset>;
  if (definition['play']) return <p className="hint">{t('teamsFromGame')}</p>;
  // Following a Pick teams scene: its captains answer unless this scene lets everyone answer.
  const captains = definition.nodes.some(other => other.stages.some(part => followsTeams(part) && part['captains'] === true));
  if (!captains) return <p className="hint">{t('teamsNoCaptains')}</p>;
  return <Segmented label={t('whoAnswers')} stacked value={stage['teamAnswers'] === 'everyone' ? 'everyone' : 'captain'} choices={answerChoices}
    onChange={value => set(copy => { if (value === 'everyone') copy['teamAnswers'] = 'everyone'; else delete copy['teamAnswers']; })} />;
}
type Form = { split: { kind: 'count'; teams: number } | { kind: 'sizes'; sizes: (number | 'rest')[] }; formation: string; names?: string[]; colors?: 'host' | 'teams'; naming?: 'host' | 'teams'; captainPick?: 'elected' };
/** How captains are picked: assigned (the host, else at random; the default, left out) or elected by teammates. */
function CaptainPickField({ form, onChange }: { form: Form; onChange: (form: Form) => void }) {
  return <Segmented label={t('captainPick')} stacked value={form.captainPick === 'elected' ? 'elected' : 'assigned'}
    choices={[{ value: 'assigned', label: t('captainAssigned'), hint: t('captainAssignedHint') }, { value: 'elected', label: t('captainElected'), hint: t('captainElectedHint') }]}
    onChange={value => { const next = { ...form }; if (value === 'elected') next.captainPick = 'elected'; else delete next.captainPick; onChange(next); }} />;
}
/** How teams are made: a number of teams or exact sizes like "1, rest" or "2, 2"; random, by the host, or by the players. */
export function FormFields({ form, onChange }: { form: Form; onChange: (form: Form) => void }) {
  const sizes = form.split.kind === 'sizes' ? form.split.sizes.join(', ') : '';
  const [text, setText] = useState(sizes); useEffect(() => setText(sizes), [sizes]); const b = useTexts('editor-bar');
  return <>
    <Segmented label={t('split')} value={form.split.kind} choices={[{ value: 'count', label: b('splitEqual') }, { value: 'sizes', label: b('splitExact') }]}
      onChange={value => onChange({ ...form, split: value === 'count' ? { kind: 'count', teams: 2 } : { kind: 'sizes', sizes: [1, 'rest'] } })} />
    {form.split.kind === 'count' ? <label className="ed-inline">{t('numberOfTeams')}<input type="number" min={2} max={12} value={form.split.teams} onChange={event => onChange({ ...form, split: { kind: 'count', teams: Math.max(2, Math.min(12, Math.round(Number(event.target.value) || 2))) } })} /></label>
      : <label>{t('sizesLabel')} <small className="hint">{t('sizesHint')}</small><input value={text} onChange={event => {
        setText(event.target.value);
        const parts = event.target.value.split(',').map(part => part.trim().toLowerCase()).filter(Boolean).map(part => part === 'rest' ? 'rest' as const : Math.round(Number(part)));
        if (parts.length >= 2 && parts.every(part => part === 'rest' || (Number.isInteger(part) && part >= 1 && part <= 50))) onChange({ ...form, split: { kind: 'sizes', sizes: parts } });
      }} /></label>}
    <Segmented label={t('teamsMade')} value={form.formation} choices={[{ value: 'random', label: b('madeRandom') }, { value: 'skill', label: b('madeSkill') }, { value: 'host', label: b('madeHost') }, { value: 'players', label: b('madePlayers') }]} onChange={formation => onChange({ ...form, formation })} />
    <p className="hint">{t('hostSeesFirst')}</p>
  </>;
}

/** Where each output of a scene leads: a keyboard-friendly alternative to dragging arrows. */
export function NextFields({ definition, node, onChange }: { definition: Definition; node: Node; onChange: Change }) {
  const others = definition.nodes.filter(other => other.key !== node.key);
  const nextFor = (option?: string) => definition.edges.find(edge => edge.from === node.key && (option ? edge.option === option : true))?.to ?? '';
  const setNext = (option: string | undefined, to: string) => {
    if (!to) { const edge = definition.edges.find(candidate => candidate.from === node.key && (option ? candidate.option === option : true)); if (edge) onChange(disconnect(definition, edge.key)); return; }
    onChange(connect(definition, node.key, option, to));
  };
  const select = (option: Option | undefined) => <label key={option?.key ?? 'next'}>{option ? t('leadsTo', { option: option.label }) : t('nextScene')}
    <Dropdown value={nextFor(option?.key)} onChange={to => setNext(option?.key, to)} options={[{ value: '', label: option ? t('notConnected') : t('gameEnds') },
      ...others.map(other => { const problem = connectProblem(definition, node.key, option?.key, other.key); return { value: other.key, disabled: Boolean(problem) && nextFor(option?.key) !== other.key,
        label: `${sceneName(definition, other.key)}${problem === 'circle' ? t('circle') : problem === 'same-scene' ? t('sameScene') : ''}` }; })]} /></label>;
  return <fieldset><legend className="visually-hidden">{t('whereNextLegend')}</legend>{isRoute(node) ? optionsOf(node).map(option => select(option)) : select(undefined)}
    <p className="hint">{t('orDrag')}</p></fieldset>;
}

/**
 * A quiz question's own fields in the board's shape (SceneDesktop): how it is shown, Time next to Points, and the answers as
 * rows with a grip (drag, or arrow keys, to reorder), the answer's mark in its colour, the text, a “Correct?” pill and ×.
 */
function QuizAnswerFields({ definition, node, index, input, scoring, timerField, readOnly, edit, children }: {
  definition: Definition; node: Node; index: number; input: { kind?: string; options?: AnswerOption[]; layout?: string }; scoring: { kind?: string; correctChoiceKey?: string; awardMilli?: string } | undefined; timerField: string | null; readOnly: boolean;
  edit: (change: (current: Stage) => Stage, field?: string) => void; children?: ReactNode;
}) {
  const b = useTexts('editor-bar'); const language = useLanguage(); const options = input.options ?? []; const kind = quizKind(input);
  const gameLook = layerOf(definition, { kind: 'game' }); const sceneLook = layerOf(definition, { kind: 'scene', nodeKey: node.key, stageIndex: index });
  const { theme } = buildLook({ ...mergePresentationTexts(gameLook, sceneLook), themes: [gameLook.theme, sceneLook.theme] }, language);
  const colours = theme.colors.answers ?? []; const [dragged, setDragged] = useState<string | null>(null);
  const correct = scoring?.kind === 'correct-choice';
  const move = (key: string, to: number) => edit(current => { const list = [...options]; const from = list.findIndex(entry => entry.key === key); if (from < 0 || to < 0 || to >= list.length || from === to) return current;
    const [item] = list.splice(from, 1); list.splice(to, 0, item!); return { ...current, input: { ...input, options: list } }; }, 'answer-order');
  return <>
    <Segmented label={b('shownAs')} value={kind} choices={[{ value: 'tiles', label: b('shownTiles') }, { value: 'list', label: b('shownList') }, { value: 'true-false', label: b('shownTrueFalse') }]}
      onChange={next => edit(current => withQuizKind(current, next), 'quiz-kind')} />
    <div className="field-pair">
      {timerField !== null && <label>{b('qTime')}<span className="ed-unit"><input type="number" inputMode="numeric" min={1} max={3600} placeholder={t('none')} value={timerField}
        onChange={event => edit(current => ({ ...current, durationMs: toMs(event.target.value) }), 'timer')} />{t('sec')}</span></label>}
      {correct && <label>{b('qPoints')}<span className="ed-unit"><input type="number" min={0} value={points(scoring!.awardMilli)}
        onChange={event => edit(current => ({ ...current, scoring: { ...scoring, awardMilli: milli(event.target.value) } }), 'points')} />{b('pts')}</span></label>}
    </div>
    <fieldset className="answer-rows"><legend><span>{b('answersHead')}</span>{correct && <small>{b('answersHint')}</small>}</legend>
      {options.map((option, position) => { const mark = answerMark(theme, position, options.length, false); const colour = colours[position % Math.max(1, colours.length)] ?? 'var(--ui-accent)';
        return <Fragment key={option.key}><div className={`option-row answer-row${dragged === option.key ? ' dragging' : ''}`}
          onDragOver={event => { if (dragged && dragged !== option.key) { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; } }}
          onDrop={event => { event.preventDefault(); if (dragged) move(dragged, position); setDragged(null); }}>
          {kind !== 'true-false' && <button type="button" className="answer-grip" draggable aria-label={b('moveAnswer', { number: position + 1 })} title={b('moveAnswer', { number: position + 1 })}
            onDragStart={event => { setDragged(option.key); event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', option.key); }} onDragEnd={() => setDragged(null)}
            onKeyDown={event => { if (event.key === 'ArrowUp') { event.preventDefault(); move(option.key, position - 1); } else if (event.key === 'ArrowDown') { event.preventDefault(); move(option.key, position + 1); } }}><Icon name="grip" size={14} /></button>}
          <span className="answer-chip" aria-hidden="true" style={{ background: colour }}>{mark && <Mark text={mark} />}</span>
          <input data-placeholders="" aria-label={t('answerOption', { number: position + 1 })} value={option.label} maxLength={MAX_ANSWER_LABEL_LENGTH} onChange={event => {
            const { value, selectionEnd } = event.currentTarget;
            edit(current => setAnswerLabel(current, option.key, value, selectionEnd), `option-${option.key}`);
          }} />
          {correct && <button type="button" className="answer-correct" aria-pressed={scoring!.correctChoiceKey === option.key} aria-label={t('isCorrect', { label: option.label })}
            onClick={() => edit(current => ({ ...current, scoring: { ...scoring, correctChoiceKey: option.key } }))}><Icon name="check" size={12} />{b(scoring!.correctChoiceKey === option.key ? 'correctIs' : 'correctAsk')}</button>}
          <button type="button" className="icon-button danger-icon" disabled={options.length <= 2} aria-label={t('removeAnswer', { number: position + 1 })} onClick={() => edit(current => {
            const left = options.filter(entry => entry.key !== option.key);
            return { ...current, input: { ...input, options: left }, ...(correct && scoring!.correctChoiceKey === option.key ? { scoring: { ...scoring, correctChoiceKey: left[0]!.key } } : {}) };
          })}><Icon name="x" size={14} /></button></div>
          {/* Quiet until an answer gets close to what reads well on the screen. */}
          <LengthCounter value={option.label} soft={SOFT_ANSWER_LENGTH} from={SOFT_ANSWER_LENGTH - 15} /></Fragment>; })}
      {kind !== 'true-false' && <button type="button" className="small-button" disabled={options.length >= 12} onClick={() => edit(current => ({ ...current, input: { ...input, options: [...options, { key: uniqueKey('answer', options.map(entry => entry.key)), label: t('newAnswer') }] } }))}><Icon name="plus" size={14} />{b('addAnswerRow')}</button>}
      {readOnly ? null : children}
    </fieldset>
  </>;
}

/** Where a scene with one way out leads, as one quiet choice on its row (board FlowDesktopContext: “Leads to → …”). */
function LeadsTo({ definition, node, onChange }: { definition: Definition; node: Node; onChange: Change }) {
  const others = definition.nodes.filter(other => other.key !== node.key); const current = definition.edges.find(edge => edge.from === node.key);
  return <Dropdown label={t('nextScene')} value={current?.to ?? ''} onChange={to => onChange(to ? connect(definition, node.key, undefined, to) : current ? disconnect(definition, current.key) : definition)}
    options={[{ value: '', label: t('gameEnds') }, ...others.map(other => { const problem = connectProblem(definition, node.key, undefined, other.key);
      return { value: other.key, disabled: Boolean(problem) && current?.to !== other.key, label: `${sceneName(definition, other.key)}${problem === 'circle' ? t('circle') : ''}` }; })]} />;
}

/** Where the scene's output (or each route option) leads, for the closed Where next group. */
export function nextSummary(definition: Definition, node: Node): string {
  if (isRoute(node)) { const options = optionsOf(node); const linked = options.filter(option => definition.edges.some(edge => edge.from === node.key && edge.option === option.key)).length; return t('routesConnected', { linked, total: options.length }); }
  const next = definition.edges.find(edge => edge.from === node.key);
  return next ? `→ ${sceneName(definition, next.to)}` : t('endsHere');
}

/**
 * The Flow editor's side panel for one selected scene: only what belongs to the flow.
 * What the scene is (a summary), its problems, its routes (a party choice's outputs)
 * and where it leads; its content and settings are edited in the Scene editor
 * ("Edit this scene"). The scene's actions are in the ☰ menu next to Close.
 */
export function Inspector({ definition, node, problems, onChange, onDelete, onClose, onOpen, onTry, onDuplicate, prefab, readOnly = false, asked = null, onAsked }: { onTry?: (() => void) | undefined; definition: Definition; node: Node; problems: DefinitionIssue[]; onChange: Change; onDelete: (next: Definition) => void; onClose: () => void; onOpen: () => void; onDuplicate?: () => void; readOnly?: boolean; prefab?: { content: () => PrefabContent; defaultName: string }; asked?: 'replace' | 'prefab' | null; onAsked?: () => void }) {
  const replacement = useTexts('replaceScene'); const b = useTexts('editor-bar'); const [replacing, setReplacing] = useState(false);
  const [confirming, setConfirming] = useState(false); const [saving, setSaving] = useState(false);
  useEffect(() => { setConfirming(false); setSaving(false); }, [node.key]);
  // Replace or Save as prefab chosen elsewhere (the scene's right-click menu on the map) opens here.
  useEffect(() => { if (!asked || readOnly) return; if (asked === 'replace') setReplacing(true); else setSaving(true); onAsked?.(); }, [asked, readOnly, onAsked]);
  const text = cardText(definition, node); const start = definition.startNodeKey === node.key;
  const actions: MenuAction[] = [
    ...(start ? [] : [{ label: t('startHere'), icon: 'flag-triangle-right' as const, onSelect: () => onChange({ ...definition, startNodeKey: node.key }) }]),
    ...(onDuplicate ? [{ label: t('duplicate'), icon: 'copy' as const, onSelect: onDuplicate }] : []),
    ...(prefab ? [{ label: t('savePrefab'), icon: 'layers' as const, onSelect: () => setSaving(true) }] : []),
    { label: replacement('action'), icon: 'pencil' as const, onSelect: () => setReplacing(true) },
    { label: t('deleteScene'), icon: 'trash-2' as const, danger: true, onSelect: () => setConfirming(true) }];
  const name = text.banner || text.title;
  // Quick settings only for a scene of one part: its time, and its points when there is a right answer.
  const first = node.stages[0]!; const one = node.stages.length === 1;
  const firstScoring = first['scoring'] as { kind?: string; awardMilli?: string } | undefined;
  const quickTimed = one && (['collect', 'vote', 'challenge'].includes(first.kind) || (first.kind === 'route' && (first['decide'] as { method?: string } | undefined)?.method !== 'host' && (first['decide'] as { method?: string } | undefined)?.method !== 'draw'));
  const quickScored = one && (firstScoring?.kind === 'correct-choice' || firstScoring?.kind === 'correct-order');
  const quick = (change: (current: Stage) => Stage, field: string) => onChange(updateStage(definition, node.key, 0, change), `${node.key}:0:${field}`);
  // A party choice shows its routes, who decides and the vote time as on board FlowDesktop; other rounds can switch solo / teams here.
  const plainRoute = isRoute(node) && !isDrawScene(first);
  // Following a Pick teams scene's teams: In teams leaves Who plays empty, Alone writes it down.
  const following = !definition['play'] && followingScenes(definition).has(node.key);
  const stagePlay = first['play'] as { kind?: string } | undefined; const inTeams = stagePlay ? stagePlay.kind === 'teams' : (definition['play'] as { kind?: string } | undefined)?.kind === 'teams' || following;
  const quickWho = one && ['collect', 'challenge'].includes(first.kind);
  const cameFrom = [...new Set(definition.edges.filter(edge => edge.to === node.key).map(edge => sceneName(definition, edge.from)))];
  return <aside className="inspector flow-panel" aria-labelledby="inspector-kind">
    <div className="panel-head">
      <div className="panel-top">
        <h2 id="inspector-kind" className={`panel-chip thumb-${text.kind}${text.input ? ` thumb-${text.input}` : ''}`}><Icon name={sceneIcon(text.kind, text.input)} size={13} />{text.label}</h2>
        {node.stages.some(stage => playsInTeams(definition, node.key, stage)) && <span className="panel-chip panel-team"><Icon name="teams" size={13} />{translate('editor-flow', 'inTeams')}</span>}
        {start && <small className="panel-start">{t('startsHere')}</small>}
        <span className="panel-buttons">{!readOnly && <ActionMenu label={t('sceneActions')} actions={actions} dots />}
          <button type="button" className="panel-close ui-press" aria-label={t('close')} title={t('close')} onClick={onClose}><Icon name="x" size={16} /></button></span>
      </div>
      <div className="panel-names"><p id="inspector-heading" className="panel-name">{name}</p>
        <p>{text.banner && text.title ? `${text.title} · ` : ''}{text.line}</p></div>
    </div>
    {!readOnly && first.kind === 'minigame' && <NewMinigameSetUp key={`set-up:${node.key}`} definition={definition} nodeKey={node.key} index={0} onChange={onChange} />}
    {replacing && !readOnly && <ReplaceSceneDialog key={node.key} definition={definition} node={node} onChange={onChange} onClose={() => setReplacing(false)} />}
    {saving && prefab && <SavePrefab key={node.key} content={prefab.content} defaultName={prefab.defaultName} scenes={[{ name, icon: sceneIcon(text.kind, text.input) }]} onClose={() => setSaving(false)} />}
    <div className="panel-body">
    {/* The scene as on the shared screen, small: opens the Scene editor. */}
    <button type="button" className="panel-preview ui-press" title={b('previewOpen', { name })} onClick={onOpen}>
      <strong>{name}</strong><CardThumb node={node} text={{ ...text, banner: null }} />
      <span className="panel-preview-where" aria-hidden="true">{b('sharedScreen')}</span><span className="panel-preview-edit">{b('editContent')}<Icon name="arrow-right" size={12} /></span>
    </button>
    {problems.length > 0 && <div role="alert" className="inspector-problems"><Icon name="triangle-alert" size={16} />
      <div><strong>{b(problems.length === 1 ? 'oneProblem' : 'manyProblems', { count: problems.length })}</strong>
        <ul>{problems.map((issue, position) => <li key={position}>{issue.stageIndex !== null && node.stages.length > 1 ? t('part', { number: issue.stageIndex + 1 }) : ''}{issue.message}</li>)}</ul></div>
      <button type="button" className="ui-press" onClick={onOpen}>{b('fix')}</button></div>}
    <fieldset className="view-lock" disabled={readOnly}>
    {isRoute(node) && (isDrawScene(node.stages[0]) ? <DrawGames definition={definition} node={node} onChange={onChange} /> : <FlowRoutes definition={definition} node={node} onChange={onChange} />)}
    {/* The few things changed most, right here (boards FlowDesktop, FlowDesktopContext); everything else is in the Scene editor. */}
    {!plainRoute && (quickTimed || quickScored || quickWho) ? <section className="panel-group" aria-label={b('quickSettings')}><h3 className="panel-group-head">{b('quickSettings')}</h3>
      {quickTimed && <label className="ed-inline">{b(isRoute(node) ? 'quickVoteTime' : 'quickTime')}<span className="ed-unit"><input type="number" inputMode="numeric" min={1} max={3600} placeholder={t('none')} value={toSeconds(first.durationMs)}
        onChange={event => quick(current => ({ ...current, durationMs: toMs(event.target.value) }), 'timer')} />{t('sec')}</span></label>}
      {quickScored && <label className="ed-inline">{b('quickPoints')}<span className="ed-unit"><input type="number" min={0} value={points(firstScoring!.awardMilli)}
        onChange={event => quick(current => ({ ...current, scoring: { ...firstScoring, awardMilli: milli(event.target.value) } }), 'points')} />{b('pts')}</span></label>}
      {quickWho && <div className="ed-inline quick-who"><span>{b('quickWho')}</span><Segmented label={b('quickWho')} value={inTeams ? 'teams' : 'solo'} choices={[{ value: 'solo', label: b('whoSolo') }, { value: 'teams', label: b('whoTeams') }]}
        onChange={value => quick(current => { const copy: Stage = { ...current }; if (value === 'teams') { if (following) delete copy['play']; else copy['play'] = { kind: 'teams', lineup: { kind: 'game' }, answers: 'everyone', points: 'both' }; } else if (definition['play'] || following) copy['play'] = { kind: 'solo' }; else delete copy['play']; return copy; }, 'play')} /></div>}
    </section> : null}
    {isRoute(node) && !plainRoute && <section className="panel-group panel-next" aria-label={t('whereNext')}><h3 className="panel-group-head">{t('whereNext')} <span>{nextSummary(definition, node)}</span></h3>
      <NextFields definition={definition} node={node} onChange={onChange} /></section>}
    {!isRoute(node) && <div className="panel-row panel-leads"><span>{b('leadsTo')}</span><span className="panel-leads-to"><Icon name="arrow" size={12} /><LeadsTo definition={definition} node={node} onChange={onChange} /></span></div>}
    </fieldset>
    {cameFrom.length > 0 && <p className="panel-row"><span>{b('comesAfter')}</span><strong>{cameFrom.join(', ')}</strong></p>}
    {!start && !readOnly && <button type="button" className="panel-start-here ui-press" onClick={() => onChange({ ...definition, startNodeKey: node.key })}><Icon name="flag-triangle-right" size={14} />{t('startHere')}</button>}
    <p className="panel-more">{b('moreInScene')}</p>
    </div>
    <div className="panel-foot">
      {onTry && <button type="button" className="panel-try ui-press" onClick={onTry}><Icon name="play" size={12} className="bar-filled" />{b('tryIt')}</button>}
      <button type="button" className="panel-edit ui-press" onClick={onOpen}>{t(readOnly ? 'openScene' : 'editScene')}</button>
    </div>
    {confirming && <ConfirmDialog title={t('deleteAsk', { title: text.title })} text={t('deleteText')} confirm={t('deleteConfirm')}
      onConfirm={() => { setConfirming(false); onDelete(deleteScene(definition, node.key)); }} onCancel={() => setConfirming(false)} />}
  </aside>;
}

function RouteFields({ definition, node, stage, onChange, part }: { definition: Definition; node: Node; stage: Stage; onChange: Change; part: 'options' | 'deciding' }) {
  const decide = stage['decide'] as { method: string; tie?: string; noVotes?: string; counts?: string };
  const setDecide = (change: Partial<typeof decide>) => onChange(updateStage(definition, node.key, 0, current => {
    const merged = { ...decide, ...change };
    // Host and Random have nobody voting: no timer, no tie rules, no default route.
    const alone = merged.method === 'host' || merged.method === 'random';
    const next: Stage = { ...current, decide: alone ? { method: merged.method } : { method: merged.method, tie: merged.tie ?? 'random', noVotes: merged.noVotes ?? 'random', counts: merged.counts ?? 'reveal' } };
    if (alone) { next.durationMs = null; delete next['defaultOptionKey']; }
    return next;
  }));
  if (decide.method === 'draw') return <><DrawGames definition={definition} node={node} onChange={onChange} /><p className="hint">{t('drawHint')}</p></>;
  if (part === 'options') return <RouteNames definition={definition} node={node} onChange={onChange} />;
  return <>
    <Segmented label={t('whoDecides')} value={decide.method} choices={[{ value: 'players', label: t('everyoneVotes') }, { value: 'captains', label: t('captainsVote') }, { value: 'host', label: t('theHost') }, { value: 'random', label: t('chanceDecides') }]} onChange={method => setDecide({ method })} />
    {decide.method !== 'host' && decide.method !== 'random' && <>
      <Segmented label={t('onTie')} value={decide.tie ?? 'random'} choices={[{ value: 'random', label: t('randomTied') }, { value: 'host', label: t('hostDecides') }]} onChange={tie => setDecide({ tie })} />
      <Segmented label={t('noVotes')} value={decide.noVotes ?? 'random'} choices={[{ value: 'random', label: t('randomRoute') }, { value: 'host', label: t('hostDecides') }]} onChange={noVotes => setDecide({ noVotes })} />
      <Segmented label={t('counts')} value={decide.counts ?? 'reveal'} choices={[{ value: 'reveal', label: t('announced') }, { value: 'live', label: t('live') }, { value: 'never', label: t('never') }]} onChange={counts => setDecide({ counts })} />
    </>}
  </>;
}

/**
 * A minigame draw's games (its outputs), in both editors: which minigame each one is, removing one,
 * and adding another (the first minigame not in the draw yet). A game is in the draw once.
 */
function DrawGames({ definition, node, onChange }: { definition: Definition; node: Node; onChange: Change }) {
  const options = optionsOf(node);
  const games = options.map(option => drawGameOf(definition, node.key, option));
  const unused = MINIGAME_KEYS.find(key => !games.includes(key));
  return <fieldset><legend>{t('drawGames')}</legend>
    {options.map((option, position) => <div key={option.key} className="option-row">
      <Dropdown label={t('drawGameN', { number: position + 1 })} value={games[position] ?? ''} placeholder={option.label}
        onChange={game => onChange(withDrawGame(definition, node.key, option.key, game as MinigameKey), `${node.key}:draw-${option.key}`)}
        options={MINIGAME_KEYS.map(key => ({ value: key, label: TEAM_MINIGAMES.includes(key) ? t('teamGameRound', { game: gameName(key) }) : gameName(key), disabled: key !== games[position] && games.includes(key) }))} />
      <button type="button" className="small-button icon-only danger-icon" disabled={options.length <= 2} aria-label={t('removeGame', { number: position + 1 })} title={t('removeGame', { number: position + 1 })}
        onClick={() => onChange(setRouteOptions(definition, node.key, options.filter(entry => entry.key !== option.key)))}><Icon name="trash-2" size={16} /></button></div>)}
    <button type="button" className="small-button" disabled={options.length >= 8 || !unused} onClick={() => unused && onChange(setRouteOptions(definition, node.key,
      [...options, { key: uniqueKey('game', options.map(entry => entry.key)), label: gameName(unused) }]))}><Icon name="plus" size={16} /> {t('addGame')}</button>
  </fieldset>;
}

const FLOW_ROUTE_DOTS = ['#F59E0B', '#22C55E', '#3B82F6', '#EC4899', '#8B5CF6', '#14B8A6'];
/**
 * A party choice in the Flow panel (board FlowDesktop): each route as a row (its colour dot, its name, where it leads and
 * the default route's chip), Add route, who decides, and the vote time next to what happens on a tie.
 */
function FlowRoutes({ definition, node, onChange }: { definition: Definition; node: Node; onChange: Change }) {
  const b = useTexts('editor-bar'); const options = optionsOf(node); const stage = node.stages[0]!;
  const decide = stage['decide'] as { method: string; tie?: string; noVotes?: string; counts?: string };
  const fallback = typeof stage['defaultOptionKey'] === 'string' ? stage['defaultOptionKey'] : null;
  const others = definition.nodes.filter(other => other.key !== node.key);
  const nextFor = (option: string) => definition.edges.find(edge => edge.from === node.key && edge.option === option)?.to ?? '';
  const setNext = (option: string, to: string) => {
    if (!to) { const edge = definition.edges.find(candidate => candidate.from === node.key && candidate.option === option); if (edge) onChange(disconnect(definition, edge.key)); return; }
    onChange(connect(definition, node.key, option, to));
  };
  const setDecide = (change: Partial<typeof decide>) => onChange(updateStage(definition, node.key, 0, current => {
    const merged = { ...decide, ...change };
    // Host and Random have nobody voting: no timer, no tie rules, no default route.
    const alone = merged.method === 'host' || merged.method === 'random';
    const next: Stage = { ...current, decide: alone ? { method: merged.method } : { method: merged.method, tie: merged.tie ?? 'random', noVotes: merged.noVotes ?? 'random', counts: merged.counts ?? 'reveal' } };
    if (alone) { next.durationMs = null; delete next['defaultOptionKey']; }
    else if (current.durationMs == null) next.durationMs = 20_000;
    return next;
  }));
  const hint = decide.method === 'host' ? b('decHostHint') : decide.method === 'random' ? b('decRandomHint') : decide.method === 'captains' ? b('decCaptainsHint') : b('decEveryoneHint');
  return <>
    <section className="panel-group flow-routes" aria-label={t('routes')}><h3 className="panel-group-head">{t('routes')}</h3>
      {options.map((option, position) => <div key={option.key} className="flow-route">
        <span className="route-dot" aria-hidden="true" style={{ background: FLOW_ROUTE_DOTS[position % FLOW_ROUTE_DOTS.length] }} />
        <span className="flow-route-text">
          <input data-placeholders="" aria-label={t('routeName', { number: position + 1 })} value={option.label} maxLength={240} onChange={event => onChange(setRouteOptions(definition, node.key, options.map(entry => entry.key === option.key ? { ...entry, label: event.target.value } : entry)), `${node.key}:route-${option.key}`)} />
          <span className="flow-route-to"><span aria-hidden="true">{b('routeTo')}</span><Dropdown label={t('leadsTo', { option: option.label })} value={nextFor(option.key)} onChange={to => setNext(option.key, to)} options={[{ value: '', label: t('notConnected') },
            ...others.map(other => { const problem = connectProblem(definition, node.key, option.key, other.key); return { value: other.key, disabled: Boolean(problem) && nextFor(option.key) !== other.key,
              label: `${sceneName(definition, other.key)}${problem === 'circle' ? t('circle') : problem === 'same-scene' ? t('sameScene') : ''}` }; })]} /></span>
        </span>
        {fallback === option.key && <span className="flow-route-default">{b('routeDefault')}</span>}
        {options.length > 2 && <button type="button" className="icon-button danger-icon flow-route-remove" aria-label={t('removeRoute', { number: position + 1 })} title={t('removeRoute', { number: position + 1 })} onClick={() => onChange(setRouteOptions(definition, node.key, options.filter(entry => entry.key !== option.key)))}><Icon name="trash" size={14} /></button>}
      </div>)}
      <button type="button" className="flow-add-route ui-press" disabled={options.length >= 8} onClick={() => onChange(setRouteOptions(definition, node.key, [...options, { key: uniqueKey('route', options.map(entry => entry.key)), label: t('routeN', { number: options.length + 1 }) }]))}><Icon name="plus" size={14} />{b('addRoute')}</button>
    </section>
    <section className="panel-group flow-decide" aria-label={t('whoDecides')}><h3 className="panel-group-head">{t('whoDecides')}</h3>
      <div className="flow-seg" role="radiogroup" aria-label={t('whoDecides')}>{([['players', b('decEveryone')], ['captains', b('decCaptains')], ['host', b('decHost')], ['random', b('decRandom')]] as const).map(([value, label]) =>
        <button key={value} type="button" role="radio" aria-checked={decide.method === value} className="ui-press" onClick={() => { if (decide.method !== value) setDecide({ method: value }); }}>{label}</button>)}</div>
      <p className="flow-decide-hint">{hint}</p>
    </section>
    {decide.method !== 'host' && decide.method !== 'random' && <section className="flow-pair">
      <label>{b('quickVoteTime')}<span className="ed-unit"><input type="number" inputMode="numeric" min={1} max={3600} placeholder={t('none')} value={toSeconds(stage.durationMs)}
        onChange={event => onChange(updateStage(definition, node.key, 0, current => ({ ...current, durationMs: toMs(event.target.value) })), `${node.key}:0:timer`)} />{t('sec')}</span></label>
      <label>{t('onTie')}<Dropdown value={decide.tie ?? 'random'} onChange={tie => setDecide({ tie })} options={[{ value: 'random', label: b('tieRandom') }, { value: 'host', label: b('tieHost') }]} /></label>
    </section>}
  </>;
}

/** A party choice's routes (its outputs): their names, and adding or removing one. In both editors. */
function RouteNames({ definition, node, onChange }: { definition: Definition; node: Node; onChange: Change }) {
  const b = useTexts('editor-bar'); const options = optionsOf(node);
  const target = (option: string) => { const edge = definition.edges.find(candidate => candidate.from === node.key && candidate.option === option); return edge ? sceneName(definition, edge.to) : null; };
  return <fieldset className="route-rows"><legend>{b('optionsHead')}</legend>
    {options.map((option, position) => { const to = target(option.key); return <div key={option.key} className="option-row route-row">
      <span className="route-dot" aria-hidden="true" style={{ background: FLOW_ROUTE_DOTS[position % FLOW_ROUTE_DOTS.length] }} />
      <input data-placeholders="" aria-label={t('routeName', { number: position + 1 })} value={option.label} maxLength={240} onChange={event => onChange(setRouteOptions(definition, node.key, options.map(entry => entry.key === option.key ? { ...entry, label: event.target.value } : entry)), `${node.key}:route-${option.key}`)} />
      <span className={`route-to${to ? '' : ' none'}`} title={to ?? undefined}>{to ? <><Icon name="arrow" size={11} />{to}</> : b('notConnectedShort')}</span>
      <button type="button" className="icon-button danger-icon" disabled={options.length <= 2} aria-label={t('removeRoute', { number: position + 1 })} onClick={() => onChange(setRouteOptions(definition, node.key, options.filter(entry => entry.key !== option.key)))}><Icon name="x" size={14} /></button></div>; })}
    <button type="button" className="small-button" disabled={options.length >= 8} onClick={() => onChange(setRouteOptions(definition, node.key, [...options, { key: uniqueKey('route', options.map(entry => entry.key)), label: t('routeN', { number: options.length + 1 }) }]))}><Icon name="plus" size={14} />{b('addOption')}</button>
  </fieldset>;
}

/** The round graphics to pick from, in the Design tab (the beams are the standard one, stored as no `graphic`). */
/** A show scene's Shown as: a slide, or one of the round graphics (`graphic`). */
function SceneGraphicField({ stage, edit, readOnly }: { stage: Stage; edit: (change: (current: Stage) => Stage, field?: string) => void; readOnly: boolean }) {
  const panel = useTexts('scene-panel');
  const graphic = typeof stage['graphic'] === 'string' ? stage['graphic'] as RoundGraphic | 'beams' : null;
  const set = (value: RoundGraphic | 'beams' | null) => edit(current => { const next: Stage = { ...current }; if (value) next['graphic'] = value; else delete next['graphic']; return next; }, 'scene-graphic');
  return <section className="panel-group" aria-label={panel('sceneGraphic')}>
    <Segmented label={panel('sceneGraphic')} value={graphic ? 'graphic' : 'slide'} choices={[{ value: 'slide', label: panel('sceneGraphicSlide') }, { value: 'graphic', label: panel('roundGraphic') }]}
      onChange={value => { if (!readOnly) set(value === 'graphic' ? 'beams' : null); }} />
    <p className="hint">{panel(graphic ? 'sceneGraphicHint' : 'sceneSlideHint')}</p>
    {graphic && <Segmented tiles label={panel('roundGraphicPick')} value={graphic}
      choices={ROUND_GRAPHIC_CHOICES.map(([value, icon]) => ({ value, icon, label: panel(`roundGraphic_${value}`), hint: panel(`roundGraphic_${value}Hint`) }))}
      onChange={value => { if (!readOnly) set(value); }} />}
  </section>;
}
export const ROUND_GRAPHIC_CHOICES = [['beams', 'sun'], ['spotlight', 'lightbulb'], ['slam', 'zap'], ['neon', 'sparkles'], ['film', 'clapperboard'], ['christmas', 'gift'], ['newyear', 'party-popper'], ['birthday', 'cake'], ['warp', 'star'], ['vinyl', 'music'], ['arcade', 'gamepad-2'], ['jungle', 'paw-print'], ['swamp', 'droplet'], ['orbit', 'globe'], ['premiere', 'trophy'], ['panels', 'book-open'], ['horizon', 'moon'], ['romania', 'flag'], ['elf', 'gift'], ['snowglobe', 'sparkles']] as const satisfies readonly (readonly [RoundGraphic | 'beams', IconName])[];
/**
 * A Round scene's own settings, on two tabs. `round`: the round's name and what the round graphic shows (its number,
 * *The final round*, or the name only: one choice, so nothing greys out or jumps). `look` (the Design tab): the standard round graphic
 * or a slide of the author's own design. Its texts are edited on the canvas; moving on has its own tab.
 */
function RoundFields({ part, stage, edit, readOnly }: { part: 'round' | 'look'; stage: Stage; edit: (change: (current: Stage) => Stage, field?: string) => void; readOnly: boolean }) {
  const backdropId = useId(); const panel = useTexts('scene-panel'); const chipId = useId();
  const round = (stage['newRound'] ?? {}) as { name?: string; style?: 'own'; graphic?: RoundGraphic; number?: false; final?: true; auto?: true; chip?: false; backdrop?: true };
  const set = (change: Partial<Record<keyof typeof round, unknown>>, field: string) => edit(current => {
    const next = { ...(current['newRound'] as object), ...change } as Record<string, unknown>;
    for (const key of Object.keys(next)) if (next[key] === undefined) delete next[key];
    return { ...current, newRound: next };
  }, field);
  if (part === 'look') return <section className="panel-group" aria-label={panel('roundLook')}>
    <Segmented label={panel('roundLook')} value={round.style === 'own' ? 'own' : 'graphic'} choices={[{ value: 'graphic', label: panel('roundGraphic') }, { value: 'own', label: panel('roundOwn') }]}
      onChange={value => set({ style: value === 'own' ? 'own' : undefined }, 'round-style')} />
    <p className="hint">{panel(round.style === 'own' ? 'roundOwnHint' : 'roundGraphicHint')}</p>
    {round.style === 'own' && <><div className="item-switch"><span id={backdropId}>{panel('roundBackdrop')}</span>
      <button type="button" role="switch" className="ui-switch ui-press" aria-checked={round.backdrop === true} aria-labelledby={backdropId} disabled={readOnly}
        onClick={() => set({ backdrop: round.backdrop ? undefined : true }, 'round-backdrop')} /></div>
      <p className="hint">{panel(round.backdrop ? 'roundBackdropHint' : 'roundBackdropOffHint')}</p></>}
    {(round.style !== 'own' || round.backdrop) && <Segmented tiles label={panel('roundGraphicPick')} value={round.graphic ?? 'beams'}
      choices={ROUND_GRAPHIC_CHOICES.map(([value, icon]) => ({ value, icon, label: panel(`roundGraphic_${value}`), hint: panel(`roundGraphic_${value}Hint`) }))}
      onChange={value => set({ graphic: value === 'beams' ? undefined : value }, 'round-graphic')} />}
    {/* Make it my own is switched off for now (owner, 16 Dec 2026: too buggy; undo only by keyboard, the graphic no longer
        changed afterwards). Rounds already made their own keep working. */}
    {MAKE_ROUND_OWN && round.style !== 'own' && !readOnly && <>
      <button type="button" className="small-button with-icon" onClick={() => {
        // Where each part stands on the canvas now, so the text boxes start exactly there.
        const canvas = document.querySelector<HTMLElement>('.scene-canvas');
        const measured = Object.fromEntries(ROUND_PARTS.flatMap(part => { const at = measureTextPlacement(canvas, `round:${part}`); return at ? [[part, at]] : []; }));
        edit(current => makeRoundOwn(current, measured), 'round-own');
      }}><Icon name="pencil" size={14} />{panel('roundMakeOwn')}</button>
      <p className="hint">{panel('roundMakeOwnHint')}</p></>}
  </section>;
  const shows = round.final ? 'final' : round.number === false ? 'name' : 'number';
  return <section className="panel-group" aria-label={panel('roundGroup')}>
    <label>{panel('roundName')}<input value={round.name ?? ''} maxLength={40} placeholder={panel('roundNamePlaceholder')} disabled={readOnly}
      onChange={event => set({ name: event.target.value.trim() ? event.target.value : undefined }, 'round-name')} /></label>
    {round.style !== 'own' && <>
      <Segmented label={panel('roundShows')} value={shows} choices={[{ value: 'number', label: panel('roundShowsNumber') }, { value: 'final', label: panel('roundShowsFinal') }, { value: 'name', label: panel('roundShowsName') }]}
        onChange={value => set({ number: value === 'name' ? false : undefined, final: value === 'final' ? true : undefined }, 'round-shows')} />
      <p className="hint">{panel(shows === 'final' ? 'roundFinalHint' : shows === 'name' ? 'roundShowsNameHint' : 'roundShowsNumberHint')}</p>
    </>}
    <div className="item-switch"><span id={chipId}>{panel('roundChip')}</span>
      <button type="button" role="switch" className="ui-switch ui-press" aria-checked={round.chip !== false} aria-labelledby={chipId} aria-describedby={`${chipId}-hint`} disabled={readOnly}
        onClick={() => set({ chip: round.chip === false ? undefined : false }, 'round-chip')} /></div>
    <p className="hint" id={`${chipId}-hint`}>{panel(round.chip === false ? 'roundChipOffHint' : 'roundChipHint')}</p>
    {round.style !== 'own' && <p className="hint">{panel('roundEditHint')}</p>}
    <p className="hint">{panel('roundSceneHint')}</p>
  </section>;
}
