import { translate } from '../../i18n/texts.js';
import { clapBeatCount, DEFAULT_REVEAL_EASING, MINIGAMES, RevealEasingSchema, rouletteColor, type MinigameSettings, type RoomSnapshot } from '@party/contracts';
import type { ReactNode } from 'react';
import { useLanguage } from '../../i18n/language.js';
import { useTexts } from '../../i18n/texts.js';
import { DrawingView, StoredDrawing } from '../../drawing/drawing-view.js';
import { formatPoints } from '../../room/results.js';
import { useText } from '../../presentation/look.js';
import { ResultFacts, type ResultFact } from './result-facts.js';
import { CutResult } from '../cut-the-line/cut-result.js';
import { AngleComparison } from '../match-the-angle/match-angle.js';
import { DotPhoneResult } from '../count-the-dots/dot-result.js';
import { GraphChart } from '../draw-the-graph/graph-chart.js';
import { CoinFace, CoinReveal } from '../heads-or-tails/coin.js';
import { betSummary, RouletteReveal } from '../red-or-black-roulette/roulette.js';
import { WordTiles } from '../hangman/board.js';
import { UndercoverReveal } from '../undercover/undercover.js';
import { DotReveal } from '../count-the-dots/dot-reveal.js';
import { STEP_RENDERERS } from './steps/renderers.js';
import { DrawingAnimation } from '../relay-drawing/animation-relay.js';
import { minigameGap, minigameResult, minigameShort, tenths } from './result-label.js';
import { PhoneEveryone } from '../../results/phone-everyone.js';
import { BehindDoors } from '../lucky-doors/behind-doors.js';
import { teamScored, useTeamResult } from './frame/team-frame.js';
import { GeoPhoneResult } from '../where-in-the-world/phone-result.js';
import { ArcadeMapReveal, ArcadePlaceBar } from '../../arcade/arcade-map-reveal.js';
import { isTapPlay } from '../where-in-the-world/host-steps.js';
import { GeoPlayResult } from '../where-in-the-world/phone-result-modes.js';
import { Icon } from '../../presentation/icons.js';
import { Avatar } from '../../players/avatar.js';
import { PlaceCard } from '../../room/place-card.js';
import { TogetherPhoneResult } from '../draw-together/phone-answer.js';
import { ResultPoints } from '../../room/reveal-stage.js';
import './phone-result.css';
import './frame/frame.css';

type Stage = NonNullable<RoomSnapshot['view']['stage']>;
type Reveal = NonNullable<Stage['reveal']>;
type Answer = Extract<Reveal['answer'], { kind: 'minigame' }>;
export function MinigamePhoneResult({ stage, state, answer, reveal, label, offset }: {
  stage: Stage; state: RoomSnapshot; answer: Answer; reveal: Reveal; label: string; offset: number;
}) {
  if (stage.minigame?.together) return <TogetherPhoneResult state={state} stage={stage} view={stage.minigame.together} offset={offset} place={ownPlace(state, stage, answer)} awardMilli={reveal.awards.find(award => award.playerId === state.selfPlayerId)?.amountMilli} />;
  return <PhoneResult stage={stage} state={state} answer={answer} reveal={reveal} label={label} offset={offset} />;
}
/** The place of this phone's team, or its own. */
function ownPlace(state: RoomSnapshot, stage: Stage, answer: Answer): number | null {
  const team = stage.teams?.teams.find(entry => entry.memberIds.includes(state.selfPlayerId ?? ''));
  return (team && answer.entries.find(entry => !entry.playerId && entry.teamId === team.teamId)?.place) ?? answer.entries.find(entry => entry.playerId !== null && entry.playerId === state.selfPlayerId)?.place ?? null;
}
function PhoneResult({ stage, state, answer, reveal, label, offset }: { stage: Stage; state: RoomSnapshot; answer: Answer; reveal: Reveal; label: string; offset: number }) {
  const t = useTexts('minigame-phone-results'); const kit = useTexts('minigame-kit'); const coinText = useTexts('coin');
  const c = useTexts('controls');
  const roulette = useTexts('roulette');
  const text = useText();
  const language = useLanguage();
  const game = answer.game;
  const settings = (stage.minigame?.settings ?? MINIGAMES[game].defaults) as MinigameSettings;
  const team = stage.teams?.teams.find(candidate => state.selfPlayerId && candidate.memberIds.includes(state.selfPlayerId));
  const teamEntry = team && answer.entries.find(entry => !entry.playerId && entry.teamId === team.teamId);
  // When a captain answers, the team's row holds the answer (the drawn circle, the cut, the bets…) for every member.
  const own = answer.entries.find(entry => entry.playerId !== null && entry.playerId === state.selfPlayerId) ?? (stage.teams?.answers === 'captain' ? teamEntry : undefined);
  const entry = own ?? teamEntry;
  const personalAward = reveal.awards.find(award => award.playerId === state.selfPlayerId);
  const teamAward = team && reveal.teamAwards.find(award => award.teamId === team.teamId);
  // Some team rounds route their points to the team rather than to each member.
  const award = personalAward ?? teamAward;
  const points = award ? formatPoints(award.amountMilli) : undefined;
  const place = teamEntry?.place ?? own?.place;
  const total = Number(award?.amountMilli ?? 0);
  const signed = points && total > 0 ? `+${points}` : points ?? '0';
  const seconds = (ms: number) => `${(ms / 1000).toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} s`;
  const percentage = (value: number) => `${value.toLocaleString(language, { maximumFractionDigits: 2 })}%`;
  const value = entry?.value;
  // With no screen watching, the phone plays the reveal the screen would have shown (the dots counted up, the coin, the wheel).
  const screenless = !state.screenConnected;
  // …and everyone's result under this phone's own: the first three and piles (results/phone-everyone.tsx).
  const everyone = screenless && <>{answer.doorsMilli && <BehindDoors milli={answer.doorsMilli} />}<PhoneEveryone state={state} stage={stage} answer={answer} /></>;
  // In teams (board MgPhoneTeamResult): the team's outcome first, then your part in it.
  const inTeam = useTeamResult(state, stage, answer, reading => reading === null ? '—' : game === 'tap-race' ? kit('tapsN', { count: reading }) : game === 'cut-the-line' ? translate('result-screen', 'labelOff', { value: minigameShort(game, reading, settings) }) : minigameResult(game, reading, settings, true));
  const teamResult = teamScored(stage) ? inTeam : null;
  // Where in the world?: the map with your pin, the answer and how far off you were (boards GG, GEO).
  // In the arcade (page 49) no screen shows the answer: every phone does, and the round moves on by itself.
  const arcadePlaces = Boolean(state.arcade && stage.minigame?.geoPlace);
  if (game === 'where-in-the-world' && isTapPlay(stage)) return arcadePlaces ? <><GeoPlayResult state={state} stage={stage} answer={answer} awardMilli={award?.amountMilli} place={place ?? null} label={label} /><ArcadePlaceBar state={state} stage={stage} /></> : <GeoPlayResult state={state} stage={stage} answer={answer} awardMilli={award?.amountMilli} place={place ?? null} label={label} />;
  if (game === 'where-in-the-world' && arcadePlaces) return <ArcadeMapReveal state={state} stage={stage} answer={answer} awardMilli={award?.amountMilli} label={label} />;
  if (game === 'where-in-the-world') return <GeoPhoneResult state={state} stage={stage} answer={answer} awardMilli={award?.amountMilli} place={place ?? null} label={label} />;
  if (answer.dotCount !== undefined) {
    const result = <><DotPhoneResult state={state} stage={stage} count={answer.dotCount} guess={own?.dotGuess} place={place ?? null} earned={BigInt(award?.amountMilli ?? 0)} label={text('results.title')} />{everyone}</>;
    return answer.dotReveal ? <DotReveal pattern={answer.dotReveal.pattern} startedAt={answer.dotReveal.startedAt} offset={offset}
      easing={RevealEasingSchema.safeParse(stage.minigame?.settings['revealEasing']).data ?? DEFAULT_REVEAL_EASING}>{result}</DotReveal> : result;
  }

  let facts: ResultFact[] = [];
  let visual: ReactNode;
  let note: string | undefined;
  // Page 53: a line under the points (how far off) and small chips (the target and yours; your pick and whether it won).
  let title: string | undefined;
  let chips: ReactNode;
  const self = state.players.find(player => player.id === state.selfPlayerId);
  const face = self && <Avatar look={self.look} size={30} />;
  const reading = value ?? '—';
  switch (game) {
    case 'stop-clock': {
      const target = (settings as MinigameSettings<'stop-clock'>).targetMs;
      const time = (ms: number) => (ms / 1000).toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      if (own?.value != null) title = t('offBy', { off: time(Math.abs(own.value - target)) });
      chips = <>
        <span className="mg-chip"><Icon name="target" size={22} className="mg-chip-target" /><span className="visually-hidden">{t('target')}:</span>{time(target)}</span>
        {own?.value != null && <span className="mg-chip">{face}<span className="visually-hidden">{t('stopped')}:</span>{time(own.value)}</span>}
      </>;
      break;
    }
    case 'reaction':
      facts = [[t('reaction'), own?.value == null ? '—' : `${own.value} ms`]];
      if (own?.value === null) note = c('falseStart');
      break;
    case 'tap-race': facts = [[t('taps'), reading]]; break;
    case 'clap-beat': facts = [[t('beats'), value == null ? '—' : `${value} / ${clapBeatCount(settings)}`]]; break;
    case 'speed-run': case 'brick-rally': facts = [[t('finish'), value == null ? '—' : seconds(value)]]; break;
    case 'perfect-circle':
      if (own?.stroke) visual = <div className="mg-personal-circle"><DrawingView drawings={[{ v: 1, strokes: [{ c: 0, w: 14, p: own.stroke }] }]} label={t('roundness')} /></div>;
      facts = [[t('roundness'), own?.value == null ? '—' : percentage(own.value / 10)]];
      break;
    case 'match-the-angle':
      if (stage.minigame?.angleTarget !== undefined) visual = <AngleComparison target={stage.minigame.angleTarget} guess={own?.angle} />;
      facts = [[t('target'), stage.minigame?.angleTarget === undefined ? '—' : `${stage.minigame.angleTarget}°`], [t('angle'), own?.angle === undefined ? '—' : `${tenths(own.angle)}°`]];
      if (own?.value != null) note = c('angleOff', { value: tenths(own.value) });
      break;
    case 'cut-the-line':
      if (stage.minigame?.cutTarget !== undefined) visual = <CutResult target={stage.minigame.cutTarget} cut={own?.cut} />;
      break;
    case 'draw-the-graph':
      if (answer.graph) visual = <div className="mg-personal-graph"><GraphChart chart={answer.graph} answer={answer.graph.hidden} showDifference
        traces={own?.graphLine ? [{ id: 'own', hue: own.graphHue ?? 210, line: own.graphLine }] : []} /></div>;
      facts = [[t('error'), own?.value == null ? '—' : percentage(own.value / 100)]];
      break;
    case 'heads-or-tails': {
      // The coin as it landed (the phone plays the flip itself with no screen watching), then your pick and whether it won.
      if (answer.coin) visual = screenless ? <CoinReveal coin={answer.coin} animate /> : <CoinFace side={answer.coin} />;
      if (answer.coin && !screenless) title = coinText(answer.coin === 'heads' ? 'itsHeads' : 'itsTails');
      const picked = value == null ? undefined : value === 0 ? 'heads' as const : 'tails' as const;
      const won = picked !== undefined && picked === answer.coin;
      if (picked) chips = <>
        <span className="mg-chip">{face}<Icon name={picked === 'heads' ? 'crown' : 'star'} size={22} /><span className="visually-hidden">{t('pick')}:</span>{coinText(picked)}</span>
        {answer.coin && <span className={`mg-chip-mark${won ? ' is-right' : ''}`}><Icon name={won ? 'check' : 'x'} size={19} label={translate('room', won ? 'correctMark' : 'wrongMark')} /></span>}
      </>;
      break;
    }
    case 'red-or-black-roulette': {
      const color = answer.roulette === undefined ? undefined : rouletteColor(answer.roulette);
      // The spinning wheel names where it landed itself.
      if (screenless && answer.roulette !== undefined) visual = <RouletteReveal pocket={answer.roulette} animate />;
      facts = [...(visual ? [] : [[t('landed'), color ? <span className={`mg-pocket ${color}`}>{answer.roulette} · {roulette(color)}</span> : '—'] satisfies ResultFact]),
        [roulette('yourBets'), own?.bets ? betSummary(own.bets) : '—']];
      break;
    }
    case 'hangman':
      if (answer.word) visual = <div className="hangman-reveal"><p>{translate('hangman', 'theWord')}</p><WordTiles pattern={answer.word} label={`${translate('hangman', 'theWord')}: ${answer.word.toUpperCase()}`} /></div>;
      facts = [[translate('hangman', 'wrongLetters'), value == null ? translate('hangman', 'hanged') : String(value)]];
      break;
    case 'undercover':
      if (answer.undercover) visual = <UndercoverReveal state={state} reveal={answer.undercover} />;
      break;
    case 'lucky-doors': facts = [[t('door'), value == null ? '—' : minigameResult(game, value, settings)]]; break;
    case 'majority': {
      // Big, as the points (owner, 16 Dec 2026: “chosen” was small): what the room chose, then your pick, green with the room.
      const winner = answer.entries.find(row => row.place === 1)?.value;
      const withRoom = winner != null && value != null && value === winner;
      visual = <div className={`mg-big-pick${withRoom ? ' is-with' : value == null ? '' : ' is-against'}`}>
        <p className="mg-big-pick-label">{t('majority')}</p>
        <p className="mg-big-pick-value">{winner == null ? t('tie') : minigameResult(game, winner, settings)}</p>
        <p className="mg-big-pick-own"><span>{t('pick')}</span><strong>{value == null ? '—' : minigameResult(game, value, settings)}</strong></p>
      </div>;
      break;
    }
    case 'bus': {
      const side = stage.minigame?.steps?.sides.find(side => team ? side.teamId === team.teamId : side.playerId === state.selfPlayerId);
      if (side) visual = STEP_RENDERERS.bus?.board?.(side, settings, false);
      facts = [[t('sips'), reading]];
      break;
    }
    case 'relay-drawing': {
      const relay = stage.minigame?.relay?.teams.find(side => side.teamId === team?.teamId);
      const animation = (settings as MinigameSettings<'relay-drawing'>).animation;
      if (relay?.parts.length) {
        const assetIds = relay.parts.map(part => part.assetId);
        visual = <div className="mg-personal-drawing">{animation
          ? <DrawingAnimation sessionId={state.view.sessionId} assetIds={assetIds} label={relay.name} />
          : <StoredDrawing sessionId={state.view.sessionId} assetIds={assetIds} label={relay.name} />}</div>;
      }
      facts = [[t(animation ? 'accuracy' : 'votes'), value == null || !animation ? reading : percentage(value)]];
      break;
    }
  }

  // While the coin or the wheel turns, the outcome below waits for it to land.
  const waits = screenless ? game === 'heads-or-tails' && answer.coin ? 'coin-result-list-animated' : game === 'red-or-black-roulette' && answer.roulette !== undefined ? 'roulette-results-animated' : undefined : undefined;
  // Page 53 (board 24): a medal with your place for the round, the points big, then the line and the chips; your place
  // in the game under it all. A game whose picture tells the result (the coin) starts with it.
  const placed = place != null && game !== 'heads-or-tails' && game !== 'red-or-black-roulette' && game !== 'majority';
  const earned = BigInt(award?.amountMilli ?? 0);
  const said = [placed ? (teamResult ? teamResult.title : teamEntry ? t('teamPlace', { place }) : kit('place', { place })) : '', points && total !== 0 ? signed : ''].filter(Boolean).join('. ');
  const head = <>
    {placed && (teamResult ? <p className="r-verdict-title">{teamResult.title}</p>
      : <span className={`mg-medal${place <= 3 ? ` is-${place}` : ''}`} aria-hidden="true">{place}</span>)}
    <ResultPoints earned={earned} />
    {said && <p className="visually-hidden">{said}</p>}
    {teamResult && <p className="mg-kit-sub">{teamResult.sub}</p>}
  </>;
  // Who is just ahead of you and by how much, and your best ever in this game (people with an account).
  const ahead = own && !teamEntry && own.place && own.place > 1 ? answer.entries.find(row => row.playerId && row.place === own.place! - 1) : undefined;
  const aheadName = ahead && state.players.find(player => player.id === ahead.playerId)?.displayName;
  const gap = aheadName && ahead?.value != null && own?.value != null ? minigameGap(game, ahead.value, own.value, settings) : null;
  const extra: ResultFact[] = [
    ...(aheadName && gap !== null ? [[kit('behind', { name: aheadName }), gap] satisfies ResultFact] : []),
    ...(state.view.ownBest !== undefined ? [[kit('bestEver'), game === 'tap-race' ? String(state.view.ownBest) : minigameResult(game, state.view.ownBest, settings)] satisfies ResultFact] : []),
  ];
  const allFacts = teamResult ? teamResult.facts : [...facts, ...extra];
  const lines = <>
    {title && <p className="r-verdict-title" role={game === 'heads-or-tails' ? 'status' : undefined}>{title}</p>}
    {chips && <div className="mg-chips">{chips}</div>}
  </>;
  const outcome = <>
    {allFacts.length > 0 && <ResultFacts facts={allFacts} />}
    {note ? <p className="mg-personal-note">{note}</p> : !entry && <p className="mg-personal-note">{t('noPlay')}</p>}
    {everyone}
  </>;
  const coinFirst = game === 'heads-or-tails';
  return <div className="mg-result-page">
    <div className="mg-personal-result" role="region" aria-label={label} data-game={game}>
      {waits ? <>{visual}<div className={`mg-personal-outcome ${waits}`}>{head}{lines}{outcome}</div></>
        : coinFirst ? <>{visual}{head}{lines}{outcome}</> : <>{head}{lines}{visual}{outcome}</>}
    </div>
    {!state.arcade && <PlaceCard state={state} stage={stage} />}
  </div>;
}
