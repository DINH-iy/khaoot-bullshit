import { useMemo } from 'react';
import { mergePresentationTexts, type RoomSnapshot } from '@party/contracts';
import { useLanguage } from '../../i18n/language.js';
import { translate } from '../../i18n/texts.js';
import { buildLook, LookContext, themeClass, useThemeStyle } from '../../presentation/look.js';
import { sample } from '../../results/samples/minigames.js';
import { FinaleShow } from '../../room-extras/show-extras.js';
import { ScreenFrame } from '../../room/host/screen-frame.js';
import { PhoneFrame } from '../../ui/phone-devices.js';
import { layerOf } from '../look/layer.js';
import type { Definition } from '../model.js';
import { StepWords } from '../scene/steps/step-words.js';
import type { Award, EndScreenEdits } from './edits.js';

type Slide = NonNullable<RoomSnapshot['view']['awards']>[number];
/** Made-up points of the four players, and who wins which award with what (as the server words them). */
const POINTS = [32, 27, 21, 14];
const WON: Record<Award['rule'], [who: number, value: string]> = { winner: [0, '32 points'], teamWinner: [0, '53 points'], mostCorrect: [0, '9 correct answers'], mostWrong: [3, '6 wrong answers'], fastest: [1, '2.4 s on average'], slowest: [2, '8.1 s on average'],
  mostVotes: [1, '7 votes'], minigameChamp: [2, '3 minigames won'], luckiest: [1, '12 points'], mostReactions: [3, '24 reactions'], scene: [1, '10 points'], fewest: [3, '14 points'] };

/** The end of the game in a made-up room of four, with this game's awards. `at`: the award on the shared screen. */
export function sampleEnd(definition: Definition, edits: Pick<EndScreenEdits, 'awards' | 'finale'>, at: number, role: 'display' | 'player'): RoomSnapshot {
  const { state } = sample('clock', 4); const ids = state.players.map(player => player.id); const { finale } = edits;
  const slides: Slide[] = edits.awards.map(award => { const [who, value] = WON[award.rule];
    return { stat: award.rule, ...(award.title ? { title: award.title } : {}), value, playerIds: award.rule === 'teamWinner' ? [ids[0]!, ids[2]!] : [ids[who]!], ...(award.rule === 'teamWinner' ? { team: { name: 'Jets', color: '#D64550' } } : {}) } as Slide; });
  return { ...state, role, ...(role === 'player' ? { selfPlayerId: ids[1] } : {}), settings: { ...state.settings, awardAuto: false, awardStep: { at, since: null } },
    view: { ...state.view, status: 'FINISHED', title: definition.title, stage: null, awards: slides, standings: ids.map((playerId, index) => ({ playerId, amountMilli: String(POINTS[index]! * 1000) })), teamStandings: [],
      finaleLook: { ...(finale?.title ? { title: finale.title } : {}), ...(finale?.confetti === false ? { confetti: false } : {}), ...(finale?.picture ? { picture: finale.picture } : {}) } } } as unknown as RoomSnapshot;
}

/** The end screen in the Scene editor, drawn by the room's own screen; its title is typed in place. */
export function EndScreenPreview({ definition, edits, at, device, readOnly }: { definition: Definition; edits: EndScreenEdits; at: number; device: 'sharedScreen' | 'phone'; readOnly: boolean }) {
  const language = useLanguage(); const game = layerOf(definition, { kind: 'game' });
  const look = buildLook({ ...mergePresentationTexts(game, {}), themes: [game.theme] }, language); const style = useThemeStyle(look.theme); const classes = themeClass(look.theme);
  const state = useMemo(() => sampleEnd(definition, edits, at, device === 'phone' ? 'player' : 'display'), [definition, at, device]); // eslint-disable-line react-hooks/exhaustive-deps -- the edits are read from the definition
  const title = readOnly ? undefined : (shown: string) => <StepWords shown={shown} own={edits.finale?.title} label={translate('end-screen', 'title')} max={80} readOnly={false} onChange={value => edits.setLook({ title: value })} />;
  return <LookContext.Provider value={look}><div className="preview end-preview">
    {device === 'phone' ? <PhoneFrame caption={translate('editor-fields', 'phone')} pickerLabel={translate('editor-fields', 'phoneModel')} picker={false}>
      <div className={`phone-screen room room-player f-phone ${classes}`} style={style} inert><div className="room-grid"><div className="room-main"><div><FinaleShow state={state} /></div></div></div></div></PhoneFrame>
      : <ScreenFrame className={`room room-display f-screen ${classes}`} style={style}><div className="room-grid"><div className="room-main"><div><FinaleShow state={state} editTitle={title} /></div></div></div></ScreenFrame>}
  </div></LookContext.Provider>;
}
