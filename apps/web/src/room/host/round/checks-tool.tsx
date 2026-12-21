import { useState } from 'react';
import { defaultLook, type RoomSnapshot } from '@party/contracts';
import { Icon } from '../../../presentation/icons.js';
import { Avatar } from '../../../players/avatar.js';
import { translate, useTexts } from '../../../i18n/texts.js';
import { teamName } from '../../teams.js';
import { ToolFrame, ToolSegments } from './tool-frame.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Send = (type: string, extra?: Record<string, unknown>) => void;

/**
 * Check the answers (board HT_tools · Check): every answer of a revealed quiz or ordering round, All / Wrong / Right;
 * Count as correct, Not correct, and Undo on what the host overruled. The answer's points, the totals and the end
 * awards follow (score.verdict).
 */
export function ChecksTool({ state, stage, disabled, send }: { state: RoomSnapshot; stage: Stage; disabled: boolean; send: Send }) {
  const t = useTexts('round-tools');
  const [filter, setFilter] = useState<'all' | 'wrong' | 'right'>('all');
  const answers = stage.reveal!.answers!; const input = stage.input;
  const counts = (answer: typeof answers[number]) => answer.verdict ?? answer.correct;
  const right = answers.filter(counts).length;
  const label = (key: string) => input?.kind === 'choice' ? input.options.find(option => option.key === key)?.label ?? key : input?.kind === 'order' ? input.items.find(item => item.key === key)?.label ?? key : key;
  const shown = answers.filter(answer => filter === 'all' || (filter === 'right') === Boolean(counts(answer)));
  return <ToolFrame icon="square-check-big" title={t('checks')} meta={String(answers.length)} note={t('checksNote')}>
    <ToolSegments label={t('checks')} value={filter} onChange={setFilter}
      options={[{ key: 'all', text: t('filterAll', { count: answers.length }) }, { key: 'wrong', text: t('filterWrong', { count: answers.length - right }) }, { key: 'right', text: t('filterRight', { count: right }) }]} />
    <ul className="rt-rows">{shown.map(answer => {
      const player = answer.playerId ? state.players.find(candidate => candidate.id === answer.playerId) : undefined;
      const name = answer.teamId ? teamName(state, answer.teamId) : player?.displayName ?? translate('play', 'formerPlayer');
      const given = answer.choiceKey ? label(answer.choiceKey) : answer.keys ? answer.keys.map(label).join(' → ') : '—';
      const ok = Boolean(counts(answer)); const overruled = answer.verdict !== null;
      const verdict = (correct: boolean | null) => send('score.verdict', { submissionId: answer.submissionId, correct });
      return <li key={answer.submissionId} className="rt-row rt-check" data-overruled={overruled || undefined}>
        <div className="rt-row-line">{answer.teamId ? <span className="rt-team-face" aria-hidden="true">{name.slice(0, 1)}</span> : <Avatar look={player?.look ?? defaultLook(answer.playerId ?? answer.submissionId)} size={28} />}
          <span className="rt-answer-text"><span className="rt-answer-name">{name}</span>
            <span className={`rt-verdict ${ok ? 'is-right' : 'is-wrong'}`}><Icon name={ok ? 'check' : 'x'} size={12} /><span className="rt-verdict-given">{given}</span>
              {overruled && <span className="rt-verdict-note">· {t(answer.verdict ? 'countedByYou' : 'rejectedByYou')}</span>}</span></span>
          {overruled ? <button type="button" className="rt-chip rt-chip-line" disabled={disabled} aria-label={t('undoFor', { name })} onClick={() => verdict(null)}>{t('undo')}</button>
            : <button type="button" className="rt-chip rt-chip-line" disabled={disabled} aria-label={t(ok ? 'notCorrectFor' : 'countCorrectFor', { name })} onClick={() => verdict(!ok)}>{t(ok ? 'notCorrect' : 'countCorrect')}</button>}
        </div></li>; })}</ul>
  </ToolFrame>;
}
