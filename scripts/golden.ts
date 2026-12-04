/**
 * test/golden.json: what the JavaScript API answers for a sample of questions, which the Swift and Kotlin tests ask
 * their own API and must answer alike. `npm test` fails when the file is not what the API answers now, so data/ and
 * the three platforms cannot drift apart unseen.
 *
 *   node scripts/golden.ts            # after npm run data (which runs it)
 *   node scripts/golden.ts --check
 *
 * The sample: lookups of countries and currencies by every kind of code, in any case, and of codes that are none;
 * names in every language (of countries, currencies and collections, and of codes names do not take); language
 * negotiation; every collection, and lookups of one by id; `supported` with `include` left out and empty, with each
 * collection included, with the sanctions excluded, and as the README and the examples ask it (every country but the
 * US's comprehensive sanctions; Latin America without them); the flag lookups for every code; and countries by name,
 * each with its key: the names the README promises, names written every way (case, accents, spaces and punctuation,
 * "the", "St", "&", an acute accent for an apostrophe, fullwidth letters, a dotted capital I, Greek capitals ending in
 * Σ), names that are none, and every name the index is made of, each in every language, native and alias, as written
 * in data/, so Swift and Kotlin take the key of every one of them as the web does.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  collection,
  collections,
  countries,
  country,
  currencies,
  currency,
  currencyRegion,
  hasFlag,
  language,
  languages,
  supported,
  TZDB_VERSION,
  COLLECTIONS_AS_OF,
  type Country,
  type Currency,
} from "../src/index.ts";
import { countryNamed } from "../src/named.ts";
import { nameKey } from "../src/name-key.ts";
import { format, load } from "./data.ts";

export const FILE = "test/golden.json";
const ROOT = new URL("../", import.meta.url);

export const COUNTRY_QUERIES = [
  "UY", "uy", "Uy", "URY", "ury", "858", "076", "US", "CN", "TW", "HK", "CH", "GB", "IN", "ZA", "BR", "AR", "PS", "VA",
  "XK", "EU", "UN", "AC", "IC", "AQ", "BQ", "KP", "ZZ", "XX", "", " UY", "UYU", "000", "8580",
];
export const CURRENCY_QUERIES = [
  "UYU", "uyu", "usd", "EUR", "XAF", "XOF", "XCD", "CNY", "CNH", "JPY", "KWD", "CHF", "XAU", "XDR", "UYI", "UYW", "UI",
  "ui", "UP", "UR", "GGP", "FOK", "HRK", "BGN", "ANG", "XCG", "XPF", "ZZZ", "", "UY", "U", "UYUU",
];
// Names take a country's alpha-2 code only: URY, 858 and " uy" are null on every platform.
export const NAME_QUERIES = {
  countries: ["UY", "us", "DE", "CN", "TW", "XK", "EU", "UN", "ZZ", "URY", "858", " uy", ""],
  currencies: ["UYU", "usd", "EUR", "CNY", "UI", "HRK", "ZZZ", "858", ""],
};
export const LANGUAGE_QUERIES: string[][] = [
  ["es-UY"], ["es_UY"], ["es-419"], ["ES"], ["pt-BR"], ["pt-PT"], ["pt"], ["fr-CA", "en"], ["de-AT"], ["it-CH"], ["ru"],
  ["ar-EG"], ["zh"], ["zh-CN"], ["zh-SG"], ["zh-TW"], ["zh-HK"], ["zh-MO"], ["zh-Hant"], ["zh-Hant-CN"], ["zh-Hans-TW"],
  ["zh_Hant_HK"], ["en-GB"], ["ja-JP", "ko", "es"], ["ja-JP"], ["sr-Latn-RS", "de"], ["*"], [""], ["x-private", "fr"], [],
  ["yue"], ["yue-HK"], ["yue-Hant-HK"], ["yue-Hans"], ["yue-CN"], ["cmn"], ["cmn-TW"], ["cmn-Hant"], ["cmn-Hans-CN"],
];

// Countries by name: what the README and the tests promise, then names written every way, then names of none.
export const NAMED_QUERIES = [
  // Aliases: former, official, ISO's and short names.
  "Turkey", "Czech Republic", "Russian Federation", "United States of America", "UAE", "Great Britain",
  "Netherlands (Kingdom of the)", "Ivory Coast", "Cape Verde", "Republic of The Gambia", "Republic of Korea",
  "Korea, Republic of", "Brunei Darussalam", "Syrian Arab Republic", "Islamic Republic of Iran",
  "Lao People's Democratic Republic", "State of Palestine", "United Republic of Tanzania", "People's Republic of China",
  "Holy See (Vatican City State)", "Moldova, Republic of", "Micronesia, Federated States of",
  "The Republic of North Macedonia", "Congo (Kinshasa)", "Congo (Brazzaville)", "St. Lucia", "St Kitts and Nevis",
  "St. Vincent and the Grenadines", "Arabia Saudita", "Congo (RD)", "Micronesia", "República Checa", "Vaticano", "Congo",
  // Afghanistan by both its names; Ireland by its description; the forms of ISO's list, with commas and brackets.
  "Islamic Republic of Afghanistan", "República Islámica de Afganistán", "Islamic Emirate of Afghanistan",
  "Republic of Ireland", "Micronesia (Federated States of)", "Iran, Islamic Republic of", "Korea (the Republic of)",
  // The Falklands by the names of both sides, the UN's Spanish one among them; an article Spanish writes is no "the".
  "Falklands", "Malvinas Islands", "Malvinas", "malvinas", "Islas Malvinas (Falkland)", "Las Malvinas",
  // Names in the languages and native names.
  "Türkiye", "United States", "United Kingdom", "Czechia", "Côte d'Ivoire", "Cote d'Ivoire", "South Korea", "Russia",
  "The Gambia", "The Netherlands", "U.S.", "U.S.A.", "Uruguay", "uruguay", "URUGUAY", "Alemania", "Deutschland",
  "Allemagne", "Германия", "德国", "德國", "ألمانيا",
  // Every way to write one: case, accents dropped and added, spaces and punctuation.
  "uRuGuAy", "CÔTE D'IVOIRE", "Turquia", "Peru", "Perú", "Pérou", "Mexico", "Méxicó", "Brasíl", "  united   states  ",
  "United-Kingdom", "united kingdom!!", "(Uruguay)", "Uruguay,", "...Uruguay...", "Uruguay\t", "\nUruguay",
  "Co\u0302te d'Ivoire", "Côte d’Ivoire", "Cote d‘Ivoire", "Côte dʼIvoire", "Cote d`Ivoire", "Côte d´Ivoire",
  "Cote d\u00b4Ivoire", "Cote dIvoire", "Côte-d'Ivoire",
  // "The" before a name or inside it.
  "the Bahamas", "Bahamas", "THE GAMBIA", "The United Kingdom", "Republic of the Congo", "Democratic Republic of the Congo",
  "Democratic Republic of Congo", "democratic republic of THE congo",
  // St, St., Ste and &.
  "St Lucia", "ST. LUCIA", "Ste-Lucie", "Ste. Lucie", "Sainte-Lucie", "St. Pierre & Miquelon", "St Barthélemy",
  "St. Helena, Ascension & Tristan da Cunha", "Trinidad & Tobago", "Antigua & Barbuda", "Bosnia & Herzegovina",
  "St Kitts & Nevis", "Saint Vincent & the Grenadines", "Trinidad&Tobago",
  // Fullwidth letters, a ligature, a dotted capital I, Greek capitals ending in Σ, a final sigma written as σ.
  "ＵＲＵＧＵＡＹ", "Ｊａｐａｎ", "ﬁji", "İTALİA", "İsland", "İNDİA", "ΚΥΠΡΟΣ", "κυπροσ", "Κύπρος", "ΕΛΛΑΔΑ", "Kıbrıs",
  "РОССИЯ", "\u212Aenya", "United\u00A0States", "United\u3000States", "United \u0301States",
  // Marks of every kind inside a word: an enclosing circle (Me) goes as the accents do.
  "Uru\u20DDguay",
  // Letters past U+FFFF, each one code point: one NFKD keeps stays in the key, so Uruguay with it is no name; 𝕌 is U.
  "Uruguay\u{20000}", "\u{10400}Uruguay", "\u{1D54C}ruguay",
  // ʻ is an apostrophe too, as Uzbek writes it; the joiners go, not split a word; the tatweel is a letter (Lm).
  "Oʻzbekiston", "O'zbekiston", "O‘zbekiston", "Ozbekiston", "OʻZBEKISTON", "ශ්\u200Dරී ලංකාව", "ශ්රී ලංකාව",
  "ශ්\u200Cරී ලංකාව", "ألم\u0640انيا",
  // None: codes, a part of a name, words, nothing; an apostrophe written as a space; Kıbrıs in capitals, which lower
  // case as kibris, not kıbrıs, the same in every locale.
  "Cote d Ivoire", "KIBRIS", "Korea", "America", "Taiwan (Province of China)", "Taiwan, Province of China", "UY", "uy", "XX", "URY", "858", "Uruguay Uruguay", "Uruguayo", "Saint",
  "St", "Ste", "the", "The", "THE", "&", ".", "'", "-", "", "   ", "\u00b4", "Côte",
];

export function countryJson(c: Country | null) {
  if (c === null) return null;
  return {
    code: c.code, alpha3: c.alpha3, numeric: c.numeric, status: c.status, emoji: c.emoji, continent: c.continent,
    languages: c.languages, currencies: c.currencies, callingCodes: c.callingCodes, tld: c.tld, timezones: c.timezones,
    nativeNames: c.nativeNames,
  };
}

export function currencyJson(c: Currency | null) {
  if (c === null) return null;
  return {
    code: c.code, numeric: c.numeric, minorUnits: c.minorUnits, iso: c.iso, kind: c.kind, isoEquivalent: c.isoEquivalent,
    symbols: c.symbols, nativeNames: c.nativeNames, countries: c.countries, flagRegion: c.flagRegion,
  };
}

/** What the JavaScript API answers now. */
export async function golden() {
  const { names } = await import("../src/index.ts");
  const ids = collections().map((c) => c.id);
  const sanctions = collections().filter((c) => c.kind === "sanctions").map((c) => c.id);
  // `include: null` is include left out (every country); `include: []` includes nothing.
  const queries: { include: string[] | null; exclude: string[] }[] = [
    { include: null, exclude: [] },
    { include: [], exclude: [] },
    ...ids.map((id) => ({ include: [id], exclude: [] })),
    { include: null, exclude: sanctions },
    // The README's and the examples' questions.
    { include: null, exclude: ["sanctions-us-comprehensive"] },
    { include: ["latin-america"], exclude: ["sanctions-us-comprehensive"] },
    { include: ids.slice(0, 2), exclude: ids.slice(2, 3) },
    { include: ids.slice(0, 1), exclude: ids.slice(0, 1) },
  ];
  const collectionQueries = [...ids, ids[0]!.toUpperCase(), `${ids[0]} `, "no-such-collection", ""];
  const named: Record<string, Record<"countries" | "currencies" | "collections", Record<string, string | null>>> = {};
  for (const tag of languages) {
    const n = await names(tag);
    named[tag] = {
      countries: Object.fromEntries(NAME_QUERIES.countries.map((q) => [q, n.country(q)])),
      currencies: Object.fromEntries(NAME_QUERIES.currencies.map((q) => [q, n.currency(q)])),
      collections: Object.fromEntries(collectionQueries.map((q) => [q, n.collection(q)])),
    };
  }
  return {
    counts: { countries: countries().length, currencies: currencies().length },
    tzdb: TZDB_VERSION,
    collectionsAsOf: COLLECTIONS_AS_OF,
    languages: [...languages],
    countries: Object.fromEntries(COUNTRY_QUERIES.map((q) => [q, countryJson(country(q))])),
    currencies: Object.fromEntries(CURRENCY_QUERIES.map((q) => [q, currencyJson(currency(q))])),
    names: named,
    language: LANGUAGE_QUERIES.map((preferred) => ({ preferred, language: language(preferred) })),
    collections: collections().map((c) => ({
      id: c.id, kind: c.kind, definition: c.definition, members: c.members, countries: c.countries.map((x) => x.code),
      notes: c.notes, asOf: c.asOf, sources: c.sources, volatility: c.volatility,
    })),
    collection: Object.fromEntries(collectionQueries.map((q) => [q, collection(q)?.id ?? null])),
    supported: [
      ...queries.map((q) => ({ ...q, codes: supported(q).map((c) => c.code) })),
      { include: ["no-such-collection"], exclude: [], codes: null },
      { include: [], exclude: ["no-such-collection"], codes: null },
    ],
    currencyRegion: Object.fromEntries(currencies().map((c) => [c.code, currencyRegion(c.code)])),
    hasFlag: countries().filter((c) => hasFlag(c.code)).map((c) => c.code),
    named: [...new Set([...NAMED_QUERIES, ...indexNames()])].map((name) => ({ name, key: nameKey(name), code: countryNamed(name)?.code ?? null })),
  };
}

/** Every name the index is made of, as data/ writes it: each language's, each native name and each alias, sorted. */
export function indexNames(): string[] {
  const d = load();
  return [
    ...new Set([
      ...Object.values(d.names).flatMap((n) => Object.values(n.countries)),
      ...Object.values(d.countries).flatMap((c) => c.nativeNames.map((n) => n.name)),
      ...Object.values(d.aliases).flatMap((list) => list.map((a) => a.name)),
    ]),
  ].sort();
}

export const render = async () => format(await golden());

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const text = await render();
  const target = new URL(FILE, ROOT);
  let now = "";
  try {
    now = readFileSync(target, "utf8");
  } catch {}
  if (process.argv.includes("--check")) {
    if (now !== text) {
      console.error(`${FILE} is not what the API answers: run node scripts/golden.ts`);
      process.exit(1);
    }
  } else if (now !== text) writeFileSync(target, text);
  console.log(JSON.stringify({ file: FILE, changed: now !== text }));
}
