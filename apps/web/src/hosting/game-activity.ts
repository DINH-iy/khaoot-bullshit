import { useEffect, useState } from 'react';
import { GameActivitySchema, type GameActivity, type GameEditor } from '@party/contracts';
import { roomApi } from '../room/api.js';
import { useLanguage } from '../i18n/language.js';
import { translate, useTexts } from '../i18n/texts.js';

/** Who has your games open in the editor now, and when each was last saved: asked again every 20 seconds and on focus. */
export function useGameActivity(enabled: boolean) {
  const [activity, setActivity] = useState<Map<string, GameActivity>>(() => new Map());
  useEffect(() => {
    if (!enabled) return;
    let canceled = false;
    let pending = false;
    const refresh = async () => {
      if (document.hidden || pending) return;
      pending = true;
      try {
        const data = GameActivitySchema.parse(await roomApi('/api/host/games/activity'));
        if (!canceled) setActivity(new Map(data.map(game => [game.gameId, game])));
      } catch {
        if (!canceled) setActivity(current => new Map([...current].map(([id, game]) => [id, { ...game, openEditors: [] }])));
      } finally { pending = false; }
    };
    void refresh();
    const interval = window.setInterval(refresh, 20_000);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      canceled = true;
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [enabled]);
  return activity;
}

/** Short dates as on the board: “Today, 09:12”, “Yesterday”, “24 Nov”, and the year only when it is not this year. */
export function useShortDate() {
  const language = useLanguage(); const g = useTexts('host-games-table');
  return (iso: string) => {
    const date = new Date(iso); const now = new Date();
    const day = (value: Date) => new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
    const days = Math.round((day(now) - day(date)) / 86_400_000);
    if (days === 0) return g('today', { time: new Intl.DateTimeFormat(language, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(date) });
    if (days === 1) return g('yesterday');
    return new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short', ...(date.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }) }).format(date);
  };
}

/** The name an editor goes by in the lists: the owner as “the owner”, anyone else by name. */
export const editorName = (editor: GameEditor) => editor.kind === 'owner' ? translate('hosting', 'ownerEditor') : editor.name;
