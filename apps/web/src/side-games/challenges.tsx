import { useTexts } from '../i18n/texts.js';
import { Dropdown } from '../ui/dropdown.js';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { TERRITORY_MAPS, BRICK_PRESETS, CHALLENGE_GAMES, ChallengeSchema, HEAD_TO_HEAD_DEFAULTS, type BrickRaceSettings, type Challenge, type ChallengeGame, type DrawAnswer, type HeadToHeadMove, type HeadToHeadSettings } from '@party/contracts';
import { newId } from '../room/api.js';
import { chips, sideApi, isMyTurn, st } from './side-api.js';
import { BottomSheet } from '../room-extras/bottom-sheet.js';
import { ChallengeRow, challengeLines, otherOf } from './challenge-row.js';
import type { MatchFrame } from '../head-to-head/match-frame.js';
import type { IconName } from '../presentation/icon-paths.js';
import { gameHowToPlay, gameName } from '../presentation/game-names.js';
import { challengeProblem, type useChallenges } from './use-challenges.js';
import { ChallengeMapPicker, OpponentPicker, type ChallengePlayer, type ChallengePreset } from './challenge-pickers.js';
import { BrickRaceRuleFields } from '../minigames/brick-rally/rule-fields.js';
import { GameSymbol } from '../presentation/game-symbol.js';
import { Icon } from '../presentation/icons.js';
import { InviteSettings } from './challenge-invite-settings.js';
import { PoolChallengeSettings } from './challenge-pool-settings.js';
import { MAP_KEYS } from '../territory/territory-words.js';

// The boards (and chess) load only when a game is opened.
const HeadToHead = lazy(() => import('../head-to-head/boards.js').then(module => ({ default: module.HeadToHead })));
const BrickChallenge = lazy(() => import('./brick-challenge.js').then(module => ({ default: module.BrickChallenge })));

const STAKES = [0, 10, 25, 50, 100] as const;

/**
 * Challenges on a player's phone (boards 51/21–22 and 52/19–30): the list as one row per challenge, Challenge someone
 * on one sheet (who, the game and its settings, the stake), and a match on its own page in the one match frame. The
 * list updates over the room connection.
 */
export function Challenges({ sessionId, selfId, players, state, withChips, offset, title, onClose, startWith = null, against = null, onChat }: {
  sessionId: string; selfId: string | null; players: ChallengePlayer[];
  state: ReturnType<typeof useChallenges>; withChips: boolean; offset: number; title: string; onClose: () => void;
  /** Open straight on a new challenge for this game (from the side games list). */
  startWith?: ChallengeGame | null;
  /** Open straight on a new challenge against this player (Challenge in the dock's Players sheet). */
  against?: string | null;
  /** Chat privately with the other player of a match (when the room has chat). */
  onChat?: ((playerId: string) => void) | undefined;
}) {
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const viewStart = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [creating, setCreating] = useState<ChallengeGame | null>(startWith ?? (against ? 'rps' : null));
  const [opponent, setOpponent] = useState<string | null>(against);
  const list = state.data?.challenges ?? [];
  const balance = state.data?.balance ?? 0;
  const player = (id: string) => players.find(entry => entry.id === id);
  const name = (id: string) => player(id)?.displayName ?? st('someone');
  const act = (path: string, body: unknown = {}, onSuccess?: (challenge: Challenge) => void) => {
    setBusy(true);
    setError('');
    void sideApi(sessionId, path, body).then(data => {
      const updated = ChallengeSchema.parse(data);
      state.update(updated);
      onSuccess?.(updated);
      return state.refresh();
    }).catch(cause => setError(challengeProblem(cause))).finally(() => setBusy(false));
  };
  const current = list.find(entry => entry.id === open && (entry.status === 'PLAYING' || entry.status === 'FINISHED'));
  useEffect(() => {
    if (!current) return;
    viewStart.current?.closest('.side-page-body')?.scrollTo(0, 0);
    viewStart.current?.querySelector<HTMLButtonElement>('.match-round')?.focus({ preventScroll: true });
  }, [current?.id, current?.status]);
  const toList = () => { setOpen(null); setCreating(null); };
  const pill = withChips && state.data ? <p className="chip-pill sheet-chips"><Icon name="coins" size={16} /><strong>{balance.toLocaleString()}</strong></p> : undefined;

  if (current) {
    const names: [string, string] = [name(current.challengerId), name(current.opponentId)];
    const otherId = otherOf(current);
    const frame: MatchFrame = {
      onBack: toList, backLabel: st('allChallenges'), looks: [player(current.challengerId)?.look, player(current.opponentId)?.look],
      balance: withChips && state.data ? balance : undefined, onChat: onChat ? () => onChat(otherId) : undefined,
      onAnother: () => { setOpen(null); setOpponent(otherId); setCreating(current.game); },
    };
    const rematch = current.status === 'FINISHED' ? () => act(`/challenges/${current.id}/rematch`, { challengeId: newId() }, () => setOpen(null)) : undefined;
    // A full page (52/19–30): the match line on top, the game below; Esc goes back to the list unless a sheet is open on it.
    return <div className="side-page challenge-page match-page" role="dialog" aria-modal="true" aria-label={title}
      onKeyDown={event => { if (event.key !== 'Escape' || (event.target as Element).closest?.('.sheet-backdrop')) return; event.preventDefault(); event.stopPropagation(); toList(); }}>
      <div className="side-page-body"><div ref={viewStart} className="challenges challenge-match">
        {error && <p role="alert" className="error">{error}</p>}
        <Suspense fallback={<p role="status">{st('openingGame')}</p>}>
          {current.game === 'brick-rally' ? <BrickChallenge key={current.id} view={current.view} names={names} offset={offset} busy={busy} stake={current.stake} frame={frame}
            onReady={() => act(`/challenges/${current.id}/ready`)} onClear={brickTrace => act(`/challenges/${current.id}/clear`, { brickTrace })}
            onProgress={left => { void sideApi(sessionId, `/challenges/${current.id}/progress`, { left }).catch(() => undefined); }}
            onResign={() => act(`/challenges/${current.id}/resign`)} onDeadline={state.refresh} onRematch={rematch} />
          : <HeadToHead view={current.view} names={names} live={{ match: current.id, seats: [current.challengerId, current.opponentId] }} busy={busy} stake={current.stake} frame={frame}
            onMove={(move: HeadToHeadMove) => act(`/challenges/${current.id}/move`, { move })} onResign={() => act(`/challenges/${current.id}/resign`)}
            onDraw={(answer: DrawAnswer) => act(`/challenges/${current.id}/draw`, { answer })}
            /* A rematch is a new invitation to the other player: back to the list, where it waits for their answer. */
            onRematch={rematch} />}
        </Suspense>
      </div></div>
    </div>;
  }

  if (creating) return <BottomSheet title={st('challengeShort')} onClose={onClose} onBack={toList} actions={pill} className="challenge-sheet">
    <div className="challenges challenge-new">
      {error && <p role="alert" className="error">{error}</p>}
      <NewChallenge initialGame={creating} initialOpponent={opponent ?? undefined} players={players.filter(entry => entry.id !== selfId)} balance={balance} busy={busy} withChips={withChips}
        onSend={body => act('/challenges', body, () => { setCreating(null); setOpponent(null); })} />
    </div>
  </BottomSheet>;

  const incoming = list.filter(entry => entry.status === 'INVITED' && entry.mine === 'opponent');
  const order = (entry: Challenge) => entry.status === 'PLAYING' ? (isMyTurn(entry) ? 0 : 1) : 2;
  const going = list.filter(entry => (entry.status === 'PLAYING' || entry.status === 'INVITED') && !incoming.includes(entry)).sort((x, y) => order(x) - order(y));
  const done = list.filter(entry => entry.status === 'FINISHED' || entry.status === 'DECLINED' || entry.status === 'CANCELLED');
  const round = (icon: IconName, label: string, onClick: () => void, disabled = false) =>
    <button type="button" className="challenge-round" aria-label={label} disabled={disabled} onClick={onClick}><Icon name={icon} size={18} /></button>;
  const row = (entry: Challenge) => {
    const otherId = otherOf(entry); const lines = challengeLines(entry, name(otherId));
    if (entry.status === 'INVITED' && entry.mine === 'opponent') return <li key={entry.id} className="challenge-item is-incoming">
      <ChallengeRow player={player(otherId)} {...lines}>
        {round('x', st('noThanks'), () => act(`/challenges/${entry.id}/close`), busy)}
        <button type="button" className="primary challenge-play" disabled={busy || balance < entry.stake} onClick={() => act(`/challenges/${entry.id}/accept`, {}, accepted => setOpen(accepted.id))}>{st('play')}</button>
      </ChallengeRow>
      <InviteSettings challenge={entry} />
      {balance < entry.stake && <p className="hint">{st('needToAccept', { amount: chips(entry.stake) })}</p>}
    </li>;
    return <li key={entry.id} className="challenge-item"><ChallengeRow player={player(otherId)} {...lines}>
      {entry.status === 'PLAYING' && (isMyTurn(entry)
        ? <button type="button" className="primary challenge-play" onClick={() => setOpen(entry.id)}>{st('play')}</button>
        : round('chevron-right', st('open'), () => setOpen(entry.id)))}
      {entry.status === 'INVITED' && round('undo-2', st('takeBack'), () => act(`/challenges/${entry.id}/close`), busy)}
      {entry.status === 'FINISHED' && <>{round('play', st('resultWith', { game: gameName(entry.game), name: name(otherId) }), () => setOpen(entry.id))}
        {round('rotate-ccw', st('rematchWith', { name: name(otherId) }), () => act(`/challenges/${entry.id}/rematch`, { challengeId: newId() }), busy)}</>}
    </ChallengeRow></li>;
  };
  return <BottomSheet title={title} onClose={onClose} actions={pill} className="challenge-sheet">
    <div ref={viewStart} className="challenges challenge-hub" aria-busy={!state.data && !state.error}>
      {error && <p role="alert" className="error">{error}</p>}
      {!state.data ? (state.error ? <><p role="alert" className="error">{state.error}</p><button type="button" className="small-button" onClick={() => void state.refresh()}>{st('retry')}</button></> : null)
        : incoming.length + going.length + done.length === 0 ? <p className="hint">{st('none')}</p> : <>
          {incoming.length + going.length > 0 && <ul className="challenge-list" aria-label={st('yours')}>{[...incoming, ...going].map(row)}</ul>}
          {done.length > 0 && <section aria-labelledby="finished-heading"><h3 id="finished-heading" className="challenge-heading">{st('cFinished')}</h3>
            <ul className="challenge-list">{done.map(row)}</ul></section>}
        </>}
      <p className="hint challenge-kept">{st('keptWhileOn')}</p>
      <button type="button" className="primary challenge-create" onClick={() => setCreating('rps')}><Icon name="swords" size={20} />{st('challengeSomeone')}</button>
    </div>
  </BottomSheet>;
}

/**
 * Challenge someone (board 51/22): who as a row of avatars, the game as tiles that scroll sideways, the game's own
 * settings, the stake as fixed steps (those you can't afford dimmed), and Challenge {name}.
 */
function NewChallenge({ initialGame, initialOpponent, players, balance, busy, onSend, withChips }: { initialGame: ChallengeGame; initialOpponent?: string | undefined; players: ChallengePlayer[]; balance: number; busy: boolean; onSend: (body: unknown) => void; withChips: boolean }) {
  const c = useTexts('creature-duel');
  const race = useTexts('brick-rally-challenge');
  const [preset, setPreset] = useState<ChallengePreset>(BRICK_PRESETS[0]);
  const [brick, setBrick] = useState<BrickRaceSettings>({});
  const [size, setSize] = useState('1');
  const [pool, setPool] = useState<HeadToHeadSettings<'eight-ball'>>(HEAD_TO_HEAD_DEFAULTS['eight-ball']);
  const [selectedOpponent, setOpponent] = useState<string | undefined>(initialOpponent); const [game, setGame] = useState(initialGame);
  const opponent = players.find(entry => entry.id === selectedOpponent) ?? players[0];
  const [stake, setStake] = useState(0); const [firstTo, setFirstTo] = useState<number>(HEAD_TO_HEAD_DEFAULTS.rps.firstTo);
  const [duel, setDuel] = useState<HeadToHeadSettings<'country-duel'>>(HEAD_TO_HEAD_DEFAULTS['country-duel']);
  const cd = useTexts('country-duel'); const terr = useTexts('territory');
  // Without chips in the room a challenge is always for fun.
  const amount = withChips ? stake : 0;
  if (!opponent) return <p className="hint">{st('nobodyElse')}</p>;
  const settings = ({
    rps: { firstTo }, 'creature-duel': { size: Number(size) }, 'brick-rally': { ...brick, preset }, 'eight-ball': pool, 'country-duel': duel,
  } as Partial<Record<ChallengeGame, object>>)[game];
  const segments = (legend: string, value: number, onChange: (count: number) => void) => <fieldset className="challenge-steps"><legend>{legend}</legend>
    <span>{[1, 2, 3, 4, 5].map(count => <button key={count} type="button" aria-pressed={value === count} aria-label={st(count === 1 ? 'win' : 'wins', { count })}
      onClick={() => onChange(count)}>{count}</button>)}</span></fieldset>;
  return <form id="new-challenge" className="challenge-form" onSubmit={event => { event.preventDefault(); onSend({ challengeId: newId(), opponentId: opponent.id, game, stake: amount, settings }); }}>
    <OpponentPicker players={players} value={opponent} onChange={setOpponent} />
    <fieldset className="challenge-options"><legend>{st('game')}</legend>
      <GameChoices selected={game} onChoose={setGame} />
    </fieldset>
    <p className="hint">{game === 'brick-rally' ? race('rules') : gameHowToPlay(game)}</p>
    {game === 'rps' && segments(st('firstTo'), firstTo, setFirstTo)}
    {game === 'creature-duel' && <label className="challenge-field">{c('teamSize')}<Dropdown value={size} onChange={setSize}
      options={[{ value: '1', label: c('solo') }, { value: '3', label: c('team') }]} /></label>}
    {game === 'eight-ball' && <PoolChallengeSettings value={pool} onChange={setPool} />}
    {game === 'country-duel' && <><label className="challenge-field">{cd('map')}<Dropdown value={duel.map} onChange={map => setDuel({ ...duel, map: map as typeof duel.map })}
      options={TERRITORY_MAPS.map(map => ({ value: map, label: terr(MAP_KEYS[map]) }))} /></label>
      {segments(st('firstTo'), duel.firstTo, count => setDuel({ ...duel, firstTo: count }))}</>}
    {game === 'brick-rally' && <><ChallengeMapPicker value={preset} onChange={setPreset} /><BrickRaceRuleFields settings={brick} onChange={setBrick} /></>}
    {withChips && <fieldset className="challenge-steps is-stake"><legend>{st('stake')}</legend>
      <span>{STAKES.map(step => <button key={step} type="button" aria-pressed={stake === step} disabled={step > balance}
        onClick={() => setStake(step)}>{step ? step.toLocaleString() : st('stakeFun')}</button>)}</span></fieldset>}
    {withChips && amount > 0 && <p className="hint">{st('eachPut', { amount: chips(amount), total: chips(amount * 2) })}</p>}
    <button type="submit" className="primary challenge-send" disabled={busy || amount > balance}><Icon name="swords" size={20} />{st('challengeName', { name: opponent.displayName })}</button>
  </form>;
}

function GameChoices({ selected, onChoose }: { selected?: ChallengeGame; onChoose: (game: ChallengeGame) => void }) {
  return <div className="challenge-game-row">{CHALLENGE_GAMES.map(choice => <button key={choice} type="button"
    aria-pressed={selected === undefined ? undefined : choice === selected} onClick={() => onChoose(choice)}>
    <GameMark game={choice} /><span>{gameName(choice)}</span>
  </button>)}</div>;
}

function GameMark({ game }: { game: ChallengeGame }) {
  return <span className="challenge-game-mark" data-game={game} aria-hidden="true"><GameSymbol game={game} /></span>;
}
