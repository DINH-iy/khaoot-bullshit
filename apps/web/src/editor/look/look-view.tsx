import { NextScenePanel } from '../../next-scene/choose-panel.js';
import { useState } from 'react';
import { mergePresentationTexts, THEME_PRESETS, type Presentation, type TextType } from '@party/contracts';
import { PHONE, useMatches } from '../shell/bar-model.js';
import { buildLook, LookContext, themeClass, useThemeStyle } from '../../presentation/look.js';
import { useLanguage } from '../../i18n/language.js';
import type { GameLanguage } from '../../i18n/game-language.js';
import { cardText, type Definition } from '../model.js';
import type { DraftState } from '../shell/use-draft.js';
import { layerOf, withLayer, type Scope } from './layer.js';
import { StyleTransfer } from './style-transfer.js';
import { ThemePanel } from './theme-panel.js';
import { ApplyTextTypes } from './text-types.js';
import { TranslatedTextsPanel } from './texts-panel.js';
import { AnimationPanel } from './animation-panel.js';
import { PhoneMenuPanel } from './phone-menu-panel.js';
import { LookPreview } from './look-preview.js';
import '../../room/room.css';
import './look.css';
import './look-layout.css';
import { Dropdown } from '../../ui/dropdown.js';
import { translate, useTexts, type TextKeyOf } from '../../i18n/texts.js';
import { Icon, type IconName } from '../controls/icons.js';
import { SectionOnly } from '../controls/section.js';
const t = (key: TextKeyOf<'editor-look'>, values?: Record<string, string | number>) => translate('editor-look', key, values);
import { readMemory, rememberPlace } from '../shell/editor-memory.js';
import { ConfirmDialog } from '../controls/confirm-dialog.js';

// The parts of a look, listed on the left (board LookDesktop). The first six are groups of the theme panel.
type Section = 'style' | 'colours' | 'fonts' | 'shapes' | 'marks' | 'timer' | 'map' | 'texts' | 'animations' | 'phoneMenu';
const SECTIONS: Record<Section, { name: TextKeyOf<'editor-look-nav'>; icon: IconName; groups?: string[] }> = {
  style: { name: 'style', icon: 'palette', groups: ['look:style'] }, colours: { name: 'colours', icon: 'droplet', groups: ['look:colours'] }, fonts: { name: 'fonts', icon: 'type', groups: ['look:text'] },
  shapes: { name: 'shapes', icon: 'shapes', groups: ['look:shapes'] }, marks: { name: 'marks', icon: 'triangle', groups: ['look:marks'] }, timer: { name: 'timer', icon: 'timer', groups: ['look:timer', 'look:sliders'] }, map: { name: 'map', icon: 'globe', groups: ['look:map'] },
  texts: { name: 'texts', icon: 'text', }, animations: { name: 'animations', icon: 'sparkles' }, phoneMenu: { name: 'phoneMenu', icon: 'smartphone' },
};
// How many things this layer changes in a part (board LookDesktop: “Colours 1”, “Texts 1”).
const PART_FIELDS: Partial<Record<Section, string[]>> = { fonts: ['font', 'headingFont', 'textScale', 'uppercaseHeadings', 'textTypes'], shapes: ['radius', 'background', 'backgroundMotion', 'tiles', 'gradients'],
  marks: ['markers', 'customMarks', 'markerShape', 'markerPlace', 'routeMarkers'], timer: ['timerStyle', 'timerTurn', 'timerColors', 'timerShowNumbers'], map: ['mapColors', 'mapGlow', 'mapStars'] };
function changesIn(section: Section, layer: Presentation): number {
  const theme = (layer.theme ?? {}) as Record<string, unknown>;
  if (section === 'colours') return Object.keys((theme['colors'] ?? {}) as object).length;
  if (section === 'texts') return Object.keys(layer.texts ?? {}).length;
  if (section === 'animations') return Object.keys(layer.animations ?? {}).length + (layer.nextScene && (layer.nextScene.use !== 'surprise' || Object.keys(layer.nextScene).length > 1) ? 1 : 0);
  return (PART_FIELDS[section] ?? []).filter(field => theme[field] !== undefined).length;
}
const short = (text: string) => text.length > 48 ? `${text.slice(0, 46)}…` : text;
const scopeValue = (scope: Scope) => scope.kind === 'game' ? 'game' : `${scope.nodeKey}|${scope.stageIndex}`;

/** The look of the game: style, every text and every animation, for the whole game or for a single scene. */
export function LookView({ d, selected, gameId }: { d: DraftState; selected: string[]; gameId: string }) {
  const definition = d.definition!;
  const editorLanguage = useLanguage();
  const [textLanguage, setTextLanguage] = useState<GameLanguage | ''>('');
  const [scope, setScope] = useState<Scope>(() => { const node = definition.nodes.find(entry => entry.key === selected[0]); return node && selected.length === 1 ? { kind: 'scene', nodeKey: node.key, stageIndex: 0 } : { kind: 'game' }; });
  // The part of Look & feel last open for this game (K2).
  const [section, setSectionState] = useState<Section>(() => { const saved = readMemory(gameId).lookSection; return saved === 'theme' ? 'style' : saved && saved in SECTIONS ? saved as Section : 'style'; });
  const n = useTexts('editor-look-nav');
  // On a phone (board LookPhone): a home with the preview and the parts as rows; a part opens on its own page with ‹ back.
  const phone = useMatches(PHONE); const [phonePage, setPhonePage] = useState(false);
  const partValue = (key: Section) => { const count = changesIn(key, layer);
    if (key === 'style') { const preset = layer.theme?.preset; return preset && THEME_PRESETS[preset] ? THEME_PRESETS[preset]!.name : layer.theme ? n('ownStyle') : n('standardValue'); }
    return count ? n('changedHere', { count }) : n('standardValue'); };
  const setSection = (next: Section) => { setSectionState(next); rememberPlace(gameId, { lookSection: next }); };
  const live: Scope = section === 'phoneMenu' || (scope.kind === 'scene' && !definition.nodes.some(node => node.key === scope.nodeKey)) ? { kind: 'game' } : scope;
  const game = layerOf(definition, { kind: 'game' }); const layer = layerOf(definition, live);
  const below: Presentation = live.kind === 'game' ? {} : game;
  const update = (patch: Partial<Presentation>, group: string) => d.change(withLayer(definition, live, { ...layer, ...patch }) as Definition, undefined, `look:${scopeValue(live)}:${group}`);
  // The look the preview shows: the game's, with this scene's changes on top.
  const look = buildLook({ ...mergePresentationTexts(game, live.kind === 'scene' ? layer : undefined), animations: { ...game.animations, ...(live.kind === 'scene' ? layer.animations : {}) }, themes: [game.theme, live.kind === 'scene' ? layer.theme : undefined].filter(Boolean) }, section === 'texts' && textLanguage ? textLanguage : editorLanguage);
  const style = useThemeStyle(look.theme);
  const changedScenes = definition.nodes.flatMap(node => node.stages.map((stage, index) => ({ node, index, stage }))).filter(entry => entry.stage['presentation']);
  // Scenes with their own look ignore the game's: they can follow it again, one at a time or all at once (one undo step).
  const [askReset, setAskReset] = useState(false);
  // The kind of text open in Fonts: the preview marks where it shows.
  const [textKind, setTextKind] = useState<TextType | null>(null);
  const followGame = (scenes: { nodeKey: string; stageIndex: number }[], notice: string) => {
    let next = definition; for (const scene of scenes) next = withLayer(next, { kind: 'scene', ...scene }, {});
    d.change(next as Definition, undefined, 'look:follow-game'); d.setNotice(notice);
  };
  const firstScene = definition.nodes.find(node => node.key === selected[0]) ?? definition.nodes.find(node => node.key === definition.startNodeKey) ?? definition.nodes[0];
  // The scene the preview shows (the pill under it picks another); with “This scene” it is the scene being styled.
  const [picked, setPicked] = useState<{ nodeKey: string; stageIndex: number }>();
  const shownScene = live.kind === 'scene' ? { nodeKey: live.nodeKey, stageIndex: live.stageIndex }
    : picked && definition.nodes.some(node => node.key === picked.nodeKey) ? picked : firstScene ? { nodeKey: firstScene.key, stageIndex: 0 } : undefined;
  const sceneName = (key: string) => { const node = definition.nodes.find(entry => entry.key === key); return node ? short(cardText(definition, node).title || node.key) : key; };
  const hasOwn = live.kind === 'scene' && Boolean(definition.nodes.find(node => node.key === live.nodeKey)?.stages[live.stageIndex]?.['presentation']);
  return <div className={`look-editor${phone ? (phonePage ? ' phone-part' : ' phone-home') : ''}`}>
    <nav className="look-nav" aria-label={n('parts')}>
      <p className="look-nav-head">{t('lookOf')}</p>
      <div className="look-scope" role="group" aria-label={n('scopeGroup')}>
        <button type="button" aria-pressed={live.kind === 'game'} onClick={() => setScope({ kind: 'game' })}>{n('wholeGame')}</button>
        <button type="button" aria-pressed={live.kind === 'scene'} disabled={section === 'phoneMenu' || !shownScene} onClick={() => { if (shownScene && live.kind !== 'scene') setScope({ kind: 'scene', ...shownScene }); }}>{n('thisScene')}</button>
      </div>
      <p className="look-nav-hint">{live.kind === 'scene' ? n('onlyHere') : changedScenes.length === 0 ? n('everyScene') : n(changedScenes.length === 1 ? 'everySceneExcept' : 'everySceneExceptMany', { count: changedScenes.length })}</p>
      <div className="look-parts" role="tablist" aria-orientation="vertical" aria-label={t('partOfLook')}>{(Object.keys(SECTIONS) as Section[]).map(key =>
        <button key={key} type="button" role="tab" data-guide={`look-${key}`} aria-selected={section === key} aria-description={changesIn(key, layer) > 0 ? n('changedHere', { count: changesIn(key, layer) }) : undefined} onClick={() => setSection(key)}><Icon name={SECTIONS[key].icon} size={16} />{n(SECTIONS[key].name)}
          {changesIn(key, layer) > 0 && <span className="look-part-count" aria-hidden="true" title={n('changedHere', { count: changesIn(key, layer) })}>{changesIn(key, layer)}</span>}</button>)}</div>
      {!d.readOnly && <button type="button" className="look-remove ui-press" disabled={!(live.kind === 'game' ? changedScenes.length > 0 : hasOwn)} onClick={() => { if (live.kind === 'game') setAskReset(true); else followGame([{ nodeKey: live.nodeKey, stageIndex: live.stageIndex }], n('removed')); }}>{n(live.kind === 'game' ? 'removeGame' : 'removeScene')}</button>}
      {askReset && <ConfirmDialog title={t('resetAllAsk')} text={t('resetAllText', { count: changedScenes.length })} confirm={t('resetAllConfirm')}
        onConfirm={() => { setAskReset(false); followGame(changedScenes.map(entry => ({ nodeKey: entry.node.key, stageIndex: entry.index })), t('resetDone')); }} onCancel={() => setAskReset(false)} />}
    </nav>
    <section className="look-preview-area" aria-label={t('previewLabel')}>
      <LookContext.Provider value={look}><LookPreview map={section === 'map'} markKind={section === 'fonts' ? textKind : null} definition={definition} scope={live} style={style} className={themeClass(look.theme)} shownScene={shownScene}
        sceneLabel={(nodeKey, index) => { const node = definition.nodes.find(entry => entry.key === nodeKey); return `${sceneName(nodeKey)}${node && node.stages.length > 1 ? ` · ${index + 1}` : ''}`; }}
        scenePicker={<Dropdown label={t('sceneShown')} className="look-scene-pick" value={shownScene ? `${shownScene.nodeKey}|${shownScene.stageIndex}` : ''}
          onChange={value => { const [nodeKey, index] = value.split('|') as [string, string]; const next = { nodeKey, stageIndex: Number(index) };
            setPicked(next); if (live.kind === 'scene') setScope({ kind: 'scene', ...next }); }}
          options={definition.nodes.flatMap(node => node.stages.map((stage, index) => ({ value: `${node.key}|${index}`,
            label: `${sceneName(node.key)}${node.stages.length > 1 ? t('partN', { number: index + 1 }) : ''}`, ...(stage['presentation'] ? { badge: t('ownLookTag') } : {}) })))} />}
        ownLook={d.readOnly ? undefined : { edit: (nodeKey, stageIndex) => setScope({ kind: 'scene', nodeKey, stageIndex }), follow: (nodeKey, stageIndex) => followGame([{ nodeKey, stageIndex }], t('resetOneDone')) }} /></LookContext.Provider>
      {d.notice && <p role="status" className="flow-notice">{d.notice}</p>}
    </section>
    {phone && !phonePage && <ul className="look-part-rows" aria-label={n('parts')}>{(Object.keys(SECTIONS) as Section[]).map(key => <li key={key}>
      <button type="button" data-guide={`look-${key}`} onClick={() => { setSection(key); setPhonePage(true); scrollTo(0, 0); }}><span className="look-part-icon" aria-hidden="true"><Icon name={SECTIONS[key].icon} size={16} /></span>
        <span className="look-part-name">{n(SECTIONS[key].name)}</span><span className="look-part-value">{partValue(key)}</span><Icon name="chevron-right" size={16} /></button></li>)}</ul>}
    <aside className="look-controls" aria-labelledby="look-heading">
      <div className="look-controls-head">{phone && <button type="button" className="look-back" aria-label={n('back')} title={n('back')} onClick={() => { setPhonePage(false); scrollTo(0, 0); }}><Icon name="chevron-left" size={20} /></button>}<h2 id="look-heading">{n(SECTIONS[section].name)}</h2><span>{live.kind === 'game' ? n('wholeGame') : sceneName(live.nodeKey)}</span></div>
      {section === 'phoneMenu' && <p className="hint">{n('gameOnly')}</p>}
      <fieldset className="view-lock" disabled={d.readOnly}>
      {SECTIONS[section].groups && <SectionOnly.Provider value={SECTIONS[section].groups!}><LookContext.Provider value={look}><ThemePanel onTextKind={setTextKind} theme={layer.theme} below={live.kind === 'game' ? [] : [game.theme]} title={definition.title} onChange={theme => update({ theme }, 'theme')}
        applyTypes={live.kind === 'game' && !d.readOnly ? <ApplyTextTypes definition={definition} apply={(next, notice) => { if (next !== definition) d.change(next, undefined, 'look:text-types'); d.setNotice(notice); }} /> : undefined} /></LookContext.Provider></SectionOnly.Provider>}
      {section === 'texts' && <TranslatedTextsPanel layer={layer} below={below} language={textLanguage} onLanguageChange={setTextLanguage} onChange={update} />}
      {section === 'animations' && <AnimationPanel animations={layer.animations} below={below.animations ?? {}} onChange={animations => update({ animations }, 'animations')}
        top={<NextScenePanel choice={layer.nextScene} game={live.kind === 'scene' ? game.nextScene ?? null : undefined} lookStyle={style} onChange={nextScene => { const { nextScene: _old, ...rest } = layer; d.change(withLayer(definition, live, nextScene ? { ...rest, nextScene } : rest) as Definition, undefined, `look:${scopeValue(live)}:nextScene`); }} />} />}
      {section === 'phoneMenu' && <PhoneMenuPanel icons={game.phoneMenuIcons} onChange={phoneMenuIcons => update({ phoneMenuIcons }, 'phoneMenuIcons')} />}
      </fieldset>
      {SECTIONS[section].groups && <p className="hint look-nothing">{n('nothingHere')}</p>}
      {live.kind === 'game' && section === 'style' && <StyleTransfer definition={definition} readOnly={d.readOnly} apply={next => d.change(next)} />}
    </aside>
  </div>;
}
