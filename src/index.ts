/**
 * locale-atlas: locale data by country and currency. Countries (ISO 3166-1, with their emoji, languages,
 * currencies, calling codes, domains, continents, time zones and native names), currencies (ISO 4217 and the market's
 * own, with three symbols each), collections of countries (regions, blocs, sanctions), names in ten languages, and a
 * square, circle-ready flag for each region.
 *
 * ```ts
 * import { country, countryNamed, currency, flagUrl, supported } from "locale-atlas";
 * import es from "locale-atlas/names/es";
 *
 * country("UY")?.callingCodes;       // ["+598"]
 * countryNamed("Alemania")?.code;    // "DE"
 * currency("UYU")?.symbols.local;    // "$"
 * es.country("BR");                  // "Brasil"
 * flagUrl("UY");                     // "https://cdn.jsdelivr.net/npm/locale-atlas@<version>/flags/UY.svg"
 * supported({ include: ["mercosur"] }).map((c) => c.code);
 * ```
 *
 * Each part is its own module (`locale-atlas/countries`, `/named`, `/currencies`, `/collections`, `/flags`, `/names`,
 * and each language's `/names/<tag>`) and the package has no side effects, so a bundler keeps only the modules a page
 * uses: the flag functions alone are a few kilobytes, a lookup brings its whole table (`country()` every country's
 * record, `countryNamed()` every name's key too), and no language's names come with this module. With no dependencies and plain ESM, it runs in Node 22.13+, Deno, Bun,
 * Workers, bundlers, and the browser straight from jsDelivr (where a page that shows only flags imports
 * `dist/flags.js`, not this module).
 */
export { countries, country, TZDB_VERSION, type Continent, type Country, type CountryCode, type NativeName, type Status } from "./countries.ts";
export { countryNamed } from "./named.ts";
export { currencies, currency, type Currency, type CurrencyCode, type CurrencyKind, type Symbols } from "./currencies.ts";
export {
  collection,
  collections,
  COLLECTIONS_AS_OF,
  supported,
  type Collection,
  type CollectionId,
  type CollectionKind,
  type SupportedOptions,
} from "./collections.ts";
export { language, languages, names, type Language, type Names } from "./names.ts";
export {
  currencyFlagUrl,
  currencyRegion,
  flagPath,
  flagUrl,
  hasFlag,
  regions,
  type FlagUrlOptions,
  type Region,
} from "./flags.ts";
/** This package's version, the one `flagUrl` pins its URLs to. */
export { VERSION } from "./version.ts";
