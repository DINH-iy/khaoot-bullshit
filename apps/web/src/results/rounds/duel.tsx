import { countryName, type HeadToHeadView, type RoomSnapshot } from '@party/contracts';
import { asGameLanguage } from '../../i18n/game-language.js';
import { currentLanguage } from '../../i18n/language.js';
import { howItWorks } from '../../minigames/shared/frame/how-steps.js';
import { GAME_COVERS } from '../../presentation/game-covers.js';
import { gameName } from '../../presentation/game-names.js';
import { fitFaces } from '../measure.js';
import type { Entrant, Stage } from '../model.js';
import { at, Crown, f, Face, More, Points, Small, u, when } from '../parts.js';
import { arrival } from '../measure.js';
import { resultText as t } from '../words.js';
import { DuelPicture } from './duel-pictures.js';
import { RoundScreen, seat, type RoundProps } from './shared.js';

type Duel = NonNullable<Stage['duel']>;
export const duelMatch = (duel: Duel): HeadToHeadView | null => duel.contest.kind === 'game' ? duel.contest.view : null;
/** Whether a duel is over: somebody won, the host called a draw, or the game itself was drawn. */
export const duelOver = (stage: Stage): boolean => { const { duel } = stage; return Boolean(duel?.duelistIds && !duel.practicePlayerId && (duel.winnerId || duel.tie || (!duel.poolTie && duelMatch(duel)?.outcome?.kind === 'draw'))); };

/** What happened: how the game itself was won, who gave up, or just who won. */
export function duelTitle(duel: Duel, names: readonly [string, string], won: 0 | 1 | null): string {
  if (won === null) return t('draw'); const view = duelMatch(duel); const name = names[won]; const { outcome, board } = view ?? {};
  if (outcome?.kind === 'win' && outcome.reason === 'resigned') return t('gaveUp', { name: names[outcome.seat === 0 ? 1 : 0] }); if (outcome?.kind !== 'win' || !board) return t('duelWon', { name });
  switch (board.game) {
    case 'rps': { const pick = board.last?.picks[won]; return pick === 'rock' ? t('rpsRock') : pick === 'paper' ? t('rpsPaper') : pick === 'scissors' ? t('rpsScissors') : t('duelWon', { name }); }
    case 'tictactoe': return board.line ? t('threeRow') : t('duelWon', { name });
    case 'chess': return t('checkmate');
    case 'creature-duel': return t('fightWon', { name });
    case 'eight-ball': return board.ending === 'clean' ? t('poolWon') : t('duelWon', { name });
    case 'country-duel': return t('countryWon', { name, country: countryName(board.country, asGameLanguage(currentLanguage()) ?? 'en') });
  }
}

/** A duel on the shared screen: the winner big with everyone who bet on them, how it ended, and the other one. Without a game, or after a draw, both are big. */
export function DuelResult({ state, stage }: RoundProps & { state: RoomSnapshot }) {
  const duel = stage.duel!; const pair = duel.duelistIds!; const { teamIds } = duel; const view = duelMatch(duel); const winner = duel.winnerId; const won = winner === null ? null : winner === pair[0] ? 0 : 1;
  const sides = pair.map((playerId, index) => ({ ...seat(state, stage, teamIds ? { playerId: null, teamId: teamIds[index]! } : { playerId }), winner: won === index || won === null, place: won === null || won === index ? 1 : 2 })) as [Entrant, Entrant];
  const backers = pair.map(playerId => (duel.backers?.find(row => row.playerId === playerId)?.ids ?? []).map(id => seat(state, stage, { playerId: id }))) as [Entrant[], Entrant[]];
  const title = duelTitle(duel, [sides[0].name, sides[1].name], won); const picture = won !== null && view?.outcome?.kind === 'win' && (view.board.game !== 'rps' || view.board.last); const many = Math.max(backers[0].length, backers[1].length) > 4;
  const game = duel.contest.kind === 'game' ? duel.contest.game : null; const first = won ?? 0; const other = first === 0 ? 1 : 0; const name = stage.prompt.trim() || (game ? gameName(game) : '');
  const boxes = !picture ? [[64, 226, 640, 510], [736, 226, 640, 510]] as const : many ? [[64, 206, 520, 546], [984, 256, 392, 446]] as const : [[64, 214, 440, 520], [1016, 270, 360, 410]] as const;
  const people = [sides[first], sides[other], ...backers[first], ...backers[other]]; const word = (entrant: Entrant) => backers[first].includes(entrant) ? bets(1, sides[first].name) : backers[other].includes(entrant) ? bets(1, sides[other].name) : '';
  return <RoundScreen state={state} stage={stage} kind="challenge" {...(game ? { icon: GAME_COVERS[game].icon, tint: howItWorks(game, undefined, false).tint } : {})} name={name} title={title} look={{ top: 84, size: 84 }} entrants={people} value={word}>
    <Panel box={boxes[0]} entrant={sides[first]} backers={backers[first]} many={many} big={!picture} delay={.9} />
    {picture && <div className="res-in" style={{ ...(many ? at(604, 320, 360, 270) : at(540, 280, 440, 330)), ...when(0) }}><DuelPicture board={view.board} won={first} /></div>}
    <Panel box={boxes[1]} entrant={sides[other]} backers={backers[other]} many={many} big={!picture} delay={.4} />
  </RoundScreen>;
}
const bets = (count: number, name: string) => count === 1 ? t('labelBetOne', { name }) : t('labelBet', { count, name });

function Panel({ box: [left, top, width, height], entrant, backers, many, big, delay }: { box: readonly [number, number, number, number]; entrant: Entrant; backers: readonly Entrant[]; many: boolean; big: boolean; delay: number }) {
  const won = entrant.winner; const same = [...new Set(backers.map(backer => backer.milli))]; const paid = same.length === 1 ? same[0]! : null; const size = many ? won || big ? 58 : 50 : 72; const fit = fitFaces(backers.length, width - 48, height - (won || big ? 306 : 290), { largest: size, gap: 6 });
  const face = many ? won || big ? 160 : 120 : big ? 220 : won ? 216 : 170; const crown = many ? 70 : 84;
  return <div className={`res-column res-duelist res-in${won ? ' is-won' : ''}`} style={{ ...at(left, top, width, height), ...(many && won ? { paddingTop: u(34) } : {}), ...when(delay) }}>
    {many && won ? <span className="res-row-in" style={{ gap: u(22) }}><span style={{ position: 'relative' }}><Crown size={crown} style={{ position: 'absolute', left: u(face / 2 - crown / 2), top: u(-46) }} /><Face entrant={entrant} size={face} /></span>
      <span className="res-column" style={{ alignItems: 'flex-start', gap: u(8), maxWidth: u(width - face - 60) }}><b className="res-cut" style={{ maxWidth: '100%', fontSize: f(40), lineHeight: 1.15 }}>{entrant.name}</b><Points milli={entrant.milli} size={32} /></span></span>
      : <>{won && <Crown size={crown} style={{ marginBottom: u(-18) }} />}<Face entrant={entrant} size={face} out={!won} /><b className={`res-cut${won ? '' : ' res-value'}`} style={{ maxWidth: '92%', fontSize: f(won ? 38 : many ? 32 : 34), lineHeight: 1.15 }}>{entrant.name}</b>{entrant.milli && <span style={{ marginTop: u(10) }}><Points milli={entrant.milli} size={won ? 34 : 28} /></span>}</>}
    {backers.length > 0 && (many ? <><span className="res-row-in" style={{ gap: u(12), margin: `${u(won ? 26 : 22)} 0 ${u(12)}`, maxWidth: '94%' }}><span className="res-cut res-value" style={{ fontSize: f(won ? 26 : 24), fontWeight: 600 }}>{bets(backers.length, entrant.name)}</span><Points milli={paid} size={24} /></span>
      <span className="res-faces" style={{ gap: u(6), width: u(width - 48) }}>{backers.slice(0, fit.shown).map((backer, index) => <Small key={backer.key} entrant={backer} size={fit.size} out={!won} delay={delay + arrival(index, fit.shown, .2)} />)}<More count={fit.more} /></span></>
      : <span className="res-row-in" style={{ gap: u(10), marginTop: u(26) }}>{backers.map((backer, index) => <Small key={backer.key} entrant={backer} size={72} out={!won} delay={delay + .2 + index * .1} />)}<Points milli={paid} size={26} /></span>)}
  </div>;
}
