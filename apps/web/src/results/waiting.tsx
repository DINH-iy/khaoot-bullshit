import { formatRoomCode, UNDERCOVER_MIN_PLAYERS, type RoomSnapshot } from '@party/contracts';
import type { CSSProperties, ReactNode } from 'react';
import { translate } from '../i18n/texts.js';
import { howItWorks } from '../minigames/shared/frame/how-steps.js';
import { GAME_COVERS } from '../presentation/game-covers.js';
import { gameName } from '../presentation/game-names.js';
import { Icon } from '../presentation/icons.js';
import { withRound } from '../room/question-stage.js';
import { fitFaces } from './measure.js';
import type { Entrant, Stage } from './model.js';
import { at, f, Face, More, ResultScreen, Small, u, when, type TitleLook } from './parts.js';
import { everyone, seat, TeamName } from './rounds/shared.js';
import { resultText as t } from './words.js';

/** What a round on the shared screen waits for before it can be played (page 60): more players, or the host while its teams stand ready. */
export function waitingFor(stage: Stage | null | undefined): 'players' | 'host' | null {
  if (!stage || stage.teams?.forming || stage.explain) return null; const { minigame, duel } = stage;
  if (duel) return duel.pick === 'teams' && !duel.duelistIds ? 'players' : null; if (!minigame) return null;
  if (minigame.game === 'undercover') return minigame.undercover?.view.tooFew || (stage.reveal?.answer?.kind === 'minigame' && stage.reveal.answer.undercover && stage.reveal.answer.undercover.roles.length < UNDERCOVER_MIN_PLAYERS) ? 'players' : null;
  if (minigame.game === 'draw-together') return minigame.together?.phase === 'blocked' ? 'players' : null;
  return minigame.game === 'relay-drawing' && stage.teams && !stage.revealed && !minigame.startsAt ? 'host' : null;
}

interface Props { state: RoomSnapshot; stage: Stage }
function WaitScreen({ stage, title, look, people, children }: { stage: Stage; title: string; look: TitleLook; people: readonly Entrant[]; children: ReactNode }) {
  const game = stage.minigame?.game ?? (stage.duel?.contest.kind === 'game' ? stage.duel.contest.game : 'undercover');
  return <ResultScreen icon={GAME_COVERS[game].icon} name={withRound(stage, gameName(game))} title={title} look={look} fresh={false} paused={false} tint={{ '--how-tint': `var(--a${howItWorks(game, undefined, false).tint})` } as CSSProperties}
    ranking={<><p>{title}</p><p>{people.map(entrant => entrant.name).join(', ')}</p></>}>{children}</ResultScreen>;
}

/** Not enough players: who is here, an open place, and the room's code to come and take it. */
export function NotEnough({ state, stage }: Props) {
  const people = everyone(state, stage); const missing = Math.max(1, UNDERCOVER_MIN_PLAYERS - people.length); const undercover = stage.minigame?.game === 'undercover';
  const title = undercover ? missing === 1 ? t('fewOne') : t('fewMany', { count: missing }) : stage.duel ? translate('hosted-pool', 'needTeams') : translate('draw-together', 'needTeams');
  const named = people.length <= 5; const gap = people.length > 2 ? 40 : 90; const size = Math.min(210, (1312 - 220 - gap * people.length) / Math.max(1, people.length)); const fit = fitFaces(people.length, 960, 280, { largest: 100, gap: 10 });
  return <WaitScreen stage={stage} title={title} look={{ top: 120, size: 84 }} people={people}>
    <div className="res-faces" style={{ ...at(64, 290, 1312, 280), gap: u(named ? gap : 50), flexWrap: 'nowrap', alignItems: named ? 'flex-end' : 'center' }}>
      {named ? people.map(entrant => <span key={entrant.key} className="res-column"><Face entrant={entrant} size={size} /><b className="res-cut" style={{ maxWidth: u(size + gap * .8), marginTop: u(6), fontSize: f(34), lineHeight: 1.15 }}>{entrant.name}</b></span>)
        : <span className="res-faces" style={{ gap: u(10), width: u(960) }}>{people.slice(0, fit.shown).map(entrant => <Small key={entrant.key} entrant={entrant} size={fit.size} delay={0} />)}<More count={fit.more} /></span>}
      <span className="res-column" style={{ gap: u(12), color: 'var(--ac)' }}><span className="res-open-place" style={{ width: u(220), height: u(220) }}><Icon name="user-plus" className="res-open-icon" /></span><b style={{ fontSize: f(34), lineHeight: 1.15 }}>{t('labelYou')}</b></span></div>
    <p className="res-sentence" style={{ ...at(120, 640, 1200, 60), gap: u(12), fontSize: f(32) }}>{t('labelJoin')} <b style={{ color: 'var(--t)', fontSize: f(44), letterSpacing: '.04em' }}>{formatRoomCode(state.roomCode)}</b></p>
  </WaitScreen>;
}

/** The teams stand ready and the round has not started: what they will do, and who is with whom. */
export function TeamsWaiting({ state, stage }: Props) {
  const teams = (stage.teams?.teams ?? []).filter(team => team.teamId && team.memberIds.length).map(team => ({ side: seat(state, stage, { playerId: null, teamId: team.teamId }), color: team.color, members: team.memberIds.map(playerId => seat(state, stage, { playerId })) }));
  const rows = teams.length > 8 ? 3 : teams.length > 3 ? 2 : 1; const across = Math.ceil(teams.length / rows); const gap = rows > 1 ? 20 : 32; const width = (1312 - gap * (across - 1)) / Math.max(1, across); const height = (440 - gap * (rows - 1)) / rows; const head = rows === 1 ? 56 : rows === 2 ? 34 : 22;
  return <WaitScreen stage={stage} title={stage.prompt.trim() || gameName(stage.minigame!.game)} look={{ top: 96, size: 68 }} people={teams.map(team => team.side)}>
    {teams.map(({ side, color, members }, index) => { const row = Math.floor(index / across); const last = row === rows - 1 ? teams.length - row * across : across; const left = 64 + (1312 - last * width - (last - 1) * gap) / 2 + index % across * (width + gap);
      const names = rows === 1 && members.length <= Math.floor(width / 200); const fit = fitFaces(members.length, width - 48, height - head * 1.5 - (names ? 130 : 60), { largest: names ? 150 : 110, gap: 10 });
      return <div key={side.key} className="res-column" style={{ ...at(left, 226 + row * (height + gap), width, height), borderRadius: 'var(--card)', background: `color-mix(in srgb, ${color} 26%, var(--s))` }}>
        <TeamName entrant={side} size={head} /><span className="res-faces" style={{ gap: u(names ? 30 : 10), width: u(width - 40), marginTop: u(rows === 1 ? 34 : 12) }}>{names ? members.map(member => <span key={member.key} className="res-column" style={{ gap: u(6) }}><Face entrant={member} size={Math.min(150, fit.size)} /><b className="res-cut" style={{ maxWidth: u(170), fontSize: f(28), lineHeight: 1.15 }}>{member.name}</b></span>)
          : <>{members.slice(0, fit.shown).map(member => <Small key={member.key} entrant={member} size={fit.size} delay={0} />)}<More count={fit.more} /></>}</span></div>; })}
    <p className="res-sentence" style={{ ...at(320, 690, 800, 50), fontSize: f(30), ...when(0) }}>{t('labelReady')}</p>
  </WaitScreen>;
}
export const WaitingScreen = ({ what, ...props }: Props & { what: 'players' | 'host' }) => what === 'players' ? <NotEnough {...props} /> : <TeamsWaiting {...props} />;
