import { outcomeGame, outcomeGames, placeholderTokens } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { Icon } from '../controls/icons.js';
import { fieldsOf } from '../shell/field-settings.js';
import type { Definition, Stage } from '../model.js';

/** Every text of a scene part that may hold placeholders (as the server reads them: apps/server/src/game/placeholders.ts). */
function partTexts(stage: Stage): string[] {
  const texts = [String(stage.prompt ?? ''), String(stage['title'] ?? ''), String(stage['hostNotes'] ?? '')];
  for (const box of (stage['textBoxes'] as { text?: string }[] | undefined) ?? []) texts.push(box.text ?? '');
  const input = stage['input'] as { options?: { label: string }[]; items?: { label: string }[] } | undefined;
  for (const entry of [...(input?.options ?? []), ...(input?.items ?? []), ...((stage['options'] as { label: string }[] | undefined) ?? [])]) texts.push(entry.label);
  const explain = (stage['explain'] as { text?: string } | undefined)?.text; if (explain) texts.push(explain);
  return texts;
}

/** A part's texts and the wheel it spins: what the Example fills in. */
export function exampleTexts(definition: Definition, stage: Stage): string[] {
  const wheel = (definition['wheels'] as { key: string; entries: { label: string }[] }[] | undefined)?.find(entry => entry.key === (stage['spin'] as { wheel?: string } | undefined)?.wheel);
  return [...partTexts(stage), ...(wheel?.entries.map(entry => entry.label) ?? [])];
}
/** Whether a part (or the wheel it spins) has any placeholder. */
export const usesPlaceholders = (definition: Definition, stage: Stage | undefined) => Boolean(stage)
  && exampleTexts(definition, stage!).some(text => placeholderTokens(text, fieldsOf(definition).map(field => field.name)).length > 0);

/** The names in `won:`/`lost:` steps of these texts that no scene of the game has (left as "—" in the room). */
export function unknownGames(definition: Definition, texts: readonly string[]): string[] {
  const fields = fieldsOf(definition).map(field => field.name);
  const known = new Set(definition.nodes.flatMap(node => [node.key, ...node.stages.flatMap(stage => [String(stage.prompt ?? ''), String(stage['title'] ?? '')])]).map(outcomeGame));
  return outcomeGames(texts.flatMap(text => placeholderTokens(text, fields)), fields).filter(game => game !== 'last' && !known.has(game));
}

/** Under a scene's texts: a `won:`/`lost:` step that names no scene (renamed, or a typo). */
export function PlaceholderCheck({ definition, stage }: { definition: Definition; stage: Stage }) {
  const t = useTexts('placeholders');
  const missing = unknownGames(definition, partTexts(stage));
  const names = missing.map(name => `“${name}”`).join(', ');
  return missing.length ? <span className="canvas-note warn" role="status" title={t('unknownGame', { names })}><Icon name="triangle-alert" size={13} />{t('unknownGameShort', { names })}</span> : null;
}
