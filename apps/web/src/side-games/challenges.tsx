import { useTexts } from '../i18n/texts.js';
import { Dropdown } from '../ui/dropdown.js';
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { TERRITORY_MAPS, BRICK_PRESETS, CHALLENGE_GAMES, ChallengeSchema, HEAD_TO_HEAD_DEFAULTS, type BrickRaceSettings, type Challenge, type ChallengeGame, type DrawAnswer, type HeadToHeadMove, type HeadToHeadSettings } from '@party/contracts';
import { newId } from '../room/api.js';
import { chips, sideApi, isMyTurn, st } from './side-api.js';
import { rich } from '../i18n/rich.js';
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
const STATUS = { INVITED: 'stInvited', PLAYING: 'stPlaying', FINISHED: 'stFinished', DECLINED: 'stDeclined', CANCELLED: 'stCancelled' } as const satisfies Record<Challenge['status'], string>;

/**
 * Challenges on a player's phone: challenge another player to a head-to-head
 * game (rock paper scissors, tic-tac-toe, chess…), optionally for chips; answer
 * invitations; play; and watch or save the replay. The challenge list updates over the room connection.
 */
export function Challenges({ sessionId, selfId, players, state, withChips, offset, title, onClose, startWith = null, against = null }: {
  sessionId: string; selfId: string | null; players: ChallengePlayer[];
  state: ReturnType<typeof useChallenges>; withChips: boolean; offset: number; title: string; onClose: () => void;
  /** Open straight on a new challenge for this game (from the side games list). */
  startWith?: ChallengeGame | null;
  /** Open straight on a new challenge against this player (Challenge in the dock's Players sheet). */
  against?: string | null;
}) {
  const race = useTexts('brick-rally-challenge');
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const viewStart = useRef<HTMLDivElement>(null);
  const backButton = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState<string | null>(null); const [creating, setCreating] = useState<ChallengeGame | null>(startWith ?? (against ? 'rps' : null));
  const list = state.data?.challenges ?? [];
  const balance = state.data?.balance ?? 0;
  const name = (id: string) => players.find(player => player.id === id)?.displayName ?? st('someone');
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
    viewStart.current?.closest('.side-page-body')?.scrollTo(0, 0);
    backButton.current?.focus({ preventScroll: true });
  }, [current?.id, creating]);
  const backLabel = st('allChallenges');
  // A full page (canvas page 25, Side_challenges / Side_newChallenge): Back to all challenges (or close), the title, the chips;
  // the main action pinned at the bottom.
  const sheet = (children: ReactNode, foot?: ReactNode) => <div className="side-page challenge-page" role="dialog" aria-modal="true" aria-label={title}
    onKeyDown={event => { if (event.key !== 'Escape') return; event.preventDefault(); event.stopPropagation(); if (current || creating) { setOpen(null); setCreating(null); } else onClose(); }}>
    <header className="side-page-bar">
      <button ref={backButton} type="button" className="sheet-back" aria-label={current || creating ? backLabel : st('closeGames')} onClick={() => { if (current || creating) { setOpen(null); setCreating(null); } else onClose(); }}><Icon name="chevron-left" size={22} /></button>
      <h2>{creating ? st('challengeSomeone') : title}</h2>
      {withChips && state.data && <p className="chip-pill"><Icon name="coins" size={16} /><strong>{balance.toLocaleString()}</strong></p>}
    </header>
    <div className="side-page-body">{children}</div>
    {foot && <div className="side-page-foot">{foot}</div>}
  </div>;
  if (current) {
    const names: [string, string] = [name(current.challengerId), name(current.opponentId)];
    return sheet(<div ref={viewStart} className="challenges challenge-match">
      {/* The stake stands next to the game's name (page 24); brick rally keeps it here. */}
      {current.stake > 0 && current.status === 'PLAYING' && current.game === 'brick-rally' && <p className="hint">{st('atStake', { amount: chips(current.stake), total: chips(current.stake * 2) })}</p>}
      {error && <p role="alert" className="error">{error}</p>}
      <Suspense fallback={<p role="status">{st('openingGame')}</p>}>
        {current.game === 'brick-rally' ? <BrickChallenge key={current.id} view={current.view} names={names} offset={offset} busy={busy}
          onReady={() => act(`/challenges/${current.id}/ready`)} onClear={brickTrace => act(`/challenges/${current.id}/clear`, { brickTrace })}
          onResign={() => act(`/challenges/${current.id}/resign`)} onDeadline={state.refresh} />
        : <HeadToHead view={current.view} names={names} live={{ match: current.id, seats: [current.challengerId, current.opponentId] }} busy={busy} stake={current.stake}
          onMove={(move: HeadToHeadMove) => act(`/challenges/${current.id}/move`, { move })} onResign={() => act(`/challenges/${current.id}/resign`)}
          onDraw={(answer: DrawAnswer) => act(`/challenges/${current.id}/draw`, { answer })}
          /* A rematch is a new invitation to the other player: back to the list, where it waits for their answer. */
          onRematch={current.status === 'FINISHED' ? () => act(`/challenges/${current.id}/rematch`, { challengeId: newId() }, () => setOpen(null)) : undefined} />}
      </Suspense>
    </div>);
  }
  if (creating) return sheet(<div ref={viewStart} className="challenges">
    {error && <p role="alert" className="error">{error}</p>}
    <NewChallenge initialGame={creating} initialOpponent={against ?? undefined} players={players.filter(player => player.id !== selfId)} balance={balance} busy={busy} withChips={withChips}
      onSend={body => act('/challenges', body, () => setCreating(null))} />
  </div>);
  const incoming = list.filter(entry => entry.status === 'INVITED' && entry.mine === 'opponent');
  const rest = list.filter(entry => !incoming.includes(entry));
  return sheet(<div ref={viewStart} className="challenges challenge-hub">
    {error && <p role="alert" className="error">{error}</p>}
    {incoming.length > 0 && <section aria-labelledby="incoming-heading" className="challenge-group"><h3 id="incoming-heading">{st('challenged')}</h3>
      <ul className="plain-list">{incoming.map(entry => <li key={entry.id} className="challenge-card">
        <div className="challenge-card-line"><GameMark game={entry.game} />
          <p>{rich(st(entry.stake ? 'challengesYouFor' : 'challengesYou', { game: gameName(entry.game), ...(entry.stake ? { amount: chips(entry.stake) } : {}) }), { name: <strong>{name(entry.challengerId)}</strong> })}</p>
        </div>
        <InviteSettings challenge={entry} />
        <div className="actions"><button type="button" className="primary" disabled={busy || balance < entry.stake} onClick={() => act(`/challenges/${entry.id}/accept`, {}, accepted => setOpen(accepted.id))}>{st('accept')}</button>
          <button type="button" className="ghost" disabled={busy} onClick={() => act(`/challenges/${entry.id}/close`)}>{st('noThanks')}</button></div>
        {balance < entry.stake && <p className="hint">{st('needToAccept', { amount: chips(entry.stake) })}</p>}
      </li>)}</ul></section>}
    <section aria-labelledby="mine-heading" className="challenge-group" aria-busy={!state.data && !state.error}><h3 id="mine-heading">{st('yours')}</h3>
      {!state.data ? (state.error ? <><p role="alert" className="error">{state.error}</p><button type="button" className="small-button" onClick={() => void state.refresh()}>{st('retry')}</button></> : null)
        : rest.length === 0 ? <p className="hint">{st('none')}</p>
        : <ul className="plain-list">{rest.map(entry => { const other = entry.mine === 'challenger' ? entry.opponentId : entry.challengerId;
          const myTurn = isMyTurn(entry);
          return <li key={entry.id} className="challenge-card">
            <div className="challenge-card-line"><GameMark game={entry.game} />
              <div><p>{rich(st('withName', { game: gameName(entry.game) }), { name: <strong>{name(other)}</strong> })}</p>
                <p className="challenge-meta">{myTurn ? <strong>{entry.game === 'brick-rally' ? race('ready') : st('yourMove')}</strong> : st(STATUS[entry.status])}{entry.stake ? ` · ${chips(entry.stake)}` : ''}</p>
              </div>
            </div>
            <div className="actions">
              {(entry.status === 'PLAYING' || entry.status === 'FINISHED') && <button type="button" className="small-button" onClick={() => setOpen(entry.id)}>{entry.status === 'FINISHED' ? (entry.game === 'brick-rally' ? race('result') : st('result')) : st('open')}</button>}
              {entry.status === 'INVITED' && <button type="button" className="ghost small-button" disabled={busy} onClick={() => act(`/challenges/${entry.id}/close`)}>{st('takeBack')}</button>}
            </div></li>; })}</ul>}
    </section>
    <p className="hint challenge-kept">{st('keptWhileOn')}</p>
  </div>, <button type="button" className="primary challenge-create" onClick={() => setCreating('rps')}>{st('challengeSomeone')}</button>);
}

/** The − and + steps of the stake. */
const STAKE_STEP = 10;

function NewChallenge({ initialGame, initialOpponent, players, balance, busy, onSend, withChips }: { initialGame: ChallengeGame; initialOpponent?: string | undefined; players: ChallengePlayer[]; balance: number; busy: boolean; onSend: (body: unknown) => void; withChips: boolean }) {
  const c = useTexts('creature-duel');
  const race = useTexts('brick-rally-challenge');
  const [preset, setPreset] = useState<ChallengePreset>(BRICK_PRESETS[0]);
  const [brick, setBrick] = useState<BrickRaceSettings>({});
  const [size, setSize] = useState('1');
  const [pool, setPool] = useState<HeadToHeadSettings<'eight-ball'>>(HEAD_TO_HEAD_DEFAULTS['eight-ball']);
  const [selectedOpponent, setOpponent] = useState<string | undefined>(initialOpponent); const [game, setGame] = useState(initialGame);
  const opponent = players.find(player => player.id === selectedOpponent) ?? players[0];
  const [stake, setStake] = useState('0'); const [firstTo, setFirstTo] = useState(String(HEAD_TO_HEAD_DEFAULTS.rps.firstTo));
  const [duel, setDuel] = useState<HeadToHeadSettings<'country-duel'>>(HEAD_TO_HEAD_DEFAULTS['country-duel']);
  const cd = useTexts('country-duel'); const terr = useTexts('territory');
  // Without chips in the room a challenge is always for fun.
  const amount = withChips ? Math.max(0, Math.round(Number(stake) || 0)) : 0;
  if (!opponent) return <p className="hint">{st('nobodyElse')}</p>;
  const settings = ({
    rps: { firstTo: Number(firstTo) }, 'creature-duel': { size: Number(size) }, 'brick-rally': { ...brick, preset }, 'eight-ball': pool, 'country-duel': duel,
  } as Partial<Record<ChallengeGame, object>>)[game];
  return <form id="new-challenge" className="challenge-form" onSubmit={event => { event.preventDefault(); onSend({ challengeId: newId(), opponentId: opponent.id, game, stake: amount, settings }); }}>
    <OpponentPicker players={players} value={opponent} onChange={setOpponent} />
    <fieldset className="challenge-options"><legend>{st('game')}</legend>
      <GameChoices selected={game} onChoose={setGame} />
    </fieldset>
    <p className="hint">{game === 'brick-rally' ? race('rules') : gameHowToPlay(game)}</p>
    {/* The game's own settings and the stake together on one card (board Side_newChallenge). */}
    <div className="challenge-settings">
      {game === 'rps' && <fieldset className="challenge-segments"><legend>{st('firstTo')}</legend>
        <span>{[1, 2, 3, 4, 5].map(count => <button key={count} type="button" aria-pressed={firstTo === String(count)} aria-label={st(count === 1 ? 'win' : 'wins', { count })}
          onClick={() => setFirstTo(String(count))}>{count}</button>)}</span></fieldset>}
      {game === 'creature-duel' && <label>{c('teamSize')}<Dropdown value={size} onChange={setSize}
        options={[{ value: '1', label: c('solo') }, { value: '3', label: c('team') }]} /></label>}
      {game === 'eight-ball' && <PoolChallengeSettings value={pool} onChange={setPool} />}
      {game === 'country-duel' && <><label>{cd('map')}<Dropdown value={duel.map} onChange={map => setDuel({ ...duel, map: map as typeof duel.map })}
        options={TERRITORY_MAPS.map(map => ({ value: map, label: terr(MAP_KEYS[map]) }))} /></label>
        <fieldset className="challenge-segments"><legend>{st('firstTo')}</legend>
          <span>{[1, 2, 3, 4, 5].map(count => <button key={count} type="button" aria-pressed={duel.firstTo === count} aria-label={st(count === 1 ? 'win' : 'wins', { count })}
            onClick={() => setDuel({ ...duel, firstTo: count })}>{count}</button>)}</span></fieldset></>}
      {game === 'brick-rally' && <><ChallengeMapPicker value={preset} onChange={setPreset} /><BrickRaceRuleFields settings={brick} onChange={setBrick} /></>}
      {withChips && <div className="challenge-stake"><label htmlFor="challenge-stake">{st('stakeShort')}</label>
        <span><button type="button" aria-label={st('stakeLess')} disabled={amount <= 0} onClick={() => setStake(String(Math.max(0, amount - STAKE_STEP)))}><Icon name="minus" size={16} /></button>
          <input id="challenge-stake" type="number" inputMode="numeric" min={0} max={balance} step={STAKE_STEP} value={stake} onChange={event => setStake(event.target.value)} />
          <button type="button" aria-label={st('stakeMore')} disabled={amount + STAKE_STEP > balance} onClick={() => setStake(String(Math.min(balance, amount + STAKE_STEP)))}><Icon name="plus" size={16} /></button></span></div>}
      {withChips && <p className="hint">{amount > 0 ? st('eachPut', { amount: chips(amount), total: chips(amount * 2) }) : st('forFun')}</p>}
    </div>
    <button type="submit" className="primary challenge-send" disabled={busy || amount > balance}>{st('sendTo', { name: opponent.displayName })}</button>
  </form>;
}

function GameChoices({ selected, onChoose }: { selected?: ChallengeGame; onChoose: (game: ChallengeGame) => void }) {
  return <div className="challenge-game-grid">{CHALLENGE_GAMES.map(choice => <button key={choice} type="button"
    aria-pressed={selected === undefined ? undefined : choice === selected} onClick={() => onChoose(choice)}>
    <GameMark game={choice} /><span>{gameName(choice)}</span>
  </button>)}</div>;
}

function GameMark({ game }: { game: ChallengeGame }) {
  return <span className="challenge-game-mark" data-game={game} aria-hidden="true"><GameSymbol game={game} /></span>;
}
