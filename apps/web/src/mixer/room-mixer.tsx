import { useState } from 'react';
import type { RoomSnapshot, SceneMusic } from '@party/contracts';
import { useTexts } from '../i18n/texts.js';
import { roomApi } from '../room/api.js';
import { RoundSoundControls } from '../room-extras/audio-controls.js';
import { Mixer } from './mixer.js';
import { mixerEntrance } from '../room/round-entrance-audio.js';
import { gameMomentCues, sceneMoments, sceneMusicFromPublic } from './mixer-model.js';

/**
 * The host's mixer for the scene on screen (owner, 14 Dec 2026): everything may change, for this scene in this room only;
 * the room keeps it (the saved game is unchanged). Reset gives the scene the game's own mix again.
 */
export function RoomMixer({ state, onClose }: { state: RoomSnapshot; onClose: () => void; onError?: (message: string) => void }) {
  const t = useTexts('mixer');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const stage = state.view.stage;
  const playback = state.view.music;
  if (!stage || !playback) return null;
  const titles = new Map<string, string>();
  for (const song of [...playback.playlist, ...(playback.scene.track ? [playback.scene.track] : []), ...(playback.scene.sequence ?? []), ...(playback.scene.sounds ?? []).flatMap(track => track.clips)]) titles.set(song.id, song.title);
  const save = async (music: SceneMusic | null) => {
    setBusy(true); setError(undefined);
    try { await roomApi(`/api/rooms/${state.view.sessionId}/settings`, { sceneMix: { stageRunId: stage.id, music } }); onClose(); }
    catch { setError(t('saveFailed')); }
    finally { setBusy(false); }
  };
  const timer = stage.timerMs === undefined || stage.timerMs === null ? null : stage.timerMs / 1000;
  return <Mixer key={stage.id} sub={t('subRoom', { scene: stage.prompt || t('title') })} music={sceneMusicFromPublic(playback.scene)}
    playlist={playback.playlist.map(song => ({ id: song.id, url: song.url, title: song.title }))} name={id => titles.get(id) ?? id}
    moments={sceneMoments(stage.countdownUntil ? state.settings.getReadySeconds ?? 3 : 0, timer)}
    gameCues={state.settings.eventSounds === false ? { open: 'off', tick: 'off', end: 'off', reveal: 'off' } : gameMomentCues(state.settings.eventCues, state.settings.revealSound)}
    footNote={t('roomNote')} footNoteShort={t('roomNoteShort')} apply="apply" busy={busy} error={error}
    onApply={music => void save(music)} onReset={() => { if (playback.scene.roomMix) void save(null); }} onClose={onClose}
    entrance={state.settings.eventSounds === false ? undefined : mixerEntrance(stage)} wheel={Boolean(state.view.wheel.ready || state.view.wheel.spin)}
    sounds={(cues, change) => <RoundSoundControls variant="mixer" inherit value={cues} disabled={busy} onChange={change} />} />;
}
