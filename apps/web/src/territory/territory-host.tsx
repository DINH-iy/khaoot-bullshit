import type { RoomSnapshot, TerritoryView } from '@party/contracts';
import { useTexts } from '../i18n/texts.js';
import { useLanguage } from '../i18n/language.js';
import { asGameLanguage } from '../i18n/game-language.js';
import { Icon } from '../presentation/icons.js';
import { teamById, teamLetter } from './territory-map.js';
import { inLanguage, nameOf, valueText } from './territory-words.js';
import './territory.css';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Send = (type: string, extra?: Record<string, unknown>) => void;

/**
 * The host's Territory panel (page 48, board 13: “In a battle: see both answers, ask another question, or decide
 * yourself”). The host also sees each team's live picks; Next decides a running pick or question as it stands.
 */
export function TerritoryHost({ stage, view, disabled, send }: { stage: Stage; view: TerritoryView; disabled: boolean; send: Send }) {
  const t = useTexts('territory'); const language = asGameLanguage(useLanguage()) ?? 'en';
  const mover = teamById(view, view.mover); const battle = view.battle?.number ? view.battle : undefined;
  const body = { stageRunId: stage.id };
  return <section className="rt-panel terr-host" aria-label={t('hostTitle')}>
    <h3><Icon name="flag" />{t('hostTitle')}</h3>
    {view.phase === 'pick' && <>
      <p>{t('hostWaiting', { team: mover?.name ?? '' })}</p>
      {(view.votes ?? []).length > 0 && <p className="hint">{(view.votes ?? []).map(vote => `${nameOf(vote.key, language)} (${vote.count})`).join(', ')}</p>}
      <p className="hint">{t('hostNextDecides')}</p>
      <div className="terr-host-row"><button type="button" className="small-button" disabled={disabled} onClick={() => send('territory.skip', body)}><Icon name="skip-forward" />{t('hostSkip')}</button></div>
    </>}
    {battle && <>
      <p><strong>{t('battleFor', { country: nameOf(view.target, language) })}</strong> · {t('questionN', { number: battle.number })}</p>
      <p className="hint">{inLanguage(battle.question.text, language)}</p>
      {battle.answer && <p>{t('rightAnswer', { answer: valueText(battle, battle.answer, language, t) })}</p>}
      <ul className="terr-host-answers">{[battle.attacker, battle.defender].map(teamId => { const team = teamById(view, teamId); const given = battle.answers?.find(answer => answer.teamId === teamId);
        return <li key={teamId}><span className="terr-dot" style={{ background: team?.color, width: 22, height: 22 }} aria-hidden="true">{teamLetter(team)}</span>{team?.name}
          <b>{given ? valueText(battle, given.value, language, t) : battle.locked.includes(teamId) ? t('answerIn') : t('haveGuess', { count: battle.answered.find(entry => entry.teamId === teamId)?.count ?? 0, of: battle.answered.find(entry => entry.teamId === teamId)?.of ?? 0 })}</b></li>; })}</ul>
      {!battle.winner && <div className="terr-host-row">
        <button type="button" className="small-button" disabled={disabled} onClick={() => send('territory.another', body)}><Icon name="refresh-cw" />{t('hostAnother')}</button>
        {[battle.attacker, battle.defender].map(teamId => <button key={teamId} type="button" className="small-button" disabled={disabled} onClick={() => send('territory.decide', { ...body, teamId })}>
          <Icon name="trophy" />{t('hostDecide', { team: teamById(view, teamId)?.name ?? '' })}</button>)}
      </div>}
      {battle.winner && <p>{t('hostWon', { team: teamById(view, battle.winner)?.name ?? '' })}</p>}
    </>}
    {view.phase === 'result' && !battle && <p>{view.taken === 'free' ? t('takes', { team: mover?.name ?? '', country: nameOf(view.target, language) }) : t('noMove')}</p>}
  </section>;
}
