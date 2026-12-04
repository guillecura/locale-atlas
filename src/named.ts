/**
 * A country by its name: in any of the package's ten languages, in one of its own languages, or by one of its aliases
 * (a former name, its official name, ISO's form of it, a common short form), in any case, with or without accents.
 *
 * ```ts
 * import { countryNamed } from "locale-atlas/named";
 *
 * countryNamed("Uruguay")?.code;          // "UY"
 * countryNamed("alemania")?.code;         // "DE"
 * countryNamed("Côte d'Ivoire")?.code;    // "CI", and "Cote d'Ivoire", "Ivory Coast"
 * countryNamed("U.S.A.")?.code;           // "US"
 * countryNamed("UY");                     // null: a code, not a name (country("UY") takes codes)
 * ```
 *
 * The names' table comes with this module only (and with the main module, which brings every table).
 */
import { country, type Country, type CountryCode } from "./countries.ts";
import { NAMED } from "./data/named.ts";
import { nameKey } from "./name-key.ts";

let index: Map<string, CountryCode> | undefined;

/**
 * A country by a name of it: its name in any of the package's languages, a native name, or an alias (Turkey,
 * Czech Republic, UAE, "Korea, Republic of"), matched in any case, without accents, apostrophes or full stops, with
 * "St" for "Saint", "&" for "and", and without "the". Null for a name the package doesn't have, for a name of two
 * countries (data/ambiguous-names.json lists them), and for a code: `country()` takes codes.
 */
export function countryNamed(name: string | null | undefined): Country | null {
  if (typeof name !== "string") return null;
  const key = nameKey(name);
  if (key === "") return null;
  if (!index) {
    index = new Map();
    for (const code of Object.keys(NAMED) as CountryCode[]) for (const k of NAMED[code].split("|")) index.set(k, code);
  }
  const code = index.get(key);
  return code === undefined ? null : country(code);
}
