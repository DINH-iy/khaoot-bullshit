import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { hasQuestion, QUIZ_BOARD_LIMITS, type SceneMedia, type YouTubeClip } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { Icon, type IconName } from '../controls/icons.js';
import { MediaLibraryDialog } from '../scene/fields/media-library.js';
import type { QuestionChange } from './board-edits.js';
import './board.css';

const KINDS = ['text', 'image', 'audio', 'video'] as const; type Kind = typeof KINDS[number];
const ICONS: Record<Kind, IconName> = { text: 'type', image: 'image', audio: 'music', video: 'video' };
interface Asked { question?: string | undefined; answer?: string | undefined; wrong?: string[] | undefined; media?: SceneMedia | undefined; youtube?: YouTubeClip | undefined }
/** What a question shows: only words, or a file from the library with them. */
export const kindOf = (asked: Asked | null | undefined): Kind => asked?.youtube ? 'video' : asked?.media?.kind ?? 'text';

/**
 * What is asked and the answer, for a square and for the last question. Enter goes from the question to the answer and then
 * on, so a board can be typed without the mouse. `choices`: everybody answers, so wrong answers can be given to choose from.
 */
export function QuestionFields({ asked, about, field, onChange, onNext, onAnswer, choices = false, start = false, children }: { asked: Asked | null | undefined; /** Which question this is, for the media library. */ about: string; field: string;
  onChange: (change: QuestionChange, field: string) => void; onNext: () => void; onAnswer?: ((on: boolean) => void) | undefined; choices?: boolean; /** The question has the focus as it opens. */ start?: boolean; children?: ReactNode }) {
  const t = useTexts('quiz-board-editor'); const box = useRef<HTMLDivElement>(null); const question = useRef<HTMLTextAreaElement>(null); const answer = useRef<HTMLInputElement>(null); const [picking, setPicking] = useState<Exclude<Kind, 'text'> | null>(null); const kind = kindOf(asked);
  useEffect(() => { if (start) question.current?.focus(); }, [start, field]);
  const pick = (change: QuestionChange) => { onChange(change, `${field}-media`); setPicking(null); };
  return <div className="qbe-fields" ref={box}>{children}
    <div className="qbe-kinds" role="group" aria-label={t('kinds')}>{KINDS.map(value => <button key={value} type="button" className="ui-press" aria-pressed={kind === value} title={value !== 'text' && kind === value ? t('chooseOther') : undefined}
      onClick={() => { if (value !== 'text') setPicking(value); else if (kind !== 'text') pick({ media: undefined, youtube: undefined }); }}><span><Icon name={ICONS[value]} size={26} /></span><b>{t(`kind_${value}`)}</b></button>)}</div>
    <label>{t('question')}<textarea ref={question} rows={3} maxLength={QUIZ_BOARD_LIMITS.question} value={asked?.question ?? ''} onFocus={() => onAnswer?.(false)} onKeyDown={onEnter(() => answer.current?.focus())}
      onChange={event => onChange({ question: event.target.value.replace(/\n/g, ' ') }, `${field}-question`)} /></label>
    <label>{t('answer')}<input ref={answer} maxLength={QUIZ_BOARD_LIMITS.answer} value={asked?.answer ?? ''} onFocus={() => onAnswer?.(true)} onKeyDown={onEnter(() => { const wrong = box.current?.querySelector<HTMLElement>('.qbe-wrong input'); if (wrong) wrong.focus(); else onNext(); })}
      onChange={event => onChange({ answer: event.target.value }, `${field}-answer`)} /></label>
    <p className="hint">{t(hasQuestion(asked) && !asked?.answer ? 'noAnswer' : asked?.answer && !hasQuestion(asked) ? 'noQuestion' : 'onlyYou')}</p>
    {choices && <WrongAnswers key={field} wrong={asked?.wrong ?? []} onChange={wrong => onChange({ wrong }, `${field}-wrong`)} onNext={onNext} onFocus={() => onAnswer?.(false)} />}
    {picking && <MediaLibraryDialog into={box.current?.closest('dialog')} only={picking} title={t(`kind_${picking}`)} context={about} current={asked?.media?.id}
      scene={{ media: asked?.media, clip: asked?.youtube, onMedia: ({ zoomOut: _zoom, ...media }) => pick({ media }), onYouTube: youtube => pick({ youtube }) }} onClose={() => setPicking(null)} />}</div>;
}
const onEnter = (run: () => void) => (event: KeyboardEvent) => { if (event.key !== 'Enter' || event.nativeEvent.isComposing) return; event.preventDefault(); event.stopPropagation(); run(); };

/** The wrong answers phones choose from next to the right one. The fields stay where they are while one of them is emptied. */
function WrongAnswers({ wrong, onChange, onNext, onFocus }: { wrong: string[]; onChange: (wrong: string[]) => void; onNext: () => void; onFocus: () => void }) {
  const t = useTexts('quiz-board-editor'); const [typed, setTyped] = useState(wrong); const fields = useRef<HTMLDivElement>(null); const filled = (list: string[]) => list.filter(text => text?.trim());
  // Changed somewhere else (undone, another window): what is on the board counts.
  const shown = filled(typed).join('\n') === wrong.join('\n') ? typed : wrong;
  return <div className="qbe-wrong" ref={fields} role="group" aria-label={t('wrongAnswers')}><b>{t('wrongAnswers')}</b>{Array.from({ length: QUIZ_BOARD_LIMITS.wrong }, (_, index) => <input key={index} aria-label={t('wrongN', { number: index + 1 })} maxLength={QUIZ_BOARD_LIMITS.answer} value={shown[index] ?? ''} onFocus={onFocus}
    onKeyDown={onEnter(() => { const next = shown[index]?.trim() ? fields.current?.querySelectorAll('input')[index + 1] : undefined; if (next) next.focus(); else onNext(); })}
    onChange={event => { const next = Array.from({ length: QUIZ_BOARD_LIMITS.wrong }, (_, at) => at === index ? event.target.value : shown[at] ?? ''); setTyped(next); onChange(filled(next)); }} />)}<p className="hint">{t('wrongHint')}</p></div>;
}
