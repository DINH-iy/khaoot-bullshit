import { useState } from 'react';
import { MAX_ABOUT_OPTIONS, MAX_ANSWER_LABEL_LENGTH, MAX_ANSWER_SOURCES, MAX_LIKELY_STATEMENTS, SOFT_ANSWER_LENGTH, SOFT_QUESTION_LENGTH, type AnswerOption } from '@party/contracts';
import { useLanguage } from '../../../i18n/language.js';
import { translate, useTexts, type TextKeyOf } from '../../../i18n/texts.js';
import { buildLook } from '../../../presentation/look.js';
import { mergePresentationTexts } from '@party/contracts';
import { ConfirmDialog } from '../../controls/confirm-dialog.js';
import { Icon, type IconName } from '../../controls/icons.js';
import { LengthCounter } from '../../controls/length-counter.js';
import { layerOf } from '../../look/layer.js';
import { cardText, isShowable, isTypedRound, isVotable, quizKind, uniqueKey, updateStage, withRemappedText, WRITING_STARTERS, type Definition, type Option, type Stage } from '../../model.js';
import { setAnswerLabel } from '../answer-edits.js';
import { AnswersSheetField } from '../fields/answers-fields.js';
import { settingKind } from './setting-list.js';
import { DrawingFields } from '../fields/drawing-fields.js';
import { GuessNumberFields } from '../fields/guess-number-fields.js';
import { Chips, CheckRows, ChoiceRows, Field, NumberBox, NumberChips, RowList, SwitchLine, TextBox } from './atoms.js';
import type { SettingContext, SettingMaker } from './context.js';
import { JudgedPoints } from './points.js';
import { guessedElsewhere, winnerOf, type Winner } from './who-wins.js';

const t = (key: TextKeyOf<'scene-calm'>, values?: Record<string, string | number>) => translate('scene-calm', key, values);
const i = (key: TextKeyOf<'editor-inspector'>, values?: Record<string, string | number>) => translate('editor-inspector', key, values);
const f = (key: TextKeyOf<'editor-fields'>, values?: Record<string, string | number>) => translate('editor-fields', key, values);
type Part = Pick<SettingContext, 'stage' | 'edit' | 'readOnly'>;

// ---------- the question ----------
/** One of the scene's two texts: the `prompt` (its question, heading or text) or the `title` of a show scene. */
export function SceneText({ stage, edit, readOnly, field, label, tall = false, placeholder, soft, autoFocus = false }: Part & { field: 'prompt' | 'title'; label: string; tall?: boolean; placeholder?: string | undefined; soft?: number; autoFocus?: boolean }) {
  const value = String(stage[field] ?? '');
  return <Field label={label}><TextBox value={value} max={field === 'title' ? 120 : 2000} tall={tall} readOnly={readOnly} placeholder={placeholder} autoFocus={autoFocus} placeholders
    onChange={(next, caret) => edit(current => withRemappedText(current, { ...current, [field]: next }, field, caret), field)} />{soft && <LengthCounter value={value} soft={soft} from={soft - 30} />}</Field>;
}
const heading = (kind: string) => ['mostlikely', 'whowrote', 'aboutplayer', 'vote', 'duel', 'scoreboard', 'points', 'answers', 'teams', 'draw', 'draw-routes'].includes(kind);
export const questionSetting: SettingMaker = ({ stage, edit, readOnly, kind }) => ({ icon: 'type', name: t(heading(kind) ? 'title' : 'question'), value: String(stage.prompt ?? ''), words: true,
  body: <SceneText stage={stage} edit={edit} readOnly={readOnly} field="prompt" tall={!heading(kind)} label={t(kind === 'challenge' ? 'whatTheyDo' : heading(kind) ? 'title' : 'question')} {...(kind === 'quiz' ? { soft: SOFT_QUESTION_LENGTH } : {})} /> });
/** Ideas for a writing round, as the first line of a new one. */
export const startersSetting: SettingMaker = ({ edit }) => ({ icon: 'lightbulb', name: t('ideas'), value: '', words: true, body: <div className="calm-rows" role="group" aria-label={i('writingStarters')}>{WRITING_STARTERS.map(starter =>
  <button key={starter.key} type="button" className="calm-row ui-press" onClick={() => edit(current => ({ ...current, prompt: starter.prompt }), 'writing-starter')}><span className="calm-row-text"><span>{starter.name}</span><small>{starter.prompt}</small></span></button>)}</div> });

// ---------- answers ----------
type ChoiceInput = { kind?: string; options?: AnswerOption[]; layout?: string };
/** The colours of the answers in this scene's own look, as the shared screen has them. */
function useAnswerColours({ definition, node, index }: Pick<SettingContext, 'definition' | 'node' | 'index'>) {
  const language = useLanguage(); const game = layerOf(definition, { kind: 'game' }); const scene = layerOf(definition, { kind: 'scene', nodeKey: node.key, stageIndex: index });
  return buildLook({ ...mergePresentationTexts(game, scene), themes: [game.theme, scene.theme] }, language).theme.colors.answers ?? [];
}
export function QuizAnswers({ titled = true, ...props }: Pick<SettingContext, 'definition' | 'node' | 'index' | 'stage' | 'edit' | 'readOnly'> & { titled?: boolean }) {
  const { stage, edit, readOnly } = props; const b = useTexts('editor-bar'); const colours = useAnswerColours(props); const input = stage['input'] as ChoiceInput; const options = input.options ?? [];
  const scoring = stage['scoring'] as { kind?: string; correctChoiceKey?: string } | undefined; const right = scoring?.kind === 'correct-choice'; const fixed = quizKind(input) === 'true-false';
  const set = (change: (options: AnswerOption[]) => AnswerOption[], field: string) => edit(current => { const next = change((current['input'] as ChoiceInput).options ?? []); const score = current['scoring'] as typeof scoring;
    return { ...current, input: { ...(current['input'] as object), options: next }, ...(score?.kind === 'correct-choice' && !next.some(option => option.key === score.correctChoiceKey) ? { scoring: { ...score, correctChoiceKey: next[0]!.key } } : {}) }; }, field);
  return <RowList label={b('answersHead')} titled={titled} inside max={12} min={2} maxLength={MAX_ANSWER_LABEL_LENGTH} readOnly={readOnly} fixed={fixed}
    rows={options.map((option, at) => { const correct = right && scoring!.correctChoiceKey === option.key; return { key: option.key, value: option.label, tile: String.fromCharCode(65 + at), colour: colours[at % Math.max(1, colours.length)] ?? 'var(--ui-accent)',
      after: right && <button type="button" className="calm-tick ui-press" aria-pressed={correct} aria-label={i('isCorrect', { label: option.label })} title={b(correct ? 'correctIs' : 'correctAsk')} disabled={readOnly}
        onClick={() => edit(current => ({ ...current, scoring: { ...(current['scoring'] as object), correctChoiceKey: option.key } }), 'correct')}><Icon name="check" size={20} /></button>,
      below: <LengthCounter value={option.label} soft={SOFT_ANSWER_LENGTH} from={SOFT_ANSWER_LENGTH - 15} /> }; })}
    words={{ field: number => i('answerOption', { number }), remove: number => i('removeAnswer', { number }), move: number => b('moveAnswer', { number }), add: b('addAnswerRow') }}
    onType={(key, value, caret) => edit(current => setAnswerLabel(current, key, value, caret), `option-${key}`)}
    onRemove={key => set(all => all.filter(option => option.key !== key), 'answers')} onMove={(key, to) => set(all => moved(all, key, to), 'answer-order')}
    onAdd={() => set(all => [...all, { key: uniqueKey('answer', all.map(option => option.key)), label: i('newAnswer') }], 'answers')} />;
}
/** A list with one of its entries somewhere else. */
export function moved<T extends { key: string }>(list: readonly T[], key: string, to: number): T[] { const next = [...list]; const from = next.findIndex(entry => entry.key === key); if (from < 0 || to < 0 || to >= next.length) return next; const [entry] = next.splice(from, 1); next.splice(to, 0, entry!); return next; }
export const answersSetting: SettingMaker = context => ({ icon: 'list-ordered', name: translate('editor-bar', 'answersHead'), value: '', body: <QuizAnswers {...context} /> });

export function OrderItems({ stage, edit, readOnly, titled = true }: Part & { titled?: boolean }) {
  const items = (stage['input'] as { items?: Option[] }).items ?? [];
  const set = (change: (items: Option[]) => Option[], field: string) => edit(current => { const next = change((current['input'] as { items: Option[] }).items); return { ...current, input: { ...(current['input'] as object), items: next }, scoring: { ...(current['scoring'] as object), kind: 'correct-order', correctOrder: next.map(item => item.key) } }; }, field);
  return <RowList titled={titled} label={t('rightOrderList')} max={8} min={2} maxLength={240} readOnly={readOnly} rows={items.map((item, at) => ({ key: item.key, value: item.label, tile: at + 1 }))}
    words={{ field: number => i('item', { number }), remove: number => i('removeItem', { number }), move: number => t('moveRow', { number }), add: t('addItem') }}
    onType={(key, label) => set(all => all.map(item => item.key === key ? { ...item, label } : item), `item-${key}`)} onRemove={key => set(all => all.filter(item => item.key !== key), 'items')} onMove={(key, to) => set(all => moved(all, key, to), 'items')}
    onAdd={() => set(all => [...all, { key: uniqueKey('item', all.map(item => item.key)), label: i('newItem') }], 'items')} />;
}
export const orderSetting: SettingMaker = context => ({ icon: 'list-ordered', name: t('rightOrderList'), value: '', body: <OrderItems {...context} /> });
export const numberSetting: SettingMaker = ({ stage, edit, readOnly }) => ({ icon: 'hash', name: translate('editor-guess-number', 'answer'), value: '', body: <GuessNumberFields calm="number" stage={stage} edit={edit} readOnly={readOnly} /> });
/** The slider's steps and the unit behind the number. */
export const sliderSetting: SettingMaker = ({ stage, edit, readOnly }) => { const { step = 1, unit = '' } = stage['input'] as { step?: number; unit?: string };
  return { icon: 'sliders-horizontal', name: t('stepsUnit'), value: [step, unit].filter(Boolean).join(' '), body: <GuessNumberFields calm="slider" stage={stage} edit={edit} readOnly={readOnly} /> }; };

export const SENDS = [['image', 'pictures'], ['gif', 'gifs'], ['video', 'videos']] as const;
/** What the phones can send: any of the three, and at least one. */
export function SendsChips({ stage, edit, readOnly }: Part) {
  const accept = (stage['input'] as { accept?: string[] }).accept ?? [];
  return <Field group label={t('theyCanSend')}><div className="calm-chips"><div className="calm-chip-line">{SENDS.map(([kind, name]) => { const on = accept.includes(kind); return <button key={kind} type="button" role="checkbox" className="calm-chip ui-press" aria-checked={on} disabled={readOnly || (on && accept.length === 1)}
    onClick={() => edit(current => ({ ...current, input: { ...(current['input'] as object), accept: on ? accept.filter(entry => entry !== kind) : [...accept, kind] } }), 'accept')}><span>{i(name)}</span></button>; })}</div></div></Field>;
}
export const sendsSetting: SettingMaker = context => ({ icon: 'image', name: t('theyCanSend'), value: '', body: <SendsChips {...context} /> });

// ---------- who wins ----------
export function WhoWins(context: Pick<SettingContext, 'definition' | 'node' | 'stage' | 'edit' | 'readOnly' | 'setWinner'> & { /** The steps ask for the judging on the next step. */ judging?: boolean; titled?: boolean; voteHint?: string }) {
  const { definition, node, stage, edit, readOnly, setWinner, judging = true, titled = true, voteHint } = context; const [asking, setAsking] = useState<Winner>(); const now = winnerOf(definition, node.key, stage); const guessed = guessedElsewhere(definition, node.key, stage.key);
  return <><ChoiceRows titled={titled} label={t('whoWins')} value={now} readOnly={readOnly} onChange={next => now === 'vote' ? setAsking(next) : setWinner(next)}
    choices={[{ value: 'vote', label: t('everybodyVotes'), icon: 'heart', hint: voteHint ?? (now === 'vote' ? t('voteIsNext') : undefined), disabled: guessed }, { value: 'host', label: t('youGive'), icon: 'crown', disabled: guessed }, { value: 'nobody', label: t('nobody'), icon: 'smile' }]} />
    {guessed && <p className="calm-note">{t('guessedElsewhere')}</p>}
    {judging && now === 'host' && <JudgedPoints stage={stage} edit={edit} />}
    {asking && <ConfirmDialog title={t('removeVoteAsk')} text={t('removeVoteText')} confirm={t('removeVote')} onCancel={() => setAsking(undefined)} onConfirm={() => { const next = asking; setAsking(undefined); setWinner(next); }} />}</>;
}
export const winsSetting: SettingMaker = context => ({ icon: 'trophy', name: t('whoWins'), value: '', body: <WhoWins {...context} /> });

// ---------- how they draw and write ----------
export const howSetting: SettingMaker = ({ stage, edit }) => { const input = stage['input'] as { blind?: boolean; start?: unknown };
  return { icon: 'pencil', name: t('howTheyDraw'), value: input.blind ? t(input.start ? 'blindDoodle' : 'blind') : input.start ? t('doodle') : t('normal'), body: <DrawingFields only="how" stage={stage} onChange={(next, field) => edit(() => next, field)} /> }; };
export const strokesSetting: SettingMaker = ({ stage, edit }) => { const most = Number((stage['input'] as { maxStrokes?: number }).maxStrokes ?? 400);
  return { icon: 'brush', name: t('strokes'), value: String(most), body: <NumberBox label={f('mostStrokes')} min={1} max={600} value={most} onChange={value => edit(current => ({ ...current, input: { ...(current['input'] as object), maxStrokes: value } }), 'strokes')} /> }; };
export const lengthSetting: SettingMaker = ({ stage, edit }) => { const most = Number((stage['input'] as { maxLength?: number }).maxLength ?? 240);
  return { icon: 'a-large-small', name: t('longest'), value: t('letters', { count: most }), body: <NumberChips label={t('longest')} value={most} presets={[60, 120, 240, 500]} min={1} max={2000} unit={i('chars')} onChange={value => edit(current => ({ ...current, input: { ...(current['input'] as object), maxLength: value ?? 240 } }), 'length')} /> }; };

// ---------- which answers ----------
export type Source = { nodeKey: string; stageKey: string };
export const sourceId = (source: Source | undefined) => `${source?.nodeKey}/${source?.stageKey}`;
const roundIcon = (stage: Stage): IconName => ({ text: 'pencil', media: 'camera', drawing: 'brush', choice: 'layout-grid' } as const)[(stage['input'] as { kind?: string } | undefined)?.kind as 'text'] ?? 'pencil';
/** The scenes in the order they are played, the loose ones last. */
function played(definition: Definition) { const seen = new Set<string>(); const queue = [definition.startNodeKey]; while (queue.length) { const key = queue.shift()!; if (seen.has(key)) continue; seen.add(key); for (const edge of definition.edges) if (edge.from === key) queue.push(edge.to); }
  const at = [...seen]; const place = (key: string) => { const found = at.indexOf(key); return found < 0 ? at.length : found; }; return [...definition.nodes].sort((a, b) => place(a.key) - place(b.key)); }
/** The scenes that can be played before this one, and itself; every scene as long as nothing leads to it. */
function playedBefore(definition: Definition, nodeKey: string): (key: string) => boolean {
  if (nodeKey !== definition.startNodeKey && !definition.edges.some(edge => edge.to === nodeKey)) return () => true;
  const before = new Set<string>(); const queue = [nodeKey]; while (queue.length) { const key = queue.shift()!; if (before.has(key)) continue; before.add(key); for (const edge of definition.edges) if (edge.to === key) queue.push(edge.from); }
  return key => before.has(key);
}
/** The rounds whose answers this scene can use, in the order they are played, and any it already uses. */
export function usableRounds(definition: Definition, nodeKey: string, stage: Stage): (Source & { id: string; label: string; icon: IconName; /** What kind of round it is. */ kind: string })[] {
  const before = playedBefore(definition, nodeKey); const own = new Set([stage['source'] as Source | undefined, ...((stage['sources'] as Source[] | undefined) ?? [])].map(sourceId)); const place = definition.nodes.find(node => node.key === nodeKey)?.stages.findIndex(part => part.key === stage.key) ?? -1;
  const fits = stage.kind === 'answers' ? isShowable : stage.kind === 'aboutplayer' || stage.kind === 'mostlikely' ? isTypedRound : isVotable;
  // Rounds a vote or another guess already uses: their names wait for that scene.
  const held = new Set(stage.kind !== 'whowrote' && stage.kind !== 'aboutplayer' ? [] : definition.nodes.flatMap(node => node.key === nodeKey ? [] : node.stages.flatMap(part => part.kind === 'vote' ? [part['source'] as Source]
    : part.kind === 'whowrote' || part.kind === 'aboutplayer' ? (part['sources'] as Source[] | undefined) ?? [] : [])).map(sourceId));
  return played(definition).flatMap(node => node.stages.filter((part, at) => fits(part) && (own.has(`${node.key}/${part.key}`) || (node.key === nodeKey ? at < place : before(node.key)))).map(part => ({ kind: t(`kind_${settingKind(part)}`), nodeKey: node.key, stageKey: part.key, id: `${node.key}/${part.key}`, icon: roundIcon(part), label: `${(text => text.banner || text.title)(cardText(definition, node.stages.length > 1 ? { ...node, stages: [part] } : node))}` })))
    .filter(round => !held.has(round.id));
}
/** A scene that was just added uses the last round before it that nothing else uses yet, never one that is played later. */
export function withEarlierRound(definition: Definition, nodeKey: string, index = 0): Definition {
  const stage = definition.nodes.find(node => node.key === nodeKey)?.stages[index]; if (!stage || !['vote', 'whowrote', 'aboutplayer', 'answers'].includes(stage.kind)) return definition;
  const vote = stage.kind === 'vote'; const now = vote ? [stage['source'] as Source] : (stage['sources'] as Source[] | undefined) ?? [];
  const rounds = usableRounds(definition, nodeKey, { ...stage, source: undefined, sources: [] }); if (!now.length || now.every(source => rounds.some(round => round.id === sourceId(source)))) return definition;
  const last = rounds.at(-1); const source = last && { nodeKey: last.nodeKey, stageKey: last.stageKey };
  const next: Stage = vote ? { ...stage, source: source ?? { nodeKey: 'choose', stageKey: 'main' } } : { ...stage, sources: source ? [source] : [], ...(!source && stage.kind !== 'answers' ? { beforeGame: true } : {}) };
  return updateStage(definition, nodeKey, index, () => next);
}
export function VoteSource({ definition, node, stage, edit, readOnly, inStep = false }: SettingContext & { /** The steps ask it in their title, and say what kind of round each is. */ inStep?: boolean }) {
  const rounds = usableRounds(definition, node.key, stage);
  return rounds.length ? <ChoiceRows titled={!inStep} label={t('theyVoteOn')} value={sourceId(stage['source'] as Source)} readOnly={readOnly} choices={rounds.map(round => ({ value: round.id, label: round.label, icon: round.icon, hint: inStep ? round.kind : undefined }))}
    onChange={id => { const { nodeKey, stageKey } = rounds.find(round => round.id === id)!; edit(current => ({ ...current, source: { nodeKey, stageKey } }), 'source'); }} /> : inStep ? null : <p className="calm-note">{t('noRounds')}</p>;
}
export const sourceSetting: SettingMaker = context => ({ icon: 'pencil', name: t('theyVoteOn'), value: '', body: <VoteSource {...context} /> });
export function VotesEach({ stage, edit, readOnly }: Part) {
  const rounds = useTexts('roundControls'); const mode = stage['voteMode'] === 'multi' || stage['voteMode'] === 'ranked' ? stage['voteMode'] : 'single'; const limit = Number(stage['voteLimit'] ?? 3);
  return <><Chips titled label={t('votesEach')} value={mode} readOnly={readOnly} choices={[{ value: 'single', label: t('voteOne') }, { value: 'multi', label: t('voteMore') }, { value: 'ranked', label: t('voteTop', { count: mode === 'ranked' ? limit : 3 }) }]} onChange={voteMode => edit(current => ({ ...current, voteMode }), 'vote-mode')} />
    {mode !== 'single' && <NumberBox label={rounds('limit')} min={2} max={8} value={limit} readOnly={readOnly} onChange={value => edit(current => ({ ...current, voteLimit: value }), 'vote-limit')} />}</>;
}
export const votesSetting: SettingMaker = context => ({ icon: 'heart', name: t('votesEach'), value: '', body: <VotesEach {...context} /> });
/** The rounds of a guess, of Show answers and of Most likely to…: any number of them, and the answers given before the game. */
export function Sources({ definition, node, stage, edit, readOnly, titled = true, inStep = false }: SettingContext & { titled?: boolean; inStep?: boolean }) {
  const rounds = usableRounds(definition, node.key, stage); const now = (stage['sources'] as Source[] | undefined) ?? []; const has = (id: string) => now.some(source => sourceId(source) === id); const asksBefore = stage.kind === 'whowrote' || stage.kind === 'aboutplayer'; const before = stage['beforeGame'] === true;
  const label = stage.kind === 'mostlikely' ? f('likelyFrom') : t('answersFrom'); const rows: Parameters<typeof CheckRows>[0]['rows'] = [...rounds.map(round => ({ key: round.id, label: round.label, icon: round.icon, ...(inStep ? { hint: round.kind } : {}), on: has(round.id), disabled: !has(round.id) && now.length >= MAX_ANSWER_SOURCES })),
    ...(asksBefore ? [{ key: 'before', label: inStep ? translate('scene-setup', 'beforeAnswers') : t('beforeGame'), icon: 'clipboard-list' as const, on: before, ...(inStep ? { hint: translate('scene-setup', 'beforeHint') } : {}) }] : [])];
  return <>{rows.length > 0 && <CheckRows titled={titled} label={label} readOnly={readOnly} rows={rows} onToggle={(key, on) => edit(current => {
    if (key === 'before') { const next: Stage = { ...current }; if (on) next['beforeGame'] = true; else { delete next['beforeGame']; delete next['answersFile']; } return next; }
    const sources = (current['sources'] as Source[] | undefined) ?? []; const round = rounds.find(entry => entry.id === key)!; return { ...current, sources: on ? [...sources, { nodeKey: round.nodeKey, stageKey: round.stageKey }] : sources.filter(source => sourceId(source) !== key) }; }, key === 'before' ? 'beforeGame' : 'sources')} />}
    {!rounds.length && !inStep && stage.kind !== 'mostlikely' && <p className="calm-note">{t('noRounds')}</p>}{before && !inStep && <p className="calm-note">{f('whoWroteBeforeHint')}</p>}</>;
}
export const sourcesSetting: SettingMaker = context => ({ icon: 'pencil', name: t('answersFrom'), value: '', body: <Sources {...context} /> });
/** Answers that were asked before the game, from a spreadsheet in the library. */
export const fileSetting: SettingMaker = ({ stage, edit }) => stage['beforeGame'] !== true ? null : { icon: 'file-text', name: t('answersFile'), value: t(stage['answersFile'] ? 'chosen' : 'none'), body: <AnswersSheetField id={stage['answersFile'] as string | undefined}
  change={next => edit(current => { const changed: Stage = { ...current }; if (next) changed['answersFile'] = next; else delete changed['answersFile']; return changed; }, 'answersFile')} /> };
export const choicesSetting: SettingMaker = ({ stage, edit, readOnly }) => ({ icon: 'layout-grid', name: t('answersToPick'), value: '', body: <NumberChips titled label={t('answersToPick')} presets={[2, 3, 4, 6]} min={2} max={MAX_ABOUT_OPTIONS} value={Number(stage['choices'] ?? 4)} readOnly={readOnly} onChange={value => edit(current => ({ ...current, choices: value ?? 4 }), 'choices')} /> });

/** Who is most likely to…: a row per card. An empty row is not saved, so it can stay empty while one is typing. */
export function Statements(context: SettingContext & { titled?: boolean }) {
  const { stage, edit, readOnly } = context; const saved = (stage['statements'] as string[] | undefined) ?? []; const [rows, setRows] = useState(() => saved.map((value, at) => ({ key: `s${at}`, value })));
  const words = (list: { value: string }[]) => list.map(row => row.value.trim()).filter(Boolean); const shown = words(rows).join('\n') === saved.join('\n') ? rows : saved.map((value, at) => ({ key: `s${at}`, value }));
  const set = (next: typeof rows, field: string) => { setRows(next); if (words(next).join('\n') !== saved.join('\n')) edit(current => ({ ...current, statements: words(next) }), field); };
  return <RowList titled={context.titled ?? true} label={t('whoIsLikely')} max={MAX_LIKELY_STATEMENTS} maxLength={200} readOnly={readOnly} rows={context.titled === false ? shown.map((row, at) => ({ ...row, tile: at + 1 })) : shown} words={{ field: number => t('statement', { number }), remove: number => t('removeStatement', { number }), add: t('addStatement') }}
    onType={(key, value) => set(shown.map(row => row.key === key ? { ...row, value } : row), 'statements')} onRemove={key => set(shown.filter(row => row.key !== key), 'statements-list')} onAdd={() => set([...shown, { key: uniqueKey('s', shown.map(row => row.key)), value: '' }], 'statements-list')} />;
}
/** Cards with what players write in an earlier round. */
export const fromPlayersSetting: SettingMaker = context => { const count = ((context.stage['sources'] as Source[] | undefined) ?? []).length; return { icon: 'pencil', name: t('fromPlayers'), value: count ? String(count) : t('none'), body: <><Sources {...context} titled={false} />{!usableRounds(context.definition, context.node.key, context.stage).length && <p className="calm-note">{t('noRounds')}</p>}</> }; };
export const statementsSetting: SettingMaker = context => ({ icon: 'users', name: t('whoIsLikely'), value: '', body: <Statements {...context} /> });
export const shuffleSetting: SettingMaker = ({ stage, edit, readOnly }) => ({ icon: 'shuffle', name: t('mixThem'), value: '', body: <SwitchLine label={t('mixThem')} on={stage['shuffle'] === true} readOnly={readOnly} onChange={on => edit(current => { const next: Stage = { ...current }; if (on) next['shuffle'] = true; else delete next['shuffle']; return next; }, 'shuffle')} /> });
export const answersLayout: SettingMaker = ({ stage, edit, readOnly }) => ({ icon: 'gallery-horizontal-end', name: t('showThem'), value: '', body: <Chips titled label={t('showThem')} value={String(stage['layout'] ?? 'one')} readOnly={readOnly} choices={[{ value: 'one', label: t('oneByOne') }, { value: 'all', label: t('allTogether') }]} onChange={layout => edit(current => ({ ...current, layout }), 'layout')} /> });
export const answersNames: SettingMaker = ({ stage, edit, readOnly }) => ({ icon: 'user', name: t('whoWroteIt'), value: '', body: <Chips titled label={t('whoWroteIt')} value={String(stage['names'] ?? 'host')} readOnly={readOnly} choices={[{ value: 'host', label: t('youShowIt') }, { value: 'shown', label: t('always') }, { value: 'hidden', label: t('never') }]} onChange={names => edit(current => ({ ...current, names }), 'names')} /> });
