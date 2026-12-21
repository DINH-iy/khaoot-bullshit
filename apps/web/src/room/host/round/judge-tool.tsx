import { useState } from 'react';
import type { PlayerLook, RoomSnapshot } from '@party/contracts';
import { Icon } from '../../../presentation/icons.js';
import { Avatar } from '../../../players/avatar.js';
import { useTexts } from '../../../i18n/texts.js';
import { ordinal } from '../../../i18n/ordinal.js';
import { formatPoints, pointsToMilli } from '../../results.js';
import { ToolFrame } from './tool-frame.js';
import { judgesTeams } from './which-tool.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Send = (type: string, extra?: Record<string, unknown>) => void;
type Challenge = NonNullable<Stage['challenge']>;
export interface Judged { id: string; name: string; color: string | null; look: PlayerLook | null }

/** Who the host judges: the teams of a team round (with their colour), otherwise the players (with their face). */
export function judgedRows(state: RoomSnapshot, stage: Stage): Judged[] {
  return judgesTeams(stage) ? stage.teams!.teams.filter(team => team.teamId).map(team => ({ id: team.teamId!, name: team.name, color: team.color, look: null }))
    : state.players.map(player => ({ id: player.id, name: player.displayName, color: null, look: player.look }));
}

export function JudgedFace({ entry, size = 30 }: { entry: Judged; size?: number }) {
  return entry.look ? <Avatar look={entry.look} size={size} /> : <span className="rt-team-face" aria-hidden="true" style={{ background: entry.color ?? undefined, width: size, height: size }}>{entry.name.slice(0, 1).toUpperCase()}</span>;
}

/** What a judged player or team got (the host's view): a team's is any of its members'. */
export function givenMilli(stage: Stage, id: string): string | null {
  const given = stage.challenge?.given ?? [];
  if (!judgesTeams(stage)) return given.find(row => row.playerId === id)?.amountMilli ?? null;
  const members = stage.teams!.teams.find(team => team.teamId === id)?.memberIds ?? [];
  return given.find(row => members.includes(row.playerId))?.amountMilli ?? null;
}
const judged = (stage: Stage, id: string) => (judgesTeams(stage) ? stage.challenge!.judgedTeamIds : stage.challenge!.judgedPlayerIds).includes(id);

/** The most points one judgment may give: the challenge's maximum, or its 1st place when that is more. */
export const judgeLimit = (challenge: Challenge) => challenge.placesMilli?.[0] && BigInt(challenge.placesMilli[0]) > BigInt(challenge.maxAwardMilli) ? challenge.placesMilli[0] : challenge.maxAwardMilli;

/** “+10 · 1st”, or “+8” when the points are no place's. */
export function givenText(challenge: Challenge, milli: string): string {
  const place = challenge.placesMilli?.indexOf(milli) ?? -1;
  return `+${formatPoints(milli)}${place >= 0 ? ` · ${ordinal(place + 1)}` : ''}`;
}

/** Sends one judgment: a player, or a team in a team round. */
export const judge = (send: Send, stage: Stage, id: string, amountMilli: string) =>
  send(judgesTeams(stage) ? 'stage.judgeTeam' : 'stage.judge', { stageRunId: stage.id, [judgesTeams(stage) ? 'teamId' : 'playerId']: id, amountMilli });

/**
 * The places as chips (1st · 10, 2nd · 6…) and the points to type, with Give; on the host's phone − and + around the
 * field and bigger targets. `give` false: the field gives on Enter (the photo card's points row).
 */
export function PointsPicker({ challenge, name, initial, disabled, onGive, give = true }: { challenge: Challenge; name: string; initial?: string | undefined; disabled: boolean; onGive: (milli: string) => void; give?: boolean }) {
  const t = useTexts('round-tools');
  const [text, setText] = useState(initial ?? '');
  const limit = judgeLimit(challenge); const max = Number(formatPoints(limit));
  const milli = pointsToMilli(text || '', false); const valid = text !== '' && milli !== null && BigInt(milli) <= BigInt(limit);
  const nudge = (by: number) => setText(String(Math.min(max, Math.max(0, (Number(text) || 0) + by))));
  return <div className="rt-points">
    {challenge.placesMilli && <div className="rt-places" role="group" aria-label={t('placeFor', { name })}>
      {challenge.placesMilli.map((amount, index) => <button key={index} type="button" className="rt-chip" disabled={disabled} onClick={() => onGive(amount)}>{t('placeChip', { place: ordinal(index + 1), points: formatPoints(amount) })}</button>)}</div>}
    <form className="rt-give" onSubmit={event => { event.preventDefault(); if (valid && milli) onGive(milli); }}>
      <button type="button" className="rt-step" aria-label={t('less')} disabled={disabled} onClick={() => nudge(-1)}><Icon name="minus" size={16} /></button>
      <input className="rt-field" type="text" inputMode="numeric" value={text} placeholder={give ? '0' : '—'} aria-label={t('pointsFor', { name })} title={t('pointsRange', { max })}
        onChange={event => setText(event.target.value.replace(/\D/g, '').slice(0, 6))} />
      <button type="button" className="rt-step" aria-label={t('more')} disabled={disabled} onClick={() => nudge(1)}><Icon name="plus" size={16} /></button>
      {give && <button type="submit" className="rt-chip rt-chip-accent" disabled={disabled || !valid}>{t('give')}</button>}
    </form>
  </div>;
}

/**
 * Judging (board HT_tools · Judging): one row per player or team. A judged row shows what it got (“+10 · 1st”) and
 * Change; the row being judged opens with the places, the points and Give. A judgment can change until the reveal
 * (page 40); Give the rest 0 judges everyone left.
 */
export function JudgeTool({ state, stage, disabled, send }: { state: RoomSnapshot; stage: Stage; disabled: boolean; send: Send }) {
  const t = useTexts('round-tools');
  const [changing, setChanging] = useState<string | null>(null); const [picked, setPicked] = useState<string | null>(null);
  const challenge = stage.challenge!; const rows = judgedRows(state, stage);
  const done = rows.filter(row => judged(stage, row.id)).length;
  // The open row: the one being changed, else the one the host picked, else the first still to judge.
  const open = changing ?? (picked && !judged(stage, picked) ? picked : rows.find(row => !judged(stage, row.id))?.id ?? null);
  const max = formatPoints(judgeLimit(challenge));
  // A challenge's judgments hold until its reveal; a writing, upload or drawing round is judged after its reveal, while it is on.
  const until = stage.kind === 'challenge' ? t('changeUntilReveal') : t('changeWhileOn');
  return <ToolFrame icon="gavel" title={t('givePoints')} meta={t('judgedOf', { done, total: rows.length })} progress={rows.length ? done / rows.length : 0}
    note={challenge.placesMilli ? t('judgeNote', { max }) : t('judgeNoteTyped', { max })} foot={until}
    footAction={done < rows.length && <button type="button" className="rt-button" disabled={disabled} onClick={() => send('stage.judgeRest', { stageRunId: stage.id })}>{t('giveRestZero')}</button>}>
    <ul className="rt-rows">{rows.map(row => {
      const given = givenMilli(stage, row.id); const isOpen = open === row.id; const isJudged = judged(stage, row.id);
      return <li key={row.id} className="rt-row" data-open={isOpen || undefined}>
        <div className="rt-row-line">
          <button type="button" className="rt-row-who" aria-expanded={isOpen} disabled={disabled} onClick={() => { if (isJudged) setChanging(isOpen ? null : row.id); else setPicked(row.id); }}>
            <JudgedFace entry={row} /><span className="rt-row-name">{row.name}</span></button>
          {isJudged ? <>
            <span className="rt-chip rt-chip-ok"><Icon name="check" size={12} />{given !== null ? givenText(challenge, given) : t('judgedShort')}</span>
            {!isOpen && <button type="button" className="rt-chip rt-chip-quiet rt-change" disabled={disabled} aria-label={t('changeFor', { name: row.name })} onClick={() => setChanging(row.id)}>{t('change')}</button>}
          </> : !isOpen && <span className="rt-chip rt-chip-line rt-not-judged">{t('notJudged')}</span>}
          {!isOpen && <Icon name="chevron-right" size={16} className="rt-row-chevron" />}
        </div>
        {isOpen && <PointsPicker key={`${row.id}:${given ?? ''}`} challenge={challenge} name={row.name} initial={given !== null && isJudged ? formatPoints(given) : ''} disabled={disabled}
          onGive={milli => { judge(send, stage, row.id, milli); setChanging(null); setPicked(null); }} />}
      </li>; })}</ul>
  </ToolFrame>;
}

/**
 * Judging categories (board HT_tools · Categories): the categories as a legend (given ones ticked), then a card per
 * player or team with a chip per category. A tap gives it, a second tap takes it back; several winners tie.
 */
export function CriteriaTool({ state, stage, disabled, send }: { state: RoomSnapshot; stage: Stage; disabled: boolean; send: Send }) {
  const t = useTexts('round-tools');
  const criteria = stage.challenge!.criteria!; const teams = judgesTeams(stage); const rows = judgedRows(state, stage);
  const winners = (criterion: typeof criteria[number]) => teams ? criterion.teamIds : criterion.playerIds;
  const given = criteria.filter(criterion => winners(criterion).length).length;
  const toggle = (criterion: typeof criteria[number], id: string) => { const now = winners(criterion);
    const next = now.includes(id) ? now.filter(other => other !== id) : [...now, id];
    send('stage.criterion', { stageRunId: stage.id, criterionKey: criterion.key, playerIds: teams ? [] : next, teamIds: teams ? next : [] }); };
  return <ToolFrame icon="tag" title={t('categories')} meta={t('categoriesGiven', { done: given, total: criteria.length })} progress={criteria.length ? given / criteria.length : 0}
    note={t(teams ? 'categoriesNoteTeams' : 'categoriesNotePlayers')} foot={t('categoriesFoot')}>
    <ul className="rt-legend" aria-label={t('categories')}>{criteria.map(criterion => { const on = winners(criterion).length > 0;
      return <li key={criterion.key} className={`rt-chip ${on ? 'rt-chip-ok' : 'rt-chip-soft'}`}>{on && <Icon name="check" size={12} />}{t('categoryPoints', { name: criterion.name, points: formatPoints(criterion.awardMilli) })}</li>; })}</ul>
    <ul className="rt-cards">{rows.map(row => {
      const total = criteria.reduce((sum, criterion) => winners(criterion).includes(row.id) ? sum + BigInt(criterion.awardMilli) : sum, 0n);
      return <li key={row.id} className="rt-card">
        <div className="rt-row-line"><JudgedFace entry={row} size={28} /><span className="rt-row-name">{row.name}</span><span className="rt-total">{total ? `+${formatPoints(String(total))}` : '—'}</span></div>
        <div className="rt-toggles" role="group" aria-label={t('categoriesFor', { name: row.name })}>{criteria.map(criterion => { const won = winners(criterion).includes(row.id);
          return <button key={criterion.key} type="button" className="rt-chip rt-toggle" aria-pressed={won} disabled={disabled} onClick={() => toggle(criterion, row.id)}>
            {won && <Icon name="check" size={12} />}<span>{t('categoryPoints', { name: criterion.name, points: formatPoints(criterion.awardMilli) })}</span></button>; })}</div>
      </li>; })}</ul>
  </ToolFrame>;
}
