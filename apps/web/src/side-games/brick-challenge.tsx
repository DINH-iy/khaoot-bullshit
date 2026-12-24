import { useEffect, useMemo, useRef, useState } from 'react';
import { BRICK_MAX_SECONDS, startBrickRun, type BrickChallengeView } from '@party/contracts';
import { useTexts } from '../i18n/texts.js';
import { BrickMapPreview, BrickRallyBoard } from '../minigames/brick-rally/board.js';
import { Countdown } from '../minigames/shared/countdown.js';
import { useServerNow } from '../minigames/shared/clock.js';
import { EndLine, MatchAvatar, MatchEnd, MatchLine, MatchMore, other, type MatchFrame, type Seat } from '../head-to-head/match-frame.js';
import { h } from '../head-to-head/h2h-words.js';
import { gameName } from '../presentation/game-names.js';

/** How often a racing phone tells the server its bricks left, at most. */
const PROGRESS_MS = 1500;
const clock = (ms: number) => { const seconds = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`; };

/**
 * A Brick Rally challenge (board 52/26): the match line with both players' bricks left and the time, the same map for
 * both, and under it each player's progress as a bar. Then the one end screen with both times and a rematch.
 */
export function BrickChallenge({ view, names, offset, busy, stake, frame, onReady, onClear, onProgress, onResign, onDeadline, onRematch }: {
  view: BrickChallengeView; names: [string, string]; offset: number; busy: boolean; stake: number; frame: MatchFrame;
  onReady: () => void; onClear: (trace: string) => void; onProgress: (left: number) => void; onResign: () => void; onDeadline: () => Promise<void>;
  onRematch?: (() => void) | undefined;
}) {
  const t = useTexts('brick-rally-challenge');
  const b = useTexts('brick-rally');
  const [more, setMore] = useState(false);
  const [expired, setExpired] = useState(false);
  const { seat, map, ready, startsAt, deadlineAt, times, outcome } = view;
  const them = other(seat);
  const total = useMemo(() => Math.max(1, startBrickRun(map).remaining), [map]);
  const [mine, setMine] = useState(total);
  const ownTime = times[seat];
  const racing = Boolean(startsAt && !outcome && !expired);
  const now = useServerNow(offset, racing);
  const looks = frame.looks ?? [undefined, undefined];

  useEffect(() => {
    if (!deadlineAt || outcome) return;
    const refreshWhenDue = () => { setExpired(true); void onDeadline(); };
    const timer = window.setTimeout(refreshWhenDue, Math.max(0, Date.parse(deadlineAt) - Date.now() - offset + 250));
    return () => window.clearTimeout(timer);
  }, [deadlineAt, offset, outcome, onDeadline]);

  // Bricks left go to the server at most every 1.5 s (the last count always follows), so the other phone sees the race.
  const sent = useRef({ at: 0, left: total, timer: 0 });
  const progress = (left: number) => {
    setMine(left);
    const state = sent.current; window.clearTimeout(state.timer);
    const send = () => { state.at = Date.now(); if (state.left !== left) { state.left = left; onProgress(left); } };
    const wait = state.at + PROGRESS_MS - Date.now();
    if (wait <= 0) send(); else state.timer = window.setTimeout(send, wait);
  };
  useEffect(() => () => window.clearTimeout(sent.current.timer), []);

  const leftOf = (who: Seat) => who === seat ? (ownTime !== null ? 0 : startsAt ? mine : null) : view.left?.[who] ?? null;
  const share = (who: Seat) => { const left = leftOf(who); return left === null ? 0 : Math.round((total - left) / total * 100); };
  const seconds = (time: number | null) => time === null ? t('noClear') : `${(time / 1000).toFixed(3)} s`;

  if (outcome) {
    const winner = outcome.kind === 'draw' ? null : outcome.seat === seat ? 0 : 1;
    const result = outcome.kind === 'draw' ? h('draw') : outcome.seat === seat ? h('youWin') : h('wins', { name: names[outcome.seat] });
    const how = outcome.kind !== 'draw' && outcome.reason === 'resigned' ? h('gaveUpShort', { name: outcome.seat === seat ? names[them] : h('youLabel') })
      : `${h('youLabel')} ${seconds(times[seat])} · ${names[them]} ${seconds(times[them])}`;
    const chips = !stake ? '' : outcome.kind === 'draw' ? h('stakesBack') : outcome.seat === seat ? h('plusChips', { count: stake.toLocaleString() }) : h('minusChips', { count: stake.toLocaleString() });
    return <section className="brick-challenge h2h h2h-framed h2h-ended">
      <EndLine game="brick-rally" onBack={frame.onBack} backLabel={frame.backLabel} balance={frame.balance} />
      <MatchEnd looks={[looks[seat], looks[them]]} names={[names[seat], names[them]]} winner={winner} title={result}
        line={[how, chips].filter(Boolean).join(' · ')} won={winner === 0} busy={busy} onAnother={frame.onAnother} onRematch={onRematch} />
    </section>;
  }

  const left = (who: Seat) => { const count = leftOf(who); return count === null ? '' : h('bricksLeft', { count }); };
  const middle = racing && deadlineAt && startsAt && now >= Date.parse(startsAt) ? clock(Date.parse(deadlineAt) - now) : h('vs');
  return <section className="brick-challenge h2h h2h-framed">
    <MatchLine label={h('versus', { first: names[seat], second: names[them] })} middle={middle} onBack={frame.onBack} backLabel={frame.backLabel}
      sides={[{ name: h('youLabel'), line: left(seat), look: looks[seat], toMove: !ready[seat] }, { name: names[them], line: left(them), look: looks[them], toMove: !ready[them] }]}
      onMore={!expired ? () => setMore(true) : undefined} />
    {expired ? <p className="h2h-hint" role="status">{t('checking')}</p> : ownTime !== null ? <div className="brick-challenge-done" role="status">
      <p className="h2h-turn">{b('cleared', { time: (ownTime / 1000).toFixed(3) })}</p>
      <p className="h2h-hint">{t('submitted')}</p>
    </div> : startsAt ? <Countdown startsAt={startsAt} offset={offset}>
      <BrickRallyBoard map={map} lives={view.lives} raceStart={Date.parse(startsAt) - offset}
        timeLimitMs={(view.timerSeconds ?? BRICK_MAX_SECONDS) * 1000} disabled={busy || more} onProgress={progress} onClear={result => onClear(result.brickTrace)} />
    </Countdown> : <>
      <p className="h2h-hint">{t('rules')}</p>
      <div className="brick-rally"><BrickMapPreview map={map} label={b('map')} /></div>
      {ready[seat] ? <p className="h2h-hint" role="status">{t('waiting')}</p> : <button className="primary side-go" type="button" disabled={busy} onClick={onReady}>{t('ready')}</button>}
    </>}
    {startsAt && !expired && <ul className="brick-race-bars" aria-label={h('versus', { first: names[seat], second: names[them] })}>
      {([seat, them] as const).map(who => <li key={who}>
        <MatchAvatar look={looks[who]} name={names[who]} size={22} />
        <span className="brick-race-bar" role="meter" aria-label={h('progressOf', { name: who === seat ? h('youLabel') : names[who], percent: share(who) })}
          aria-valuemin={0} aria-valuemax={100} aria-valuenow={share(who)}><span className={who === seat ? 'is-mine' : ''} style={{ width: `${share(who)}%` }} /></span>
        <strong>{share(who)}%</strong>
      </li>)}
    </ul>}
    {more && <MatchMore view={null} title={h('gameWith', { game: gameName('brick-rally'), name: names[them] })} how={t('rules')} them={names[them]} stake={stake} busy={busy}
      onClose={() => setMore(false)} onChat={frame.onChat} onGiveUp={ownTime === null ? onResign : undefined} />}
  </section>;
}
