import { memo, useEffect, useMemo, useState, type ReactNode } from 'react';
import { mergePresentationTexts, parseMinigameSettings, shapePath, shapeTurn, type GeoSettings, type MinigameKey, type MinigameSettings, type RoomSnapshot } from '@party/contracts';
import { createLiveStrokes } from '../../drawing/live-strokes.js';
import { useLanguage } from '../../i18n/language.js';
import { useTexts } from '../../i18n/texts.js';
import { loadMapShapes } from '../../maps/load-shapes.js';
import { TogetherPreview } from '../../minigames/draw-together/preview.js';
import { sampleTogether } from '../../minigames/draw-together/sample-view.js';
import { MinigamePhoneHead } from '../../minigames/shared/frame/phone-frame.js';
import { MinigameStage, type MinigameLive } from '../../minigames/shared/minigame-stage.js';
import { buildLook, LookContext, themeClass, useThemeStyle } from '../../presentation/look.js';
import { SceneComposition } from '../../presentation/scene-composition.js';
import { PhoneControlsContext, previewControls, TeamMark } from '../../room-extras/phone-line.js';
import { ScreenFrame } from '../../room/host/screen-frame.js';
import { StageMedia } from '../../room/stage-media.js';
import { PhoneDevicePicker, PhoneFrame } from '../../ui/phone-devices.js';
import { besideOf } from '../../while-playing/rounds.js';
import { PlayScreen } from '../../while-playing/screen.js';
import { layerOf } from '../look/layer.js';
import { gameName } from '../../presentation/game-names.js';
import type { Definition, Stage } from '../model.js';
import { loopMs, playingRoom, samplePlace, sampleTaps } from './playing.js';
import '../../room/question-stage.css';
import './screens.css';

// The two real screens in the set-up window (canvas page 67): the room's own components with the sample players, in the
// middle of a round of this scene, in this game's style. Nothing on them can be tapped and nothing is sent.

type RoomStage = NonNullable<RoomSnapshot['view']['stage']>;
const none = () => undefined;
const LIVE = { connected: true, strokes: createLiveStrokes(), sendStroke: none, go: null, progress: null, sendTaps: none } as unknown as MinigameLive;

/** The outline Country shapes asks about, as the server draws it. */
export function useSampleShape(settings: GeoSettings | null): string | undefined {
  const [shape, setShape] = useState<string>(); const code = settings?.play === 'shape' ? samplePlace(settings).code || 'DEU' : null; const turn = settings?.rules?.turn === true;
  useEffect(() => {
    if (!code) return; let on = true;
    loadMapShapes().then(({ lo }) => { const outline = lo.shapes.find(entry => entry.code === code)?.outline; if (on && outline) setShape(shapePath(outline, turn ? shapeTurn('set-up') : 0)); }, none);
    return () => { on = false; };
  }, [code, turn]);
  return code ? shape : undefined;
}

/** Counts up when a game that runs by itself has to start over. */
function useLoop(every: number | null): number {
  const [round, setRound] = useState(0);
  useEffect(() => { if (every === null) return; const timer = setInterval(() => setRound(count => count + 1), Math.max(2000, every)); return () => clearInterval(timer); }, [every]);
  return round;
}

/** The live line of the sample room, as a phone or a screen gets it. */
const liveStage = (role: 'display' | 'player', state: RoomSnapshot, stage: RoomStage, left: number | null) => <MinigameStage framed state={state} stage={stage} offset={0} disabled={false} canPlay={role === 'player'} onResult={none}
  live={{ ...LIVE, progress: stage.minigame?.game === 'tap-race' ? { stageRunId: stage.id, counts: sampleTaps(state) } : null }} onPart={none} onMove={none} onUndercover={none} onTogether={none} remaining={left} />;

/** What a phone shows in the middle of a round: the line at the top and the game (its own class and style are around it). */
export function PhoneInPlay({ settings, phone }: { settings: MinigameSettings; phone: { state: RoomSnapshot; stage: RoomStage; left: number | null } | null }) {
  if (!phone) return <TogetherPreview settings={settings as MinigameSettings<'draw-together'>} moment="draw" screen={false} />;
  const team = phone.stage.teams?.teams.find(entry => entry.memberIds.includes(phone.state.selfPlayerId ?? ''));
  return <PhoneControlsContext.Provider value={previewControls(true)}>
    <MinigamePhoneHead stage={phone.stage} moment="play" remaining={phone.left} team={team ? { mark: <TeamMark team={team} />, sub: team.name, crown: false, color: team.color } : undefined} preview />
    <Stagelike stage={phone.stage}>
      {phone.stage.media && <SceneComposition media={<div><StageMedia media={phone.stage.media} role="player" displayConnected label={phone.stage.prompt} paused={false} control={null} report={none} answering /></div>}><h2>{phone.stage.prompt}</h2></SceneComposition>}
      <div className="answers-slot"><div>{liveStage('player', phone.state, phone.stage, phone.left)}</div></div>
    </Stagelike></PhoneControlsContext.Provider>;
}

function Stagelike({ stage, children }: { stage: RoomStage; children: ReactNode }) {
  return <div className="room-grid"><div className="room-main"><section className={`stage-card kind-${stage.kind}${stage.minigame?.graph ? ' round-graph' : stage.minigame?.dots ? ' round-dots' : ''}`}>{children}</section></div></div>;
}

export const SetUpScreens = memo(function SetUpScreens({ definition, nodeKey, index, stage: scene }: { definition: Definition; nodeKey: string; index: number; stage: Stage }) {
  const t = useTexts('minigame-set-up'); const fields = useTexts('editor-fields'); const language = useLanguage(); const game = scene['game'] as MinigameKey;
  const look = useMemo(() => { const own = layerOf(definition, { kind: 'game' }); const layer = layerOf(definition, { kind: 'scene', nodeKey, stageIndex: index }); return buildLook({ ...mergePresentationTexts(own, layer), themes: [own.theme, layer.theme] }, language); }, [definition, nodeKey, index, language]);
  const style = useThemeStyle(look.theme); const classes = themeClass(look.theme);
  const settings = useMemo(() => parseMinigameSettings(game, scene['settings']), [game, scene]);
  const shape = useSampleShape(game === 'where-in-the-world' ? settings as GeoSettings | null : null); const loop = useLoop(settings ? loopMs(game, settings) : null);
  // A change starts the round again at the same moment, so both screens always show it.
  const rooms = useMemo(() => {
    const startedAt = Date.now() - 500; const of = (role: 'display' | 'player') => playingRoom({ definition, nodeKey, stage: scene, role, startedAt, shape });
    return { screen: of('display'), phone: of('player') };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [definition, nodeKey, scene, shape, loop]);
  const together = useMemo(() => game === 'draw-together' && settings ? sampleTogether({ phase: 'draw', as: 'screen', turn: 0, settings: settings as MinigameSettings<'draw-together'> }) : null, [game, settings]);
  const key = JSON.stringify([game, scene['settings'], scene['play'], scene['decide'], Boolean(shape), loop]);
  if (!settings || (!together && (!rooms.screen || !rooms.phone))) return <div className="setup-screens is-empty"><p role="status">{t('noScreens')}</p></div>;
  const screen = together ? { state: together.state, stage: together.stage, left: (settings as MinigameSettings<'draw-together'>).drawSeconds * 600 } : rooms.screen!; const { phone } = rooms;
  return <div className="setup-screens">
    <div className="setup-screens-model"><PhoneDevicePicker label={fields('phoneModel')} /></div>
    <div className="setup-screens-pair" role="group" aria-label={t('screens', { game: gameName(game) })}>
      <LookContext.Provider value={look}>
        <figure className="setup-tv" inert><figcaption className="visually-hidden">{fields('sharedScreen')}</figcaption>
          <ScreenFrame className={`room room-display q-screen res-on play-on beside-${besideOf(screen.stage)} ${classes}`} style={style}>
            <Stagelike key={key} stage={screen.stage}>
              <SceneComposition media={screen.stage.media ? <div><StageMedia media={screen.stage.media} role="display" displayConnected label={screen.stage.prompt} paused={false} control={null} report={none} answering /></div> : null}><h2>{screen.stage.prompt}</h2></SceneComposition>
              <div className="answers-slot"><div className="results-slot"><PlayScreen state={screen.state} stage={screen.stage} offset={0} remaining={screen.left} live={together ? null : liveStage('display', screen.state, screen.stage, screen.left)} taps={sampleTaps(screen.state)} /></div></div>
            </Stagelike></ScreenFrame></figure>
        <div className="setup-phone preview" inert><PhoneFrame caption={fields('phone')} pickerLabel={fields('phoneModel')} picker={false}>
          <div className={`phone-screen room room-player q-phone kit-phone ${classes}`} style={style}>
            <PhoneInPlay key={key} settings={settings} phone={together ? null : phone} />
          </div></PhoneFrame></div>
      </LookContext.Provider></div>
  </div>;
});
