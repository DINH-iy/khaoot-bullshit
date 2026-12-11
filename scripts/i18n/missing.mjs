// Which texts of the app's own screens still need translating: `npm run texts:missing [language]`.
// Lists, per language (or only the one given), the keys in apps/web/src/i18n/texts.json that have no version in that
// language or whose version is still word for word the English. A report only: the app shows English until then.
import { readFile } from 'node:fs/promises';

const file = JSON.parse(await readFile(new URL('../../apps/web/src/i18n/texts.json', import.meta.url), 'utf8'));
const wanted = process.argv[2];
const others = Object.keys(file.languages).filter(language => language !== 'en');
if (wanted && !others.includes(wanted)) {
  console.error(`Unknown language "${wanted}". texts.json has: ${others.join(', ')} (English is the source).`);
  process.exit(1);
}
for (const language of wanted ? [wanted] : others) {
  const missing = [], same = [];
  for (const [key, text] of Object.entries(file.texts)) {
    if (!text[language]?.trim()) missing.push(key);
    else if (text[language] === text.en) same.push(key);
  }
  console.log(`\n${file.languages[language]} (${language}): ${missing.length} missing, ${same.length} still the English, of ${Object.keys(file.texts).length}`);
  if (wanted) {
    for (const key of missing) console.log(`  missing     ${key}`);
    for (const key of same) console.log(`  as English  ${key}`);
  }
}
if (!wanted) console.log('\nName a language for the keys, e.g. npm run texts:missing nl');
