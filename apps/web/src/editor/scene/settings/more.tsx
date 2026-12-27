import { useEffect, useState } from 'react';
import { MAX_HOST_NOTES_LENGTH, MAX_SLIDE_IMAGES, MediaLibrarySchema, SceneMediaSchema, sceneMediaUrl, youtubeWatchUrl, type LibraryItem, type RoundGraphic, type SceneMedia, type YouTubeClip } from '@party/contracts';
import { translate, type TextKeyOf } from '../../../i18n/texts.js';
import { roomApi } from '../../../room/api.js';
import { ConfirmDialog } from '../../controls/confirm-dialog.js';
import { Icon } from '../../controls/icons.js';
import { Segmented } from '../../controls/segmented.js';
import { quizKind, stageLabel, uniqueKey, withQuizKind, type Stage } from '../../model.js';
import { ChipsFields, sceneChips } from '../fields/chips-fields.js';
import { MediaLibraryDialog, LibraryPreview } from '../fields/media-library.js';
import { MediaSettings } from '../fields/media-field.js';
import { SceneMusicFields } from '../fields/music-fields.js';
import { hasPhoneFields, PhoneFields, phoneTextKeys } from '../fields/phone-fields.js';
import { SlideImageSettings } from '../fields/slide-image-settings.js';
import { SceneTextSettings } from '../fields/text-boxes.js';
import { NextFields, nextSummary, ROUND_GRAPHIC_CHOICES, sceneName } from '../inspector.js';
import { ResultCardsField } from '../reveal-panel.js';
import { defaultSlideImagePlace, sceneSlideImages, setSlideImages } from '../slide-image-edits.js';
import { sceneTextBoxes } from '../text-edits.js';
import { LanguageRows } from '../translations-dialog.js';
import { gameLanguages } from '../translations.js';
import { GAME_LANGUAGE_NAMES } from '../../../i18n/game-language.js';
import { ChoiceRows, Field, SwitchLine, TextBox } from './atoms.js';
import type { SettingContext, SettingMaker } from './context.js';

const t = (key: TextKeyOf<'scene-calm'>, values?: Record<string, string | number>) => translate('scene-calm', key, values);
const p = (key: TextKeyOf<'scene-panel'>, values?: Record<string, string | number>) => translate('scene-panel', key, values);
const m = (key: TextKeyOf<'editor-media'>, values?: Record<string, string | number>) => translate('editor-media', key, values);

// ---------- the picture ----------
const graphicRound = (stage: Stage) => Boolean(stage['newRound']) && stage.kind === 'info' && (stage['newRound'] as { style?: string }).style !== 'own';
/** A scene that has a picture, video or song of its own; every other one only has pictures on its slide. */
export const hasOwnMedia = (stage: Stage) => ['collect', 'challenge', 'info'].includes(stage.kind) && !graphicRound(stage);
export const mediaOf = (stage: Stage) => ({ media: SceneMediaSchema.safeParse(stage['media']).data, clip: stage['youtube'] as YouTubeClip | undefined });
/** The library's name of the file a scene shows. */
export function useMediaName(id: string | undefined): string | undefined {
  const [names, setNames] = useState<Record<string, string>>({});
  useEffect(() => { if (!id) return; let current = true; void roomApi('/api/host/media').then(data => { const name = MediaLibrarySchema.parse(data).items.find(item => item.id === id)?.name; if (current && name) setNames({ [id]: name }); }).catch(() => undefined); return () => { current = false; }; }, [id]);
  return id ? names[id] : undefined;
}
const kindOf = (stage: Stage) => { const { media, clip } = mediaOf(stage); return clip ? 'YouTube' : media ? m(media.kind) : ''; };
/** Changes the scene's own media; both kinds go when nothing is given. */
const withMedia = (stage: Stage, source: { media?: SceneMedia; youtube?: YouTubeClip }): Stage => { const copy = { ...stage }; delete copy['media']; delete copy['youtube']; return { ...copy, ...source }; };
/** The library while it is open for this scene. */
export function SceneLibrary({ context }: { context: SettingContext }) {
  const { definition, stage, edit, media: library } = context; const { media, clip } = mediaOf(stage); const images = sceneSlideImages(stage); if (!library.open || context.readOnly) return null;
  const words = `${m('forGame', { game: definition.title })} · ${stageLabel(stage)}`; const set = (source: Parameters<typeof withMedia>[1]) => { edit(current => withMedia(current, source), 'media'); library.close(); };
  const onSlide = images.length < MAX_SLIDE_IMAGES ? (item: LibraryItem) => { const key = uniqueKey('picture', images.map(image => image.key)); edit(current => setSlideImages(current, [...sceneSlideImages(current), { key, id: item.id, ...defaultSlideImagePlace(images.length) }]), 'slide-images'); library.select(key); library.close(); } : undefined;
  return hasOwnMedia(stage) ? <MediaLibraryDialog current={media?.id} scene={{ media, clip, onMedia: next => set({ media: next }), onYouTube: next => set({ youtube: next }) }} onSlideImage={onSlide} editCurrent={library.editCurrent} context={words} onClose={library.close} start={library.start} into={library.into} />
    : <MediaLibraryDialog only="image" context={words} onPick={onSlide} onClose={library.close} into={library.into} />;
}
export function PictureBody({ context, slim = false }: { context: SettingContext; /** Only the picture itself with Change, Crop and Delete (the steps). */ slim?: boolean }) {
  const { stage, edit, media: library, readOnly } = context; const { media, clip } = mediaOf(stage); const [removing, setRemoving] = useState(false); const name = useMediaName(media?.id); const own = hasOwnMedia(stage); const images = sceneSlideImages(stage);
  const add = <button type="button" className="calm-main is-soft ui-press" aria-haspopup="dialog" disabled={readOnly || (!own && images.length >= MAX_SLIDE_IMAGES)} onClick={() => library.show(false)}><Icon name="plus" size={18} />{t(own && !media && !clip ? 'addMedia' : 'addPicture')}</button>;
  return <>{clip && <p className="calm-note"><a href={youtubeWatchUrl(clip.videoId, clip.startSeconds)} target="_blank" rel="noreferrer">{translate('youtube-clip', 'open')}</a> {translate('youtube-clip', 'where')}</p>}
    {media && <div className="calm-picture">{media.kind === 'image' ? <img src={sceneMediaUrl(media.id)} alt={media.alt ?? name ?? ''} /> : <LibraryPreview kind={media.kind} id={media.id} name={name ?? m(media.kind)} source={media} />}</div>}
    {(media || clip) && !readOnly && <div className="calm-picture-tools"><button type="button" className="ui-press" aria-haspopup="dialog" onClick={() => library.show(false)}>{t('change')}</button>
      {media && <button type="button" className="ui-press" aria-haspopup="dialog" onClick={() => library.show(true)}>{t(media.kind === 'image' ? 'crop' : 'trim')}</button>}
      <button type="button" className="is-danger ui-press" aria-label={m('removeFromScene')} onClick={() => setRemoving(true)}><Icon name="trash-2" size={17} />{t('delete')}</button></div>}
    {!media && !clip && add}
    {!slim && own && (media || clip) && <MediaSettings stage={stage} onChange={next => edit(() => next, 'media')} />}
    {!slim && !readOnly && <SlideImageSettings stage={stage} selected={library.selected} select={library.select} edit={edit} />}
    {removing && <ConfirmDialog title={m('removeSceneAsk')} text={m(media ? 'staysInLibrary' : 'removeSceneClip')} confirm={m('removeFromScene')} onConfirm={() => { setRemoving(false); edit(current => withMedia(current, {}), 'media'); }} onCancel={() => setRemoving(false)} />}</>;
}
/** On a cutscene the picture stands on the scene's own screen: a card, or a button to choose one. */
function PictureCard({ context }: { context: SettingContext }) {
  const { stage, media: library, readOnly, open } = context; const { media, clip } = mediaOf(stage); const name = useMediaName(media?.id);
  if (!media && !clip) return <Field group label={t('picture')}><button type="button" className="calm-add ui-press" aria-haspopup="dialog" aria-label={t('addMedia')} title={t('addMedia')} disabled={readOnly} onClick={() => library.show(false)}><Icon name="image" size={18} /></button>
    {sceneSlideImages(stage).length > 0 && <button type="button" className="calm-button ui-press" onClick={() => open('picture')}>{t('slidePictures', { count: sceneSlideImages(stage).length })}</button>}</Field>;
  return <Field group label={t(media?.kind === 'audio' ? 'song' : clip || media?.kind === 'video' ? 'video' : 'picture')}><div className="calm-card">
    {media?.kind === 'image' ? <img className="calm-card-picture" src={sceneMediaUrl(media.id)} alt="" /> : <span className="calm-card-picture is-symbol" aria-hidden="true"><Icon name={media?.kind === 'audio' ? 'music' : 'play'} size={24} /></span>}
    <span className="calm-card-text"><b>{name ?? kindOf(stage)}</b></span><button type="button" className="calm-card-change ui-press" onClick={() => open('picture')}>{t('change')}</button></div></Field>;
}
export const pictureSetting: SettingMaker = context => { const { stage, kind } = context; if (stage.kind === 'quizboard' || graphicRound(stage)) return null; const { media, clip } = mediaOf(stage); const count = (media || clip ? 1 : 0) + sceneSlideImages(stage).length;
  return { icon: 'image', name: t('picture'), value: count === 0 ? t('none') : count === 1 && media?.kind !== 'image' && (media || clip) ? kindOf(stage) : String(count), own: count > 0, body: <PictureBody context={context} />, ...(kind === 'info' ? { card: <PictureCard context={context} /> } : {}) }; };

// ---------- how it looks ----------
const LAYOUTS = [['tiles', 'shownTiles', 'layout-grid'], ['list', 'shownList', 'list-ordered'], ['true-false', 'shownTrueFalse', 'check']] as const;
export const looksSetting: SettingMaker = ({ stage, edit, readOnly, kind }) => {
  const b = (key: TextKeyOf<'editor-bar'>) => translate('editor-bar', key); const chips = sceneChips(stage); const hidden = Array.isArray(stage['hideChips']) ? stage['hideChips'].length : 0; const cards = kind === 'vote' || kind === 'upload' || kind === 'drawing';
  if (stage.kind === 'info') { const graphic = typeof stage['graphic'] === 'string' ? stage['graphic'] as RoundGraphic | 'beams' : null; const set = (value: RoundGraphic | 'beams' | null) => edit(current => { const next: Stage = { ...current }; if (value) next['graphic'] = value; else delete next['graphic']; return next; }, 'scene-graphic');
    return { icon: 'palette', name: t('looks'), value: graphic ? p(`roundGraphic_${graphic}`) : p('sceneGraphicSlide'), body: <><ChoiceRows label={p('sceneGraphic')} value={graphic ? 'graphic' : 'slide'} readOnly={readOnly} choices={[{ value: 'slide', label: p('sceneGraphicSlide'), icon: 'presentation', hint: p('sceneSlideHint') }, { value: 'graphic', label: p('roundGraphic'), icon: 'sparkles', hint: p('sceneGraphicHint') }]} onChange={value => set(value === 'graphic' ? 'beams' : null)} />
      {graphic && <Segmented tiles label={p('roundGraphicPick')} value={graphic} choices={ROUND_GRAPHIC_CHOICES.map(([value, icon]) => ({ value, icon, label: p(`roundGraphic_${value}`), hint: p(`roundGraphic_${value}Hint`) }))} onChange={set} />}</> }; }
  const shown = kind === 'quiz' ? quizKind(stage['input'] as Parameters<typeof quizKind>[0]) : null; const result = stage['resultCards'];
  return { icon: 'palette', name: t('looks'), value: shown ? b(LAYOUTS.find(entry => entry[0] === shown)![1]) : cards && result !== undefined ? translate('roundControls', result === 'manual' ? 'manual' : 'timed') : hidden ? t('chipsHidden', { count: hidden }) : t('standard'), body: <>
    {shown && <ChoiceRows titled label={b('shownAs')} value={shown} readOnly={readOnly} choices={LAYOUTS.map(([value, key, icon]) => ({ value, label: b(key), icon }))} onChange={next => edit(current => withQuizKind(current, next), 'quiz-kind')} />}
    {cards && <ResultCardsField stage={stage} edit={edit} readOnly={readOnly} />}
    {chips.length > 0 && <ChipsFields stage={stage} edit={edit} readOnly={readOnly} />}</> };
};

// ---------- music, phones, texts ----------
const MUSIC = { keep: 'playlist', play: 'ownSong', quiet: 'quieter', stop: 'silence' } as const;
export const musicSetting: SettingMaker = ({ definition, stage, edit, change }) => ({ icon: 'music', name: t('music'), value: t(MUSIC[(stage['music'] as { mode?: keyof typeof MUSIC } | undefined)?.mode ?? 'keep']), body: <SceneMusicFields stage={stage} definition={definition} onChange={next => edit(() => next, 'music')} onPlaylistChange={change} /> });
export const phonesSetting: SettingMaker = ({ definition, stage, edit, readOnly }) => {
  if (!['info', 'collect', 'challenge', 'vote'].includes(stage.kind)) return null; const graphic = graphicRound(stage); const now = stage['phoneShows'] === 'nothing' ? 'nothing' : stage['phoneShows'] === 'title' && !graphic ? 'title' : 'everything';
  const own = Boolean(stage['phone']) || phoneTextKeys(stage).some(key => (stage['presentation'] as { texts?: Record<string, string> } | undefined)?.texts?.[key]);
  return { icon: 'smartphone', name: t('onPhones'), value: now === 'everything' ? own ? t('ownWords') : p(graphic ? 'phonesGraphic' : 'phonesEverything') : p(now === 'title' ? 'phonesTitle' : graphic ? 'phonesEyes' : 'phonesNothing'), ...(own ? { own: true } : {}), body: <>
    <ChoiceRows label={p('phonesShow')} value={now} readOnly={readOnly} choices={graphic ? [{ value: 'everything', label: p('phonesGraphic'), icon: 'sparkles', hint: p('phonesGraphicHint') }, { value: 'nothing', label: p('phonesEyes'), icon: 'eye', hint: p('phonesEyesHint') }]
      : [{ value: 'everything', label: p('phonesEverything'), icon: 'smartphone', hint: p('phonesEverythingHint') }, { value: 'title', label: p('phonesTitle'), icon: 'type', hint: p('phonesTitleHint') }, { value: 'nothing', label: p('phonesNothing'), icon: 'monitor', hint: p('phonesNothingHint') }]}
      onChange={value => edit(current => { const next: Stage = { ...current }; if (value === 'everything') delete next['phoneShows']; else next['phoneShows'] = value; return next; }, 'phone-shows')} />
    {hasPhoneFields(stage) && <PhoneFields definition={definition} stage={stage} readOnly={readOnly} edit={edit} />}</> };
};
export const textsSetting: SettingMaker = ({ stage, edit, readOnly, texts }) => { const count = sceneTextBoxes(stage).length; return { icon: 'type', name: t('extraTexts'), value: count ? String(count) : t('none'), body: <SceneTextSettings stage={stage} selectedTarget={texts.target} onSelect={texts.select} edit={edit} readOnly={readOnly} /> }; };

// ---------- for the host ----------
export const notesSetting: SettingMaker = ({ stage, edit, readOnly }) => { const now = String(stage['hostNotes'] ?? ''); const i = (key: TextKeyOf<'editor-inspector'>) => translate('editor-inspector', key);
  return { icon: 'message-square-text', name: t('notes'), value: now || t('none'), body: <Field label={i('hostScript')}><TextBox value={now} tall max={MAX_HOST_NOTES_LENGTH} placeholder={i('hostNotesPlaceholder')} readOnly={readOnly} placeholders
    onChange={value => edit(current => { const next = { ...current }; if (value.length) next['hostNotes'] = value; else delete next['hostNotes']; return next; }, 'hostNotes')} /><small className="calm-note">{i('hostNotesHint')}</small></Field> }; };
export const languagesSetting: SettingMaker = ({ definition, change, readOnly }) => { const languages = gameLanguages(definition); return { icon: 'globe', name: t('languages'), value: languages.length ? languages.map(code => GAME_LANGUAGE_NAMES[code]).join(', ') : t('oneLanguage'), words: true, body: <LanguageRows definition={definition} onChange={change} readOnly={readOnly} /> }; };
function Next({ definition, node, change, toFlow, readOnly }: SettingContext) { const from = definition.edges.filter(edge => edge.to === node.key).map(edge => sceneName(definition, edge.from));
  return <>{from.length > 0 && <p className="calm-note">{translate('editor-bar', 'after')} {from.join(', ')}</p>}<fieldset className="view-lock" disabled={readOnly}><NextFields definition={definition} node={node} onChange={change} /></fieldset><button type="button" className="calm-button ui-press" onClick={toFlow}><Icon name="workflow" size={16} />{translate('editor-bar', 'showInFlow')}</button></>; }
export const nextSetting: SettingMaker = context => ({ icon: 'arrow-right', name: t('next'), value: nextSummary(context.definition, context.node).replace(/^→ /, ''), words: true, body: <Next {...context} /> });
export const partSetting: SettingMaker = ({ addPart }) => addPart ? { icon: 'plus', name: translate('editor-fields', 'addPart'), value: '', words: true, body: null, run: addPart } : null;
export const oldRoundSetting: SettingMaker = ({ stage, edit, readOnly }) => stage['newRound'] ? { icon: 'flag', name: p('startsRound'), value: t('on'), own: true, body: <SwitchLine label={p('startsRound')} hint={p('oldRoundHint')} on readOnly={readOnly} onChange={() => edit(current => { const next: Stage = { ...current }; delete next['newRound']; return next; }, 'new-round')} /> } : null;
