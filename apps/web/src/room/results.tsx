import { useReactions, type ReactionStore } from '../room-extras/reactions.js';
import { PagedResultList } from '../ui/paged-result-list.js';
import { scoreboardLayout } from '../ui/growing-lists.js';
import { Dropdown } from '../ui/dropdown.js';
import { useText } from '../presentation/look.js';
import { cloneElement, isValidElement, useEffect, useState, type ReactNode } from 'react';
import type { GraphPlaybackAction, RoomSnapshot } from '@party/contracts';
import { MediaView } from './media-upload.js';
import { BallotContent, SavedVoteBadge, savedVote } from './vote.js';
import { TeamStandings, teamName } from './teams.js';
import { OwnVerdict } from './answer-checks.js';
import { GraphReplayControls } from '../minigames/draw-the-graph/replay-controls.js';
import { MinigamePhoneResult } from '../minigames/shared/phone-result.js';
import { MinigameResults } from '../minigames/shared/shared-result.js';
import { StoredDrawing } from '../drawing/drawing-view.js';
import { Icon } from '../presentation/icons.js';
import { Avatar } from '../players/avatar.js';
import { translate, useTexts, type TextKeyOf } from '../i18n/texts.js';
import { ordinal } from '../i18n/ordinal.js';
const p = (key: TextKeyOf<'play'>, values?: Record<string, string | number>) => translate('play', key, values);
import { defaultLook, voteChoices } from '@party/contracts';
import { PhoneVerdict, RevealTiles } from './reveal-stage.js';
import { NumberReveal } from './number-input.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Send = (type: string, extra: Record<string, unknown>) => void;

export function RoundResultsCard({ title, label, hideHeading = false, children }: { title: string; label?: string; hideHeading?: boolean; children: ReactNode }) {
  return <div className="results round-results" role={label ? 'region' : undefined} aria-label={label}>
    {!hideHeading && <header className="results-head"><span aria-hidden="true"><Icon name="trophy" /></span><h3>{title}</h3></header>}
    {children}
  </div>;
}

export function OwnRoundPoints({ message, points }: { message: string; points?: string | undefined }) {
  return <p role="status" className={`results-own${points !== undefined ? ' earned' : ''}`}>
    {points !== undefined && <strong className="results-points-large" aria-hidden="true">{points.startsWith('−') ? points : `+${points}`}</strong>}
    <span>{message}</span>
  </p>;
}

export function CorrectRoundAnswer({ children }: { children: ReactNode }) {
  return <p className="result-answer"><Icon name="check" />{children}</p>;
}

/** Exact fixed-point display: 1,000 milli-points are one point. No floating point. */
export function formatPoints(milli: string): string {
  const negative = milli.startsWith('-'); const digits = (negative ? milli.slice(1) : milli).padStart(4, '0');
  const fraction = digits.slice(-3).replace(/0+$/, '');
  return `${negative ? '−' : ''}${digits.slice(0, -3)}${fraction ? `.${fraction}` : ''}`;
}
/** Whole points typed by the host, as an exact milli-point string, or null when unusable. */
export function pointsToMilli(text: string, allowNegative: boolean): string | null {
  const match = /^(-?)(\d{1,8})$/.exec(text.trim());
  if (!match || (match[1] && !allowNegative)) return null;
  const whole = match[2]!.replace(/^0+(?=\d)/, '');
  return whole === '0' ? '0' : `${match[1]}${whole}000`;
}
const nameOf = (state: RoomSnapshot, playerId: string) => state.players.find(player => player.id === playerId)?.displayName ?? p('formerPlayer');

function PointsFold({ folded, label, children }: { folded: boolean; label: string; children: React.ReactNode }) {
  return folded ? <details className="results-more"><summary>{label}</summary>{children}</details> : <>{children}</>;
}

/** Which result card shows now: the host's step, or the time since the reveal in a timed show. */
function useCardIndex(mode: Stage['resultCards'], count: number, offset: number): number {
  const [time, setTime] = useState(() => Date.now());
  useEffect(() => {
    if (!mode || typeof mode.mode !== 'number') return;
    const start = Date.parse(mode.revealedAt); const interval = Number(mode.mode) * 1000; let timer: ReturnType<typeof setTimeout>;
    const schedule = () => { const now = Date.now(); setTime(now); const next = (Math.floor(Math.max(0, now + offset - start) / interval) + 1) * interval;
      if (next < count * interval) timer = setTimeout(schedule, Math.max(30, start + next - now - offset)); };
    schedule(); return () => clearTimeout(timer);
  }, [mode?.mode, mode?.revealedAt, offset, count]);
  if (!mode || !count) return 0;
  return Math.min(count - 1, mode.mode === 'manual' ? mode.index : Math.max(0, Math.floor((time + offset - Date.parse(mode.revealedAt)) / (mode.mode * 1000))));
}

type CardEntry = { key: string; content: ReactNode; by: 'drawnBy' | 'sentBy' | 'writtenBy'; name: string; playerId?: string | null | undefined; text?: string | undefined; meta: string };
/**
 * Shared screen, results one card at a time (board RTv_cards): the answer large on the left, who made it and what it
 * earned on the right, a dot per card under it.
 */
function ResultCardBoard({ state, stage, entries, offset, title }: { state: RoomSnapshot; stage: Stage; entries: CardEntry[]; offset: number; title: string }) {
  const index = useCardIndex(stage.resultCards, entries.length, offset); const entry = entries[index];
  const r = (key: TextKeyOf<'room'>, values?: Record<string, string | number>) => translate('room', key, values);
  if (!entry) return null;
  const look = entry.playerId ? state.players.find(player => player.id === entry.playerId)?.look ?? defaultLook(entry.playerId) : null;
  return <div className="card-board" role="region" aria-label={p('roundResults')}>
    <div className="q-screen-head"><p className="q-screen-chip">{title}</p>
      <p className="s-count" role="status">{r('cardOf', { current: index + 1, total: entries.length })}{stage.resultCards?.mode === 'manual' ? ` · ${r('hostClicksOn')}` : ''}</p></div>
    <div className="card-board-main" key={entry.key}>
      <div className={`card-board-picture${entry.text !== undefined ? ' is-text' : ''}`}>{entry.content}</div>
      <div className="card-board-by"><span className="card-board-label">{r(entry.by)}</span>
        <span className="card-board-name">{look && <Avatar look={look} size={56} />}<strong>{entry.name}</strong></span>
        {entry.meta && <span className="card-board-meta">{entry.meta}</span>}</div>
    </div>
    <div className="card-board-dots" aria-hidden="true">{entries.map((item, at) => <span key={item.key} data-state={at === index ? 'now' : at < index ? 'seen' : undefined} />)}</div>
  </div>;
}

function ResultSequence({ mode, items, offset, canAdvance, onNext, disabled }: {
  mode: Stage['resultCards']; items: ReactNode[]; offset: number; canAdvance: boolean; onNext?: () => void; disabled: boolean;
}) {
  const t = useTexts('roundControls');
  const [time, setTime] = useState(() => Date.now());
  useEffect(() => {
    if (!mode || typeof mode.mode !== 'number') return;
    const start = Date.parse(mode.revealedAt);
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      const now = Date.now();
      setTime(now);
      const elapsed = Math.max(0, now + offset - start);
      const interval = Number(mode.mode) * 1000;
      const next = (Math.floor(elapsed / interval) + 1) * interval;
      if (next < items.length * interval) timer = setTimeout(schedule, Math.max(30, start + next - now - offset));
    };
    schedule();
    return () => clearTimeout(timer);
  }, [mode?.mode, mode?.revealedAt, offset, items.length]);
  if (!mode || !items.length) return items;
  const index = Math.min(items.length - 1, mode.mode === 'manual' ? mode.index
    : Math.max(0, Math.floor((time + offset - Date.parse(mode.revealedAt)) / (mode.mode * 1000))));
  const active = items[index];
  const card = isValidElement<{ className?: string }>(active) ? cloneElement(active, { className: [active.props.className, 'result-card-current'].filter(Boolean).join(' ') }) : active;
  return <>{card}<li className="result-card-controls">
    <span role="status">{t('cardNumber', { current: index + 1, total: items.length })}</span>
    {mode.mode === 'manual' && canAdvance && index + 1 < items.length && <button type="button" disabled={disabled} onClick={onNext}>{t('nextCard')}</button>}
  </li></>;
}

/** `board`: the shared screen shows a revealed question in the redesign's layout (reveal-stage.tsx) instead of the list of rows. */
export function StageResults({ state, stage, offset = 0, onNext, onGraphPlayback, disabled = false, board = false, cardTitle }: { state: RoomSnapshot; stage: Stage; offset?: number; onNext?: (() => void) | undefined; onGraphPlayback?: (action: GraphPlaybackAction) => void; disabled?: boolean; board?: boolean; cardTitle?: string }) {
  const t = useText();
  const reveal = stage.reveal; if (!reveal) return null;
  const answer = reveal.answer; const input = stage.input;
  const saved = voteChoices(savedVote(state));
  const cards = (items: ReactNode[]) => <ResultSequence mode={stage.resultCards} items={items} offset={offset} canAdvance={Boolean(onNext && state.view.status === 'RUNNING' && (state.role === 'host' || state.hostPhone))} {...(onNext ? { onNext } : {})} disabled={disabled} />;
  const label = (key: string) => input?.kind === 'choice' ? input.options.find(option => option.key === key)?.label ?? key : input?.kind === 'order' ? input.items.find(item => item.key === key)?.label ?? key : key;
  const own = state.selfPlayerId ? reveal.awards.find(award => award.playerId === state.selfPlayerId) : undefined;
  if (answer?.kind === 'minigame') {
    const label = p('roundResults');
    if (state.role === 'player') return <MinigamePhoneResult stage={stage} state={state} answer={answer} reveal={reveal} label={label} offset={offset} />;
    return <RoundResultsCard title={t('results.title')} label={label} hideHeading>
      {state.role === 'host' && stage.graphPlayback && onGraphPlayback && <GraphReplayControls
        playback={stage.graphPlayback} offset={offset} onAction={onGraphPlayback} disabled={disabled || state.view.status !== 'RUNNING'} />}
      <MinigameResults state={state} stage={stage} reveal={reveal} answer={answer} offset={offset} />
    </RoundResultsCard>;
  }
  if (board && answer?.kind === 'choice') return <RevealTiles state={state} stage={stage} answer={answer} />;
  if (board && answer?.kind === 'number' && answer.answer !== null) return <NumberReveal state={state} stage={stage} answer={answer} board />;
  if (board && stage.resultCards && answer && (answer.kind === 'drawing' || answer.kind === 'media' || answer.kind === 'vote')) {
    const gained = (playerId: string | null | undefined) => { const award = playerId ? reveal.awards.find(row => row.playerId === playerId) : undefined; return award && award.amountMilli !== '0' ? `${award.amountMilli.startsWith('-') ? '' : '+'}${formatPoints(award.amountMilli)}` : ''; };
    const votes = (count: number) => translate('room', count === 1 ? 'votesOne' : 'votesN', { count });
    const entries: CardEntry[] = answer.kind === 'drawing' ? answer.entries.map(entry => { const name = entry.teamId ? teamName(state, entry.teamId) : nameOf(state, entry.playerId ?? '');
        return { key: entry.assetId, by: 'drawnBy' as const, name, playerId: entry.playerId, meta: gained(entry.playerId), content: <StoredDrawing sessionId={state.view.sessionId} assetIds={[entry.assetId]} label={p('drawingBy', { name })} /> }; })
      : answer.kind === 'media' ? answer.entries.map(entry => ({ key: entry.assetId, by: 'sentBy' as const, name: nameOf(state, entry.playerId), playerId: entry.playerId, meta: gained(entry.playerId),
        content: <MediaView sessionId={state.view.sessionId} media={entry} label={p('uploadFrom', { name: nameOf(state, entry.playerId) })} /> }))
      : answer.entries.flatMap(row => { const found = stage.ballot?.find(candidate => candidate.submissionId === row.submissionId); if (!found) return [];
        const name = row.teamId ? teamName(state, row.teamId) : row.playerId ? nameOf(state, row.playerId) : p('formerPlayer'); const kind = found.content.kind;
        return [{ key: row.submissionId, by: kind === 'text' ? 'writtenBy' as const : kind === 'drawing' ? 'drawnBy' as const : 'sentBy' as const, name, playerId: row.playerId, ...(kind === 'text' ? { text: found.content.text } : {}),
          meta: [gained(row.playerId), stage.voteMode === 'ranked' ? '' : votes(row.votes)].filter(Boolean).join(' · '), content: <BallotContent sessionId={state.view.sessionId} entry={found} label={p('entryFrom', { name })} /> }]; });
    if (entries.length) return <ResultCardBoard state={state} stage={stage} entries={entries} offset={offset} title={cardTitle ?? ''} />;
  }
  // On a phone, a question with a right answer: your own result first (boards RPhone_right, RPhone_wrong); the rest folds under it.
  const verdict = state.role === 'player' && answer?.kind === 'choice' && answer.correctChoiceKey !== null ? answer : null;
  const everyone = (children: ReactNode) => verdict ? <details className="results-more r-more" open={!state.screenConnected}><summary>{t('results.points')}<Icon name="chevron-down" size={18} /></summary>{children}</details> : children;
  return <RoundResultsCard title={t('results.title')} label={p('roundResults')} hideHeading={Boolean(verdict)}>
    {verdict && <PhoneVerdict state={state} stage={stage} answer={verdict} />}
    {/* On a phone your own result comes first, big: that is what you look for. */}
    {!verdict && state.role === 'player' && stage.input?.kind !== 'media' && <OwnRoundPoints points={own ? formatPoints(own.amountMilli) : undefined}
      message={own ? t('results.earned', { points: formatPoints(own.amountMilli) }) : t('results.nothing')} />}
    <OwnVerdict state={state} stage={stage} />
    {everyone(<>
    {answer?.kind === 'choice' && <>
      {answer.correctChoiceKey && <CorrectRoundAnswer>{t('results.correct', { answer: label(answer.correctChoiceKey) })}</CorrectRoundAnswer>}
      <ul className="plain-list answer-bars">{answer.counts.map(row => { const total = answer.counts.reduce((sum, entry) => sum + entry.count, 0);
        return <li key={row.choiceKey} className={row.choiceKey === answer.correctChoiceKey ? 'correct' : answer.correctChoiceKey ? 'wrong' : undefined} style={{ '--share': `${total ? Math.round(row.count / total * 100) : 0}%` } as React.CSSProperties}>
          <span className="bar" aria-hidden="true" /><span className="results-bar-label">{label(row.choiceKey)}{row.choiceKey === answer.correctChoiceKey ? ' ✓' : ''}</span><span className="results-bar-count">{p(row.count === 1 ? 'answerOne' : 'answerMany', { count: row.count })}</span></li>; })}</ul>
    </>}
    {answer?.kind === 'drawing' && (answer.entries.length ? <ul className="drawing-gallery">{cards(answer.entries.map(entry => { const author = entry.teamId ? teamName(state, entry.teamId) : nameOf(state, entry.playerId ?? '');
      return <li key={entry.assetId}><StoredDrawing sessionId={state.view.sessionId} assetIds={[entry.assetId]} label={p('drawingBy', { name: author })} /><span>{author}</span></li>; }))}</ul> : <p>{p('nobodyDrew')}</p>)}
    {answer?.kind === 'number' && <NumberReveal state={state} stage={stage} answer={answer} board={false} />}
    {stage.challenge?.criteria && <CriteriaWinners state={state} criteria={stage.challenge.criteria} />}
    {answer?.kind === 'order' && answer.correctOrder && <><p>{p('correctOrder')}</p><ol>{answer.correctOrder.map(key => <li key={key}>{label(key)}</li>)}</ol></>}
    {answer?.kind === 'vote' && (answer.entries.length ? <ol className="ballot">{cards(answer.entries.map(row => {
      const entry = stage.ballot?.find(candidate => candidate.submissionId === row.submissionId); const author = row.teamId ? teamName(state, row.teamId) : row.playerId ? nameOf(state, row.playerId) : p('formerPlayer');
      const selected = saved.includes(row.submissionId);
      return <li key={row.submissionId} className={`ballot-entry${selected ? ' saved-vote' : ''}`}><strong>{author} · {stage.voteMode === 'ranked' ? formatPoints(String(row.votes * 1000)) + ' pts' : p(row.votes === 1 ? 'voteOne' : 'voteMany', { count: row.votes })}</strong>{entry && <BallotContent sessionId={state.view.sessionId} entry={entry} label={p('entryFrom', { name: author })} />}{selected && <SavedVoteBadge />}</li>;
    }))}</ol> : <p>{p('nothingToVote')}</p>)}
    {answer?.kind === 'media' && (answer.entries.length ? <ul className="gallery">{cards(answer.entries.map(entry => <li key={entry.assetId}><MediaView sessionId={state.view.sessionId} media={entry} label={p('uploadFrom', { name: nameOf(state, entry.playerId) })} /><span>{nameOf(state, entry.playerId)}</span></li>))}</ul> : <p>{p('nobodyUploaded')}</p>)}
    {/* Everyone's points: folded on phones so the round fits on one screen; open on the host and shared screens,
        and on phones when no screen is watching (an arcade round), since nobody else shows them. */}
    <PointsFold folded={!verdict && state.role === 'player' && Boolean(state.screenConnected)} label={t('results.points')}>
      {reveal.teamAwards.length > 0 && <><h4>{t('results.teamPoints')}</h4><ul className="plain-list">{reveal.teamAwards.map(award => <li key={award.teamId}>{teamName(state, award.teamId)} · {formatPoints(award.amountMilli)}</li>)}</ul></>}
      {stage.input?.kind !== 'media' && <h4>{t('results.points')}</h4>}
      {/* Shared screen (board RTv_points): every player in a row, the round's points on the right, most first. */}
      {stage.input?.kind === 'media' ? null : state.role === 'display' && reveal.awards.length ? <ol key={stage.id} className="scoreboard sb sb-points">{[...state.players.map(player => ({ id: player.id, milli: BigInt(reveal.awards.find(award => award.playerId === player.id)?.amountMilli ?? '0') })),
          ...reveal.awards.filter(award => !state.players.some(player => player.id === award.playerId)).map(award => ({ id: award.playerId, milli: BigInt(award.amountMilli) }))]
        .sort((a, b) => a.milli === b.milli ? nameOf(state, a.id).localeCompare(nameOf(state, b.id)) : a.milli > b.milli ? -1 : 1).map((row, index) =>
          <li key={row.id} data-top={index < 3 ? index + 1 : undefined}><span className="sb-place">{index + 1}</span><Avatar look={state.players.find(player => player.id === row.id)?.look ?? defaultLook(row.id)} size={36} />
            <span className="score-name">{nameOf(state, row.id)}</span><span className="score-points">{row.milli > 0n ? '+' : ''}{formatPoints(String(row.milli))}</span></li>)}</ol>
        : reveal.awards.length ? <PagedResultList key={stage.id} pageSize={reveal.awards.length}
        className="plain-list round-awards" rows={[...reveal.awards].sort((a, b) => {
          const difference = BigInt(b.amountMilli) - BigInt(a.amountMilli);
          return difference > 0n ? 1 : difference < 0n ? -1 : 0;
        }).map(award => <li key={award.playerId}><span>{nameOf(state, award.playerId)}</span><strong>{formatPoints(award.amountMilli)}</strong></li>)} /> : <p>{t('results.nobody')}</p>}
    </PointsFold>
    </>)}
  </RoundResultsCard>;
}

/** Host judging of a closed challenge: one award per player, then reveal. */
type Criteria = NonNullable<NonNullable<Stage['challenge']>['criteria']>;

/** Each judging criterion and who won it (shown at the reveal): “Smaak · 10 points — Ada & Bo”. */
function CriteriaWinners({ state, criteria }: { state: RoomSnapshot; criteria: Criteria }) {
  return <ul className="plain-list criteria-winners" aria-label={p('criteria')}>{criteria.map(criterion => {
    // In the room's order (who joined first), the same on every screen.
    const order = (id: string) => { const at = state.players.findIndex(player => player.id === id); return at < 0 ? Infinity : at; };
    const names = [...criterion.teamIds.map(teamId => teamName(state, teamId)), ...[...criterion.playerIds].sort((a, b) => order(a) - order(b)).map(playerId => nameOf(state, playerId))];
    return <li key={criterion.key}><span>{p('criterionPoints', { name: criterion.name, points: formatPoints(criterion.awardMilli) })}</span><strong>{names.length ? names.join(' & ') : p('criterionNobody')}</strong></li>;
  })}</ul>;
}

/** The host gives each criterion to its winner(s): a tap gives it, a second tap takes it back, two names tie. */
function CriteriaPanel({ state, stage, criteria, disabled, send }: { state: RoomSnapshot; stage: Stage; criteria: Criteria; disabled: boolean; send: Send }) {
  const teams = stage.teams && !stage.teams.forming ? stage.teams.teams.filter(team => team.teamId) : null;
  const options = teams ? teams.map(team => ({ id: team.teamId!, name: team.name })) : state.players.map(player => ({ id: player.id, name: player.displayName }));
  return <div role="group" aria-label={p('criteria')} className="criteria-panel"><h3>{p(teams ? 'criteriaTeams' : 'criteriaPlayers')}</h3>
    {criteria.map(criterion => { const winners = teams ? criterion.teamIds : criterion.playerIds;
      const toggle = (id: string) => { const next = winners.includes(id) ? winners.filter(other => other !== id) : [...winners, id];
        send('stage.criterion', { stageRunId: stage.id, criterionKey: criterion.key, playerIds: teams ? [] : next, teamIds: teams ? next : [] }); };
      return <section key={criterion.key} className="criterion" aria-label={criterion.name}><h4>{p('criterionPoints', { name: criterion.name, points: formatPoints(criterion.awardMilli) })}</h4>
        <div className="place-buttons" role="group" aria-label={p('criterionWinners', { name: criterion.name })}>{options.map(option =>
          <button key={option.id} type="button" className="small-button" aria-pressed={winners.includes(option.id)} disabled={disabled} onClick={() => toggle(option.id)}>{option.name}</button>)}</div></section>; })}
    <p>{p('criteriaHint')}</p>
  </div>;
}

export function JudgePanel({ state, stage, disabled, send }: { state: RoomSnapshot; stage: Stage; disabled: boolean; send: Send }) {
  const [points, setPoints] = useState<Record<string, string>>({});
  const challenge = stage.challenge; if (!challenge) return null;
  if (challenge.criteria) return <CriteriaPanel state={state} stage={stage} criteria={challenge.criteria} disabled={disabled} send={send} />;
  // With points by place the host gives each a place in one tap (any place, ties allowed); typing points stays possible.
  const placesMilli = challenge.placesMilli;
  const limit = placesMilli?.[0] && BigInt(placesMilli[0]) > BigInt(challenge.maxAwardMilli) ? placesMilli[0] : challenge.maxAwardMilli;
  const max = formatPoints(limit);
  const placeButtons = (name: string, give: (amountMilli: string) => void) => placesMilli && <div className="place-buttons" role="group" aria-label={p('placeFor', { name })}>
    {placesMilli.map((amount, index) => <button key={index} type="button" className="small-button" disabled={disabled} onClick={() => give(amount)}>{ordinal(index + 1)} · {formatPoints(amount)}</button>)}</div>;
  const teams = stage.teams && !stage.teams.forming ? stage.teams.teams.filter(team => team.teamId) : null;
  if (teams) return <div role="group" aria-label={p('judgeTeams')}><h3>{p('judgeEachTeam', { max })}</h3>
    <ul className="plain-list">{teams.map(team => {
      const judged = challenge.judgedTeamIds.includes(team.teamId!); const text = points[team.teamId!] ?? '0';
      const milli = pointsToMilli(text, false); const valid = milli !== null && BigInt(milli) <= BigInt(limit);
      return <li key={team.teamId}>{judged ? p('judged', { name: team.name }) : <>{placeButtons(team.name, amountMilli => send('stage.judgeTeam', { stageRunId: stage.id, teamId: team.teamId, amountMilli }))}<form className="inline-form" onSubmit={event => { event.preventDefault(); if (valid) send('stage.judgeTeam', { stageRunId: stage.id, teamId: team.teamId, amountMilli: milli }); }}>
        <label>{p('pointsFor', { name: team.name })}<input type="number" inputMode="numeric" min={0} max={Number(max)} step={1} value={text} onChange={event => setPoints({ ...points, [team.teamId!]: event.target.value })} /></label>
        <button disabled={disabled || !valid}>{p('award')}</button></form></>}</li>;
    })}</ul>
    <p>{p('judgmentFinal')}</p>
  </div>;
  return <div role="group" aria-label={p('judgePlayers')}><h3>{p('judgeEachPlayer', { max })}</h3>
    <ul className="plain-list">{state.players.map(player => {
      const judged = challenge.judgedPlayerIds.includes(player.id); const text = points[player.id] ?? '0';
      const milli = pointsToMilli(text, false); const valid = milli !== null && BigInt(milli) <= BigInt(limit);
      return <li key={player.id}>{judged ? p('judged', { name: player.displayName }) : <>{placeButtons(player.displayName, amountMilli => send('stage.judge', { stageRunId: stage.id, playerId: player.id, amountMilli }))}<form className="inline-form" onSubmit={event => { event.preventDefault(); if (valid) send('stage.judge', { stageRunId: stage.id, playerId: player.id, amountMilli: milli }); }}>
        <label>{p('pointsFor', { name: player.displayName })}<input type="number" inputMode="numeric" min={0} max={Number(max)} step={1} value={text} onChange={event => setPoints({ ...points, [player.id]: event.target.value })} /></label>
        <button disabled={disabled || !valid}>{p('award')}</button></form></>}</li>;
    })}</ul>
    <p>{p('judgmentFinal')}</p>
  </div>;
}

/** The leader in a few words (for the folded score card): “Ada · 1,200”. */
export function leaderLine(state: RoomSnapshot): string {
  const top = [...state.view.standings].sort((a, b) => { const d = BigInt(b.amountMilli) - BigInt(a.amountMilli); return d > 0n ? 1 : d < 0n ? -1 : 0; })[0];
  return top ? `${nameOf(state, top.playerId)} · ${formatPoints(top.amountMilli)}` : p('scores');
}

/** The standings. `compact`: the small floating card (no heading or note, small faces). */
/** `onScreen`: the host put the scores on the shared screen between rounds; it looks like a scoreboard scene of the players (board RTv_scores).
 * `correct`: the host may correct scores here (not in the host's preview of the screen: the Scores tab has it). */
export function Scoreboard({ state, disabled, send, compact = false, onScreen = false, correct = true, reactions }: { state: RoomSnapshot; disabled: boolean; send: Send; compact?: boolean; onScreen?: boolean; correct?: boolean; reactions?: ReactionStore | undefined }) {
  const t = useText(); const g = useTexts('growing-lists');
  const recent = useReactions(reactions);
  const bubbles = new Map(recent.map(reaction => [reaction.playerId, reaction]));
  const [edit, setEdit] = useState(''); const [correcting, setCorrecting] = useState(false);
  const [playerId, setPlayerId] = useState('');
  // A Points this round scene (board RTv_points): the last scored round's points instead of the totals, most first.
  const roundScene = !onScreen && state.view.stage?.status === 'ACTIVE' && state.view.stage.scoreboard?.round === true;
  const totals = new Map((roundScene ? state.view.lastAwards ?? [] : state.view.standings).map(row => [row.playerId, row.amountMilli]));
  const rows = [...new Set([...state.players.map(player => player.id), ...totals.keys()])].map(id => ({ id, name: nameOf(state, id), milli: totals.get(id) ?? '0' }))
    .sort((a, b) => { const difference = BigInt(b.milli) - BigInt(a.milli); return difference > 0n ? 1 : difference < 0n ? -1 : a.name.localeCompare(b.name); });
  // The last scored round's points per player, and where everyone stood before them: the “+850” and “↑1” on a row.
  const gains = new Map(roundScene ? [] : (state.view.lastAwards ?? []).map(award => [award.playerId, BigInt(award.amountMilli)]));
  const before = [...rows].sort((a, b) => { const difference = (BigInt(b.milli) - (gains.get(b.id) ?? 0n)) - (BigInt(a.milli) - (gains.get(a.id) ?? 0n)); return difference > 0n ? 1 : difference < 0n ? -1 : a.name.localeCompare(b.name); }).map(row => row.id);
  const line = (row: typeof rows[number], index: number) => { const gain = gains.get(row.id) ?? 0n; const moved = gains.size ? before.indexOf(row.id) - index : 0;
    return <li key={row.id} data-top={index < 3 ? index + 1 : undefined} data-you={row.id === state.selfPlayerId || undefined}>
      <span className="sb-place">{index + 1}</span><Avatar look={state.players.find(player => player.id === row.id)?.look ?? defaultLook(row.id)} size={32} />
      <span className="score-name">{row.name}{row.id === state.selfPlayerId ? p('you') : ''}{bubbles.get(row.id) && <span key={bubbles.get(row.id)!.id}
        className={`score-reaction ${bubbles.get(row.id)!.kind}`} aria-hidden="true">{bubbles.get(row.id)!.value}</span>}</span>
      {moved !== 0 && <span className={`sb-move ${moved > 0 ? 'up' : 'down'}`}><Icon name={moved > 0 ? 'arrow-up' : 'arrow-down'} size={13} /><span className="visually-hidden">{translate('room', moved > 0 ? 'movedUp' : 'movedDown')} </span>{Math.abs(moved)}</span>}
      {gain !== 0n && state.role !== 'player' && <span className="sb-gain">{gain > 0n ? '+' : ''}{formatPoints(String(gain))}</span>}
      <span className="score-points">{roundScene && BigInt(row.milli) > 0n ? '+' : ''}{formatPoints(row.milli)}</span></li>; };
  const ownIndex = rows.findIndex(row => row.id === state.selfPlayerId);
  const selected = rows.find(row => row.id === playerId) ?? rows[0];
  const milli = pointsToMilli(edit, true);
  const finished = state.view.status === 'FINISHED';
  // A scoreboard scene puts the standings centre stage, with its own heading and selection.
  const scene = state.view.stage?.status === 'ACTIVE' ? state.view.stage.scoreboard : null;
  const players = onScreen || !scene || scene.show !== 'teams'; const teams = !onScreen && (!scene || scene.show !== 'players') && !roundScene;
  // On the shared screen a big room shows two columns and “and N more”; the host and the phones list everyone.
  const layout = scoreboardLayout(rows.length, state.role === 'display' && !compact);
  // On a phone placed below the top nine: the top nine, then your own row under them (board RPhone_scores); the Scores button lists everyone.
  const pinOwn = state.role === 'player' && !compact && ownIndex >= 9; const shown = pinOwn ? 9 : layout.shown;
  if (state.view.status === 'LOBBY' || (!rows.length && !state.view.teamStandings.length)) return null;
  return <section aria-labelledby="scores-heading" className={scene || onScreen ? 'scoreboard-scene' : compact ? 'scoreboard-compact' : undefined}><h2 id="scores-heading" className={compact ? 'visually-hidden' : undefined}>{scene && !onScreen ? state.view.stage!.prompt : finished ? t('scores.final') : t('scores.title')}</h2>
    {scene && !onScreen && teams && !state.view.teamStandings.length && scene.show === 'teams' && <p>{p('noTeams')}</p>}
    {/* The scoreboard itself (boards RTv_scores, RTv_scores40, RPhone_scores); the small floating card keeps its short rows. */}
    {players && !compact && <ol className={`scoreboard sb${layout.columns === 2 ? ' scoreboard-two' : ''}`} data-rows={Math.min(rows.length, shown)}>{rows.slice(0, shown).map((row, index) => line(row, index))}</ol>}
    {players && pinOwn && <ol className="scoreboard sb sb-you" start={ownIndex + 1}>{line(rows[ownIndex]!, ownIndex)}</ol>}
    {players && compact && <ol className={layout.columns === 2 ? 'scoreboard scoreboard-two' : 'scoreboard'}>{rows.slice(0, layout.shown).map(row =>
      <li key={row.id}><Avatar look={state.players.find(player => player.id === row.id)?.look ?? defaultLook(row.id)} size={compact ? 22 : 32} /><span className="score-name">{row.name}{row.id === state.selfPlayerId ? p('you') : ''}{bubbles.get(row.id) && <span key={bubbles.get(row.id)!.id}
        className={`score-reaction ${bubbles.get(row.id)!.kind}`} aria-hidden="true">{bubbles.get(row.id)!.value}</span>}</span><span className="score-points">{formatPoints(row.milli)}</span></li>
    )}</ol>}
    {players && layout.more > 0 && <p className="scoreboard-more">{g('andMore', { count: layout.more })} · {g('ownPlace')}</p>}
    {teams && <TeamStandings state={state} bars={state.role === 'display' && scene?.show === 'teams' && !finished} />}
    {state.role === 'host' && correct && players && rows.length > 0 && !roundScene && <>
      <button className="small-button ghost" aria-expanded={correcting} onClick={() => { if (!correcting && selected) setPlayerId(selected.id); setCorrecting(!correcting); }}>{p(correcting ? 'doneCorrecting' : 'correctScores')}</button>
      {correcting && selected && <form className="score-correction" onSubmit={event => {
        event.preventDefault();
        if (!disabled && milli && milli !== '0') { send('score.adjust', { playerId: selected.id, amountMilli: milli, reason: 'Host correction' }); setEdit(''); }
      }}>
        <label>{p('scorePlayer')}<Dropdown value={selected.id} onChange={value => { setPlayerId(value); setEdit(''); }}
          options={rows.map(row => ({ value: row.id, label: `${row.name} · ${formatPoints(row.milli)}` }))} /></label>
        <label>{p('correctFor', { name: selected.name })}<input type="number" step={1} value={edit} onChange={event => setEdit(event.target.value)} /></label>
        <button className="primary" disabled={disabled || !milli || milli === '0'}>{p('correctScore')}</button>
      </form>}
    </>}
    {!finished && !compact && !onScreen && <p>{t('scores.note')}</p>}
  </section>;
}
