import type { QuizBoardView, RoomSnapshot } from '@party/contracts';
import { useTexts } from '../i18n/texts.js';
import { Icon } from '../presentation/icons.js';
import type { Stage } from '../results/model.js';
import { at, f, Face, u } from '../results/parts.js';
import { Clip, type ClipLink } from './clip.js';
import { cardsShown } from './measure.js';
import { change, seatOf, type Seat } from './model.js';
import { DoneFaces, Words } from './screen-parts.js';

type Last = NonNullable<QuizBoardView['last']>;
/** The last question on the shared screen: the bets (screen-the-last-question-first-bet), the question, and the answers one by one. */
export function LastScreen({ state, stage, view, last, seats, clip }: { state: RoomSnapshot; stage: Stage; view: QuizBoardView; last: Last; seats: Seat[]; clip: ClipLink | undefined }) {
  const t = useTexts('quiz-board'); const done = last.seats.filter(entry => view.phase === 'bet' ? entry.bet : entry.wrote).map(entry => entry.seat);
  const size = Math.min(190, (1312 - 14 * (seats.length - 1)) / Math.max(1, seats.length)); const rows = size < 80 ? 80 : size; const gap = size < 190 ? 14 : 60;
  return <div className="qb-last"><p className="res-name qb-name"><Icon name="flag" size={28} /><span>{t('last')}</span></p>
    {view.phase === 'reveal' ? <>
      <Words key={last.answer === undefined ? 'question' : 'answer'} text={last.answer ?? last.text ?? ''} left={64} width={1312} top={110} height={150} size={last.answer === undefined ? 76 : 120} />
      <Cards {...{ state, stage, view, last }} /></>
    : view.phase === 'write' ? <>
      <Words text={last.text ?? ''} left={64} width={1312} top={last.shows ? 100 : 130} height={last.shows ? 90 : 300} size={last.shows ? 60 : 110} />
      {last.shows && <div className="qb-clip" style={at(64, 210, 1312, 410)}><Clip question={last} label={last.text || last.category} state={state} away={false} clip={clip} /></div>}
      <div className="qb-bets" style={last.shows ? at(64, 650, 1312, 130) : at(64, 470, 1312, 240)}><DoneFaces seats={seats} done={done} size={last.shows ? Math.min(110, rows) : Math.min(160, rows)} gap={Math.min(gap, 40)} /></div></>
    : <>
      <Words text={last.category || t('last')} left={64} width={1312} top={150} height={150} size={130} />
      <p className="qb-ask" style={{ ...at(64, 330, 1312, 60), fontSize: f(34) }}>{t('howMuch')}</p>
      <div className="qb-bets" style={at(64, 450, 1312, 260)}><DoneFaces seats={seats} done={done} size={rows} gap={gap} /></div></>}
  </div>;
}

/** A card per answer, in the order they open. With more than six, those around the open one. */
function Cards({ state, stage, view, last }: { state: RoomSnapshot; stage: Stage; view: QuizBoardView; last: Last }) {
  const { from, count, width, gap } = cardsShown(last.seats.length, last.at ?? 0);
  return <div className="qb-cards" style={{ ...at(64, 300, 1312, 400), gap: u(gap) }}>{last.seats.slice(from, from + count).map(entry => {
    const { opened } = entry; const judged = opened && opened.right !== null; const seat = seatOf(state, stage, view, entry.seat);
    return <span key={entry.seat} className={`qb-card${opened ? ' is-open' : ''}${judged ? opened.right ? ' is-ok' : ' is-bad' : ''}`} style={{ width: u(width) }}><Face entrant={seat} size={Math.min(130, width - 60)} />
      <span className="qb-said"><b data-fit="said" data-fit-lines="2" style={{ fontSize: f(36) }}>{opened ? opened.text ?? '—' : '?'}</b></span>
      {judged && <b className={`qb-number is-${opened.right ? 'ok' : 'bad'}`} data-fit="bet" style={{ fontSize: f(62) }}>{change(opened.points)}</b>}</span>; })}</div>;
}
