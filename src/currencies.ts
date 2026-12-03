/**
 * Currencies: ISO 4217's in use, those without an ISO code that the market or a central bank quotes (CNH, GGP, FOK,
 * Uruguay's UI, UP and UR…), and the withdrawn ones the market still quotes (HRK, BGN…), each with its numeric code,
 * minor units, three symbols, the countries that use it and the region whose flag stands for it.
 *
 * ```ts
 * import { currency } from "locale-atlas";
 *
 * currency("UYU")?.symbols;    // { code: "UYU", international: "$U", local: "$" }
 * currency("usd")?.minorUnits; // 2
 * currency("UI")?.iso;         // false: Uruguay's Unidad Indexada, isoEquivalent "UYI"
 * ```
 */
import type { CountryCode } from "./data/countries.ts";
import { CURRENCIES, type CurrencyCode, type CurrencyKind } from "./data/currencies.ts";
import type { NativeName } from "./types.ts";

export type { CurrencyCode, CurrencyKind };

/** The three ways to write a currency, from the most to the least explicit. */
export interface Symbols {
  /** Its code, unambiguous anywhere: "USD", "UYU". */
  readonly code: string;
  /** The symbol that tells it apart from others written alike: "US$", "$U", "CN¥", "€"; the code where there is none. */
  readonly international: string;
  /** The symbol its own country writes, which may be another's too: "$", "¥", "€". */
  readonly local: string;
}

/** A currency. Frozen, and the same object every time it is asked for. */
export interface Currency {
  /** ISO 4217 alphabetic code, or the market's where ISO has none (CNH, GGP, UI): upper case. */
  readonly code: CurrencyCode;
  /** ISO 4217 numeric code, three digits as a string: "858"; null for a code ISO has not given one. */
  readonly numeric: string | null;
  /** Digits after the decimal point: 2 for UYU, 0 for JPY and PYG, 3 for KWD; null where ISO gives none (XAU, XDR). */
  readonly minorUnits: number | null;
  /** Whether the code is ISO 4217's. */
  readonly iso: boolean;
  /**
   * What it is: "national", "supranational" (EUR, XAF), "fund" (UYI, CLF), "metal" (XAU), "offshore" (CNH),
   * "local-issue" (GGP, FOK: notes of a territory at par with another's), "unit-of-account" (UI, UP, UR), or
   * "historic" (withdrawn, kept because the market still quotes it).
   */
  readonly kind: CurrencyKind;
  /** The ISO code a non-ISO one stands for: CNH → CNY, GGP → GBP, UI → UYI; null otherwise. */
  readonly isoEquivalent: CurrencyCode | null;
  readonly symbols: Symbols;
  /** Its names in the languages of the places that use it: [{ lang: "es", name: "peso uruguayo" }]. */
  readonly nativeNames: readonly NativeName[];
  /**
   * The places where it is used or issued, sorted: every country that lists it among its `currencies`, and for a fund
   * code, a unit of account, a local issue or an offshore code, the country it belongs to.
   */
  readonly countries: readonly CountryCode[];
  /**
   * The region whose flag stands for it, its issuer's ("USD" → "US", "EUR" → "EU", "CNH" → "CN"); null for a
   * currency of several places (XAF, XPF) or of none (XDR, XAU, UI). The flag functions' `currencyRegion` is the
   * same region wherever the package has a flag drawn for it, and null where it has none yet.
   */
  readonly flagRegion: CountryCode | null;
}

const made = new Map<string, Currency>();

function make(code: CurrencyCode): Currency {
  let c = made.get(code);
  if (c) return c;
  const r = CURRENCIES[code];
  c = Object.freeze({
    code,
    numeric: r.numeric,
    minorUnits: r.minorUnits,
    iso: r.iso,
    kind: r.kind,
    isoEquivalent: r.isoEquivalent as CurrencyCode | null,
    symbols: Object.freeze({ code, international: r.symbols.international, local: r.symbols.local }),
    nativeNames: Object.freeze(r.nativeNames.map((n) => Object.freeze({ lang: n.lang, name: n.name }))),
    countries: Object.freeze([...r.countries]) as readonly CountryCode[],
    flagRegion: r.flag as CountryCode | null,
  });
  made.set(code, c);
  return c;
}

/**
 * A currency by its alphabetic code, in any case ("UYU", "uyu", "UI"); null for one the package does not know, and for
 * a numeric code ("858"), which `currencies().find((c) => c.numeric === "858")` finds.
 */
export function currency(code: CurrencyCode): Currency;
export function currency(code: string | null | undefined): Currency | null;
export function currency(code: string | null | undefined): Currency | null {
  if (typeof code !== "string" || !/^[A-Za-z]{2,3}$/.test(code)) return null;
  const upper = code.toUpperCase();
  return Object.hasOwn(CURRENCIES, upper) ? make(upper as CurrencyCode) : null;
}

let all: readonly Currency[] | undefined;

/** Every currency the package knows, sorted by code. */
export function currencies(): readonly Currency[] {
  return (all ??= Object.freeze((Object.keys(CURRENCIES) as CurrencyCode[]).map(make)));
}
