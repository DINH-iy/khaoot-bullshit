import { useRef, useState } from 'react';
import { emptyDrawing, MAX_CRITERIA, placePoints, SOFT_QUESTION_LENGTH, type AnswerOption, type Drawing, type JudgingCriterion, type Places } from '@party/contracts';
import { DrawingPad } from '../../../drawing/drawing-pad.js';
import { translate, type TextKeyOf } from '../../../i18n/texts.js';
import { Icon, type IconName } from '../../controls/icons.js';
import { LengthCounter } from '../../controls/length-counter.js';
import { quizKind, withQuizKind, withRemappedText, WRITING_STARTERS, type Stage } from '../../model.js';
import { Chips, CheckRows, NumberBox, NumberChips, TextBox } from '../settings/atoms.js';
import type { MediaStart, SettingContext } from '../settings/context.js';
import { mediaOf, PictureBody } from '../settings/more.js';
import { ClockStart, PRESETS } from '../settings/play.js';
import { extraStart, judged, JudgedPoints, judgingOf, PlaceBoxes, PointChips, scoringOf, setPlaces, toMilli, toPoints, withPlaces, type Scoring } from '../settings/points.js';
import { QuizAnswers, SENDS } from '../settings/rounds.js';

// What stands in a step (canvas page 71), where it is not simply the setting of the calm screen (scene/settings).

export const s = (key: TextKeyOf<'scene-setup'>, values?: Record<string, string | number>) => translate('scene-setup', key, values);
const c = (key: TextKeyOf<'scene-calm'>, values?: Record<string, string | number>) => translate('scene-calm', key, values);
type Part = Pick<SettingContext, 'stage' | 'edit' | 'readOnly'>;

/** The big box of a first step: the question, or what they do. Its name is the step's own title. */
export function WordsBox({ stage, edit, readOnly, label, field = 'prompt', line = false, small = false }: Part & { label: string; /** Under another one. */ small?: boolean; field?: 'prompt' | 'title'; /** One line, such as a title above a text. */ line?: boolean }) {
  const value = String(stage[field] ?? '');
  return <div className={`walk-words${line ? ' is-line' : ''}${small ? ' is-small' : ''}`}><TextBox tall={!line} label={label} value={value} max={field === 'title' ? 120 : 2000} readOnly={readOnly} placeholders
    onChange={(next, caret) => edit(current => withRemappedText(current, { ...current, [field]: next }, field, caret), field)} />
    {stage.kind === 'collect' && (stage['input'] as { kind?: string }).kind === 'choice' && <LengthCounter value={value} soft={SOFT_QUESTION_LENGTH} from={SOFT_QUESTION_LENGTH - 30} />}</div>;
}
/** Two or three ways of the same thing, on one dark track. */
export function Track<T extends string>({ label, value, choices, onChange, readOnly }: { label: string; value: T; choices: readonly { value: T; label: string }[]; onChange: (value: T) => void; readOnly: boolean }) {
  return <div className="walk-track"><Chips label={label} value={value} choices={choices} onChange={onChange} readOnly={readOnly} /></div>;
}

// ---------- quiz ----------
type AnswerKind = 'normal' | 'true-false' | 'none';
type Input = { layout?: string; options?: AnswerOption[] };
export const answerKind = (stage: Stage): AnswerKind => scoringOf(stage).kind === 'none' ? 'none' : quizKind(stage['input'] as Parameters<typeof quizKind>[0]) === 'true-false' ? 'true-false' : 'normal';
/** Another kind of answers. The words that fit stay: what stood there before *True or false* comes back after it (`before`). */
export function withAnswerKind(stage: Stage, kind: AnswerKind, before?: Stage): Stage {
  const now = answerKind(stage); if (now === kind) return stage; const isTrueFalse = quizKind(stage['input'] as Parameters<typeof quizKind>[0]) === 'true-false';
  const input = before?.['input'] as Input | undefined; const words = kind === 'true-false' ? withQuizKind(stage, 'true-false')
    : !isTrueFalse ? stage : input?.options ? { ...stage, input: { ...(stage['input'] as object), options: input.options, layout: input.layout ?? 'tiles' } } as Stage : withQuizKind(stage, 'tiles');
  if (kind === 'none') return { ...words, scoring: { kind: 'none' } } as Stage;
  const options = (words['input'] as Input).options!; const scored = [scoringOf(stage), scoringOf(before ?? stage)].find(entry => entry.kind === 'correct-choice'); const right = [scoringOf(before ?? stage).correctChoiceKey, scoringOf(words).correctChoiceKey].find(key => options.some(option => option.key === key));
  return { ...words, scoring: { awardMilli: '10000', ...scored, kind: 'correct-choice', correctChoiceKey: right ?? options[0]!.key } } as Stage;
}
export function AnswerStep(context: SettingContext) {
  const { stage, edit, readOnly } = context; const before = useRef<Stage>(undefined); const now = answerKind(stage); if (now === 'normal') before.current = stage;
  return <><Track label={s('answerKind')} value={now} readOnly={readOnly} choices={[{ value: 'normal', label: c('normal') }, { value: 'true-false', label: s('trueFalse') }, { value: 'none', label: c('noRight') }]}
    onChange={kind => edit(current => withAnswerKind(current, kind, before.current), 'answer-kind')} /><QuizAnswers {...context} titled={false} /></>;
}

// ---------- a picture, a video or a song with it ----------
const TILES = { image: ['picture', 'image'], video: ['video', 'video'], audio: ['song', 'music'], youtube: ['youtube', 'youtube'], } as const satisfies Record<MediaStart, readonly [string, IconName]>;
const NAMES = { image: () => c('picture'), video: () => c('video'), audio: () => c('song'), youtube: () => s('youtube') };
const WITH_IT = { image: () => s('pictureWithIt'), video: () => s('videoWithIt'), audio: () => c('song'), youtube: () => s('youtube') };
/** Tiles that open the library on that kind of file; once there is one, the file itself with Change, Crop and Delete. */
export function MediaTiles({ context, kinds = ['image', 'video', 'audio', 'youtube'], withIt = false }: { context: SettingContext; kinds?: readonly MediaStart[]; withIt?: boolean }) {
  const { media, clip } = mediaOf(context.stage); if (media || clip) return <PictureBody context={context} slim />;
  return <div className="walk-tiles" role="group" aria-label={c('picture')}>{kinds.map(kind => <button key={kind} type="button" className="walk-tile ui-press" aria-haspopup="dialog" disabled={context.readOnly} onClick={() => context.media.show(false, kind)}>
    <Icon name={TILES[kind][1]} size={32} /><span>{(withIt ? WITH_IT : NAMES)[kind]()}</span></button>)}</div>;
}

// ---------- time and points ----------
const seconds = (count: number) => count >= 60 && count % 60 === 0 ? c('min', { count: count / 60 }) : c('sec', { count });
export function TimeStep({ stage, edit, readOnly, kind, titled = true, label = c('time') }: Pick<SettingContext, 'stage' | 'edit' | 'readOnly' | 'kind'> & { titled?: boolean; label?: string }) {
  return <><NumberChips titled={titled} exact label={label} presets={PRESETS[kind] ?? [10, 20, 30]} none={c('noLimit')} min={1} max={3600} unit={c('unit')} value={stage.durationMs ? stage.durationMs / 1000 : null} readOnly={readOnly}
    name={kind === 'challenge' ? seconds : count => c('sec', { count })} onChange={value => edit(current => ({ ...current, durationMs: value === null ? null : value * 1000 }), 'timer')} />
    {kind === 'challenge' && Boolean(stage.durationMs) && <ClockStart stage={stage} edit={edit} readOnly={readOnly} hostHint={s('explainFirst')} />}</>;
}
/** Extra for the first places: No, or Yes with a box per place. */
export function ExtraStep({ label, value, onChange, readOnly }: { label: string; value: Places | undefined; onChange: (next: Places | undefined) => void; readOnly: boolean }) {
  return <div className="walk-extra"><Chips titled label={label} value={value ? 'yes' : 'no'} readOnly={readOnly} choices={[{ value: 'no', label: c('no') }, { value: 'yes', label: c('yes') }]} onChange={next => onChange(next === 'yes' ? extraStart() : undefined)} />
    {value && <PlaceBoxes plus bare value={{ kind: 'list', pointsMilli: placePoints(value) }} onChange={onChange} />}</div>;
}
/** The points for a right answer, and extra for the fastest or the closest. */
export function RightStep({ stage, edit, readOnly, label, extra, note }: Part & { label: string; extra?: string; note?: string }) {
  const scoring = scoringOf(stage); if ((scoring.kind ?? 'none') === 'none') return null;
  return <><PointChips label={label} value={toPoints(scoring.awardMilli)} onChange={value => edit(current => ({ ...current, scoring: { ...scoringOf(current), awardMilli: toMilli(value) } }), 'points')} />{note && <p className="calm-note walk-under">{note}</p>}
    {extra && <ExtraStep label={extra} value={scoring.places} readOnly={readOnly} onChange={places => edit(current => ({ ...current, scoring: withPlaces<Scoring>(scoringOf(current), places) }), 'places')} />}</>;
}

// ---------- writing, pictures, drawing ----------
export function Starters({ stage, edit, readOnly }: Part) {
  const now = WRITING_STARTERS.find(starter => starter.prompt === stage.prompt)?.key;
  return <Chips titled label={s('startWith')} value={now} readOnly={readOnly} choices={WRITING_STARTERS.map(starter => ({ value: starter.key, label: starter.name }))} onChange={key => edit(current => ({ ...current, prompt: WRITING_STARTERS.find(starter => starter.key === key)!.prompt }), 'writing-starter')} />;
}
const SEND_ICONS = { image: 'image', gif: 'smile', video: 'video' } as const;
export function SendRows({ stage, edit, readOnly }: Part) {
  const accept = (stage['input'] as { accept?: string[] }).accept ?? [];
  return <CheckRows titled label={c('theyCanSend')} readOnly={readOnly} rows={SENDS.map(([key, name]) => ({ key, label: translate('editor-inspector', name), icon: SEND_ICONS[key], on: accept.includes(key), disabled: accept.includes(key) && accept.length === 1 }))}
    onToggle={(key, on) => edit(current => { const now = (current['input'] as { accept: string[] }).accept; return { ...current, input: { ...(current['input'] as object), accept: on ? [...now, key] : now.filter(entry => entry !== key) } }; }, 'accept')} />;
}
type DrawInput = { blind?: boolean; start?: Drawing };
/** Just draw, or drawing blind and finishing a doodle, which can go together. */
export function DrawStep({ stage, edit, readOnly }: Part) {
  const input = stage['input'] as DrawInput; const [doodling, setDoodling] = useState(Boolean(input.start));
  const set = (change: (input: DrawInput) => DrawInput, field: string) => edit(current => ({ ...current, input: change(current['input'] as DrawInput) }), field);
  const without = (key: keyof DrawInput) => (now: DrawInput) => { const next = { ...now }; delete next[key]; return next; }; const plain = !input.blind && !doodling;
  return <><CheckRows label={c('howTheyDraw')} readOnly={readOnly} rows={[{ key: 'plain', label: s('justDraw'), icon: 'pencil', on: plain }, { key: 'blind', label: c('blind'), hint: s('blindHint'), icon: 'eye-off', on: Boolean(input.blind) }, { key: 'doodle', label: s('finishDoodle'), hint: s('doodleHint'), icon: 'brush', on: doodling }]}
    onToggle={(key, on) => { if (key === 'plain') { if (!plain) { setDoodling(false); set(now => without('start')(without('blind')(now)), 'draw-how'); } }
      else if (key === 'blind') set(on ? now => ({ ...now, blind: true }) : without('blind'), 'blind');
      else { setDoodling(on); if (!on) set(without('start'), 'start'); } }} />
    {doodling && !readOnly && <div className="walk-doodle"><DrawingPad value={input.start ?? emptyDrawing()} maxStrokes={60} label={translate('editor-fields', 'doodleLabel')} onChange={drawing => set(drawing.strokes.length ? now => ({ ...now, start: drawing }) : without('start'), 'start')} /></div>}</>;
}

// ---------- judging ----------
type Curve = 'even' | 'steep' | 'equal';
/** A box per place, or one amount shared out over them: then the boxes show what each place gets, and typing in one makes them your own again. */
export function PlacesStep({ value, onChange, readOnly }: { value: Places; onChange: (next: Places) => void; readOnly: boolean }) {
  const now = placePoints(value); const split = value.kind === 'split' ? value : null; const total = now.reduce((sum, entry) => sum + Number(entry), 0);
  return <><PlaceBoxes bare value={{ kind: 'list', pointsMilli: now }} onChange={next => onChange(split && next.kind === 'list' && next.pointsMilli.length !== now.length ? { ...split, places: next.pointsMilli.length } : next)} />
    <Chips titled label={s('shareOne')} value={split?.curve} readOnly={readOnly} choices={(['even', 'steep', 'equal'] as const satisfies readonly Curve[]).map(curve => ({ value: curve, label: s(`share_${curve}`) }))} onChange={curve => onChange({ kind: 'split', totalMilli: split?.totalMilli ?? String(total), places: now.length, curve })} />
    {split && <NumberBox label={s('together')} value={toPoints(split.totalMilli)} min={0} max={999_999} readOnly={readOnly} onChange={points => onChange({ ...split, totalMilli: toMilli(points) })} />}</>;
}
export const judgedTitle = (stage: Stage) => s(({ criteria: 'judgeOn', player: 'howMuch', places: 'placesGet' } as const)[judgingOf(stage)]);
export function JudgedStep({ stage, edit, readOnly }: Part) {
  const way = judgingOf(stage); const { max, places } = judged(stage);
  if (way === 'places') return <PlacesStep value={places!} readOnly={readOnly} onChange={next => edit(current => setPlaces(current, next), 'places')} />;
  if (way === 'player') return <PointChips label={s('atMost')} value={toPoints(max)} onChange={value => edit(current => current.kind === 'challenge' ? { ...current, maxAwardMilli: toMilli(value) } : { ...current, scoring: { ...scoringOf(current), maxAwardMilli: toMilli(value) } }, 'points')} />;
  const count = ((stage['criteria'] as JudgingCriterion[] | undefined) ?? []).length;
  return <div className="walk-criteria"><div className="walk-heads" aria-hidden="true"><span>{s('category')}</span><span>{c('points')}</span></div><JudgedPoints stage={stage} edit={edit} titled={false} addShown /><p className="calm-note">{count >= MAX_CRITERIA ? s('mostCategories', { count }) : s('categoryNote')}</p></div>;
}


