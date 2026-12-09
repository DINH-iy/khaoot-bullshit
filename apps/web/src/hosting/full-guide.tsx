import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { DraftSchema } from '@party/contracts';
import guide from '../../../../docs/guides/importing-games.md?raw';
import { newId, roomApi } from '../room/api.js';
import { defineTexts, useTexts } from '../i18n/texts.js';
import { Icon, type IconName } from '../presentation/icons.js';
import { aiInstructions } from './import-game.js';
import { blockAfter, codeIn, fieldNames, inline, Markdown, sectionOf, tableRows } from './guide-markdown.js';
import './full-guide.css';

// Boards Guide, GuideTypes, GuideHow, GuidePhone, GuidePhoneTeams. Every fact comes from docs/guides/importing-games.md (the
// same file the app copies for an AI); only the frame's words are here. English only, as the guide itself.
const GUIDE_EN = {
  title: 'Guide: games from text', short: 'Guide', back: 'Back to import', close: 'Close the guide', copyAi: 'Copy instructions for an AI', copied: 'Instructions copied',
  copy: 'Copy', copiedShort: 'Copied', parts: 'Parts of the guide',
  how: 'How it works', howSub: 'Make a whole game in one go, by hand or with an AI such as Claude or ChatGPT.',
  needed: 'What’s needed', neededSub: 'JSON with a title and a list of scenes. Everything else has a sensible default.',
  types: 'Scene types', typesSub: '{count} kinds of scene. Each needs a “type” and its text; the fields below are the ones you’ll use most.',
  rules: 'Rules', rulesSub: 'What every game must follow. The editor explains any break.',
  teams: 'Teams', teamsSub: 'Optional. Teams are made in a scene, so you can make them more than once.',
  look: 'Look & feel', lookSub: 'Optional: a style, your own texts and animations; pictures, songs and music.',
  example: 'Full example', exampleSub: 'A complete game you can copy, change or import as it is. Point at a scene on either side to see where it is.',
  tips: 'Tips', tipsSub: 'Getting the game you want out of an AI.',
  topLevel: 'The whole game', everyScene: 'Every scene can have', placesTitle: 'Points by place',
  lines: '{name} · {count} lines', youGet: 'What you get · {count} scenes', pointAt: 'Point at a scene to highlight its lines in the code, or the other way round.',
  importExample: 'Import this example as a draft', importing: 'Importing…', importFailed: 'Importing did not work. Check the server is running and try again.',
  seconds: '{count} s', points: '{count} points', perVote: '{count} per vote', voteOn: 'Vote on “{id}”', everyone: 'everyone votes',
} as const;
const GUIDE_TEXTS = defineTexts('full-guide', GUIDE_EN, { nl: GUIDE_EN, de: GUIDE_EN, ro: GUIDE_EN });
type Part = 'how' | 'needed' | 'types' | 'rules' | 'teams' | 'look' | 'example' | 'tips';
const PARTS: Part[] = ['how', 'needed', 'types', 'rules', 'teams', 'look', 'example', 'tips'];

// How each scene type reads and looks (the list of types and their fields come from the guide's table).
const TYPES: Record<string, { name: string; icon: IconName; tint: string }> = {
  cutscene: { name: 'Cutscene', icon: 'monitor', tint: 'grey' }, quiz: { name: 'Quiz', icon: 'layout-grid', tint: 'blue' }, poll: { name: 'Poll', icon: 'check', tint: 'green' },
  order: { name: 'Put in order', icon: 'list-ordered', tint: 'sky' }, writing: { name: 'Writing', icon: 'pencil', tint: 'pink' }, upload: { name: 'Picture or video', icon: 'image', tint: 'teal' },
  vote: { name: 'Vote', icon: 'check', tint: 'green' }, challenge: { name: 'Challenge', icon: 'star', tint: 'red' }, 'party-choice': { name: 'Party choice', icon: 'split', tint: 'violet' },
  'minigame-draw': { name: 'Minigame draw', icon: 'dices', tint: 'violet' }, scoreboard: { name: 'Scoreboard', icon: 'trophy', tint: 'grey' }, 'points-this-round': { name: 'Points this round', icon: 'chart-column', tint: 'grey' },
  drawing: { name: 'Drawing', icon: 'brush', tint: 'amber' }, minigame: { name: 'Minigame', icon: 'gamepad-2', tint: 'violet' }, duel: { name: 'Duel', icon: 'swords', tint: 'red' },
  'pick-teams': { name: 'Pick teams', icon: 'users', tint: 'violet' },
};
const typeOf = (type: string) => TYPES[type] ?? { name: type, icon: 'square' as IconName, tint: 'grey' };

/** JSON with its keys, strings and numbers coloured, one line at a time. */
function JsonLine({ line }: { line: string }) {
  const parts: ReactNode[] = []; const pattern = /("(?:[^"\\]|\\.)*")(\s*:)?|(-?\b\d+(?:\.\d+)?\b)|\b(true|false|null)\b/g; let at = 0; let match: RegExpExecArray | null;
  while ((match = pattern.exec(line))) {
    if (match.index > at) parts.push(line.slice(at, match.index));
    parts.push(match[1] ? <span key={match.index} className={match[2] ? 'k' : 's'}>{match[1]}</span> : <span key={match.index} className="n">{match[0]}</span>);
    if (match[2]) parts.push(match[2]);
    at = match.index + match[0].length;
  }
  parts.push(line.slice(at));
  return <>{parts}</>;
}

function useCopy() {
  const [copied, setCopied] = useState(false);
  useEffect(() => { if (!copied) return; const timer = setTimeout(() => setCopied(false), 1800); return () => clearTimeout(timer); }, [copied]);
  return { copied, copy: (text: string) => { void navigator.clipboard.writeText(text).then(() => setCopied(true), () => setCopied(false)); } };
}

/** A code block with Copy, as in the guide's Teams and Look & feel parts. */
function CodeBlock({ source }: { source: string }) {
  const g = useTexts(GUIDE_TEXTS); const { copied, copy } = useCopy();
  return <div className="guide-code"><button type="button" className="guide-copy ui-press" onClick={() => copy(source)}>{g(copied ? 'copiedShort' : 'copy')}</button>
    <pre tabIndex={0}><code>{source.split('\n').map((line, index) => <span key={index} className="line"><JsonLine line={line} />{'\n'}</span>)}</code></pre></div>;
}
const md = (text: string) => <Markdown text={text} code={source => <CodeBlock source={source} />} />;

type Scene = { id: string; type: string; title?: string; question?: string; seconds?: number; points?: number; pointsPerVote?: number; votesOn?: string; show?: string; decidedBy?: string; next?: string; options?: { label: string; to: string }[] };

/** The example: its code with line numbers on the left, the scenes it makes on the right, each pointing at the other. */
function Example({ canImport }: { canImport: boolean }) {
  const g = useTexts(GUIDE_TEXTS); const { copied, copy } = useCopy();
  const source = useMemo(() => codeIn(sectionOf(guide, '## Full example')), []);
  const lines = source.split('\n');
  const scenes = useMemo(() => { try { return (JSON.parse(source) as { scenes: Scene[] }).scenes; } catch { return []; } }, [source]);
  // Each scene's lines: from its "id" line to the line before the next scene (or the end of the list).
  const ranges = useMemo(() => {
    const starts = scenes.map(scene => lines.findIndex(line => line.includes(`"id": "${scene.id}"`)));
    const close = lines.findIndex((line, index) => index > Math.max(...starts) && line.trim() === ']');
    return new Map(scenes.map((scene, index) => [scene.id, [starts[index]!, (starts[index + 1] ?? close) - 1] as const]));
  }, [scenes, lines]);
  const [lit, setLit] = useState<string | null>(null); const code = useRef<HTMLPreElement>(null);
  const range = lit ? ranges.get(lit) : undefined;
  const sceneAt = (line: number) => [...ranges].find(([, [from, to]]) => line >= from && line <= to)?.[0] ?? null;
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const importIt = () => { setBusy(true); setError(''); void roomApi('/api/host/games/import', { gameId: newId(), text: source }).then(data => location.assign(`/?edit=${DraftSchema.parse(data).gameId}`)).catch(() => { setError(g('importFailed')); setBusy(false); }); };
  const sub = (scene: Scene) => [typeOf(scene.type).name,
    scene.type === 'vote' && scene.votesOn ? g('voteOn', { id: scene.votesOn }) : '',
    scene.seconds && scene.type !== 'party-choice' ? g('seconds', { count: scene.seconds }) : '',
    scene.points ? g('points', { count: scene.points }) : '', scene.pointsPerVote ? g('perVote', { count: scene.pointsPerVote }) : '',
    scene.type === 'party-choice' && (!scene.decidedBy || scene.decidedBy === 'players') ? g('everyone') : '', scene.show ?? ''].filter(Boolean).join(' · ');
  const card = (scene: Scene) => { const kind = typeOf(scene.type);
    return <button key={scene.id} type="button" className={`guide-scene${lit === scene.id ? ' lit' : ''}`} onMouseEnter={() => setLit(scene.id)} onFocus={() => setLit(scene.id)}
      onClick={() => { const from = ranges.get(scene.id)?.[0]; code.current?.querySelectorAll('.line')[from ?? 0]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }}>
      <span className={`guide-icon ${kind.tint}`} aria-hidden="true"><Icon name={kind.icon} size={15} /></span>
      <span className="guide-scene-text"><strong>{scene.title ?? scene.question ?? scene.id.charAt(0).toUpperCase() + scene.id.slice(1)}</strong><small>{sub(scene)}</small></span></button>; };
  // The flow: scenes in order; a party choice's routes side by side, then the scene they meet again at.
  const flow: ReactNode[] = []; const shown = new Set<string>();
  for (const scene of scenes) {
    if (shown.has(scene.id)) continue; shown.add(scene.id);
    if (flow.length) flow.push(<span key={`l-${scene.id}`} className="guide-link" aria-hidden="true" />);
    flow.push(card(scene));
    if (scene.type === 'party-choice' && scene.options?.length) {
      const routes = scene.options.map(option => scenes.find(entry => entry.id === option.to)).filter((entry): entry is Scene => Boolean(entry));
      routes.forEach(route => shown.add(route.id));
      flow.push(<div key={`r-${scene.id}`} className="guide-routes" style={{ gridTemplateColumns: `repeat(${routes.length}, minmax(0, 1fr))` }}>
        {scene.options.map((option, index) => <span key={option.label} className={`guide-route-label ${index === 0 ? 'left' : 'right'}`} aria-hidden="true">{option.label}</span>)}
        {routes.map(card)}</div>);
    }
  }
  return <div className="guide-example">
    <div className="guide-example-code">
      <div className="guide-file"><span>{g('lines', { name: 'friday-quiz-night.json', count: lines.length })}</span><button type="button" className="guide-copy ui-press" onClick={() => copy(source)}>{g(copied ? 'copiedShort' : 'copy')}</button></div>
      <pre ref={code} tabIndex={0} onMouseLeave={() => setLit(null)}><code>{lines.map((line, index) =>
        <span key={index} className={`line${range && index >= range[0] && index <= range[1] ? ' lit' : ''}`} onMouseEnter={() => setLit(sceneAt(index))}>
          <i aria-hidden="true">{index + 1}</i><JsonLine line={line} />{'\n'}</span>)}</code></pre>
    </div>
    <div className="guide-example-flow">
      <p className="guide-kicker">{g('youGet', { count: scenes.length })}</p>
      <div className="guide-flow" onMouseLeave={() => setLit(null)}>{flow}</div>
      <p className="guide-hint">{g('pointAt')}</p>
      {canImport && <button type="button" className="guide-import ui-press" disabled={busy} onClick={importIt}>{g(busy ? 'importing' : 'importExample')}</button>}
      {error && <p role="alert" className="error">{error}</p>}
    </div>
  </div>;
}

/** The scene types from the guide's table: name and type, what it does, and the fields to use. */
function SceneTypes() {
  const rows = useMemo(() => tableRows(blockAfter(guide, 'Scene types:')).map(([type = '', fields = '', notes = '']) => {
    const key = /`([a-z-]+)`/.exec(type)?.[1] ?? type; const extra = type.replace(/`[a-z-]+`/, '').trim();
    return { key, extra, fields: fieldNames(fields), notes };
  }), []);
  return <ul className="guide-types">{rows.map(row => { const kind = typeOf(row.key);
    return <li key={`${row.key}-${row.extra}`}><span className={`guide-icon ${kind.tint}`} aria-hidden="true"><Icon name={kind.icon} size={15} /></span>
      <span className="guide-type-name"><strong>{kind.name}{row.extra && <> {inline(row.extra)}</>}</strong><code>{row.key}</code></span>
      <span className="guide-type-text"><span>{inline(row.notes)}</span><span className="guide-chips">{row.fields.map(field => <code key={field}>{field}</code>)}</span></span></li>; })}</ul>;
}
export const sceneTypeCount = () => new Set(tableRows(blockAfter(guide, 'Scene types:')).map(([type = '']) => /`([a-z-]+)`/.exec(type)?.[1])).size;

/** “How it works” as numbered cards: each step's bold start is its title. Then the notes under the steps. */
function HowItWorks() {
  const section = sectionOf(guide, '## How it works');
  const steps = section.split('\n').filter(line => /^\d+\.\s/.test(line)).map(line => line.replace(/^\d+\.\s+/, ''));
  const rest = section.split('\n').filter(line => !/^\d+\.\s/.test(line)).join('\n').trim();
  return <>
    <ol className="guide-steps">{steps.map((step, index) => { const titled = /^\*\*(.+?)\*\*\s*(.*)$/.exec(step);
      return <li key={index}><span className="guide-step-number" aria-hidden="true">{index + 1}</span><strong>{titled ? titled[1]!.replace(/\.$/, '') : ''}</strong><span>{inline(titled ? titled[2]! : step)}</span></li>; })}</ol>
    <div className="guide-note">{md(rest)}</div>
  </>;
}

/** Every part of the guide, from the file. */
function Part({ part, canImport }: { part: Part; canImport: boolean }) {
  const g = useTexts(GUIDE_TEXTS);
  if (part === 'how') return <HowItWorks />;
  if (part === 'needed') return <>{md(sectionOf(guide, '## What is needed'))}
    <h3 className="guide-sub">{g('topLevel')}</h3>{md(blockAfter(guide, 'Top level:'))}
    <h3 className="guide-sub">{g('everyScene')}</h3>{md(blockAfter(guide, 'Every scene can have:'))}</>;
  if (part === 'types') { const after = sectionOf(guide, '## Format reference'); const places = after.split('\n').find(line => line.startsWith('**Points by place**')) ?? '';
    return <><SceneTypes />{places && <div className="guide-note">{md(places)}</div>}</>; }
  if (part === 'rules') { const reference = sectionOf(guide, '## Format reference'); const start = reference.indexOf('Rules the game must follow');
    return <>{md(reference.slice(start, reference.indexOf('###', start)).trim())}</>; }
  if (part === 'teams') return <>{md(sectionOf(guide, '### Teams'))}</>;
  if (part === 'look') return <>{md(sectionOf(guide, '### Look & feel'))}
    <h3 className="guide-sub">Pictures, videos and songs</h3>{md(sectionOf(guide, '### Pictures, videos and songs'))}
    <h3 className="guide-sub">Music</h3>{md(sectionOf(guide, '### Music'))}</>;
  if (part === 'example') return <Example canImport={canImport} />;
  return <>{md(sectionOf(guide, '## Tips'))}</>;
}

/**
 * The full guide (boards Guide, GuideTypes, GuideHow; on a phone GuidePhone, GuidePhoneTeams): its parts on the left (chips on
 * a phone), Copy instructions for an AI at the foot, and the chosen part on the right. Opens over Import; Back to import closes it.
 */
export function FullGuide({ onClose, canImport, start = 'how' }: { onClose: () => void; canImport: boolean; start?: Part }) {
  const g = useTexts(GUIDE_TEXTS); const dialog = useRef<HTMLDialogElement>(null); const body = useRef<HTMLDivElement>(null);
  const [part, setPart] = useState<Part>(start); const { copied, copy } = useCopy();
  useEffect(() => { dialog.current?.showModal(); }, []);
  useEffect(() => { body.current?.scrollTo(0, 0); }, [part]);
  const label = (key: Part) => g(key);
  const sub = part === 'types' ? g('typesSub', { count: sceneTypeCount() }) : g(`${part}Sub` as `${Part}Sub`);
  return <dialog ref={dialog} className="full-guide" aria-labelledby="guide-part" onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <nav className="guide-nav" aria-label={g('parts')}>
      <button type="button" className="guide-back ui-press" onClick={onClose}><Icon name="chevron-left" size={16} /><span className="long">{g('back')}</span><span className="short">{g('short')}</span></button>
      <p className="guide-title">{g('title')}</p>
      <ol>{PARTS.map((key, index) => <li key={key}><button type="button" className="ui-press" aria-current={key === part ? 'step' : undefined} onClick={() => setPart(key)}><i aria-hidden="true">{index + 1}</i>{label(key)}</button></li>)}</ol>
      <button type="button" className="guide-copy-ai ui-press" onClick={() => copy(aiInstructions)}>{g(copied ? 'copied' : 'copyAi')}</button>
    </nav>
    <div className="guide-body" ref={body}>
      <button type="button" className="guide-close ui-press" aria-label={g('close')} onClick={onClose}><Icon name="x" size={18} /></button>
      <h2 id="guide-part">{label(part)}</h2>
      <p className="guide-lead">{sub}</p>
      <div key={part} className={`guide-part ${part} ui-tab-in`}><Part part={part} canImport={canImport} /></div>
    </div>
  </dialog>;
}
