import { SHARE_TEXTS } from '../editor/shell/share.text.js';
import { useEffect, useRef, useState } from 'react';
import { DraftSchema, GameActivitySchema, type DefinitionIssue, type GameActivity, type GameEditor, type HostMenu } from '@party/contracts';
import { newId, roomApi } from '../room/api.js';
import { useLanguage } from '../i18n/language.js';
import { defineTexts, translate, useTexts } from '../i18n/texts.js';
import { HOSTING_TEXTS } from './hosting.text.js';
import { HostDialog } from './host-dialog.js';
import { ImportGame } from './import-game.js';
import { FullGuide } from './full-guide.js';
import { forgetEditedGame } from '../owner/last-game.js';
import { Icon, type IconName } from '../presentation/icons.js';
import { AvatarStack } from '../ui/avatar-stack.js';
import { Dialog } from '../ui/dialog.js';
import { coverBackground, madeBy } from './host-games.js';

// The page's own words (boards HostGames, HostPhoneGames). English only for now (OPEN_POINTS.md, language pass).
const GAMES_EN = {
  find: 'Find a game', game: 'Game', status: 'Status', edited: 'Last edited', editingNow: 'Editing now', actions: 'Actions', none: 'No game is called “{query}”.',
  foot: 'Removing a game hides it from this list. Rooms already playing it keep working.', subtitle: 'Make, change and rehearse games. Publish one to host it.',
  tabsLabel: 'Show', tabMine: 'Your games · {count}', tabShared: 'Shared with you · {count}', tabBuiltIn: 'Built-in · {count}', tabMineShort: 'Yours · {count}', tabSharedShort: 'Shared · {count}', tabBuiltInShort: 'Built-in',
  noShared: 'No one has shared a game with you yet.', today: 'Today, {time}', yesterday: 'Yesterday', fixInEditor: 'Fix in editor', gameSettings: 'Game settings:',
  more: 'More for {title}', moreTitle: 'Copy, share, remove', share: 'Share & invite…', makeCopy: 'Make a copy', removeGame: 'Remove…', removeAsk: 'Remove “{title}”?',
  mainOff: '{action} {title} (fix the problems first)', original: 'Original', yourVersion: 'Your version', yourVersionDraft: 'Your version · not published',
  editingLabel: 'Editing now: {names}', builtInMeta: 'Built-in game', versionMeta: 'Your version of a built-in game', rounds: '{count} rounds', roundOne: '1 round', sharedBy: 'shared with you',
} as const;
const GAMES_TEXTS = defineTexts('host-games-table', GAMES_EN, { nl: GAMES_EN, de: GAMES_EN, ro: GAMES_EN });
const failures = { REVISION_CONFLICT: 'changedElsewhere', INVALID_DEFINITION: 'stillProblems', NOT_FOUND: 'publishFirst' } as const;
const explain = (cause: unknown) => translate(HOSTING_TEXTS, failures[(cause instanceof Error ? cause.message : '') as keyof typeof failures] ?? 'didNotWork');
type Game = HostMenu['myGames'][number];
type BuiltIn = HostMenu['games'][number];
type Tab = 'mine' | 'shared' | 'builtIn';

function useGameActivity(enabled: boolean) {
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
function useShortDate() {
  const language = useLanguage(); const g = useTexts(GAMES_TEXTS);
  return (iso: string) => {
    const date = new Date(iso); const now = new Date();
    const day = (value: Date) => new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
    const days = Math.round((day(now) - day(date)) / 86_400_000);
    if (days === 0) return g('today', { time: new Intl.DateTimeFormat(language, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(date) });
    if (days === 1) return g('yesterday');
    return new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short', ...(date.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }) }).format(date);
  };
}

/** The ••• of a row: a small menu that grows from its button; closes on Escape, a click outside or a pick. */
function RowMenu({ label, items }: { label: string; items: ({ label: string; icon: IconName; run: () => void; danger?: boolean; disabled?: boolean } | false | null | undefined)[] }) {
  const g = useTexts(GAMES_TEXTS);
  const [open, setOpen] = useState(false); const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!box.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); box.current?.querySelector('button')?.focus(); } };
    document.addEventListener('pointerdown', outside, true); document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside, true); document.removeEventListener('keydown', escape); };
  }, [open]);
  const shown = items.filter(item => item !== false && item !== null && item !== undefined);
  if (!shown.length) return <span className="games-more-space" aria-hidden="true" />;
  return <span className="games-more" ref={box}>
    <button type="button" className="games-more-button ui-press" aria-haspopup="menu" aria-expanded={open} aria-label={label} title={g('moreTitle')} onClick={() => setOpen(!open)}><Icon name="ellipsis" size={16} /></button>
    {open && <span className="games-menu ui-pop-in" role="menu" aria-label={label}>{shown.map(item =>
      <button key={item.label} type="button" role="menuitem" className={item.danger ? 'danger' : undefined} disabled={item.disabled} onClick={() => { setOpen(false); item.run(); }}><Icon name={item.icon} size={15} />{item.label}</button>)}</span>}
  </span>;
}

type Row = {
  id: string; title: string; meta: string; cover: string; status: { label: string; tone: 'draft' | 'ok' | 'none' };
  problems?: { count: number; open: boolean; toggle: () => void; list?: DefinitionIssue[] | undefined; gameId: string } | undefined;
  edited?: string | undefined; editedAt?: string | undefined; editedBy?: string | undefined; editors?: string[] | undefined;
  edit?: { label: string; href?: string; run?: () => void; aria: string } | undefined;
  main?: { label: string; aria: string; tone: 'ink' | 'accent' | 'off'; run: () => void } | undefined;
  menu: Parameters<typeof RowMenu>[0]['items'];
};

/**
 * Your games (boards HostGames, HostPhoneGames): Your games · Shared with you · Built-in as tabs, then one row per game with its cover,
 * status and problems (a chip that opens them, each with Fix in editor →), when it was last edited and who is editing it now, Edit and
 * one main action; the rest behind •••. openRoom is null for editors: they publish and rehearse, but only the owner opens real rooms.
 */
export function MyGames({ menu, reload, openRoom, onOpenBuiltIn, onEditBuiltIn, onRestoreBuiltIn }: {
  menu: HostMenu; reload: () => void; openRoom: ((gameId: string) => void) | null;
  onOpenBuiltIn?: ((key: string) => void) | null | undefined; onEditBuiltIn?: ((key: string) => void) | undefined; onRestoreBuiltIn?: ((key: string) => void) | undefined;
}) {
  const [title, setTitle] = useState(''); const [startFrom, setStartFrom] = useState('');
  const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const t = useTexts(HOSTING_TEXTS); const s = useTexts(SHARE_TEXTS); const g = useTexts(GAMES_TEXTS);
  const activity = useGameActivity(menu.myGames.length > 0);
  const shortDate = useShortDate();
  const editorName = (editor: GameEditor) => editor.kind === 'owner' ? t('ownerEditor') : editor.name;
  const [problems, setProblems] = useState<Record<string, DefinitionIssue[] | 'loading'>>({});
  const [removing, setRemoving] = useState<Game | null>(null); const [restoring, setRestoring] = useState<BuiltIn | null>(null);
  // Making a game and importing one open in a dialog, so the list stays the page.
  const [dialog, setDialog] = useState<'new' | 'import' | null>(null); const [guiding, setGuiding] = useState(false);
  const [query, setQuery] = useState('');
  // What each person may do follows their role (and the game's role for them); the server checks it again.
  const make = menu.role === 'owner' || Boolean(menu.permissions?.includes('games.make'));
  // N opens New game (the board's kbd chip), unless typing.
  useEffect(() => {
    if (!make) return;
    const key = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'n' || event.metaKey || event.ctrlKey || event.altKey || (event.target as HTMLElement | null)?.closest('input, textarea, select, [contenteditable], dialog')) return;
      event.preventDefault(); setDialog('new');
    };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, [make]);
  const run = (work: Promise<unknown>) => { setBusy(true); setError(''); void work.then(reload).catch(cause => { setError(explain(cause)); reload(); }).finally(() => setBusy(false)); };
  const toggleProblems = (gameId: string) => {
    if (problems[gameId]) { setProblems(({ [gameId]: _hidden, ...rest }) => rest); return; }
    setProblems(current => ({ ...current, [gameId]: 'loading' }));
    void roomApi(`/api/host/games/${gameId}`).then(data => setProblems(current => ({ ...current, [gameId]: DraftSchema.parse(data).issues })))
      .catch(cause => { setProblems(({ [gameId]: _hidden, ...rest }) => rest); setError(explain(cause)); });
  };
  const copyGame = (gameId: string, gameTitle: string) => run(roomApi('/api/host/games', { gameId: newId(), title: t('copyTitle', { title: gameTitle }).slice(0, 160), startFrom: null, copyOf: gameId }));
  const copyBuiltIn = (key: string, gameTitle: string) => run(roomApi('/api/host/games', { gameId: newId(), title: t('copyTitle', { title: gameTitle }).slice(0, 160), startFrom: key, copyOf: null }));

  // Yours: made by you (or, for the owner, before authors were kept); Shared: someone else's game you may open.
  const isShared = (game: Game) => Boolean(game.shared) || Boolean(game.author && !game.author.you);
  const mine = menu.myGames.filter(game => !isShared(game)); const shared = menu.myGames.filter(isShared);
  const [tab, setTab] = useState<Tab>('mine');
  const needle = query.trim().toLocaleLowerCase();
  const fits = (gameTitle: string) => !needle || gameTitle.toLocaleLowerCase().includes(needle);

  const gameRow = (game: Game): Row => {
    const status = activity.get(game.gameId);
    const latest = status && status.updatedAt >= game.updatedAt ? status : game;
    const can = game.can ?? [];
    const published = game.published; const issues = game.issueCount;
    const statusLabel = published ? `${t('publishedV', { number: published.number })}${published.matchesDraft ? '' : t('newerDraft')}` : issues ? t('notPublished') : t('readyToPublish');
    const tone = published ? (published.matchesDraft ? 'ok' : 'draft') : issues ? 'none' : 'ok';
    const needsPublish = !published?.matchesDraft && can.includes('game.publish');
    const main: Row['main'] = needsPublish
      ? issues ? { label: t('publish'), aria: g('mainOff', { action: t('publish'), title: game.title }), tone: 'off', run: () => toggleProblems(game.gameId) }
        : { label: t('publish'), aria: t('publishLabel', { title: game.title }), tone: 'ink', run: () => run(roomApi(`/api/host/games/${game.gameId}/publish`, { expectedRevision: game.revision })) }
      : published && openRoom ? { label: t('openRoom'), aria: t('openRoomLabel', { title: game.title }), tone: 'accent', run: () => openRoom(game.gameId) } : undefined;
    // Who made it, always (by you, by Sam, by the owner), then the rounds and whether it was shared with you.
    const author = madeBy(game, menu.role === 'owner', s);
    const meta = [author, game.card ? g(game.card.stageCount === 1 ? 'roundOne' : 'rounds', { count: game.card.stageCount }) : '', game.shared ? g('sharedBy') : ''].filter(Boolean).join(' · ');
    const list = problems[game.gameId];
    return {
      id: game.gameId, title: game.title, meta, cover: coverBackground(game.card?.colors), status: { label: statusLabel, tone },
      problems: issues ? { count: issues, open: Boolean(list), toggle: () => toggleProblems(game.gameId), list: list === 'loading' ? undefined : list, gameId: game.gameId } : undefined,
      edited: shortDate(latest.updatedAt), editedAt: latest.updatedAt, editedBy: latest.lastEditor ? s('byAuthor', { name: editorName(latest.lastEditor) }) : undefined, editors: (status?.openEditors ?? []).map(editorName),
      // A viewer opens it too: the editor shows it as View only.
      edit: can.includes('game.edit') || can.includes('game.view') || !game.can ? { label: t('edit'), href: `/?edit=${game.gameId}`, aria: t('editLabel', { title: game.title }) } : undefined,
      main,
      menu: [
        published && openRoom && main?.tone !== 'accent' && { label: t('openRoom'), icon: 'play', run: () => openRoom(game.gameId), disabled: busy },
        make && can.includes('game.copy') && { label: g('makeCopy'), icon: 'copy', run: () => copyGame(game.gameId, game.title), disabled: busy },
        can.includes('game.edit') && { label: g('share'), icon: 'user-plus', run: () => location.assign(`/?edit=${game.gameId}&panel=invite`) },
        // Its maker or the owner removes a game; someone it was shared with only when their role for it may.
        can.includes('game.remove') && { label: g('removeGame'), icon: 'trash-2', danger: true, run: () => setRemoving(game) },
      ],
    };
  };
  const builtInRow = (game: BuiltIn): Row => {
    const custom = game.custom;
    const owner = Boolean(onEditBuiltIn);
    return {
      id: `builtin:${game.key}`, title: game.title, cover: coverBackground(game.colors),
      meta: [custom ? g('versionMeta') : g('builtInMeta'), t(game.branches ? 'cardRoundsUpTo' : game.stageCount === 1 ? 'cardRoundOne' : 'cardRounds', { count: game.stageCount, minutes: game.minutes })].join(' · '),
      status: custom ? { label: custom.inUse ? g('yourVersion') : g('yourVersionDraft'), tone: custom.inUse ? 'ok' : 'draft' } : { label: g('original'), tone: 'none' },
      edit: owner ? { label: t(custom ? 'editYourVersion' : 'makeOwnVersion'), run: () => onEditBuiltIn!(game.key), aria: `${t(custom ? 'editYourVersion' : 'makeOwnVersion')}: ${game.title}` } : undefined,
      main: onOpenBuiltIn ? { label: t('openRoom'), aria: t('openRoomLabel', { title: game.title }), tone: 'accent', run: () => onOpenBuiltIn(game.key) }
        : make ? { label: g('makeCopy'), aria: `${g('makeCopy')}: ${game.title}`, tone: 'ink', run: () => copyBuiltIn(game.key, game.title) } : undefined,
      menu: [
        onOpenBuiltIn && make && { label: g('makeCopy'), icon: 'copy', run: () => copyBuiltIn(game.key, game.title), disabled: busy },
        custom && onRestoreBuiltIn && { label: t('restoreOriginal'), icon: 'rotate-ccw', danger: true, run: () => setRestoring(game) },
      ],
    };
  };
  const rows = tab === 'builtIn' ? menu.games.filter(game => fits(game.title)).map(builtInRow) : (tab === 'mine' ? mine : shared).filter(game => fits(game.title)).map(gameRow);
  const empty = tab === 'mine' ? mine.length === 0 : tab === 'shared' ? shared.length === 0 : menu.games.length === 0;
  const tabs: { value: Tab; label: string; short: string }[] = [
    { value: 'mine', label: g('tabMine', { count: mine.length }), short: g('tabMineShort', { count: mine.length }) },
    { value: 'shared', label: g('tabShared', { count: shared.length }), short: g('tabSharedShort', { count: shared.length }) },
    { value: 'builtIn', label: g('tabBuiltIn', { count: menu.games.length }), short: g('tabBuiltInShort') },
  ];

  // Visible labels stay short; the accessible names say which game (and start with the visible label).
  return <section id="my-games" className={`games-page${menu.myGames.length + menu.games.length > 12 ? '' : ' few'}`} aria-labelledby="my-games-heading">
    <div className="games-head">
      <span className="games-title"><h1 id="my-games-heading">{t('yourGames')}</h1><span>{g('subtitle')}</span></span>
      {make && <span className="games-tools">
        <button type="button" className="games-import ui-press" onClick={() => setDialog('import')}><Icon name="download" size={15} />{t('importOpen')}</button>
        <button type="button" className="games-new ui-press" onClick={() => setDialog('new')}><Icon name="plus" size={15} />{t('newGame')}<kbd aria-hidden="true">N</kbd></button>
      </span>}
    </div>
    <div className="games-bar">
      <div className="games-tabs" role="radiogroup" aria-label={g('tabsLabel')}>{tabs.map(option =>
        <button key={option.value} type="button" role="radio" aria-checked={tab === option.value} className="ui-press" onClick={() => { setTab(option.value); setProblems({}); }}>
          <span className="long">{option.label}</span><span className="short" aria-hidden="true">{option.short}</span></button>)}</div>
      <label className="games-find"><Icon name="search" size={15} /><input type="search" aria-label={g('find')} placeholder={g('find')} value={query} onChange={event => setQuery(event.target.value)} /></label>
    </div>
    {error && <p role="alert" className="error">{error}</p>}
    {empty ? <p className="games-empty">{tab === 'shared' ? g('noShared') : t('noGamesYet')}</p>
      : !rows.length ? <p className="games-empty" role="status">{g('none', { query: query.trim() })}</p>
      : <div className="games-table" role="table" aria-label={tabs.find(option => option.value === tab)!.label}>
        <div className="games-row head" role="row"><span role="columnheader">{g('game')}</span><span role="columnheader">{g('status')}</span><span role="columnheader">{g('edited')}</span><span role="columnheader">{g('editingNow')}</span><span role="columnheader" className="end">{g('actions')}</span></div>
        <div role="rowgroup">{rows.map(row => <div key={row.id} className="games-row" role="row">
          <span role="cell" className="games-game"><span className="games-cover" aria-hidden="true" style={{ background: row.cover }} />
            <span className="games-name"><strong>{row.title}</strong>{row.meta && <small>{row.meta}</small>}{row.edited && <small className="phone-only">{row.edited}</small>}</span></span>
          <span role="cell" className="games-status">
            <span className={`games-chip ${row.status.tone}`}><i aria-hidden="true" />{row.status.label}</span>
            {row.problems && <button type="button" className="games-chip warn ui-press" aria-expanded={row.problems.open} onClick={row.problems.toggle}
              aria-label={t(row.problems.open ? 'hideProblemsLabel' : 'showProblemsLabel', { title: row.title })}>
              {t(row.problems.count === 1 ? 'problemOne' : 'problemMany', { count: row.problems.count })}<span className={`ui-turn${row.problems.open ? ' turned' : ''}`}><Icon name="chevron-down" size={11} /></span></button>}
          </span>
          <span role="cell" className="games-edited">{row.editedAt ? <time dateTime={row.editedAt} title={row.editedBy}>{row.edited}</time> : row.edited ?? ''}</span>
          <span role="cell" className="games-editors">{row.editors && row.editors.length > 0 && <AvatarStack people={row.editors.map(name => ({ name }))} size={24} max={4} />}
            {row.editors && row.editors.length > 0 && <span className="visually-hidden">{g('editingLabel', { names: row.editors.join(', ') })}</span>}</span>
          <span role="cell" className="games-actions">
            {row.edit && (row.edit.href ? <a className="games-button ui-press" href={row.edit.href} aria-label={row.edit.aria}>{row.edit.label}</a>
              : <button type="button" className="games-button ui-press" disabled={busy} aria-label={row.edit.aria} onClick={row.edit.run}>{row.edit.label}</button>)}
            {row.main && <button type="button" className={`games-button main ${row.main.tone} ui-press`} disabled={busy} aria-label={row.main.aria} onClick={row.main.run}>{row.main.label}</button>}
            <RowMenu label={g('more', { title: row.title })} items={row.menu} />
          </span>
          {row.problems?.open && <div className="games-problems ui-pop-in" role="cell">
            {row.problems.list === undefined ? <span className="games-problem">…</span>
              : <ul aria-label={t('problemsIn', { title: row.title })}>{row.problems.list.map((issue, index) => <li key={index}>
                <a className="games-problem" href={`/?edit=${row.problems!.gameId}${issue.nodeKey ? `&scene=${encodeURIComponent(issue.nodeKey)}` : '&panel=settings'}`}>
                  <strong>{issue.nodeKey ? (issue.stageIndex !== null ? t('scenePartProblem', { scene: issue.nodeKey, part: issue.stageIndex + 1 }) : t('sceneProblem', { scene: issue.nodeKey })).trim() : g('gameSettings')}</strong>{' '}
                  <span>{issue.message}</span>{' '}<em>{g('fixInEditor')} <Icon name="arrow-right" size={12} /></em></a></li>)}</ul>}
          </div>}
        </div>)}</div>
      </div>}
    {!empty && tab !== 'builtIn' && <p className="games-foot">{g('foot')}</p>}
    {removing && <Dialog title={g('removeAsk', { title: removing.title })} sub={t('removeNote')} onClose={() => setRemoving(null)} width={440} danger
      primary={{ label: t('yesRemove'), onClick: () => { const game = removing; setRemoving(null); forgetEditedGame(game.gameId); run(roomApi(`/api/host/games/${game.gameId}/archive`, {})); } }}
      secondary={{ label: t('keepIt'), onClick: () => setRemoving(null) }}>{null}</Dialog>}
    {restoring && <Dialog title={t('restoreAsk')} onClose={() => setRestoring(null)} width={440} danger
      primary={{ label: t('yesRestore'), onClick: () => { const game = restoring; setRestoring(null); onRestoreBuiltIn?.(game.key); } }}
      secondary={{ label: t('keepMine'), onClick: () => setRestoring(null) }}>{null}</Dialog>}
    {dialog === 'import' && <HostDialog id="import-heading" title={t('importHeading')} wide onClose={() => setDialog(null)}><ImportGame onGuide={() => setGuiding(true)} /></HostDialog>}
    {guiding && <FullGuide canImport={make} onClose={() => setGuiding(false)} />}
    {dialog === 'new' && <HostDialog id="new-game-heading" title={t('newGame')} onClose={() => setDialog(null)}><form className="new-game" onSubmit={event => { event.preventDefault(); const own = startFrom.startsWith('own:') ? startFrom.slice(4) : null;
      // Board HostNew: “Create and open”: the new game opens in the editor.
      const gameId = newId(); run(roomApi('/api/host/games', { gameId, title: title.trim(), startFrom: own || !startFrom ? null : startFrom, copyOf: own }).then(() => { location.assign(`/?edit=${gameId}`); })); }}>
      <label>{t('newGameName')}<input value={title} maxLength={160} onChange={event => setTitle(event.target.value)} required placeholder={t('newGamePlaceholder')} /></label>
      {/* Board HostNew: what to start from, as tiles (a blank game first, then a copy of a built-in game or of one of your own). */}
      <div className="start-from" role="radiogroup" aria-label={t('startFrom')}><p className="start-from-title" aria-hidden="true">{t('startFrom')}</p>
        <div className="start-tiles">{[{ value: '', label: t('blankGame'), sub: t('blankSub'), blank: true }, ...menu.games.map(game => ({ value: game.key, label: t('copyOf', { title: game.title }), sub: t('builtInGames'), blank: false })),
          ...menu.myGames.map(game => ({ value: `own:${game.gameId}`, label: t('copyOf', { title: game.title }), sub: t('yourGames'), blank: false }))].map(option =>
          <button key={option.value} type="button" role="radio" aria-checked={startFrom === option.value} aria-label={option.label} title={option.label} className="start-tile" onClick={() => setStartFrom(option.value)}>
            <span className={`start-thumb${option.blank ? ' blank' : ''}`} aria-hidden="true">{option.blank && <Icon name="plus" size={14} />}</span>
            <span className="start-text"><strong>{option.label}</strong><small>{option.sub}</small></span></button>)}</div></div>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="new-game-actions"><button type="button" className="new-game-cancel" onClick={() => setDialog(null)}>{t('cancel')}</button>
        <button className="primary" disabled={busy || !title.trim()}>{t('createGame')}<kbd aria-hidden="true">↵</kbd></button></div>
    </form></HostDialog>}
  </section>;
}
