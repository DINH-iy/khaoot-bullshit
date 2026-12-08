import { useState } from 'react';
import { Dialog } from '../../ui/dialog.js';
import { Icon } from '../controls/icons.js';
import { defineTexts, useTexts } from '../../i18n/texts.js';
import type { SceneChoice } from '../controls/scene-palette.js';
import { addScene, cardText, isVotable, optionsOf, SCENE_TYPES, SCENE_VARIANTS, type Definition, type Node, type SceneType, type Stage } from '../model.js';

export const REPLACE_TEXTS = defineTexts('replaceScene', {
  action: 'Replace scene type', confirm: 'Replace scene',
  explanation: 'This resets the scene content and replaces its parts. You can undo this change.',
  votes: 'Change the source of the linked vote before replacing this scene.',
  routes: 'Keep at most one outgoing connection before changing this party choice.',
  back: 'Go back',
}, {
  nl: { action: 'Scènetype vervangen', confirm: 'Vervang scène', explanation: 'De inhoud en onderdelen worden vervangen. Je kunt dit ongedaan maken.', votes: 'Wijzig de bron van de gekoppelde stemming voordat je deze scène vervangt.', routes: 'Behoud maximaal één uitgaande verbinding voordat je deze keuze wijzigt.', back: 'Terug' },
  de: { action: 'Szenentyp ersetzen', confirm: 'Szene ersetzen', explanation: 'Inhalt und Teile werden ersetzt. Du kannst die Änderung rückgängig machen.', votes: 'Ändere vor dem Ersetzen die Quelle der verknüpften Abstimmung.', routes: 'Behalte höchstens eine ausgehende Verbindung, bevor du diese Auswahl änderst.', back: 'Zurück' },
  ro: { action: 'Înlocuiește tipul de scenă', confirm: 'Înlocuiește scena', explanation: 'Conținutul și părțile vor fi înlocuite. Poți anula această modificare.', votes: 'Schimbă sursa votului legat înainte de a înlocui scena.', routes: 'Păstrează cel mult o legătură de ieșire înainte de a schimba această alegere.', back: 'Înapoi' },
});

export function replaceScene(definition: Definition, node: Node, choice: SceneChoice): Definition | 'votes' | 'routes' {
  const outgoing = definition.edges.filter(edge => edge.from === node.key);
  if (outgoing.length > 1) return 'routes';
  const added = addScene(definition, choice.type, choice.variant);
  const template = added.definition.nodes.at(-1)!;
  const stage: Stage = { ...template.stages[0]!, key: node.stages[0]!.key };

  const referenced = definition.nodes.some(other => other.key !== node.key && other.stages.some(part => {
    const source = part['source'] as { nodeKey?: string; stageKey?: string } | undefined;
    return part.kind === 'vote' && source?.nodeKey === node.key && (source.stageKey !== stage.key || !isVotable(stage));
  }));
  if (referenced) return 'votes';
  // Never seed a vote from the answers it is itself replacing.
  const safeStage = stage.kind === 'vote' && (stage['source'] as { nodeKey?: string } | undefined)?.nodeKey === node.key
    ? { ...stage, source: { nodeKey: 'choose', stageKey: 'main' } } : stage;
  const option = optionsOf({ ...template, stages: [safeStage] })[0]?.key;
  return {
    ...added.definition,
    nodes: definition.nodes.map(candidate => candidate.key === node.key ? { ...candidate, stages: [safeStage] } : candidate),
    edges: definition.edges.map(edge => {
      if (edge.from !== node.key) return edge;
      const { option: _old, ...connection } = edge;
      return option ? { ...connection, option } : connection;
    }),
  };
}

/**
 * Replace scene type (board Ed_replace): every kind of scene as a tile, the warning that it resets the content,
 * and Go back / Replace scene. A kind with its own choices (a minigame, a duel) starts as its first; which one is
 * chosen in the scene afterwards.
 */
export function ReplaceSceneDialog({ definition, node, onChange, onClose }: {
  definition: Definition; node: Node; onChange: (next: Definition) => void; onClose: () => void;
}) {
  const t = useTexts(REPLACE_TEXTS);
  const [type, setType] = useState<SceneType>();
  const choice: SceneChoice | undefined = type ? { type, ...(SCENE_VARIANTS[type]?.[0] ? { variant: SCENE_VARIANTS[type]![0]!.key } : {}) } : undefined;
  const next = choice && replaceScene(definition, node, choice);
  const text = cardText(definition, node);
  return <Dialog title={t('action')} sub={`${text.banner || text.title} · ${text.label}`} width={640} onClose={onClose}
    secondary={{ label: t('back'), onClick: onClose }}
    primary={{ label: t('confirm'), disabled: !next || typeof next === 'string', onClick: () => { if (next && typeof next !== 'string') { onChange(next); onClose(); } } }}>
    <div className="replace-tiles" role="group" aria-label={t('action')}>{SCENE_TYPES.filter(entry => entry.type !== 'draw-routes').map(entry =>
      <button key={entry.type} type="button" className="ui-press" aria-pressed={type === entry.type} onClick={() => setType(entry.type)}>
        <span className="replace-icon" aria-hidden="true"><Icon name={entry.icon} size={16} /></span><span className="replace-text"><strong>{entry.name}</strong><small>{entry.hint}</small></span></button>)}</div>
    <p className="replace-note" role={typeof next === 'string' ? 'alert' : undefined}><Icon name="triangle-alert" size={15} />{t(typeof next === 'string' ? next : 'explanation')}</p>
  </Dialog>;
}
