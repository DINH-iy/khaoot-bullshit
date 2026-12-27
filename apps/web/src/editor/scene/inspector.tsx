import { useEffect, useState } from 'react';
import { type DefinitionIssue, type PrefabContent } from '@party/contracts';
import { ActionMenu, type MenuAction } from '../controls/action-menu.js';
import { CardThumb } from '../flow/card-thumb.js';
import { ReplaceSceneDialog } from './replace-scene.js';
import { ConfirmDialog } from '../controls/confirm-dialog.js';
import { SavePrefab } from '../flow/save-prefab.js';
import { Segmented } from '../controls/segmented.js';
import { Dropdown } from '../../ui/dropdown.js';
import { type RoundGraphic } from '@party/contracts';
import { Icon, sceneIcon, type IconName } from '../controls/icons.js';
import { NewMinigameSetUp } from '../minigame/card.js';
import { translate, useTexts, type TextKeyOf } from '../../i18n/texts.js';
import { MINIGAME_KEYS, TEAM_MINIGAMES, type MinigameKey } from '@party/contracts';
import { gameName } from '../../presentation/game-names.js';
import { drawGameOf, isDrawScene, withDrawGame, followingScenes, playsInTeams, cardText, connect, connectProblem, deleteScene, disconnect, isRoute, optionsOf, setRouteOptions, uniqueKey, updateStage, type Definition, type Node, type Option, type Stage } from '../model.js';

type Change = (next: Definition, group?: string) => void;
// In the current language; the editor redraws its panels when the language changes.
const t = (key: TextKeyOf<'editor-inspector'>, values?: Record<string, string | number>) => translate('editor-inspector', key, values);
const toSeconds = (ms: unknown) => typeof ms === 'number' ? String(Math.round(ms / 1000)) : '';
const toMs = (text: string) => { const value = Number(text); return text.trim() === '' ? null : Number.isFinite(value) ? Math.round(Math.min(3600, Math.max(1, value))) * 1000 : null; };
const points = (milli: unknown) => typeof milli === 'string' ? String(Number(milli) / 1000) : '';
const milli = (text: string) => { const value = Math.round(Number(text)); return Number.isFinite(value) && value >= 0 ? String(value * 1000) : '0'; };
export const sceneName = (definition: Definition, key: string) => { const node = definition.nodes.find(candidate => candidate.key === key); return node ? cardText(definition, node).title : key; };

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

/** The round graphics to pick from (the beams are the standard one, stored as no `graphic`). */
export const ROUND_GRAPHIC_CHOICES = [['beams', 'sun'], ['spotlight', 'lightbulb'], ['slam', 'zap'], ['neon', 'sparkles'], ['film', 'clapperboard'], ['christmas', 'gift'], ['newyear', 'party-popper'], ['birthday', 'cake'], ['warp', 'star'], ['vinyl', 'music'], ['arcade', 'gamepad-2'], ['jungle', 'paw-print'], ['swamp', 'droplet'], ['orbit', 'globe'], ['premiere', 'trophy'], ['panels', 'book-open'], ['horizon', 'moon'], ['romania', 'flag'], ['elf', 'gift'], ['snowglobe', 'sparkles']] as const satisfies readonly (readonly [RoundGraphic | 'beams', IconName])[];
