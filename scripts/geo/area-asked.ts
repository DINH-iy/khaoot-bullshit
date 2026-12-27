import type { PlaceNames } from '../../packages/contracts/src/geo/packs.js';

/**
 * How Paint it asks for an area: “Paint the Sahara”, “Male den Himalaya aus”. Only what differs from the area's name; a
 * language left out uses the name as it is (Romanian names carry their article themselves). German in the accusative.
 */
const THE = 'neQ208643 neQ76034 neQ192583 neQ1286 neQ5474 neQ35600 neQ5477 neQ5451 neQ5456 neQ5463 neQ147304 neQ602925 neQ560549 neQ12707 neQ932289 neQ244451 neQ60140 neQ31945 neQ42070 neQ6583 neQ604846 neQ12837 neQ179842 neQ669037 neQ192626 neQ234796 neQ118350 neQ165481 neQ928 neQ85377 neQ38272 neQ37056 neQ488266 neQ993 neQ18758 neQ966943 neQ656985 neQ319288 neQ167021 neQ5955 neQ293713 neQ214284 neQ842139 neQ26813923 neQ161750 neQ5472 neQ5469 neQ187871 neQ130135 neQ93332 neQ929910 neQ920070 neQ4558 neQ156684 neQ28809720 neQ575516 neQ23945221 neQ599529 neQ756832 neCentralLowlands neQ208347 neQ141501 neQ184382 neQ192305 neQ118899 neQ155197 neQ560198 neQ169966 neQ1908889 neQ40556 neQ23522 neQ169132 neQ229269 neQ375816 neQ47700 neQ2016601 neQ186233 neQ157286 neQ3827 neQ119285 neQ216533 neQ131377 neQ14314106 neQ464909 neQ326896 neQ181528 neQ145165 neQ172691 neQ339162 neQ172702 neQ184364 neQ47141'.split(' ');
/** Islands and lands that go without an article in Dutch, and without one in German. */
const NL_BARE = new Set('neQ37394 neQ3359409 neQ35942 neQ21195 neQ27617163 neQ27611 neQ797 neQ5428 neQ669037 neQ710 neQ68740 neQ17 neQ664 neQ993 neQ18758 neQ51614 neQ1507'.split(' '));
const DE_BARE = new Set('neQ37394 neQ3359409 neQ35942 neQ21195 neQ27617163 neQ27611 neQ797 neQ5428 neQ710 neQ68740 neQ17 neQ664 neQ993 neQ51614 neQ1507'.split(' '));
/** Dutch names with *het*; every other one has *de*. */
const NL_HET = new Set('neQ76034 neQ192583 neQ147304 neQ932289 neQ244451 neQ60140 neQ31945 neQ12837 neQ179842 neQ37056 neQ488266 neQ966943 neQ656985 neQ319288 neQ167021 neQ214284 neQ842139 neQ130135 neQ929910 neQ156684 neQ575516 neQ118899 neQ155197 neQ169966 neQ604846'.split(' '));
const DE = {
  den: 'neQ208643 neQ76034 neQ35600 neQ5477 neQ5451 neQ60140 neQ23945221 neQ5955 neQ161750 neQ5472 neQ5469 neQ187871 neQ130135 neQ208347 neQ169966 neQ169132 neQ85377 neQ23522 neQ38684 neQ12630 neQ180531 neQ34675 neQ41430 neQ61304 neQ131217',
  das: 'neQ560549 neQ932289 neQ244451 neQ179842 neQ966943 neQ656985 neQ319288 neQ167021 neQ293713 neQ214284 neQ575516 neQ118899 neQ155197 neQ560198 neQ1908889 neQ40556 neQ166 neQ33254 neQ37660 neQ58705 neQ1247 neQ5484 neQ23406 neQ41602 neQ4918 neQ82931 neQ27092 neQ47545 neQ37960 neQ45341 neQ44725',
};
/** Where the name itself is not right after “Paint …” (a name in capitals, a note in brackets, an English name). */
const OWN: Record<string, Partial<PlaceNames>> = {
  neQ33254: { de: 'die Tasmansee' }, neQ23522: { de: 'die Balkanhalbinsel' }, neQ40556: { de: 'das Horn von Afrika' },
  neQ192583: { de: 'die Great Dividing Range' }, neQ5456: { nl: 'de Andes' }, neQ5463: { nl: 'de Rocky Mountains', de: 'die Rocky Mountains' },
  neQ12707: { nl: 'de Great Plains', de: 'die Great Plains' }, neQ60140: { de: 'den Indischen Subkontinent' }, neQ27617163: { nl: 'Indochina', en: 'mainland Southeast Asia' },
  neQ5474: { de: 'den Tian Shan', nl: 'de Tiensjan' }, neQ604846: { nl: 'het Western Plateau', de: 'das Western Plateau' }, neQ23945221: { nl: 'de Sahel', de: 'den Sahel' },
  neCentralLowlands: { nl: 'de Central Lowlands', de: 'die Central Lowlands' }, neQ966943: { nl: 'het Grote Bekken' }, neQ85377: { de: 'den Kanadisch-Arktischen Archipel' },
  neQ179842: { de: 'das Hochland von Tibet' }, neQ842139: { de: 'die Annamitische Kordillere' }, neQ192305: { de: 'die Indus-Ganges-Ebene' }, neQ1359850: { nl: 'de Hongersteppe', de: 'die Hungersteppe', ro: 'Betpak-Dala' },
  neQ599529: { de: 'die Pontisch-Kaspische Steppe' }, neQ184382: { de: 'die Pampa' }, neQ141501: { nl: 'de Llanos', de: 'die Llanos' }, neQ375816: { nl: 'de Caatinga', de: 'die Caatinga' },
  neQ169132: { nl: 'de Punjab' }, neQ229269: { en: "the Rub' al Khali", nl: 'de Rub al Khali', de: 'die Rub al-Chali' }, neQ208347: { nl: 'de Gran Chaco' }, neQ169966: { de: 'das Hochland von Dekkan' },
  neQ131377: { de: 'die Namib' }, neQ41573: { de: 'die Biskaya' }, neQ3040: { de: 'die Hudson Bay' }, neQ37040: { de: 'die Baffin Bay' }, neQ1908889: { nl: 'het plateau van Mato Grosso' }, neQ4558: { nl: 'de Cascade Range' },
  neQ920070: { nl: 'de Coast Mountains', de: 'die Coast Mountains' }, neQ5469: { nl: 'de Karakoram' }, neQ234796: { de: 'die Line Islands' }, neQ664: { nl: 'Nieuw-Zeeland' },
  neQ669037: { en: 'the West Indies' }, neQ147304: { de: 'die Nordchinesische Ebene' }, neQ28809720: { de: 'die Nordostchinesische Ebene' },
  grpbenelux: { en: 'the Benelux' }, grpmaghreb: { de: 'den Maghreb' }, grpcaucasus: { de: 'den Südkaukasus' }, 'grpsouthern-cone': { de: 'den Südkegel' },
};
const SEA = /\b(Sea|Gulf)\b|^Bay of\b/;
/** A German name after its article: das Schwarze Meer, den Persischen Golf, die Britischen Inseln. */
const bent = (article: string, name: string) => article === 'das' ? name.replace(/\b(\p{L}+)es(?= \p{L})/gu, '$1e') : article === 'den' ? name.replace(/\b(\p{L}+)er(?= \p{L})/gu, '$1en') : /Inseln$/.test(name) ? name.replace(/\b(\p{L}+)e(?= )/gu, '$1en') : name;
const the = new Set(THE); const den = new Set(DE.den.split(' ')); const das = new Set(DE.das.split(' '));

/** The names of an area as the question says them, or undefined when every language uses the plain name. */
export function askedNames(id: string, names: PlaceNames): Partial<PlaceNames> | undefined {
  const own = OWN[id] ?? {}; const asked: Partial<PlaceNames> = {};
  if (!id.startsWith('grp')) {
    const sea = SEA.test(names.en);
    if (sea || the.has(id)) asked.en = `the ${names.en}`;
    if (!NL_BARE.has(id) && names.nl) asked.nl = `${NL_HET.has(id) ? 'het' : 'de'} ${names.nl.replace(/^de /, '')}`;
    if (!DE_BARE.has(id) && names.de) { const article = den.has(id) ? 'den' : das.has(id) ? 'das' : 'die'; asked.de = `${article} ${bent(article, names.de)}`; }
    // No name of its own in that language: the English one, with that language's article.
    if (!NL_BARE.has(id) && !names.nl) asked.nl = `de ${names.en}`;
    if (!DE_BARE.has(id) && !names.de) asked.de = `${den.has(id) ? 'den' : das.has(id) ? 'das' : 'die'} ${names.en}`;
  }
  const all = { ...asked, ...own };
  for (const [language, name] of Object.entries(all)) if (name === (names[language as 'en'] ?? names.en)) delete all[language as 'en'];
  return Object.keys(all).length ? all : undefined;
}
