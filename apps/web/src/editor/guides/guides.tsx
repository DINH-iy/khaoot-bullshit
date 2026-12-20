import { useTexts } from '../../i18n/texts.js';
import { PHONE, useMatches } from '../shell/bar-model.js';
import { Icon } from '../controls/icons.js';
import { GUIDES, TOPICS, stepKey, subKey, titleKey, type GuideChapter, type GuideTopic } from './guide-book.js';
import { GuidePic } from './guide-pic.js';
import './guides.css';

/** Where the Guides are: their home, a chapter, or a topic. */
export interface GuidePlace { chapter?: string; topic?: string }

const STEPS_FOR = { authors: 'stepsAuthors', hosts: 'stepsHosts', players: 'stepsPlayers' } as const;

/** The chapters as links under Guides in Help's left column (board GD_home). */
export function GuideChapters({ place, onPlace }: { place: GuidePlace; onPlace: (place: GuidePlace) => void }) {
  const t = useTexts('guides'); const u = useTexts('guides-ui');
  const current = place.topic ? TOPICS.get(place.topic)?.chapter.id : place.chapter;
  return <ul className="gd-chapters" aria-label={u('chapters')}>{GUIDES.map(chapter => <li key={chapter.id}>
    <button type="button" className="ui-press" aria-current={current === chapter.id ? 'true' : undefined} onClick={() => onPlace({ chapter: chapter.id })}>{t(titleKey(chapter.id))}</button></li>)}</ul>;
}

/**
 * The Guides part of Help & shortcuts (board page 38): chapter cards, a chapter's topics, a topic's numbered steps with
 * Show me and a drawing, and what the search finds. `onShowMe` closes Help and shows the step's place.
 */
export function Guides({ place, onPlace, query, onShowMe }: { place: GuidePlace; onPlace: (place: GuidePlace) => void; query: string; onShowMe: (topic: string, step: number) => void }) {
  const t = useTexts('guides'); const u = useTexts('guides-ui'); const phone = useMatches(PHONE);
  const words = query.trim().toLowerCase();
  const stepsOf = (topic: GuideTopic) => topic.steps.map((_, index) => t(stepKey(topic, index)));
  const topicRow = (topic: GuideTopic, chapter?: GuideChapter) => <li key={topic.id}><button type="button" className="gd-topic-row ui-press" onClick={() => onPlace({ topic: topic.id })}>
    <span className="gd-topic-icon" aria-hidden="true"><Icon name={topic.icon} size={16} /></span>
    <span className="gd-topic-text"><strong>{t(titleKey(topic.id))}</strong><small>{chapter ? u('inChapter', { chapter: t(titleKey(chapter.id)) }) : u(STEPS_FOR[topic.who], { count: topic.steps.length })}</small></span>
    <Icon name="chevron-right" size={16} className="gd-chevron" /></button></li>;

  if (words) {
    const found = GUIDES.flatMap(chapter => chapter.topics.filter(topic => [t(titleKey(topic.id)), ...stepsOf(topic)].join(' ').toLowerCase().includes(words)).map(topic => ({ topic, chapter })));
    return <section className="gd-guides" aria-label={u('found')}>
      {found.length ? <><h3 className="gd-cap">{u('found')}</h3><ul className="gd-topics">{found.map(({ topic, chapter }) => topicRow(topic, chapter))}</ul></>
        : <p className="hint">{u('nothingFound', { query: query.trim() })}</p>}</section>;
  }

  const open = place.topic ? TOPICS.get(place.topic) : undefined;
  if (open) {
    const { topic, chapter } = open; const title = t(titleKey(topic.id));
    return <article className="gd-guides gd-topic" aria-labelledby={`gd-${topic.id}`}>
      <button type="button" className="gd-back ui-press" onClick={() => onPlace({ chapter: chapter.id })}><Icon name="chevron-left" size={14} />{t(titleKey(chapter.id))}</button>
      <h3 id={`gd-${topic.id}`} className="gd-title">{title}</h3>
      <p className="gd-sub">{u(STEPS_FOR[topic.who], { count: topic.steps.length })}</p>
      <ol className="gd-steps">{topic.steps.map((step, index) => { const text = t(stepKey(topic, index)); return <li key={index}>
        <span className="gd-number" aria-hidden="true">{index + 1}</span>
        <div className="gd-step">
          <p>{text}</p>
          {step.show && !(phone && step.desk) && <button type="button" className="gd-show ui-press" aria-label={u('showMeLabel', { step: text })} onClick={() => onShowMe(topic.id, index)}><Icon name="show-me" size={15} />{u('showMe')}</button>}
          {step.pic && <GuidePic pic={step.pic} width={192} />}
        </div></li>; })}</ol>
      {topic.related?.length ? <div className="gd-related"><span className="gd-cap">{u('related')}</span>
        {topic.related.map(id => TOPICS.get(id)).filter(entry => entry !== undefined).map(({ topic: other }) =>
          <button key={other.id} type="button" className="gd-chip ui-press" onClick={() => onPlace({ topic: other.id })}><Icon name={other.icon} size={14} />{t(titleKey(other.id))}</button>)}</div> : null}
    </article>;
  }

  const chapter = GUIDES.find(entry => entry.id === place.chapter);
  if (chapter) return <section className="gd-guides" aria-labelledby={`gd-${chapter.id}`}>
    <button type="button" className="gd-back ui-press" onClick={() => onPlace({})}><Icon name="chevron-left" size={14} />{u('guides')}</button>
    <div className="gd-chapter-head"><GuidePic pic={chapter.pic} width={96} /><div><h3 id={`gd-${chapter.id}`} className="gd-title">{t(titleKey(chapter.id))}</h3>
      <p className="gd-sub">{t(subKey(chapter))} · {u('topicsCount', { count: chapter.topics.length })}</p></div></div>
    <ul className="gd-topics">{chapter.topics.map(topic => topicRow(topic))}</ul>
  </section>;

  return <section className="gd-guides" aria-labelledby="guides-home">
    <div className="gd-home-head"><h3 id="guides-home" className="gd-title">{u('guides')}</h3><p className="gd-sub">{u('homeSub')}</p></div>
    <ul className="gd-cards">{GUIDES.map(entry => <li key={entry.id}><button type="button" className="gd-card ui-press" onClick={() => onPlace({ chapter: entry.id })}>
      <GuidePic pic={entry.pic} width={96} />
      <span className="gd-card-text"><strong>{t(titleKey(entry.id))}</strong><small>{t(subKey(entry))}</small></span>
      <Icon name="chevron-right" size={16} className="gd-chevron" /></button></li>)}</ul>
  </section>;
}
