import type { DrawShown, DrawVerdict, RoomSnapshot } from '@party/contracts';
import { ordinal } from '../../i18n/ordinal.js';
import { Icon } from '../../presentation/icons.js';
import { PhoneResultCard } from '../../results/phone-card.js';
import { PlaceCard, wholePoints } from '../../room/place-card.js';
import { PhoneTitle } from '../shared/frame/phone-title.js';
import { PlayedDrawing } from './paper.js';
import { verdictMark, type Own, type Phone } from './phone-parts.js';
import { bestVerdict, say as d, settingsOf, type Stage } from './words.js';
import type { DrawTogetherView } from '@party/contracts';
import type { ReactNode } from 'react';
import './phone-steps.css';

// The answer on a phone (canvas page 74): the idea over the drawing with its stamp, and the card every result has.

const YOURS = { got: 'youGot', close: 'youClose', no: 'youNot' } as const; const THEIRS = { got: 'theyGot', close: 'theyClose', no: 'theyNot' } as const;
function Told({ state, answer, verdict, startedAt, offset, children }: { state: RoomSnapshot; answer: DrawShown; verdict: DrawVerdict; startedAt?: string | null; offset: number; children: ReactNode }) {
  const mark = verdictMark(verdict);
  return <div className="mg-field dt-step dt-told"><PhoneTitle size={36} text={answer.idea} />
    <div className="dt-stamped"><div className="dt-view"><PlayedDrawing sessionId={state.view.sessionId} scenes={answer.scenes} startedAt={startedAt} offset={offset} label={d('theDrawing')} /></div><b className={`dt-verdict is-${mark.tone}`}><span>{d(mark.stamp)}</span></b></div>
    {children}</div>;
}
/** Where a team stands: its place, by what `of` counts. Null while nobody has anything. */
function standing<T extends { teamId: string }>(teams: readonly T[], teamId: string, of: (team: T) => bigint): { place: number; own: bigint } | null {
  const own = teams.find(team => team.teamId === teamId); if (!own || !teams.some(team => of(team) !== 0n)) return null;
  return { own: of(own), place: 1 + teams.filter(team => of(team) > of(own)).length };
}

/** One drawing's answer. The medal is your team's place in this round so far, under it your team's place with those points counted. */
export function Answered({ state, stage, view, own, offset }: Phone & { own: Own }) {
  const answer = view.answers[Math.min(view.show, view.answers.length - 1)]; if (!answer) return null;
  const drew = answer.teamId === own.teamId; const mine = answer.guesses.find(guess => guess.teamId === own.teamId); const verdict = drew ? bestVerdict(answer) : mine?.verdict ?? 'no'; const points = drew ? answer.points : mine?.points ?? 0; const bet = settingsOf(stage).points.bet;
  const round = standing(view.teams, own.teamId, team => BigInt(team.earned)); const game = standing(view.teams, own.teamId, team => BigInt(state.view.teamStandings.find(row => row.teamId === team.teamId)?.amountMilli ?? '0') + BigInt(team.earned) * 1000n);
  return <Told state={state} answer={answer} verdict={verdict} startedAt={view.playedAt} offset={offset}><PhoneResultCard place={round?.place ?? null} earned={BigInt(points) * 1000n} fact={d((drew ? THEIRS : YOURS)[verdict])} note={drew && own.betWon && bet > 0 ? d('betWon', { points: bet }) : null}
    foot={state.settings.showScores && game && <span className="pc-top"><Icon name="trophy" size={24} className="pc-trophy" /><b className="pc-place">{ordinal(game.place)}</b><span className="pc-fill" /><b className="pc-total">{wholePoints(game.own)}</b></span>} /></Told>;
}
/** The round is over: your team's drawing plays once more, what the round brought you, and your place. */
export function TogetherPhoneResult({ state, stage, view, offset, awardMilli, place }: { state: RoomSnapshot; stage: Stage; view: DrawTogetherView; offset: number; awardMilli?: string | undefined; place: number | null }) {
  const own = view.answers.find(entry => entry.teamId === view.own?.teamId); const answer = own ?? view.answers[0]; if (!answer) return state.arcade ? null : <PlaceCard state={state} stage={stage} />;
  const verdict = bestVerdict(answer);
  return <Told state={state} answer={answer} verdict={verdict} offset={offset}><PhoneResultCard place={place} earned={BigInt(awardMilli ?? '0')} fact={d(own ? THEIRS[verdict] : 'watch')} foot={!state.arcade && <PlaceCard state={state} stage={stage} trophy />} /></Told>;
}
