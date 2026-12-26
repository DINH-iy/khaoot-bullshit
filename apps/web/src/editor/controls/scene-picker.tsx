import { QuizBoardPicture } from '../quiz-board/picture.js';
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { isMinigameKey, type ArcadeGame, type PrefabContent } from '@party/contracts';
import { Icon, type IconName } from './icons.js';
import { GameCover } from '../../presentation/game-cover.js';
import { GAME_COVERS } from '../../presentation/game-covers.js';
import { useTexts } from '../../i18n/texts.js';
import { MAP_PRESET_ICONS } from './map-presets.js';
import { MinigameWallDialog } from '../minigame/wall.js';
import { newMinigame } from '../minigame/new-scene.js';
import { PrefabMenu, type SceneChoice } from './scene-palette.js';
import { SCENE_GROUPS, SCENE_TYPES, SCENE_VARIANTS, type SceneType } from '../model.js';
import './scene-picker.css';
import { PHONE, useMatches } from '../shell/bar-model.js';

interface Item { key: string; type: SceneType; variant?: string; icon: IconName; name: string; hint: string; tint: string; opens?: boolean }
// The scene types picked last in this browser, newest first: the "Recently used" category.
const RECENT = 'party.editor.recentScenes';
const readRecent = (): string[] => { try { const saved: unknown = JSON.parse(localStorage.getItem(RECENT) ?? '[]'); return Array.isArray(saved) ? saved.filter((entry): entry is string => typeof entry === 'string').slice(0, 3) : []; } catch { return []; } };
const remember = (key: string) => { try { localStorage.setItem(RECENT, JSON.stringify([key, ...readRecent().filter(entry => entry !== key)].slice(0, 3))); } catch { /* not remembered */ } };
const TINTS: Record<string, string> = { rounds: 'pink', games: 'green', between: 'violet' };
// The category the picker opened on last, so adding several scenes of one sort stays one click each.
let lastCategory = SCENE_GROUPS[0]!.key;

/**
 * The Add scene picker on the map (boards FlowDesktopAdd, FlowDesktopGames): search on top; categories on the left
 * (Recently used, Rounds, Games, Between rounds, Your prefabs); the scenes of the category in the middle; what the
 * highlighted one is on the right, with its Add button. How a duel is won is a second level
 * in the same place; Minigame opens the wall of pictures (editor/minigame/wall.tsx). Clicking a scene adds it; ↑ ↓ choose, ← → change category, ↵ adds. With
 * `quickKeys` (opened with the A key) a Q, V or M typed straight away adds a quiz, a vote, or opens the minigames.
 */
const QUICK: Record<string, SceneType> = { q: 'quiz', v: 'vote', m: 'minigame' };
export function ScenePicker({ label, where, onPick, onCancel, onPrefab, quickKeys = false }: { quickKeys?: boolean; where?: string | undefined; label: string; onPick: (choice: SceneChoice) => void; onCancel: () => void; onPrefab?: ((content: PrefabContent) => void) | undefined }) {
  const t = useTexts('editor-scene-picker'); const c = useTexts('editor-controls'); const id = useId();
  const [query, setQuery] = useState(''); const [level, setLevel] = useState<SceneType | null>(null);
  const [recent] = useState(readRecent);
  const [category, setCategory] = useState(() => lastCategory); const [sort, setSort] = useState('all');
  const [at, setAt] = useState(0); const [opened] = useState(() => Date.now());
  const list = useRef<HTMLDivElement>(null); const tabs = useRef<HTMLDivElement>(null); const search = useRef<HTMLInputElement>(null);
  const typeItem = (type: SceneType): Item => { const info = SCENE_TYPES.find(entry => entry.type === type)!; const group = SCENE_GROUPS.find(entry => entry.types.includes(type));
    return { key: type, type, icon: info.icon, name: info.name, hint: info.hint, tint: TINTS[group?.key ?? ''] ?? 'violet', opens: Boolean(SCENE_VARIANTS[type]) }; };
  const variantItems = (type: SceneType): Item[] => (SCENE_VARIANTS[type] ?? []).map(variant => ({ key: `${type}:${variant.key}`, type, variant: variant.key, name: variant.name, hint: variant.hint, tint: 'green',
    icon: MAP_PRESET_ICONS[variant.key] ?? (variant.key in GAME_COVERS ? GAME_COVERS[variant.key as ArcadeGame].icon : SCENE_TYPES.find(entry => entry.type === type)!.icon) }));
  const current = level ? SCENE_TYPES.find(entry => entry.type === level)! : null;
  // The left column: the categories of scenes.
  const categories = useMemo(() => level ? []
    : [...(recent.length ? [{ key: 'recent', name: t('recent'), icon: 'clock' as IconName, count: recent.length }] : []),
      ...SCENE_GROUPS.map(group => ({ key: group.key, name: group.name, icon: ({ rounds: 'quiz', games: 'game', between: 'film' } as Record<string, IconName>)[group.key] ?? 'prefab', count: group.types.length })),
      ...(onPrefab ? [{ key: 'prefabs', name: t('yourPrefabs'), icon: 'prefab' as IconName, count: null }] : [])],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [level, recent, onPrefab, t, c]);
  const active = level ? (categories.some(entry => entry.key === sort) ? sort : 'all') : categories.some(entry => entry.key === category) ? category : SCENE_GROUPS[0]!.key;
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  // On a phone (board FlowPhoneAdd) the scenes are one long list with a head per group; a chip scrolls to its group.
  const phone = useMatches(PHONE);
  const longList = phone && !level && !words.length;
  const sections = useMemo(() => !longList ? [] : categories.filter(entry => entry.key !== 'prefabs').map(entry => ({ ...entry,
    items: entry.key === 'recent' ? recent.flatMap(key => { const [type, variant] = key.split(':') as [SceneType, string | undefined]; if (!SCENE_TYPES.some(found => found.type === type)) return [];
      return variant ? variantItems(type).filter(item => item.variant === variant) : [typeItem(type)]; }) : (SCENE_GROUPS.find(group => group.key === entry.key)?.types ?? []).map(typeItem) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [longList, categories, recent]);
  const items: Item[] = useMemo(() => {
    if (longList) return sections.flatMap(section => section.items);
    if (words.length) {
      const everything = [...SCENE_TYPES.map(entry => typeItem(entry.type)), ...variantItems('minigame'), ...variantItems('duel')];
      return everything.filter(item => words.every(word => `${item.name} ${item.hint}`.toLowerCase().includes(word)));
    }
    if (level) return variantItems(level);
    if (active === 'recent') return recent.flatMap(key => { const [type, variant] = key.split(':') as [SceneType, string | undefined]; if (!SCENE_TYPES.some(entry => entry.type === type)) return [];
      return variant ? variantItems(type).filter(item => item.variant === variant) : [typeItem(type)]; });
    if (active === 'prefabs') return [];
    return (SCENE_GROUPS.find(group => group.key === active)?.types ?? []).map(typeItem);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, level, active, recent, longList, sections]);
  const index = Math.min(at, Math.max(0, items.length - 1)); const shown = items[index];
  // Typing starts at once where there is a keyboard; on a touch screen the keys stay away until the field is tapped.
  useEffect(() => { if (matchMedia('(hover: hover)').matches) search.current?.focus(); }, []);
  const [wall, setWall] = useState(false);
  const addMinigame = (key: string) => { remember(`minigame:${key}`); newMinigame(key); onPick({ type: 'minigame', variant: key }); };
  const pick = (item: Item) => {
    // A minigame is chosen on the wall of pictures (canvas page 67).
    if (item.type === 'minigame') { if (item.variant) addMinigame(item.variant); else setWall(true); return; }
    if (item.opens && !item.variant) { setLevel(item.type); setSort('all'); setQuery(''); setAt(0); return; }
    remember(item.key); onPick(item.variant ? { type: item.type, variant: item.variant } : { type: item.type });
  };
  const chooseCategory = (key: string) => {
    if (level) setSort(key); else { setCategory(key); if (key !== 'recent' && key !== 'prefabs') lastCategory = key; }
    if (longList && key !== 'prefabs') { requestAnimationFrame(() => list.current?.querySelector(`[data-group="${key}"]`)?.scrollIntoView({ block: 'start' })); return; }
    setAt(0); };
  const moveCategory = (step: number, from = active) => { if (!categories.length) return; const next = categories[(Math.max(0, categories.findIndex(entry => entry.key === from)) + step + categories.length) % categories.length]!.key; chooseCategory(next); return next; };
  const onTabKey = (event: KeyboardEvent) => {
    const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0; if (!step) return;
    // From the tab that has the focus (which need not be the chosen one).
    event.preventDefault(); event.stopPropagation(); const next = moveCategory(step, (event.target as HTMLElement).closest<HTMLElement>('[data-tab]')?.dataset['tab']);
    requestAnimationFrame(() => tabs.current?.querySelector<HTMLElement>(`[data-tab="${next}"]`)?.focus());
  };
  const focusItem = (next: number) => { setAt(next); requestAnimationFrame(() => list.current?.querySelectorAll<HTMLElement>('[role=menuitem]')[next]?.focus()); };
  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); if (level) { setLevel(null); setAt(0); } else onCancel(); return; }
    const typing = event.target === search.current;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { if (!items.length) return; event.preventDefault(); const next = (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; if (typing) setAt(next); else focusItem(next); }
    else if ((event.key === 'ArrowLeft' || event.key === 'ArrowRight') && !(typing && query)) { event.preventDefault(); moveCategory(event.key === 'ArrowRight' ? 1 : -1); }
    else if (event.key === 'Enter' && typing && shown) { event.preventDefault(); pick(shown); }
  };
  useEffect(() => { list.current?.querySelector('.on')?.scrollIntoView({ block: 'nearest' }); }, [index]);
  const heading = current ? `${label} · ${current.name}` : label;
  const game = shown?.variant && (isMinigameKey(shown.variant) || shown.variant in GAME_COVERS) ? shown.variant as ArcadeGame : shown?.variant?.startsWith('where-in-the-world:') ? 'where-in-the-world' : null;
  const group = shown ? SCENE_GROUPS.find(entry => entry.types.includes(shown.type)) : undefined;
  // What the preview draws and says per type (board FlowDesktopAdd): answer tiles, bars or the type's icon; a longer line; a few facts.
  const games = (SCENE_VARIANTS['minigame'] ?? []).length;
  const examples: Record<SceneType, { kind: 'tiles' | 'bars' | 'big' | 'board'; long: string; facts: string[] }> = {
    quiz: { kind: 'tiles', long: t('longQuiz'), facts: [t('phones'), t('fScored'), t('fSeconds', { count: 20 })] }, order: { kind: 'bars', long: t('longOrder'), facts: [t('phones'), t('fScored')] },
    number: { kind: 'big', long: t('longNumber'), facts: [t('phones'), t('fScored'), t('fSeconds', { count: 20 })] },
    writing: { kind: 'big', long: t('longWriting'), facts: [t('phones'), t('fPairsVote')] }, upload: { kind: 'big', long: t('longUpload'), facts: [t('phones'), t('fMedia')] },
    drawing: { kind: 'big', long: t('longDrawing'), facts: [t('phones'), t('fPairsVote')] }, challenge: { kind: 'big', long: t('longChallenge'), facts: [t('fInRoom'), t('fHostScores')] },
    vote: { kind: 'bars', long: t('longVote'), facts: [t('phones'), t('fScored')] }, minigame: { kind: 'big', long: t('longMinigame', { count: games }), facts: [t('phones'), t('fGames', { count: games })] },
    draw: { kind: 'big', long: t('longDraw'), facts: [t('fRandom'), t('fSharedRoute')] }, 'draw-routes': { kind: 'big', long: t('longDrawRoutes'), facts: [t('fRandom'), t('fBranches')] },
    duel: { kind: 'big', long: t('longDuel'), facts: [t('fTwoPlayers'), t('fBets')] }, wheel: { kind: 'big', long: t('longWheel'), facts: [t('fHostSpins')] },
    intro: { kind: 'big', long: t('longIntro'), facts: [t('fEveryScreen')] }, info: { kind: 'big', long: t('longInfo'), facts: [t('fEveryScreen')] }, round: { kind: 'big', long: t('longRound'), facts: [t('fEveryScreen')] },
    scoreboard: { kind: 'bars', long: t('longScoreboard'), facts: [t('fEveryScreen')] }, points: { kind: 'bars', long: t('longPoints'), facts: [t('fEveryScreen')] }, whowrote: { kind: 'big', long: t('longWhoWrote'), facts: [t('phones'), t('fScored')] }, aboutplayer: { kind: 'tiles', long: t('longAboutPlayer'), facts: [t('phones'), t('fScored')] }, quizboard: { kind: 'board', long: t('longQuizBoard'), facts: [t('phones'), t('fHostDecides'), t('fScored')] }, mostlikely: { kind: 'big', long: t('longMostLikely'), facts: [t('phones'), t('fVote')] }, answers: { kind: 'big', long: t('longAnswers'), facts: [t('fEveryScreen'), t('fHostSteps')] }, route: { kind: 'bars', long: t('longRoute'), facts: [t('fBranches'), t('fVote')] },
    teams: { kind: 'big', long: t('longTeams'), facts: [t('fTeams')] }, 'end-teams': { kind: 'big', long: t('longEndTeams'), facts: [t('fEveryScreen')] } };
  const example = shown ? examples[shown.type] : undefined;
  return <div className="scene-picker ui-pop-in" role="dialog" aria-label={heading} onPointerDown={event => event.stopPropagation()} onKeyDown={onKey}>
    {/* On a phone the picker is a sheet with its own title and Cancel. */}
    <div className="picker-phone-head"><span className="bar-sheet-grabber" aria-hidden="true" /><div><strong>{heading}</strong>{where && <span>{where}</span>}</div>
      <button type="button" className="ui-press" onClick={onCancel}>{c('cancel')}</button></div>
    <div className="picker-top">
      {current ? <><button type="button" className="picker-back ui-press" onClick={() => { setLevel(null); setAt(0); }}><Icon name="chevron-left" size={16} />{SCENE_GROUPS.find(entry => entry.types.includes(current.type))?.name ?? c('back')}</button>
        <span aria-hidden="true">/</span><strong>{current.name}</strong></> : <Icon name="search" size={17} />}
      <input ref={search} type="text" className={current ? 'picker-search narrow' : 'picker-search'} aria-label={t('searchLabel')} placeholder={current ? t('searchGames') : t(phone ? 'searchShort' : 'searchPlaceholder')} value={query}
        onChange={event => {
          // A then Q / V / M: right after opening with A, the next key adds a quiz or a vote, or opens the minigames.
          const quick = quickKeys && !query && !level && Date.now() - opened < 1500 ? QUICK[event.target.value.toLowerCase()] : undefined;
          if (quick) { pick(typeItem(quick)); return; }
          setQuery(event.target.value); setAt(0);
        }} />
      <button type="button" className="picker-close ui-press" aria-label={c('cancel')} title={c('cancel')} onClick={onCancel}><Icon name="x" size={16} /></button>
    </div>
    <div className="picker-body">
      <div ref={tabs} className="picker-categories" role="tablist" aria-orientation="vertical" aria-label={c(level ? 'minigameSorts' : 'sceneSorts')} onKeyDown={onTabKey}>
        {!words.length && categories.map(entry => <button key={entry.key} type="button" role="tab" aria-label={entry.name} data-tab={entry.key} data-count={entry.count ?? undefined} aria-selected={active === entry.key} aria-controls={`${id}-list`}
          tabIndex={active === entry.key ? 0 : -1} onClick={() => chooseCategory(entry.key)}><Icon name={entry.icon} size={15} /><span>{entry.name}</span></button>)}
        {words.length > 0 && <p className="picker-found">{t(items.length === 1 ? 'foundOne' : 'foundMany', { count: items.length })}</p>}
      </div>
      <div ref={list} id={`${id}-list`} className="picker-list" role="menu" aria-label={heading}>
        {longList && active !== 'prefabs' ? (() => { let position = -1; return sections.map(section => <div key={section.key} role="group" aria-label={section.name}>
          <p className="picker-group-head" data-group={section.key} aria-hidden="true"><span>{section.name}</span><span>{section.items.length}</span></p>
          {section.items.map(item => { position += 1; const at = position; return <button key={`${section.key}:${item.key}`} type="button" role="menuitem" aria-haspopup={item.opens && !item.variant ? 'menu' : undefined} className={`picker-item${at === index ? ' on' : ''}`}
            onFocus={() => setAt(at)} onClick={() => pick(item)}>
            <span className={`picker-icon tint-${item.tint}`}><Icon name={item.icon} size={18} /></span><span className="picker-item-text"><strong>{item.name}</strong><small>{item.hint}</small></span>
            {item.opens && !item.variant && <Icon name="chevron-right" size={15} className="picker-more" />}</button>; })}</div>); })()
        : items.map((item, position) => <button key={item.key} type="button" role="menuitem" aria-haspopup={item.opens && !item.variant ? 'menu' : undefined} className={`picker-item${position === index ? ' on' : ''}`}
          onPointerMove={() => setAt(position)} onFocus={() => setAt(position)} onClick={() => pick(item)}>
          <span className={`picker-icon tint-${item.tint}`}><Icon name={item.icon} size={18} /></span><span className="picker-item-text"><strong>{item.name}</strong><small>{item.hint}</small></span>
          {item.opens && !item.variant && <Icon name="chevron-right" size={15} className="picker-more" />}</button>)}
        {!words.length && active === 'prefabs' && onPrefab && <PrefabMenu onInsert={onPrefab} />}
        {words.length > 0 && !items.length && <p className="picker-empty">{t('nothing', { query: query.trim() })}</p>}
      </div>
      <div className="picker-preview" aria-live="polite">
        {shown ? <>
          <div className="picker-stage" aria-hidden="true">{game ? <GameCover game={game} /> : example?.kind === 'board' ? <QuizBoardPicture /> : <><strong>{example?.kind === 'tiles' ? t('exampleQuestion') : shown.name}</strong>
            {example?.kind === 'tiles' ? <span className="picker-tiles"><i /><i /><i /><i /></span> : example?.kind === 'bars' ? <span className="picker-bars"><i /><i /><i /></span>
              : <span className="picker-big"><Icon name={shown.icon} size={28} /></span>}</>}
            {example?.kind !== 'board' && <span className="picker-stage-where">{t('sharedScreen')}</span>}</div>
          <div className="picker-about"><strong>{shown.name}</strong><p>{shown.variant || !example ? shown.hint : example.long}</p></div>
          <p className="picker-chips">{shown.variant || !example ? <><span>{t('phones')}</span>{group && <span>{group.name}</span>}</> : example.facts.map(fact => <span key={fact}>{fact}</span>)}</p>
          <span className="picker-grow" />
          <button type="button" className="picker-add ui-press" tabIndex={-1} onClick={() => pick(shown)}>{shown.opens && !shown.variant ? t('choose', { name: shown.name }) : t('add', { name: /^[A-Z][a-z]/.test(shown.name) && !shown.variant ? shown.name.charAt(0).toLowerCase() + shown.name.slice(1) : shown.name })}<Icon name="corner-down-left" size={13} /></button>
        </> : <p className="picker-empty">{active === 'prefabs' ? t('prefabsHint') : ''}</p>}
      </div>
    </div>
    {wall && <MinigameWallDialog onPick={key => { setWall(false); addMinigame(key); }} onClose={() => setWall(false)} />}
    <div className="picker-foot" aria-hidden="true">
      <span><Icon name="arrow-up" size={12} /><Icon name="arrow-down" size={12} /> {t('toChoose')}</span><span><Icon name="arrow-left-right" size={12} /> {t('toCategory')}</span><span>↵ {t('toAdd')}</span>
      <span className="picker-also">{t('also')}</span>
    </div>
  </div>;
}
