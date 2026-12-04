/**
 * Countries: every region code ISO 3166-1 assigns (249), Kosovo's XK, and the codes it reserves for places and bodies
 * that are not countries (EU, UN, AC, CP, DG, EA, IC, TA), each with its ISO codes, emoji flag, languages, currencies,
 * calling codes, internet domain, continent, IANA time zones and its names in its own languages.
 *
 * ```ts
 * import { country } from "locale-atlas";
 *
 * country("UY")?.currencies;   // ["UYU"]
 * country("uy")?.emoji;        // "🇺🇾"
 * country("URY")?.code;        // "UY": an alpha-3 or numeric code ("858") finds it too
 * country("ZZ");               // null
 * ```
 *
 * Names in a language are their own modules (`locale-atlas/names/es`), so a page in one language carries one. They,
 * and the flags, take a country's alpha-2 code: `country(code)?.code` gives it for any other. A country by its name
 * ("Alemania", "Ivory Coast") is `countryNamed`'s, in `locale-atlas/named`.
 */
import { COUNTRIES, TZDB_VERSION, type CountryCode } from "./data/countries.ts";
import type { CurrencyCode } from "./data/currencies.ts";
import type { Continent, NativeName, Status } from "./types.ts";

export type { Continent, CountryCode, NativeName, Status };

/** The IANA time zone database release `Country.timezones` are from ("2026f"). */
export { TZDB_VERSION };

/** A country, or a region ISO 3166-1 gives a code to. Frozen, and the same object every time it is asked for. */
export interface Country {
  /** ISO 3166-1 alpha-2, upper case: "UY". */
  readonly code: CountryCode;
  /** ISO 3166-1 alpha-3: "URY"; null for XK and the exceptionally reserved codes. */
  readonly alpha3: string | null;
  /** ISO 3166-1 numeric, three digits as a string: "858", "076"; null where alpha3 is. */
  readonly numeric: string | null;
  /** Where ISO 3166-1 stands on the code. */
  readonly status: Status;
  /** The emoji flag: the code as two regional indicator symbols, "🇺🇾" (a platform without the flag shows the letters). */
  readonly emoji: string;
  /** The continent it is on; null for UN. */
  readonly continent: Continent | null;
  /** Its official languages, BCP 47 tags: ["es"], ["de", "fr", "it", "rm"]. */
  readonly languages: readonly string[];
  /** The currencies in use there, ISO 4217 codes (or the package's, for a currency ISO has none for): ["UYU"]. */
  readonly currencies: readonly CurrencyCode[];
  /** Its international calling codes, with the plus: ["+598"]; ["+1", …] areas share one. Empty where it has none. */
  readonly callingCodes: readonly string[];
  /** Its internet country-code domain, with the dot: ".uy"; null where it has none of its own. */
  readonly tld: string | null;
  /** The IANA time zones of the region, as the tzdb lists them for it ("America/Montevideo"); `TZDB_VERSION` says which release. */
  readonly timezones: readonly string[];
  /** Its names in its own official languages: [{ lang: "es", name: "Uruguay" }]. */
  readonly nativeNames: readonly NativeName[];
}

const made = new Map<string, Country>();
let alpha3: Map<string, CountryCode> | undefined;
let numeric: Map<string, CountryCode> | undefined;

function make(code: CountryCode): Country {
  let c = made.get(code);
  if (c) return c;
  const r = COUNTRIES[code];
  c = Object.freeze({
    code,
    alpha3: r.alpha3,
    numeric: r.numeric,
    status: r.status,
    emoji: String.fromCodePoint(0x1f1e6 + code.charCodeAt(0) - 65, 0x1f1e6 + code.charCodeAt(1) - 65),
    continent: r.continent,
    languages: Object.freeze([...r.languages]),
    currencies: Object.freeze([...r.currencies]) as readonly CurrencyCode[],
    callingCodes: Object.freeze([...r.callingCodes]),
    tld: r.tld,
    timezones: Object.freeze([...r.timezones]),
    nativeNames: Object.freeze(r.nativeNames.map((n) => Object.freeze({ lang: n.lang, name: n.name }))),
  });
  made.set(code, c);
  return c;
}

/** The code a country is known by (alpha-2, alpha-3 or numeric, in any case), as its alpha-2; null when none is. */
function countryCode(code: string | null | undefined): CountryCode | null {
  if (typeof code !== "string") return null;
  if (/^[A-Za-z]{2}$/.test(code)) {
    const upper = code.toUpperCase();
    return Object.hasOwn(COUNTRIES, upper) ? (upper as CountryCode) : null;
  }
  if (/^[A-Za-z]{3}$/.test(code)) {
    alpha3 ??= new Map(Object.entries(COUNTRIES).flatMap(([k, r]) => (r.alpha3 ? [[r.alpha3, k as CountryCode]] : [])));
    return alpha3.get(code.toUpperCase()) ?? null;
  }
  if (/^\d{3}$/.test(code)) {
    numeric ??= new Map(Object.entries(COUNTRIES).flatMap(([k, r]) => (r.numeric ? [[r.numeric, k as CountryCode]] : [])));
    return numeric.get(code) ?? null;
  }
  return null;
}

/**
 * A country by its ISO 3166-1 code, alpha-2 ("UY"), alpha-3 ("URY") or numeric ("858"), in any case; null for a code
 * the package does not know.
 */
export function country(code: CountryCode): Country;
export function country(code: string | null | undefined): Country | null;
export function country(code: string | null | undefined): Country | null {
  const c = countryCode(code);
  return c === null ? null : make(c);
}

let all: readonly Country[] | undefined;

/** Every country the package knows, sorted by code: the 249 of ISO 3166-1, XK, and the exceptionally reserved codes. */
export function countries(): readonly Country[] {
  return (all ??= Object.freeze((Object.keys(COUNTRIES) as CountryCode[]).map(make)));
}
