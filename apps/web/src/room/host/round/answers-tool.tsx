import type { RoomSnapshot, ShownAnswers } from '@party/contracts';
import { Icon, type IconName } from '../../../presentation/icons.js';
import { translate, useTexts } from '../../../i18n/texts.js';
import { teamName } from '../../teams.js';
import { ToolFrame } from './tool-frame.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Send = (type: string, extra?: Record<string, unknown>) => void;
type Card = ShownAnswers['entries'][number];

/**
 * Writing answers one at a time (board HT_tools · Answers): every answer in a row with who wrote it and where it is
 * (on screen, shown, skipped), and per row Show, Name and Skip, or Bring back. The one on screen is outlined; the big
 * button shows the next one.
 */
export function AnswersTool({ state, stage, disabled, send }: { state: RoomSnapshot; stage: Stage; disabled: boolean; send: Send }) {
  const t = useTexts('round-tools'); const a = useTexts('answers-scene');
  const answers = stage.answers!; const one = answers.layout === 'one'; const total = answers.entries.length;
  const kept = answers.entries.filter(card => !card.skipped).length;
  const shown = one ? answers.entries.filter((card, at) => at <= answers.index && !card.skipped).length : kept;
  const name = (card: Card) => card.teamId ? teamName(state, card.teamId) : card.playerId ? state.players.find(player => player.id === card.playerId)?.displayName ?? translate('play', 'formerPlayer') : null;
  const text = (card: Card) => card.content.kind === 'text' ? card.content.text : a(card.content.kind === 'drawing' ? 'drawing' : card.content.mediaKind === 'video' ? 'video' : 'picture');
  const show = (at: number) => send('answers.show', { stageRunId: stage.id, index: at });
  const card = (submissionId: string, change: Record<string, unknown>) => send('answers.card', { stageRunId: stage.id, submissionId, ...change });
  const chip = (key: string, icon: IconName, label: string, short: string, run: () => void) =>
    <button key={key} type="button" className="rt-chip rt-chip-line" title={label} aria-label={label} disabled={disabled} onClick={run}><Icon name={icon} size={13} />{short && <span aria-hidden="true">{short}</span>}</button>;
  return <ToolFrame icon="type" title={t('answers')} meta={t('shownOf', { count: shown, total: kept })} progress={kept ? shown / kept : 0} foot={t('answersFoot')}>
    {!total ? <p className="rt-empty">{a('none')}</p> : <ol className="rt-rows">{answers.entries.map((entry, at) => {
      const now = one && at === answers.index; const before = one && at < answers.index; const by = name(entry);
      const named = answers.names === 'shown' || (answers.names === 'host' && entry.named);
      const where = entry.skipped ? t('whereSkipped') : now ? t('whereOnScreen') : before ? (named && by ? t('whereShownNamed') : t('whereShown')) : '';
      const buttons = entry.skipped ? [chip('back', 'undo-2', t('bringBackN', { number: at + 1 }), t('bringBackShort'), () => card(entry.submissionId, { skipped: false }))]
        : [
          ...(one && !now && !before ? [chip('show', 'eye', t('showN', { number: at + 1 }), t('showShort'), () => show(at))] : []),
          ...(answers.names === 'host' && !entry.named && (now || !one) ? [chip('name', 'user', t('nameN', { number: at + 1 }), t('nameShort'), () => card(entry.submissionId, { named: true }))] : []),
          ...(!before ? [chip('skip', 'skip-forward', t('skipN', { number: at + 1 }), now || !one ? t('skipShort') : '', () => card(entry.submissionId, { skipped: true }))] : []),
        ];
      return <li key={entry.submissionId} className="rt-row rt-answer" data-open={now || undefined} data-faded={entry.skipped || undefined} aria-current={now || undefined}>
        <div className="rt-row-line"><span className="rt-num" aria-hidden="true">{at + 1}</span>
          <span className="rt-answer-text"><span className="rt-answer-words">{text(entry)}</span>
            <span className="rt-sub">{[by ? t('byName', { name: by }) : null, where || null].filter(Boolean).join(' · ')}</span></span>
          {buttons}</div>
      </li>; })}</ol>}
  </ToolFrame>;
}
