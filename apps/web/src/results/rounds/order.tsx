import { arrival, columns, fitFaces, FEW } from '../measure.js';
import { NobodyResult } from '../cases.js';
import { Icon } from '../../presentation/icons.js';
import type { Entrant, Stage } from '../model.js';
import { at, f, More, Person, Points, Small, u, when, Words } from '../parts.js';
import { counted, inWords, resultText as t } from '../words.js';
import { everyone, RoundScreen, seat, TeamPoints, type RoundProps } from './shared.js';

type OrderAnswer = Extract<NonNullable<NonNullable<Stage['reveal']>['answer']>, { kind: 'order' }>;
/** Put in order: the right order on top, everyone under it with what they had right; without a right order the one chosen most. */
export function OrderResult({ state, stage, answer }: RoundProps & { answer: OrderAnswer }) {
  const items = stage.input?.kind === 'order' ? stage.input.items : []; const label = (key: string) => items.find(item => item.key === key)?.label ?? key; const keys = answer.correctOrder ?? answer.popular?.keys ?? [];
  const scores = [...answer.scores ?? []].sort((a, b) => b.right.length - a.right.length); const right = new Map<string, number[]>(); const verdict = (row: { playerId: string | null; teamId: string | null }) => stage.reveal?.verdicts?.find(entry => row.playerId ? entry.playerId === row.playerId : entry.teamId === row.teamId)?.correct;
  const graded = answer.correctOrder !== null; const knew = (row: OrderScore) => verdict(row) ?? row.right.length === keys.length;
  const entrants = (graded ? scores.map(row => { const entrant = seat(state, stage, row); right.set(entrant.key, knew(row) ? keys.map((_, index) => index) : row.right); return entrant; }) : (answer.popular?.by ?? []).map(row => seat(state, stage, row))).sort((a, b) => (right.get(b.key)?.length ?? 0) - (right.get(a.key)?.length ?? 0));
  const good = entrants.filter(entrant => right.get(entrant.key)?.length === keys.length); const facts = keys.map(label).join(', ');
  if (!entrants.length) return <RoundScreen state={state} stage={stage} kind="order" title={t(graded ? 'knewNone' : 'noplay')} look={{ top: graded ? 84 : 110, size: graded ? 76 : 92 }} entrants={[]} facts={facts}>{graded ? <><Tiles keys={keys} label={label} many={false} /><Crowd people={everyone(state, stage)} /></> : <NobodyResult people={everyone(state, stage)} icon="list-ordered" sentence={t('noplayLine')} tilted={false} />}</RoundScreen>;
  const many = entrants.length > FEW.rows;
  const title = !graded ? entrants.length > 1 ? counted('popularMany', { count: entrants.length }) : t('popularNone') : !good.length ? t('knewNone') : good.length === 1 ? t('knewOne', { name: good[0]!.name }) : counted('orderMany', { count: good.length });
  const others = graded ? [] : (stage.answeredIds ?? []).filter(id => !entrants.some(entrant => entrant.person?.id === id)).map(playerId => seat(state, stage, { playerId }));
  return <RoundScreen state={state} stage={stage} kind="order" title={title} entrants={entrants} facts={facts} value={entrant => graded ? words(right.get(entrant.key)?.length ?? 0, keys.length) : ''}>
    <TeamPoints state={state} stage={stage} top={178} />
    <Tiles keys={keys} label={label} many={many || !graded} />
    {!graded ? <><Named people={entrants} />{others.length > 0 && <Crowd people={others} word={t('labelOthersOrder')} />}</> : many ? <Piles entrants={entrants} right={right} total={keys.length} />
      : columnsFor(entrants.length).map((x, index) => { const entrant = entrants[index]!; const own = right.get(entrant.key) ?? []; const all = own.length === keys.length; const dot = Math.min(38, 250 / keys.length - 10);
        return <div key={entrant.key} className="res-column res-in" style={{ ...at(x, 430, 1312 / Math.max(4, entrants.length) - 18, 310), ...when(arrival(index, entrants.length)) }}><Person entrant={entrant} out={!all} width={1312 / Math.max(4, entrants.length) - 28} sizes={{ face: all ? 150 : 118, name: 30, pill: 39 }} />
          <span style={{ display: 'flex', gap: u(10), marginTop: u(16) }}>{keys.map((key, place) => <span key={key} className={`res-check${own.includes(place) ? ' is-right' : ''}`} style={{ width: u(dot), height: u(dot) }}><Icon name={own.includes(place) ? 'check' : 'x'} /></span>)}</span></div>; })}
  </RoundScreen>;
}
type OrderScore = NonNullable<OrderAnswer['scores']>[number];
const columnsFor = (count: number) => { const wide = columns(count, 24, 1312 / Math.max(4, count) - 18); return wide.lefts; };
const words = (count: number, total: number) => count === total ? t('labelAll', { count: inWords(total) }) : count === 0 ? t('labelRightNone') : count === 1 ? t('labelRightOne') : counted('labelRight', { count });

function Tiles({ keys, label, many }: { keys: readonly string[]; label: (key: string) => string; many: boolean }) {
  const { width, lefts } = columns(keys.length, keys.length > 5 ? 14 : 24, 421); const height = many ? 140 : 170; const small = Math.min(1, width / 260);
  return <>{keys.map((key, index) => { const word = label(key); return <div key={key} className="res-card is-won res-column res-in" style={{ ...at(lefts[index]!, 220, width, height), padding: `${u(28 * small)} ${u(14)} 0`, ...when(index * .1) }}>
    <b className="res-number" style={{ left: u(20 * small), top: u(14 * small), fontSize: u(40 * Math.max(.7, small)) }}>{index + 1}</b><Words text={word} width={width - 28} height={height - 74} largest={34} smallest={14} /></div>; })}</>;
}
function Piles({ entrants, right, total }: { entrants: readonly Entrant[]; right: ReadonlyMap<string, number[]>; total: number }) {
  const counts = [...new Set(entrants.map(entrant => right.get(entrant.key)?.length ?? 0))]; const wide = columns(counts.length, 24, counts.length < 4 ? 421 : 310); const piles = counts.map(count => entrants.filter(entrant => (right.get(entrant.key)?.length ?? 0) === count));
  const size = Math.min(...piles.map(pile => fitFaces(pile.length, wide.width, 270, { largest: 66, gap: 6 }).size));
  return <>{piles.map((pile, index) => { const count = counts[index]!; const fit = fitFaces(pile.length, wide.width, 270, { largest: size, gap: 6 }); const same = [...new Set(pile.map(entrant => entrant.milli))]; const x = wide.lefts[index]!;
    return <div key={count}><div className="res-faces" style={{ ...at(x, 384, wide.width, 270), gap: u(6) }}>{pile.slice(0, fit.shown).map((entrant, at) => <Small key={entrant.key} entrant={entrant} size={fit.size} out={count < total} delay={arrival(at, fit.shown, .3)} />)}<More count={fit.more} /></div>
      <div className={`res-pile-label is-plain${count === total ? ' is-won' : ''}`} style={{ ...at(x, 664, wide.width, 70), gap: u(14), borderRadius: `min(${u(22)}, var(--r))` }}><b className="res-head" data-fit="pile" style={{ minWidth: 0, textAlign: 'center', fontSize: f(Math.min(32, wide.width / 7)) }}>{words(count, total)}</b>{same.length === 1 && <Points milli={same[0]!} size={26} />}</div></div>; })}</>;
}
function Named({ people }: { people: readonly Entrant[] }) {
  if (people.length > 6) return <Crowd people={people} top={390} height={170} />;
  return <div className="res-faces" style={{ ...at(64, 380, 1312, 210), gap: u(40), flexWrap: 'nowrap' }}>{people.map((entrant, index) => <Person key={entrant.key} entrant={entrant} width={190} delay={arrival(index, people.length)} sizes={{ face: 140, name: 28, pill: 36 }} />)}</div>;
}
/** Faces in a row under what there is to see, with a word above them. */
export function Crowd({ people, word, top = 600, height = 140 }: { people: readonly Entrant[]; word?: string; top?: number; height?: number }) {
  const fit = fitFaces(people.length, 1312, height - (word ? 40 : 0), { largest: 84, gap: 8 });
  return <div className="res-column" style={at(64, top, 1312, height)}>{word && <span className="res-value" style={{ fontSize: f(26), marginBottom: u(10) }}>{word}</span>}<span className="res-faces" style={{ gap: u(8) }}>{people.slice(0, fit.shown).map((entrant, index) => <Small key={entrant.key} entrant={entrant} size={fit.size} delay={arrival(index, fit.shown, .5)} />)}<More count={fit.more} /></span></div>;
}
