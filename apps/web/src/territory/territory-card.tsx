import { TerritoryPick } from '../while-playing/territory-pick.js';
import { useEffect, useState } from 'react';
import type { GeoPoint, RoomSnapshot, TerritoryView } from '@party/contracts';
import { useTexts } from '../i18n/texts.js';
import { useLanguage } from '../i18n/language.js';
import { asGameLanguage } from '../i18n/game-language.js';
import { Icon } from '../presentation/icons.js';
import { formatPoints } from '../room/results.js';
import type { MapPin } from '../maps/types.js';
import { TERRITORY_GOLD, TerritoryMap, teamById, teamLetter } from './territory-map.js';
import { formatAmount, fromSlider, inLanguage, nameOf, ownerLine, regionName, sliderRange, stepHeading, toSlider, valueText, type BattleValue } from './territory-words.js';
import './territory.css';

/** The map fills the screen while a team picks: its countries stay under the question. */
const PICK_PADDING = { top: 230, right: 60, bottom: 50, left: 60 };

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Send = (type: string, extra?: Record<string, unknown>) => void;
type Team = TerritoryView['teams'][number];
interface CardProps { state: RoomSnapshot; stage: Stage; view: TerritoryView; screen: boolean; remaining: number | null; disabled: boolean; send: Send }

const clock = (ms: number | null) => { if (ms === null) return null; const seconds = Math.ceil(ms / 1000); return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`; };
const running = (view: TerritoryView) => view.phase === 'pick' || view.phase === 'battle' || view.phase === 'tiebreak';

/**
 * Territory's step after a team round, and its end (page 44 boards 14–25, page 48 boards 15–19): on the shared screen
 * the map with every team's land, who moves or the battle's question, and the teams on the right; on a phone what this
 * player can do now: pick, guess, answer for the team, or watch.
 */
export function TerritoryCard(props: CardProps) {
  return props.screen ? <TerritoryScreen {...props} /> : <TerritoryPhone {...props} />;
}

function TeamDot({ team, size = 30 }: { team: Team | undefined; size?: number }) {
  return <span className="terr-dot" style={{ background: team?.color ?? '#71717a', width: size, height: size }} aria-hidden="true">{teamLetter(team)}</span>;
}

// ---------- the shared screen (boards 16, 21, 23, 25; 46/12) ----------
function TerritoryScreen({ state, stage, view, remaining }: CardProps) {
  const t = useTexts('territory'); const language = asGameLanguage(useLanguage()) ?? 'en';
  const head = stepHeading(view, language, t); const battle = view.battle?.number ? view.battle : undefined;
  const gold = view.phase === 'pick' ? view.candidates : [];
  const focus = view.phase === 'end' ? null : view.target ?? null;
  const fighting = battle ? [battle.attacker, battle.defender] : [];
  const rows = view.phase === 'end' && view.end ? view.end.map(row => ({ team: teamById(view, row.teamId), row }))
    : (battle ? fighting.map(id => teamById(view, id)) : view.teams).map(team => ({ team, row: undefined }));
  const pins: MapPin[] = battle?.question.kind === 'pin' && battle.answers ? [
    ...battle.answers.flatMap(answer => answer.value && 'at' in answer.value ? [{ id: `team:${answer.teamId}`, at: answer.value.at, color: teamById(view, answer.teamId)?.color ?? '#fff', label: teamLetter(teamById(view, answer.teamId)) }] : []),
    ...(battle.answer && 'at' in battle.answer ? [{ id: 'answer', at: battle.answer.at, color: TERRITORY_GOLD, label: '★' }] : []),
  ] : [];
  const others = view.teams.filter(team => !fighting.includes(team.teamId));
  const pill = view.phase === 'end' ? t('pillEnd') : battle && !battle.winner ? (others.length ? t('pillGuess', { teams: others.map(team => team.name).join(', ') }) : t('pillRules'))
    : view.phase === 'pick' ? t('pillGold') : view.bonus?.length ? t('pillBonus', { team: teamById(view, view.bonus[0]!.teamId)?.name ?? '', region: regionName(view.bonus[0]!.region, t), points: view.regionBonus ?? 0 }) : t('pillRules');
  // While a team picks its country: the frame every round has while people play (page 64).
  if (view.phase === 'pick' && view.mover) return <section className="stage-card terr-card is-screen is-picking" aria-labelledby="terr-heading"><TerritoryPick state={state} stage={stage} team={teamById(view, view.mover)?.name ?? ''} remaining={remaining} map={<TerritoryMap view={view} screen gold={gold} focus={focus} pins={pins} padding={PICK_PADDING} />} /></section>;
  return <section className="stage-card terr-card is-screen" aria-labelledby="terr-heading">
    <TerritoryMap view={view} screen gold={gold} focus={focus} pins={pins} />
    <div className="terr-head">
      <p className="terr-chip"><Icon name="globe" />{head.chip}</p>
      <h2 id="terr-heading">{head.heading}</h2>
      <p className="terr-line">{head.line}</p>
      {battle?.question.kind === 'choice' && battle.question.choices && <ol className="terr-choices">{battle.question.choices.map((choice, index) =>
        <li key={index} className={battle.answer && 'choice' in battle.answer && battle.answer.choice === index ? 'is-right' : ''}><span>{String.fromCharCode(65 + index)}</span>{inLanguage(choice, language)}</li>)}</ol>}
    </div>
    <div className="terr-side">
      {running(view) && remaining !== null ? <p className="terr-clock" role="timer">{clock(remaining)}</p> : view.phase === 'end' ? <p className="terr-clock">{t('afterRounds', { count: view.round })}</p> : null}
      <ol className="terr-teams">{rows.map(({ team, row }, index) => {
        if (!team) return null;
        const answered = battle?.answered.find(entry => entry.teamId === team.teamId);
        const sub = row ? [(row.countries === 1 ? t('countryOne') : t('countries', { count: row.countries })), `+${formatPoints(row.amountMilli)}`, ...row.regions.map(region => regionName(region, t))].join(' · ')
          : battle ? (battle.winner ? t(battle.winner === team.teamId ? 'wonIt' : 'lostIt') : battle.locked.includes(team.teamId) ? t('answerIn') : t('haveGuess', { count: answered?.count ?? 0, of: answered?.of ?? 0 }))
          : `${team.teamId === view.mover ? `${t('moves')} · ` : ''}${(team.countries === 1 ? t('countryOne') : t('countries', { count: team.countries }))}`;
        const role = battle && !row ? (team.teamId === battle.attacker ? t('attacks') : t('defends')) : null;
        return <li key={team.teamId} className={`${team.teamId === view.mover && !battle && !row ? 'is-moving' : ''}${row && index === 0 ? ' is-first' : ''}`}>
          {row && <span className="terr-rank">{index + 1}</span>}<TeamDot team={team} />
          <span className="terr-team-text"><strong>{t('teamName', { team: team.name })}</strong><small>{role ? `${role} · ${sub}` : sub}</small></span>
          {battle && !row && battle.locked.includes(team.teamId) && !battle.winner ? <Icon name="check" className="terr-ok" /> : row ? <b style={{ color: team.color }}>{t(index === 0 ? 'first' : index === 1 ? 'second' : index === 2 ? 'third' : 'later', { place: index + 1 })}</b>
            : !battle ? <b style={{ color: team.color }}>{team.countries}</b> : null}
        </li>;
      })}</ol>
    </div>
    <p className="terr-pill">{pill}</p>
  </section>;
}

// ---------- the phones (boards 14, 17, 18, 20, 22, 24; 48/15–17) ----------
function TerritoryPhone({ state, stage, view, remaining, disabled, send }: CardProps) {
  const t = useTexts('territory'); const language = asGameLanguage(useLanguage()) ?? 'en';
  const self = state.role === 'player' ? state.selfPlayerId : null;
  const own = view.teams.find(team => self && team.members.includes(self));
  const mover = teamById(view, view.mover);
  const battle = view.battle?.number ? view.battle : undefined;
  const fighting = Boolean(battle && own && (own.teamId === battle.attacker || own.teamId === battle.defender));
  const [chosen, setChosen] = useState<string | null>(view.ownVote ?? null);
  useEffect(() => setChosen(view.ownVote ?? null), [view.ownVote, view.round]);
  const head = stepHeading(view, language, t);
  const timer = running(view) ? clock(remaining) : null;
  const playerName = (id: string | null | undefined) => state.players.find(player => player.id === id)?.displayName ?? '';
  // Taking turns (page 49, board 19): who picks for this player's team now.
  const picker = view.pickers?.find(entry => entry.teamId === own?.teamId)?.playerId ?? null;
  const turnLine = view.turns ? t('turnOfTurns', { turn: view.round, of: view.turns }) : '';
  const top = (title: string, line: string, team: Team | undefined = own) => <div className="terr-top">
    <TeamDot team={team} size={52} /><span><strong>{title}</strong><small>{line}</small></span>{timer && <b role="timer">{timer}</b>}</div>;

  if (view.phase === 'end' && state.arcade) return <ArcadeEnd state={state} view={view} own={own} />;
  if (view.phase === 'end') {
    const row = view.end?.find(entry => entry.teamId === own?.teamId);
    return <section className="stage-card terr-card is-phone" aria-labelledby="terr-heading">
      <TerritoryMap view={view} screen={false} />
      {top(head.heading, head.line, teamById(view, view.end?.[0]?.teamId))}
      {row && <div className="terr-sheet"><h2 id="terr-heading">{t('yourTeamCountries', { count: row.countries })}</h2><p>{t('pointsEach', { points: formatPoints(row.amountMilli) })}</p></div>}
    </section>;
  }
  if (view.phase === 'tiebreak' && view.tiebreak) return <TiebreakPhone {...{ state, stage, view, remaining, disabled, send, screen: false }} tie={view.tiebreak} own={own} top={top} />;
  // The moving team taps a gold country; its captain, this turn's picker (or the team's votes) takes it (board 14; 49/19).
  if (view.phase === 'pick' && own && own.teamId === view.mover) {
    const tap = (code: string) => { if (!view.candidates.includes(code) || disabled) return; setChosen(code); if (!view.captain) send('territory.pick', { stageRunId: stage.id, code }); };
    const votes = view.votes ?? [];
    const line = picker ? [turnLine, view.nextPicker ? (view.nextPicker === self ? t('nextTurnYou') : t('nextTurnIs', { name: playerName(view.nextPicker) })) : ''].filter(Boolean).join(' · ')
      : view.why === 'comeback' ? t('pickAny') : view.why === 'turns' ? t('yourTurnLine') : t('youWonLine');
    const title = picker ? (picker === self ? t('youPickFor', { team: own.name }) : t('picksFor', { name: playerName(picker), team: own.name })) : t('yourMove');
    // What the rest of the team would take (board 19: “Joris and Sam would take Switzerland. That is a battle with Blue.”).
    const others = (view.teamVotes ?? []).filter(entry => entry.playerId !== self);
    const wanted = others.length ? [...new Set(others.map(entry => entry.code))].sort((a, b) => others.filter(entry => entry.code === b).length - others.filter(entry => entry.code === a).length)[0]! : null;
    const would = wanted ? `${t('wouldTake', { names: others.filter(entry => entry.code === wanted).map(entry => playerName(entry.playerId)).join(` ${t('and')} `), country: nameOf(wanted, language) })} ${view.owners[wanted] ? t('thatIsBattle', { team: teamById(view, view.owners[wanted])?.name ?? '' }) : t('thatIsFree')}` : '';
    return <section className="stage-card terr-card is-phone" aria-labelledby="terr-heading">
      <TerritoryMap view={view} screen={false} gold={view.candidates} focus={chosen} onTap={tap} />
      {top(title, line)}
      <p className="terr-legend"><Icon name="hand" />{t('goldLegend')}</p>
      <div className="terr-bottom">
        {would && <p className="terr-would">{would}</p>}
        {chosen && <p className="terr-chosen"><span style={{ background: TERRITORY_GOLD }} />{nameOf(chosen, language)} · {ownerLine(view, chosen, own.teamId, t)}{votes.find(vote => vote.key === chosen) ? ` · ${(votes.find(vote => vote.key === chosen)!.count === 1 ? t('voteOne') : t('votes', { count: votes.find(vote => vote.key === chosen)!.count }))}` : ''}</p>}
        <h2 id="terr-heading" className="visually-hidden">{t('yourMove')}</h2>
        {view.captain ? <button type="button" className="terr-take" disabled={!chosen || disabled} onClick={() => chosen && send('territory.pick', { stageRunId: stage.id, code: chosen, take: true })}>
          <Icon name="flag" />{chosen ? t('take', { country: nameOf(chosen, language) }) : t('tapGold')}</button>
          : <p className="terr-take is-quiet" role="status"><Icon name={chosen ? 'check' : 'hand'} />{chosen ? (picker ? t('pickerTakes', { name: playerName(picker) }) : t(own.captainId ? 'captainTakes' : 'teamVotes')) : t('tapGold')}</p>}
      </div>
    </section>;
  }
  if (view.phase === 'pick') {
    // No land left (board 17): a round won brings a team back.
    if (own && own.countries === 0 && Object.keys(view.owners).length) return <section className="stage-card terr-card is-phone" aria-labelledby="terr-heading">
      <TerritoryMap view={view} screen={false} />
      {top(t('noLand', { team: own.name }), t('stillIn'))}
      <div className="terr-sheet"><span className="terr-sheet-icon"><Icon name="flag" /></span><h2 id="terr-heading">{t('comeBackTitle')}</h2><p>{t('comeBackText')}</p></div>
    </section>;
    // The other teams guess where it goes (board 48/15): +50 each when right.
    const counts = view.guesses ?? [];
    return <section className="stage-card terr-card is-phone" aria-labelledby="terr-heading">
      <TerritoryMap view={view} screen={false} gold={view.candidates} focus={view.ownGuess ?? null} onTap={own ? code => !disabled && view.candidates.includes(code) && send('territory.pick', { stageRunId: stage.id, code }) : undefined} />
      {top(t('choosing', { team: mover?.name ?? '' }), [view.why === 'turns' ? t('theirTurn') : t('theyWereBest'), turnLine].filter(Boolean).join(' · '), mover)}
      {own && <div className="terr-sheet">
        <div className="terr-sheet-head"><span className="terr-sheet-icon"><Icon name="eye" /></span><span><h2 id="terr-heading">{t('whereGo')}</h2><p>{t('whereGoText', { points: 50 })}</p></span></div>
        <ul className="terr-options">{view.candidates.slice(0, 6).map(code => { const owner = teamById(view, view.owners[code]); const count = counts.find(entry => entry.key === code)?.count ?? 0;
          return <li key={code}><button type="button" aria-pressed={view.ownGuess === code} disabled={disabled} onClick={() => send('territory.pick', { stageRunId: stage.id, code })}>
            <TeamDot team={owner} size={28} /><span><strong>{nameOf(code, language)}</strong><small>{ownerLine(view, code, own.teamId, t)}</small></span>{count > 0 && <b>{count === 1 ? t('voteOne') : t('votes', { count })}</b>}</button></li>; })}</ul>
      </div>}
    </section>;
  }
  if (view.phase === 'battle' && battle && fighting && own) return <BattlePhone {...{ state, stage, view, remaining, disabled, send, screen: false }} battle={battle} own={own} top={top} />;
  if (view.phase === 'battle' && battle) {
    // Not their fight (board 24): guess who wins, +50.
    const attacker = teamById(view, battle.attacker); const defender = teamById(view, battle.defender);
    return <section className="stage-card terr-card is-phone" aria-labelledby="terr-heading">
      <TerritoryMap view={view} screen={false} focus={view.target} />
      {top(t('battleFor', { country: nameOf(view.target, language) }), t('notYourFight'))}
      {own && <div className="terr-sheet">
        <div className="terr-sheet-head"><span className="terr-sheet-icon is-gold"><Icon name="swords" /></span><span><h2 id="terr-heading">{t('whoWins')}</h2><p>{t('whoWinsText', { points: 50 })}</p></span></div>
        <ul className="terr-options">{[attacker, defender].map((team, index) => team && <li key={team.teamId}><button type="button" aria-pressed={view.ownGuess === team.teamId} disabled={disabled}
          onClick={() => send('territory.winner', { stageRunId: stage.id, teamId: team.teamId })}><TeamDot team={team} size={28} /><span><strong>{t('teamName', { team: team.name })}</strong><small>{t(index === 0 ? 'attacks' : 'defends')}</small></span></button></li>)}</ul>
      </div>}
    </section>;
  }
  // A result: what happened (the move, the question, the battle).
  const answers = battle?.answers;
  return <section className="stage-card terr-card is-phone" aria-labelledby="terr-heading">
    <TerritoryMap view={view} screen={false} focus={view.target} />
    {top(head.chip, own ? t('teamName', { team: own.name }) : '')}
    <div className="terr-sheet">
      <h2 id="terr-heading">{head.heading}</h2><p>{head.line}</p>
      {battle && answers && <ul className="terr-answers">{answers.map(answer => <li key={answer.teamId}><TeamDot team={teamById(view, answer.teamId)} size={24} />
        <span>{teamById(view, answer.teamId)?.name}</span><b>{valueText(battle, answer.value, language, t)}</b></li>)}</ul>}
      {view.bonus?.map(bonus => <p key={`${bonus.teamId}:${bonus.region}`} className="terr-bonus"><Icon name="star" />{t('bonus', { team: teamById(view, bonus.teamId)?.name ?? '', region: regionName(bonus.region, t), points: view.regionBonus ?? 0 })}</p>)}
    </div>
  </section>;
}

/** A battle question on a fighting team's phone (boards 18, 20, 22): everyone picks, the team sees the picks, the captain locks in. */
function BattlePhone({ state, stage, view, disabled, send, battle, own, top }: CardProps & { battle: NonNullable<TerritoryView['battle']>; own: Team; top: (title: string, line: string, team?: Team) => React.ReactNode }) {
  const t = useTexts('territory'); const language = asGameLanguage(useLanguage()) ?? 'en';
  const question = battle.question; const locked = battle.locked.includes(own.teamId);
  const [number, setNumber] = useState<number | null>(battle.ownPick && 'number' in battle.ownPick ? battle.ownPick.number : null);
  const [pin, setPin] = useState<GeoPoint | null>(battle.ownPick && 'at' in battle.ownPick ? battle.ownPick.at : null);
  useEffect(() => { setNumber(null); setPin(null); }, [battle.number]);
  const answer = (value: BattleValue, lock = false) => !disabled && !locked && send('territory.answer', { stageRunId: stage.id, value, ...(lock ? { lock: true } : {}) });
  const pickedBy = (match: (value: BattleValue) => boolean) => (battle.teamPicks ?? []).filter(entry => match(entry.value)).map(entry => entry.playerId);
  const names = (ids: string[]) => ids.map(id => state.players.find(player => player.id === id)?.displayName ?? '').filter(Boolean).join(', ');
  const current: BattleValue | null = question.kind === 'number' ? (number !== null ? { number } : null) : question.kind === 'pin' ? (pin ? { at: pin } : null) : battle.ownPick ?? null;
  const pins: MapPin[] = question.kind === 'pin' ? [...(battle.teamPicks ?? []).flatMap((entry): MapPin[] => 'at' in entry.value && entry.playerId !== state.selfPlayerId ? [{ id: entry.playerId, at: entry.value.at, color: own.color, label: '', scale: 0.7 }] : []),
    ...(pin ? [{ id: 'own', at: pin, color: own.color, label: teamLetter(own), own: true }] : [])] : [];
  const picker = view.pickers?.find(entry => entry.teamId === own.teamId)?.playerId;
  const hint = view.captain ? t('youCaptain') : picker ? t('pickerLocks', { name: state.players.find(player => player.id === picker)?.displayName ?? '' }) : own.captainId ? t('captainLocks') : t('mostChosen');
  const range = sliderRange(question.unit);
  return <section className="stage-card terr-card is-phone" aria-labelledby="terr-heading">
    <TerritoryMap view={view} screen={false} focus={question.kind === 'pin' ? null : view.target} pins={pins}
      onPin={question.kind === 'pin' && !locked ? at => { setPin(at); answer({ at }); } : undefined} />
    {top(t('battleFor', { country: nameOf(view.target, language) }), t('questionOf', { number: battle.number, team: own.name }))}
    <div className="terr-bottom">
      <div className="terr-sheet terr-question">
        <h2 id="terr-heading">{inLanguage(question.text, language)}</h2><p>{question.kind === 'pin' ? t('tapToPin') : hint}</p>
        {question.kind === 'choice' && question.choices && <ul className="terr-options">{question.choices.map((choice, index) => { const by = pickedBy(value => 'choice' in value && value.choice === index);
          return <li key={index}><button type="button" aria-pressed={Boolean(battle.ownPick && 'choice' in battle.ownPick && battle.ownPick.choice === index)} disabled={disabled || locked} onClick={() => answer({ choice: index })}>
            <span className="terr-letter-key">{String.fromCharCode(65 + index)}</span><span><strong>{inLanguage(choice, language)}</strong></span>{by.length > 0 && <small className="terr-by">{names(by)}</small>}</button></li>; })}</ul>}
        {question.kind === 'number' && (question.unit === 'own'
          ? <input className="terr-number-input" type="number" inputMode="numeric" min={0} value={number ?? ''} disabled={locked} aria-label={t('yourNumber')} onChange={event => { const value = Number(event.target.value); if (Number.isFinite(value) && value >= 0) setNumber(value); }} onBlur={() => number !== null && answer({ number })} />
          : <div className="terr-slider"><output>{number === null ? '—' : formatAmount(number, question.unit, language)}</output>
            <input type="range" min={0} max={1000} step={1} value={Math.round(toSlider(number ?? fromSlider(0.5, question.unit), question.unit) * 1000)} disabled={locked} aria-label={t('yourNumber')}
              onChange={event => setNumber(fromSlider(Number(event.target.value) / 1000, question.unit))} onPointerUp={() => number !== null && answer({ number })} onKeyUp={() => number !== null && answer({ number })} />
            <span className="terr-ticks"><span>{formatAmount(range.min, question.unit, language)}</span><span>{formatAmount(range.max, question.unit, language)}</span></span></div>)}
      </div>
      {locked ? <p className="terr-take is-quiet" role="status"><Icon name="lock" />{t('lockedTeam')}</p>
        : view.captain ? <button type="button" className="terr-take is-accent" disabled={!current || disabled} onClick={() => current && answer(current, true)}><Icon name="lock" />{t('lockTeam')}</button>
        : question.kind === 'number' ? <button type="button" className="terr-take is-accent" disabled={number === null || disabled} onClick={() => number !== null && answer({ number })}><Icon name="check" />{t('sendGuess')}</button> : null}
    </div>
  </section>;
}

/**
 * The tie question at the end (owner, 23 Dec 2026): the teams level on the most countries answer one number question
 * about a country on the map, as in a battle (everyone sets the slider, the captain or picker locks in); the others watch.
 */
function TiebreakPhone({ state, stage, view, disabled, send, tie, own, top }: CardProps & { tie: NonNullable<TerritoryView['tiebreak']>; own: Team | undefined; top: (title: string, line: string, team?: Team) => React.ReactNode }) {
  const t = useTexts('territory'); const language = asGameLanguage(useLanguage()) ?? 'en';
  const head = stepHeading(view, language, t);
  const playing = Boolean(own && tie.teams.includes(own.teamId)); const locked = Boolean(own && tie.locked.includes(own.teamId));
  const [number, setNumber] = useState<number | null>(tie.ownPick && 'number' in tie.ownPick ? tie.ownPick.number : null);
  const unit = tie.question.unit; const range = sliderRange(unit);
  const answer = (value: number, lock = false) => !disabled && !locked && send('territory.answer', { stageRunId: stage.id, value: { number: value }, ...(lock ? { lock: true } : {}) });
  const names = (tie.teamPicks ?? []).filter(entry => entry.playerId !== state.selfPlayerId).map(entry => state.players.find(player => player.id === entry.playerId)?.displayName ?? '').filter(Boolean);
  return <section className="stage-card terr-card is-phone" aria-labelledby="terr-heading">
    <TerritoryMap view={view} screen={false} focus={tie.country} />
    {top(head.chip, head.line)}
    <div className="terr-bottom">
      <div className="terr-sheet terr-question">
        <h2 id="terr-heading">{head.heading}</h2>
        {playing ? <><p>{view.captain ? t('youCaptain') : names.length ? t('teamSet', { names: names.join(', ') }) : t('mostChosen')}</p>
          {unit === 'own' ? <input className="terr-number-input" type="number" inputMode="numeric" min={0} value={number ?? ''} disabled={locked} aria-label={t('yourNumber')} onChange={event => { const value = Number(event.target.value); if (Number.isFinite(value) && value >= 0) setNumber(value); }} onBlur={() => number !== null && answer(number)} />
            : <div className="terr-slider"><output>{number === null ? '—' : formatAmount(number, unit, language)}</output>
              <input type="range" min={0} max={1000} step={1} value={Math.round(toSlider(number ?? fromSlider(0.5, unit), unit) * 1000)} disabled={locked} aria-label={t('yourNumber')}
                onChange={event => setNumber(fromSlider(Number(event.target.value) / 1000, unit))} onPointerUp={() => number !== null && answer(number)} onKeyUp={() => number !== null && answer(number)} />
              <span className="terr-ticks"><span>{formatAmount(range.min, unit, language)}</span><span>{formatAmount(range.max, unit, language)}</span></span></div>}</>
          : <p>{t('tieWatch', { teams: tie.teams.map(id => teamById(view, id)?.name ?? '').join(', ') })}</p>}
      </div>
      {playing && (locked ? <p className="terr-take is-quiet" role="status"><Icon name="lock" />{t('lockedTeam')}</p>
        : view.captain ? <button type="button" className="terr-take is-accent" disabled={number === null || disabled} onClick={() => number !== null && answer(number, true)}><Icon name="lock" />{t('lockTeam')}</button>
        : <button type="button" className="terr-take is-accent" disabled={number === null || disabled} onClick={() => number !== null && answer(number)}><Icon name="check" />{t('sendGuess')}</button>)}
    </div>
  </section>;
}

/**
 * Territory as one game, its end on a phone (page 49, board 22): who won the map after how many turns, this player's place
 * and team, and every team with its countries and the regions it owns all of, by place (level teams share one, unless the
 * tie question decided it).
 */
function ArcadeEnd({ state, view, own }: { state: RoomSnapshot; view: TerritoryView; own: Team | undefined }) {
  const t = useTexts('territory'); const rows = view.end ?? [];
  const winner = view.tiebreak?.winner ?? rows[0]?.teamId;
  const placeOf = (row: typeof rows[number]) => 1 + rows.filter(other => other.countries > row.countries || (other.countries === row.countries && other.teamId === view.tiebreak?.winner && other.teamId !== row.teamId)).length;
  // Alone every team is one player named after them: their name, not “Team Mila”.
  const label = (team: Team | undefined) => !team ? '' : team.members.length === 1 && state.players.some(player => player.id === team.members[0] && player.displayName === team.name) ? team.name : t('teamName', { team: team.name });
  const ownRow = rows.find(row => row.teamId === own?.teamId); const ownPlace = ownRow ? placeOf(ownRow) : null;
  const mates = own && own.members.length > 1 ? own.members.map(id => state.players.find(player => player.id === id)?.displayName ?? '').filter(Boolean).join(', ') : '';
  const placeWord = (place: number) => t(place === 1 ? 'first' : place === 2 ? 'second' : place === 3 ? 'third' : 'later', { place });
  const top = teamById(view, winner);
  return <section className="stage-card terr-card is-phone" aria-labelledby="terr-heading">
    <TerritoryMap view={view} screen={false} />
    <div className="terr-top"><TeamDot team={top} size={52} /><span><strong>{t('endWins', { team: label(top) })}</strong><small>{t('afterTurns', { count: view.round })}</small></span>
      <b>{rows.find(row => row.teamId === winner)?.countries ?? 0}</b></div>
    <div className="terr-sheet">
      <h2 id="terr-heading">{ownRow ? (ownPlace === 1 ? t('youWonWith', { count: ownRow.countries }) : t('youCameWith', { place: placeWord(ownPlace!), count: ownRow.countries })) : t('chipEnd')}</h2>
      {mates && <p>{t('yourTeamIs', { names: mates })}</p>}
      <ol className="terr-end-list">{rows.map(row => { const team = teamById(view, row.teamId); const place = placeOf(row);
        return <li key={row.teamId} className={row.teamId === own?.teamId ? 'is-own' : undefined}>
          <span className="terr-rank">{place}</span><TeamDot team={team} size={30} />
          <span className="terr-team-text"><strong>{label(team)}</strong><small>{[row.countries === 1 ? t('countryOne') : t('countries', { count: row.countries }), ...row.regions.map(region => t('allOf', { region: regionName(region, t) }))].join(' · ')}</small></span>
          <b className={place === 1 ? 'is-gold' : undefined}>{placeWord(place)}</b></li>; })}</ol>
    </div>
  </section>;
}
