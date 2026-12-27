import { useEffect, useState } from 'react';
import { DEFAULT_TEAM_NAMES, defaultTeamColor } from '@party/contracts';
import { translate, type TextKeyOf } from '../../../i18n/texts.js';
import { Chips, ChoiceRows, Field, NumberChips, RowList } from './atoms.js';

const t = (key: TextKeyOf<'scene-calm'>, values?: Record<string, string | number>) => translate('scene-calm', key, values);
const i = (key: TextKeyOf<'editor-inspector'>, values?: Record<string, string | number>) => translate('editor-inspector', key, values);

/** How teams are made, for a Pick teams scene and for a scene with teams of its own. */
export type Form = { split: { kind: 'count'; teams: number } | { kind: 'sizes'; sizes: (number | 'rest')[] }; formation: string; names?: string[]; colors?: 'host' | 'teams'; naming?: 'host' | 'teams'; captainPick?: 'elected' };
export const defaultForm: Form = { split: { kind: 'count', teams: 2 }, formation: 'random' };
/** What happens to the team scores when teams are made again. */
export const CARRYOVER = [['fresh', 'cFresh'], ['keep', 'cKeep'], ['members', 'cMembers'], ['redistribute', 'cRedistribute'], ['manual', 'cManual']] as const;
export const teamCount = (form: Form) => form.split.kind === 'count' ? form.split.teams : form.split.sizes.length;
/** Own team names follow the number of teams: a new team gets a standard name nobody uses yet. */
export function withNames(form: Form): Form {
  if (!form.names) return form; const names = form.names.slice(0, teamCount(form));
  for (const name of DEFAULT_TEAM_NAMES) { if (names.length >= teamCount(form)) break; if (!names.some(taken => taken.toLowerCase() === name.toLowerCase())) names.push(name); }
  return { ...form, names };
}
type Props = { form: Form; onChange: (form: Form) => void; readOnly: boolean };
/** Teams of the same size, or sizes of one's own like "1, rest". `many`: how many teams too (a Pick teams scene has a row per team for that). */
export function TeamSizes({ form, onChange, readOnly, many = true, titled = true }: Props & { many?: boolean; titled?: boolean }) {
  const sizes = form.split.kind === 'sizes' ? form.split.sizes.join(', ') : ''; const [typed, setTyped] = useState(sizes); useEffect(() => setTyped(sizes), [sizes]);
  return <><Chips titled={titled} label={t('teamSizes')} value={form.split.kind} readOnly={readOnly} choices={[{ value: 'count', label: t('sameSize') }, { value: 'sizes', label: t('ownSizes') }]}
    onChange={value => onChange(withNames({ ...form, split: value === 'count' ? { kind: 'count', teams: Math.max(2, teamCount(form)) } : { kind: 'sizes', sizes: [1, ...Array.from({ length: Math.max(1, teamCount(form) - 1) }, (_, at) => at ? 1 : 'rest' as const)] } }))} />
    {form.split.kind === 'count' ? many && <NumberChips titled label={i('numberOfTeams')} presets={[2, 3, 4]} min={2} max={12} value={form.split.teams} readOnly={readOnly} onChange={value => onChange({ ...form, split: { kind: 'count', teams: value ?? 2 } })} />
      : <Field label={i('sizesLabel')}><input className="calm-input" value={typed} disabled={readOnly} placeholder="1, rest" onChange={event => { const text = event.currentTarget.value; setTyped(text);
        const parts = text.split(',').map(part => part.trim().toLowerCase()).filter(Boolean).map(part => part === 'rest' ? 'rest' as const : Math.round(Number(part)));
        if (parts.length >= 2 && parts.length <= 12 && parts.every(part => part === 'rest' || (Number.isInteger(part) && part >= 1 && part <= 50))) onChange(withNames({ ...form, split: { kind: 'sizes', sizes: parts } })); }} /></Field>}</>;
}
export const sizesName = (form: Form) => form.split.kind === 'count' ? t('sameSize') : form.split.sizes.join(', ');
const MADE = [['random', 'madeChance', 'dices'], ['skill', 'madeFair', 'scale'], ['players', 'madePlayers', 'smartphone'], ['host', 'madeYou', 'hand']] as const;
export function MadeRows({ form, onChange, readOnly, titled = false, fairHint }: Props & { titled?: boolean; fairHint?: string }) {
  return <ChoiceRows titled={titled} label={t('made')} value={form.formation} readOnly={readOnly} choices={MADE.map(([value, key, icon]) => ({ value: value as string, label: t(key), icon: icon === 'scale' ? 'equal' as const : icon, hint: value === 'skill' ? fairHint : undefined }))} onChange={formation => onChange({ ...form, formation })} />;
}
/** The teams, a row each. An empty name is the standard one (grey); all standard names are no names of its own. */
export function TeamRows({ form, onChange, readOnly, titled = true }: Props & { titled?: boolean }) {
  const count = teamCount(form); const standard = DEFAULT_TEAM_NAMES.slice(0, count); const stored = Array.from({ length: count }, (_, at) => form.names?.[at] ?? standard[at]!); const key = stored.join('|');
  const shownOf = (names: readonly string[]) => names.map((name, at) => name === standard[at] ? '' : name);
  const [typed, setTyped] = useState(() => shownOf(stored)); useEffect(() => setTyped(now => now.length === stored.length && now.every((name, at) => (name.trim() || standard[at]) === stored[at]) ? now : shownOf(stored)), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const names = Array.from({ length: count }, (_, at) => (typed[at] ?? '').trim() || standard[at]!);
  const save = (next: readonly string[], split = form.split) => { const copy: Form = { ...form, split }; const now = DEFAULT_TEAM_NAMES.slice(0, next.length); if (next.every((name, at) => name === now[at])) delete copy.names; else copy.names = [...next]; onChange(copy); };
  const p = (name: 'moveTeam' | 'removeTeam', number: number) => translate('scene-panel', name, { number });
  const moved = <T,>(list: readonly T[], from: number, to: number) => { const next = [...list]; const [entry] = next.splice(from, 1); next.splice(to, 0, entry!); return next; };
  return <><RowList titled={titled} label={t('teams')} max={DEFAULT_TEAM_NAMES.length} min={2} maxLength={30} readOnly={readOnly}
    rows={names.map((name, at) => ({ key: String(at), value: typed[at] ?? '', placeholder: standard[at], tile: name.slice(0, 1).toUpperCase(), colour: defaultTeamColor(name, at) }))}
    words={{ field: number => i('teamNameN', { number }), remove: number => p('removeTeam', number), move: number => p('moveTeam', number), add: translate('scene-panel', 'addTeam') }}
    onType={(at, value) => { const next = names.map((_, position) => position === Number(at) ? value : typed[position] ?? ''); setTyped(next); save(next.map((name, position) => name.trim() || standard[position]!)); }}
    onRemove={at => { const gone = Number(at); save(names.filter((_, position) => position !== gone), form.split.kind === 'count' ? { kind: 'count', teams: count - 1 } : { kind: 'sizes', sizes: form.split.sizes.filter((_, position) => position !== gone) }); }}
    onMove={(at, to) => save(moved(names, Number(at), to), form.split.kind === 'sizes' ? { kind: 'sizes', sizes: moved(form.split.sizes, Number(at), to) } : form.split)}
    onAdd={() => { const name = DEFAULT_TEAM_NAMES.find(candidate => !names.some(taken => taken.toLowerCase() === candidate.toLowerCase())) ?? String(count + 1);
      save([...names, name], form.split.kind === 'count' ? { kind: 'count', teams: count + 1 } : { kind: 'sizes', sizes: [...form.split.sizes.filter(size => size !== 'rest'), form.split.sizes.includes('rest') ? 'rest' : form.split.sizes.at(-1) ?? 2] }); }} />
    {new Set(names.map(name => name.toLowerCase())).size !== names.length && <p role="alert" className="calm-problem"><span>{i('sameNames')}</span></p>}</>;
}
