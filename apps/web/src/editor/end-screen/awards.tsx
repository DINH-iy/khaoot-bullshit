import { useEffect, useRef, useState } from 'react';
import { AWARD_RULES as RULES, TEXT_DEFAULTS, type AwardRule, type TextKey } from '@party/contracts';
import { useTexts, type TextKeyOf } from '../../i18n/texts.js';
import { STAT_ICON } from '../../room-extras/show-extras.js';
import { Dropdown } from '../../ui/dropdown.js';
import { Icon } from '../controls/icons.js';
import { type Definition } from '../model.js';
import type { Award, EndScreenEdits } from './edits.js';

// How each award is decided (as the server works it out), for the add-an-award popup.
const AWARD_RULES = { winner: 'rWinner', teamWinner: 'rTeamWinner', mostCorrect: 'rMostCorrect', mostWrong: 'rMostWrong', fastest: 'rFastest', slowest: 'rSlowest', mostVotes: 'rMostVotes',
  minigameChamp: 'rMinigameChamp', luckiest: 'rLuckiest', mostReactions: 'rMostReactions', scene: 'rScene', fewest: 'rFewest' } as const satisfies Record<AwardRule, TextKeyOf<'editor-settings'>>;
/** An award's name: the author's own, or the game's text for its rule. */
export const awardName = (award: Award) => award.title || TEXT_DEFAULTS[`stat.${award.rule}` as TextKey];

/** The awards of the end screen, in their order: drag them, rename them in place, take one away or add one. */
export function AwardList({ definition, edits }: { definition: Definition; edits: EndScreenEdits }) {
  const t = useTexts('editor-settings'); const { awards, setAwards } = edits; const [picking, setPicking] = useState(false);
  const standard = (rule: AwardRule) => awardName({ rule }); const shown = awardName;
  const update = (position: number, change: Partial<Award>) => setAwards(awards.map((award, at) => { if (at !== position) return award; const next = { ...award, ...change }; if (!next.title) delete next.title; return next; }), `finale:${position}`);
  // Each statistic once; "best in one scene" as often as wanted.
  const available = RULES.filter(rule => rule === 'scene' || !awards.some(award => award.rule === rule));
  const scenes = definition.nodes.map(node => ({ value: node.key, label: sceneLabel(definition, node.key) }));
  return <>
    {/* Board DlgAwards: a list to drag into order (↑ for the keyboard), each award with its drawing, its title to rename in place, what it is for. */}
    <ol className="award-list">{awards.map((award, position) => <li key={position} draggable onDragStart={event => { event.dataTransfer.setData('text/award', String(position)); event.dataTransfer.effectAllowed = 'move'; }}
      onDragOver={event => { if (event.dataTransfer.types.includes('text/award')) event.preventDefault(); }}
      onDrop={event => { const from = Number(event.dataTransfer.getData('text/award')); if (!Number.isInteger(from) || from === position) return; event.preventDefault();
        const next = [...awards]; const [moved] = next.splice(from, 1); next.splice(position, 0, moved!); setAwards(next); }}>
      <span className="award-grip" aria-hidden="true"><Icon name="grip" size={14} /></span>
      <span className="award-icon" aria-hidden="true"><Icon name={STAT_ICON[award.rule] ?? 'trophy'} size={16} /></span>
      <div className="award-main">
        <input aria-label={t('awardTitle', { number: position + 1 })} value={award.title ?? ''} placeholder={standard(award.rule)} maxLength={60} onChange={event => update(position, { title: event.target.value })} />
        <small>{award.rule === 'scene' ? t('mostPointsIn') : t(AWARD_RULES[award.rule])}</small>
        {award.rule === 'scene' && <label className="visually-hidden-label"><span className="visually-hidden">Scene of award {position + 1}</span><Dropdown value={award.nodeKey ?? ''} placeholder="Choose a scene" options={scenes} onChange={nodeKey => update(position, { nodeKey })} /></label>}
      </div>
      <button className="icon-button" aria-label={t('moveUp', { award: shown(award) })} disabled={position === 0} onClick={() => { const next = [...awards]; [next[position - 1], next[position]] = [next[position]!, next[position - 1]!]; setAwards(next); }}>↑</button>
      <button className="icon-button award-remove" aria-label={t('remove', { award: shown(award) })} title={t('remove', { award: shown(award) })} onClick={() => setAwards(awards.filter((_, at) => at !== position))}><Icon name="x" size={13} /></button></li>)}</ol>
    {awards.length === 0 && <p className="hint">{t('noAwards')}</p>}
    {available.length > 0 && awards.length < 16 && <div className="award-add-wrap"><button type="button" className="award-add" aria-expanded={picking} aria-haspopup="dialog" onClick={() => setPicking(!picking)}><Icon name="plus" size={14} />{t('addAward')}</button>
      {picking && <AwardPicker choices={available.map(rule => ({ rule, name: standard(rule), line: t(AWARD_RULES[rule]) }))} onClose={() => setPicking(false)}
        onPick={rule => { setPicking(false); const first = definition.nodes[0]?.key; setAwards([...awards, rule === 'scene' && first ? { rule: 'scene', nodeKey: first } : { rule }]); }} />}</div>}
  </>;
}
/** Board DlgAwardsAdd: the awards not in the game yet as a list under the button, with a search; Enter adds the first. */
function AwardPicker({ choices, onPick, onClose }: { choices: { rule: AwardRule; name: string; line: string }[]; onPick: (rule: AwardRule) => void; onClose: () => void }) {
  const t = useTexts('editor-settings'); const [query, setQuery] = useState(''); const box = useRef<HTMLDivElement>(null);
  useEffect(() => { const outside = (event: PointerEvent) => { if (!box.current?.parentElement?.contains(event.target as globalThis.Node)) onClose(); };
    document.addEventListener('pointerdown', outside, true); return () => document.removeEventListener('pointerdown', outside, true); }, [onClose]);
  const words = query.trim().toLowerCase(); const shown = choices.filter(choice => !words || `${choice.name} ${choice.line}`.toLowerCase().includes(words));
  return <div ref={box} className="award-picker ui-pop-in" role="dialog" aria-label={t('addAwardTitle')} onKeyDown={event => {
    if (event.key === 'Escape') { event.stopPropagation(); onClose(); }
    if (event.key === 'Enter' && event.target instanceof HTMLInputElement && shown[0]) { event.preventDefault(); onPick(shown[0].rule); } }}>
    <p className="award-picker-head"><strong>{t('addAwardTitle')}</strong><span>{t('awardGoesLast')}</span></p>
    <label className="award-picker-find"><Icon name="search" size={14} /><input autoFocus value={query} placeholder={t('findAward')} aria-label={t('findAward')} onChange={event => setQuery(event.target.value)} /></label>
    <p className="award-picker-group">{t('notYet')}</p>
    <div className="award-picker-list">{shown.map(choice => <button key={choice.rule} type="button" onClick={() => onPick(choice.rule)}>
      <span className="award-icon" aria-hidden="true"><Icon name={STAT_ICON[choice.rule] ?? 'trophy'} size={15} /></span><span><strong>{choice.name}</strong><small>{choice.line}</small></span></button>)}</div>
  </div>;
}
// A scene's name for the award's scene list.
function sceneLabel(definition: Definition, key: string) {
  const node = definition.nodes.find(entry => entry.key === key); const stage = node?.stages[0];
  const text = String(stage?.title ?? stage?.prompt ?? key); return text.length > 50 ? `${text.slice(0, 48)}…` : text;
}
