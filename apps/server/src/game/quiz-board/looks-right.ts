/**
 * Whether a typed answer looks right, so the host only has to change what the app got wrong. Capitals, accents, points,
 * spaces and a word like "the" in front do not count, and a longer word may have a small typing mistake; numbers must be
 * the same. The author may give more right answers, with a / between them.
 */
const ARTICLES = /^(?:the|an?|de|het|een|der|die|das|ein|eine|un|una|o) (?=.)/;
const plain = (text: string) => text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/&/g, ' and ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(ARTICLES, '');

/** How many letters to add, drop or change to get from one word to the other; stops counting above `most`. */
function distance(a: string, b: string, most: number): number {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next.push(Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)));
    row = next;
  }
  return row[b.length]!;
}

/** Null when the author gave no answer: only the host can tell. */
export function looksRight(typed: string, answer: string | undefined): boolean | null {
  if (!answer) return null;
  const given = plain(typed); const wanted = [answer, ...answer.split('/')].map(plain).filter(Boolean);
  if (!wanted.length) return typed.trim() === answer.trim();
  return wanted.some(right => {
    if (given === right || given.replaceAll(' ', '') === right.replaceAll(' ', '')) return true;
    if (/\p{N}/u.test(given + right)) return false;
    const most = right.length >= 9 ? 2 : right.length >= 5 ? 1 : 0; return most > 0 && distance(given, right, most) <= most;
  });
}
