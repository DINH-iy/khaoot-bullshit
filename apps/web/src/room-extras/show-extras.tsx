import { WheelConfetti } from './wheel-confetti.js';
import { prepareWheelWin, trackWheelClicks, wheelLanded, type WheelAudio } from './wheel-clicks.js';
import { densePlace, podiumOrder, podiumSteps } from '../presentation/podium.js';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { RoomSnapshot, TextKey } from '@party/contracts';
import { contrast, sceneMediaUrl, TEXT_DEFAULTS } from '@party/contracts';
import { BreakArt } from './break-art.js';
import { useLook, useText } from '../presentation/look.js';
import { Avatar } from '../players/avatar.js';
import { translate, type TextKeyOf } from '../i18n/texts.js';
const x = (key: TextKeyOf<'room-extras'>, values?: Record<string, string | number>) => translate('room-extras', key, values);
import { Icon, type IconName } from '../presentation/icons.js';
import { navigate } from '../navigation.js';
import { ordinal } from '../i18n/ordinal.js';
import { useAwardIndex } from './award-step.js';
import './room-extras.css';

type View = RoomSnapshot['view'];

/** A break: the game is paused for everyone. Covers every screen until the host continues. */
export function BreakOverlay({ state, host, disabled, onContinue }: { state: RoomSnapshot; host: boolean; disabled: boolean; onContinue: () => void }) {
  const t = useText(); const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, []);
  if (!state.break.active) return null;
  const minutes = state.break.startedAt ? Math.max(0, Math.floor((now - Date.parse(state.break.startedAt)) / 60_000)) : 0;
  // A phone (page 53, 39): under the line, the break's picture, *Break* and the time since it began, big (a break has no
  // set length, so it counts up). The maker's own line under it stays.
  if (state.role === 'player') {
    const seconds = state.break.startedAt ? Math.max(0, Math.floor((now - Date.parse(state.break.startedAt)) / 1000)) : 0;
    return <div className="break-overlay is-phone" role="dialog" aria-modal="true" aria-labelledby="break-title">
      {state.view.breakPicture ? <img className="break-picture" src={sceneMediaUrl(state.view.breakPicture.id)} alt="" />
        : t('break.icon') !== TEXT_DEFAULTS['break.icon'] ? <p className="break-icon" aria-hidden="true"><span>{t('break.icon')}</span></p> : <BreakArt />}
      <h2 id="break-title">{t('break.title')}</h2>
      {t('break.text') !== TEXT_DEFAULTS['break.text'] ? <p>{t('break.text')}</p> : <p className="visually-hidden">{t('break.text')}</p>}
      <p className="break-clock" role="timer" aria-label={x('breakFor', { minutes })}>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</p>
    </div>;
  }
  return <div className="break-overlay" role="dialog" aria-modal="true" aria-labelledby="break-title">
    {/* Canvas page 21 (Rm_breakPhone, Rm_breakHost, Rm_breakTv): the break's graphic, how long it has been, and only the host's Continue.
        The graphic (owner, 14 Dec 2026): the game's own picture or GIF, else its own break mark, else the drawn cigarette. */}
    {state.view.breakPicture ? <img className="break-picture" src={sceneMediaUrl(state.view.breakPicture.id)} alt="" />
      : t('break.icon') !== TEXT_DEFAULTS['break.icon'] ? <p className="break-icon" aria-hidden="true"><span>{t('break.icon')}</span></p> : <BreakArt />}
    <h2 id="break-title">{t('break.title')}</h2>
    <p>{t('break.text')}</p>
    {minutes > 0 && <p className="break-time"><Icon name="clock" size={16} />{minutes} min</p>}
    {host && <button className="primary big" disabled={disabled} onClick={onContinue}>{t('break.host')}</button>}
    {host && <p className="break-host-note">{state.break.votes > 0 ? x('breakHostVotes', { votes: state.break.votes, count: state.players.length }) : x('breakHostOnly')}</p>}
  </div>;
}

/**
 * The wheel of fortune. A fresh spin covers the screen: the wheel turns for
 * its set time and stops on the entry the server picked. The result stays up
 * until the host closes the wheel (or moves on); then it stays small in a
 * corner ("Now: …") until the next spin.
 */
export function WheelOverlay({ wheel, offset, clicks, cues, folders, phone = false }: WheelAudio & { wheel: View['wheel']; offset: number; clicks: boolean; phone?: boolean }) {
  const spin = wheel.spin?.closed ? null : wheel.spin; const [now, setNow] = useState(() => Date.now() + offset);
  const spunAt = spin ? Date.parse(spin.spunAt) : 0; const landsAt = spin ? spunAt + spin.seconds * 1000 : 0;
  const win = useRef<(() => void) | undefined>(undefined);
  const winFile = typeof cues?.wheelWin === 'object' && cues.wheelWin.kind === 'media' ? cues.wheelWin : undefined;
  const winId = winFile?.id, start = winFile?.start, length = winFile?.length;
  useEffect(() => {
    if (!spin || !clicks || phone || !winFile || Date.now() + offset >= landsAt) return;
    const controller = new AbortController();
    win.current = prepareWheelWin(winFile, controller.signal);
    return () => { controller.abort(); win.current = undefined; };
  }, [spunAt, landsAt, clicks, phone, winId, start, length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!landsAt) return;
    const at = Date.now() + offset;
    setNow(at);
    if (at >= landsAt) return;
    const timer = setTimeout(() => setNow(landsAt), landsAt - at);
    return () => clearTimeout(timer);
  }, [landsAt, offset]);
  // The host clock controls the reveal. Rejoining a completed spin stays quiet.
  const [celebrated, setCelebrated] = useState<number>();
  const pending = useRef<number | null>(null);
  useEffect(() => {
    if (pending.current === spunAt && now >= landsAt) {
      setCelebrated(spunAt);
      if (clicks && !phone) {
        if (win.current) win.current();
        else wheelLanded(cues?.wheelWin, folders);
      }
    }
    pending.current = spin && now < landsAt ? spunAt : null;
  }, [spunAt, landsAt, now, clicks, phone, spin, cues, folders]);
  if (!spin || now < spunAt - 2000) return null;
  const done = now >= landsAt;
  // The shared screen (board RTv_wheel): the wheel on the left, what it says on the right. A phone (RPhone_wheel) shows the
  // result only: the wheel turns on the big screen.
  return <div className={`wheel-overlay${phone ? ' on-phone' : ''}`} role="status" aria-label={done ? `${spin.title}: ${spin.label}` : spin.title}>
    {done && celebrated === spunAt && <WheelConfetti key={spunAt} />}
    <p className="wheel-title">{spin.title}</p>
    {phone ? <span className="wheel-glyph" aria-hidden="true"><Icon name="ferris-wheel" size={96} /></span>
      : <WheelDisc cues={cues} folders={folders} announce={false} clicks={clicks} winner={done ? spin.index : undefined} entries={spin.entries} index={spin.index} seconds={spin.seconds} spinKey={spin.spunAt} colors={spin.colors} />}
    <div className="wheel-says">{!phone && <span className="wheel-says-label">{translate('room', 'wheelSays')}</span>}
      <p className={`wheel-result${done ? ' shown' : ''}`}>{done ? spin.label : '…'}</p>
      {/* The line under the result follows the scene's “The result stays” (owner, 17 Dec 2026: it promised a corner note that was never kept). */}
      {done && (phone || spin.note !== 'never') && <span className="wheel-says-sub">{translate('room', phone ? 'wheelLanded' : spin.note === 'once' ? 'wheelStaysScene' : spin.note === 'round' ? 'wheelStaysRound' : 'wheelStays')}</span>}</div>
  </div>;
}
// Work in percentages of the diameter so the layout scales with the wheel.
// A taller block needs to start farther from the hub to clear the wedge edges.
function fitWheelLabels(disc: HTMLElement, count: number) {
  const context = document.createElement('canvas').getContext('2d');
  if (!context) return;
  const slope = count > 2 ? Math.tan(Math.PI / count) : Infinity;
  for (const label of disc.querySelectorAll<HTMLElement>('.wheel-label i')) {
    const style = getComputedStyle(label);
    context.font = `${style.fontWeight} 100px ${style.fontFamily}`;
    const space = context.measureText(' ').width / 100;
    const words = (label.textContent ?? '').trim().split(/\s+/).map(word => context.measureText(word).width / 100);
    const minimum = Math.min(3.2, 45 * slope);
    // Try the largest type first. The outer corners must fit inside the rim.
    search: for (let step = 76; step >= 0; step--) {
      const size = Math.max(minimum, step / 10);
      let best = 0;
      for (let lines = 1; lines <= 5; lines++) {
        const halfHeight = size * lines * .55;
        const inner = Math.max(10, (halfHeight + .35) / slope);
        const width = Math.sqrt(46 * 46 - halfHeight * halfHeight) - inner;
        if (width <= 0) break;
        const capacity = width / size * .96;
        let used = 0, rows = 1;
        for (const word of words) {
          if (word > capacity) { rows = Infinity; break; }
          if (used && used + space + word > capacity) { rows++; used = 0; }
          used += (used ? space : 0) + word;
        }
        // If a very long entry cannot fit, clamp it at a readable size.
        if (rows > lines && (size > minimum || capacity * lines <= best)) continue;
        best = capacity * lines;
        label.style.fontSize = size + 'cqw';
        label.style.left = 50 + inner + '%';
        label.style.width = width + '%';
        label.style.webkitLineClamp = String(lines);
        if (rows <= lines) break search;
      }
      if (size === minimum) break;
    }
  }
}
/**
 * The wheel itself: one slice per entry in the wheel's own colours (or the game's answer
 * colours), each label in black or white, whichever reads better on its slice. A new
 * `spinKey` spins it again for `seconds`, ending with entry `index` under the pointer.
 * Used in the room and for the editor's test spin.
 */
export function WheelDisc({ entries, index, winner, seconds, spinKey, colors, cues, folders, clicks = true, announce = true, still = false }: WheelAudio & { entries: string[]; index: number; winner?: number | undefined; seconds: number; spinKey: string; colors?: string[] | undefined; still?: boolean; announce?: boolean; clicks?: boolean }) {
  const { theme } = useLook();
  const palette = colors?.length ? colors : theme.colors.answers;
  const count = entries.length; const slice = 360 / count;
  // Several full turns, ending with the picked slice under the pointer at the top.
  const turn = 360 * 6 - (index * slice + slice / 2);
  const disc = useRef<HTMLDivElement>(null);
  const labels = JSON.stringify(entries);
  const audio = useRef<WheelAudio>({});
  audio.current = { cues, folders };
  const soundKey = JSON.stringify([cues?.wheelClick, cues?.wheelWin]);
  useLayoutEffect(() => {
    const element = disc.current;
    if (!element) return;
    const fit = () => fitWheelLabels(element, count);
    fit();
    document.fonts?.addEventListener('loadingdone', fit);
    return () => document.fonts?.removeEventListener('loadingdone', fit);
  }, [labels, count, spinKey]);
  useEffect(() => {
    const element = disc.current;
    if (!element || still) return;
    const animation = element.getAnimations?.().find(item => 'animationName' in item && item.animationName === 'wheel-turn');
    return animation ? trackWheelClicks(element, count, animation, clicks ? audio.current : { cues: { wheelClick: 'off' } }, clicks && announce) : undefined;
  }, [still, clicks, announce, soundKey, count, spinKey, seconds, index]);
  const fill = (at: number) => palette[at % palette.length]!;
  const ink = (at: number) => contrast('#000000', fill(at)) >= contrast('#ffffff', fill(at)) ? '#1a1a1a' : '#ffffff';
  const gradient = `conic-gradient(${entries.map((_, at) => `${fill(at)} ${at * slice}deg ${(at + 1) * slice}deg`).join(', ')})`;
  return <div className="wheel-frame"><span className="wheel-pointer" aria-hidden="true" />
    <div ref={disc} className="wheel-disc" key={spinKey} style={{ background: gradient, '--turn': `${turn}deg`, '--spin-time': `${seconds}s`, ...(still ? { animation: 'none', transform: 'none' } : {}) } as React.CSSProperties} aria-hidden="true">
      {winner !== undefined && <span className="wheel-light" style={{
        transform: `rotate(${winner * slice}deg)`, '--slice': `${slice}deg`, '--winner': fill(winner),
      } as React.CSSProperties} />}
      {entries.map((label, at) => {
        const angle = at * slice + slice / 2 - 90;
        const restingAngle = angle + (winner === undefined ? 0 : turn);
        const flip = Math.cos(restingAngle * Math.PI / 180) < -1e-6;
        return <span key={at} className="wheel-label" data-winner={at === winner || undefined} style={{ transform: `rotate(${angle}deg)` }}>
          <i style={{ color: ink(at), transform: flip ? 'rotate(180deg)' : undefined }}>{label}</i>
        </span>;
      })}
      <span className="wheel-hub" aria-hidden="true" />
    </div></div>;
}
/** The last wheel result, small in a corner of the shared screen and as a line on phones. */
export function WheelBadge({ wheel }: { wheel: View['wheel'] }) {
  const t = useText(); if (!wheel.current) return null;
  return <p className="wheel-badge"><span>{wheel.current.title}</span><strong>{t('wheel.current', { result: wheel.current.label })}</strong></p>;
}

/** The drawing for each award's slide (board RTv_award). */
export const STAT_ICON: Partial<Record<string, IconName>> = { winner: 'trophy', teamWinner: 'users', mostCorrect: 'check', mostWrong: 'x', fastest: 'zap', slowest: 'clock', mostVotes: 'heart', minigameChamp: 'gamepad-2', luckiest: 'star', mostReactions: 'smile', scene: 'star', fewest: 'smile' };

/**
 * The end-of-game show: one award per slide. The shared screen (and the host's copy of it) shows the award the host
 * chose, moving on by itself unless the host stopped it (room-extras/award-step.ts); a phone steps through on its own.
 */
/**
 * Whether the game ends with the finale: its awards, or without any (none set, or nobody won one) the podium alone
 * (owner, 14 Dec 2026), as long as there are players to rank.
 */
/** Gold, silver and bronze (the same in every style). */
const MEDALS = ['#FBBF24', '#CBD5E1', '#CD8B4E'];
export const finaleShown = (state: RoomSnapshot) => state.view.status === 'FINISHED' && Boolean(state.view.awards?.length || state.players.length);

export function FinaleShow({ state, clockOffset = 0, editTitle }: { state: RoomSnapshot; clockOffset?: number; /** The editor: the title over the podium as a text to type in. */ editTitle?: ((shown: string) => React.ReactNode) | undefined }) {
  const t = useText(); const [own, setOwn] = useState(0); const [awardsOpen, setAwardsOpen] = useState(false);
  // Without awards the finale is the podium alone: the winner's slide, drawn from the scores.
  const podiumOnly = !state.view.awards?.length && finaleShown(state);
  // The author's end screen: its own title, confetti and picture (Game settings → End screen).
  const look = state.view.finaleLook;
  const slides: NonNullable<RoomSnapshot['view']['awards']> = podiumOnly ? [{ stat: 'winner', playerIds: [], value: '' }] : state.view.awards ?? [];
  const followsHost = state.role !== 'player';
  const shared = useAwardIndex(state, clockOffset);
  const at = followsHost ? shared : own; const setAt = setOwn;
  // On a phone: swipe or tap through the awards, or let them play by themselves.
  const [auto, setAuto] = useState(false);
  useEffect(() => { if (followsHost || !auto || slides.length < 2) return; const timer = setInterval(() => setOwn(value => (value + 1) % slides.length), 6000); return () => clearInterval(timer); }, [followsHost, auto, slides.length]);
  const startX = useRef<number | null>(null);
  if (!slides.length) return null;
  const go = (step: number) => { if (!followsHost) setOwn(value => (value + step + slides.length) % slides.length); };
  const slide = slides[Math.min(at, slides.length - 1)]!;
  // The author's own title for this award, or the game's text for its rule.
  const name = (entry: typeof slide) => entry.title ?? t(`stat.${entry.stat}` as TextKey);
  const players = slide.playerIds.map(id => state.players.find(player => player.id === id)).filter(player => player !== undefined);
  // The winner's slide on the shared screen (and the host's picture of it) is the podium (board RTv_finale): the first three by points.
  const totals = new Map(state.view.standings.map(row => [row.playerId, Number(row.amountMilli) / 1000]));
  const ranked = [...state.players].sort((a, b) => (totals.get(b.id) ?? 0) - (totals.get(a.id) ?? 0) || a.displayName.localeCompare(b.displayName));
  // A place counts ties: everyone with as many points shares it (nobody scored: all first).
  // Ties never skip a place (owner, 16 Dec 2026): 18, 18, 11 are first, first and second.
  const placeOf = (id: string) => densePlace(totals.get(id) ?? 0, ranked.map(player => totals.get(player.id) ?? 0));
  // The podium's steps: players who tie share one step (presentation/podium.ts).
  const steps = podiumSteps(ranked, player => placeOf(player.id)).map(step => ({ place: step.place, players: step.items }));
  const podium = slide.stat === 'winner' && followsHost && steps.length ? podiumOrder(steps) : null;
  // A phone starts with your own result (board RPhone_finale): your place, what you won, your numbers.
  const self = state.role === 'player' ? state.players.find(player => player.id === state.selfPlayerId) : undefined;
  // Your place counts ties in your favour: everyone with as many points shares it.
  const ownPlace = self ? placeOf(self.id) : 0;
  const won = self ? slides.filter(entry => entry.stat !== 'winner' && entry.playerIds.includes(self.id)) : [];
  const mine = self && ownPlace > 0 ? self : undefined;
  const heading = <h2 id="finale-heading"{...(mine && !awardsOpen ? { className: 'visually-hidden' } : {})}>{t(podiumOnly ? 'stat.podium' : 'stat.title')}{slides.length > 1 && <span className="finale-heading-count"> · {x('awardOf', { current: Math.min(at, slides.length - 1) + 1, total: slides.length })}</span>}</h2>;
  const show = <>
    {podiumOnly && !podium ? null : podium ? <div className="finale-slide finale-podium" key={at} aria-live="polite">
      {look?.confetti !== false && <div className="team-celebration-burst finale-confetti" aria-hidden="true">{Array.from({ length: 40 }, (_, index) =>
        <i key={index} style={{ '--x': `${(index * 37) % 100}%`, '--delay': `${(index * 173) % 2600}ms`, '--turn': `${(index * 53) % 360}deg`, // Sized by the screen's width (its pixels at 1920 wide), so a 4K TV gets pieces as big for its size (owner, 17 Dec 2026).
          width: `calc(var(--vw, 1vw) * ${((8 + (index % 3) * 3) / 19.2).toFixed(3)})`, height: `calc(var(--vw, 1vw) * ${((12 + (index % 4) * 3) / 19.2).toFixed(3)})`, background: `var(--a${index % 6 + 1})` } as React.CSSProperties} />)}</div>}
      {look?.picture && <img className="finale-picture" src={sceneMediaUrl(look.picture.id)} alt="" />}
      <p className="finale-podium-title">{(shown => editTitle ? editTitle(shown) : shown)(look?.title ?? translate('room', 'winnersOf', { title: state.view.title }))}</p>
      <ol>{podium.map(({ place, players: on }) => { const shown = on.slice(0, 6);
        return <li key={place} data-place={place} data-shared={on.length > 1 ? on.length : undefined} style={{ '--on-step': Math.min(on.length, 6) } as React.CSSProperties}>
          <span className="finale-podium-people">{shown.map(player => <span key={player.id}><Avatar look={player.look} size={place === 1 ? 104 : 84} /><strong>{player.displayName}</strong></span>)}
            {on.length > shown.length && <span className="finale-podium-more">+{on.length - shown.length}</span>}</span>
          <span className="finale-podium-points">{translate('room', 'pointsN', { points: (totals.get(on[0]!.id) ?? 0).toLocaleString('en') })}</span><span className="finale-podium-step">{place}</span></li>; })}</ol>
    </div> : <div className="finale-slide" key={at} aria-live="polite">
      <span className="finale-icon" aria-hidden="true"><Icon name={STAT_ICON[slide.stat] ?? 'star'} size={110} /></span>
      <p className="finale-stat">{name(slide)}</p>
      {slide.team && <p className="finale-team" style={{ '--team': slide.team.color } as React.CSSProperties}><span className="finale-team-dot" aria-hidden="true" />{slide.team.name}</p>}
      <div className="finale-people">{players.length ? players.map(player => <span key={player.id}><Avatar look={player.look} size={slide.team && players.length > 4 ? 56 : 84} /><strong>{player.displayName}</strong></span>) : <strong>—</strong>}</div>
      <p className="finale-value">{slide.value}</p>
    </div>}
    {slides.length > 1 && !followsHost && <div className="finale-nav">
      <button type="button" className="finale-step" aria-label={x('previousAward')} onClick={() => go(-1)}>‹</button>
      <span className="finale-count">{Math.min(at, slides.length - 1) + 1} / {slides.length}</span>
      <button type="button" className="finale-step" aria-label={x('nextAward')} onClick={() => go(1)}>›</button>
      <button type="button" className="finale-auto" aria-pressed={auto} onClick={() => setAuto(value => !value)}>{auto ? '⏸ Stop auto-play' : '▶ Auto-play'}</button>
    </div>}
    {slides.length > 1 && (followsHost
      // The shared screen: the awards as chips, the one on screen lit (the host moves them on).
      ? <ol className="finale-dots" aria-label={x('awards')}>{slides.map((entry, index) => <li key={index} aria-current={index === at ? 'true' : undefined}><span>{name(entry)}</span></li>)}</ol>
      : <div className="finale-dots" role="group" aria-label={x('awards')}>{slides.map((entry, index) => <button key={index} type="button" aria-pressed={index === at} aria-label={name(entry)} onClick={() => setAt(index)}><span aria-hidden="true">{name(entry)}</span></button>)}</div>)}
  </>;
  const swipe = { onPointerDown: (event: React.PointerEvent) => { startX.current = event.clientX; },
    onPointerUp: (event: React.PointerEvent) => { const from = startX.current; startX.current = null; if (from === null) return; const dx = event.clientX - from; if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1); } };
  // A phone (page 53, 28): your own result fills it, your face with your place as a medal; Photos and Awards at the foot.
  // Awards shows the awards one by one in its place (tap it again for your result).
  if (mine) {
    const awards = !podiumOnly;
    return <section className={`finale finale-me-page${awardsOpen ? ' is-awards' : ''}`} aria-labelledby="finale-heading" {...(awardsOpen ? swipe : {})}
      style={{ '--medal': ownPlace <= 3 ? MEDALS[ownPlace - 1] : 'var(--r-muted)' } as React.CSSProperties}>
      {heading}
      {awardsOpen ? <div className="finale-me-awards">{show}</div> : <div className="finale-me">
        <p className="visually-hidden">{translate('room', 'youCame', { place: ordinal(ownPlace) })}</p>
        <span className="finale-me-face" aria-hidden="true"><Avatar look={mine.look} size={200} /><span className={`finale-me-medal${ownPlace <= 3 ? ` is-${ownPlace}` : ''}`}>{ownPlace}</span></span>
        <b className="finale-me-place" aria-hidden="true">{ordinal(ownPlace)}</b>
        <p className="finale-me-sub">{translate('room', 'niceGameShort', { name: mine.displayName })}</p>
        <p className="finale-me-chips">
          <span className="finale-me-chip"><Icon name="star" size={22} /><span className="visually-hidden">{translate('room', 'statPoints')}:</span>{(totals.get(mine.id) ?? 0).toLocaleString('en')}</span>
          {awards && <span className="finale-me-chip"><Icon name="medal" size={22} /><span className="visually-hidden">{translate('room', 'statAwards')}:</span>{won.length}</span>}
        </p>
        {won.length > 0 && <p className="finale-me-won">{won.map((entry, index) => <span key={index} className="finale-me-award"><Icon name={STAT_ICON[entry.stat] ?? 'star'} size={24} />
          <span className="visually-hidden">{translate('room', 'wonAward')} </span>{name(entry)}</span>)}</p>}
      </div>}
      <div className="finale-me-actions">
        {/* Everything players made in this game, to look at and download (owner, 20 Dec 2026). */}
        <button type="button" className="finale-me-photos" onClick={() => navigate(`/?gallery=${state.view.sessionId}`)}><Icon name="image" size={22} />{translate('room', 'photos')}</button>
        {awards && <button type="button" className="finale-me-open" aria-pressed={awardsOpen} onClick={() => setAwardsOpen(open => !open)}><Icon name="trophy" size={22} />{x('awards')}</button>}
      </div>
    </section>;
  }
  return <section className={`finale${podium ? ' with-podium' : ''}`} aria-labelledby="finale-heading" {...swipe}>
    {heading}
    {show}
  </section>;
}
