import type { PlayedAnswers } from '@party/contracts';
import { safeName } from './files.js';
import { makeZip } from './zip.js';

/**
 * Every answer of a played game as an Excel workbook: a row per player (or team), a column per question. This is the
 * shape Who wrote this? and the quiz about a player read (room-extras/before-answers-file.ts), so a file saved now can be
 * played in a later game. Excel rather than CSV: it opens the same in every country's Excel, and what a player typed is
 * always text, never a formula.
 */
export const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
/** The names' column. In English in every language: the reader above finds the names by this word. */
const NAME = 'Name';
/** The most characters Excel takes in one cell. */
const MAX_CELL = 32_000;

const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const OFFICE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006';
const relation = (type: string, target: string) => `${HEAD}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${OFFICE}/${type}" Target="${target}"/></Relationships>`;

/** Text as XML takes it: without the control characters that would make Excel refuse the file. */
const xmlText = (text: string) => text.slice(0, MAX_CELL)
  // eslint-disable-next-line no-control-regex
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** A column's letters, from 0: A, B, …, Z, AA. */
const letters = (column: number): string => (column >= 26 ? letters(Math.floor(column / 26) - 1) : '') + String.fromCharCode(65 + column % 26);

/** The table's rows: the questions on top, then everyone with their answers. A question asked twice gets a number. */
export function answerRows({ questions, rows }: PlayedAnswers): string[][] {
  const seen = new Map<string, number>();
  const titles = questions.map(question => {
    const title = question.replace(/\s+/g, ' ').trim(); const count = (seen.get(title) ?? 0) + 1; seen.set(title, count);
    return count > 1 ? `${title} (${count})` : title;
  });
  return [[NAME, ...titles], ...rows.map(row => [row.name, ...row.answers.map(answer => answer ?? '')])];
}

export function answersWorkbook(answers: PlayedAnswers): Blob {
  const sheet = answerRows(answers).map((row, index) => `<row r="${index + 1}">${row.map((cell, column) => cell
    ? `<c r="${letters(column)}${index + 1}" t="inlineStr"><is><t xml:space="preserve">${xmlText(cell)}</t></is></c>` : '').join('')}</row>`).join('');
  const files: Record<string, string> = {
    '[Content_Types].xml': `${HEAD}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
    '_rels/.rels': relation('officeDocument', 'xl/workbook.xml'),
    'xl/workbook.xml': `${HEAD}<workbook xmlns="${MAIN}" xmlns:r="${OFFICE}"><sheets><sheet name="Answers" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': relation('worksheet', 'worksheets/sheet1.xml'),
    'xl/worksheets/sheet1.xml': `${HEAD}<worksheet xmlns="${MAIN}"><sheetData>${sheet}</sheetData></worksheet>`,
  };
  const encoder = new TextEncoder();
  return new Blob([makeZip(Object.entries(files).map(([name, text]) => ({ name, data: encoder.encode(text) })))], { type: XLSX_TYPE });
}
/** The game's name and the day it was played, so next year's file never replaces this one. */
export const answersFileName = ({ title, endedAt }: PlayedAnswers) => `${safeName(title, 'game')} ${endedAt.slice(0, 10)}.xlsx`;
