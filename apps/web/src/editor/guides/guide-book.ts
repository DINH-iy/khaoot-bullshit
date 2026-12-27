import type { IconName } from '../../presentation/icons.js';
import type { TextKeyOf } from '../../i18n/texts.js';

/**
 * The Guides (board page 38): the in-app manual, as chapters of topics, each a few numbered steps. The words are in
 * i18n/texts.json, group `guides`: a chapter's title is its id and its line under it `<id>Sub`; a topic's title is
 * its id and its steps `<id>1`, `<id>2`… Keep them to what docs/guides/using-the-app.md says is built.
 *
 * A step with `show` has *Show me*: the targets lead to the place, the last one is what gets the highlight. Each is
 * a `data-guide` name, or a CSS selector when it starts with `[` or `.`; `a || b` is a, or else b. Show me clicks the deepest target that is
 * on screen until the last one is (so a closed menu is opened, an editor or a tab chosen), then rings that one.
 */
export type GuidePicName = 'playlist' | 'cards' | 'mixer' | 'moment' | 'library' | 'flow' | 'next' | 'phone' | 'scene' | 'answers' | 'look' | 'settings' | 'publish' | 'room';
export type GuideKey = TextKeyOf<'guides'>;
/**
 * `scene`: Show me first picks a scene of that kind when the selected one is not (a cutscene has no Points tab).
 * `desk`: only a laptop has it (Search), so a phone shows no Show me there.
 */
export interface GuideStep { show?: readonly string[]; pic?: GuidePicName; scene?: 'collect' | 'route'; desk?: true }
export interface GuideTopic { id: string; who: 'authors' | 'hosts' | 'players'; icon: IconName; steps: GuideStep[]; related?: string[] }
export interface GuideChapter { id: string; pic: GuidePicName; icon: IconName; topics: GuideTopic[] }

// The places, as paths of targets.
const menu = (row: string) => ['menu', `menu-${row}`] as const;
const view = (name: 'flow' | 'scene' | 'look') => [`view-${name}`] as const;
// A setting of the scene: its line in the panel, or in More, which has the rest (canvas page 73). Back first from another setting.
const screenOf = (name: 'setting' | 'more') => `.scene-props .calm-panel[data-screen="${name}"] .calm-back`;
const sceneSetting = (key: string) => [...view('scene'), screenOf('setting'), screenOf('more'), '.scene-props .calm-more', `.scene-props [data-setting="${key}"]`] as const;
const settingsPart = (part: string) => [...menu('settings'), `[role="tab"][data-part="${part}"]`] as const;
// On a phone a part is a page of its own: its ‹ back leads to the parts' rows.
const lookPart = (part: string) => [...view('look'), '.look-back', `look-${part}`] as const;
const musicTab = sceneSetting('music');
const musicPage = menu('music');
const flowAdd = [...view('flow'), 'flow-add'] as const;
const upload = [...menu('media'), '.media-foot-upload, .media-drop-upload'] as const;
const step = (show?: readonly string[], pic?: GuidePicName, scene?: GuideStep['scene']): GuideStep => ({ ...(show ? { show } : {}), ...(pic ? { pic } : {}), ...(scene ? { scene } : {}) });
const plain = (count: number) => Array.from({ length: count }, () => step());

export const GUIDES: GuideChapter[] = [
  { id: 'start', pic: 'scene', icon: 'lightbulb', topics: [
    { id: 'tour', who: 'authors', icon: 'map-pin', related: ['firstGame', 'saving'], steps: [step(['menu']), step(view('flow'), 'flow'), step(view('scene'), 'scene'), step(view('look')), { show: ['search'], desk: true }, step(['rehearse'], 'publish')] },
    { id: 'firstGame', who: 'authors', icon: 'sparkles', related: ['question', 'rehearsing', 'publishing'], steps: [step(view('flow')), step(flowAdd), step(view('scene')), step(), step(undefined, 'answers'), step(['rehearse']), step(['publish'])] },
    { id: 'saving', who: 'authors', icon: 'history', related: ['tour'], steps: [step(), step(['undo']), step(), step(menu('versions')), step()] },
  ] },
  { id: 'scenes', pic: 'answers', icon: 'quiz', topics: [
    { id: 'question', who: 'authors', icon: 'quiz', related: ['picture', 'steps', 'placeholders'], steps: [step([...view('scene'), '.scene-list, .scene-switch-name']), step(undefined, 'scene'), step(undefined, 'answers'), step(sceneSetting('more')), step(sceneSetting('points'), undefined, 'collect'), step(sceneSetting('time'), undefined, 'collect'), step()] },
    { id: 'picture', who: 'authors', icon: 'image', related: ['library', 'youtube'], steps: [step(view('scene')), step(sceneSetting('picture')), step(), step(), step()] },
    { id: 'steps', who: 'authors', icon: 'layers', related: ['question'], steps: [step(view('scene')), step([...view('scene'), '.scene-line'], undefined, 'collect'), step(), step(), step(), step()] },
    { id: 'placeholders', who: 'authors', icon: 'braces', related: ['question'], steps: [step(), step(), step(), step(), step(settingsPart('fields'))] },
    { id: 'notes', who: 'authors', icon: 'file-text', related: ['translate'], steps: [step(sceneSetting('notes')), step(), step(), step()] },
    { id: 'placesPack', who: 'authors', icon: 'globe', related: ['question'], steps: plain(4) },
  ] },
  { id: 'flowMap', pic: 'flow', icon: 'flow', topics: [
    { id: 'addConnect', who: 'authors', icon: 'workflow', related: ['routes', 'tidy'], steps: [step(view('flow')), step(flowAdd), step(undefined, 'flow'), step(), step()] },
    { id: 'routes', who: 'authors', icon: 'route', related: ['addConnect', 'teams'], steps: [step(flowAdd), step(undefined, 'flow'), step(), step(sceneSetting('decides'), undefined, 'route')] },
    { id: 'tidy', who: 'authors', icon: 'layout-grid', related: ['addConnect'], steps: plain(4) },
    { id: 'teams', who: 'authors', icon: 'users', related: ['routes'], steps: [step(flowAdd), step(), step(), step()] },
  ] },
  { id: 'lookFeel', pic: 'look', icon: 'palette', topics: [
    { id: 'style', who: 'authors', icon: 'palette', related: ['colours', 'fonts', 'sceneLook'], steps: [step(view('look')), step(lookPart('style')), step(), step()] },
    { id: 'colours', who: 'authors', icon: 'droplet', related: ['style'], steps: [step(lookPart('colours'), 'look'), step(), step(), step()] },
    { id: 'fonts', who: 'authors', icon: 'type', related: ['style'], steps: [step(lookPart('fonts')), step(), step(), step()] },
    { id: 'sceneLook', who: 'authors', icon: 'shapes', related: ['style'], steps: [step(view('look')), step([...view('look'), '.look-scope']), step(), step()] },
  ] },
  { id: 'gameSettings', pic: 'settings', icon: 'sliders-horizontal', topics: [
    { id: 'settingsOpen', who: 'authors', icon: 'sliders-horizontal', related: ['endScreen', 'translate'], steps: [step(menu('settings'), 'settings'), step(), step(settingsPart('room')), step()] },
    { id: 'endScreen', who: 'authors', icon: 'trophy', related: ['settingsOpen'], steps: [step(settingsPart('awards')), step(), step(), step()] },
    { id: 'translate', who: 'authors', icon: 'globe', related: ['notes'], steps: [step(settingsPart('general')), step(), step(), step()] },
  ] },
  { id: 'music', pic: 'cards', icon: 'music', topics: [
    { id: 'playlist', who: 'authors', icon: 'music', related: ['ownSong', 'ownMusic', 'sets'], steps: [step(musicPage), step([...musicPage, 'playlist-add'], 'playlist'), step(), step(), step(), step([...musicPage, 'playlist-switches'])] },
    { id: 'ownSong', who: 'authors', icon: 'music', related: ['moments', 'mixer', 'sets'], steps: [step(view('scene')), step(musicTab), step([...musicTab, 'music-own'], 'cards'), step([...musicTab, 'music-change']), step(), step([...musicTab, 'music-listen'])] },
    { id: 'quieter', who: 'authors', icon: 'volume-x', related: ['ownSong', 'mixer'], steps: [step(view('scene')), step(musicTab), step([...musicTab, 'music-quiet']), step([...musicTab, 'music-stop']), step([...musicTab, 'music-keep'])] },
    { id: 'moments', who: 'authors', icon: 'bell', related: ['mixer', 'sets'], steps: [step(musicPage), step([...musicPage, 'mp-tab-moments', 'moment-sounds'], 'moment'), step(), step(), step([...musicTab, 'music-moments']), step()] },
    { id: 'mixer', who: 'authors', icon: 'sliders-vertical', related: ['ownSong', 'moments'], steps: [step([...musicTab, 'music-mixer'], 'mixer'), step(), step(), step(), step(), step()] },
    { id: 'sets', who: 'authors', icon: 'folder', related: ['ownSong', 'library'], steps: [step(menu('media')), step([...musicPage, 'mp-tab-sets', 'sound-sets']), step(), step()] },
    { id: 'ownMusic', who: 'authors', icon: 'upload', related: ['playlist', 'library'], steps: [step(menu('media')), step(upload), step(), step(), step()] },
  ] },
  { id: 'media', pic: 'library', icon: 'image', topics: [
    { id: 'library', who: 'authors', icon: 'image', related: ['picture', 'ownMusic', 'sets'], steps: [step(menu('media'), 'library'), step(upload), step(), step()] },
    { id: 'youtube', who: 'authors', icon: 'clapperboard', related: ['picture'], steps: [step(sceneSetting('picture')), step(), step(), step()] },
  ] },
  { id: 'rehearsePublish', pic: 'publish', icon: 'play', topics: [
    { id: 'rehearsing', who: 'authors', icon: 'play', related: ['publishing'], steps: [step(['rehearse'], 'publish'), step(), step(), step(), step()] },
    { id: 'publishing', who: 'authors', icon: 'upload', related: ['rehearsing', 'openRoom'], steps: [step(['.bar-problems-button || .bar-dock-problems || .bar-state']), step(['publish']), step(), step()] },
  ] },
  { id: 'hosting', pic: 'room', icon: 'tv', topics: [
    { id: 'openRoom', who: 'hosts', icon: 'tv', related: ['runGame', 'join'], steps: [step(), step(), step(undefined, 'room'), step()] },
    { id: 'runGame', who: 'hosts', icon: 'skip-forward', related: ['openRoom', 'hostMusic'], steps: [step(undefined, 'next'), step(), step(), step(), step()] },
    { id: 'hostMusic', who: 'hosts', icon: 'music', related: ['playlist', 'mixer'], steps: plain(5) },
    { id: 'dropped', who: 'hosts', icon: 'wifi', related: ['join'], steps: plain(4) },
    { id: 'showOff', who: 'hosts', icon: 'presentation', related: ['runGame', 'gallery', 'caption'], steps: plain(5) },
    { id: 'gallery', who: 'hosts', icon: 'gallery-horizontal-end', related: ['showOff'], steps: plain(4) },
  ] },
  { id: 'phones', pic: 'phone', icon: 'smartphone', topics: [
    { id: 'join', who: 'players', icon: 'log-in', related: ['answer'], steps: plain(3) },
    { id: 'answer', who: 'players', icon: 'quiz', related: ['join', 'dock'], steps: [step(), step(undefined, 'phone'), step(), step()] },
    { id: 'dock', who: 'players', icon: 'menu', related: ['sideGames'], steps: plain(4) },
    { id: 'sideGames', who: 'players', icon: 'gamepad-2', related: ['dock'], steps: plain(4) },
    { id: 'caption', who: 'players', icon: 'pencil-line', related: ['answer', 'showOff'], steps: plain(4) },
  ] },
];

export const TOPICS = new Map(GUIDES.flatMap(chapter => chapter.topics.map(topic => [topic.id, { topic, chapter }] as const)));
/** The words of a chapter, a topic or a step, as keys of the `guides` group. */
export const subKey = (chapter: GuideChapter) => `${chapter.id}Sub` as GuideKey;
export const stepKey = (topic: GuideTopic, index: number) => `${topic.id}${index + 1}` as GuideKey;
export const titleKey = (id: string) => id as GuideKey;
