import { useEffect, useState } from 'react';
import { THEME_PRESETS } from '@party/contracts';
import { MinigameSetUp, withCard } from '../../editor/minigame/set-up.js';
import { minigameStage, type Definition } from '../../editor/model.js';
import { schemeStyle } from '../../theme.js';
import '../../editor/editor.css';
import '../../editor/shell/bar.css';
import '../../editor/controls/menus.css';
import '../../editor/flow/flow.css';
import '../../editor/scene/scene.css';
import '../../editor/shell/settings.css';

/**
 * Choosing and setting up a minigame (page 67) without a server, for npm run design:compare and for looking at every game in
 * every style: ?components=set-up&key=<minigame or where-in-the-world:preset>&open=<button>&wall=1&theme=<preset>&settings=<JSON>
 * &teams=1&prompt=…  What Done would save is in window.saved.
 */
export function SetUpPage({ params }: { params: URLSearchParams }) {
  const [definition, setDefinition] = useState<Definition>(() => {
    const empty = { schemaVersion: 1, title: 'Friday game night', startNodeKey: 'a', nodes: [], edges: [], presentation: { theme: THEME_PRESETS[params.get('theme') ?? 'paper-night']?.theme } } as unknown as Definition;
    const key = params.get('key') ?? 'lucky-doors'; let stage = withCard(minigameStage('majority', empty), key, empty); if (key === 'majority') stage = minigameStage('majority', empty);
    if (params.get('settings')) stage = { ...stage, settings: { ...(stage['settings'] as object | undefined), ...JSON.parse(params.get('settings')!) } };
    if (params.get('prompt')) stage.prompt = params.get('prompt')!;
    if (params.has('teams')) stage['play'] = { kind: 'teams', lineup: { kind: 'round', form: { split: { kind: 'count', teams: 2 }, formation: 'random' } }, answers: 'everyone', points: 'members' };
    return { ...empty, nodes: [{ key: 'a', kind: 'activity', stages: [stage] }] } as unknown as Definition;
  });
  const open = params.get('open'); const [ready, setReady] = useState(false); useEffect(() => setReady(true), []);
  useEffect(() => { if (!open) return; const timer = setTimeout(() => document.querySelector<HTMLElement>(`[data-setting="${open}"]`)?.click(), 300); return () => clearTimeout(timer); }, [open]);
  return <div className="editor ui-scheme" data-theme="dark" style={{ ...schemeStyle('dark'), minHeight: '100vh', background: '#14110d' }}>
    {ready && <MinigameSetUp definition={definition} nodeKey="a" index={0} start={params.has('wall') ? 'wall' : 'set-up'} onClose={() => { Object.assign(window, { closed: true }); }}
      onApply={(next, graphs) => { Object.assign(window, { saved: next, graphs }); setDefinition(current => ({ ...current, nodes: current.nodes.map(node => ({ ...node, stages: [next] })) })); }} />}</div>;
}
