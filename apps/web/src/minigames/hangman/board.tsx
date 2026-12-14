import { useState } from 'react';
import { HANGMAN_ALPHABET, HANGMAN_PARTS, hangmanParts, hangmanWordMove, HangmanOwnViewSchema, HangmanViewSchema, HangmanWordSchema, readHangmanWordMove, type StepSideView } from '@party/contracts';
import { translate, type TextKeyOf } from '../../i18n/texts.js';
import type { StepControlProps, StepRenderer, StepScreenProps } from '../shared/steps/step-game.js';
import { SideFace } from '../shared/steps/side-face.js';
import './hangman.css';

const h = (key: TextKeyOf<'hangman'>, values?: Record<string, string | number>) => translate('hangman', key, values);

// The gallows in HANGMAN_PARTS strokes, drawn in this order: ground, pole, beam, brace, rope, head, body, arms, legs.
const STROKES = ['M8 92h52', 'M22 92V8', 'M22 8h42', 'M22 26 40 8', 'M64 8v12', 'circle', 'M64 40v26', 'M64 48 52 58M64 48l12 10', 'M64 66 54 82', 'M64 66l10 16'];

/** The gallows so far: `parts` of HANGMAN_PARTS strokes. */
export function Gallows({ parts, label, small = false }: { parts: number; label: string; small?: boolean }) {
  return <svg className={`hangman-gallows${small ? ' small' : ''}${parts >= HANGMAN_PARTS ? ' hanged' : ''}`} viewBox="0 0 84 96" role="img" aria-label={label}>
    {/* The whole gallows faintly, the parts so far solid. */}
    {STROKES.map((stroke, index) => { const className = index < parts ? undefined : 'todo';
      return stroke === 'circle' ? <circle key={index} className={className} cx="64" cy="30" r="10" /> : <path key={index} className={className} d={stroke} />; })}
  </svg>;
}

/** The word as tiles: found letters, blanks, and spaces or hyphens as gaps. */
export function WordTiles({ pattern, label }: { pattern: string; label: string }) {
  return <p className="hangman-word" aria-label={label}>{[...pattern].map((char, index) => char === ' ' ? <span key={index} className="hangman-gap" />
    : <span key={index} className={`hangman-tile${char === '_' ? ' blank' : ''}${char === '-' ? ' dash' : ''}`} aria-hidden="true">{char === '_' ? '' : char.toUpperCase()}</span>)}</p>;
}

function Board({ side, mine }: { side: StepSideView; mine: boolean }) {
  const view = HangmanViewSchema.safeParse(side.view); if (!view.success) return null;
  const own = mine ? HangmanOwnViewSchema.safeParse(side.own) : null;
  const { mask, found, wrong, lives, solved, hanged } = view.data;
  const total = [...mask].filter(char => char === '_').length;
  const gallows = <Gallows parts={hanged ? HANGMAN_PARTS : hangmanParts(wrong, lives)} label={h('gallows', { wrong, lives })} small={!mine} />;
  if (own?.success) {
    const missed = own.data.guessed.filter(letter => !own.data.pattern.includes(letter));
    // Board Mg_hangman: the gallows with the count and wrong letters beside it, the word big under them.
    return <div className="hangman-board mine">
      <div className="hangman-head">
        {gallows}
        <div className="hangman-side">
          <p className="hangman-count">{solved ? <strong className="hangman-ok">✓ {h('solved')}</strong> : hanged ? <strong className="hangman-out">{h('hanged')}</strong> : <strong>{h('wrongOf', { wrong, lives })}</strong>}</p>
          {missed.length > 0 && <p className="hangman-missed">{h('wrongSoFar', { letters: missed.join(', ').toUpperCase() })}</p>}
          {own.data.words?.length ? <p className="hangman-missed words" aria-label={`${h('wrongWords')}: ${own.data.words.join(', ').toUpperCase()}`}><span aria-hidden="true">{own.data.words.join(' · ').toUpperCase()}</span></p> : null}
        </div>
      </div>
      <WordTiles pattern={own.data.pattern} label={h('word', { pattern: own.data.pattern.replace(/_/g, '…').toUpperCase() })} />
    </div>;
  }
  // Another side (or the shared screen): its gallows and how many letters it found, never which.
  return <div className="hangman-board">{gallows}<span className="hangman-progress">{solved ? `✓ ${h('solved')}` : hanged ? h('hanged') : h('found', { found, total })}</span></div>;
}

/** Guessing the whole word: a short button that opens the field (the letters stay the main way to play). */
function WordGuess({ own, disabled, onChoose }: { own: unknown; disabled: boolean; onChoose: (option: string) => void }) {
  const [open, setOpen] = useState(false); const [text, setText] = useState('');
  const tried = HangmanOwnViewSchema.safeParse(own).data?.words ?? [];
  const word = HangmanWordSchema.safeParse(text); const valid = word.success && !tried.includes(word.data);
  if (!open) return <button type="button" className="ghost hangman-word-open" disabled={disabled} onClick={() => setOpen(true)}>{h('guessWholeWord')}</button>;
  return <form className="hangman-word-guess" onSubmit={event => { event.preventDefault(); if (valid) { onChoose(hangmanWordMove(word.data)); setText(''); setOpen(false); } }}>
    <label>{h('wordField')}<input value={text} maxLength={40} autoComplete="off" autoCapitalize="none" spellCheck={false} autoFocus onChange={event => setText(event.target.value)} /></label>
    <button type="submit" className="primary" disabled={disabled || !valid}>{h('guess')}</button>
    <small>{h('wordCost')}</small>
  </form>;
}

/** The letter keyboard (board Mg_hangman): letters found turn green, wrong ones red, both stay greyed. */
function Keyboard({ options, own, disabled, onChoose }: StepControlProps) {
  const mine = HangmanOwnViewSchema.safeParse(own).data;
  return <div className="mg-field hangman-field">
    <div className="mg-field-area" />
    <div className="hangman-keys" role="group" aria-label={h('ask')}>
      {HANGMAN_ALPHABET.map(letter => { const used = mine?.guessed.includes(letter) ?? false; const state = !used ? '' : mine?.pattern.includes(letter) ? ' is-found' : ' is-wrong';
        return <button key={letter} type="button" className={`hangman-key${state}`} disabled={disabled || used || !options.includes(letter)}
          aria-label={h('letter', { letter: letter.toUpperCase() })} onClick={() => onChoose(letter)}>{letter.toUpperCase()}</button>; })}
    </div>
  </div>;
}

/** Board MgTv_hangman: the word's length once, then a card per side with its lives as a bar (wrong ones red) and how it stands. */
function Screen({ state, sides }: StepScreenProps) {
  const first = sides.map(side => HangmanViewSchema.safeParse(side.view).data).find(Boolean);
  const length = first ? [...first.mask].filter(char => char !== ' ' && char !== '-').length : 0;
  return <div className="hangman-screen mg-tv-fill">
    {first && <p className="hangman-screen-note">{h('sameWord', { length })}</p>}
    <ol className="hangman-cards" data-count={Math.min(sides.length, 12)}>{sides.map(side => { const view = HangmanViewSchema.safeParse(side.view).data; if (!view) return null;
      const out = view.hanged && !view.solved;
      return <li key={side.teamId ?? side.playerId} className={`hangman-card${out ? ' is-out' : ''}`}>
        <SideFace state={state} side={side} size={40} />
        <span className="hangman-card-main"><span className="hangman-card-name">{side.name}</span>
          <span className="hangman-lives" role="img" aria-label={h('gallows', { wrong: view.wrong, lives: view.lives })}>{Array.from({ length: view.lives }, (_, index) =>
            <span key={index} className={index < view.wrong ? 'is-wrong' : undefined} />)}</span></span>
        <span className={`hangman-card-state${view.solved ? ' is-solved' : out ? ' is-out' : ''}`}>{view.solved ? h('solved') : out ? h('outShort') : h('wrongShort', { count: view.wrong })}</span>
      </li>; })}</ol>
  </div>;
}

export const hangman: StepRenderer = {
  question: () => h('ask'),
  label: option => { const word = readHangmanWordMove(option);
    return word ? <span>{h('wordMove', { word: word.toUpperCase() })}</span> : <span aria-label={h('letter', { letter: option.toUpperCase() })}>{option.toUpperCase()}</span>; },
  extra: ({ view, disabled, onChoose }) => <WordGuess own={view} disabled={disabled} onChoose={onChoose} />,
  board: (side, _settings, mine) => <Board side={side} mine={mine} />,
  controls: props => <Keyboard {...props} />,
  screen: props => <Screen {...props} />,
};
