import { Fragment, type ReactNode } from 'react';

// The full guide is read from docs/guides/importing-games.md, so it never says something else than the
// instructions the app copies for an AI. These helpers cut that file into the guide's parts and draw them:
// paragraphs, lists, tables, ### headings and fenced code, with **bold**, *italic* and `code` inside.

/** The lines under a heading (`## How it works`), up to the next heading of the same or a higher level. */
export function sectionOf(markdown: string, heading: string): string {
  const lines = markdown.split('\n'); const level = /^#+/.exec(heading)![0].length;
  const start = lines.findIndex(line => line.trim() === heading); if (start < 0) return '';
  const rest = lines.slice(start + 1);
  const end = rest.findIndex(line => { const match = /^(#+)\s/.exec(line); return match !== null && match[1]!.length <= level; });
  return rest.slice(0, end < 0 ? undefined : end).join('\n').replace(/<!--[\s\S]*?-->/g, '').trim();
}
/** The block after a line such as `Scene types:` up to the first blank line after it has begun. */
export function blockAfter(markdown: string, label: string): string {
  const lines = markdown.split('\n'); const start = lines.findIndex(line => line.trim() === label); if (start < 0) return '';
  const out: string[] = [];
  for (const line of lines.slice(start + 1)) { if (!line.trim()) { if (out.length) break; continue; } out.push(line); }
  return out.join('\n');
}
/** The rows of a markdown table, without its head and divider. */
export function tableRows(table: string): string[][] {
  return table.split('\n').filter(line => line.trim().startsWith('|')).slice(2)
    .map(line => splitCells(line.trim().replace(/^\|/, '').replace(/\|$/, '')).map(cell => cell.trim()));
}
// Cells split on | outside `code`.
function splitCells(line: string) {
  const cells: string[] = []; let current = ''; let ticks = 0;
  for (const char of line) { if (char === '`') ticks ^= 1; if (char === '|' && !ticks) { cells.push(current); current = ''; } else current += char; }
  return [...cells, current];
}
/** The field names of a “Fields” cell: the `name` that starts each part (`question`, `answers` (…), optional `places`). */
export function fieldNames(cell: string): string[] {
  const parts: string[] = []; let depth = 0; let current = ''; let ticks = 0;
  for (const char of cell) {
    if (char === '`') ticks ^= 1;
    if (!ticks && (char === '(' || char === '{' || char === '[')) depth++;
    if (!ticks && (char === ')' || char === '}' || char === ']')) depth--;
    if (!ticks && depth === 0 && char === ',') { parts.push(current); current = ''; } else current += char;
  }
  parts.push(current);
  return parts.flatMap(part => part.split(/\band\b/)).map(part => /^\s*(?:optional\s+)?`([a-zA-Z][a-zA-Z-]*)`/.exec(part)?.[1]).filter((name): name is string => Boolean(name));
}
/** The first ```json block in some markdown. */
export const codeIn = (markdown: string) => /```json\s*\n([\s\S]*?)```/.exec(markdown)?.[1]?.replace(/\n$/, '') ?? '';

/** **bold**, *italic*, `code` and ```` ``code`` ```` inside a line. */
export function inline(text: string): ReactNode {
  const out: ReactNode[] = []; const pattern = /(`+)([\s\S]+?)\1|\*\*(.+?)\*\*|\*(.+?)\*/g; let at = 0; let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    if (match.index > at) out.push(text.slice(at, match.index));
    out.push(match[2] !== undefined ? <code key={match.index}>{match[2].trim()}</code> : match[3] !== undefined ? <strong key={match.index}>{inline(match[3])}</strong> : <em key={match.index}>{inline(match[4]!)}</em>);
    at = match.index + match[0].length;
  }
  if (at < text.length) out.push(text.slice(at));
  return out.length === 1 ? out[0] : <>{out.map((part, index) => <Fragment key={index}>{part}</Fragment>)}</>;
}

/** Blocks: ### headings, paragraphs, - and 1. lists, tables (as field rows) and fenced code (with `code` drawing it). */
export function Markdown({ text, code }: { text: string; code: (source: string) => ReactNode }) {
  const lines = text.split('\n'); const blocks: ReactNode[] = []; let index = 0;
  while (index < lines.length) {
    const line = lines[index]!;
    if (!line.trim()) { index++; continue; }
    if (line.startsWith('```')) {
      const end = lines.findIndex((next, at) => at > index && next.startsWith('```'));
      blocks.push(<Fragment key={index}>{code(lines.slice(index + 1, end).join('\n'))}</Fragment>); index = end + 1; continue;
    }
    const heading = /^(#{3,4})\s+(.*)$/.exec(line);
    if (heading) { blocks.push(<h3 key={index} className="guide-sub">{inline(heading[2]!)}</h3>); index++; continue; }
    if (line.trim().startsWith('|')) {
      const end = lines.findIndex((next, at) => at > index && !next.trim().startsWith('|'));
      const rows = tableRows(lines.slice(index, end < 0 ? undefined : end).join('\n'));
      blocks.push(<dl key={index} className="guide-fields">{rows.map((row, at) => <div key={at}><dt>{inline(row[0] ?? '')}</dt><dd>{inline(row.slice(1).join(' '))}</dd></div>)}</dl>);
      index = end < 0 ? lines.length : end; continue;
    }
    const item = /^(\s*)(-|\d+\.)\s+/;
    if (item.test(line)) {
      const ordered = /\d/.test(item.exec(line)![2]!); const items: string[] = [];
      while (index < lines.length && lines[index]!.trim()) {
        const current = lines[index]!;
        if (item.test(current)) items.push(current.replace(item, '')); else items[items.length - 1] += ` ${current.trim()}`;
        index++;
      }
      const List = ordered ? 'ol' : 'ul';
      blocks.push(<List key={index} className="guide-list">{items.map((entry, at) => <li key={at}>{inline(entry)}</li>)}</List>); continue;
    }
    const paragraph: string[] = [];
    while (index < lines.length && lines[index]!.trim() && !/^(```|\||#|\s*(-|\d+\.)\s)/.test(lines[index]!)) paragraph.push(lines[index++]!.trim());
    blocks.push(<p key={index}>{inline(paragraph.join(' '))}</p>);
  }
  return <>{blocks}</>;
}
