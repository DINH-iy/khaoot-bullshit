import { useState } from 'react';
import { defaultLook, type RoomSnapshot } from '@party/contracts';
import { Icon } from '../../../presentation/icons.js';
import { Avatar } from '../../../players/avatar.js';
import { translate, useTexts } from '../../../i18n/texts.js';
import { StoredDrawing } from '../../../drawing/drawing-view.js';
import { assetUrl } from '../../media-upload.js';
import { formatPoints } from '../../results.js';
import { teamName } from '../../teams.js';
import { cardAnswer, cardId, cardMarks, cardsWord, manualCards, stepCard, type CardEntry } from '../../result-cards.js';
import { ToolFrame, ToolSegments } from './tool-frame.js';
import { givenMilli, judge, PointsPicker } from './judge-tool.js';
import { judgesTeams } from './which-tool.js';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Send = (type: string, extra?: Record<string, unknown>) => void;

/** The card's maker: a player, a team, or someone who has left. */
function maker(state: RoomSnapshot, entry: CardEntry) {
  const teamId = 'teamId' in entry ? entry.teamId : null; const playerId = entry.playerId;
  const player = playerId ? state.players.find(candidate => candidate.id === playerId) : undefined;
  return { name: teamId ? teamName(state, teamId) : player?.displayName ?? translate('play', 'formerPlayer'), look: teamId ? null : player?.look ?? (playerId ? defaultLook(playerId) : null), playerId, teamId };
}

/** A small picture of a card: the photo, the video's first frame, the drawing, or a voted answer's words. */
function Thumb({ state, stage, entry, label }: { state: RoomSnapshot; stage: Stage; entry: CardEntry; label: string }) {
  const sessionId = state.view.sessionId;
  if ('mediaKind' in entry) return entry.mediaKind === 'video' ? <video src={assetUrl(sessionId, entry.assetId)} muted playsInline preload="metadata" aria-label={label} /> : <img src={assetUrl(sessionId, entry.assetId)} alt={label} loading="lazy" />;
  if ('assetId' in entry) return <StoredDrawing sessionId={sessionId} assetIds={[entry.assetId]} label={label} />;
  const content = stage.ballot?.find(candidate => candidate.submissionId === entry.submissionId)?.content;
  return content?.kind === 'text' ? <span className="rt-thumb-text">{content.text}</span>
    : content?.kind === 'drawing' ? <StoredDrawing sessionId={sessionId} assetIds={[content.assetId]} label={label} />
    : content ? <img src={assetUrl(sessionId, content.assetId)} alt={label} loading="lazy" /> : null;
}

/**
 * Photos, drawings and uploads (board HT_tools · Photos): one by one or all at once; the card on screen with who made
 * it, Name on screen, its points (when the round gives them), Skip this one and Hide from the room; every card as a
 * numbered tile below (✓ shown, outlined on screen, faded skipped or hidden): a click shows it, or brings a skipped one back.
 */
export function CardsTool({ state, stage, disabled, send }: { state: RoomSnapshot; stage: Stage; disabled: boolean; send: Send }) {
  const t = useTexts('round-tools');
  const answer = cardAnswer(stage)!; const entries = answer.entries as CardEntry[]; const total = entries.length;
  const word = cardsWord(stage); const manual = manualCards(stage); const marks = cardMarks(stage);
  const [picked, setPicked] = useState(0);
  // One by one: the card on screen. All at once: the card the host picked from the tiles.
  const index = Math.min(total - 1, manual ? stage.resultCards!.index : picked);
  const entry = entries[index]!; const id = cardId(entry); const who = maker(state, entry);
  const gone = (card: CardEntry) => marks.skipped.has(cardId(card)) || marks.hidden.has(cardId(card));
  const shown = manual ? entries.filter((card, at) => at <= index && !gone(card)).length : entries.filter(card => !marks.hidden.has(cardId(card))).length;
  const mark = (card: string, change: Record<string, unknown>) => send('stage.resultCard', { stageRunId: stage.id, cardId: card, ...change });
  // Taking the card on screen away (Skip, Hide) shows the next one the room may see, else the one before.
  const away = () => { const next = stepCard(stage, index, 1) ?? stepCard(stage, index, -1); return manual && next !== null ? { index: next } : {}; };
  const points = stage.challenge && !stage.challenge.criteria && stage.kind === 'collect' ? stage.challenge : null;
  // A team round gives its points to the team (a captain's photo is the team's): the card's team, or the maker's team.
  const team = judgesTeams(stage) ? stage.teams!.teams.find(candidate => candidate.teamId && (candidate.teamId === who.teamId || (who.playerId && candidate.memberIds.includes(who.playerId)))) : undefined;
  const pointsId = judgesTeams(stage) ? team?.teamId ?? null : who.teamId ?? who.playerId;
  const pointsName = team?.name ?? who.name;
  const given = pointsId && points ? givenMilli(stage, pointsId) : null;
  const tile = (card: CardEntry, at: number) => {
    const cid = cardId(card); const skipped = marks.skipped.has(cid); const hidden = marks.hidden.has(cid); const current = at === index;
    const seen = manual ? at < index && !skipped && !hidden : !hidden;
    const caption = hidden ? t('hidden') : skipped ? t('skipped') : manual && at > index ? t('notShownYet') : maker(state, card).name;
    const label = t('tileLabel', { number: at + 1, name: maker(state, card).name });
    return <li key={cid}><button type="button" className="rt-tile" aria-current={current || undefined} data-faded={skipped || hidden || undefined} disabled={disabled}
      aria-label={skipped || hidden ? t('bringBack', { number: at + 1 }) : label}
      onClick={() => {
        // A skipped or hidden card comes back (and, one by one, is shown); another is shown (or, all at once, picked).
        if (skipped || hidden) mark(cid, { ...(skipped ? { skipped: false } : {}), ...(hidden ? { hidden: false } : {}), ...(manual ? { index: at } : {}) });
        else if (manual) { if (!current) send('stage.nextResult', { stageRunId: stage.id, index: at }); } else setPicked(at);
      }}>
      <span className="rt-tile-pic"><Thumb state={state} stage={stage} entry={card} label={label} /><span className="rt-tile-number" aria-hidden="true">{at + 1}</span>
        {seen && manual && <span className="rt-tile-seen" aria-hidden="true"><Icon name="check" size={10} /></span>}
        {hidden && <span className="rt-tile-seen is-hidden" aria-hidden="true"><Icon name="eye-off" size={10} /></span>}</span>
      <span className="rt-tile-by" data-now={current || undefined}>{caption}</span></button></li>;
  };
  return <ToolFrame icon={word === 'drawings' ? 'pencil-line' : word === 'answers' ? 'vote' : 'image'} title={t(word)} meta={t('shownOf', { count: shown, total })} progress={manual ? shown / total : undefined}
    foot={t(word === 'photos' ? 'cardsFootPhotos' : 'cardsFoot')}>
    <ToolSegments label={t('showHow')} value={stage.resultCards ? 'one' : 'all'} disabled={disabled}
      options={[{ key: 'one', text: t('oneByOne') }, { key: 'all', text: t('allAtOnce') }]} onChange={show => send('stage.resultCards', { stageRunId: stage.id, show })} />
    <div className="rt-now">
      <div className="rt-now-line">
        <span className="rt-now-pic"><Thumb state={state} stage={stage} entry={entry} label={t('tileLabel', { number: index + 1, name: who.name })} /></span>
        <span className="rt-now-text">
          <span className="rt-caps">{t(manual ? 'onScreenOf' : 'pickedOf', { current: index + 1, total })}</span>
          <span className="rt-now-who">{who.look ? <Avatar look={who.look} size={22} /> : null}<span>{who.name}</span></span>
          <label className="rt-switch-line"><button type="button" role="switch" className="rt-switch" aria-checked={!marks.unnamed.has(id)} disabled={disabled}
            onClick={() => mark(id, { named: marks.unnamed.has(id) })} /><span>{t('nameOnScreen')}</span></label>
        </span>
      </div>
      {points && pointsId && <div className="rt-now-points"><span className="rt-now-points-label">{t('pointsFor', { name: pointsName })}</span>
        <PointsPicker key={`${pointsId}:${given ?? ''}`} challenge={points} name={pointsName} initial={given !== null ? formatPoints(given) : ''} disabled={disabled} give={false}
          onGive={milli => judge(send, stage, pointsId, milli)} /></div>}
      <div className="rt-now-actions">
        {manual && <button type="button" className="rt-button" disabled={disabled || marks.skipped.has(id)} onClick={() => mark(id, { skipped: true, ...away() })}><Icon name="skip-forward" size={14} />{t('skipThis')}</button>}
        <button type="button" className="rt-button" disabled={disabled} onClick={() => mark(id, marks.hidden.has(id) ? { hidden: false } : { hidden: true, ...away() })}>
          <Icon name={marks.hidden.has(id) ? 'eye' : 'eye-off'} size={14} />{t(marks.hidden.has(id) ? 'showInRoom' : 'hideFromRoom')}</button>
      </div>
    </div>
    <ul className="rt-tiles" aria-label={t(word)}>{entries.map(tile)}</ul>
  </ToolFrame>;
}
