import { useEffect, useMemo, useRef, type KeyboardEvent, type ReactNode } from 'react';
import type { DefinitionIssue } from '@party/contracts';
import { translate, useTexts } from '../../../i18n/texts.js';
import { Icon } from '../../controls/icons.js';
import type { SettingContext, SettingView } from './context.js';
import { KIND_ICON, kindName } from './kinds.js';
import { SceneLibrary } from './more.js';
import { SceneActions, type SceneAction } from './scene-actions.js';
import { sceneSettings, settingOfIssue } from './views.js';
import './calm.css';

/** Which screen of the panel is open: the scene itself, everything behind More, or one setting (reached from either). */
export interface CalmPage { key: string; fromMore?: boolean | undefined }
export const MORE = 'more';

/**
 * A scene's settings (canvas page 73): what matters most open on top, a line with its value for the rest, and More for what
 * is seldom changed. A line opens its setting in the same panel, with a way back.
 */
export function CalmPanel({ context, page, setPage, problems, general, actions, disabled, note }: {
  context: SettingContext; page: CalmPage | null; setPage: (page: CalmPage | null) => void;
  /** The problems of this part of the scene. */ problems: readonly DefinitionIssue[]; /** Problems that belong to no setting. */ general: (problems: readonly DefinitionIssue[]) => ReactNode;
  actions: Partial<Record<SceneAction, () => void>>; disabled?: Partial<Record<SceneAction, boolean>>; /** One line under the head, such as that the game starts here. */ note?: ReactNode;
}) {
  const t = useTexts('scene-calm'); const panel = useRef<HTMLDivElement>(null); const { kind, readOnly } = context;
  const settings = sceneSettings(context); const all = [...settings.top, ...settings.lines, ...settings.more];
  const about = useMemo(() => { const found = new Map<string, string[]>(); const rest: DefinitionIssue[] = []; for (const issue of problems) { const key = settingOfIssue(issue, kind); if (key) found.set(key, [...found.get(key) ?? [], issue.message]); else rest.push(issue); } return { found, rest }; }, [problems, kind]);
  // A setting this scene does not have now: its problem and its page go to the scene itself.
  const here = new Set(all.map(view => view.key)); const lost = problems.filter(issue => { const key = settingOfIssue(issue, kind); return key && !here.has(key); });
  const open = page && page.key !== MORE ? all.find(view => view.key === page.key) : undefined; const screen = open ? 'setting' : page?.key === MORE ? 'more' : 'scene';
  // The focus follows: into a setting on its way back, and out of it on the line it came from.
  const shown = open?.key ?? screen; const last = useRef(shown);
  useEffect(() => { if (last.current === shown) return; const from = last.current; last.current = shown; const root = panel.current; if (!root || !root.contains(document.activeElement) && document.activeElement !== document.body) return;
    (root.querySelector<HTMLElement>(screen === 'scene' ? `[data-setting="${CSS.escape(from)}"]` : '.calm-back') ?? root.querySelector<HTMLElement>('.calm-more'))?.focus({ preventScroll: screen !== 'scene' }); }, [shown, screen]);
  const back = () => setPage(open && page?.fromMore ? { key: MORE } : null);
  const keys = (event: KeyboardEvent) => { if (event.key !== 'Escape' || event.defaultPrevented || screen === 'scene' || (event.target as HTMLElement).closest('dialog, [role=dialog], [role=listbox]')) return; event.preventDefault(); back(); };
  const wrong = (view: SettingView) => about.found.has(view.key) || Boolean(view.missing);
  const message = (key: string) => about.found.get(key)?.map((text, at) => <p key={at} className="calm-problem" role="alert"><Icon name="triangle-alert" size={16} /><span>{text}</span></p>);
  const line = (view: SettingView, fromMore = false) => <button key={view.key} type="button" className="calm-line ui-press" data-setting={view.key} data-own={(fromMore && view.own) || undefined} onClick={() => view.run ? view.run() : setPage({ key: view.key, fromMore })}>
    <Icon name={view.icon} size={18} /><span className="calm-line-name">{view.name}</span>{fromMore && view.own && <span className="calm-own" role="img" aria-label={t('changed')} />}<span className="calm-line-value">{view.value}</span>
    {wrong(view) && <Icon name="triangle-alert" size={16} className="calm-wrong" label={t('hasProblem')} />}{!view.run && <Icon name="chevron-right" size={15} />}</button>;
  // Everything can be read without the right to change it; only the fields themselves are closed.
  const body = (view: SettingView, key = view.key) => <fieldset key={key} className="calm-body" disabled={readOnly} data-setting={view.key}>{view.card ?? view.body}{message(view.key)}</fieldset>;
  const moreWrong = settings.more.some(wrong); const moreOwn = settings.more.some(view => view.own);
  return <div ref={panel} className="calm calm-panel" onKeyDown={keys} data-screen={screen}>
    {screen === 'scene' ? <header className="calm-head"><span className="calm-kind" aria-hidden="true"><Icon name={KIND_ICON[kind]} size={19} /></span><h2 id="scene-props-heading">{kindName(kind)}</h2>
      {context.phone && context.tryIt && <button type="button" className="calm-back calm-try ui-press" aria-label={translate('editor-bar', 'tryIt')} title={translate('editor-bar', 'tryIt')} onClick={context.tryIt}><Icon name="play" size={18} /></button>}
      <button type="button" className="calm-more ui-press" data-setting={MORE} onClick={() => setPage({ key: MORE })}><Icon name="sliders-horizontal" size={17} />{t('more')}{moreWrong ? <Icon name="triangle-alert" size={14} className="calm-wrong" label={t('hasProblem')} /> : moreOwn && <span className="calm-own" role="img" aria-label={t('changed')} />}</button></header>
      : <header className="calm-head is-page"><button type="button" className="calm-back ui-press" aria-label={t('back')} title={t('back')} onClick={back}><Icon name="chevron-left" size={18} /></button><h2 id="scene-props-heading">{open?.name ?? t('more')}</h2></header>}
    <div key={shown} className="calm-screen">
      {screen === 'scene' && <>{note}{(about.rest.length > 0 || lost.length > 0) && general([...about.rest, ...lost])}{settings.top.map(view => body(view))}
        {settings.lines.length > 0 && <div className="calm-list">{settings.lines.map(view => line(view))}</div>}</>}
      {screen === 'more' && <><div className="calm-list">{settings.more.map(view => line(view, true))}</div>{Object.keys(actions).length > 0 && <SceneActions run={actions} disabled={disabled} />}</>}
      {open && <fieldset className="calm-body" disabled={readOnly} data-setting={open.key}>{message(open.key)}{open.body}</fieldset>}
    </div>
    <SceneLibrary context={context} />
  </div>;
}
