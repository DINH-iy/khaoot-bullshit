import type { CSSProperties, ReactNode } from 'react';
import { TeamTile, Tick, HopFace, type Waiting } from '../before-results/parts.js';
import { translate } from '../i18n/texts.js';
import { Icon } from '../presentation/icons.js';
import { useLook, useText } from '../presentation/look.js';
import { at, f, u } from '../results/parts.js';
import type { Stage } from '../results/model.js';
import { ENDING_MS, formatRemaining, StageTimer, useTimerTotal } from '../room/stage-timer.js';
import { EVERYBODY, seats, teamPills, TOP_WIDTH, topRow } from './layout.js';
import { playText as t } from './words.js';

/** Where the players at the top end: left of the clock, or at the edge of the board without one. */
export const topEnd = (clock: boolean) => clock ? 1186 : 1376;

const Count = ({ done, total }: { done: number; total: number }) => <span className="play-count" style={{ height: u(52), padding: `0 ${u(18)} 0 ${u(10)}`, borderRadius: u(26), gap: u(10), marginLeft: u(10), fontSize: u(28) }}>
  <span className="be-tick is-in" style={{ width: u(34), height: u(34) }}><Icon name="check" /></span>{t('countDone', { count: done, total })}</span>;

/** How wide the players at the top are, so the name beside them knows where to stop. */
export function topWidth(people: readonly Waiting[], counted?: { done: number; total: number } | null): number {
  if (counted) return 200; if (people[0]?.entrant.team) return TOP_WIDTH;
  return people.length > EVERYBODY ? TOP_WIDTH : topRow(people.length).width;
}

/** Everybody small at the top, busy or done: faces, a pill per team, or in a big room the count and who is still busy. */
export function PlayersTop({ people, right, counted }: { people: readonly Waiting[]; right: number; /** Only this count, without saying who. */ counted?: { done: number; total: number } | null }) {
  if (counted) return <div className="play-top" style={{ ...at(right - TOP_WIDTH, 30, TOP_WIDTH, 66), gap: u(6) }}><Count {...counted} /></div>;
  if (!people.length) return null;
  if (people[0]!.entrant.team) { const fit = teamPills(people.map(who => ({ name: who.entrant.name, members: who.entrant.team!.members.length }))); const s = fit.scale;
    return <div className="play-top" style={{ ...at(right - TOP_WIDTH - 6, 28, TOP_WIDTH, 72), gap: u(16 * s) }}>{people.map((who, index) => { const { members, color } = who.entrant.team!; const shown = members.length > 4 ? members.slice(0, 3) : members;
      return <span key={who.entrant.key} className="play-pill" style={{ gap: u(10 * s), height: u(68 * s), padding: `0 ${u(14 * s)}`, borderRadius: u(34 * s), background: `color-mix(in srgb, ${color} 40%, var(--s))` }}>
        {fit.faces ? shown.map((member, place) => <HopFace key={member.id} who={{ out: false, done: Boolean(who.doneIds?.includes(member.id) || who.done), entrant: { ...who.entrant, key: member.id, person: member, team: null } }} size={52 * s} index={index + place} />)
          : <span className="res-person-face"><TeamTile who={who} size={46 * s} />{who.done && <Tick size={52 * s} />}</span>}
        {fit.faces && shown.length < members.length && <b className="res-value" style={{ fontSize: f(22 * s) }}>+{members.length - shown.length}</b>}
        <b className="res-cut" style={{ maxWidth: u(200 * s), fontSize: f(26 * s), fontWeight: 700 }}>{who.entrant.name}</b></span>; })}</div>; }
  const { shown, count } = seats(people.map(who => ({ key: who.entrant.key, done: Boolean(who.done), who })));
  if (count) return <div className="play-top" style={{ ...at(right - TOP_WIDTH, 30, TOP_WIDTH, 66), gap: u(6) }}>{shown.map(({ key, who }, index) => <HopFace key={key} who={who} size={46} index={index} />)}<Count {...count} /></div>;
  const row = topRow(shown.length); const { width } = row;
  return <div className="play-top" style={at(right - width, 32, width, 66)}>{shown.map(({ key, who }, index) => <span key={key} style={{ position: 'absolute', left: u(index * row.step), top: 0 }}><HopFace who={who} size={row.face} index={index} /></span>)}</div>;
}

/** The time at the top right, in the style's own timer; the last seconds are a big dot that counts. */
export function PlayClock({ stage, remaining, timerRef }: { stage: Stage; remaining: number | null; timerRef?: React.RefObject<HTMLDivElement | null> | undefined }) {
  const { theme } = useLook(); const text = useText(); const total = useTimerTotal(stage, remaining);
  if (remaining === null || stage.status !== 'ACTIVE') return <div ref={timerRef} className="play-clock" style={at(1176, 34, 200, 56)} />;
  const paused = stage.pausedRemainingMs !== null; const seconds = Math.ceil(remaining / 1000); const style = stage.sharedTimerStyle ?? theme.timerStyle; let face: ReactNode;
  const spoken = <><span className="visually-hidden" role="timer" aria-label={translate('room-extras', 'timeLeft')}>{text('timer.left', { time: formatRemaining(remaining) })}</span><span className="visually-hidden" role="status">{seconds ? '' : translate('room-extras', 'timeUp')}</span></>;
  if (!paused && remaining <= ENDING_MS) return <div ref={timerRef} className="play-clock" style={at(1216, 24, 160, 96)}><b className="play-last res-head" style={{ width: u(96), height: u(96), fontSize: u(60) }} aria-hidden="true">{seconds}</b>{spoken}</div>;
  if (style === 'ring') { const share = Math.max(0, Math.min(1, remaining / total)); const round = 2 * Math.PI * 16;
    face = <><svg viewBox="0 0 40 40" aria-hidden="true" style={{ width: u(46), height: u(46), transform: theme.timerTurn === 'counterclockwise' ? 'scaleX(-1)' : undefined }}><circle cx="20" cy="20" r="16" style={{ stroke: 'var(--t)', strokeOpacity: .16 }} />
      <circle cx="20" cy="20" r="16" transform="rotate(-90 20 20)" style={{ stroke: 'var(--ac)', strokeDasharray: `${(share * round).toFixed(2)} ${round.toFixed(2)}` }} /></svg>
      {theme.timerShowNumbers !== false && <b style={{ fontSize: f(40) }} aria-hidden="true">{seconds > 99 ? formatRemaining(remaining) : seconds}</b>}{spoken}</>; }
  else face = <StageTimer stage={stage} remaining={remaining} />;
  return <div ref={timerRef} className="play-clock" style={{ ...at(1016, 34, 360, 56), gap: u(12) } as CSSProperties}>{face}</div>;
}
