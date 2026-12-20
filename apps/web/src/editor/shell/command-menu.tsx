import { CommandMenu as Menu } from '../../ui/command-menu.js';
import { useTexts, type TextKeyOf } from '../../i18n/texts.js';
import type { Command } from './bar-model.js';

const GROUPS = { scenes: 'groupScenes', add: 'groupAdd', game: 'groupGame', goTo: 'groupGoTo' } as const satisfies Record<Command['group'], TextKeyOf<'editor-bar'>>;

/** The editor's command menu (Ctrl/⌘ K, board EditorDesktopCommand): find a scene, add one, or run a command. */
export function CommandMenu({ commands, onClose }: { commands: Command[]; onClose: () => void }) {
  const t = useTexts('editor-bar');
  const groups = (Object.keys(GROUPS) as Command['group'][]).map(key => ({ key, label: t(GROUPS[key]) }));
  return <Menu commands={commands} groups={groups} label={t('commandMenu')} searchLabel={t('searchLabel')} placeholder={t('searchPlaceholder')} onClose={onClose} />;
}
