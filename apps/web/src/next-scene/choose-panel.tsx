import { useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { BIG_NEXT_SCENES, defaultLook, NEXT_SCENES, NEXT_SCENE_SPEEDS, type NextSceneChoice, type NextSceneKey } from '@party/contracts';
import { Icon } from '../presentation/icons.js';
import { Dropdown } from '../ui/dropdown.js';
import { Segmented } from '../ui/segmented.js';
import { NextScenePicture } from './small-picture.js';
import { nextSceneAbout, nextSceneName, nextSceneText as t } from './words.js';
import './choose-panel.css';

/** The characters in the small pictures: there is no room, so there are no players yet. */
const SAMPLE = ['next-1', 'next-2', 'next-3', 'next-4'].map(id => ({ id, look: defaultLook(id) }));

/** A small picture to choose; it moves while someone points at it or tabs to it. */
function Tile({ name, on, role, onPick, lookStyle, tab }: { name: NextSceneKey | 'surprise'; on: boolean; role: 'radio' | 'checkbox'; onPick: () => void; lookStyle: CSSProperties | undefined; tab: boolean }) {
  const [moving, setMoving] = useState(false);
  return <button type="button" role={role} aria-checked={on} tabIndex={tab ? 0 : -1} className="ns-tile-choice" title={name === 'surprise' ? undefined : nextSceneAbout(name)} data-key={name}
    onClick={() => { setMoving(true); onPick(); }} onPointerEnter={() => setMoving(true)} onPointerLeave={() => setMoving(false)} onFocus={() => setMoving(true)} onBlur={() => setMoving(false)}>
    <span className="ns-tile-picture">{name === 'surprise' ? <Icon name="shuffle" size={44} /> : <NextScenePicture name={name} players={SAMPLE} moving={moving} lookStyle={lookStyle} />}</span>
    {on && <span className="ns-tile-tick" aria-hidden="true"><Icon name="check" size={15} /></span>}
    <span className="ns-tile-name">{name === 'surprise' ? t('surprise') : nextSceneName(name)}</span>
  </button>;
}
const Row = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => <div className="ns-choose-row"><span><b>{label}</b>{hint && <small>{hint}</small>}</span>{children}</div>;

/**
 * Look › Animations, at the top (page 66, board “How you choose”). `choice` left out: this layer made no choice, so a
 * game keeps its scene starts as before, and a scene follows the game (`game`: the game's choice, null when it made none).
 */
export function NextScenePanel({ choice, game, onChange, lookStyle }: { choice: NextSceneChoice | undefined; game?: NextSceneChoice | null | undefined; onChange: (choice: NextSceneChoice | undefined) => void; lookStyle?: CSSProperties | undefined }) {
  const scene = game !== undefined; const shown = choice ?? game ?? undefined; const chosen = shown?.from ?? NEXT_SCENES;
  const change = (next: Partial<NextSceneChoice>) => {
    const { use, from, fits, speed, newRound } = { ...(choice ?? game ?? { use: 'surprise' as const }), ...next };
    onChange({ use, ...(from && from.length < NEXT_SCENES.length ? { from } : {}), ...(fits === false ? { fits } : {}), ...(speed && speed !== 'normal' ? { speed } : {}), ...(newRound && newRound !== 'surprise' && !scene ? { newRound } : {}) });
  };
  const all = ['surprise', ...NEXT_SCENES] as const;
  const arrows = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]; if (!step) return;
    event.preventDefault(); const at = all.indexOf(((event.target as HTMLElement).dataset['key'] ?? 'surprise') as never); const next = all[(at + step + all.length) % all.length]!;
    event.currentTarget.querySelector<HTMLElement>(`[data-key="${next}"]`)?.focus(); if (choice) change({ use: next });
  };
  const leaveOut = (key: NextSceneKey) => { const next = NEXT_SCENES.filter(entry => entry === key ? !chosen.includes(key) : chosen.includes(entry)); if (next.length) change({ from: [...next] }); };
  return <div className="ns-choose">
    <section className="ns-choose-card" aria-labelledby="ns-choose-title">
      <h3 id="ns-choose-title">{t('title')}</h3>
      {!choice && <p className="ns-choose-note">{scene ? t('asGameHint') : t('asBeforeHint')}</p>}
      <div className={`ns-tiles${choice ? '' : ' is-following'}`} role="radiogroup" aria-labelledby="ns-choose-title" onKeyDown={arrows}>
        {all.map(key => <Tile key={key} name={key} role="radio" on={choice?.use === key} tab={key === (choice?.use ?? 'surprise')} onPick={() => change({ use: key })} lookStyle={lookStyle} />)}</div>
      {choice && <>
        <Row label={t('speed')}><Segmented full={false} value={choice.speed ?? 'normal'} onChange={speed => change({ speed })} options={NEXT_SCENE_SPEEDS.map(speed => ({ value: speed, label: t(`speed.${speed}`) }))} /></Row>
        {!scene && <Row label={t('newRound')} hint={t('newRoundHint')}><Dropdown label={t('newRound')} value={choice.newRound ?? 'surprise'} onChange={newRound => change({ newRound: newRound as NextSceneKey })}
          options={[{ value: 'surprise', label: t('surpriseBig') }, ...[...BIG_NEXT_SCENES, ...NEXT_SCENES.filter(key => !(BIG_NEXT_SCENES as readonly string[]).includes(key))].map(key => ({ value: key, label: nextSceneName(key) }))]} /></Row>}
        <button type="button" className="ui-button secondary compact ns-choose-back" onClick={() => onChange(undefined)}>{t(scene ? 'asGame' : 'asBefore')}</button></>}
    </section>
    {choice?.use === 'surprise' && <section className="ns-choose-card" aria-labelledby="ns-leave-title">
      <h3 id="ns-leave-title">{t('leaveOutTitle')}</h3>
      <div className="ns-tiles" role="group" aria-labelledby="ns-leave-title">{NEXT_SCENES.map(key => <Tile key={key} name={key} role="checkbox" on={chosen.includes(key)} tab onPick={() => leaveOut(key)} lookStyle={lookStyle} />)}</div>
      <Row label={t('fits')} hint={t('fitsHint')}><button type="button" role="switch" className="ui-switch ui-press" aria-checked={choice.fits !== false} aria-label={t('fits')} onClick={() => change({ fits: choice.fits === false ? undefined : false } as Partial<NextSceneChoice>)} /></Row>
      <Row label={t('inGame')}><span className="ns-choose-count" role="status">{t('inGameCount', { count: chosen.length, total: NEXT_SCENES.length })}</span></Row>
    </section>}
  </div>;
}
