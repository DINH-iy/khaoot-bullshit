// Builds Territory's battle questions (page 46, board 13) once; the result is committed and ships with the server.
//
//   npm run geo:battles
//
// One file per game language in apps/server/data/battle-questions/<language>.json, with questions about every country
// that can be an answer. Nothing is fetched: everything comes from data already in the repo, each question with its
// source and year:
//   our own map     area (from our shapes), how many countries touch it, which country borders it, distances
//   GeoNames        capitals and cities, and how many people live there (place packs, CC BY 4.0: credit “GeoNames”)
//   Wikidata        landmarks and mountain heights (place packs, CC0)
// Wrong choices come from the nearest countries and are checked to be wrong. Every country gets at least three number
// questions (area, neighbours and a distance always exist), so a battle can always end. It prints what it left out and why.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { decodeCountries, type CountryTopology } from '../../packages/contracts/src/geo/topology.js';
import { COUNTRY_DATA } from '../../packages/contracts/src/geo/countries-data.js';
import type { PackPlace, PlacePackFile } from '../../packages/contracts/src/geo/packs.js';
import { geoDistanceKm, type GeoOutline } from '../../packages/contracts/src/minigames/where-in-the-world/geo.js';

const ROOT = new URL('../../', import.meta.url).pathname;
const OUT = join(ROOT, 'apps/server/data/battle-questions');
const PACKS = join(ROOT, 'apps/server/data/place-packs');
const LANGUAGES = ['en', 'nl', 'de', 'ro'] as const;
type Language = typeof LANGUAGES[number];
const YEAR = 2026;

const TEXTS: Record<Language, Record<string, string>> = {
  en: { countryFar: 'How far is it from the middle of {country} to the middle of {other}, in km?', area: 'How big is {country}, in km²?', neighbours: 'How many countries border {country} on land?', capitalPeople: 'How many people live in {capital}?',
    capitalFar: 'How far is it from {capital} to {other}, in km?', highest: 'How high is {mountain}, in metres?', capital: 'What is the capital of {country}?',
    borders: 'Which of these countries borders {country}?', city: 'Which of these cities is in {country}?', landmark: 'Which of these is in {country}?', where: 'Where is {place}?' },
  nl: { countryFar: 'Hoe ver is het van het midden van {country} naar het midden van {other}, in km?', area: 'Hoe groot is {country}, in km²?', neighbours: 'Aan hoeveel landen grenst {country} over land?', capitalPeople: 'Hoeveel mensen wonen er in {capital}?',
    capitalFar: 'Hoe ver is het van {capital} naar {other}, in km?', highest: 'Hoe hoog is {mountain}, in meter?', capital: 'Wat is de hoofdstad van {country}?',
    borders: 'Welk van deze landen grenst aan {country}?', city: 'Welke van deze steden ligt in {country}?', landmark: 'Welke hiervan ligt in {country}?', where: 'Waar ligt {place}?' },
  de: { countryFar: 'Wie weit ist es von der Mitte von {country} bis zur Mitte von {other}, in km?', area: 'Wie groß ist {country}, in km²?', neighbours: 'An wie viele Länder grenzt {country} an Land?', capitalPeople: 'Wie viele Menschen leben in {capital}?',
    capitalFar: 'Wie weit ist es von {capital} nach {other}, in km?', highest: 'Wie hoch ist {mountain}, in Metern?', capital: 'Was ist die Hauptstadt von {country}?',
    borders: 'Welches dieser Länder grenzt an {country}?', city: 'Welche dieser Städte liegt in {country}?', landmark: 'Was davon liegt in {country}?', where: 'Wo liegt {place}?' },
  ro: { countryFar: 'Cât de departe este de la mijlocul țării {country} la mijlocul țării {other}, în km?', area: 'Cât de mare este {country}, în km²?', neighbours: 'Cu câte țări se învecinează {country} pe uscat?', capitalPeople: 'Câți oameni locuiesc în {capital}?',
    capitalFar: 'Cât de departe este de la {capital} la {other}, în km?', highest: 'Cât de înalt este {mountain}, în metri?', capital: 'Care este capitala țării {country}?',
    borders: 'Care dintre aceste țări se învecinează cu {country}?', city: 'Care dintre aceste orașe se află în {country}?', landmark: 'Care dintre acestea se află în {country}?', where: 'Unde se află {place}?' },
};

interface Question { id: string; country: string; kind: 'number' | 'choice' | 'pin'; text: string; number?: number; unit?: string; choices?: string[]; at?: [number, number]; source: string; year: number }

const pack = async (key: string) => (JSON.parse(await readFile(join(PACKS, `${key}.json`), 'utf8')) as PlacePackFile).places;
const [capitals, cities, landmarks, mountains] = await Promise.all([pack('capitals'), pack('world-cities'), pack('landmarks'), pack('mountains')]);
const topology = JSON.parse(await readFile(join(ROOT, 'packages/contracts/data/countries.topo.json'), 'utf8')) as { hi: CountryTopology };
const shapes = new Map(decodeCountries(topology.hi).map(shape => [shape.code, shape.outline]));

/** An area on the sphere in km² (rings in lon/lat; holes taken off). */
function ringKm2(ring: readonly (readonly number[])[]): number {
  let sum = 0; const rad = Math.PI / 180;
  for (let index = 0; index < ring.length - 1; index++) { const [lon1, lat1] = ring[index]!; const [lon2, lat2] = ring[index + 1]!; sum += (lon2! - lon1!) * rad * (2 + Math.sin(lat1! * rad) + Math.sin(lat2! * rad)); }
  return Math.abs(sum * 6371.0088 * 6371.0088 / 2);
}
function areaKm2(outline: GeoOutline): number {
  const polygons = outline.type === 'Polygon' ? [outline.coordinates] : outline.coordinates;
  return polygons.reduce((total, rings) => total + ringKm2(rings[0]!) - rings.slice(1).reduce((holes, ring) => holes + ringKm2(ring), 0), 0);
}
const round = (value: number) => { const digits = Math.max(0, Math.floor(Math.log10(Math.max(1, value))) - 2); const step = 10 ** digits; return Math.round(value / step) * step; };

const answerable = COUNTRY_DATA.filter(country => country.answer && country.kind === 'country');
const byCode = new Map(COUNTRY_DATA.map(country => [country.code, country]));
const near = (code: string) => answerable.filter(other => other.code !== code).sort((a, b) => geoDistanceKm(byCode.get(code)!.label, a.label) - geoDistanceKm(byCode.get(code)!.label, b.label)).map(other => other.code);
const capitalsOf = (code: string) => capitals.filter(place => place.country === code).sort((a, b) => (b.people ?? 0) - (a.people ?? 0));
const biggestCity = (code: string) => cities.filter(place => place.country === code && !capitals.some(capital => capital.id === place.id)).sort((a, b) => (b.people ?? 0) - (a.people ?? 0))[0];
const firstLandmark = (code: string) => landmarks.filter(place => place.country === code).sort((a, b) => a.level - b.level)[0];
const highestMountain = (code: string) => mountains.filter(place => place.country === code && place.metres).sort((a, b) => b.metres! - a.metres!)[0];
const nameIn = (place: PackPlace, language: Language) => place.names[language] ?? place.names.en;
const fill = (text: string, values: Record<string, string>) => text.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? key);

const left: string[] = [];
await mkdir(OUT, { recursive: true });
const built = new Map<Language, Question[]>();
for (const language of LANGUAGES) {
  const texts = TEXTS[language]; const questions: Question[] = [];
  for (const country of answerable) {
    const code = country.code; const name = country.names[language] ?? country.names.en;
    const add = (question: Omit<Question, 'country' | 'year'>) => questions.push({ ...question, country: code, year: YEAR });
    const outline = shapes.get(code);
    if (outline) add({ id: `${code}-area`, kind: 'number', text: fill(texts.area!, { country: name }), number: round(areaKm2(outline)), unit: 'km2', source: 'our own map' });
    else if (language === 'en') left.push(`${code}: no shape, no area question`);
    add({ id: `${code}-neighbours`, kind: 'number', text: fill(texts.neighbours!, { country: name }), number: country.neighbours.length, unit: 'count', source: 'our own map' });
    const own = capitalsOf(code); const capital = own[0];
    if (capital) {
      const capitalName = nameIn(capital, language);
      if (capital.people) add({ id: `${code}-capital-people`, kind: 'number', text: fill(texts.capitalPeople!, { capital: capitalName }), number: capital.people, unit: 'people', source: 'GeoNames' });
      // The nearest other capital (of a country that can be an answer).
      const other = capitals.filter(place => place.country !== code && answerable.some(entry => entry.code === place.country)).sort((a, b) => geoDistanceKm({ lat: capital.at[0], lon: capital.at[1] }, { lat: a.at[0], lon: a.at[1] }) - geoDistanceKm({ lat: capital.at[0], lon: capital.at[1] }, { lat: b.at[0], lon: b.at[1] }))[0];
      if (other) add({ id: `${code}-capital-far`, kind: 'number', text: fill(texts.capitalFar!, { capital: capitalName, other: nameIn(other, language) }),
        number: Math.round(geoDistanceKm({ lat: capital.at[0], lon: capital.at[1] }, { lat: other.at[0], lon: other.at[1] })), unit: 'km', source: 'our own map' });
      // A country with more than one capital (Bolivia, South Africa) gets no “what is its capital?”: it would have two right answers.
      if (own.length === 1) {
        const wrong = near(code).flatMap(next => { const list = capitalsOf(next); return list.length === 1 ? [nameIn(list[0]!, language)] : []; }).filter(entry => entry !== capitalName).slice(0, 3);
        if (wrong.length === 3) add({ id: `${code}-capital`, kind: 'choice', text: fill(texts.capital!, { country: name }), choices: [capitalName, ...wrong], source: 'GeoNames' });
      } else if (language === 'en') left.push(`${code}: ${own.length} capitals, no capital choice`);
      add({ id: `${code}-capital-pin`, kind: 'pin', text: fill(texts.where!, { place: capitalName }), at: capital.at, source: 'GeoNames' });
    } else {
      // No capital in the pack (Vatican City): the distance between the middles of the country and its nearest one.
      const other = near(code)[0]!; const otherName = byCode.get(other)!.names[language] ?? byCode.get(other)!.names.en;
      add({ id: `${code}-country-far`, kind: 'number', text: fill(texts.countryFar!, { country: name, other: otherName }), number: Math.round(geoDistanceKm(country.label, byCode.get(other)!.label)), unit: 'km', source: 'our own map' });
      if (language === 'en') left.push(`${code}: no capital in the pack, no capital questions`);
    }
    const mountain = highestMountain(code);
    if (mountain) add({ id: `${code}-highest`, kind: 'number', text: fill(texts.highest!, { mountain: nameIn(mountain, language) }), number: mountain.metres!, unit: 'm', source: 'Wikidata' });
    if (country.neighbours.length) {
      const right = [...country.neighbours].sort((a, b) => near(code).indexOf(a) - near(code).indexOf(b))[0]!;
      const wrong = near(code).filter(next => !country.neighbours.includes(next)).slice(0, 3);
      const named = (entry: string) => byCode.get(entry)!.names[language] ?? byCode.get(entry)!.names.en;
      add({ id: `${code}-borders`, kind: 'choice', text: fill(texts.borders!, { country: name }), choices: [named(right), ...wrong.map(named)], source: 'our own map' });
    }
    const city = biggestCity(code);
    if (city) {
      const wrong = near(code).flatMap(next => { const other = biggestCity(next); return other ? [nameIn(other, language)] : []; }).filter(entry => entry !== nameIn(city, language)).slice(0, 3);
      if (wrong.length === 3) add({ id: `${code}-city`, kind: 'choice', text: fill(texts.city!, { country: name }), choices: [nameIn(city, language), ...wrong], source: 'GeoNames' });
      add({ id: `${code}-city-pin`, kind: 'pin', text: fill(texts.where!, { place: nameIn(city, language) }), at: city.at, source: 'GeoNames' });
    }
    const landmark = firstLandmark(code);
    if (landmark) {
      const wrong = near(code).flatMap(next => { const other = firstLandmark(next); return other ? [nameIn(other, language)] : []; }).filter(entry => entry !== nameIn(landmark, language)).slice(0, 3);
      if (wrong.length === 3) add({ id: `${code}-landmark`, kind: 'choice', text: fill(texts.landmark!, { country: name }), choices: [nameIn(landmark, language), ...wrong], source: 'Wikidata' });
      add({ id: `${code}-landmark-pin`, kind: 'pin', text: fill(texts.where!, { place: nameIn(landmark, language) }), at: landmark.at, source: 'Wikidata' });
    }
    const numbers = questions.filter(question => question.country === code && question.kind === 'number').length;
    if (numbers < 3) throw new Error(`${code} has only ${numbers} number questions`);
  }
  built.set(language, questions);
}
// A choice whose answer is in its own question (“What is the capital of Djibouti?”) gives itself away: left out in every language.
const giveaway = new Set([...built.values()].flatMap(list => list.filter(question => question.choices && question.text.toLowerCase().includes(question.choices[0]!.toLowerCase())).map(question => question.id)));
left.push(...[...giveaway].sort().map(id => `${id}: the answer is in the question`));
for (const [language, questions] of built) {
  const kept = questions.filter(question => !giveaway.has(question.id));
  await writeFile(join(OUT, `${language}.json`), `${JSON.stringify({ checked: `${YEAR}-12-23`, language, questions: kept })}\n`);
  console.log(`${language}: ${kept.length} questions about ${answerable.length} countries`);
}
console.log(`Left out (${left.length}):\n  ${left.join('\n  ')}`);
