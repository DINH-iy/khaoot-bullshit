import { Icon } from '../controls/icons.js';
import { Loader } from '../../ui/loader.js';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { LibraryItem } from '@party/contracts';
import { FlowView } from '../flow/flow-view.js';
import { SceneView, sceneOrder } from '../scene/scene-view.js';
import { useLive } from '../live/use-live.js';
import { LookView } from '../look/look-view.js';
import { COLUMN_STEP, SCENE_GROUPS, SCENE_TYPES, addScene as addSceneTo, cardText, estimateMinutes, freeSpot, isCardKey, isRoute, snap, type Definition, type SceneType, type Stage } from '../model.js';
import { addAnother } from '../scene/setup/another.js';
import { setStepsOn, stepsOn as readStepsOn, useStepsOn } from '../scene/setup/memory.js';
import { SetupWindow } from '../scene/setup/setup-window.js';
import { hasSetup } from '../scene/setup/steps.js';
import type { SetupTarget } from '../scene/setup/target.js';
import { settingKind } from '../scene/settings/setting-list.js';
import { MINIGAME_KEYS } from '@party/contracts';
import { useDraft } from './use-draft.js';
import { hostMenuHref, mayDo, useHostAccess, type HostRole } from '../../owner/use-host-access.js';
import { GameSettingsPanel } from './game-settings.js';
import { SimpleEditor } from '../simple/simple-editor.js';
import { InvitePanel } from './invite-panel.js';
import { FieldLimit } from '../controls/field-limit.js';
import { readMemory, rememberPlace } from './editor-memory.js';
import { editingAction, editingLabel, readZoomShortcuts, rememberZoomShortcuts, type ZoomShortcuts } from '../flow/zoom-shortcuts.js';
import { HelpPanel } from './help-panel.js';
import { ShowMe } from '../guides/show-me.js';
import { sceneIcon } from '../controls/icons.js';
import { pendingClaim, useMe } from '../../people/use-me.js';
import { chooseTheme, currentTheme } from '../../theme.js';
import { HistoryPanel } from './history-panel.js';
import { SavePointsPanel } from './save-points-panel.js';
import { MediaLibraryDialog } from '../scene/fields/media-field.js';
import { MediaLibraryOpener } from '../../room-extras/cue-library.js';
import { GraphLibraryDialog } from '../graph-library/graph-library.js';
import { MusicPage } from '../music/music-page.js';
import { useTexts, type TextKeyOf } from '../../i18n/texts.js';
import { KEYS, PHONE, barKeys, useMatches, type BarPanel, type BarRow, type Command, type ProblemRow, type PublishModel } from './bar-model.js';
import { TopBar, VIEWS, type BarProps } from './top-bar.js';
import { PhoneBar, PhoneDock } from './phone-bar.js';
import { CommandMenu } from './command-menu.js';
import { sceneName } from './history-labels.js';
import { newId, roomApi } from '../../room/api.js';
import '../editor.css';
// After editor.css, so the redesigned parts win over the rules they replace.
import './bar.css';
import './history.css';
import '../controls/menus.css';
import '../flow/flow.css';
import { gameOutline } from './game-outline.js';
import { FillMenu } from '../controls/fill-menu/fill-menu.js';
import { gameScenes, gameTeams } from '../controls/fill-menu/game.js';
import { backToText, useFillGame } from '../controls/fill-menu/store.js';
import { fieldsOf } from './field-settings.js';
import { PlaceholderFieldsContext } from '../../presentation/scene-text.js';
import '../scene/scene.css';
import '../scene/media.css';
import './settings.css';

type View = 'flow' | 'scene' | 'look';
const VIEW_NAMES = { flow: 'viewFlow', scene: 'viewScene', look: 'viewLook' } as const satisfies Record<View, TextKeyOf<'editor-shell'>>;

/**
 * The editor page: the owner or editor bar (when signed in) above the editors. An
 * invite link (…#person=<key>) signs this device in first; the editor waits for it.
 */
export function EditorShell({ gameId }: { gameId: string }) {
  const [ready, setReady] = useState(() => !pendingClaim()); const t = useTexts('editor-shell');
  useEffect(() => { const claim = pendingClaim(); if (claim) void claim.finally(() => setReady(true)); }, []);
  return ready ? <EditorPage gameId={gameId} /> : <Loader full label={t('signingIn')} />;
}

function EditorPage({ gameId }: { gameId: string }) {
  const check = useHostAccess(); const access = check?.role;
  const role = access === 'owner' || access === 'editor' ? access : null;
  // What one may do in the app (the game's own permissions come with the draft).
  const allowed = { host: mayDo(check, 'rooms.host'), make: mayDo(check, 'games.make'), media: mayDo(check, 'media.manage'), permissions: check?.permissions ?? [] };
  const { person } = useMe();
  const historyIdentity = role === 'owner' ? 'owner' : role === 'editor' ? person?.id : undefined;
  // No separate bar above the editor: its own "p." menu opens the other places, so it keeps one header.
  // The Simple editor for people the owner switched it on for (Admin, People); the owner can look at it with ?simple=1.
  const simple = check?.simpleEditor === true || (role === 'owner' && new URLSearchParams(location.search).get('simple') === '1');
  return <div className="editor-page"><EditorBody key={gameId} gameId={gameId} role={role} allowed={allowed} historyIdentity={historyIdentity} simple={simple} /><FieldLimit /><FillMenu /></div>;
}

/** Both editors over one draft: the Flow editor (the map) and the Scene editor (slide by slide). */
type Allowed = { host: boolean; make: boolean; media: boolean; permissions: readonly string[] };
const TYPING = 'input, textarea, select, [role=combobox], [role=menu], [role=dialog], dialog, [aria-modal=true], [contenteditable]';
const VIEW_KEYS: Record<string, View> = { f: 'flow', s: 'scene', l: 'look' };
const ADD_KEYS: Record<string, SceneType> = { q: 'quiz', v: 'vote', m: 'minigame' };
function EditorBody({ gameId, role, allowed, historyIdentity, simple }: { gameId: string; role: HostRole | null; allowed: Allowed; historyIdentity: string | undefined; simple: boolean }) {
  const d = useDraft(gameId, historyIdentity); const t = useTexts('editor-shell'); const b = useTexts('editor-bar');
  // The game's own placeholder fields: tinted in texts, and My lists in the menu Filled in by the room.
  const gameFields = d.definition ? fieldsOf(d.definition) : []; const fieldNames = gameFields.map(field => field.name);
  const mediaText = useTexts('editor-media'); const graphText = useTexts('graph-library'); const setupText = useTexts('scene-setup'); const endText = useTexts('end-screen');
  const [zoomShortcuts, setZoomShortcuts] = useState(readZoomShortcuts);
  const changeZoomShortcuts = (shortcuts: ZoomShortcuts) => { setZoomShortcuts(shortcuts); rememberZoomShortcuts(shortcuts); };
  const [libraryOpen, setLibraryOpen] = useState(false);
  // A library picker (a mixer track, a moment sound) can open the whole media library over it to find or upload a song.
  const [audioPick, setAudioPick] = useState<{ pick: (item: LibraryItem) => void }>();
  const openAudioLibrary = useCallback((pick: (item: LibraryItem) => void) => setAudioPick({ pick }), []);
  const [graphsOpen, setGraphsOpen] = useState(false);
  const [musicOpen, setMusicOpen] = useState<false | true | 'moments'>(false);
  const [settingsStart, setSettingsStart] = useState<'fields'>(); const [settingsVisit, setSettingsVisit] = useState(0);
  const phone = useMatches(PHONE);
  // The bottom-left bar: the map puts its zoom, Tidy up and Tips in this slot, before History.
  const [cornerSlot, setCornerSlot] = useState<HTMLElement | null>(null);
  // The one thing open from the bar: the p. menu, Problems, the command menu, who is editing, Rehearse or Publish.
  const [panel, setPanel] = useState<BarPanel>(null);
  // Coming back opens the same place (K2): the link's view wins, then what was open last time in this browser.
  const [memory] = useState(() => readMemory(gameId)); const [helping, setHelping] = useState(false);
  // Show me from the Guides: the step whose place is highlighted (help is closed meanwhile).
  const [showing, setShowing] = useState<{ topic: string; step: number } | null>(null); const [theme, setTheme] = useState(currentTheme);
  const [view, setViewState] = useState<View>(() => { const wanted = new URLSearchParams(location.search).get('view'); return wanted === 'flow' || wanted === 'scene' || wanted === 'look' ? wanted : memory.view ?? 'flow'; });
  // Your games' “Fix in editor →” and “Share & invite…” open the editor at that scene or panel (`scene`, `panel`).
  const [linked] = useState(() => { const params = new URLSearchParams(location.search); return { scene: params.get('scene'), panel: params.get('panel') }; });
  const [selected, setScenes] = useState<string[]>(linked.scene ? [linked.scene] : memory.selected ?? []);
  // The end screen, open in the Scene editor like a scene. It is no scene of the game: the last one stays selected under it, so a new scene goes between them.
  const [endOpen, setEndOpen] = useState(!linked.scene && memory.end === true);
  const setSelected = useCallback((keys: string[]) => { setScenes(keys); setEndOpen(false); }, []);
  // A scene to bring into view on the map (from the problems box); `at` makes the same scene count again.
  const [focus, setFocus] = useState<{ key: string; at: number } | null>(linked.scene ? { key: linked.scene, at: 0 } : null);
  const opening = linked.panel ?? (linked.scene ? null : memory.panel);
  const [exporting, setExporting] = useState(opening === 'export'); const [settings, setSettings] = useState(opening === 'settings'); const [inviting, setInviting] = useState(opening === 'invite');
  const [savePoints, setSavePoints] = useState(opening === 'savePoints');
  // Remembered scenes that no longer exist (deleted meanwhile) are dropped once the game is loaded.
  const checked = useRef(false);
  // The Scene editor's own commands (Reset position, Reset layout), filled in while it is shown.
  const sceneCommands = useRef<Command[]>([]);
  useEffect(() => { if (!d.definition || checked.current) return; checked.current = true; const keys = new Set(d.definition.nodes.map(node => node.key)); setScenes(current => current.filter(key => keys.has(key))); }, [d.definition]);
  useEffect(() => { rememberPlace(gameId, { view, selected, end: endOpen, panel: settings ? 'settings' : inviting ? 'invite' : exporting ? 'export' : savePoints ? 'savePoints' : null }); }, [gameId, view, selected, endOpen, settings, inviting, exporting, savePoints]);
  const openPanel = (next: 'settings' | 'invite' | 'export' | 'savePoints') => { setSettings(next === 'settings'); setInviting(next === 'invite'); setExporting(next === 'export'); setSavePoints(next === 'savePoints'); };
  const fillTeams = useMemo(() => d.definition ? gameTeams(d.definition) : [], [d.definition]); const fillScenes = useMemo(() => d.definition ? gameScenes(d.definition) : [], [d.definition]);
  useFillGame({ fields: gameFields, teams: fillTeams, scenes: fillScenes, openLists: simple || d.readOnly ? null : () => { setSettingsStart('fields'); setSettingsVisit(visit => visit + 1); openPanel('settings'); } });
  // What others see of you: the scenes you have selected (in the Scene editor, the one you are on).
  const first = useMemo(() => d.definition ? sceneOrder(d.definition).rows[0]?.node.key : undefined, [d.definition]);
  const working = useMemo(() => view === 'scene' ? [selected[0] ?? first].filter(key => key !== undefined) : selected, [view, selected, first]);
  const live = useLive(gameId, { view, selected: working }, d.adopt, d.refresh);
  const setView = (next: View) => { setViewState(next); const url = new URL(location.href); url.searchParams.set('view', next); history.replaceState(null, '', url); };
  // The frame's keys (DESIGN.md §5). `shortcuts` is filled in below, once the game is loaded and its actions exist.
  const shortcuts = useRef<(event: KeyboardEvent, typing: boolean) => void>(() => {});
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => shortcuts.current(event, Boolean((event.target as HTMLElement).closest(TYPING)));
    window.addEventListener('keydown', keydown); return () => window.removeEventListener('keydown', keydown);
  }, []);
  // The steps of a scene (page 71), over whichever editor is open. Everything done in them is one step in the history.
  const [setup, setSetup] = useState<SetupTarget | null>(null); const visits = useRef(0); const stepsAlways = useStepsOn();
  const { beginVisit, endVisit } = d;
  const openSetup = (nodeKey: string, stageKey: string, fresh: boolean, more?: Pick<SetupTarget, 'picked' | 'queue'>) => { beginVisit(fresh); setSetup({ nodeKey, stageKey, fresh, visit: visits.current += 1, ...more }); };
  /** A minigame or a map game: which one was chosen where it was added. */
  const gamePicked = (stage: Stage) => stage.kind === 'minigame' && !stage['draw'];
  /** A scene was just added: its steps open, unless one switched them off or it has none. */
  const sceneAdded = (next: Definition, nodeKey: string, index = 0) => {
    const stage = next.nodes.find(node => node.key === nodeKey)?.stages[index]; if (!stage || d.readOnly || !readStepsOn() || !hasSetup(settingKind(stage, next.startNodeKey === nodeKey && index === 0))) return;
    openSetup(nodeKey, stage.key, true, { picked: gamePicked(stage) });
  };
  const chord = useRef<{ key: string; at: number } | null>(null);
  const gamesHref = hostMenuHref(role);
  if (d.loadError) return <main className="editor-message"><p role="alert" className="error">{d.loadError}</p>{gamesHref && <p><a href={gamesHref}>{t('backToGames')}</a></p>}</main>;
  // The app's one full-screen loader (board StLoader), the same as while the editor downloads, so opening reads as one wait.
  if (!d.definition || !d.draft) return <Loader full label={t('opening')} />;
  if (simple) return <PlaceholderFieldsContext.Provider value={fieldNames}><div className="editor" data-theme={theme}><SimpleEditor d={d} gamesHref={gamesHref} /></div></PlaceholderFieldsContext.Provider>;
  const { definition, draft } = d; const nodes = definition.nodes; const routes = nodes.filter(isRoute).length;
  const ready = d.issues.length === 0 && d.save === 'saved';
  // Problems of the whole game (not on a scene) are fixed in Game settings: that menu item shows their count.
  const gameIssues = d.issues.filter(issue => !issue.nodeKey || !nodes.some(node => node.key === issue.nodeKey));
  const count = (number: number) => number === 1 ? b('oneProblem') : b('manyProblems', { count: number });
  const problemCount = count(d.issues.length);
  // Rehearsing skips scenes it cannot reach from where it starts (work in progress), as the server does:
  // only problems of the whole game and of the scenes it would play stop it. Publishing needs every problem fixed.
  const blocking = (start: string | undefined) => {
    if (!start) return 0; const reached = new Set<string>(); const queue = [start];
    while (queue.length) { const key = queue.shift()!; if (reached.has(key)) continue; reached.add(key); for (const edge of definition.edges) if (edge.from === key) queue.push(edge.to); }
    return d.issues.filter(issue => !issue.nodeKey || reached.has(issue.nodeKey)).length;
  };
  const fromStart = blocking(definition.startNodeKey); const fromScene = blocking(selected[0]);
  const overview = `${t(nodes.length === 1 ? 'sceneOne' : 'sceneMany', { count: nodes.length })}${routes ? ` · ${t(routes === 1 ? 'choiceOne' : 'choiceMany', { count: routes })}` : ''}`;
  const openEnd = () => { const last = sceneOrder(definition).rows.at(-1)?.node.key; if (last) setSelected([last]); setEndOpen(true); setView('scene'); };
  const goToScene = (key: string) => { setSelected([key]); if (view === 'look') setView('scene'); setFocus({ key, at: Date.now() }); };
  const toggleTheme = () => { const next = theme === 'dark' ? 'light' : 'dark'; chooseTheme(next); setTheme(next); };
  // A copy of the whole game (saved first), opened in the editor; the original stays as it is.
  const copyGame = () => {
    const copy = newId(); d.setNotice(t('copying'));
    void d.saveNow().then(() => roomApi('/api/host/games', { gameId: copy, title: t('copyTitle', { title: d.definition?.title ?? '' }).slice(0, 160), startFrom: null, copyOf: gameId }))
      .then(() => { location.href = `/?edit=${copy}`; }).catch(() => d.setNotice(t('copyFailed')));
  };
  // A scene added from the command menu or its keys lands to the right of the selected scene (or of the last one).
  const addScene = (type: SceneType) => {
    if (d.readOnly) return;
    const cards = Object.entries(d.positions).filter(([key]) => isCardKey(key)); const base = d.positions[selected[0] ?? ''] ?? cards.reduce<{ x: number; y: number }>((far, [, point]) => point.x > far.x ? point : far, cards[0]?.[1] ?? { x: 0, y: 0 });
    const result = addSceneTo(definition, type); const wanted = { x: snap(base.x + COLUMN_STEP), y: snap(base.y) };
    d.change(result.definition, { ...d.positions, [result.key]: freeSpot(result.definition, { ...d.positions, [result.key]: wanted }, result.key, wanted) });
    setSelected([result.key]); if (view === 'look') setView('scene'); requestAnimationFrame(() => setFocus({ key: result.key, at: Date.now() }));
    sceneAdded(result.definition, result.key);
  };
  const closeSetup = (nodeKey: string | null) => { endVisit(); setSetup(null);
    // What opened the steps is often gone (the list of scenes to add): the keyboard goes on in the scene, or on the map.
    requestAnimationFrame(() => { if (!document.activeElement || document.activeElement === document.body) document.querySelector<HTMLElement>('.calm-panel :is(textarea, input, button):not(:disabled), .flow-add')?.focus({ preventScroll: true }); });
    if (nodeKey) { setSelected([nodeKey]); if (view === 'flow') setFocus({ key: nodeKey, at: Date.now() }); } };
  /** The scenes a party choice made on the way: their own steps, one after another. */
  const setUpNext = (keys: readonly string[]) => { const [key, ...queue] = keys; const node = definition.nodes.find(entry => entry.key === key); const stage = node?.stages[0]; if (!node || !stage) { closeSetup(null); return; }
    endVisit(); setSelected([node.key]); openSetup(node.key, stage.key, false, { picked: gamePicked(stage), queue }); };
  const addAnotherScene = (nodeKey: string, index: number) => {
    const next = addAnother(definition, d.positions, nodeKey, index); endVisit(); d.change(next.definition, next.positions); setSelected([next.nodeKey]);
    openSetup(next.nodeKey, next.definition.nodes.find(node => node.key === next.nodeKey)!.stages[next.index]!.key, true);
  };

  const problems: ProblemRow[] = d.issues.map((issue, index) => {
    const node = issue.nodeKey ? nodes.find(entry => entry.key === issue.nodeKey) : undefined;
    return { key: `${issue.nodeKey ?? 'game'}-${index}`, scene: node ? sceneName(definition, node.key) : b('wholeGame'),
      message: `${node && issue.stageIndex !== null && node.stages.length > 1 ? t('part', { number: issue.stageIndex + 1 }) : ''}${issue.message}`,
      go: node ? () => goToScene(node.key) : issue.path?.startsWith('finale') ? openEnd : () => openPanel('settings') };
  });
  const cannotStart = d.busy || d.save !== 'saved';
  const why = (blocked: number, fine: string) => blocked ? b('fixFirstSub', { problems: count(blocked) }) : d.save !== 'saved' ? b('savingSub') : fine;
  const one = selected.length === 1 ? selected[0]! : null;
  const rehearse: BarRow[] | null = d.can('game.rehearse') ? [
    { key: 'start', icon: 'play', label: b('fromStart'), sub: why(fromStart, b('fromStartSub')), kbd: KEYS.rehearse, disabled: cannotStart || fromStart > 0, run: () => d.rehearse(null) },
    one ? { key: 'scene', icon: 'arrow', label: b('fromScene', { scene: sceneName(definition, one) }), sub: why(fromScene, b('fromSceneSub')), kbd: KEYS.fromScene, disabled: cannotStart || fromScene > 0, run: () => d.rehearse(one),
      phone: { label: b('fromSelected'), sub: sceneName(definition, one) } }
      : { key: 'scene', icon: 'arrow', label: b('fromSceneNone'), sub: b('fromSceneNoneSub'), disabled: true },
    // The test bench: the draft from the start, with the host screen and virtual phones side by side in one tab.
    { key: 'bench', icon: 'monitor', label: b('testBench'), sub: why(fromStart, b('testBenchSub')), disabled: cannotStart || fromStart > 0, run: () => d.rehearse(null, false, true), phone: { label: b('testBench'), sub: b('testBenchPhoneSub') } },
  ] : null;
  // Publishing and playing: each only when one's role allows it (the server checks again). Opening a real room is hosting.
  const live3 = draft.published; const next = (live3?.number ?? 0) + 1;
  const publish: PublishModel | null = d.can('game.publish') || allowed.host ? {
    title: d.issues.length === 1 ? b('problemsTitleOne') : d.issues.length ? b('problemsTitleMany', { count: d.issues.length }) : d.save !== 'saved' ? b('savingTitle') : live3?.matchesDraft ? b('liveTitle', { number: live3.number }) : b('readyTitle'),
    sub: live3?.matchesDraft ? b('nothingNew') : live3 ? b('keepPlaying', { number: live3.number }) : b('firstPublish'),
    phoneSub: live3 ? b(live3.matchesDraft ? 'liveNoChanges' : 'liveChanges', { number: live3.number }) : b('notPublished'),
    mayPublish: d.can('game.publish'), publishLabel: b('publishVersion', { number: next }), canPublish: !d.busy && ready && !live3?.matchesDraft, publish: d.publish,
    mayPlay: allowed.host, playLabel: live3 ? b('playVersion', { number: live3.number }) : b('playNone'), canPlay: !d.busy && Boolean(live3), play: d.play,
  } : null;
  const badge = live3?.matchesDraft ? { label: b('liveBadge', { number: live3.number }), title: b('liveBadgeTitle', { number: live3.number }) }
    : { label: b('draftBadge'), title: b(live3 ? 'draftBadgeTitle' : 'neverPublishedTitle') };

  const game: BarRow[] = [
    { key: 'settings', head: b('thisGame'), icon: 'sliders', label: t('gameSettings'), sub: b('settingsSub'), kbd: KEYS.settings, problems: gameIssues.length, run: () => openPanel('settings') },
    { key: 'music', icon: 'music', label: b('musicPage'), sub: b('musicPageSub'), kbd: KEYS.music, run: () => setMusicOpen(true) },
    { key: 'share', icon: 'invite', label: b('shareInvite'), sub: b('shareSub'), run: () => openPanel('invite') },
    ...(d.can('game.savePoints') ? [{ key: 'versions', icon: 'clock' as const, label: b('versions'), sub: b('versionsSub'), kbd: KEYS.save, run: () => openPanel('savePoints') }] : []),
    ...(role ? [{ key: 'media', icon: 'image' as const, label: mediaText('library'), sub: b('mediaSub'), run: () => setLibraryOpen(true) },
      { key: 'graphs', icon: 'chart-column' as const, label: graphText('title'), sub: b('graphsSub'), run: () => setGraphsOpen(true) }] : []),
    { key: 'copy', icon: 'copy', label: b('copyExport'), sub: b('copyExportSub'), run: () => openPanel('export') },
    // The steps of a new scene, on or off for the person at this browser.
    ...(d.mayEdit ? [{ key: 'steps', icon: 'footprints' as const, label: setupText('always'), checked: stepsAlways, run: () => setStepsOn(!stepsAlways) }] : []),
    // View only: look through the game without changing anything by accident.
    ...(d.mayEdit ? [{ key: 'viewOnly', icon: 'eye' as const, label: b('viewOnly'), kbd: KEYS.view, checked: d.readOnly, run: () => d.setReadOnly(!d.readOnly) }] : []),
  ];
  const places: BarRow[] = [
    ...(role ? [{ key: 'games', icon: 'back' as const, label: b('yourGames'), href: '/?host=1#my-games' }] : []),
    ...(allowed.host ? [{ key: 'host', icon: 'play' as const, label: b('hostMenu'), href: '/?host=1' }] : []),
    ...(role === 'owner' ? [{ key: 'admin', icon: 'admin' as const, label: b('admin'), href: '/?admin' }] : []),
  ].map((row, index) => index ? row : { ...row, separated: true, head: b('goTo') });
  const themeRow: BarRow = { key: 'theme', icon: theme === 'dark' ? 'sun' : 'moon', label: t(theme === 'dark' ? 'lightMode' : 'darkMode'), run: toggleTheme };
  const feedbackRow: BarRow = { key: 'feedback', icon: 'flag', label: b('feedback'), run: () => (document.querySelector('.feedback-tab') as HTMLElement | null)?.click() };
  places.push(feedbackRow);
  const helpRow: BarRow = { key: 'help', icon: 'help', label: t('help'), kbd: barKeys(editingLabel('help', zoomShortcuts.edits.help)), run: () => setHelping(true) };
  const undo: BarRow = { key: 'undo', icon: 'undo', label: t('undo'), kbd: barKeys(editingLabel('undo', zoomShortcuts.edits.undo)), disabled: !d.canUndo, run: d.undo };
  const redo: BarRow = { key: 'redo', icon: 'redo', label: t('redo'), kbd: barKeys(editingLabel('redo', zoomShortcuts.edits.redo)), disabled: !d.canRedo, run: d.redo };

  // The command menu: the short list (`always`) and, once you type, every scene, scene type and command.
  const issuesOf = (key: string) => d.issues.filter(issue => issue.nodeKey === key).length;
  const shortScenes = new Set([...selected, ...nodes.filter(node => issuesOf(node.key)).map(node => node.key), ...nodes.map(node => node.key)].slice(0, 3));
  const asCommand = (row: BarRow, group: Command['group'], extra: Partial<Command> = {}): Command => ({ key: row.key, group, icon: row.icon, label: row.label, ...(row.kbd ? { kbd: row.kbd } : {}), ...(row.disabled ? { disabled: true } : {}),
    run: row.href ? () => { location.href = row.href!; } : row.run ?? (() => undefined), ...extra });
  const commands: Command[] = [
    ...nodes.map(node => { const card = cardText(definition, node); const wrong = issuesOf(node.key);
      return { key: `scene-${node.key}`, group: 'scenes' as const, icon: sceneIcon(card.kind, card.input), label: sceneName(definition, node.key), hint: wrong ? count(wrong) : card.label, always: shortScenes.has(node.key), run: () => goToScene(node.key) }; }),
    { key: 'scene-end', group: 'scenes' as const, icon: 'trophy', label: endText('heading'), hint: endText('alwaysLastShort'), run: openEnd },
    ...SCENE_TYPES.filter(entry => entry.type !== 'draw-routes').map(entry => ({ key: `add-${entry.type}`, group: 'add' as const, icon: entry.icon, disabled: d.readOnly, run: () => addScene(entry.type),
      label: entry.type === 'quiz' ? b('addQuiz') : entry.type === 'vote' ? b('addVote') : entry.type === 'minigame' ? b('addMinigame') : b('addOther', { name: entry.name }),
      hint: entry.type === 'minigame' ? b('hintGames', { count: MINIGAME_KEYS.length }) : SCENE_GROUPS.find(group => group.types.includes(entry.type))?.name ?? '',
      ...(entry.type === 'quiz' ? { kbd: KEYS.addQuiz, always: true } : entry.type === 'vote' ? { kbd: KEYS.addVote, always: true } : entry.type === 'minigame' ? { kbd: KEYS.addGame, always: true } : {}) })),
    ...(rehearse ? [asCommand({ ...rehearse[0]!, label: b('rehearseFromStart') }, 'game', { always: true }), asCommand({ ...rehearse[1]!, label: `${b('rehearse')}: ${rehearse[1]!.label}` }, 'game'), asCommand(rehearse[2]!, 'game')] : []),
    ...(publish?.mayPublish ? [{ key: 'publish', group: 'game' as const, icon: 'upload' as const, label: b('publish'), kbd: KEYS.publish, always: true, run: () => setPanel('publish'), ...(d.issues.length ? { hint: b('problemsFirst', { problems: problemCount }) } : {}) }] : []),
    ...game.map(row => asCommand(row.key === 'versions' ? { ...row, label: b('saveVersion') } : row, 'game', { always: row.key === 'settings' || row.key === 'versions' })),
    ...(view === 'scene' ? sceneCommands.current : []),
    asCommand(undo, 'game'), asCommand(redo, 'game'), asCommand(themeRow, 'game'), asCommand(helpRow, 'game'), asCommand(feedbackRow, 'game'),
    ...VIEWS.map(entry => ({ key: `view-${entry.view}`, group: 'goTo' as const, icon: entry.icon, label: t(entry.full), kbd: `G ${entry.key}`, always: true, run: () => setView(entry.view) })),
    ...places.map(row => asCommand(row, 'goTo')),
  ];

  shortcuts.current = (event, typing) => {
    const mod = event.ctrlKey || event.metaKey; const key = event.key.toLowerCase();
    if (mod && !event.altKey && !event.shiftKey && (key === 's' || key === 'k' || key === ',')) {
      // Anywhere, also while typing. Ctrl/⌘ + S: the game saves itself, so this opens Versions to keep a copy.
      event.preventDefault(); setPanel(key === 'k' && panel !== 'command' ? 'command' : null);
      if (key === 's') openPanel('savePoints'); else if (key === ',') openPanel('settings');
      return;
    }
    if (typing || panel === 'command') return;
    const action = editingAction(event, zoomShortcuts);
    if (action === 'help') { event.preventDefault(); setHelping(true); return; }
    if (action === 'undo' || action === 'redo') { event.preventDefault(); d[action](); return; }
    if (mod || event.altKey || event.repeat || event.defaultPrevented) return;
    // Two keys in a row: G then F / S / L goes to an editor, A then Q / V / M adds a scene.
    const before = chord.current && Date.now() - chord.current.at < 1200 ? chord.current.key : null; chord.current = null;
    if (!event.shiftKey && before === 'g' && VIEW_KEYS[key]) { event.preventDefault(); setView(VIEW_KEYS[key]); return; }
    if (!event.shiftKey && before === 'a' && ADD_KEYS[key]) { event.preventDefault(); addScene(ADD_KEYS[key]); return; }
    // On the map A opens the Add scene picker itself, which takes the Q / V / M that follows.
    if (!event.shiftKey && (key === 'g' || (key === 'a' && view !== 'flow'))) { chord.current = { key, at: Date.now() }; return; }
    const row = key === 'r' ? rehearse?.[event.shiftKey ? 1 : 0] : undefined;
    if (row) { event.preventDefault(); if (!row.disabled) row.run?.(); else setPanel('rehearse'); return; }
    if (event.shiftKey && key === 'p' && publish) { event.preventDefault(); setPanel('publish'); }
    // Shift + M: Music & sounds (owner, 15 Dec 2026).
    if (event.shiftKey && key === 'm') { event.preventDefault(); setMusicOpen(true); return; }
    if (event.shiftKey && key === 'v' && d.mayEdit) { event.preventDefault(); d.setReadOnly(!d.readOnly); }
  };

  const bar: BarProps = { view, setView, panel, setPanel, title: definition.title, rename: title => d.change({ ...definition, title }, undefined, 'title'), readOnly: d.readOnly, mayEdit: d.mayEdit, setReadOnly: d.setReadOnly,
    save: d.save, minutes: t('minutes', { minutes: estimateMinutes(definition) }), overview, badge, builtIn: draft.builtIn?.title ?? null, problems, problemCount, game, places, theme: themeRow, help: helpRow,
    rehearse, publish, undo, redo, live, gamesHref };
  return <PlaceholderFieldsContext.Provider value={fieldNames}><MediaLibraryOpener.Provider value={openAudioLibrary}><div className={`editor${d.readOnly ? ' viewing' : ''}${phone ? ' phone-editor' : ''}`}>
    {phone ? <PhoneBar {...bar} /> : <TopBar {...bar} history={<HistoryPanel steps={d.steps} disabled={d.readOnly} keys={`${undo.kbd} / ${redo.kbd}`} onRestore={d.restore} />} />}
    {panel === 'command' && <CommandMenu commands={commands} onClose={() => setPanel(null)} />}
    {helping && <HelpPanel zoomShortcuts={zoomShortcuts} onZoomShortcuts={changeZoomShortcuts} onClose={() => setHelping(false)} onShowMe={(topic, step) => { setHelping(false); setPanel(null); setShowing({ topic, step }); }} />}
    {showing && <ShowMe key={`${showing.topic}-${showing.step}`} topic={showing.topic} step={showing.step} onClose={() => setShowing(null)} onBack={() => { setShowing(null); setHelping(true); }}
      onScene={kind => { const shown = nodes.find(node => node.key === (selected[0] ?? first)); if (shown?.stages[0]?.kind === kind) return; const fits = sceneOrder(definition).rows.find(row => row.node.stages[0]?.kind === kind); if (fits) setSelected([fits.node.key]); }} />}
    {libraryOpen && <MediaLibraryDialog readOnly={d.readOnly || !allowed.media} onClose={() => setLibraryOpen(false)} />}
    {audioPick && <MediaLibraryDialog onTop only="audio" current={undefined} readOnly={d.readOnly || !allowed.media}
      onPick={item => { setAudioPick(undefined); audioPick.pick(item); }} onClose={() => setAudioPick(undefined)} />}
    {graphsOpen && <GraphLibraryDialog d={d} onClose={() => setGraphsOpen(false)} />}
    {musicOpen && <MusicPage start={musicOpen === 'moments' ? 'moments' : 'music'} definition={definition} readOnly={d.readOnly} onChange={(next, group) => d.change(next, undefined, group)}
      onLibrary={() => { setMusicOpen(false); setLibraryOpen(true); }} onClose={() => setMusicOpen(false)} />}
    {savePoints && <><div className="panel-outside" aria-hidden="true" onClick={() => setSavePoints(false)} /><SavePointsPanel gameId={gameId} d={d} onClose={() => setSavePoints(false)} /></>}
    {inviting && <><div className="panel-outside" aria-hidden="true" onClick={() => setInviting(false)} /><InvitePanel gameId={gameId} role={role} onClose={() => setInviting(false)} /></>}
    {setup && <SetupWindow key={setup.visit} d={d} target={setup} phone={phone} inFlow={view === 'flow'} onAnother={addAnotherScene} onNext={setUpNext} onOpen={key => { closeSetup(null); setSelected([key]); setView('scene'); }} onClose={closeSetup} />}
    {settings && <GameSettingsPanel key={settingsVisit} readOnly={d.readOnly} definition={definition} problems={gameIssues.map(issue => ({ message: issue.message, path: issue.path ?? '' }))} onChange={(next, group) => d.change(next, undefined, group)} onLook={() => setView('look')} onMusic={tab => { setSettings(false); setMusicOpen(tab ?? true); }} start={settingsStart} onClose={() => { setSettings(false); setSettingsStart(undefined); backToText(); }} />}
    {exporting && <><div className="panel-outside" aria-hidden="true" onClick={() => setExporting(false)} /><ExportPanel text={JSON.stringify({ ...definition, editor: { positions: d.positions } }, null, 2)} outline={() => gameOutline(definition)} title={definition.title} scenes={definition.nodes.length} onCopyGame={d.can('game.copy') && allowed.make ? copyGame : null} onClose={() => setExporting(false)} /></>}
    <main className="editor-main" data-view={view}>
      <h1 className="visually-hidden">{t(VIEW_NAMES[view])}: {definition.title}</h1>
      {view === 'flow' ? <FlowView zoomShortcuts={zoomShortcuts} toolsSlot={cornerSlot} summary={overview} d={d} selected={selected} setSelected={setSelected} focus={focus} live={live} onHelp={() => setHelping(true)} onOpenScene={key => { setSelected([key]); setView('scene'); }} onAdded={sceneAdded} onEndScreen={openEnd} />
        : view === 'scene' ? <SceneView end={endOpen} onEnd={openEnd} endProblems={gameIssues.filter(issue => issue.path?.startsWith('finale')).map(issue => issue.message)} onSounds={() => setMusicOpen('moments')} onAdded={sceneAdded} onSteps={(nodeKey, stageKey) => openSetup(nodeKey, stageKey, false)} commands={sceneCommands} d={d} selected={selected} setSelected={setSelected} peers={live.peers} onOpenFlow={key => { setSelected([key]); setView('flow'); }} /> : <LookView d={d} selected={selected} gameId={gameId} />}
      {/* Bottom left on the map: its tools (zoom, Tidy up, Tips); History is in the top bar. */}
      {phone ? <PhoneDock {...bar} /> : <div className="editor-corner" data-empty={view === 'flow' ? undefined : ''}><div className="corner-bar"><span className="corner-slot" ref={setCornerSlot} /></div></div>}
    </main>
  </div></MediaLibraryOpener.Provider></PlaceholderFieldsContext.Provider>;
}

/** The whole game as text: to keep a copy, or to give to an AI with a request and import its answer. */
/** Copy or export (board DlgExport): the game as text to copy or download, or a copy of the game, on two tabs. */
function ExportPanel({ text, outline, title, scenes, onCopyGame, onClose }: { text: string; outline: () => string; title: string; scenes: number; onCopyGame: (() => void) | null; onClose: () => void }) {
  const [copied, setCopied] = useState(false); const t = useTexts('editor-shell'); const b = useTexts('editor-bar'); const [tab, setTab] = useState<'text' | 'copy'>('text');
  // The exact game (.json, what Import takes back) or a readable outline (.txt).
  const download = (body: string, type: string, extension: string) => { const url = URL.createObjectURL(new Blob([body], { type })); const link = document.createElement('a'); link.href = url; link.download = `${title.replace(/[^\w-]+/g, '-').slice(0, 60) || 'game'}.${extension}`; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); };
  const size = Math.max(1, Math.round(new Blob([text]).size / 1024));
  return <section className="export-panel export-dialog" data-popup aria-labelledby="export-heading" onKeyDown={event => { if (event.key === 'Escape') onClose(); }}>
    <div className="inspector-head export-head"><h2 id="export-heading">{b('copyExport')}</h2><button type="button" className="panel-close ui-press" aria-label={t('close')} title={t('close')} onClick={onClose}><Icon name="x" size={16} /></button></div>
    <div className="export-tabs" role="tablist" aria-label={b('copyExport')}>
      <button type="button" role="tab" id="export-tab-text" aria-selected={tab === 'text'} aria-controls="export-body" onClick={() => setTab('text')}>{b('exportAsText')}</button>
      {onCopyGame && <button type="button" role="tab" id="export-tab-copy" aria-selected={tab === 'copy'} aria-controls="export-body" onClick={() => setTab('copy')}>{b('makeCopy')}</button>}
    </div>
    <div className="export-body" id="export-body" role="tabpanel" aria-labelledby={`export-tab-${tab}`}>
      {tab === 'text' ? <>
        <p className="hint">{t('exportIntro')}</p>
        <div className="export-text"><textarea readOnly value={text} aria-label={t('gameAsText')} spellCheck={false} onFocus={event => event.currentTarget.select()} />
          <span className="export-facts">{b(scenes === 1 ? 'exportFactsOne' : 'exportFacts', { count: scenes, size })}</span></div>
        <div className="export-actions"><button type="button" className="export-quiet ui-press" onClick={() => download(outline(), 'text/plain;charset=utf-8', 'txt')}>{b('downloadText')}</button>
          <button type="button" className="export-quiet ui-press" onClick={() => download(text, 'application/json', 'json')}>{b('downloadFile')}</button>
          <button type="button" className="export-main ui-press" onClick={() => { void navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }); }}><Icon name={copied ? 'check' : 'copy'} size={14} />{copied ? t('copied') : b('copyAll')}</button></div>
      </> : <>
        <p className="hint">{b('makeCopyIntro')}</p>
        <div className="export-actions"><button type="button" className="export-main ui-press" onClick={onCopyGame ?? undefined}><Icon name="copy" size={14} />{t('copyGame')}</button></div>
      </>}
    </div>
  </section>;
}
