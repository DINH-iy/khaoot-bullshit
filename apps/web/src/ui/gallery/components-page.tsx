import { useEffect, useRef, useState } from 'react';
import { defineTexts, useTexts } from '../../i18n/texts.js';
import { Button } from '../button.js';
import { SwitchRow } from '../switch-row.js';
import { Segmented } from '../segmented.js';
import { StepperRow } from '../stepper-row.js';
import { ListRow } from '../list-row.js';
import { Toast, useToasts } from '../toasts.js';
import { schemeStyle } from '../../theme.js';
import { Dialog } from '../dialog.js';
import { AvatarStack } from '../avatar-stack.js';
import { HEAD_TO_HEAD_GAMES, MINIGAMES, type ArcadeGame } from '@party/contracts';
import { GameCover } from '../../presentation/game-cover.js';
import { GAME_COVERS } from '../../presentation/game-covers.js';
import { CopyButton, SwapIcon, TurnIcon } from '../state-icons.js';
import { CountUp, useListMotion } from '../motion-hooks.js';
import { Dropdown } from '../dropdown.js';
import './components-page.css';

// The examples are the canvas's own (page 00, “Components”), in English; only the page around them is translated.
const TEXTS = defineTexts('components page', {
  title: 'Components', intro: 'The shared parts of the app, as on canvas page 00. Every screen builds from these.', light: 'Light', dark: 'Dark',
  colours: 'Colour tokens', buttons: 'Button', controls: 'Switch, segmented, stepper', rows: 'List row', toasts: 'Toast & avatar stack', dialogs: 'Dialog and phone sheet', covers: 'Minigame covers', motion: 'Motion',
}, {
  nl: { title: 'Onderdelen', intro: 'De gedeelde onderdelen van de app, zoals op canvaspagina 00. Elk scherm is hiermee gebouwd.', light: 'Licht', dark: 'Donker',
    colours: 'Kleurtokens', buttons: 'Knop', controls: 'Schakelaar, segmenten, stapper', rows: 'Lijstregel', toasts: 'Melding en gezichten', dialogs: 'Dialoog en telefoonpaneel', covers: 'Minigame-covers', motion: 'Beweging' },
  de: { title: 'Bausteine', intro: 'Die gemeinsamen Bausteine der App, wie auf Canvas-Seite 00. Jeder Bildschirm baut darauf auf.', light: 'Hell', dark: 'Dunkel',
    colours: 'Farbtokens', buttons: 'Schaltfläche', controls: 'Schalter, Segmente, Stepper', rows: 'Listenzeile', toasts: 'Meldung und Gesichter', dialogs: 'Dialog und Handy-Panel', covers: 'Minispiel-Cover', motion: 'Bewegung' },
  ro: { title: 'Componente', intro: 'Părțile comune ale aplicației, ca pe pagina 00 a planșei. Fiecare ecran e construit din ele.', light: 'Luminos', dark: 'Întunecat',
    colours: 'Tokenuri de culoare', buttons: 'Buton', controls: 'Comutator, segmente, pas cu pas', rows: 'Rând de listă', toasts: 'Notificare și fețe', dialogs: 'Dialog și panou de telefon', covers: 'Coperți de minijocuri', motion: 'Mișcare' },
});

const SWATCHES = ['bg', 'panel', 'soft', 'border', 'text', 'muted', 'accent', 'accent-soft', 'warn'];
const PEOPLE = ['Mila', 'Joris', 'Sam', 'Noor', 'Eva', 'Tom', 'Daan', 'Lotte', 'Bram'].map(name => ({ name }));
// A scheme for one half of the page: color-scheme, plus the build's light-dark() helper variables (see theme.ts).
const scheme = schemeStyle;

/** A colour token with its value under the name, as on board 00 (read from the page, so it follows light and dark). */
function Swatch({ name }: { name: string }) {
  const chip = useRef<HTMLElement>(null); const [hex, setHex] = useState('');
  useEffect(() => {
    const colour = chip.current ? getComputedStyle(chip.current).backgroundColor : '';
    const parts = colour.match(/[\d.]+/g)?.slice(0, 3).map(Number) ?? [];
    setHex(parts.length === 3 ? `#${parts.map(value => Math.round(value).toString(16).padStart(2, '0')).join('').toUpperCase()}` : '');
  }, []);
  return <span><i ref={chip} style={{ background: `var(--ui-${name})` }} /><b>{name}</b><code>{hex}</code></span>;
}

export function ComponentsPage() {
  const t = useTexts(TEXTS);
  return <main className="components-page">
    <header><h1>{t('title')}</h1><p>{t('intro')}</p></header>
    <div className="components-halves">
      {(['light', 'dark'] as const).map(mode => <section key={mode} className="components-half ui-scheme" style={scheme(mode)} aria-label={t(mode)}>
        <h2 className="ui-section">{t(mode)}</h2>
        <Library />
      </section>)}
    </div>
  </main>;
}

function Library() {
  const t = useTexts(TEXTS);
  const [scores, setScores] = useState(true); const [breaks, setBreaks] = useState(false);
  const [cards, setCards] = useState<'all' | 'advance' | 'timed'>('advance'); const [quick, setQuick] = useState(30);
  const [picked, setPicked] = useState(true);
  const [dialog, setDialog] = useState<'desktop' | 'phone' | null>(null); const [tab, setTab] = useState('game');
  const { show } = useToasts();
  return <div className="components-library">
    <div className="components-card wide">
      <h3 className="ui-section">{t('colours')}</h3>
      <div className="components-swatches">{SWATCHES.map(name => <Swatch key={name} name={name} />)}</div>
    </div>
    <div className="components-card">
      <h3 className="ui-section">{t('buttons')}</h3>
      <div className="components-row">
        <Button label="Open room" kbd="↵" /><Button label="Add scene" kind="dark" icon="plus" kbd="A" /><Button label="Rehearse" kind="secondary" icon="play" />
        <Button label="Cancel" kind="ghost" /><Button label="Remove player" kind="danger" icon="trash-2" />
      </div>
      <div className="components-row">
        <Button label="Publish" busy busyLabel="Publishing…" /><Button label="Publish" disabled /><Button kind="secondary" icon="ellipsis" aria="More actions" /><Button label="Small" size="sm" kind="secondary" />
      </div>
      <div style={{ width: '100%', maxWidth: 320 }}><Button label="Next: question 5" size="lg" full /></div>
    </div>
    <div className="components-card">
      <h3 className="ui-section">{t('controls')}</h3>
      <SwitchRow label="Players see the scores" hint="Hidden until a scoreboard when off" on={scores} onChange={setScores} />
      <SwitchRow label="Break votes" hint="50% must agree" on={breaks} onChange={setBreaks} />
      <SwitchRow label="End round soon after everyone answered" hint="Set by the game; stays until the end" on locked="Game" onChange={() => {}} />
      <Segmented label="Result cards" hint="One at a time: you click to the next card." value={cards} onChange={setCards}
        options={[{ value: 'all', label: 'All at once' }, { value: 'advance', label: 'I advance' }, { value: 'timed', label: 'Timed' }]} />
      <StepperRow label="Quick time button adds" hint="One tap on +30 s in the round tools" value={quick} onChange={setQuick} unit="s" step={5} min={5} max={300} />
    </div>
    <div className="components-card">
      <h3 className="ui-section">{t('rows')}</h3>
      <div className="components-list">
        <ListRow title="Quiz questions" sub="Tiles, lists, typed answers" icon="circle-help" />
        <ListRow title="Brick Rally" sub="Solo · Against someone" icon="gamepad-2" trail="check" selected={picked} onClick={() => setPicked(!picked)} />
        <ListRow title="Champion of chaos" sub="The most points at the end" glyph="🏆" tint={{ background: 'var(--ui-warn-bg)', color: 'var(--ui-warn)' }} trail="none" badge="In use" disabled />
        <ListRow title="Friday Night Chaos" sub="12 rounds · about 25 min" glyph="🎉" trail="more" badge="Your version" badgeTone="accent" />
      </div>
    </div>
    <div className="components-card">
      <h3 className="ui-section">{t('toasts')}</h3>
      <Toast toast={{ id: 'undo', tone: 'info', text: 'Mila removed from the room', undo: () => {} }} dismiss={() => {}} />
      <Toast toast={{ id: 'ok', tone: 'ok', text: 'Saved. Players see it next round.' }} dismiss={() => {}} />
      <Toast toast={{ id: 'warn', tone: 'warn', text: 'Not confirmed yet. Your action is kept while we reconnect.', action: { label: 'Check again', run: () => {} } }} dismiss={() => {}} />
      <Toast toast={{ id: 'busy', tone: 'busy', text: 'Opening room…' }} dismiss={() => {}} />
      <div className="components-row">
        <AvatarStack people={PEOPLE} label="8 of 9 answered" />
        <AvatarStack people={PEOPLE.slice(0, 5)} total={124} size={24} label="124 players" />
      </div>
      <div className="components-row">
        <Button label="Show an Undo toast" kind="secondary" size="sm" onClick={() => show({ id: `undo-${Date.now()}`, tone: 'info', text: 'Noor removed from the room', undo: () => show({ id: 'back', tone: 'ok', text: 'Noor is back' }) })} />
        <Button label="Show a saved toast" kind="secondary" size="sm" onClick={() => show({ id: 'saved', tone: 'ok', text: 'Saved' })} />
      </div>
    </div>
    <div className="components-card">
      <h3 className="ui-section">{t('dialogs')}</h3>
      <div className="components-row">
        <Button label="Open dialog" kind="secondary" onClick={() => setDialog('desktop')} />
        <Button label="Open phone sheet" kind="secondary" icon="smartphone" onClick={() => setDialog('phone')} />
      </div>
    </div>
    <MotionCard />
    <div className="components-card wide">
      <h3 className="ui-section">{t('covers')}</h3>
      <div className="components-covers">{(Object.keys(GAME_COVERS) as ArcadeGame[]).map(game => <figure key={game}>
        <GameCover game={game} /><figcaption>{game in MINIGAMES ? MINIGAMES[game as keyof typeof MINIGAMES].name : HEAD_TO_HEAD_GAMES[game as keyof typeof HEAD_TO_HEAD_GAMES].name}</figcaption></figure>)}</div>
    </div>
    {dialog && <Dialog title="Room settings" sub="Changes apply to this room right away." surface={dialog} onClose={() => setDialog(null)}
      tabs={[{ value: 'game', label: 'During the game' }, { value: 'sound', label: 'Sounds & music' }, { value: 'tools', label: 'Host tools' }]} tab={tab} onTab={setTab}
      primary={{ label: 'Done', onClick: () => setDialog(null), kbd: '↵' }} secondary={{ label: 'Cancel', onClick: () => setDialog(null) }}>
      <SwitchRow label="Players see the scores" hint="Hidden until a scoreboard when off" on={scores} onChange={setScores} surface={dialog} />
      <SwitchRow label="Reactions" hint="6 per player every 10 s" on onChange={() => {}} surface={dialog} />
      <Segmented label="Result cards" value={cards} onChange={setCards} surface={dialog}
        options={[{ value: 'all', label: 'All at once' }, { value: 'advance', label: 'I advance' }, { value: 'timed', label: 'Timed' }]} />
      <StepperRow label="Quick time button adds" value={quick} onChange={setQuick} unit="s" step={5} min={5} max={300} />
    </Dialog>}
  </div>;
}

const SCORES = [['Mila', 3400], ['Joris', 3110], ['Sam', 2950], ['Noor', 2700], ['Eva', 2520]] as const;
/** The motion rules to try: icons that show their state, copy → check, a count-up, rows that move, a dropdown that grows from its button. */
function MotionCard() {
  const t = useTexts(TEXTS);
  const [open, setOpen] = useState(false); const [playing, setPlaying] = useState(false);
  const [points, setPoints] = useState(1200);
  const [order, setOrder] = useState<string[]>(SCORES.map(([name]) => name));
  const [pick, setPick] = useState('advance');
  const list = useRef<HTMLOListElement>(null);
  useListMotion(list, order.join());
  return <div className="components-card">
    <h3 className="ui-section">{t('motion')}</h3>
    <div className="components-row">
      <Button kind="secondary" label="Toggle" onClick={() => setOpen(!open)} />
      <TurnIcon name="chevron-down" turned={open} size={18} /><SwapIcon on={open} off="menu" to="x" size={18} /><TurnIcon name="plus" turned={open} degrees={45} size={18} />
      <button type="button" className="ui-button ghost ui-press icon-only" aria-label={playing ? 'Pause' : 'Play'} onClick={() => setPlaying(!playing)}><SwapIcon on={playing} off="play" to="pause" size={16} /></button>
      <CopyButton text="KX7Q2M" label="Copy room code" />
    </div>
    <div className="components-row">
      <Button kind="secondary" size="sm" label="+850 points" onClick={() => setPoints(points + 850)} /><strong className="components-points"><CountUp value={points} /></strong>
    </div>
    <div className="components-row">
      <Button kind="secondary" size="sm" label="Shuffle scores" onClick={() => setOrder(order.slice().sort(() => Math.random() - .5))} />
    </div>
    <ol ref={list} className="components-scores">{order.map(name => <li key={name} data-flip-key={name}>{name}</li>)}</ol>
    <Dropdown label="Result cards" value={pick} onChange={setPick} options={[{ value: 'all', label: 'All at once' }, { value: 'advance', label: 'I advance' }, { value: 'timed', label: 'Timed' }]} />
  </div>;
}
