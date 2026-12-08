import { useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Icon } from '../controls/icons.js';
import { answerMark, type Moment } from '@party/contracts';
import { play, useLook } from '../../presentation/look.js';
import type { Definition, Stage } from '../model.js';
import type { Scope } from './layer.js';
import { answerFit } from '../../room/answer-fit.js';
import { CorrectRoundAnswer, OwnRoundPoints, RoundResultsCard } from '../../room/results.js';
import { translate } from '../../i18n/texts.js';
import { LOOK_TEXTS } from './look.text.js';
const tx = (key: keyof typeof LOOK_TEXTS.en, values?: Record<string, string | number>) => translate(LOOK_TEXTS, key, values);
import { Mark } from '../../presentation/mark-icons.js';
import { ScenePreview } from '../scene/scene-preview.js';
import { TimerReadout } from '../../room/stage-timer.js';
import { PhoneFrame } from '../../ui/phone-devices.js';
import { FIELDS_TEXTS } from '../scene/fields.text.js';

type Moment_ = 'scene' | 'join' | 'lobby' | 'question' | 'saved' | 'results' | 'scores';
const MOMENTS_SHOWN = { scene: 'vScene', join: 'vJoin', lobby: 'vLobby', question: 'vQuestion', saved: 'vSaved', results: 'vResults', scores: 'vScores' } as const satisfies Record<Moment_, keyof typeof LOOK_TEXTS.en>;
const PLAYS: Record<Moment_, { moment: Moment; list: boolean }> = { scene: { moment: 'sceneEnter', list: false }, join: { moment: 'sceneEnter', list: false }, lobby: { moment: 'lobbyJoin', list: false }, question: { moment: 'answersEnter', list: true }, saved: { moment: 'answerSaved', list: false }, results: { moment: 'reveal', list: true }, scores: { moment: 'scoreboard', list: true } };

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

/** The shared screen and a phone, drawn with the real room styles and the chosen look. */
export function LookPreview({ definition, scope, style, className, selected, ownLook, scenePicker, sceneLabel }: { definition: Definition; scope: Scope; style: CSSProperties; className: string; selected?: string | undefined; scenePicker?: ReactNode; sceneLabel?: (nodeKey: string, stageIndex: number) => string;
  ownLook?: { edit: (nodeKey: string, stageIndex: number) => void; follow: (nodeKey: string, stageIndex: number) => void } | undefined }) {
  // “This scene” first: the scene being styled (or the one selected in the editor, or the first), as it really looks.
  const look = useLook(); const t = look.text; const [shown, setShown] = useState<Moment_>('scene'); const [device, setDevice] = useState<'tv' | 'phone'>('tv');
  const sceneNode = definition.nodes.find(node => node.key === (scope.kind === 'scene' ? scope.nodeKey : selected)) ?? definition.nodes.find(node => node.key === definition.startNodeKey) ?? definition.nodes[0];
  const sceneIndex = scope.kind === 'scene' && sceneNode?.key === scope.nodeKey ? scope.stageIndex : 0;
  const tvRef = useRef<HTMLDivElement>(null); const phoneRef = useRef<HTMLDivElement>(null);
  const sample = sampleStage(definition, scope);
  const replay = (next: Moment_) => {
    setShown(next); const { moment, list } = PLAYS[next];
    requestAnimationFrame(() => { play(tvRef.current, look.animation(moment), { staggerChildren: list }); play(phoneRef.current, look.animation(next === 'question' ? 'answersEnter' : moment), { staggerChildren: list }); });
  };
  const players = ['Sam', 'Noor', 'Alex', 'Kim'];
  // One device at a time (board LookDesktop): the switch on top, the scene and the moments to look at along the bottom.
  const order: Moment_[] = ['question', 'lobby', 'results', 'scores', 'join', 'saved'];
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
    <div className="look-stage">
    {shown === 'scene' ? <div ref={tvRef} className="look-scene">{sceneNode ? <ScenePreview key={`${sceneNode.key}:${sceneIndex}:${device}`} definition={definition} node={sceneNode} index={sceneIndex} device={device === 'tv' ? 'sharedScreen' : 'phone'} /> : <p className="hint">{tx('sceneFallback')}</p>}</div>
    : <div className="look-devices">
      {device === 'tv' && <figure className="look-tv"><figcaption>{tx('sharedScreen')}</figcaption>
        <div className={`room room-display room-preview ${className}`} style={style}><div ref={tvRef} className="preview-body">
          {shown === 'join' || shown === 'lobby' ? <section className="lobby"><h2>{t('lobby.screenTitle')}</h2><p>{t('lobby.screenGo', { host: 'party.example' })}</p><p className="big-code">ABC-123</p>
            {shown === 'lobby' && <ul className="players preview-players">{players.map(name => <li key={name}>{name}</li>)}</ul>}</section>
            : shown === 'scores' ? <section className="stage-card"><h2>{t('scores.title')}</h2><ol className="scoreboard plain-list">{players.map((name, index) => <li key={name}>{name} · {40 - index * 10}</li>)}</ol><p>{t('scores.note')}</p></section>
            : <section className="stage-card"><h2>{sample.prompt}</h2>
              {shown === 'question' || shown === 'saved' ? <><TimerReadout style={look.theme.timerStyle} remaining={15000} total={20000} showNumbers={look.theme.timerShowNumbers} clockwise={look.theme.timerTurn !== 'counterclockwise'} text={t} />
                <ol className="options-board" style={answerFit(sample.options)}>{sample.options.map((option, index) => { const mark = answerMark(look.theme, index, sample.options.length); return <li key={index}>{mark !== null && <span className="answer-mark"><Mark text={mark} /></span>}{option}</li>; })}</ol>
                <p className="progress-line">{t('progress.answered', { count: shown === 'saved' ? 3 : 2, total: 4 })}</p></>
                : <RoundResultsCard title={t('results.title')}>
                  <CorrectRoundAnswer>{t('results.correct', { answer: sample.options[0]! })}</CorrectRoundAnswer>
                  <h4>{t('results.points')}</h4>
                  <ul className="plain-list round-awards">{players.slice(0, 2).map(name => <li key={name}><span>{name}</span><strong>10</strong></li>)}</ul>
                </RoundResultsCard>}
            </section>}
        </div></div></figure>}
      {device === 'phone' && <PhoneFrame className="look-phone" caption={tx('phone')} pickerLabel={translate(FIELDS_TEXTS, 'phoneModel')}>
        <div className={`room room-player room-preview ${className}`} style={style}><div ref={phoneRef} className="preview-body">
          {shown === 'join' ? <section className="join-card"><p className="brand">party<span>.</span></p><h2>{t('join.title')}</h2><p className="room-game">{definition.title}</p>
            <label>{t('join.code')}<input className="code-input" readOnly value="ABC-123" /></label><label>{t('join.name')}<input readOnly value="Sam" /></label><button className="primary" type="button">{t('join.button')}</button></section>
            : shown === 'lobby' ? <section className="lobby"><h2>{t('lobby.playerTitle', { name: 'Sam' })}</h2><p>{t('lobby.playerText')}</p></section>
            : <section className="stage-card"><h2>{sample.prompt}</h2>
              {shown === 'question' ? <><TimerReadout style={look.theme.timerStyle} remaining={15000} total={20000} showNumbers={look.theme.timerShowNumbers} clockwise={look.theme.timerTurn !== 'counterclockwise'} text={t} /><fieldset className="tiles" style={answerFit(sample.options)}><legend>{t('answer.legend')}</legend>
                {sample.options.map((option, index) => { const mark = answerMark(look.theme, index, sample.options.length); return <label key={index} className="tile">{mark !== null && <span className="answer-mark tile-mark" aria-hidden="true"><Mark text={mark} /></span>}{option}</label>; })}</fieldset>
                <button className="primary" type="button">{t('answer.submit')}</button></>
                : shown === 'saved' ? <p className="answer-in">{t('answer.saved')}</p>
                : shown === 'results' ? <RoundResultsCard title={t('results.title')}>
                  <OwnRoundPoints points="10" message={t('results.earned', { points: 10 })} />
                </RoundResultsCard>
                : <><h3>{t('scores.title')}</h3><p>{t('wait.screen')}</p></>}
            </section>}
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
