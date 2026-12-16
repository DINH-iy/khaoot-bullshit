import { Children, createContext, Fragment, useContext, type CSSProperties, type ReactNode } from 'react';
import { placeTextBoxes } from './scene-text-layout.js';
import { fillPlaceholders, placeholderRanges, FONTS, SCENE_TEXT_GRID_COLUMNS, type SceneCharacterStyle, type AnswerOption, type SceneTextBoxPlacement, type SceneTextBox, type SceneTextStyle } from '@party/contracts';

import { slideObjectStyle } from './slide-object.js';

export const usesSlideTypography = (kind: string) => ['info', 'challenge', 'collect'].includes(kind);

export function sceneTextProps(format: SceneTextStyle = {}, defaultSize: SceneTextStyle['size'] = 'body') {
  const { size = defaultSize, align = 'center', verticalAlign = 'top', font, scale, color, bold, italic, underline, strike, wrap = 'break-word', overflow = 'visible', lines, marks } = format;
  return {
    className: `scene-slide-text scene-text-${size} scene-text-${align}`,
    style: {
      '--box-font': font ? FONTS[font] : undefined,
      '--box-scale': scale === undefined ? undefined : scale / 100,
      '--box-color': color,
      '--box-weight': bold === false ? 400 : undefined,
      '--box-style': italic ? 'italic' : undefined,
      '--box-decoration': marks?.length ? undefined : decoration({ underline, strike }),
      '--box-white-space': wrap === 'none' ? 'pre' : 'pre-wrap',
      '--box-wrap': wrap === 'break-word' ? 'anywhere' : 'normal',
      '--box-overflow': overflow === 'scroll' ? 'auto' : overflow === 'clip' ? 'hidden' : 'visible',
      '--box-vertical': verticalAlign === 'top' ? undefined : verticalAlign === 'middle' ? 'safe center' : 'safe end',
      '--box-height': lines === undefined ? undefined : `${lines}lh`,
    } as CSSProperties,
    tabIndex: overflow === 'scroll' ? 0 : undefined,
    // A box with a set height shrinks its text to fit (presentation/fit-text.ts), unless the author chose to clip or scroll it.
    'data-fit-text': lines !== undefined && overflow === 'visible' ? 'wrap' as const : undefined,
  };
}

function decoration({ underline, strike }: SceneCharacterStyle = {}) {
  return [underline && 'underline', strike && 'line-through'].filter(Boolean).join(' ') || undefined;
}

/**
 * In the room: the placeholders the server leaves for the screen to fill (`{me}` and `{myTeam}` on the shared screen and
 * the host's: everyone, every team). The editor has none, so authors see their placeholders as written.
 */
export const PlaceholderFillContext = createContext<Readonly<Record<string, string>> | null>(null);
/** The editor's Example: placeholders are filled in with a made-up room, and what they became is tinted. */
export const PlaceholderExampleContext = createContext(false);
/**
 * The editor: a text that is nothing but one of these placeholders (the round's number box of a Round graphic made
 * one's own) shows this example, tinted, so the slide looks as in the room (owner, 14 Dec 2026: a huge “{round}” ran off
 * the slide). The author's own text is unchanged; typing in it shows the placeholder.
 */
export const LonePlaceholderContext = createContext<Readonly<Record<string, string>>>({});
/** The game's own field names (the editor), so `{fruits}` is shown as a placeholder too. */
export const PlaceholderFieldsContext = createContext<readonly string[]>([]);

export function SceneTextContent({ text: written, format: style, selection, renderText }: {
  text: string;
  renderText?: ((value: string) => ReactNode) | undefined;
  format?: SceneTextStyle | undefined;
  selection?: { start: number; end: number } | undefined;
}) {
  const fill = useContext(PlaceholderFillContext); const fields = useContext(PlaceholderFieldsContext); const example = useContext(PlaceholderExampleContext);
  const lone = useContext(LonePlaceholderContext)[written.trim()];
  if (lone !== undefined && !fill && !selection) return <span className="placeholder-token">{lone}</span>;
  const filled = fill && !selection && written.includes('{') ? fillPlaceholders(written, fill, style?.marks) : null;
  const text = filled?.text ?? written;
  const format = filled && style?.marks ? { ...style, marks: filled.marks } : style;
  const marks = format?.marks;
  // Not filled in (the editor and its previews): each placeholder is shown in its own colour, as something that changes.
  const tokens = fill ? (example ? filled?.filled ?? [] : []) : placeholderRanges(text, fields);
  const plain = (start: number, end: number) => {
    const inside = tokens.filter(token => token.start < end && token.end > start);
    if (!inside.length) return renderText?.(text.slice(start, end)) ?? text.slice(start, end);
    let cursor = start;
    return <>{inside.map(token => {
      const from = Math.max(start, token.start); const to = Math.min(end, token.end); const before = text.slice(cursor, from); cursor = to;
      return <Fragment key={token.start}>{before}<span className="placeholder-token">{text.slice(from, to)}</span></Fragment>;
    })}{text.slice(cursor, end)}</>;
  };
  const slice = (start: number, end: number) => {
    if (!selection || selection.start >= end || selection.end <= start) return plain(start, end);
    const from = Math.max(start, selection.start);
    const to = Math.min(end, selection.end);
    return <>{plain(start, from)}<span className="canvas-selected-text">{plain(from, to)}</span>{plain(to, end)}</>;
  };
  if (!marks?.length) return slice(0, text.length);
  let cursor = 0;
  const baseDecoration = decoration(format);
  return <>
    {marks.map(mark => {
      const gapStart = cursor;
      cursor = mark.end;
      return <Fragment key={mark.start}>
        {gapStart < mark.start && <span style={{ textDecorationLine: baseDecoration }}>{slice(gapStart, mark.start)}</span>}
        <span style={{
          color: mark.color, fontFamily: mark.font ? FONTS[mark.font] : undefined,
          fontSize: mark.scale === undefined ? undefined : `${100 * mark.scale / (format?.scale ?? 100)}%`,
          fontWeight: mark.bold === undefined ? undefined : mark.bold ? 'var(--slide-text-weight)' : 400,
          fontStyle: mark.italic === undefined ? undefined : mark.italic ? 'italic' : 'normal',
          textDecorationLine: decoration({ underline: mark.underline ?? format?.underline, strike: mark.strike ?? format?.strike }),
        }}>{slice(mark.start, mark.end)}</span>
      </Fragment>;
    })}
    {cursor < text.length && <span style={{ textDecorationLine: baseDecoration }}>{slice(cursor, text.length)}</span>}
  </>;
}

export function AnswerOptionLabel({ option }: { option: Pick<AnswerOption, 'label' | 'marks'> }) {
  if (!option.marks?.length) return <>{option.label}</>;
  return <span className="answer-label"><SceneTextContent text={option.label} format={option} /></span>;
}

export function withAnswerTranslation<T extends Pick<AnswerOption, 'label' | 'marks'>>(option: T, label: string): T {
  if (label === option.label) return option;
  const { marks: _marks, ...other } = option;
  return { ...other, label } as T;
}

export function withoutMarks(format: SceneTextStyle | undefined): SceneTextStyle | undefined {
  if (!format?.marks) return format;
  const { marks: _marks, ...rest } = format;
  return rest;
}

type EditableBox = (box: SceneTextBox, index: number) => ReactNode;
type TextBoxContentProps = {
  boxes: readonly SceneTextBox[] | undefined;
  placeText?: string;
  renderBox?: EditableBox;
};

function boxContent(box: SceneTextBox, placeText: string) {
  return box.source === 'places' ? { ...box, text: placeText, marks: undefined } : box;
}

export function SceneTextBoxes({ boxes, phoneColumns, responsive = false, renderBox, placeText = '' }: TextBoxContentProps & {
  phoneColumns?: boolean | undefined;
  responsive?: boolean;
}) {
  if (!boxes?.length) return null;
  const flow = boxes.filter(box => responsive || !box.placement).map(box => {
    const content = boxContent(box, placeText);
    return responsive ? { ...content, placement: undefined } : content;
  });
  const explicitLayout = flow.some(box => box.layout !== undefined);
  const displayed = renderBox || explicitLayout ? flow : flow.filter(box => box.text.trim());
  if (!displayed.length) return null;
  return <div className="scene-text-grid" data-phone-columns={phoneColumns || undefined}
    style={{ '--text-grid-columns': SCENE_TEXT_GRID_COLUMNS } as CSSProperties}>
    {placeTextBoxes(displayed).map(({ box, row, column, width }) => {
      const empty = !renderBox && !box.text.trim();
      return <div key={box.key} className="scene-text-cell" data-empty={empty || undefined} aria-hidden={empty || undefined}
        style={{ gridColumn: `${column} / span ${width}`, gridRow: row, rotate: !responsive && !renderBox && box.layout?.rotation ? `${box.layout.rotation}deg` : undefined }}>
        {renderBox ? renderBox(box, boxes.findIndex(entry => entry.key === box.key))
          : !empty && <p {...sceneTextProps(box)}><SceneTextContent text={box.text} format={box} /></p>}
      </div>;
    })}
  </div>;
}

export function PositionedSlideText({ position, text, format, size, rotation = 0, as: Tag = 'p', id, question = false, after }: {
  position: SceneTextBoxPlacement;
  text: string;
  format: SceneTextStyle | undefined;
  size?: SceneTextStyle['size'];
  rotation?: number;
  as?: 'h2' | 'p';
  id?: string;
  /** The scene's question: on a question's board layout it keeps clear of the head line (slide-objects.css). */
  question?: boolean;
  /** A line that belongs right under the text (the shared screen's captains line), so it moves with a placed question. */
  after?: ReactNode;
}) {
  const props = sceneTextProps(format, size);
  return <div className="scene-positioned-text-box" style={slideObjectStyle(position)} {...(question ? { 'data-question-text': '' } : {})}>
    <Tag {...props} id={id} style={{ ...props.style, rotate: `${rotation}deg` }}>
      <SceneTextContent text={text} format={format} />
    </Tag>
    {after}
  </div>;
}

export function SlideTextLayer({ boxes, renderBox, placeText = '', children }: TextBoxContentProps & { children?: ReactNode }) {
  const positioned = boxes?.flatMap((box, index) => box.placement ? [{ box: boxContent(box, placeText), position: box.placement, index }] : []);
  const visible = renderBox ? positioned : positioned?.filter(({ box }) => box.text.trim());
  // The editor also needs the board when the first automatic box is moved.
  const primary = Children.toArray(children);
  if (!primary.length && !visible?.length && !renderBox) return null;
  return <div className="scene-slide-layer scene-slide-text-layer" data-editable={Boolean(renderBox) || undefined}>
    {primary}
    {visible?.map(({ box, position, index }) => {
      if (renderBox) return renderBox(box, index);
      return <PositionedSlideText key={box.key} position={position} text={box.text} format={box}
        {...(box.layout?.rotation === undefined ? {} : { rotation: box.layout.rotation })} />;
    })}
  </div>;
}
