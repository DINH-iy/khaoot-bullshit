import { AWARD_SECONDS, FINALE_STATS, type AwardRule, type FinaleLook, type FinaleStat } from '@party/contracts';
import type { Definition } from '../model.js';

export interface Award { rule: AwardRule; title?: string; nodeKey?: string }
type Finale = { stats?: FinaleStat[]; awards?: Award[]; auto?: boolean; seconds?: number } & FinaleLook;
export const finaleOf = (definition: Definition) => definition['finale'] as Finale | undefined;
export type Change = (next: Definition, group?: string) => void;

/**
 * The end screen as the game keeps it (`finale`), and its edits: only what is not the standard is stored. Used by Game
 * settings and by the end screen in the Scene editor. Older games keep a plain list of statistics; it becomes a list of
 * awards once that is edited.
 */
export function endScreenEdits(definition: Definition, onChange: Change) {
  const finale = finaleOf(definition);
  // The end screen's own title, confetti, picture and music, kept whatever happens to the awards.
  const look: FinaleLook = { ...(finale?.title ? { title: finale.title } : {}), ...(finale?.confetti === false ? { confetti: false } : {}), ...(finale?.picture ? { picture: finale.picture } : {}),
    ...(finale?.music ? { music: finale.music } : {}), ...(finale?.dip === false ? { dip: false } : {}) };
  const setLook = (change: Partial<Record<keyof FinaleLook, unknown>>) => {
    const next: Record<string, unknown> = { ...finale, ...change };
    for (const key of ['title', 'confetti', 'picture', 'music', 'dip'] as const) if (next[key] === undefined || next[key] === '' || ((key === 'confetti' || key === 'dip') && next[key] === true)) delete next[key];
    const copy = { ...definition }; if (Object.keys(next).length) copy['finale'] = next; else delete copy['finale']; onChange(copy, 'finale-look');
  };
  const awards: Award[] = finale?.awards ?? (finale?.stats ?? [...FINALE_STATS]).map(rule => ({ rule }));
  // How the shared screen moves through them (kept only when not the standard: on, 6 s); the host can change both in the room.
  const pace = (auto: boolean, seconds: number) => ({ ...(auto ? {} : { auto: false }), ...(seconds !== AWARD_SECONDS.standard ? { seconds } : {}) });
  const auto = finale?.auto !== false; const seconds = finale?.seconds ?? AWARD_SECONDS.standard;
  const setAwards = (next: Award[], field = 'finale') => onChange({ ...definition, finale: { awards: next, ...pace(auto, seconds), ...look } }, field);
  const setPace = (change: { auto?: boolean; seconds?: number }) =>
    onChange({ ...definition, finale: { ...(finale?.awards ? { awards: finale.awards } : finale?.stats ? { stats: finale.stats } : {}), ...pace(change.auto ?? auto, change.seconds ?? seconds), ...look } }, 'finale');
  return { finale, setLook, awards, setAwards, auto, seconds, setPace, music: !finale?.music ? 'keep' as const : typeof finale.music === 'string' ? finale.music : 'own' as const };
}
export type EndScreenEdits = ReturnType<typeof endScreenEdits>;
