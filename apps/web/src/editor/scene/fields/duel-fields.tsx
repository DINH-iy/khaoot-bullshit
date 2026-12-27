import { TERRITORY_MAPS, DEFAULT_POOL_START, HEAD_TO_HEAD_DEFAULTS, HEAD_TO_HEAD_KEYS, isHeadToHeadKey, placePoints, PoolBallBehaviorSchema, PoolFeltSchema, PoolShotSecondsSchema, POOL_SHOT_SECONDS, DEFAULT_POOL_SHOT_SECONDS, PoolMatchSecondsSchema, DEFAULT_POOL_FELT, POOL_MATCH_MAX_SECONDS, PoolStartSchema, type Places } from '@party/contracts';
import { PlacesFields } from './places-fields.js';
import { useState } from 'react';
import { ChoiceDialog, type CardChoice } from '../../controls/choice-dialog.js';
import { withDuelContest, type Stage } from '../../model.js';
import { PoolBehaviorFields } from '../../../head-to-head/eight-ball/behavior-fields.js';
import { PoolStartFields } from '../../../head-to-head/eight-ball/start-fields.js';
import { PoolFeltFields } from '../../../head-to-head/eight-ball/felt-fields.js';
import { translate, useTexts, type TextKeyOf } from '../../../i18n/texts.js';
import { gameDescription, gameHowToPlay, gameName } from '../../../presentation/game-names.js';
const t = (key: TextKeyOf<'editor-fields'>, values?: Record<string, string | number>) => translate('editor-fields', key, values);
import { Segmented } from '../../controls/segmented.js';
import { Icon } from '../../controls/icons.js';
import './pool-matchup.css';
import { Dropdown } from '../../../ui/dropdown.js';
import { SwitchRow } from '../../../ui/switch-row.js';
import { MAP_KEYS } from '../../../territory/territory-words.js';

const points = (milli: unknown) => typeof milli === 'string' ? String(Number(milli) / 1000) : '';
const milli = (text: string) => { const value = Math.round(Number(text)); return Number.isFinite(value) && value >= 0 ? String(Math.min(value, 999_999_999) * 1000) : '0'; };

// Every way a duel can be won: a contest in the room, or a game on the two phones.
const duelChoices = (): CardChoice[] => [{ value: 'host', label: t('anyContest'), description: t('anyContestText'), icon: 'swords' as const },
  ...HEAD_TO_HEAD_KEYS.map(key => ({ value: key, label: gameName(key), description: t('onPhones', { description: gameDescription(key) }), icon: 'swords' as const }))];

/**
 * A duel's settings: who duels (a random pair or the host's pick), how it is won
 * (any contest the host judges, or a head-to-head game on the two phones, with
 * its settings), the points for the winner and runner-up, and for each right bet.
 */
export function DuelFields({ part, stage, onChange, addTeams }: { part: 'settings' | 'rules' | 'points' | 'contest' | 'matchup' | 'table' | 'card'; stage: Stage; onChange: (next: Stage, field: string) => void; addTeams?: (() => void) | undefined }) {
  const c = useTexts('creature-duel');
  const cd = useTexts('country-duel'); const terr = useTexts('territory');
  const pool = useTexts('hosted-pool');
  const contest = (stage['contest'] as { kind: 'host' } | { kind: 'game'; game: string; settings?: Record<string, unknown> } | undefined) ?? { kind: 'host' };
  const game = contest.kind === 'game' && isHeadToHeadKey(contest.game) ? contest.game : null;
  const settings = contest.kind === 'game' ? contest.settings ?? {} : {};
  const ballBehavior = PoolBallBehaviorSchema.safeParse(settings['ballBehavior']);
  const poolStart = PoolStartSchema.safeParse(settings['start']);
  const felt = PoolFeltSchema.safeParse(settings['felt']);
  const shotSeconds = PoolShotSecondsSchema.safeParse(settings['shotSeconds']).data ?? DEFAULT_POOL_SHOT_SECONDS;
  const set = (change: Partial<Stage>, field: string) => onChange({ ...stage, ...change }, field);
  const [picking, setPicking] = useState(false);
  const teamPool = game === 'eight-ball' && stage['pick'] === 'teams';
  if (part === 'points' && game === 'eight-ball') {
    const value = stage['places'] as Places | undefined;
    return <>
      <label className="ed-inline">{pool(teamPool ? 'teamAward' : 'winnerAward')}
        <input type="number" min={0} value={points(value ? placePoints(value)[0] : '10000')}
          onChange={event => set({ places: { kind: 'list', pointsMilli: [milli(event.currentTarget.value)] } }, 'places')} /></label>
      {!teamPool && <label className="ed-inline">{pool('pickAward')}<input type="number" min={0} value={points(stage['betMilli'])}
        onChange={event => set({ betMilli: milli(event.currentTarget.value) }, 'bet')} /></label>}
    </>;
  }
  if (part === 'points') return <>
    <PlacesFields legend={t('duelists')} hint={t('duelistsHint')} required fallback={['10000']}
      value={stage['places'] as Places | undefined} onChange={places => { const copy: Stage = { ...stage }; if (places) copy['places'] = places; else delete copy['places']; onChange(copy, 'places'); }} />
    <label className="ed-inline">{t('perBet')}<input type="number" min={0} value={points(stage['betMilli'])} onChange={event => set({ betMilli: milli(event.target.value) }, 'bet')} /></label>
  </>;
  const contestChoice = <>
    {part === 'contest' ? <button type="button" className="calm-card-change ui-press" aria-haspopup="dialog"
      onClick={() => setPicking(true)}>{translate('scene-calm', 'change')}</button>
      : <button type="button" className="small-button" onClick={() => setPicking(true)}>{t('changeWon')}</button>}
    {picking && <ChoiceDialog title={t('howWon')} value={game ?? 'host'} choices={duelChoices()}
      onPick={next => { setPicking(false); if (next !== (game ?? 'host')) onChange(withDuelContest(stage, next), 'contest'); }} onClose={() => setPicking(false)} />}
  </>;
  if (part === 'contest') return contestChoice;
  // Board SceneTypeDuel: how the duel is won as a card on top of the Content tab, with one wide button to change it.
  if (part === 'card') return <div className="game-card duel-card">
    <div className="game-card-head"><span className="game-card-symbol" aria-hidden="true"><Icon name={game ? 'gamepad-2' : 'users'} size={18} /></span>
      <span className="game-card-names"><strong>{game ? t('gameOnPhones', { game: gameName(game) }) : t('contestInRoom')}</strong></span></div>
    <p>{game ? t('gameHow', { howToPlay: gameHowToPlay(game) }) : t('contestHow')}</p>
    <div className="game-card-actions duel-card-actions">{contestChoice}</div>
  </div>;
  const matchup = <div className={game === 'eight-ball' ? 'pool-matchup' : undefined}>
      <Segmented label={t('whoDuels')} value={String(stage['pick'] ?? 'random')} choices={[{ value: 'random', label: t('twoRandom') }, { value: 'host', label: t('hostPicks') },
        ...(game === 'eight-ball' ? [{ value: 'teams', label: pool('teams') }] : [])]} onChange={pick => set({ pick }, 'pick')} />
      {teamPool && (addTeams ? <button type="button" className="pool-team-setup" onClick={addTeams}>
        <span className="pool-team-setup-icon"><Icon name="users" size={18} /></span>
        <span>{pool('addTeams')}</span>
        <Icon name="plus" size={18} />
      </button> : <p className="pool-team-setup" role="status">
        <span className="pool-team-setup-icon"><Icon name="check" size={18} /></span>
        <span>{pool('teamsReady')}</span>
      </p>)}
    </div>;
  // The Ready moment (page 58), as a minigame's: how the game works, before the betting. On only when the scene says so.
  const readySwitch = game && <SwitchRow label={translate('minigame-configuration', 'ready')} hint={translate('minigame-configuration', 'readyDuelHint')} on={stage['ready'] === true}
    onChange={on => { const next = { ...stage }; if (on) next['ready'] = true; else delete next['ready']; onChange(next, 'ready'); }} />;
  if (part === 'table') return <>
    <PoolFeltFields value={felt.data ?? DEFAULT_POOL_FELT} onChange={next =>
      set({ contest: { kind: 'game', game: 'eight-ball', settings: { ...settings, felt: next } } }, 'pool-felt')} />
    <div className="configuration-timing"><PoolStartFields value={poolStart.data ?? DEFAULT_POOL_START} onChange={start =>
      set({ contest: { kind: 'game', game: 'eight-ball', settings: { ...settings, start } } }, 'pool-start')} /></div>
    <PoolBehaviorFields value={ballBehavior.data ?? { preset: 'arcade' }} onChange={behavior =>
      set({ contest: { kind: 'game', game: 'eight-ball', settings: { ...settings, ballBehavior: behavior } } }, 'ballBehavior')} />
  </>;
  if (part === 'matchup') return <>
    {matchup}
    <Segmented label={pool('shotClock')} value={String(shotSeconds)} choices={POOL_SHOT_SECONDS.map(seconds =>
      ({ value: String(seconds), label: seconds ? pool('shotSeconds', { seconds }) : pool('shotOff') }))}
      onChange={value => set({ contest: { kind: 'game', game: 'eight-ball', settings: { ...settings, shotSeconds: Number(value) } } }, 'shotSeconds')} />
    <label className="ed-inline">{pool('matchSeconds')}
      <input type="number" min={1} max={POOL_MATCH_MAX_SECONDS} placeholder={pool('unlimited')}
        value={typeof stage['matchSeconds'] === 'number' ? stage['matchSeconds'] : ''} onChange={event => {
          const next = { ...stage };
          if (!event.currentTarget.value) delete next['matchSeconds'];
          else {
            const parsed = PoolMatchSecondsSchema.safeParse(event.currentTarget.valueAsNumber);
            if (!parsed.success) return;
            next['matchSeconds'] = parsed.data;
          }
          onChange(next, 'matchSeconds');
        }} />
    </label>
    {readySwitch}
  </>;
  return <div className="duel-fields">
    {part !== 'rules' && matchup}
    {game === 'creature-duel' && <Segmented label={c('teamSize')} inline
      value={String((contest as { settings?: { size?: number } }).settings?.size ?? 1)}
      choices={[{ value: '1', label: c('solo') }, { value: '3', label: c('team') }]}
      onChange={size => set({ contest: { kind: 'game', game: 'creature-duel', settings: { size: Number(size) } } }, 'team-size')} />}
    {game === 'rps' && <Segmented label={t('winsNeeded')} inline value={String((contest as { settings?: { firstTo?: number } }).settings?.firstTo ?? HEAD_TO_HEAD_DEFAULTS.rps.firstTo)}
      choices={['1', '2', '3', '4', '5'].map(count => ({ value: count, label: count }))} onChange={count => set({ contest: { kind: 'game', game: 'rps', settings: { firstTo: Number(count) } } }, 'first-to')} />}
    {game === 'country-duel' && (() => {
      // The country duel (page 49, board 23): the map its country is drawn from, the points to win, the time per question.
      const own = { ...HEAD_TO_HEAD_DEFAULTS['country-duel'], ...(settings as Partial<typeof HEAD_TO_HEAD_DEFAULTS['country-duel']>) };
      const put = (change: Partial<typeof own>, field: string) => set({ contest: { kind: 'game', game: 'country-duel', settings: { ...own, ...change } } }, field);
      return <>
        <label className="ed-inline">{cd('map')}<Dropdown value={own.map} onChange={map => put({ map: map as typeof own.map }, 'duel-map')} options={TERRITORY_MAPS.map(map => ({ value: map, label: terr(MAP_KEYS[map]) }))} /></label>
        <Segmented label={t('winsNeeded')} inline value={String(own.firstTo)} choices={['1', '2', '3', '4', '5'].map(count => ({ value: count, label: count }))} onChange={count => put({ firstTo: Number(count) }, 'first-to')} />
        <Segmented label={cd('seconds')} inline value={String(own.seconds)} choices={['10', '20', '30', '45', '60'].map(count => ({ value: count, label: cd('secondsN', { count }) }))} onChange={count => put({ seconds: Number(count) }, 'duel-seconds')} />
      </>;
    })()}
    {readySwitch}
  </div>;
}
