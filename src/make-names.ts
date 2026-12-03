/**
 * What the names stand on: a language's `Names` from its tables (each `src/names/<tag>.ts` that scripts/data.ts writes
 * makes its own with `makeNames`), and the language matching every platform does alike (`negotiate`). Not an entry
 * point: `locale-atlas/names` and each `locale-atlas/names/<tag>` are.
 */
import type { Language } from "./data/languages.ts";

/**
 * One language's names: a country's by its alpha-2 code, a currency's by its code, in any case, and a collection's by
 * its id.
 */
export interface Names {
  /** The language they are in: "es", "pt-BR", "zh-Hant". */
  readonly language: Language;
  /**
   * A country's name by its alpha-2 code in any case ("UY" → "Uruguay", "EU" too); null for any other string. For an
   * alpha-3 or numeric code, ask `country(code)?.code` first.
   */
  country(code: string | null | undefined): string | null;
  /** A currency's name by its code in any case ("UYU" → "peso uruguayo"); null for any other string. */
  currency(code: string | null | undefined): string | null;
  /** A collection's name by its id in any case ("mercosur" → "Mercosur"); null for any other string. */
  collection(id: string | null | undefined): string | null;
}

type Table = Readonly<Record<string, string>>;

/** A language's `Names`, from its tables: what scripts/data.ts writes in src/names/<tag>.ts. */
export function makeNames(
  language: string,
  tables: { readonly countries: Table; readonly currencies: Table; readonly collections: Table },
): Names {
  const find = (table: Table, key: string | null | undefined, upper: boolean) => {
    if (typeof key !== "string") return null;
    const k = upper ? key.toUpperCase() : key.toLowerCase();
    return Object.hasOwn(table, k) ? table[k]! : null;
  };
  return Object.freeze({
    language: language as Language,
    country: (code: string | null | undefined) => find(tables.countries, code, true),
    currency: (code: string | null | undefined) => find(tables.currencies, code, true),
    collection: (id: string | null | undefined) => find(tables.collections, id, false),
  });
}

/**
 * The tag of `available` that serves best a user who prefers `preferred` (BCP 47 tags, the first preferred most): the
 * first one matched by its exact tag, then its script, then its region, then the language alone; English when none
 * matches. Chinese reads Traditional in Taiwan, Hong Kong and Macao and Simplified elsewhere unless its script says;
 * Mandarin (`cmn`) is Chinese, and Cantonese (`yue`) is Chinese read Traditional, unless its script says otherwise or
 * it is mainland China's. Swift's `LocaleAtlas.language(for:)` and Kotlin's `LocaleAtlas.language` take the same steps.
 */
export function negotiate(preferred: readonly string[], available: readonly string[]): string {
  const subtags = (tag: string) => tag.replace(/_/g, "-").split("-");
  for (const raw of preferred) {
    if (typeof raw !== "string") continue;
    const parts = subtags(raw);
    let lang = parts[0]!.toLowerCase();
    if (!/^[a-z]{2,3}$/.test(lang)) continue;
    const exact = available.find((a) => a.toLowerCase() === parts.join("-").toLowerCase());
    if (exact) return exact;
    const rest = parts.slice(1);
    let script = rest.find((p) => /^[A-Za-z]{4}$/.test(p))?.toLowerCase();
    const region = rest.find((p) => /^([A-Za-z]{2}|\d{3})$/.test(p))?.toUpperCase();
    if (lang === "yue") script ??= region === "CN" ? "hans" : "hant";
    if (lang === "yue" || lang === "cmn") lang = "zh";
    const same = available.filter((a) => subtags(a)[0]!.toLowerCase() === lang);
    if (!same.length) continue;
    if (lang === "zh") script ??= region === "TW" || region === "HK" || region === "MO" ? "hant" : "hans";
    const by = (test: (p: string) => boolean) => same.find((a) => subtags(a).slice(1).some(test));
    return (
      (script && by((p) => p.toLowerCase() === script)) ||
      (region && by((p) => p.toUpperCase() === region)) ||
      same.find((a) => subtags(a).length === 1) ||
      same[0]!
    );
  }
  return available.includes("en") ? "en" : available[0]!;
}
