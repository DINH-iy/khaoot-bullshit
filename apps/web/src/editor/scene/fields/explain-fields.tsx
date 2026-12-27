import { useState } from 'react';
import { howToPlayKey, isMinigameKey, pointsAtStake, sceneMediaUrl, TEXT_DEFAULTS, type SceneMedia } from '@party/contracts';
import { translate, useTexts, type TextKeyOf } from '../../../i18n/texts.js';
import { marked } from '../../../i18n/rich.js';
import { Icon } from '../../controls/icons.js';
const t = (key: TextKeyOf<'editor-fields'>, values?: Record<string, string | number>) => translate('editor-fields', key, values);
import type { Definition, Stage } from '../../model.js';
import { Field, SwitchLine, TextBox } from '../settings/atoms.js';
import { MediaLibraryDialog } from './media-field.js';

type Intro = { text?: string; points?: boolean; picture?: SceneMedia; screenOnly?: boolean; wait?: true };

/**
 * How it works, before a round: everyone sees it before the round starts, players tap “Got it”, and the host starts the
 * round (or it starts by itself once everybody has). It can show a text, the points at stake (worked out from the scene's
 * scoring, so it follows changes to the points) and a picture; or only on the shared screen, with phones waiting. A
 * minigame may leave the text empty: then it shows the game's standard “how to play” (Look & feel → Texts → Minigames).
 */
export function ExplainFields({ definition, stage, onChange, readOnly = false }: { definition: Definition; stage: Stage; onChange: (next: Stage, field: string) => void; readOnly?: boolean }) {
  const s = useTexts('scene-steps'); const intro = (stage['explain'] ?? {}) as Intro;
  const [choosing, setChoosing] = useState(false);
  const game = stage.kind === 'minigame' && typeof stage['game'] === 'string' && isMinigameKey(stage['game']) ? stage['game'] : null;
  const texts = (definition['presentation'] as { texts?: Record<string, string> } | undefined)?.texts ?? {};
  const standard = game ? texts[howToPlayKey(game)] ?? TEXT_DEFAULTS[howToPlayKey(game)] : null;
  const stake = pointsAtStake(stage);
  const set = (change: { [K in keyof Intro]?: Intro[K] | undefined }, field: string) => {
    const next: Record<string, unknown> = { ...intro, ...change };
    for (const key of Object.keys(next)) if (next[key] === undefined || next[key] === false || next[key] === '') delete next[key];
    onChange({ ...stage, explain: next }, field);
  };
  const empty = !game && !intro.text?.trim() && !intro.picture && !(intro.points && stake);
  return <>
    <Field label={t('explanation')}><TextBox tall placeholders value={intro.text ?? ''} max={1000} placeholder={standard ?? t('explainPlaceholder')} readOnly={readOnly} onChange={text => set({ text }, 'explain-text')} /></Field>
    {empty && <p className="calm-problem"><Icon name="triangle-alert" size={16} /><span>{t('writeIt')}</span></p>}
    <Field group label={t('introPicture')}>{intro.picture ? <><div className="calm-picture"><img src={sceneMediaUrl(intro.picture.id)} alt="" /></div>
      {!readOnly && <div className="calm-picture-tools"><button type="button" className="ui-press" aria-haspopup="dialog" onClick={() => setChoosing(true)}>{t('changePicture')}</button>
        <button type="button" className="is-danger ui-press" aria-label={t('removePicture')} onClick={() => set({ picture: undefined }, 'explain-picture')}><Icon name="trash-2" size={17} />{translate('scene-calm', 'delete')}</button></div>}</>
      : <button type="button" className="calm-add ui-press" aria-haspopup="dialog" aria-label={t('addPicture')} title={t('addPicture')} disabled={readOnly} onClick={() => setChoosing(true)}><Icon name="image" size={18} /></button>}</Field>
    <SwitchLine label={t('showPoints')} hint={stake ? undefined : t('noStake')} on={Boolean(intro.points)} readOnly={readOnly || (!stake && !intro.points)} onChange={on => set({ points: on }, 'explain-points')} />
    <SwitchLine label={s('wait')} hint={s('waitHint')} on={Boolean(intro.wait)} readOnly={readOnly} onChange={on => set({ wait: on ? true : undefined }, 'step-explain-wait')} />
    <SwitchLine label={t('screenOnly')} on={Boolean(intro.screenOnly)} readOnly={readOnly} onChange={on => set({ screenOnly: on }, 'explain-screen')} />
    <p className="calm-note">{marked(t(intro.screenOnly ? 'screenOnlyHint' : 'explainHint'))}{game ? t('explainGame') : ''}</p>
    {choosing && <MediaLibraryDialog current={intro.picture?.id} only="image" title={t('introPicture')} onPick={item => { set({ picture: { id: item.id, kind: 'image' } }, 'explain-picture'); setChoosing(false); }} onClose={() => setChoosing(false)} />}
  </>;
}
