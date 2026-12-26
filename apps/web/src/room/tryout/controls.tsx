import { useState } from 'react';
import { DEFAULT_POOL_START, POOL_BALL_PRESETS, POOL_MATCH_MAX_SECONDS, PoolMatchSecondsSchema, TEAM_MINIGAMES, MINIGAME_KEYS, TRYOUT_GAME_KEYS, GameCommandSchema, namesRevision, type PoolBallBehavior, type PoolStart, type TryoutGame } from '@party/contracts';
import { gameName } from '../../presentation/game-names.js';
import { GAME_COVERS } from '../../presentation/game-covers.js';
import { Icon } from '../../presentation/icons.js';
import { useBuiltLook } from '../../presentation/look.js';
import { Dropdown } from '../../ui/dropdown.js';
import { useTexts } from '../../i18n/texts.js';
import { newId } from '../api.js';
import { useRoom } from '../use-room.js';
import { Popover } from '../room-chrome.js';
import { hostPrimaryStep } from '../host/primary-step.js';
import { PoolBehaviorFields } from '../../head-to-head/eight-ball/behavior-fields.js';
import { PoolStartFields } from '../../head-to-head/eight-ball/start-fields.js';

const BALLS = [['arcade', 'ballsArcade'], ['realistic', 'ballsReal'], ['heavy', 'ballsSlow'], ['custom', 'ballsCustom']] as const;
const SIDES = ['left', 'right', 'random'] as const;

/**
 * The tryout's strip under the bench bar (boards Tryout_tap, Tryout_pool): the minigame, 8-ball's balls and start,
 * what is on now, Replay and Play. While the frame shows the shared screen the host's own step waits here too
 * (Start the round, Start with these teams…): the same button the host screen has (primary-step.ts).
 */
export function TryoutControls({ sessionId, phones }: { sessionId: string; phones: number }) {
  const t = useTexts('tryout'); const startText = useTexts('pool-start');
  const room = useRoom(sessionId);
  const stage = room.snapshot?.view.stage;
  const current = stage?.duel?.contest.kind === 'game' && stage.duel.contest.game === 'eight-ball' ? 'eight-ball' : stage?.minigame?.game;
  const [selection, setSelection] = useState<TryoutGame>();
  const [poolClock, setPoolClock] = useState('');
  const [poolBehavior, setPoolBehavior] = useState<PoolBallBehavior>({ preset: 'arcade' });
  const [poolStart, setPoolStart] = useState<PoolStart>(DEFAULT_POOL_START);
  const seconds = PoolMatchSecondsSchema.safeParse(Number(poolClock));
  const picked = selection ?? current ?? TRYOUT_GAME_KEYS[0]!;
  const active = room.snapshot?.tryout && room.snapshot.view.status !== 'FINISHED' && room.connection === 'Connected';
  const available = room.snapshot?.players.filter(player => player.connected) ?? [];
  const connected = available.length;
  const minPlayers = (game: TryoutGame) => Math.max(phones, TEAM_MINIGAMES.some(teamGame => teamGame === game) ? 2 : 1);
  const canPlay = (game: TryoutGame, freePlay = false) => active && !room.pending && !room.saving && connected >= (freePlay ? 1 : minPlayers(game)) &&
    (game !== 'eight-ball' || freePlay || !poolClock || seconds.success);
  const defaultFreePlay = picked === 'eight-ball' && phones === 1;
  const replayFreePlay = current === 'eight-ball' && (Boolean(stage?.duel?.practicePlayerId) || phones === 1);
  const tryGame = (game: TryoutGame, freePlay = false) => {
    if (!room.snapshot || !canPlay(game, freePlay)) return;
    const poolPlayers: [string] | [string, string] | undefined = game !== 'eight-ball' ? undefined
      : freePlay ? [available[0]!.id] : [available[0]!.id, available[1]!.id];
    room.send({ formatVersion: 1, type: 'minigame.tryout', commandId: newId(), sessionId, expectedRevision: room.snapshot.view.revision, game,
      ...(poolPlayers ? { poolPlayers, poolBallBehavior: poolBehavior, poolStart } : {}),
      ...(game === 'eight-ball' && !freePlay && seconds.success ? { poolSeconds: seconds.data } : {}) });
    setSelection(undefined);
  };

  // The host's step the round waits on (not Close answers: a tryout round ends by itself and shows its results).
  const look = useBuiltLook(undefined); const hostTexts = useTexts('host'); const poolText = useTexts('hosted-pool'); const playText = useTexts('play');
  const command = (type: string, extra: Record<string, unknown> = {}) => {
    if (!room.snapshot) return;
    room.send(GameCommandSchema.parse({ formatVersion: 1, commandId: newId(), sessionId, type, ...(namesRevision(type) ? { expectedRevision: room.snapshot.view.revision } : {}), ...extra }));
  };
  const step = hostPrimaryStep(room.snapshot, { t: look.text, h: hostTexts, poolText, playText }, command);
  const waiting = step && step.kind !== 'close' ? step : null;

  const options = [...MINIGAME_KEYS.map(game => ({ value: game, label: gameName(game), group: t('groupMinigames') })),
    { value: 'eight-ball', label: gameName('eight-ball'), group: t('groupDuels') }];
  const status = !room.snapshot ? t('connecting')
    : room.snapshot.view.status === 'FINISHED' ? t('closed')
    : connected < minPlayers(picked) ? t(minPlayers(picked) - connected === 1 ? 'waitingOne' : 'waitingMore', { count: minPlayers(picked) - connected })
    : defaultFreePlay ? t('onePhone')
    : current ? t('current', { game: gameName(current) }) : t('choose');
  return <section className="bench-tryout" aria-label={t('region')}>
    <span className="bench-label">{t('minigame')}</span>
    <span className="bench-tryout-game"><Icon name={GAME_COVERS[picked].icon} size={14} />
      <Dropdown label={t('minigame')} value={picked} options={options} onChange={value => setSelection(TRYOUT_GAME_KEYS.find(game => game === value))} /></span>
    {picked === 'eight-ball' && <>
      <span className="bench-label" id={`${sessionId}-balls`}>{t('balls')}</span>
      <div className="bench-seg" role="radiogroup" aria-labelledby={`${sessionId}-balls`}>
        {BALLS.map(([preset, key]) => <button key={preset} type="button" role="radio" aria-checked={poolBehavior.preset === preset} className="ui-press"
          onClick={() => setPoolBehavior(preset === 'custom' ? (poolBehavior.preset === 'custom' ? poolBehavior : { preset, ...POOL_BALL_PRESETS[poolBehavior.preset] }) : { preset })}>{t(key)}</button>)}
      </div>
      <span className="bench-label">{t('start')}</span>
      <Dropdown label={startText('side')} className="bench-tryout-start" value={poolStart.side} options={SIDES.map(side => ({ value: side, label: startText(side) }))}
        onChange={value => { const side = SIDES.find(option => option === value); if (side) setPoolStart({ ...poolStart, side }); }} />
      {/* The rest of 8-ball's options: its custom balls, the starting line and a match clock for two phones. */}
      <Popover label={t('poolOptions')} icon="sliders-horizontal" className="bench-tryout-more" align="start">
        {poolBehavior.preset === 'custom' && <PoolBehaviorFields value={poolBehavior} onChange={setPoolBehavior} customOnly />}
        <PoolStartFields value={poolStart} onChange={setPoolStart} lineOnly />
        {!defaultFreePlay && <label>{t('matchTime')}<input type="number" min={1} max={POOL_MATCH_MAX_SECONDS}
          placeholder={t('unlimited')} value={poolClock} onChange={event => setPoolClock(event.currentTarget.value)} /></label>}
      </Popover>
    </>}
    <span className="bench-tryout-status" role="status">{status}
      {current === 'eight-ball' && stage?.duel?.practicePlayerId && !defaultFreePlay && <> · {t('freePlay')}</>}
      {room.saving && <> · {t('opening')}</>}</span>
    {room.message && <span className="bench-tryout-error" role="alert">{room.message}</span>}
    {room.pending && room.message && !room.saving && <>
      <button type="button" className="bench-btn sec ui-press" disabled={!active} onClick={room.retry}>{t('retry')}</button>
      <button type="button" className="bench-btn sec ui-press" onClick={room.discard}>{t('clear')}</button></>}
    {waiting && <button type="button" className="bench-btn sec ui-press bench-tryout-step" disabled={!active || Boolean(room.pending) || waiting.blocked} onClick={waiting.run}>
      <Icon name="play" size={13} />{waiting.label}</button>}
    <button type="button" className="bench-btn sec ui-press" disabled={!current || !canPlay(current, replayFreePlay)} onClick={() => { if (current) tryGame(current, replayFreePlay); }}>
      <Icon name="rotate-cw" size={14} />{t('replay')}</button>
    {picked === 'eight-ball' && !defaultFreePlay && <button type="button" className="bench-btn sec ui-press" disabled={!canPlay(picked, true)} onClick={() => tryGame(picked, true)}>{t('freePlay')}</button>}
    <button type="button" className="bench-btn pri ui-press bench-play" disabled={!canPlay(picked, defaultFreePlay)} onClick={() => tryGame(picked, defaultFreePlay)}>
      <Icon name="play" size={13} />{defaultFreePlay ? t('freePlay') : t('playSelected')}</button>
  </section>;
}
