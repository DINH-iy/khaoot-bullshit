import { useEffect, useRef } from 'react';
import { defaultLook, defaultTeamColor, type PlaceholderField } from '@party/contracts';
import { translate, type TextKeyOf } from '../../../i18n/texts.js';
import { Icon, type IconName } from '../../../presentation/icons.js';
import { Avatar } from '../../../players/avatar.js';
import { Dropdown, type DropdownOption } from '../../../ui/dropdown.js';
import { exampleFill } from '../../scene/placeholder-example.js';
import { Fitted } from './controls.js';
import { cleanLetters, filterKinds, HOW_MANY, newFilter, sameGame, withWho, type Custom, type Filter, type FilterKind } from './custom.js';
import { listName } from './rows.js';
import { fillGame } from './store.js';

const t = (key: TextKeyOf<'placeholders'>, values?: Record<string, string | number>) => translate('placeholders', key, values);
const KINDS: Record<Exclude<FilterKind, 'name'>, TextKeyOf<'placeholders'>> = { team: 'byTeam', points: 'byPoints', place: 'place', won: 'byWon', lost: 'byLost' };

function Chip({ on, icon, className, children, onPress }: { on: boolean; icon?: IconName; className?: string; children: string; onPress: () => void }) {
  return <button type="button" className={`fill-chip${className ? ` ${className}` : ''}`} aria-pressed={on} onClick={onPress}>{icon && <Icon name={icon} size={icon === 'hash' ? 17 : 18} />}{children}</button>;
}

/** Custom (canvas page 75): who, which of them, and how many. Reached from the text with the arrow down or Tab. */
export function CustomTab({ custom, fields, onChange }: { custom: Custom; fields: readonly PlaceholderField[]; onChange: (next: Custom) => void }) {
  const { who, filters, many } = custom; const kinds = filterKinds(who); const { teams } = fillGame(); const list = who !== 'players' && who !== 'teams';
  const kindName = (kind: FilterKind) => kind === 'name' ? t(list ? 'byWord' : 'byName') : t(KINDS[kind]);
  const start = (kind: FilterKind) => newFilter(kind, teams[0] ?? '');
  // A filter added with *And…* comes into view.
  const last = useRef<HTMLDivElement>(null); const had = useRef(filters.length);
  useEffect(() => { if (filters.length > had.current && filters.length > 1) last.current?.scrollIntoView({ block: 'nearest' }); had.current = filters.length; }, [filters.length]);
  const put = (at: number, next: Filter) => onChange({ ...custom, filters: filters.map((filter, index) => index === at ? next : filter) });
  const and = <button type="button" className="fill-chip" onClick={() => onChange({ ...custom, filters: [...filters, start(kinds.find(kind => !filters.some(filter => filter.kind === kind)) ?? 'name')] })}><Icon name="plus" size={18} />{t('addFilter')}</button>;
  return <div className="fill-custom">
    <div role="group" aria-labelledby="fill-who"><p id="fill-who">{t('who')}</p><div className="fill-chips">
      <Chip icon="user" on={who === 'players'} onPress={() => onChange(withWho(custom, 'players'))}>{t('whoPlayers')}</Chip>
      <Chip icon="users" on={who === 'teams'} onPress={() => onChange(withWho(custom, 'teams'))}>{t('whoTeams')}</Chip>
      {fields.map(field => <Chip key={field.name} icon="list-boxes" on={who === field.name} onPress={() => onChange(withWho(custom, field.name))}>{listName(field.name)}</Chip>)}</div></div>
    {(filters.length ? filters : [null]).map((filter, at) => <div key={at} ref={at === filters.length - 1 ? last : undefined} role="group" aria-labelledby={`fill-which-${at}`}>
      <p id={`fill-which-${at}`}>{t(at ? 'whichAnd' : 'which')}{at > 0 && <button type="button" className="fill-drop" aria-label={t('removeFilter')} title={t('removeFilter')} onClick={() => onChange({ ...custom, filters: filters.filter((_, index) => index !== at) })}><Icon name="x" size={16} /></button>}</p>
      <div className="fill-chips">
        {!at && <Chip on={!filter} onPress={() => onChange({ ...custom, filters: [] })}>{t(who === 'players' ? 'everyone' : who === 'teams' ? 'allTeams' : 'everything')}</Chip>}
        {kinds.map(kind => <Chip key={kind} on={filter?.kind === kind} onPress={() => { if (filter?.kind === kind) return; if (filter) put(at, start(kind)); else onChange({ ...custom, filters: [start(kind)] }); }}>{kindName(kind)}</Chip>)}</div>
      {filter && <div className="fill-chips fill-choice"><Choice key={filter.kind} filter={filter} name={kindName(filter.kind)} onChange={next => put(at, next)} />{at === filters.length - 1 && and}</div>}
    </div>)}
    <div role="group" aria-labelledby="fill-many"><p id="fill-many">{t('many')}</p><div className="fill-chips">
      {HOW_MANY.map(count => <Chip key={count} on={many === count} {...(count === 'count' ? { icon: 'hash' as const } : count === 'all' ? {} : { className: 'is-number' })} onPress={() => onChange({ ...custom, many: count })}>
        {count === 'all' ? t('all') : count === 'count' ? t('onlyNumber') : count}</Chip>)}</div></div>
  </div>;
}

/** The choice that belongs to a filter: which team, how many points, which scene, which letters. */
function Choice({ filter, name, onChange }: { filter: Filter; name: string; onChange: (next: Filter) => void }) {
  const { teams, scenes } = fillGame();
  // What the text already says stays a choice, also when the game no longer has it.
  const known = (options: DropdownOption[], value: string) => options.some(option => option.value === value) ? options : [...options, { value, label: value }];
  const pick = (value: string, options: DropdownOption[], change: (value: string) => void) => <Dropdown className="fill-dropdown" label={name} value={value} options={options} onChange={change} />;
  if (filter.kind === 'team') {
    const value = teams.find(team => team.toLowerCase() === filter.text.toLowerCase()) ?? filter.text;
    return pick(value, known(teams.map(team => ({ value: team, label: team })), value).map((option, at) => ({ ...option, sample: { background: defaultTeamColor(option.value, at) } })), text => onChange({ ...filter, text }));
  }
  if ('game' in filter) {
    const value = sameGame(filter.game, 'last') ? 'last' : scenes.find(scene => sameGame(scene.game, filter.game))?.game ?? filter.game;
    return pick(value, known([{ value: 'last', label: t('lastRound') }, ...scenes.map(scene => ({ value: scene.game, label: scene.name }))], value), game => onChange({ ...filter, game }));
  }
  if (filter.kind === 'name') return <>
    {pick(filter.how, (['startsWith', 'endsWith', 'contains'] as const).map(how => ({ value: how, label: t(how) })), how => onChange({ ...filter, how: how as typeof filter.how }))}
    <Fitted className="fill-number fill-letters" label={name} value={filter.text} onChange={text => onChange({ ...filter, text: cleanLetters(text) })} /></>;
  return <>
    {pick(filter.op, ([['>=', 'atLeast'], ['<=', 'atMost'], ['=', 'exactly']] as const).map(([op, key]) => ({ value: op, label: t(key) })), op => onChange({ ...filter, op: op as typeof filter.op }))}
    <Fitted className="fill-number" numeric label={name} value={filter.value} onChange={text => onChange({ ...filter, value: text.replace(',', '.').replace(/[^\d.-]/g, '').slice(0, 11) })} /></>;
}

/** A chain the tab cannot show: only its code, to change by hand. */
export function CodeTab({ code, onChange }: { code: string; onChange: (code: string) => void }) {
  return <label className="fill-custom fill-code"><p>{t('byHand')}</p><textarea rows={3} spellCheck={false} autoComplete="off" value={code} onChange={event => onChange(event.target.value.replace(/[\r\n]/g, ''))} /></label>;
}

/** What comes out in the made-up room (the one of *Example*), and *Insert*. */
export function CustomFoot({ token, fields, onInsert }: { token: string | null; fields: readonly PlaceholderField[]; onInsert: () => void }) {
  const value = token ? exampleFill([token], fields, { me: '', myTeam: '' })[token] ?? '' : ''; const who = /^\{(players|player|everyone|teams)\b/.exec(token ?? '')?.[1];
  const names = !who || value === '—' || /^\d+$/.test(value) ? [] : value.split(/, | & /);
  return <div className="fill-foot">
    {names.length > 0 && names.length <= 3 && (who === 'teams' ? names.map((name, at) => <i key={name} className="fill-team" style={{ background: defaultTeamColor(name, at) }} />) : names.map(name => <Avatar key={name} look={defaultLook(name)} size={30} />))}
    <output>{value}</output>
    <button type="button" className="fill-chip is-on" title={token ?? undefined} disabled={!token} onClick={onInsert}>{t('insertIt')}</button></div>;
}
