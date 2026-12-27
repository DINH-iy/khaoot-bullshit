import { editingAction, type ZoomShortcuts } from './zoom-shortcuts.js';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import type { DefinitionIssue } from '@party/contracts';
import { Icon, sceneIcon } from '../controls/icons.js';
import { Inspector } from '../scene/inspector.js';
import { Minimap, type FlowBox } from './minimap.js';
import { cornersToKeep, middleOf, movePiece, pieceAt, pointAlong, routeArrow, routeLength, routePath, routePaths, sideBySide, type CardBox, type MapLine } from './routes.js';
import { anyGrouped, arrowsOf, collapsedConnections, grouped, groupAppearance, groupsIn, groupView, type FlowGroup, isOneGroup, updateGroupAppearance, ungrouped, withWholeGroups } from './groups.js';
import {
  addConnectedScene, addDrawGames, addScene, autoLayout, duplicateScenes, pasteScenes, CARD_HEIGHT, CARD_WIDTH, cardHeight, cardText, connect, connectProblem, deleteScene, disconnect, freeSpot, GRID, inputPort,
  SCENE_TYPES, END_SCREEN, followingScenes, isEndTeamsScene, playsInTeams, bendsOf, insertOnEdge, insertPrefab, isBendKey, isGroupKey, isRoute, lineUp, prefabFrom, optionsOf, outputPort, PORT_Y, snap, snapCard, straightenAll, withBends, SNAP_RADIUS, type Guides, type Point, type Positions, type Definition,
} from '../model.js';
import { ActionMenu, ContextMenu } from '../controls/action-menu.js';
import { copyScenesToClipboard, readSceneClipboard } from './scene-clipboard.js';
import { arrowMenuActions, sceneMenuActions } from './scene-menu.js';
import { InfoTip } from '../controls/info-tip.js';
import type { SceneChoice } from '../controls/scene-palette.js';
import { ScenePicker } from '../controls/scene-picker.js';
import { GroupColourDialog, RenameGroupDialog } from './group-dialog.js';
import { SavePrefab } from './save-prefab.js';
import { ConfirmDialog } from '../controls/confirm-dialog.js';
import { MINIGAME_KEYS, type PrefabContent } from '@party/contracts';
import { readMemory, rememberPlace } from '../shell/editor-memory.js';
import type { DraftState } from '../shell/use-draft.js';
import type { LiveState } from '../live/use-live.js';
import { translate, type TextKeyOf } from '../../i18n/texts.js';
import { marked } from '../../i18n/rich.js';
import { PeerCursors, peerOutline, peersOn, PeerTags } from '../live/presence.js';
import { CardThumb } from './card-thumb.js';
import { musicSummary, ownMusicStage } from '../scene/fields/music-fields.js';
import { FlowList } from './flow-list.js';
import { PHONE, useMatches } from '../shell/bar-model.js';
import { withEarlierRound } from '../scene/settings/rounds.js';

interface Connecting { from: string; option: string | undefined; pointer: Point; target: string | null; blocked: string | null; rewire: string | null }
interface Box { from: Point; to: Point }
/** A piece of an arrow being dragged: the line as it was, which piece, and where the pointer went down. */
interface PieceDrag { edge: string; line: Point[]; piece: number; origin: Point; pointerId: number; moved: boolean; now: Point[] | null }
// ⌘ on a Mac, Ctrl elsewhere: how shortcuts are written in the menus.
const MOD = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';
const t = (key: TextKeyOf<'editor-flow'>, values?: Record<string, string | number>) => translate('editor-flow', key, values);
// Room kept free above and below the cards when the map fits the game on screen.
const FLOAT_TOP = 44; const FLOAT_BOTTOM = 36;
const BLOCKED = { self: 'bSelf', circle: 'bCircle', 'same-scene': 'bSame' } as const;
const blockedText = (reason: string) => reason in BLOCKED ? t(BLOCKED[reason as keyof typeof BLOCKED]) : '';

export function FlowView({ d, selected, setSelected, focus = null, live, onOpenScene, onHelp, onEndScreen, zoomShortcuts, toolsSlot, summary, onAdded }: { /** A scene was just added: its steps open over the map. */ onAdded: (next: Definition, nodeKey: string) => void; zoomShortcuts: ZoomShortcuts; toolsSlot: HTMLElement | null; summary: string; d: DraftState; selected: string[]; setSelected: (keys: string[]) => void; focus?: { key: string; at: number } | null; live: LiveState; onOpenScene: (key: string) => void; onHelp: () => void; onEndScreen?: () => void }) {
  const readOnly = d.readOnly;
  const definition = d.definition!; const { positions, setPositions, change, setNotice } = d;
  const gameId = d.draft?.gameId;
  const [collapsed, setCollapsed] = useState(() => gameId ? readMemory(gameId).collapsedGroups ?? [] : []);
  useEffect(() => { if (gameId) rememberPlace(gameId, { collapsedGroups: collapsed }); }, [gameId, collapsed]);
  const groups = useMemo(() => [...groupsIn(definition, positions).values()].map(members => groupView(definition, positions, members)), [definition, positions]);
  const hidden = useMemo(() => new Map(groups.filter(group => collapsed.includes(group.key))
    .flatMap(group => group.members.map(member => [member, group] as const))), [groups, collapsed]);
  const boxes = useMemo<FlowBox[]>(() => definition.nodes.flatMap(node => {
    const group = hidden.get(node.key);
    if (group) return group.frame.first === node.key ? [{ key: node.key, at: group.at, height: CARD_HEIGHT }] : [];
    const at = positions[node.key];
    return at ? [{ key: node.key, at, height: cardHeight(node) }] : [];
  }), [definition, positions, hidden]);
  const visibleLinks = useMemo(() => collapsedConnections(definition, hidden), [definition, hidden]);
  // Scenes that follow a Pick teams scene's teams: their cards get the team badge too.
  const following = useMemo(() => followingScenes(definition), [definition]);
  // On a phone the game is a list first; the map is one tap away (remembered in this browser).
  const phone = useMatches(PHONE);
  const [phoneMap, setPhoneMapState] = useState(() => { try { return localStorage.getItem('party.editor.phoneMap') === '1'; } catch { return false; } });
  const setPhoneMap = (next: boolean) => { setPhoneMapState(next); try { localStorage.setItem('party.editor.phoneMap', next ? '1' : '0'); } catch { /* this visit only */ } };
  const listing = phone && !phoneMap;
  const [selectedEdge, setSelectedEdge] = useState<string | null>(null);
  const [view, setView] = useState({ x: 48, y: 76, zoom: 1 }); const [guides, setGuides] = useState<Guides>({ x: null, y: null });
  const [connecting, setConnecting] = useState<Connecting | null>(null); const [box, setBox] = useState<Box | null>(null);
  const [pending, setPending] = useState<{ from: string; option: string | undefined } | null>(null);
  // at: where the menu opens; place: where the new scene goes (the right-clicked spot), else beside `at`.
  // `onEdge`: the arrow a new scene goes on (between the two scenes it connects).
  const [adding, setAdding] = useState<{ from: string | null; option: string | undefined; at: Point; place?: Point; onEdge?: string } | null>(null);
  // Delete or Backspace on selected scenes asks first.
  const [askDelete, setAskDelete] = useState(false);
  // A scene card's right-click menu: where it opens (client pixels), the scenes it acts on, and the card to focus after Escape.
  const [sceneMenu, setSceneMenu] = useState<{ at: Point; keys: string[]; card: HTMLElement } | null>(null);
  const closeSceneMenu = useCallback(() => setSceneMenu(null), []);
  const [editingGroup, setEditingGroup] = useState<{ key: string; card: HTMLElement; field: 'name' | 'colour' } | null>(null);
  const groupToEdit = groups.find(group => group.key === editingGroup?.key);
  const closeGroupEdit = () => {
    if (editingGroup) requestAnimationFrame(() => editingGroup.card.focus());
    setEditingGroup(null);
  };
  // An arrow's right-click menu: where it opens and which arrow.
  const [arrowMenu, setArrowMenu] = useState<{ at: Point; edge: string } | null>(null);
  const closeArrowMenu = useCallback(() => setArrowMenu(null), []);
  // Replace or Save as prefab picked in that menu: opened in the scene panel (or the several-selected panel).
  const [asked, setAsked] = useState<'replace' | 'prefab' | null>(null);
  const clearAsked = useCallback(() => setAsked(null), []);
  const canvas = useRef<HTMLDivElement>(null);
  const bendDrag = useRef<PieceDrag | null>(null);
  const [bendPreview, setBendPreview] = useState<{ edge: string; line: Point[] } | null>(null);
  const [pointed, setPointed] = useState<string | null>(null);
  const cancelBend = useCallback(() => { bendDrag.current = null; setBendPreview(null); }, []);
  useEffect(() => {
    window.addEventListener('blur', cancelBend);
    return () => window.removeEventListener('blur', cancelBend);
  }, [cancelBend]);
  const select = (keys: string[]) => { setSelected(keys); setSelectedEdge(null); setEndSelected(false); };
  // The end screen's card is selected on its own: what scenes can do (delete, copy, group…) never reaches it.
  const [endSelected, setEndSelected] = useState(false);
  const [size, setSize] = useState({ width: 800, height: 600 });
  useEffect(() => {
    const element = canvas.current; if (!element) return;
    const observer = new ResizeObserver(() => { const rect = element.getBoundingClientRect(); setSize({ width: rect.width, height: rect.height }); });
    observer.observe(element); return () => observer.disconnect();
  }, []);
  // Copy and paste within the editor (and across games in the same tab), with connections between the copied scenes.
  const duplicate = (keys: string[], offset?: Point) => {
    if (!keys.length) return;
    const copied = duplicateScenes(definition, positions, keys, offset);
    // A copy of a whole group is a group of its own.
    change(copied.definition, isOneGroup(definition, positions, keys) ? grouped(copied.positions, copied.keys, groupAppearance(positions, keys)) : copied.positions); select(copied.keys);
    setNotice(t(keys.length === 1 ? 'duplicatedOne' : 'duplicatedMany', { count: keys.length }));
  };

  const toCanvas = useCallback((clientX: number, clientY: number): Point => {
    const rect = canvas.current!.getBoundingClientRect();
    return { x: (clientX - rect.left - view.x) / view.zoom, y: (clientY - rect.top - view.y) / view.zoom };
  }, [view]);
  const reveal = useCallback((point: Point) => {
    const rect = canvas.current?.getBoundingClientRect(); if (!rect) return;
    setView(current => {
      const left = point.x * current.zoom + current.x; const top = point.y * current.zoom + current.y;
      const right = left + CARD_WIDTH * current.zoom; const bottom = top + 200 * current.zoom;
      const dx = right > rect.width - 24 ? rect.width - 24 - right : left < 24 ? 24 - left : 0;
      const dy = bottom > rect.height - 24 ? rect.height - 24 - bottom : top < 24 ? 24 - top : 0;
      return dx || dy ? { ...current, x: current.x + dx, y: current.y + dy } : current;
    });
  }, []);

  // Cards and group frames share the same movement and undo transaction.
  const dragScenes = (event: ReactPointerEvent<HTMLElement>, anchor: string, keys: string[], onEnd: (moved: boolean) => void, base: Positions = positions) => {
    const positions = base;
    const element = event.currentTarget; const pointerId = event.pointerId;
    element.setPointerCapture(pointerId);
    const origin = toCanvas(event.clientX, event.clientY);
    const anchorStart = positions[anchor]!;
    let moved = false; let latest = positions;
    const move = (moveEvent: PointerEvent) => {
      if (moveEvent.pointerId !== pointerId || readOnly) return;
      const at = toCanvas(moveEvent.clientX, moveEvent.clientY);
      if (!moved && Math.hypot(at.x - origin.x, at.y - origin.y) < 4 / view.zoom) return;
      moved = true;
      const snapped = snapCard(definition, positions, anchor, { x: anchorStart.x + at.x - origin.x, y: anchorStart.y + at.y - origin.y });
      const dx = snapped.point.x - anchorStart.x; const dy = snapped.point.y - anchorStart.y;
      latest = { ...positions, ...Object.fromEntries(keys.map(key => [key, { x: positions[key]!.x + dx, y: positions[key]!.y + dy }])) };
      setGuides(keys.length === 1 ? snapped.guides : { x: null, y: null }); setPositions(latest);
    };
    const finish = () => {
      element.removeEventListener('pointermove', move); element.removeEventListener('pointerup', up);
      element.removeEventListener('pointercancel', cancel); element.removeEventListener('lostpointercapture', cancel);
      setGuides({ x: null, y: null });
    };
    const cancel = (cancelEvent: PointerEvent) => {
      if (cancelEvent.pointerId !== pointerId || (cancelEvent.type === 'lostpointercapture' && cancelEvent.target !== element)) return;
      finish();
      if (moved) setPositions(positions);
    };
    const up = (upEvent: PointerEvent) => {
      if (upEvent.pointerId !== pointerId) return;
      finish();
      if (moved) {
        const settled = keys.length === 1 ? { ...latest, [anchor]: freeSpot(definition, latest, anchor, latest[anchor]!) } : latest;
        if (keys.some(key => settled[key]!.x !== positions[key]!.x || settled[key]!.y !== positions[key]!.y)) {
          change(definition, settled, '', positions);
        }
      }
      onEnd(moved);
    };
    element.addEventListener('pointermove', move); element.addEventListener('pointerup', up);
    element.addEventListener('pointercancel', cancel); element.addEventListener('lostpointercapture', cancel);
  };

  const startCardDrag = (event: ReactPointerEvent<HTMLElement>, key: string) => {
    // Ctrl-click on a Mac is a right-click: it opens the scene's menu instead.
    if (event.button !== 0 || (event.ctrlKey && MOD === '⌘')) return;
    if ((event.target as HTMLElement).closest('.port, .port-plus')) return;
    const additive = event.shiftKey || event.metaKey || event.ctrlKey;
    const clicked = event.altKey ? [key] : withWholeGroups(definition, positions, [key]);
    const keys = selected.includes(key) && !additive && !event.altKey ? selected : clicked;
    dragScenes(event, key, keys, moved => {
      if (moved) {
        if (!selected.includes(key) || event.altKey) select(keys);
      } else if (pending) finishPending(key);
      else if (additive) select(clicked.every(member => selected.includes(member)) ? selected.filter(member => !clicked.includes(member)) : [...new Set([...selected, ...clicked])]);
      else select(clicked);
    });
  };

  // The end screen's card: a click selects it, a drag moves it (and keeps it there); it is never removed.
  const startEndDrag = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0 || (event.target as HTMLElement).closest('.port, .end-screen-edit') || !endSpot) return;
    event.stopPropagation(); setAdding(null);
    const base = positions[END_SCREEN] ? positions : { ...positions, [END_SCREEN]: { x: endSpot.x, y: endSpot.y } };
    select([]); setEndSelected(true);
    if (readOnly) return;
    dragScenes(event, END_SCREEN, [END_SCREEN], () => setEndSelected(true), base);
  };

  const startGroupDrag = (event: ReactPointerEvent<HTMLDivElement>, members: string[]) => {
    if (event.button !== 0 || event.shiftKey || event.ctrlKey || event.metaKey) return;
    event.stopPropagation();
    setAdding(null);
    if (pending) { setPending(null); setNotice(''); }
    dragScenes(event, members[0]!, members, () => select(members));
  };

  // ---------- connections: drag from an output, or grab the end of an arrow to move it ----------
  const finishPending = (to: string) => {
    if (!pending) return;
    const problem = connectProblem(definition, pending.from, pending.option, to);
    if (problem) setNotice(blockedText(problem)); else { change(connect(definition, pending.from, pending.option, to)); setNotice(''); }
    setPending(null);
  };
  const nearestInput = useCallback((point: Point, from: string, option: string | undefined, without: string | null) => {
    let best: { key: string; distance: number } | null = null;
    for (const node of definition.nodes) {
      const position = positions[node.key]; if (!position || hidden.has(node.key) || node.key === from) continue;
      const port = inputPort(position); const distance = Math.hypot(port.x - point.x, port.y - point.y);
      const inside = point.x >= position.x && point.x <= position.x + CARD_WIDTH && point.y >= position.y && point.y <= position.y + cardHeight(node);
      if ((distance <= SNAP_RADIUS / view.zoom || inside) && (!best || distance < best.distance)) best = { key: node.key, distance };
    }
    if (!best) return { target: null, blocked: null };
    // When moving an existing arrow, judge the new target as if the old arrow were gone.
    const base = without ? disconnect(definition, without) : definition;
    return { target: best.key, blocked: connectProblem(base, from, option, best.key) };
  }, [definition, positions, view.zoom, hidden]);
  const startConnect = (event: ReactPointerEvent<Element>, from: string, option: string | undefined, rewire: string | null = null) => {
    event.stopPropagation(); if (event.button !== 0 || readOnly) return;
    (event.currentTarget as Element).setPointerCapture(event.pointerId);
    const element = event.currentTarget as Element; const origin = toCanvas(event.clientX, event.clientY);
    let state: Connecting = { from, option, pointer: origin, target: null, blocked: null, rewire }; let dragged = false;
    setConnecting(state); setNotice(''); setAdding(null);
    const move = (moveEvent: Event) => {
      const pointerEvent = moveEvent as PointerEvent; const pointer = toCanvas(pointerEvent.clientX, pointerEvent.clientY);
      if (Math.hypot(pointer.x - origin.x, pointer.y - origin.y) > 6 / view.zoom) dragged = true;
      state = { ...state, pointer, ...nearestInput(pointer, from, option, rewire) }; setConnecting(state);
    };
    const finish = () => { element.removeEventListener('pointermove', move); element.removeEventListener('pointerup', up); element.removeEventListener('pointercancel', finish); setConnecting(null); };
    const up = () => {
      finish();
      const base = rewire ? disconnect(definition, rewire) : definition;
      if (!dragged) { if (!rewire) { setPending({ from, option }); setNotice(t('tapTarget')); } return; }
      if (state.target && !state.blocked) { change(connect(base, from, option, state.target)); return; }
      if (state.target && state.blocked) { setNotice(blockedText(state.blocked)); return; }
      if (rewire) { change(base); setNotice(t('removed')); return; }
      setAdding({ from, option, at: state.pointer });
    };
    element.addEventListener('pointermove', move); element.addEventListener('pointerup', up); element.addEventListener('pointercancel', finish);
  };
  /** Grabbing a card's input pulls the last arrow into it, to move it elsewhere. */
  const grabInput = (event: ReactPointerEvent<Element>, key: string) => {
    const incoming = definition.edges.filter(edge => edge.to === key).at(-1);
    if (incoming) startConnect(event, incoming.from, incoming.option, incoming.key);
  };

  // ---------- canvas: pan, or Shift-drag a selection box ----------
  const startCanvas = (event: ReactPointerEvent<HTMLDivElement>) => {
    const target = event.target as Element;
    // Cards, arrows and controls handle their own gestures.
    if (target.closest('.scene-card, .end-screen-card, .edge, .add-menu, button')) return;
    // The right button opens the add menu (onContextMenu below) instead of panning.
    if (event.button === 2) return;
    setAdding(null); if (pending) { setPending(null); setNotice(''); }
    const element = event.currentTarget; element.setPointerCapture(event.pointerId);
    if (event.shiftKey || event.ctrlKey || event.metaKey) {
      const from = toCanvas(event.clientX, event.clientY); let current: Box = { from, to: from }; setBox(current);
      const move = (moveEvent: PointerEvent) => { current = { from, to: toCanvas(moveEvent.clientX, moveEvent.clientY) }; setBox(current); };
      const finish = () => {
        element.removeEventListener('pointermove', move); element.removeEventListener('pointerup', up);
        element.removeEventListener('pointercancel', finish); setBox(null);
      };
      const up = () => {
        finish();
        const left = Math.min(current.from.x, current.to.x); const right = Math.max(current.from.x, current.to.x);
        const top = Math.min(current.from.y, current.to.y); const bottom = Math.max(current.from.y, current.to.y);
        const inside = boxes.filter(({ at, height }) => at.x < right && at.x + CARD_WIDTH > left && at.y < bottom && at.y + height > top).map(entry => entry.key);
        select(withWholeGroups(definition, positions, [...new Set([...selected, ...inside])]));
      };
      element.addEventListener('pointermove', move); element.addEventListener('pointerup', up);
      element.addEventListener('pointercancel', finish); return;
    }
    select([]);
    const origin = { x: event.clientX - view.x, y: event.clientY - view.y };
    const move = (moveEvent: PointerEvent) => setView(current => ({ ...current, x: moveEvent.clientX - origin.x, y: moveEvent.clientY - origin.y }));
    const finish = () => {
      element.removeEventListener('pointermove', move); element.removeEventListener('pointerup', finish);
      element.removeEventListener('pointercancel', finish);
    };
    element.addEventListener('pointermove', move); element.addEventListener('pointerup', finish); element.addEventListener('pointercancel', finish);
  };
  const zoomBy = (factor: number, around?: Point) => setView(current => {
    const zoom = Math.min(1.75, Math.max(0.25, current.zoom * factor));
    const rect = canvas.current?.getBoundingClientRect(); const anchor = around ?? { x: (rect?.width ?? 800) / 2, y: (rect?.height ?? 600) / 2 };
    return { zoom, x: anchor.x - (anchor.x - current.x) * (zoom / current.zoom), y: anchor.y - (anchor.y - current.y) * (zoom / current.zoom) };
  });
  /** Shows these scenes (all of them when none are given) as large as fits, up to full size. */
  // A scene asked for from outside (the problems box): centred on the map, zoomed in enough to read it.
  useEffect(() => {
    const point = focus ? positions[focus.key] : undefined; const rect = canvas.current?.getBoundingClientRect();
    if (!focus || !point || !rect) return;
    const group = hidden.get(focus.key);
    if (group) setCollapsed(current => current.filter(key => key !== group.key));
    setView(current => { const zoom = Math.max(current.zoom, 0.8); return { zoom, x: rect.width / 2 - (point.x + CARD_WIDTH / 2) * zoom, y: rect.height / 2 - (point.y + 96) * zoom }; });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus]);
  const fitTo = useCallback((keys?: string[]) => {
    const rect = canvas.current?.getBoundingClientRect(); const all = keys?.length ? keys.flatMap(key => {
      const point = hidden.get(key)?.at ?? positions[key];
      return point ? [point] : [];
    }) : boxes.map(box => box.at);
    if (!rect || !all.length) return;
    const minX = Math.min(...all.map(point => point.x)); const minY = Math.min(...all.map(point => point.y));
    const maxX = Math.max(...all.map(point => point.x)) + CARD_WIDTH + 64; const maxY = Math.max(...all.map(point => point.y)) + 320;
    // The cards stay clear of what floats over the map: Add scene on top, the tools bar and minimap at the bottom.
    const zoom = Math.min(1, Math.max(0.25, Math.min((rect.width - 64) / (maxX - minX), (rect.height - 64 - FLOAT_TOP - FLOAT_BOTTOM) / (maxY - minY))));
    setView({ zoom, x: 32 - minX * zoom, y: 32 + FLOAT_TOP - minY * zoom });
  }, [positions, hidden, boxes]);
  const fit = useCallback(() => fitTo(), [fitTo]);
  // Tidying the map (the Tidy up menu and its shortcuts). Each is one change, so Undo takes it back.
  // Tidying moves the cards; the groups stay.
  const keepGroups = (next: Positions): Positions => ({ ...next, ...Object.fromEntries(Object.entries(positions).filter(([key]) => isGroupKey(key))) });
  const tidy = {
    rows: () => { change(definition, keepGroups(autoLayout(definition))); setNotice(t('tidiedRows')); },
    line: () => { change(definition, keepGroups(autoLayout(definition, { oneRow: true }))); setNotice(t('tidiedLine')); },
    lineUp: (direction: 'row' | 'column') => { if (selected.length > 1) change(definition, lineUp(definition, positions, selected, direction)); },
    straighten: () => change(definition, straightenAll(positions)),
  };
  // Grouping: Ctrl/⌘ + G groups the selected scenes, Ctrl/⌘ + Shift + G takes them out of their groups.
  const groupSelected = () => {
    if (selected.length < 2) { setNotice(t('selectTwoGroup')); return; }
    change(definition, grouped(positions, selected)); setNotice(t('groupedN', { count: selected.length }));
  };
  const ungroupSelected = () => {
    if (!anyGrouped(definition, positions, selected)) return;
    change(definition, ungrouped(positions, selected)); setNotice(t('ungroupedNotice'));
  };
  const toggleGroup = (group: FlowGroup) => {
    setSelectedEdge(null); setPending(null); setAdding(null);
    if (!collapsed.includes(group.key) && group.members.some(key => selected.includes(key))) {
      select([...new Set([...selected, ...group.members])]);
    }
    setCollapsed(current => current.includes(group.key) ? current.filter(key => key !== group.key) : [...current, group.key]);
  };
  const fitted = useRef(false);
  useEffect(() => { if (!fitted.current) { fitted.current = true; requestAnimationFrame(fit); } }, [fit]);
  useEffect(() => {
    const element = canvas.current; if (!element) return;
    // The scroll wheel zooms around the pointer (no key needed; a trackpad pinch too); Shift + scroll moves the map.
    // Menus and panels on the map keep their own scrolling.
    const wheel = (event: WheelEvent) => {
      if ((event.target as Element).closest('.add-menu, .add-menu-anchor, .edge-actions')) return;
      event.preventDefault();
      // While Add scene is open the map stays where it is: only the picker scrolls.
      if (adding) return;
      if (bendDrag.current) return;
      const lines = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1;
      if (event.shiftKey && !event.ctrlKey && !event.metaKey) { const dx = (event.deltaX || event.deltaY) * lines; const dy = event.deltaX ? event.deltaY * lines : 0; setView(current => ({ ...current, x: current.x - dx, y: current.y - dy })); return; }
      const rect = element.getBoundingClientRect();
      zoomBy(Math.min(1.25, Math.max(0.8, Math.exp(-event.deltaY * lines * 0.002))), { x: event.clientX - rect.left, y: event.clientY - rect.top });
    };
    element.addEventListener('wheel', wheel, { passive: false }); return () => element.removeEventListener('wheel', wheel);
  });

  // ---------- adding scenes ----------
  // A prefab lands with its top-left card where a single scene would, connected after `from` when there is one.
  const addPrefab = (content: PrefabContent) => {
    if (!adding) return;
    const target = adding.place ?? { x: adding.at.x, y: adding.at.y - 72 };
    const result = insertPrefab(definition, positions, content, { x: snap(target.x), y: snap(target.y) }, adding.from ? { key: adding.from, option: adding.option } : undefined);
    change(result.definition, result.keys.length > 1 ? grouped(result.positions, result.keys) : result.positions); setAdding(null); select(result.keys);
    const first = result.positions[result.keys[0]!]; if (first) requestAnimationFrame(() => reveal(first));
    setNotice(t(result.keys.length === 1 ? 'insertedOne' : 'insertedMany', { count: result.keys.length }));
  };
  const addFromMenu = ({ type, variant }: SceneChoice) => {
    if (!adding) return;
    const result = (adding.onEdge ? insertOnEdge(definition, adding.onEdge, type, variant) : null) ?? (adding.from ? addConnectedScene(definition, type, adding.from, adding.option, variant) : addScene(definition, type, variant));
    setSelectedEdge(null);
    const target = adding.place ?? { x: adding.at.x, y: adding.at.y - 72 };
    const raw = { ...positions, [result.key]: { x: snap(target.x), y: snap(target.y) } };
    const spot = freeSpot(result.definition, raw, result.key, raw[result.key]!);
    // A minigame draw comes with a scene for each of its games, in a column to its right.
    const inserted: string[] | undefined = 'games' in result ? (result.games as string[] | undefined) : undefined;
    const games = inserted ? { definition: result.definition, keys: inserted } : type === 'draw-routes' ? addDrawGames(result.definition, result.key) : { definition: result.definition, keys: [] as string[] };
    let placed: Positions = { ...raw, [result.key]: spot };
    games.keys.forEach((key, index) => { placed = { ...placed, [key]: freeSpot(games.definition, placed, key, { x: snap(spot.x + CARD_WIDTH + GRID * 4), y: snap(spot.y + index * (192 + GRID)) }) }; });
    // The draw and its games are one group: selected and moved together, Alt-click takes one scene.
    if (games.keys.length) placed = grouped(placed, [result.key, ...games.keys]);
    const next = withEarlierRound(games.definition, result.key); change(next, placed); setAdding(null); select([result.key]); onAdded(next, result.key); requestAnimationFrame(() => reveal(spot));
  };
  const selectedBends = selectedEdge ? bendsOf(positions, selectedEdge) : [];
  // The selected arrow's actions (its toolbar and its right-click menu).
  const addOnSelectedArrow = () => { if (selectedEdge && edgeMid) setAdding({ from: null, option: undefined, at: { x: edgeMid.x + 24, y: edgeMid.y + 24 }, place: { x: edgeMid.x - CARD_WIDTH / 2, y: edgeMid.y + GRID * 2 }, onEdge: selectedEdge }); };
  const straightenArrow = (edge: string) => change(definition, withBends(positions, edge, []));
  const removeArrow = (edge: string) => { change(disconnect(definition, edge)); setSelectedEdge(null); };
  // Dragging a piece of an arrow: a piece across goes up and down, the others sideways; it lands beside a card, never behind it.
  const pieceCursor = (line: Point[], piece: number) => line[piece]!.y === line[piece + 1]!.y ? 'ns-resize' : 'ew-resize';
  const startBend = (event: ReactPointerEvent<Element>, edge: string, line: Point[], piece: number) => {
    if (readOnly || event.button !== 0 || !(event.buttons & 1) || (event.ctrlKey && MOD === '⌘') || bendDrag.current) return;
    event.preventDefault();
    // The canvas stays mounted when the arrow and its handles are drawn anew.
    canvas.current!.setPointerCapture(event.pointerId);
    bendDrag.current = { edge, line, piece, origin: { x: event.clientX, y: event.clientY }, pointerId: event.pointerId, moved: false, now: null };
  };
  const moveBend = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = bendDrag.current;
    if (!drag || event.pointerId !== drag.pointerId) return;
    const dx = event.clientX - drag.origin.x; const dy = event.clientY - drag.origin.y;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    drag.moved = true;
    const from = drag.line[drag.piece]!; const across = from.y === drag.line[drag.piece + 1]!.y;
    // Where it cannot go it stays where it last could.
    drag.now = movePiece(drag.line, drag.piece, across ? from.y + dy / view.zoom : from.x + dx / view.zoom, cards) ?? drag.now;
    if (drag.now) setBendPreview({ edge: drag.edge, line: drag.now });
  };
  const endBend = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = bendDrag.current;
    if (!drag || event.pointerId !== drag.pointerId || (event.type === 'lostpointercapture' && event.target !== event.currentTarget)) return;
    cancelBend();
    if (event.type !== 'pointerup' || !drag.now || routePath(drag.now) === routePath(drag.line)) return;
    change(definition, withBends(positions, drag.edge, cornersToKeep(drag.now, cards)));
  };
  // Right-click (or the menu key) on empty canvas: the add menu, and the new scene lands where you clicked.
  const contextMenu = (event: React.MouseEvent) => {
    const target = event.target as Element;
    // On a scene card: its own menu (text fields in a card keep the browser's).
    const card = target.closest<HTMLElement>('.scene-card[data-scene]');
    if (card && !target.closest('input, textarea, select')) { event.preventDefault(); openSceneMenu(event, card); return; }
    // On an arrow: its own menu (selecting it, as a click does).
    const edge = target.closest<SVGGElement>('.edge')?.dataset.edge;
    if (edge) { event.preventDefault(); if (!readOnly) { setAdding(null); setPending(null); setSelectedEdge(edge); setSelected([]); setArrowMenu({ at: { x: event.clientX, y: event.clientY }, edge }); } return; }
    if (target.closest('.add-menu, .add-menu-anchor, button, input, textarea, select')) return;
    event.preventDefault(); if (readOnly || event.ctrlKey) return; setPending(null); setConnecting(null);
    const rect = canvas.current?.getBoundingClientRect();
    // From the keyboard there is no pointer position: use the same spot as the toolbar button.
    const fromKeyboard = event.clientX === 0 && event.clientY === 0;
    const at = fromKeyboard || !rect ? { x: (-view.x + (rect?.width ?? 800) / 3) / view.zoom, y: (-view.y + 120) / view.zoom } : toCanvas(event.clientX, event.clientY);
    select([]); setAdding({ from: null, option: undefined, at, place: { x: at.x - CARD_WIDTH / 2, y: at.y - 24 } });
  };
  // Right-clicking a scene in the selection acts on the whole selection; another scene is selected first (with its group, as a click does).
  const openSceneMenu = (event: React.MouseEvent, card: HTMLElement) => {
    const key = card.dataset.scene; if (!key || connecting) return;
    const keys = selected.includes(key) ? selected : event.altKey ? [key] : withWholeGroups(definition, positions, [key]);
    setPending(null); setAdding(null); select(keys);
    // From the keyboard (the menu key, Shift + F10) there is no pointer position: open it at the card.
    const rect = card.getBoundingClientRect();
    const at = event.clientX === 0 && event.clientY === 0 ? { x: rect.left + 24, y: rect.top + 24 } : { x: event.clientX, y: event.clientY };
    setSceneMenu({ at, keys, card });
  };
  const openGroupMenu = (group: FlowGroup, frame: HTMLElement, x = 0, y = 0) => {
    if (readOnly || connecting) return;
    const card = frame.querySelector<HTMLButtonElement>('.flow-group-name') ?? frame;
    const rect = card.getBoundingClientRect();
    setPending(null); setAdding(null); select(group.members);
    setSceneMenu({ keys: group.members, card, at: x || y ? { x, y } : { x: rect.left + 24, y: rect.top + 24 } });
  };
  // The palette lives outside the zoomed surface. Its list can change size when a category opens.
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuSize, setMenuSize] = useState({ width: 0, height: 0 });
  const menuOpen = adding !== null;
  useLayoutEffect(() => {
    if (!menuOpen || !menuRef.current) return;
    const menu = menuRef.current;
    const measure = () => {
      const { offsetWidth: width, offsetHeight: height } = menu;
      setMenuSize(previous => previous.width === width && previous.height === height ? previous : { width, height });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(menu);
    const resize = () => setMenuSize({ width: menu.offsetWidth, height: menu.offsetHeight });
    window.addEventListener('resize', resize);
    return () => { observer.disconnect(); window.removeEventListener('resize', resize); };
  }, [menuOpen]);
  const menuSpot = (at: Point): CSSProperties => {
    const rect = canvas.current?.getBoundingClientRect();
    if (!rect) return { left: 8, top: 8 };
    const upper = Math.max(8, 8 - rect.top);
    // Keep the palette above the floating editor tabs, even when the map has a larger minimum height.
    const lower = Math.min(rect.height, window.innerHeight - rect.top) - 76;
    const right = Math.min(rect.width, window.innerWidth - rect.left) - 8;
    return {
      left: Math.max(8, Math.min(at.x * view.zoom + view.x, right - menuSize.width)),
      top: Math.max(upper, Math.min(at.y * view.zoom + view.y, lower - menuSize.height)),
      '--flow-menu-width': `${Math.max(0, right - 8)}px`,
      '--flow-menu-height': `${Math.max(0, lower - upper)}px`,
    } as CSSProperties;
  };

  // ---------- keyboard ----------
  const cardKey = (event: React.KeyboardEvent, key: string) => {
    const step = event.shiftKey ? GRID * 4 : GRID; const moves: Record<string, Point> = { ArrowLeft: { x: -step, y: 0 }, ArrowRight: { x: step, y: 0 }, ArrowUp: { x: 0, y: -step }, ArrowDown: { x: 0, y: step } };
    const delta = moves[event.key];
    if (delta) {
      event.preventDefault(); const group = selected.includes(key) ? selected : [key];
      change(definition, { ...positions, ...Object.fromEntries(group.map(member => [member, { x: snap(positions[member]!.x + delta.x), y: snap(positions[member]!.y + delta.y) }])) });
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); if (pending) finishPending(key); else { const whole = withWholeGroups(definition, positions, [key]); select(event.shiftKey ? [...new Set([...selected, ...whole])] : whole); } }
  };
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if (bendDrag.current) {
        if (event.key === 'Escape') { event.preventDefault(); cancelBend(); }
        return;
      }
      if ((event.target as HTMLElement).closest('input, textarea, select, [role=combobox], dialog, [aria-modal=true], [contenteditable=true]')) return;
      if (askDelete) return;
      const fitAll = event.code === `Digit${zoomShortcuts.all}`;
      const fitSelection = event.code === `Digit${zoomShortcuts.selection}`;
      if (event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey && (fitAll || fitSelection)) {
        event.preventDefault(); if (fitAll) fit(); else if (selected.length) fitTo(selected); return;
      }
      if (readOnly) return;
      if (!event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey && !event.repeat && event.key.toLowerCase() === 'a' && !adding) { event.preventDefault(); addAnywhere(); return; }
      // Tidying: Ctrl/⌘ + Shift + L tidies into rows; Alt + Shift + H / V lines up the selected scenes (by key position, so any layout and a Mac's Option work).
      if ((event.metaKey || event.ctrlKey) && event.shiftKey && !event.altKey && event.code === `Key${zoomShortcuts.tidy}`) { event.preventDefault(); tidy.rows(); return; }
      const row = event.code === `Key${zoomShortcuts.row}`;
      const column = event.code === `Key${zoomShortcuts.column}`;
      if (event.altKey && event.shiftKey && !event.ctrlKey && !event.metaKey && (row || column)) {
        event.preventDefault(); if (selected.length > 1) tidy.lineUp(row ? 'row' : 'column'); else setNotice(t('selectTwo')); return;
      }
      if ((event.metaKey || event.ctrlKey) && !event.altKey && event.code === 'KeyG') { event.preventDefault(); if (event.shiftKey) ungroupSelected(); else groupSelected(); return; }
      const action = editingAction(event, zoomShortcuts);
      if (action === 'remove' && selectedEdge) { event.preventDefault(); change(disconnect(definition, selectedEdge)); setSelectedEdge(null); }
      else if (action === 'remove' && selected.length) { event.preventDefault(); setAskDelete(true); }
      if (action === 'selectAll') { event.preventDefault(); select(definition.nodes.map(node => node.key)); }
      if (action === 'duplicate' && selected.length) { event.preventDefault(); duplicate(selected); }
      if (action === 'copy' && selected.length) copyScenes(selected);
      if (action === 'paste') { const clip = readSceneClipboard(); if (clip) { event.preventDefault(); paste(clip); } }
      if (event.key === 'Escape') { setConnecting(null); setSelectedEdge(null); setPending(null); setAdding(null); setNotice(''); }
    };
    window.addEventListener('keydown', keydown); return () => window.removeEventListener('keydown', keydown);
  });

  const copyScenes = (copied: string[]) => {
    if (!copyScenesToClipboard(definition, positions, copied, d.draft?.gameId ?? null)) { setNotice(t('noCopy')); return; }
    setNotice(t(copied.length === 1 ? 'copiedOne' : 'copiedMany', { count: copied.length, key: navigator.platform.includes('Mac') ? 'Cmd' : 'Ctrl' }));
  };
  const paste = (clip: NonNullable<ReturnType<typeof readSceneClipboard>>) => {
    // In the same game the copies land a little offset; from another game, near the top left of the view.
    const first = clip.positions[clip.keys[0]!] ?? { x: 0, y: 0 };
    const offset = clip.game === d.draft?.gameId ? { x: GRID * 3, y: GRID * 3 } : { x: (-view.x + 160) / view.zoom - first.x, y: (-view.y + 160) / view.zoom - first.y };
    const pasted = pasteScenes(definition, positions, clip.from, clip.positions, clip.keys, offset);
    change(pasted.definition, pasted.positions); select(pasted.keys);
    setNotice(t(pasted.keys.length === 1 ? 'pastedOne' : 'pastedMany', { count: pasted.keys.length }));
  };
  // Add scene (the button, or A): the picker opens under the button; the new scene lands in the upper middle of what is on screen.
  const addAnywhere = () => { const rect = canvas.current?.getBoundingClientRect(); setAdding({ from: null, option: undefined, at: { x: (16 - view.x) / view.zoom, y: (60 - view.y) / view.zoom }, place: { x: (-view.x + (rect?.width ?? 800) / 3) / view.zoom, y: (-view.y + 120) / view.zoom - 72 } }); };
  const addFirst = (type: 'intro' | 'quiz') => { const result = addScene(definition, type); const at = { x: snap((-view.x + size.width / 2) / view.zoom - CARD_WIDTH / 2), y: snap((-view.y + size.height / 2) / view.zoom - 96) }; const next = { ...result.definition, startNodeKey: result.key }; change(next, { ...positions, [result.key]: at }); select([result.key]); onAdded(next, result.key); };
  const problemsBy = useMemo(() => { const map = new Map<string, DefinitionIssue[]>(); for (const issue of d.issues) if (issue.nodeKey) map.set(issue.nodeKey, [...(map.get(issue.nodeKey) ?? []), issue]); return map; }, [d.issues]);
  const nodes = definition.nodes; const single = selected.length === 1 ? nodes.find(node => node.key === selected[0]) : undefined;
  // The end screen (owner, 14 Dec 2026): every game ends on it; the scenes that end the game point to it. It opens
  // Game settings → End screen. It cannot be removed; it starts right of the map and can be selected and moved like a
  // scene (owner, 15 Dec 2026), where it then stays (END_SCREEN in the card positions).
  const lastScenes = nodes.filter(node => positions[node.key] && !hidden.has(node.key) && !definition.edges.some(edge => edge.from === node.key)
    && (definition.startNodeKey === node.key || definition.edges.some(edge => edge.to === node.key)));
  const placed = nodes.flatMap(node => positions[node.key] && !hidden.has(node.key) ? [positions[node.key]!] : []);
  const endSpot = positions[END_SCREEN] ?? (placed.length ? { x: Math.max(...placed.map(at => at.x)) + CARD_WIDTH + GRID * 5,
    y: Math.round((lastScenes.length ? lastScenes.reduce((sum, node) => sum + positions[node.key]!.y, 0) / lastScenes.length : placed[0]!.y) / GRID) * GRID } : null);
  const endCard = placed.length && endSpot ? { x: endSpot.x, y: endSpot.y,
    from: lastScenes.filter(node => !isEndTeamsScene(node.stages[0])).map(node => node.key) } : null;
  // Every card on the map, the end screen's too: arrows go round them.
  const cards: CardBox[] = [...boxes.map(({ at, height }) => ({ ...at, width: CARD_WIDTH, height })), ...(endCard ? [{ x: endCard.x, y: endCard.y, width: CARD_WIDTH, height: CARD_HEIGHT }] : [])];
  // Every arrow on the map, worked out together so that none lies on top of another. A dragged one stays under the pointer.
  const lines = useMemo(() => {
    const all: MapLine[] = [];
    for (const edge of definition.edges) {
      if (hidden.has(edge.from) || hidden.has(edge.to)) continue;
      const node = nodes.find(candidate => candidate.key === edge.from); const from = positions[edge.from]; const to = positions[edge.to]; if (!node || !from || !to) continue;
      const corners = bendsOf(positions, edge.key); const dragged = bendPreview?.edge === edge.key ? bendPreview.line : null;
      all.push({ id: edge.key, line: dragged ?? routeArrow(outputPort(node, from, edge.option), inputPort(to), corners, cards), placed: Boolean(dragged) || corners.length > 0 });
    }
    // To and from a collapsed group, and from the last scenes to the end screen.
    for (const [key, edge] of visibleLinks) {
      const source = hidden.get(edge.from); const target = hidden.get(edge.to); const node = nodes.find(candidate => candidate.key === edge.from);
      const from = source?.at ?? positions[edge.from]; const to = target?.at ?? positions[edge.to]; if (!node || !from || !to) continue;
      all.push({ id: `link:${key}`, line: routeArrow(source ? { x: from.x + CARD_WIDTH, y: from.y + PORT_Y } : outputPort(node, from, edge.option), { x: to.x, y: to.y + PORT_Y }, [], cards) });
    }
    for (const key of endCard?.from ?? []) { const node = nodes.find(entry => entry.key === key); if (node && positions[key]) all.push({ id: `end:${key}`, line: routeArrow(outputPort(node, positions[key]!), { x: endCard!.x, y: endCard!.y + PORT_Y }, [], cards) }); }
    return sideBySide(all, cards);
    // The cards, the end card and the scenes all follow from these.
  }, [definition, positions, hidden, visibleLinks, bendPreview]);
  // Drawn with a bump where one crosses another (an arrow being moved to another scene is hidden, so nothing hops over it).
  const moving = connecting?.rewire ?? null;
  const paths = useMemo(() => routePaths(moving ? new Map([...lines].filter(([id]) => id !== moving)) : lines), [lines, moving]);
  // The scene the mouse is on: its arrows light up and the others fade, unless it has none.
  const lit = connecting || !pointed ? null : new Set([...arrowsOf(pointed, definition.edges, visibleLinks, endCard?.from ?? [])].filter(id => lines.has(id)));
  const glow = (id: string) => !lit?.size ? '' : lit.has(id) ? ' lit' : ' faded';
  // The party choices' route names, by the scene they lead to, in the order of the routes.
  const routeNames = new Map<string, { key: string; label: string }[]>();
  for (const node of nodes) for (const option of optionsOf(node)) for (const edge of definition.edges) {
    if (edge.from !== node.key || edge.option !== option.key || !option.label || !lines.has(edge.key) || connecting?.rewire === edge.key) continue;
    routeNames.set(edge.to, [...routeNames.get(edge.to) ?? [], { key: edge.key, label: option.label }]);
  }
  // The middle of the selected arrow, where its menu sits (add a scene on it, or remove it).
  const edgeMid = selectedEdge && lines.has(selectedEdge) ? middleOf(lines.get(selectedEdge)!) : null;
  const endTitle = (definition['finale'] as { title?: string } | undefined)?.title ?? t('endScreenTitle', { title: definition.title });
  const sceneTitle = (key: string) => { const node = definition.nodes.find(entry => entry.key === key); if (!node) return key; const text = cardText(definition, node); return text.banner || text.title; };
  const deleteSelected = () => { let next = definition; for (const key of selected) next = deleteScene(next, key); const kept = ungrouped(positions, selected); for (const key of selected) delete kept[key]; change(next, kept); select([]); };
  return <div className={`editor-body${selected.length ? ' with-inspector' : ''}${readOnly ? ' viewing' : ''}${phone ? ' on-phone' : ''}${listing ? ' listing' : ''}`}>
    {/* Add scene floats over the top left of the map; the count of what is in the game over the top right. */}
    <div className="flow-tools" role="toolbar" aria-label={t('flowTools')}>
      {phone && <div className="flow-modes" role="group" aria-label={t('mapOrList')}>
        <button type="button" className="ui-press" aria-pressed={!phoneMap} onClick={() => setPhoneMap(false)}><Icon name="list-ordered" size={15} />{t('viewList')}</button>
        <button type="button" className="ui-press" aria-pressed={phoneMap} onClick={() => { setPhoneMap(true); requestAnimationFrame(() => fitTo([selected[0] ?? definition.startNodeKey])); }}><Icon name="workflow" size={15} />{t('viewMap')}</button></div>}
      <button type="button" className="flow-add ui-press" data-guide="flow-add" aria-keyshortcuts="A" aria-expanded={Boolean(adding && !adding.from && !adding.onEdge)} disabled={readOnly} onClick={addAnywhere}><Icon size={16} name="plus" />{t('addSceneShort')}<kbd data-key="A" aria-hidden="true" /></button>
      {readOnly && <span className="flow-hint">{t('viewingShort')}</span>}
    </div>
    {definition.nodes.length > 0 && <p className="flow-count">{summary}</p>}
    {listing && <FlowList definition={definition} problems={problemsBy} selected={selected} readOnly={readOnly} onSelect={key => select([key])}
      onAddAfter={key => {
        // After a scene that already leads somewhere, the new one goes on that arrow, between the two.
        const at = positions[key] ?? { x: 0, y: 0 }; const out = definition.edges.filter(edge => edge.from === key); const spot = { x: at.x + CARD_WIDTH + GRID * 4, y: at.y + PORT_Y };
        setAdding(out.length === 1 ? { from: null, option: undefined, at: spot, onEdge: out[0]!.key } : { from: key, option: undefined, at: spot });
      }} />}
    {phone && phoneMap && <div className="flow-phone-map"><button type="button" className="ui-press" onClick={fit}>{t('showAllShort')}</button><p>{t('dragToMove')}</p></div>}
    {/* Zoom, Tidy up and Tips sit in the bottom-left bar (the shell's, next to History). */}
    {toolsSlot && createPortal(<>
      {/* Zooming, as in design tools: the zoom level opens the menu. */}
      <ActionMenu label={t('zoom')} text={`${Math.round(view.zoom * 100)}%`} align="start" up actions={[
        { label: t('zoomIn'), icon: 'zoom-in', onSelect: () => zoomBy(1.2) },
        { label: t('zoomOut'), icon: 'zoom-out', onSelect: () => zoomBy(1 / 1.2) },
        { label: t('zoom100'), icon: 'proportions', onSelect: () => zoomBy(1 / view.zoom) },
        { label: t('showAll'), icon: 'scan', shortcut: `Shift + ${zoomShortcuts.all}`, onSelect: fit },
        { label: t('zoomSelected'), icon: 'search', shortcut: `Shift + ${zoomShortcuts.selection}`, disabled: !selected.length, onSelect: () => fitTo(selected) },
      ]} />
      <span className="corner-divider" aria-hidden="true" />
      {/* Everything that tidies the map, in one menu; each item says its shortcut (also in Help & shortcuts). */}
      <ActionMenu label={t('tidyUp')} text={t('tidyUp')} icon="layout-grid" align="start" up actions={[
        { label: t('tidyRows'), icon: 'layout-grid', shortcut: `${MOD} + Shift + ${zoomShortcuts.tidy}`, disabled: readOnly, onSelect: () => tidy.rows() },
        { label: t('tidyLine'), icon: 'gallery-horizontal-end', disabled: readOnly, onSelect: () => tidy.line() },
        // Shown greyed out until two or more scenes are selected (the intro says how).
        { label: t('lineRow'), icon: 'align-horizontal-justify-start', shortcut: `Alt + Shift + ${zoomShortcuts.row}`, disabled: readOnly || selected.length < 2, onSelect: () => tidy.lineUp('row') },
        { label: t('lineColumn'), icon: 'align-vertical-justify-start', shortcut: `Alt + Shift + ${zoomShortcuts.column}`, disabled: readOnly || selected.length < 2, onSelect: () => tidy.lineUp('column') },
        { label: t('straightenAll'), icon: 'move-right', disabled: readOnly || !Object.keys(positions).some(isBendKey), onSelect: () => tidy.straighten() },
      ]} intro={selected.length > 1 ? undefined : t('lineUpIntro')} />
      {/* The ways to work the map, behind one button instead of a line of text (A selected arrow's actions are on the arrow itself). */}
      <InfoTip label={t('tipsLabel')} icon="circle-help" text={t('tips')} align="start" clickOnly>
        {close => <span className="tip-list">
          {readOnly && <strong>{t('viewingLong')}</strong>}
          {(['tip1', 'tip2', 'tip3', 'tip4', 'tip5', 'tip6'] as const).map(key => <span key={key}>{marked(t(key))}</span>)}
          <button type="button" className="small-button" onClick={() => { close(); onHelp(); }}>{t('allShortcuts')}</button>
        </span>}
      </InfoTip>
    </>, toolsSlot)}
    {d.notice && <p role="status" className="flow-notice">{d.notice}</p>}
    <div className="flow-canvas" ref={canvas} style={{ backgroundSize: `${GRID * view.zoom}px ${GRID * view.zoom}px`, backgroundPosition: `${view.x - GRID * view.zoom / 2}px ${view.y - GRID * view.zoom / 2}px` }} onPointerDown={startCanvas} onContextMenu={contextMenu}
      onPointerMove={event => { moveBend(event); live.sendCursor(toCanvas(event.clientX, event.clientY)); }} onPointerUp={endBend} onPointerCancel={endBend} onLostPointerCapture={endBend}
      onPointerOver={event => { if (event.pointerType !== 'touch') setPointed((event.target as Element).closest<HTMLElement>('[data-scene], [data-arrows]')?.dataset['scene'] ?? (event.target as Element).closest<HTMLElement>('[data-arrows]')?.dataset['arrows'] ?? null); }}
      onPointerLeave={() => { live.sendCursor(null); setPointed(null); }} aria-label={t('gameFlow')} role="application" aria-roledescription="flow canvas">
      <div className="flow-surface" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})` }}>
        {/* The frame sits behind the cards and arrows so they keep their own gestures. */}
        {groups.map(group => {
          const { key, members, frame, at } = group;
          const closed = hidden.has(frame.first);
          const on = members.every(member => selected.includes(member));
          const toggleLabel = t(closed ? 'expandGroup' : 'collapseGroup');
          const title = group.groupName ?? sceneTitle(frame.first);
          const groupName = t('groupName', { title, count: members.length });
          const links = closed ? [...visibleLinks.values()] : [];
          const customColour = group.groupColour?.startsWith('#') ? group.groupColour : undefined;
          return <div key={key} className={`flow-group${closed ? ' collapsed scene-card' : ''}${on ? ' selected' : ''}`}
            data-group-colour={group.groupColour} data-arrows={closed ? frame.first : undefined} onPointerDown={event => startGroupDrag(event, members)}
            onContextMenu={event => {
              event.preventDefault(); event.stopPropagation();
              openGroupMenu(group, event.currentTarget, event.clientX, event.clientY);
            }}
            tabIndex={closed ? 0 : undefined} role={closed ? 'group' : undefined}
            aria-label={closed ? `${t('groupCard')}. ${groupName}` : undefined}
            onKeyDown={event => {
              if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
                event.preventDefault(); openGroupMenu(group, event.currentTarget); return;
              }
              if (!closed || event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return;
              event.preventDefault(); select(members);
            }}
            style={{
              ...(closed ? { left: at.x, top: at.y, width: CARD_WIDTH, height: CARD_HEIGHT } : { left: frame.x, top: frame.y, width: frame.width, height: frame.height }),
              ...(customColour ? { '--group-colour': customColour } : {}),
            } as CSSProperties}>
            {closed ? <>
              <p className="card-label"><Icon name="group" size={12} /><span>{t('groupCard')}</span></p>
              <div className="card-thumb thumb-group" aria-hidden="true"><Icon name="group" size={26} /></div>
              <p className="card-title">{title}</p>
              <p className="card-line">{t('groupSceneCount', { count: members.length })}</p>
              {links.some(edge => edge.to === frame.first) && <span className="port port-in flow-group-port" style={{ top: PORT_Y }} aria-hidden="true" />}
              {links.some(edge => edge.from === frame.first) && <span className="port port-out flow-group-port" style={{ top: PORT_Y }} aria-hidden="true" />}
            </> : <button type="button" className="flow-group-name" onClick={() => select(members)}
              aria-pressed={on} aria-label={groupName} title={t('groupTitle')}><Icon name="tidy" size={12} /><span>{title}</span><span className="flow-group-count"> · {t('groupSceneCount', { count: members.length })}</span></button>}
            <button type="button" className="flow-group-toggle" onPointerDown={event => event.stopPropagation()} onClick={() => toggleGroup(group)}
              aria-label={toggleLabel} aria-expanded={!closed} title={toggleLabel}><Icon name={closed ? 'chevrons-up-down' : 'chevrons-down-up'} size={16} /></button>
          </div>;
        })}
        <svg className="flow-lines" width="1" height="1" overflow="visible" aria-hidden="true">
          <defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="11" markerHeight="11" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" className="arrow-head" /></marker>
            <marker id="arrow-on" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="11" markerHeight="11" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" className="arrow-head on" /></marker>
            <marker id="arrow-lit" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="11" markerHeight="11" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" className="arrow-head lit" /></marker></defs>
          {guides.x !== null && <line className="guide" x1={guides.x} y1={-5000} x2={guides.x} y2={5000} />}
          {guides.y !== null && <line className="guide" x1={-5000} y1={guides.y} x2={5000} y2={guides.y} />}
          {box && <rect className="select-box" x={Math.min(box.from.x, box.to.x)} y={Math.min(box.from.y, box.to.y)} width={Math.abs(box.to.x - box.from.x)} height={Math.abs(box.to.y - box.from.y)} />}
          {[...visibleLinks].map(([key, edge]) => {
            const line = lines.get(`link:${key}`); if (!line) return null;
            const middle = middleOf(line);
            const label = edge.count > 1 ? t('groupLinks', { count: edge.count }) : edge.label;
            return <g className={`collapsed-edge${glow(`link:${key}`)}`} key={key}>
              <path d={paths.get(`link:${key}`)} className="edge-line" markerEnd={lit?.has(`link:${key}`) ? 'url(#arrow-lit)' : 'url(#arrow)'} />
              {label && <text x={middle.x} y={middle.y - 10} textAnchor="middle" className="edge-label">{label}</text>}
            </g>;
          })}
          {[...definition.edges].sort((a, b) => Number(a.key === selectedEdge) - Number(b.key === selectedEdge)).map(edge => {
            if (hidden.has(edge.from) || hidden.has(edge.to)) return null;
            const fromNode = nodes.find(node => node.key === edge.from); const from = positions[edge.from]; const to = positions[edge.to];
            const line = lines.get(edge.key); if (!fromNode || !from || !to || !line) return null;
            const path = paths.get(edge.key) ?? routePath(line); const on = selectedEdge === edge.key;
            // The grip that moves the arrow to another scene sits at its end, just before the arrowhead.
            const grip = pointAlong(line, routeLength(line) - 22);
            // While an arrow is being moved it stays mounted (the pointer is captured by its handle), just hidden.
            return <g key={edge.key} data-edge={edge.key} className={`edge${on ? ' selected' : glow(edge.key)}${connecting?.rewire === edge.key ? ' moving' : ''}`} onPointerDown={event => { event.stopPropagation(); setSelectedEdge(edge.key); setSelected([]); }}>
              <path d={path} className="edge-hit" onPointerMove={event => { if (!readOnly) event.currentTarget.style.cursor = pieceCursor(line, pieceAt(line, toCanvas(event.clientX, event.clientY))); }}
                onPointerDown={event => startBend(event, edge.key, line, pieceAt(line, toCanvas(event.clientX, event.clientY)))} /><path d={path} className="edge-line" markerEnd={on ? 'url(#arrow-on)' : lit?.has(edge.key) ? 'url(#arrow-lit)' : 'url(#arrow)'} />
              {(!readOnly && (on || connecting?.rewire === edge.key)) && <rect x={grip.x - 6} y={grip.y - 6} width={12} height={12} rx={2} className="edge-end" onPointerDown={event => { setSelectedEdge(edge.key); startConnect(event, edge.from, edge.option, edge.key); }}><title>{t('moveArrow')}</title></rect>}
              {on && !readOnly && connecting?.rewire !== edge.key && line.slice(1).map((point, index) => {
                // A handle on every piece with room for one (the last piece also has the grip).
                const before = line[index]!; const flat = before.y === point.y; const length = Math.abs(point.x - before.x) + Math.abs(point.y - before.y); if (length < (index === line.length - 2 ? 90 : 44)) return null;
                return <rect key={index} x={(before.x + point.x) / 2 - (flat ? 12 : 4)} y={(before.y + point.y) / 2 - (flat ? 4 : 12)} width={flat ? 24 : 8} height={flat ? 8 : 24} rx={4} className="edge-piece" style={{ cursor: pieceCursor(line, index) }}
                  onPointerDown={event => startBend(event, edge.key, line, index)}><title>{t('movePiece')}</title></rect>;
              })}
            </g>;
          })}
          {/* The routes' names, over the lines: before the scene each leads to, above each other when several lead to the same one. */}
          {[...routeNames].flatMap(([to, names]) => names.map(({ key, label }, index) => <text key={`name-${key}`} x={positions[to]!.x - 12} y={positions[to]!.y + PORT_Y - 12 - (names.length - 1 - index) * 16} textAnchor="end" className={`edge-label${selectedEdge === key ? '' : glow(key)}`}>{label}</text>))}
          {endCard && endCard.from.map(key => { const line = lines.get(`end:${key}`);
            return line && <path key={`end-${key}`} d={paths.get(`end:${key}`)} className={`edge-line end-screen-line${glow(`end:${key}`)}`} markerEnd={lit?.has(`end:${key}`) ? 'url(#arrow-lit)' : 'url(#arrow)'} />; })}
          {connecting && (() => {
            const fromNode = nodes.find(node => node.key === connecting.from)!; const start = outputPort(fromNode, positions[connecting.from]!, connecting.option);
            const end = connecting.target && !connecting.blocked ? inputPort(positions[connecting.target]!) : connecting.pointer;
            return <path d={routePath(routeArrow(start, end, [], connecting.target && !connecting.blocked ? cards : []))} markerEnd="url(#arrow-on)" className={`edge-line drafting${connecting.target && !connecting.blocked ? ' snapped' : ''}${connecting.blocked ? ' blocked' : ''}`} />;
          })()}
        </svg>
        {nodes.map(node => {
          const position = positions[node.key]; if (!position || hidden.has(node.key)) return null;
          const text = cardText(definition, node); const problems = problemsBy.get(node.key) ?? []; const isTarget = connecting?.target === node.key; const on = selected.includes(node.key);
          const incoming = definition.edges.some(edge => edge.to === node.key); const others = peersOn(live.peers, node.key);
          const inTeams = node.stages.some(stage => playsInTeams(definition, node.key, stage, following)); const music = ownMusicStage(node.stages);
          // A scene that starts a new round (its name, when it has one): the number depends on the path played.
          const round = node.stages.map(stage => stage.kind === 'info' ? undefined : stage['newRound'] as { name?: string } | undefined).find(Boolean); // older games; a Round scene has its own icon
          // A Pick teams scene's End teams scene that is not connected yet: the teams then last to the end.
          const spare = isEndTeamsScene(node.stages[0]) && !incoming && !definition.edges.some(edge => edge.from === node.key);
          return <div key={node.key} className={`scene-card kind-${text.kind}${isRoute(node) ? ' has-routes' : ''}${problems.length ? ' has-problems' : ''}${others.length ? ' peer-selected' : ''}${pending && pending.from !== node.key ? ' tap-target' : ''}${on ? ' selected' : ''}${isTarget ? (connecting?.blocked ? ' drop-blocked' : ' drop-target') : ''}`}
            style={{ ...peerOutline(others), left: position.x, top: position.y, width: CARD_WIDTH, height: cardHeight(node) }} tabIndex={0} role="group" aria-roledescription="scene card"
            aria-label={`${text.label}: ${text.banner ? `${text.banner}. ` : ''}${text.title}. ${text.line}.${definition.startNodeKey === node.key ? t('startScene') : ''}${inTeams ? t('inTeamsLabel') : ''}${music ? ` ${musicSummary(music)}.` : ''}${spare ? t('notConnectedLabel') : ''}${on ? t('selected') : ''}${others.length ? t('workingHere', { names: others.map(peer => peer.name).join(', ') }) : ''}${problems.length ? t('problemsN', { count: problems.length }) : ''}`}
            data-scene={node.key} onPointerDown={event => startCardDrag(event, node.key)} onKeyDown={event => cardKey(event, node.key)} onDoubleClick={() => onOpenScene(node.key)}>
            <PeerTags peers={others} />
            {definition.startNodeKey === node.key ? <span className="card-flag start-flag">{t('startFlag')}</span> : spare ? <span className="card-flag spare-flag" aria-hidden="true">{t('notConnected')}</span> : incoming && !definition.edges.some(edge => edge.from === node.key) && <span className="card-flag" aria-hidden="true">{t('end')}</span>}
            <p className="card-label"><Icon name={sceneIcon(text.kind, text.input)} size={12} /><span>{text.label}</span>
              {round && <span className="card-round" title={round.name ? t('roundNamed', { name: round.name }) : t('newRound')}><Icon name="flag" size={11} /><span aria-hidden="true">{round.name ?? t('roundShort')}</span><span className="visually-hidden">{round.name ? t('roundNamed', { name: round.name }) : t('newRound')}</span></span>}
              {music && <span className={`card-team card-music${round ? ' after-round' : ''}`} title={musicSummary(music)} aria-hidden="true"><Icon name="music" size={11} /></span>}
              {inTeams && <span className={`card-team${round ? ' after-round' : ''}`} title={t('inTeams')} aria-hidden="true"><Icon name="teams" size={12} /></span>}</p>
            <CardThumb node={node} text={text} />
            <p className="card-title">{text.title}</p><p className="card-line">{text.line}</p>
            {problems.length > 0 && <p className="card-problems" title={problems.map(issue => issue.message).join('\n')}><Icon name="triangle-alert" size={11} />{problems.length}<span className="visually-hidden"> {problems.length === 1 ? 'problem' : 'problems'}</span></p>}
            <span className={`port port-in${incoming ? ' grabbable' : ''}${isTarget && !connecting?.blocked ? ' port-hot' : ''}`} style={{ top: inputPort(position).y - position.y }} aria-hidden="true"
              onPointerDown={incoming ? event => grabInput(event, node.key) : undefined} title={incoming ? t('arrowInto') : undefined} />
            {isRoute(node) ? optionsOf(node).map(option => <span key={option.key} className="port-row" style={{ top: outputPort(node, position, option.key).y - position.y }}>
              <span className="port-label">{option.label} →</span>
              <span className="port port-out" aria-hidden="true" onPointerDown={event => startConnect(event, node.key, option.key)} title={t('connectOption', { option: option.label })} />
              {!definition.edges.some(edge => edge.from === node.key && edge.option === option.key) && <button className="port-plus" onPointerDown={event => event.stopPropagation()} onClick={() => setAdding({ from: node.key, option: option.key, at: { x: position.x + CARD_WIDTH + GRID * 4, y: outputPort(node, position, option.key).y } })}>+<span className="visually-hidden"> Add a scene after “{option.label}”</span></button>}</span>)
              : <><span className="port port-out" style={{ top: outputPort(node, position).y - position.y }} aria-hidden="true" onPointerDown={event => startConnect(event, node.key, undefined)} title={t('connectNext')} />
                {!definition.edges.some(edge => edge.from === node.key) && <button className="port-plus" style={{ top: outputPort(node, position).y - position.y }} onPointerDown={event => event.stopPropagation()} onClick={() => setAdding({ from: node.key, option: undefined, at: { x: position.x + CARD_WIDTH + GRID * 4, y: outputPort(node, position).y } })}>+<span className="visually-hidden"> Add a scene after {text.title}</span></button>}</>}
          </div>;
        })}
        {endCard && <div data-arrows={END_SCREEN} className={`end-screen-card kind-scoreboard${endSelected ? ' selected' : ''}`} style={{ left: endCard.x, top: endCard.y, width: CARD_WIDTH, height: CARD_HEIGHT }}
          role="group" aria-roledescription="scene card" aria-label={t('endScreenLabel', { title: endTitle })} aria-current={endSelected || undefined} tabIndex={0}
          onPointerDown={startEndDrag} onDoubleClick={onEndScreen}
          onKeyDown={event => { if (event.target !== event.currentTarget) return; if (event.key === 'Enter') { event.preventDefault(); onEndScreen?.(); } else if (event.key === ' ') { event.preventDefault(); select([]); setEndSelected(true); } }}>
          <span className="card-flag end-flag" aria-hidden="true">{t('endScreenFlag')}</span>
          <p className="card-label"><Icon name="trophy" size={12} /><span>{t('endScreen')}</span></p>
          <div className="card-thumb thumb-podium" aria-hidden="true"><span /><span /><span /></div>
          <p className="card-title">{endTitle}</p><p className="card-line">{t('endScreenLine')}</p>
          {onEndScreen && <button type="button" className="end-screen-edit" onPointerDown={event => event.stopPropagation()} onClick={onEndScreen}>{t('endScreenEdit')}</button>}
          <span className="port port-in" style={{ top: PORT_Y }} aria-hidden="true" />
        </div>}
        <PeerCursors live={live} zoom={view.zoom} />
      </div>
      {adding && <div className="add-menu-anchor" ref={menuRef} style={menuSpot(adding.at)}><ScenePicker quickKeys={!adding.from && !adding.onEdge} where={adding.from ? t('goesAfter', { name: sceneTitle(adding.from) }) : undefined} label={t(adding.onEdge ? 'addOnArrow' : adding.from ? 'addConnected' : 'addScene')} onPick={addFromMenu} onPrefab={adding.onEdge ? undefined : addPrefab} onCancel={() => setAdding(null)} /></div>}
      {/* A selected arrow's actions float at the top of the map (never on the line, which keeps its bend handles free; never in the toolbar, which would jump). */}
      {selectedEdge && !adding && !readOnly && edgeMid && <div className="edge-actions" role="toolbar" aria-label={t('selectedArrow')} onPointerDown={event => event.stopPropagation()}>
        <button type="button" onClick={addOnSelectedArrow}>+ {t('addOnArrow')}</button>
        {selectedBends.length > 0 && <button type="button" onClick={() => straightenArrow(selectedEdge)}>{t('straighten')}</button>}
        <button type="button" className="danger-outline" aria-label={t('removeConnection')} onClick={() => removeArrow(selectedEdge)}>{t('remove')}</button>
      </div>}
      <Minimap boxes={boxes} view={view} canvas={size} selected={selected}
        onMove={center => setView(current => ({ ...current, x: size.width / 2 - center.x * current.zoom, y: size.height / 2 - center.y * current.zoom }))} />
    </div>
    {single && <Inspector definition={definition} node={single} problems={problemsBy.get(single.key) ?? []} onChange={(next, group) => change(next, undefined, group)} onOpen={() => onOpenScene(single.key)}
      onTry={d.can('game.rehearse') && !d.busy && d.save === 'saved' ? () => d.rehearse(single.key, true) : undefined}
      onDelete={next => { const kept = ungrouped(positions, [single.key]); delete kept[single.key]; change(next, kept); select([]); }} onClose={() => select([])} onDuplicate={() => duplicate([single.key])}
      readOnly={readOnly} prefab={{ content: () => prefabFrom(definition, positions, [single.key]), defaultName: cardText(definition, single).banner || cardText(definition, single).title }} asked={asked} onAsked={clearAsked} />}
    {arrowMenu && (() => {
      const actions = arrowMenuActions({ readOnly, bent: bendsOf(positions, arrowMenu.edge).length > 0 },
        { addHere: addOnSelectedArrow, straighten: () => straightenArrow(arrowMenu.edge), remove: () => removeArrow(arrowMenu.edge) });
      return actions.length > 0 && <ContextMenu label={t('arrowMenu')} actions={actions} at={arrowMenu.at} onClose={closeArrowMenu} />;
    })()}
    {sceneMenu && (() => {
      const { keys } = sceneMenu; const one = keys.length === 1 ? keys[0]! : null;
      const group = groups.find(candidate => candidate.members.length === keys.length && candidate.members.every(key => keys.includes(key)));
      const actions = sceneMenuActions(
        { count: keys.length, isStart: definition.startNodeKey === one, readOnly, canPaste: readSceneClipboard() !== null, oneGroup: isOneGroup(definition, positions, keys), anyGrouped: anyGrouped(definition, positions, keys) },
        {
          open: () => { if (one) onOpenScene(one); }, tryScene: one && d.can('game.rehearse') && !d.busy && d.save === 'saved' ? () => d.rehearse(one, true) : undefined, startHere: () => { if (one) change({ ...definition, startNodeKey: one }); },
          duplicate: () => duplicate(keys), copy: () => copyScenes(keys), paste: () => { const clip = readSceneClipboard(); if (clip) paste(clip); },
          ...(group ? {
            rename: () => setEditingGroup({ key: group.key, card: sceneMenu.card, field: 'name' }),
            colour: () => setEditingGroup({ key: group.key, card: sceneMenu.card, field: 'colour' }),
          } : {}),
          replace: () => setAsked('replace'), savePrefab: () => setAsked('prefab'), group: groupSelected, ungroup: ungroupSelected, remove: () => setAskDelete(true),
        }, zoomShortcuts);
      return actions.length > 0 && <ContextMenu label={group ? t('groupMenu') : one ? t('sceneMenu') : t('scenesMenu', { count: keys.length })} actions={actions} at={sceneMenu.at} onClose={closeSceneMenu} returnFocus={sceneMenu.card} />;
    })()}
    {groupToEdit && !readOnly && (editingGroup?.field === 'name'
      ? <RenameGroupDialog name={groupToEdit.groupName} fallback={sceneTitle(groupToEdit.frame.first)}
          onClose={closeGroupEdit} onSave={name => {
            const groupName = name || undefined;
            if (groupName !== groupToEdit.groupName) change(definition, updateGroupAppearance(positions, groupToEdit.members, { groupName }));
            closeGroupEdit();
          }} />
      : <GroupColourDialog colour={groupToEdit.groupColour} onClose={closeGroupEdit} onSelect={groupColour => {
          if (groupColour !== groupToEdit.groupColour) change(definition, updateGroupAppearance(positions, groupToEdit.members, { groupColour }));
          closeGroupEdit();
        }} />)}
    {askDelete && selected.length > 0 && <ConfirmDialog title={selected.length === 1 ? t('deleteOne', { title: sceneTitle(selected[0]!) }) : t('deleteMany', { count: selected.length })}
      text={t(selected.length === 1 ? 'deleteTextOne' : 'deleteTextMany')}
      confirm={selected.length === 1 ? t('deleteScene') : t('deleteScenes', { count: selected.length })} onConfirm={() => { setAskDelete(false); deleteSelected(); }} onCancel={() => setAskDelete(false)} />}
    {selected.length > 1 && <MultiBar count={selected.length} onClear={() => select([])} onDelete={readOnly ? undefined : () => setAskDelete(true)} onDuplicate={readOnly ? undefined : () => duplicate(selected)}
      onGroup={readOnly || isOneGroup(definition, positions, selected) ? undefined : groupSelected} onUngroup={readOnly || !anyGrouped(definition, positions, selected) ? undefined : ungroupSelected}
      onLineUp={readOnly ? undefined : () => tidy.lineUp('row')} onPrefab={readOnly ? undefined : () => setAsked('prefab')} />}
    {selected.length > 1 && asked === 'prefab' && <SavePrefab key={selected.join()} content={() => prefabFrom(definition, positions, selected)} defaultName={t('selectedN', { count: selected.length }).replace(/ selected$/, '')}
      scenes={selected.flatMap(key => { const node = nodes.find(entry => entry.key === key); if (!node) return []; const text = cardText(definition, node); return [{ name: text.banner || text.title, icon: sceneIcon(text.kind, text.input) }]; })} onClose={clearAsked} />}
    {/* A new game with nothing in it yet (board FlowDesktopEmpty). */}
    {nodes.length === 0 && !adding && <div className="flow-empty">
      <div><h2>{t('emptyTitle')}</h2><p>{t('emptyText')}</p></div>
      <div className="flow-starters">{(['intro', 'quiz', 'minigame'] as const).map(type => { const info = SCENE_TYPES.find(entry => entry.type === type)!;
        return <button key={type} type="button" className="ui-press" disabled={readOnly} onClick={() => type === 'minigame' ? addAnywhere() : addFirst(type)}>
          <span className={`picker-icon tint-${type === 'intro' ? 'violet' : type === 'quiz' ? 'pink' : 'green'}`}><Icon name={info.icon} size={18} /></span><span><strong>{info.name}</strong><small>{type === 'minigame' ? t('emptyGames', { count: MINIGAME_KEYS.length }) : info.hint}</small></span></button>; })}</div>
      <div className="flow-empty-actions"><button type="button" className="flow-add ui-press" disabled={readOnly} onClick={addAnywhere}><Icon name="plus" size={16} />{t('emptyBrowse')}</button>
        <a className="flow-empty-link ui-press" href="/?host=1#my-games">{t('emptyBuiltIn')}</a></div>
      <p>{t('emptyTip')}</p>
    </div>}
  </div>;
}

/**
 * Several scenes selected (board FlowDesktopMulti): a dark bar over the bottom of the map with what can be done to
 * all of them. Deleting asks first; Save as prefab opens its dialog.
 */
function MultiBar({ count, onDelete, onClear, onDuplicate, onGroup, onUngroup, onLineUp, onPrefab }: { count: number; onDelete: (() => void) | undefined; onClear: () => void; onDuplicate: (() => void) | undefined; onGroup: (() => void) | undefined; onUngroup: (() => void) | undefined; onLineUp: (() => void) | undefined; onPrefab: (() => void) | undefined }) {
  return <aside className="multi-bar ui-pop-in" aria-labelledby="multi-heading" onPointerDown={event => event.stopPropagation()}>
    <h2 id="multi-heading">{t('selectedN', { count })}</h2>
    <div role="toolbar" aria-labelledby="multi-heading">
      {onGroup && <button type="button" className="ui-press" onClick={onGroup}><Icon size={15} name="group" />{t('groupThese')}<kbd data-key={`${MOD} G`} /></button>}
      {onUngroup && <button type="button" className="ui-press" onClick={onUngroup}><Icon size={15} name="ungroup" />{t('ungroup')}<kbd data-key={`${MOD} Shift G`} /></button>}
      {onDuplicate && <button type="button" className="ui-press" aria-label={t('duplicateN', { count })} onClick={onDuplicate}><Icon size={15} name="copy" />{t('barDuplicate')}<kbd data-key={`${MOD} D`} /></button>}
      {onPrefab && <button type="button" className="ui-press" onClick={onPrefab}><Icon size={15} name="layers" />{t('barPrefab')}</button>}
      {onLineUp && <button type="button" className="ui-press" onClick={onLineUp}><Icon size={15} name="layout-grid" />{t('barLineUp')}</button>}
      {onDelete && <button type="button" className="multi-delete ui-press" aria-label={t('deleteScenes', { count })} onClick={onDelete}><Icon size={15} name="trash-2" />{t('barDelete')}<kbd data-key="Del" aria-hidden="true" /></button>}
      <button type="button" className="multi-clear ui-press" aria-label={t('clear')} title={t('clear')} onClick={onClear}><Icon name="x" size={15} /></button>
    </div>
  </aside>;
}
