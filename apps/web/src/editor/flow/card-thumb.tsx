import { Icon, sceneIcon } from '../controls/icons.js';
import { isDrawScene, isRoute, optionsOf, type Node } from '../model.js';

/**
 * The small picture on a scene card (board FlowDesktop): a cutscene's title as on the screen, a party choice's
 * routes, a quiz's answer tiles, a scoreboard's podium; every other kind its icon. Decorative: the card says it in words.
 */
export function CardThumb({ node, text }: { node: Node; text: { kind: string; input: string | null; banner: string | null } }) {
  const stage = node.stages[0]!; const kinds = `card-thumb thumb-${text.kind}${text.input ? ` thumb-${text.input}` : ''}`;
  if (text.banner) return <div className={kinds} aria-hidden="true">{text.banner}</div>;
  if (isRoute(node) && !isDrawScene(stage)) {
    const options = optionsOf(node);
    return <div className={`${kinds} thumb-chips`} aria-hidden="true">{options.slice(0, 2).map((option, index) => [index > 0 && <i key={`or-${option.key}`}>or</i>, <span key={option.key}>{option.label}</span>])}
      {options.length > 2 && <i>+{options.length - 2}</i>}</div>;
  }
  if (text.kind === 'collect' && text.input === 'choice') {
    const count = Math.min(6, Math.max(2, ((stage['input'] as { options?: unknown[] } | undefined)?.options ?? []).length));
    return <div className={`${kinds} thumb-tiles`} aria-hidden="true" data-count={count}>{Array.from({ length: count }, (_, index) => <span key={index} />)}</div>;
  }
  if (text.kind === 'scoreboard') return <div className={`${kinds} thumb-podium`} aria-hidden="true"><span /><span /><span /></div>;
  return <div className={kinds} aria-hidden="true"><Icon name={sceneIcon(text.kind, text.input)} size={22} /></div>;
}
