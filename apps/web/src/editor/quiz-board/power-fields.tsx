import { everybodyAnswers, powerWorks, QUIZ_BOARD_LIMITS, QUIZ_BOARD_POWERS, squareAt, surpriseOn, type QuizBoard, type QuizBoardPlace, type QuizBoardPowerKind } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { POWERS } from '../../quiz-board/powers.js';
import { StepperRow } from '../../ui/stepper-row.js';
import { Icon } from '../controls/icons.js';
import { Two } from './answering.js';
import { filled, hiddenPowers, surpriseOf, withSquare, withSurprise, withSurpriseOn } from './board-edits.js';

type Edit = (board: QuizBoard, field: string) => void;
type OwnWords = { name?: string | undefined; text?: string | undefined };
export const powersText = (board: QuizBoard, t: ReturnType<typeof useTexts<'quiz-board-editor'>>) => { const count = hiddenPowers(board); return count ? t('powersHidden', { count }) : t('powersNone'); };

/** The ten power-ups as tiles. With *Everybody answers* only those that work then are there. */
function PowerTiles({ board, label, chosen, onPick }: { board: QuizBoard; label: string; chosen: readonly QuizBoardPowerKind[]; onPick: (kind: QuizBoardPowerKind) => void }) {
  const say = useTexts('quiz-board');
  return <div className="qbe-powers" role="group" aria-label={label}>{QUIZ_BOARD_POWERS.filter(kind => powerWorks(board, kind)).map(kind => <button key={kind} type="button" className="ui-press" aria-pressed={chosen.includes(kind)} title={kind === 'allin' ? undefined : say(POWERS[kind].line)} onClick={() => onPick(kind)}>
    <span><Icon name={POWERS[kind].icon} size={20} /></span><b>{say(POWERS[kind].name)}</b></button>)}</div>;
}
/** The maker's own: what it is called and what to do. */
function OwnFields({ own, onChange }: { own: OwnWords; onChange: (own: OwnWords) => void }) {
  const t = useTexts('quiz-board-editor');
  return <div className="qbe-own"><label>{t('ownName')}<input maxLength={QUIZ_BOARD_LIMITS.powerName} placeholder={t('ownExample')} value={own.name ?? ''} onChange={event => onChange({ ...own, name: event.target.value })} /></label>
    <label>{t('ownText')}<input maxLength={QUIZ_BOARD_LIMITS.powerText} value={own.text ?? ''} onChange={event => onChange({ ...own, text: event.target.value })} /></label></div>;
}
const words = ({ name, text }: OwnWords) => ({ ...(name ? { name } : {}), ...(text ? { text } : {}) });

/** What lies under one square (canvas page 70: Tap a square). */
export function SquarePower({ board, place, onChange }: { board: QuizBoard; place: QuizBoardPlace; onChange: Edit }) {
  const t = useTexts('quiz-board-editor'); const say = useTexts('quiz-board'); const now = squareAt(board, place)?.power; const works = now && powerWorks(board, now.kind) ? now : undefined; const field = `square-${place.category}-${place.row}-power`;
  if (surpriseOn(board)) return <div className="qbe-power"><b>{t('power')}</b><p className="hint">{t('powersSurprise')}</p></div>;
  return <div className="qbe-power"><b>{t('power')}</b><PowerTiles board={board} label={t('power')} chosen={works ? [works.kind] : []} onPick={kind => onChange(withSquare(board, place, { power: works?.kind === kind ? undefined : { kind } }), field)} />
    {works?.kind === 'own' && <OwnFields own={works} onChange={own => onChange(withSquare(board, place, { power: { kind: 'own', ...words(own) } }), field)} />}
    <p className="hint">{works ? `${works.kind === 'own' ? say('powerOwnLine') : say(POWERS[works.kind].line, { name: '…' })}${works.kind === 'own' ? '.' : /[.!?]$/.test(say(POWERS[works.kind].line, { name: '…' })) ? '' : '.'} ${t(works.kind === 'lucky' ? 'luckyNoQuestion' : 'hiddenUntil')}` : t('powerNoneYet')}{everybodyAnswers(board) && <><br />{t('powersForAll')}</>}</p></div>;
}

/** The maker chooses the squares, or the app hides them anew every game (canvas page 70: Power-ups). */
export function PowerFields({ board, onChange }: { board: QuizBoard; onChange: Edit }) {
  const t = useTexts('quiz-board-editor'); const on = surpriseOn(board); const surprise = surpriseOf(board);
  return <div className="qbe-power is-wide"><Two label={t('powers')} value={on ? 'surprise' : 'choose'} options={[{ value: 'choose', label: t('iChoose') }, { value: 'surprise', label: t('surprise') }]} onChange={value => onChange(withSurpriseOn(board, value === 'surprise'), 'powers')} />
    {on ? <><StepperRow label={t('howMany')} value={surprise.count} min={1} max={Math.max(1, filled(board).all)} onChange={count => onChange(withSurprise(board, { count }), 'powers-count')} />
      <b>{t('whichOnes')}</b><PowerTiles board={board} label={t('whichOnes')} chosen={surprise.kinds} onPick={kind => onChange(withSurprise(board, { kinds: QUIZ_BOARD_POWERS.filter(entry => entry === kind ? !surprise.kinds.includes(kind) : surprise.kinds.includes(entry)) }), 'powers-kinds')} />
      {surprise.kinds.includes('own') && <OwnFields own={surprise.own ?? {}} onChange={own => onChange(withSurprise(board, { own: words(own) }), 'powers-own')} />}<p className="hint">{t('surpriseHint')}</p></> : <p className="hint">{t('chooseHint')}</p>}
    {everybodyAnswers(board) && <p className="hint">{t('powersForAll')}</p>}</div>;
}
