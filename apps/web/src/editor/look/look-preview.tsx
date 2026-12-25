import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { Icon } from '../controls/icons.js';
import { answerMark, type Moment, type TextType } from '@party/contracts';
import { play, useLook } from '../../presentation/look.js';
import type { Definition, Stage } from '../model.js';
import type { Scope } from './layer.js';
import { answerFit } from '../../room/answer-fit.js';
import { LookMapMoment, LookMoment } from './look-moments.js';
import { translate, type TextKeyOf } from '../../i18n/texts.js';
const tx = (key: TextKeyOf<'editor-look'>, values?: Record<string, string | number>) => translate('editor-look', key, values);
import { Mark } from '../../presentation/mark-icons.js';
import { ScenePreview } from '../scene/scene-preview.js';
import { TimerReadout } from '../../room/stage-timer.js';
import { PhoneFrame } from '../../ui/phone-devices.js';

type Moment_ = 'scene' | 'join' | 'lobby' | 'question' | 'saved' | 'before' | 'results' | 'scores';
const MOMENTS_SHOWN = { scene: 'vScene', join: 'vJoin', lobby: 'vLobby', question: 'vQuestion', saved: 'vSaved', before: 'vBefore', results: 'vResults', scores: 'vScores' } as const satisfies Record<Moment_, TextKeyOf<'editor-look'>>;
const PLAYS: Record<Moment_, { moment: Moment; list: boolean }> = { scene: { moment: 'sceneEnter', list: false }, join: { moment: 'sceneEnter', list: false }, lobby: { moment: 'lobbyJoin', list: false }, question: { moment: 'answersEnter', list: true }, saved: { moment: 'answerSaved', list: false }, before: { moment: 'answersEnter', list: false }, results: { moment: 'reveal', list: true }, scores: { moment: 'scoreboard', list: true } };

/** A question to show: the scene being styled, or else the first question in the game, or else an example. */
function sampleStage(definition: Definition, scope: Scope): { prompt: string; options: string[] } {
  const stages: Stage[] = scope.kind === 'scene' ? [definition.nodes.find(node => node.key === scope.nodeKey)?.stages[scope.stageIndex]].filter((stage): stage is Stage => Boolean(stage)) : [];
  const candidates = [...stages, ...definition.nodes.flatMap(node => node.stages)];
  for (const stage of candidates) {
    const input = stage['input'] as { options?: { label: string }[]; items?: { label: string }[] } | undefined;
    const options = (input?.options ?? input?.items ?? []).map(option => option.label).filter(Boolean);
    if (stage.prompt && options.length >= 2) return { prompt: stage.prompt, options: options.slice(0, 6) };
    if (stage === stages[0] && stage.prompt) return { prompt: stage.prompt, options: [tx('a1'), tx('a2'), tx('a3'), tx('a4')] };
  }
  return { prompt: tx('sample'), options: [tx('s1'), tx('s2'), tx('s3'), tx('s4')] };
}

// The Scene tab's canvas, nothing selectable: the scene looks exactly as it does there (the same layout rules).
const VIEW_ONLY_CANVAS = { readOnly: true, edit: () => {}, selectText: () => {}, selectedText: undefined, selectedImage: undefined, selectImage: () => {}, selectedAnswer: undefined, selectAnswer: () => {}, selectedMedia: false, selectMedia: () => {}, editMedia: () => {} };

/** The shared screen and a phone, drawn with the real room styles and the chosen look. */
export function LookPreview({ definition, scope, style, className, shownScene, ownLook, scenePicker, sceneLabel, markKind = null, map = false }: { definition: Definition;
  /** Look › Map is open: the scene moment shows a round of Where in the world? in this look (board LK). */ map?: boolean;
  /** Fonts: the kind of text whose card is open; the stage outlines that text, with a label (board LookDesktopFonts). */ markKind?: TextType | null; scope: Scope; style: CSSProperties; className: string; shownScene?: { nodeKey: string; stageIndex: number } | undefined; scenePicker?: ReactNode; sceneLabel?: (nodeKey: string, stageIndex: number) => string;
  ownLook?: { edit: (nodeKey: string, stageIndex: number) => void; follow: (nodeKey: string, stageIndex: number) => void } | undefined }) {
  // “This scene” first: the scene being styled (or the one selected in the editor, or the first), as it really looks.
  const look = useLook(); const t = look.text; const [shown, setShown] = useState<Moment_>('scene'); const [device, setDevice] = useState<'tv' | 'phone'>('tv');
  const sceneNode = definition.nodes.find(node => node.key === shownScene?.nodeKey) ?? definition.nodes.find(node => node.key === definition.startNodeKey) ?? definition.nodes[0];
  const sceneIndex = shownScene && sceneNode?.key === shownScene.nodeKey ? Math.min(shownScene.stageIndex, sceneNode.stages.length - 1) : 0;
  const tvRef = useRef<HTMLDivElement>(null); const phoneRef = useRef<HTMLDivElement>(null); const stageRef = useRef<HTMLDivElement>(null);
  const sample = sampleStage(definition, scope);
  // The Question moment: the scene shown when it is a question, else the game's first question, as the Scene tab draws it.
  const isQuestion = (stage: Stage | undefined) => (stage?.['input'] as { kind?: string } | undefined)?.kind === 'choice';
  const questionScene = sceneNode && isQuestion(sceneNode.stages[sceneIndex]) ? { node: sceneNode, index: sceneIndex }
    : definition.nodes.flatMap(node => node.stages.map((stage, index) => ({ node, index, stage }))).find(entry => isQuestion(entry.stage));
  const shownNode = shown === 'question' ? questionScene : sceneNode ? { node: sceneNode, index: sceneIndex } : undefined;
  const replay = (next: Moment_) => {
    setShown(next); const { moment, list } = PLAYS[next];
    requestAnimationFrame(() => { play(tvRef.current, look.animation(moment), { staggerChildren: list }); play(phoneRef.current, look.animation(next === 'question' ? 'answersEnter' : moment), { staggerChildren: list }); });
  };
  // One device at a time (board LookDesktop): the switch on top, the scene and the moments to look at along the bottom.
  const order: Moment_[] = ['question', 'lobby', 'before', 'results', 'scores', 'join', 'saved'];
  return <div className="look-preview" data-device={device}>
    <div className="look-tools">
      <div className="segmented look-device" role="group" aria-label={tx('deviceShown')}>
        <button type="button" aria-pressed={device === 'tv'} onClick={() => setDevice('tv')}><Icon name="monitor" size={15} />{tx('sharedScreen')}</button>
        <button type="button" aria-pressed={device === 'phone'} onClick={() => setDevice('phone')}><Icon name="phone" size={15} />{tx('phone')}</button></div>
      <button type="button" className="look-play ui-press" onClick={() => replay(shown)}><Icon name="play" size={12} className="bar-filled" />{tx('playAnimations')}</button>
    </div>
    {/* Styling the whole game while the scene shown has its own look: say why it does not change, and offer the way out. */}
    {shown === 'scene' && scope.kind === 'game' && sceneNode && Boolean(sceneNode.stages[sceneIndex]?.['presentation']) && <div className="own-look-banner" role="note">
      <p>{tx('sceneOwn')}</p>
      {ownLook && <div className="actions"><button type="button" className="small-button" onClick={() => ownLook.edit(sceneNode.key, sceneIndex)}>{tx('editSceneLook')}</button>
        <button type="button" className="small-button" onClick={() => ownLook.follow(sceneNode.key, sceneIndex)}>{tx('useGameLook')}</button></div>}
    </div>}
    <div ref={stageRef} className="look-stage" data-mark-kind={markKind ?? undefined}>
    {markKind && <KindLabel stage={stageRef} kind={markKind} key={`${markKind}:${device}:${shown}`} />}
    {map && shown === 'scene' ? <div ref={tvRef} className="look-devices"><LookMapMoment device={device} title={definition.title} className={className} style={style} /></div>
    : shown === 'scene' || (shown === 'question' && questionScene) ? <div ref={tvRef} className="look-scene">{shownNode ? <ScenePreview key={`${shownNode.node.key}:${shownNode.index}:${device}:${shown}`} definition={definition} node={shownNode.node} index={shownNode.index} device={device === 'tv' ? 'sharedScreen' : 'phone'}
      canvas={device === 'tv' ? VIEW_ONLY_CANVAS : undefined} /> : <p className="hint">{tx('sceneFallback')}</p>}</div>
    : shown !== 'join' && shown !== 'question' ? <div ref={device === 'tv' ? tvRef : phoneRef} className="look-devices">
      <LookMoment device={device} moment={shown} title={definition.title} prompt={sample.prompt} options={sample.options} className={className} style={style} /></div>
    // Joining (and a question when the game has none yet): the phone's join form and the lobby, drawn here.
    : <div className="look-devices">
      {device === 'tv' && <figure className="look-tv"><figcaption>{tx('sharedScreen')}</figcaption>
        <div className={`room room-display room-preview ${className}`} style={style}><div ref={tvRef} className="preview-body">
          {shown === 'join' ? <section className="lobby"><h2>{t('lobby.screenTitle')}</h2><p>{t('lobby.screenGo', { host: 'party.example' })}</p><p className="big-code">ABC-123</p></section>
            : <section className="stage-card"><h2>{sample.prompt}</h2><TimerReadout style={look.theme.timerStyle} remaining={15000} total={20000} showNumbers={look.theme.timerShowNumbers} clockwise={look.theme.timerTurn !== 'counterclockwise'} text={t} />
              <ol className="options-board" style={answerFit(sample.options)}>{sample.options.map((option, index) => { const mark = answerMark(look.theme, index, sample.options.length); return <li key={index}>{mark !== null && <span className="answer-mark"><Mark text={mark} /></span>}{option}</li>; })}</ol></section>}
        </div></div></figure>}
      {device === 'phone' && <PhoneFrame className="look-phone" caption={tx('phone')} pickerLabel={translate('editor-fields', 'phoneModel')}>
        <div className={`room room-player room-preview ${className}`} style={style}><div ref={phoneRef} className="preview-body">
          {shown === 'join' ? <section className="join-card"><p className="brand">party<span>.</span></p><h2>{t('join.title')}</h2><p className="room-game">{definition.title}</p>
            <label>{t('join.code')}<input className="code-input" readOnly value="ABC-123" /></label><label>{t('join.name')}<input readOnly value="Sam" /></label><button className="primary" type="button">{t('join.button')}</button></section>
            : <section className="stage-card"><h2>{sample.prompt}</h2><fieldset className="tiles" style={answerFit(sample.options)}><legend>{t('answer.legend')}</legend>
              {sample.options.map((option, index) => { const mark = answerMark(look.theme, index, sample.options.length); return <label key={index} className="tile">{mark !== null && <span className="answer-mark tile-mark" aria-hidden="true"><Mark text={mark} /></span>}{option}</label>; })}</fieldset></section>}
        </div></div></PhoneFrame>}
    </div>}
    </div>
    <div className="look-foot" role="group" aria-label={tx('showMoment')}>
      <span className={`look-scene-pill${shown === 'scene' ? ' on' : ''}`}>
        <button type="button" className="look-scene-name" aria-pressed={shown === 'scene'} title={tx('vScene')} onClick={() => replay('scene')}>
          <span className="visually-hidden">{tx('vScene')}: </span><b>{sceneNode ? definition.nodes.indexOf(sceneNode) + 1 : ''}</b><span>{sceneNode ? sceneLabel?.(sceneNode.key, sceneIndex) ?? sceneNode.key : ''}</span></button>
        {scenePicker}</span>
      <div className="segmented look-moments">{order.map(key => <button key={key} type="button" aria-pressed={shown === key} onClick={() => replay(key)}>{tx(MOMENTS_SHOWN[key])}</button>)}</div>
    </div>
  </div>;
}

/** Where each kind of text shows on the stage (scene-composition.css): slide texts of that size, and for small text the room's chips, labels and timers. */
export const KIND_SELECTORS: Record<TextType, string> = {
  heading: '.scene-text-heading:not(textarea)',
  body: '.scene-text-body:not(textarea)',
  small: '.scene-text-small:not(textarea), .q-screen-chip, .q-head-label, .q-head-time, .q-screen-answered .progress-line, .q-ring-face',
};
const KIND_NAMES = { heading: 'typeHeading', body: 'typeBody', small: 'typeSmall' } as const;

/** The label over the first text of the open kind; the outlines themselves are CSS (look.css, data-mark-kind). */
function KindLabel({ stage, kind }: { stage: RefObject<HTMLDivElement | null>; kind: TextType }) {
  const [place, setPlace] = useState<{ left: number; top: number } | null>(null);
  useEffect(() => {
    const box = stage.current; if (!box) return undefined;
    const measure = () => {
      const first = [...box.querySelectorAll<HTMLElement>(KIND_SELECTORS[kind])].find(element => element.getBoundingClientRect().width > 0);
      if (!first) { setPlace(null); return; }
      const outer = box.getBoundingClientRect(); const inner = first.getBoundingClientRect();
      setPlace({ left: Math.max(0, inner.left - outer.left - 4), top: Math.max(0, inner.top - outer.top - 26) });
    };
    measure();
    const observer = new ResizeObserver(measure); observer.observe(box);
    const later = window.setTimeout(measure, 400);
    return () => { observer.disconnect(); window.clearTimeout(later); };
  }, [stage, kind]);
  return place ? <span className="look-kind-mark" style={place} aria-hidden="true">{translate('editor-look', KIND_NAMES[kind])}</span> : null;
}
