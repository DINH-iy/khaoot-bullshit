import type { ScenePhone, SceneTextStyle, SessionView } from '@party/contracts';
import { withoutMarks } from './scene-text.js';

type Stage = NonNullable<SessionView['stage']>;

/** The style of a phone's own title or text: the scene's, without marks when the words are its own, in the phone's size and colour. */
export function phoneTextStyle(style: SceneTextStyle | undefined, phone: ScenePhone | undefined, ownWords: boolean): SceneTextStyle | undefined {
  if (!phone) return style;
  const base = ownWords ? withoutMarks(style) : style;
  if (phone.scale === undefined && phone.color === undefined) return base;
  return { ...base, ...(phone.scale !== undefined ? { scale: phone.scale } : {}), ...(phone.color ? { color: phone.color } : {}) };
}

/**
 * A scene as a player's phone shows it (owner, 14 Dec 2026): the phone's own title in place of the question (or a
 * slide's title), in the phone's size and colour. The phone's line of text and its question setting are read from
 * `stage.phone` where the phone draws them.
 */
export function withPhoneLook(stage: Stage): Stage {
  const phone = stage.phone;
  if (!phone || (!phone.title && phone.scale === undefined && !phone.color)) return stage;
  if (stage.info) return { ...stage, info: { ...stage.info, title: phone.title ?? stage.info.title }, titleStyle: phoneTextStyle(stage.titleStyle, phone, Boolean(phone.title)) };
  return { ...stage, prompt: phone.title ?? stage.prompt, promptStyle: phoneTextStyle(stage.promptStyle, phone, Boolean(phone.title)) };
}
