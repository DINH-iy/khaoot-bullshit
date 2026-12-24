import { difficultiesOf, difficultyOf, withDifficulty, type MinigameKey, type MinigameSettings } from '@party/contracts';
import { useTexts } from '../../../i18n/texts.js';
import { Segmented } from '../../controls/segmented.js';

/**
 * Easy, normal or hard on top of a game's own settings: it fills those in, and each can still be changed after (then none
 * is lit). Games without a difficulty (pure luck, or a plain race) show nothing.
 */
export function DifficultyField({ game, settings, onSettings }: { game: MinigameKey; settings: MinigameSettings; onSettings: (next: MinigameSettings, field: string) => void }) {
  const t = useTexts('difficulty');
  const levels = difficultiesOf(game, settings); if (!levels.length) return null;
  const now = difficultyOf(game, settings);
  return <div className="difficulty-field">
    <Segmented label={t('label')} value={now ?? 'own'} choices={levels.map(value => ({ value, label: t(value) }))} onChange={value => { const level = levels.find(entry => entry === value); if (level) onSettings(withDifficulty(game, settings, level), 'difficulty'); }} />
    {!now && <p className="hint">{t('ownHint')}</p>}
  </div>;
}
