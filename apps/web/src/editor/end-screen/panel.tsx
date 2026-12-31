import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { AWARD_SECONDS, sceneMediaUrl } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { StepperRow } from '../../ui/stepper-row.js';
import { Icon, type IconName } from '../controls/icons.js';
import type { Definition } from '../model.js';
import { MediaLibraryDialog } from '../scene/fields/media-field.js';
import { ChoiceRows, Field, SwitchLine, TextBox } from '../scene/settings/atoms.js';
import '../scene/settings/calm.css';
import { AwardList } from './awards.js';
import type { EndScreenEdits } from './edits.js';

type Page = 'awards' | 'picture' | 'music';

/** The end screen's settings beside its picture, laid out like a scene's (settings/calm-panel.tsx): the title, and a line per setting. */
export function EndScreenPanel({ definition, edits, readOnly, problems, onSounds }: { definition: Definition; edits: EndScreenEdits; readOnly: boolean; problems: readonly string[]; /** The drumroll before it and the winner's fanfare are in Music & sounds. */ onSounds: () => void }) {
  const e = useTexts('end-screen'); const t = useTexts('editor-settings'); const calm = useTexts('scene-calm');
  const { finale, setLook, awards, auto, seconds, setPace, music } = edits;
  const [page, setPage] = useState<Page | null>(null); const [choosing, setChoosing] = useState<'image' | 'audio' | null>(null); const panel = useRef<HTMLDivElement>(null); const last = useRef(page);
  // The focus follows into a setting and back to its line.
  useEffect(() => { if (last.current === page) return; const from = last.current; last.current = page; panel.current?.querySelector<HTMLElement>(page ? '.calm-back' : `[data-setting="${from}"]`)?.focus({ preventScroll: true }); }, [page]);
  const keys = (event: KeyboardEvent) => { if (event.key !== 'Escape' || event.defaultPrevented || !page || (event.target as HTMLElement).closest('dialog, [role=dialog], [role=listbox]')) return; event.preventDefault(); setPage(null); };
  const MUSIC = { keep: e('musicKeep'), quiet: e('musicQuiet'), stop: e('musicStop'), own: e('musicOwn') };
  const names: Record<Page, string> = { awards: e('awards'), picture: e('picture'), music: e('music') };
  const line = (key: string, icon: IconName, name: string, value: string, run: () => void, opens = true) => <button key={key} type="button" className="calm-line ui-press" data-setting={key} onClick={run}>
    <Icon name={icon} size={18} /><span className="calm-line-name">{name}</span><span className="calm-line-value">{value}</span><Icon name={opens ? 'chevron-right' : 'arrow-right'} size={15} /></button>;
  const pages: Record<Page, () => ReactNode> = {
    awards: () => <><AwardList definition={definition} edits={edits} />
      {awards.length > 1 && <><SwitchLine label={t('awardsAuto')} hint={t('awardsAutoHint')} on={auto} readOnly={readOnly} onChange={on => setPace({ auto: on })} />
        {auto && <StepperRow label={t('awardSeconds')} value={seconds} min={AWARD_SECONDS.min} max={AWARD_SECONDS.max} unit="s" disabled={readOnly} onChange={next => setPace({ seconds: next })} />}</>}</>,
    picture: () => <><p className="end-panel-hint">{e('pictureHint')}</p>
      {finale?.picture && <img className="end-panel-picture" src={sceneMediaUrl(finale.picture.id)} alt={e('picture')} />}
      <div className="end-panel-buttons"><button type="button" className="small-button" onClick={() => setChoosing('image')}>{e(finale?.picture ? 'changePicture' : 'choosePicture')}</button>
        {finale?.picture && <button type="button" className="small-button" onClick={() => setLook({ picture: undefined })}>{e('removePicture')}</button>}</div></>,
    music: () => <><ChoiceRows label={e('music')} value={music} readOnly={readOnly} choices={(['keep', 'quiet', 'stop', 'own'] as const).map(value => ({ value, label: MUSIC[value] }))}
        onChange={value => { if (value === 'own') setChoosing('audio'); else setLook({ music: value === 'keep' ? undefined : value }); }} />
      {music === 'own' && <div className="end-panel-buttons"><button type="button" className="small-button" onClick={() => setChoosing('audio')}>{e('changeSong')}</button></div>}
      <SwitchLine label={e('dip')} on={finale?.dip !== false} readOnly={readOnly} onChange={on => setLook({ dip: on ? undefined : false })} /></>,
  };
  return <div ref={panel} className="calm calm-panel end-panel" onKeyDown={keys} data-screen={page ? 'setting' : 'scene'}>
    {page ? <header className="calm-head is-page"><button type="button" className="calm-back ui-press" aria-label={calm('back')} title={calm('back')} onClick={() => setPage(null)}><Icon name="chevron-left" size={18} /></button><h2 id="scene-props-heading">{names[page]}</h2></header>
      : <header className="calm-head"><span className="calm-kind" aria-hidden="true"><Icon name="trophy" size={19} /></span><h2 id="scene-props-heading">{e('heading')}</h2></header>}
    <div key={page ?? 'scene'} className="calm-screen">
      {problems.map((text, at) => <p key={at} className="calm-problem" role="alert"><Icon name="triangle-alert" size={16} /><span>{text}</span></p>)}
      {page ? <fieldset className="calm-body" disabled={readOnly}>{pages[page]()}</fieldset> : <>
        <Field label={e('title')}><TextBox value={finale?.title ?? ''} max={80} readOnly={readOnly} placeholder={e('titlePlaceholder', { title: definition.title })} onChange={value => setLook({ title: value.replace(/\n/g, ' ').trimStart() || undefined })} /></Field>
        <div className="calm-list">
          {line('awards', 'medal', names.awards, awards.length ? t('awardCount', { count: awards.length }) : t('none'), () => setPage('awards'))}
          {line('picture', 'image', names.picture, finale?.picture ? e('pictureOwn') : t('none'), () => setPage('picture'))}
          {line('music', 'music', names.music, MUSIC[music], () => setPage('music'))}
          {line('sounds', 'drum', e('sounds'), '', onSounds, false)}
        </div>
        <SwitchLine label={e('confetti')} on={finale?.confetti !== false} readOnly={readOnly} onChange={on => setLook({ confetti: on ? undefined : false })} />
        <p className="end-panel-hint">{e('alwaysLast')}</p>
      </>}
    </div>
    {choosing && !readOnly && <MediaLibraryDialog only={choosing} current={choosing === 'image' ? finale?.picture?.id : finale?.music && typeof finale.music === 'object' ? finale.music.id : undefined} title={e(choosing === 'image' ? 'choosePicture' : 'chooseSong')}
      onPick={item => { setLook(choosing === 'image' ? { picture: { id: item.id, kind: 'image' } } : { music: { id: item.id, kind: 'audio' } }); setChoosing(null); }} onClose={() => setChoosing(null)} />}
  </div>;
}
