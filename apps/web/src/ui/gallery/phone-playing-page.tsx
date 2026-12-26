import { useMemo } from 'react';
import { DEFAULT_TEAM_NAMES, parseMinigameSettings, resolveTheme, THEME_PRESETS, type GeoSettings, type MinigameKey } from '@party/contracts';
import { playingRoom } from '../../editor/minigame/playing.js';
import { PhoneInPlay, useSampleShape } from '../../editor/minigame/screens.js';
import { withCard } from '../../editor/minigame/set-up.js';
import { minigameStage, type Definition } from '../../editor/model.js';
import { LookContext, themeClass, themeStyle, useBuiltLook } from '../../presentation/look.js';

/**
 * The phone in the middle of every minigame and map game (page 68), as large as the window, without a server: for npm run
 * design:compare and for looking at every game in every style.
 * ?components=phone-playing&key=<minigame or where-in-the-world:preset>&theme=<preset>&scale=<text size>&settings=<JSON>&teams=1&decide=captain
 */
export function PhonePlayingPage({ params }: { params: URLSearchParams }) {
  const theme = useMemo(() => { const chosen = resolveTheme(THEME_PRESETS[params.get('theme') ?? 'paper-night']?.theme); return params.has('scale') ? { ...chosen, textScale: Number(params.get('scale')) } : chosen; }, [params]);
  const look = useBuiltLook({ themes: [theme] });
  const { definition, stage } = useMemo(() => {
    const empty = { schemaVersion: 1, title: DEFAULT_TEAM_NAMES[0] ?? '', startNodeKey: 'a', nodes: [], edges: [] } as unknown as Definition; const key = params.get('key') ?? 'lucky-doors';
    let stage = minigameStage('majority', empty); if (key !== 'majority') stage = withCard(stage, key, empty);
    if (params.get('settings')) stage = { ...stage, settings: { ...(stage['settings'] as object | undefined), ...JSON.parse(params.get('settings')!) } };
    if (params.has('teams')) stage['play'] = { kind: 'teams', lineup: { kind: 'round', form: { split: { kind: 'count', teams: 2 }, formation: 'random' } }, answers: 'everyone', points: 'members' };
    if (params.get('decide')) stage['decide'] = params.get('decide');
    return { definition: { ...empty, nodes: [{ key: 'a', kind: 'activity', stages: [stage] }] } as unknown as Definition, stage };
  }, [params]);
  const settings = useMemo(() => parseMinigameSettings(stage['game'] as MinigameKey, stage['settings']), [stage]);
  const shape = useSampleShape(stage['game'] === 'where-in-the-world' ? settings as GeoSettings | null : null);
  const phone = useMemo(() => playingRoom({ definition, nodeKey: 'a', stage, role: 'player', startedAt: Date.now() - Number(params.get('at') ?? 500), shape }), [definition, stage, shape, params]);
  if (!settings) return null;
  return <LookContext.Provider value={look}><main className={`room room-player q-phone kit-phone ${themeClass(theme)}`} style={{ ...themeStyle(theme), minHeight: '100dvh' }}>
    <PhoneInPlay key={shape ? 'shape' : ''} settings={settings} phone={phone} /></main></LookContext.Provider>;
}
