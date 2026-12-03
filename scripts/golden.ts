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
 * US's comprehensive sanctions; Latin America without them); and the flag lookups for every code.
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
import { format } from "./data.ts";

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
  };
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
