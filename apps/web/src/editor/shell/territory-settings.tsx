import { useEffect, useMemo, useState } from 'react';
import { countryName, TERRITORY_MAPS, TERRITORY_POINTS, TERRITORY_SECONDS, territoryMap, type OwnBattleQuestion, type TerritorySettings, type TerritoryView } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { useLanguage } from '../../i18n/language.js';
import { asGameLanguage } from '../../i18n/game-language.js';
import { Icon } from '../controls/icons.js';
import { Dropdown } from '../../ui/dropdown.js';
import { StepperRow } from '../../ui/stepper-row.js';
import { roomApi } from '../../room/api.js';
import { playsInTeams, type Definition } from '../model.js';
import { MAP_KEYS, formatAmount } from '../../territory/territory-words.js';
import { translate } from '../../i18n/texts.js';
import { TerritoryCard } from '../../territory/territory-card.js';
import { territorySample } from '../scene/steps/step-sample.js';
import './territory-settings.css';

type Change = (next: Definition, group?: string) => void;
const STEP = 'territory';

/** Every team round with Territory's step (on) or without it (off): “every team round gets a Territory step after its reveal”. */
function withSteps(definition: Definition, on: boolean): Definition {
  return { ...definition, nodes: definition.nodes.map(node => ({ ...node, stages: node.stages.map(stage => {
    const after = { ...(stage['after'] as Record<string, unknown> | undefined) };
    if (on) { if (!playsInTeams(definition, node.key, stage) || stage.kind === 'teams' || after[STEP]) return stage; after[STEP] = true; return { ...stage, after }; }
    if (!after[STEP]) return stage;
    delete after[STEP]; const next = { ...stage }; if (Object.keys(after).length) next['after'] = after; else delete next['after']; return next;
  }) })) };
}

/**
 * Game settings › Teams › Territory (page 46, board 11). Turned on, every team round gets a Territory step after its
 * reveal (the author can take it out of a scene like any other step). Only what differs from the standard is stored.
 */
export function TerritorySettingsPart({ definition, onChange }: { definition: Definition; onChange: Change }) {
  const t = useTexts('territory-settings'); const words = useTexts('territory');
  const settings = definition['territory'] as TerritorySettings | undefined;
  const [questions, setQuestions] = useState(false);
  const set = (change: Partial<Record<keyof TerritorySettings, unknown>>) => {
    const next = { ...settings, ...change } as Record<string, unknown>;
    for (const key of Object.keys(next)) if (next[key] === undefined) delete next[key];
    onChange({ ...definition, territory: next }, 'territory');
  };
  const toggle = (on: boolean) => {
    const next = withSteps(definition, on);
    if (on) onChange({ ...next, territory: { map: 'europe', ready: true } }, 'territory');
    else { const copy = { ...next }; delete copy['territory']; onChange(copy, 'territory'); }
  };
  const segmented = (label: string, line: string | null, value: string, options: [string, string][], change: (value: string) => void, id: string) =>
    <div className="terr-set-row"><span className="terr-set-words" id={id}><span>{label}</span>{line && <small>{line}</small>}</span>
      <div className="segmented" role="radiogroup" aria-labelledby={id}>{options.map(([key, name]) => <button key={key} type="button" role="radio" aria-checked={value === key} onClick={() => change(key)}>{name}</button>)}</div></div>;
  const sample: TerritoryView | null = useMemo(() => settings ? territorySample({}, settings.map) : null, [settings]);
  return <div className="terr-set">
    <div className="terr-set-row terr-set-main"><span className="terr-set-words" id="terr-set-on"><span>{t('title')} <span className="terr-set-new">{t('new')}</span></span><small>{t('line')}</small></span>
      <button type="button" role="switch" className="ui-switch ui-press" aria-checked={Boolean(settings)} aria-labelledby="terr-set-on" onClick={() => toggle(!settings)} /></div>
    {settings && sample && <>
      <div className="terr-set-top">
        <div className="terr-set-preview" aria-hidden="true" inert><div className="terr-set-scale"><TerritoryCard state={SAMPLE_STATE} stage={SAMPLE_STAGE} view={sample} screen remaining={20_000} disabled send={() => {}} /></div></div>
        <div className="terr-set-pick">
          <label>{t('map')}<Dropdown value={settings.map} onChange={map => set({ map })} options={TERRITORY_MAPS.map(map => ({ value: map, label: words(MAP_KEYS[map]) }))} /></label>
          <label>{t('start')}<Dropdown value={settings.start ?? 'one'} onChange={start => set({ start: start === 'one' ? undefined : start })} options={[{ value: 'one', label: t('startOne') }, { value: 'none', label: t('startNone') }]} /></label>
          <p className="terr-set-note">{t('stepNote')}</p>
        </div>
      </div>
      <div className="terr-set-row"><span className="terr-set-words" id="terr-set-ready"><span>{t('ready')}</span><small>{t('readyLine')}</small></span>
        <button type="button" role="switch" className="ui-switch ui-press" aria-checked={settings.ready === true} aria-labelledby="terr-set-ready" onClick={() => set({ ready: settings.ready ? undefined : true })} /></div>
      {segmented(t('who'), t('whoLine'), settings.who ?? 'best', [['best', t('whoBest')], ['turns', t('whoTurns')]], who => set({ who: who === 'best' ? undefined : who }), 'terr-set-who')}
      {segmented(t('picks'), null, settings.picks ?? 'captain', [['captain', t('picksCaptain')], ['vote', t('picksVote')], ['turns', t('picksTurns')]], picks => set({ picks: picks === 'captain' ? undefined : picks }), 'terr-set-picks')}
      <div className="terr-set-row"><span className="terr-set-words" id="terr-set-battles"><span>{t('battles')}</span><small>{t('battlesLine')}</small></span>
        <button type="button" className="small-button with-icon" onClick={() => setQuestions(true)}><Icon name="circle-help" size={14} />{t('questions')}</button>
        <button type="button" role="switch" className="ui-switch ui-press" aria-checked={settings.battles !== false} aria-labelledby="terr-set-battles" onClick={() => set({ battles: settings.battles === false ? undefined : false })} /></div>
      {settings.battles !== false && <StepperRow label={t('seconds')} hint={t('secondsLine')} value={settings.battleSeconds ?? TERRITORY_SECONDS.standard} min={TERRITORY_SECONDS.min} max={TERRITORY_SECONDS.max} unit="s"
        onChange={value => set({ battleSeconds: value === TERRITORY_SECONDS.standard ? undefined : value })} />}
      <StepperRow label={t('region')} hint={t('regionLine')} value={settings.regionBonus ?? TERRITORY_POINTS.region} min={0} max={TERRITORY_POINTS.max} step={50}
        onChange={value => set({ regionBonus: value === TERRITORY_POINTS.region ? undefined : value })} />
      <StepperRow label={t('perCountry')} value={settings.perCountry ?? TERRITORY_POINTS.country} min={0} max={TERRITORY_POINTS.max} step={10}
        onChange={value => set({ perCountry: value === TERRITORY_POINTS.country ? undefined : value })} />
      {questions && <BattleQuestionsDialog settings={settings} onChange={change => set(change)} onClose={() => setQuestions(false)} />}
    </>}
  </div>;
}

interface ListedQuestion { id: string; kind: 'number' | 'choice' | 'pin'; text: string; answer?: string; number?: number; unit?: 'people' | 'km2' | 'km' | 'm' | 'count' | 'own'; at?: { lat: number; lon: number }; source: string; year?: number }
const KIND_ICONS = { number: 'number', choice: 'check-check', pin: 'globe' } as const;
const newOwnId = () => `own-${Math.random().toString(36).slice(2, 10)}`;

/**
 * Battle questions (page 46, board 13): the ready-made questions per country, to look through and switch off, and the
 * author's own. Each country keeps at least three number questions on (the server brings them back), so a battle can end.
 */
function BattleQuestionsDialog({ settings, onChange, onClose }: { settings: TerritorySettings; onChange: (change: Partial<TerritorySettings>) => void; onClose: () => void }) {
  const t = useTexts('territory-settings'); const language = asGameLanguage(useLanguage()) ?? 'en';
  const map = territoryMap(settings.map);
  const [find, setFind] = useState(''); const [country, setCountry] = useState(map.codes.includes('CHE') ? 'CHE' : map.codes[0]!);
  const [kind, setKind] = useState<'all' | 'number' | 'choice' | 'pin'>('all');
  const [counts, setCounts] = useState<Record<string, number>>({}); const [list, setList] = useState<ListedQuestion[] | null>(null); const [failed, setFailed] = useState(false);
  const [adding, setAdding] = useState<OwnBattleQuestion | null>(null);
  useEffect(() => { void roomApi<{ counts: Record<string, number> }>('/api/host/geo/battle-questions').then(reply => setCounts(reply.counts)).catch(() => setFailed(true)); }, []);
  useEffect(() => { setList(null); void roomApi<{ questions: ListedQuestion[] }>(`/api/host/geo/battle-questions?country=${country}&language=${language}`).then(reply => setList(reply.questions)).catch(() => setFailed(true)); }, [country, language]);
  const off = new Set(settings.off ?? []); const own = (settings.own ?? []).filter(question => question.country === country);
  const countries = map.codes.map(code => ({ code, name: countryName(code, language) })).filter(entry => entry.name.toLowerCase().includes(find.trim().toLowerCase())).sort((a, b) => a.name.localeCompare(b.name));
  const numbersOn = (list ?? []).filter(question => question.kind === 'number' && !off.has(question.id)).length + own.filter(question => question.kind === 'number').length;
  const switchOff = (id: string, on: boolean) => { const next = new Set(off); if (on) next.delete(id); else next.add(id); onChange({ off: next.size ? [...next] : undefined }); };
  const answerOf = (question: ListedQuestion) => question.answer ?? (question.number !== undefined ? formatAmount(question.number, question.unit, language) : t('onTheMap'));
  const shown = (list ?? []).filter(question => kind === 'all' || question.kind === kind);
  return <div className="terr-q-layer" role="dialog" aria-modal="true" aria-labelledby="terr-q-heading" onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); onClose(); } }}>
    <div className="terr-q-outside" aria-hidden="true" onClick={onClose} />
    <section className="terr-q">
      <header className="terr-q-head"><Icon name="circle-help" size={18} /><h2 id="terr-q-heading">{t('questions')}</h2><span>{t('questionsLine')}</span>
        <button type="button" className="small-button icon-only" aria-label={t('close')} title={t('close')} onClick={onClose}><Icon name="x" size={18} /></button></header>
      <div className="terr-q-body">
        <nav className="terr-q-countries" aria-label={t('countries')}>
          <label className="terr-q-find"><Icon name="search" size={15} /><input type="search" value={find} placeholder={t('find')} aria-label={t('find')} onChange={event => setFind(event.target.value)} /></label>
          <ul>{countries.map(entry => <li key={entry.code}><button type="button" aria-pressed={entry.code === country} onClick={() => setCountry(entry.code)}>
            <span>{entry.name}</span><small>{(counts[entry.code] ?? 0) + (settings.own ?? []).filter(question => question.country === entry.code).length}</small></button></li>)}</ul>
        </nav>
        <div className="terr-q-main">
          <div className="terr-q-main-head"><h3>{countryName(country, language)}</h3>
            <div className="segmented" role="radiogroup" aria-label={t('kinds')}>{(['all', 'number', 'choice', 'pin'] as const).map(entry =>
              <button key={entry} type="button" role="radio" aria-checked={kind === entry} onClick={() => setKind(entry)}><Icon name={entry === 'all' ? 'layout-grid' : KIND_ICONS[entry]} size={14} />{t(entry === 'all' ? 'all' : entry === 'number' ? 'numbers' : entry === 'choice' ? 'choices' : 'onMap')}</button>)}</div></div>
          {failed && <p className="hint" role="alert">{t('loadFailed')}</p>}
          <ul className="terr-q-list">
            {shown.map(question => { const on = !off.has(question.id); const last = on && question.kind === 'number' && numbersOn <= 3;
              return <li key={question.id} className={on ? '' : 'is-off'}><span className="terr-q-icon"><Icon name={KIND_ICONS[question.kind]} size={15} /></span><span className="terr-q-text">{question.text}</span>
                <span className="terr-q-answer"><strong>{answerOf(question)}</strong><small>{question.source === 'our own map' ? t('ourMap') : `${question.source}${question.year ? `, ${question.year}` : ''}`}</small></span>
                <button type="button" role="switch" className="ui-switch ui-press" aria-checked={on} aria-label={question.text} disabled={last} title={last ? t('keepThree') : undefined} onClick={() => switchOff(question.id, !on)} /></li>; })}
            {own.filter(question => kind === 'all' || question.kind === kind).map(question => <li key={question.id}><span className="terr-q-icon"><Icon name={KIND_ICONS[question.kind]} size={15} /></span><span className="terr-q-text">{question.text}</span>
              <span className="terr-q-answer"><strong>{question.kind === 'number' ? formatAmount(question.number ?? 0, 'own', language) : question.choices?.[0]}</strong><small>{t('yourOwn')}</small></span>
              <button type="button" className="small-button icon-only danger-outline" aria-label={t('remove')} title={t('remove')} onClick={() => onChange({ own: (settings.own ?? []).filter(entry => entry.id !== question.id) })}><Icon name="trash-2" size={14} /></button></li>)}
          </ul>
          {adding && <OwnQuestionForm question={adding} onChange={setAdding} onCancel={() => setAdding(null)}
            onSave={final => { onChange({ own: [...(settings.own ?? []), final] }); setAdding(null); }} />}
        </div>
      </div>
      <footer className="terr-q-foot">
        <button type="button" className="small-button with-icon" disabled={Boolean(adding)} onClick={() => setAdding({ id: newOwnId(), country, kind: 'number', text: '', number: 0 })}><Icon name="plus" size={14} />{t('addOwn')}</button>
        <span>{t('keepThreeNote')}</span>
        <button type="button" className="primary-button" onClick={onClose}>{t('done')}</button>
      </footer>
    </section>
  </div>;
}

/** The author's own question: a number, or a choice with the right answer first. */
function OwnQuestionForm({ question, onChange, onCancel, onSave }: { question: OwnBattleQuestion; onChange: (next: OwnBattleQuestion) => void; onCancel: () => void; onSave: (final: OwnBattleQuestion) => void }) {
  const t = useTexts('territory-settings');
  const valid = question.text.trim().length >= 3 && (question.kind === 'number' ? question.number !== undefined : (question.choices ?? []).filter(choice => choice.trim()).length >= 2 && Boolean(question.choices?.[0]?.trim()));
  const choices = question.choices ?? ['', '', '', ''];
  return <div className="terr-q-own">
    <div className="segmented" role="radiogroup" aria-label={t('kinds')}>{(['number', 'choice'] as const).map(kind => <button key={kind} type="button" role="radio" aria-checked={question.kind === kind}
      onClick={() => { const { number: _n, choices: _c, ...rest } = question; onChange(kind === 'number' ? { ...rest, kind, number: 0 } : { ...rest, kind, choices: ['', '', '', ''] }); }}>{t(kind === 'number' ? 'numbers' : 'choices')}</button>)}</div>
    <label>{t('ownText')}<input type="text" maxLength={160} value={question.text} onChange={event => onChange({ ...question, text: event.target.value })} /></label>
    {question.kind === 'number' ? <label>{t('ownNumber')}<input type="number" min={0} value={question.number ?? 0} onChange={event => onChange({ ...question, number: Math.max(0, Number(event.target.value) || 0) })} /></label>
      : choices.map((choice, index) => <label key={index}>{index === 0 ? t('ownRight') : t('ownWrong', { number: index })}<input type="text" maxLength={60} value={choice}
        onChange={event => { const next = [...choices]; next[index] = event.target.value; onChange({ ...question, choices: next }); }} /></label>)}
    <div className="terr-q-own-foot"><button type="button" className="small-button" onClick={onCancel}>{t('cancel')}</button>
      <button type="button" className="primary-button" disabled={!valid} onClick={() => onSave(question.kind === 'choice' ? { ...question, text: question.text.trim(), choices: choices.map(choice => choice.trim()).filter(Boolean) } : { ...question, text: question.text.trim() })}>{t('save')}</button></div>
  </div>;
}

const SAMPLE_STAGE = { id: 'territory-sample', status: 'CLOSED', deadlineAt: null, pausedRemainingMs: null } as never;
const SAMPLE_STATE = { role: 'display', players: [], view: { title: translate('territory', 'hostTitle') } } as never;
