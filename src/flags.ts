/**
 * The flags: which regions have one, each currency's region, and where a region's flag is, in this package and on
 * jsDelivr.
 *
 * A flag is a file, `flags/<REGION>.svg`: 512 x 512, the flag cropped to a square (from its centre, its hoist or its
 * fly, whichever keeps its emblem) that a circle can clip (`border-radius: 50%`). None of them is in this module,
 * which is only codes, so importing it costs a few kilobytes whatever number of flags the package has. A page shows
 * one by its URL (`flagUrl`), a bundler by importing the file (`import uy from "locale-atlas/flags/UY.svg"`), and a
 * server or a build step reads it at `flagPath` inside the package. The ids inside each SVG start with the flag's own
 * prefix (`flag-uy-`), so any number of them can be inlined in one page.
 *
 * Every function takes a region's alpha-2 code (`"UY"`, or `"EU"`) or a currency's code, in any case (`"uy"`), and
 * answers null, not an error, for a code without a flag: a list of currencies can map straight to images and leave a
 * gap where a currency has none. An alpha-3 or numeric country code is not a region here: `country(code)?.code` is.
 */
import { CURRENCY_FLAGS, REGIONS, type Region } from "./data/flags.ts";
import { VERSION } from "./version.ts";

export type { Region };

/** Every region that has a flag, sorted: ISO 3166-1 alpha-2 codes, and EU for the euro. */
export const regions: readonly Region[] = REGIONS;

/** Where `flagUrl` reads the package by default: jsDelivr's npm mirror. */
const JSDELIVR = "https://cdn.jsdelivr.net/npm/";

/** The region `code` names in upper case, if it has a flag. */
function region(code: string | null | undefined): Region | null {
  if (typeof code !== "string") return null;
  const upper = code.toUpperCase();
  return (REGIONS as readonly string[]).includes(upper) ? (upper as Region) : null;
}

/**
 * The region of a currency's flag (`"UYU"` → `"UY"`, `"eur"` → `"EU"`): its `Currency.flagRegion`, wherever the
 * package has that region's flag drawn. Null for a currency of several places (XAF, XCD, XPF) or of none (XDR, XAU,
 * and the BCU's units of account UI, UP, UR), for one whose region has no flag yet, and for any code the package does
 * not know. A small table of its own: it does not bring the currencies' data along.
 */
export function currencyRegion(code: string | null | undefined): Region | null {
  if (typeof code !== "string") return null;
  const upper = code.toUpperCase();
  return Object.hasOwn(CURRENCY_FLAGS, upper) ? (CURRENCY_FLAGS[upper] ?? null) : null;
}

/** Whether the region `code` names (in any case) has a flag. */
export function hasFlag(code: string | null | undefined): boolean {
  return region(code) !== null;
}

/**
 * The flag's file inside the package, relative to its root: `"flags/UY.svg"`. In Node, Deno and Bun,
 * `import.meta.resolve("locale-atlas/" + flagPath("UY"))` is its file URL; a site that serves a copy of `flags/` joins
 * it to that copy's base. Null when the region has no flag.
 */
export function flagPath(region: Region): string;
export function flagPath(region: string | null | undefined): string | null;
export function flagPath(code: string | null | undefined): string | null {
  const r = region(code);
  return r === null ? null : `flags/${r}.svg`;
}

/** Where `flagUrl` and `currencyFlagUrl` point. */
export interface FlagUrlOptions {
  /**
   * The package version the URL names: this one (`VERSION`) unless given, so a page shows the flags of the version it
   * was built with and a new release never changes them under it.
   */
  version?: string;
  /**
   * The npm CDN, the part of the URL before `locale-atlas@<version>/`: `https://cdn.jsdelivr.net/npm/` unless given.
   * Any mirror of npm laid out the same way works (`https://unpkg.com/`).
   */
  cdn?: string;
}

/**
 * The flag's URL on jsDelivr, pinned to this version of the package:
 * `https://cdn.jsdelivr.net/npm/locale-atlas@<version>/flags/UY.svg`. Null when the region has no flag.
 */
export function flagUrl(region: Region, options?: FlagUrlOptions): string;
export function flagUrl(region: string | null | undefined, options?: FlagUrlOptions): string | null;
export function flagUrl(code: string | null | undefined, options: FlagUrlOptions = {}): string | null {
  const path = flagPath(code);
  if (path === null) return null;
  const cdn = options.cdn ?? JSDELIVR;
  return `${cdn.endsWith("/") ? cdn : `${cdn}/`}locale-atlas@${options.version ?? VERSION}/${path}`;
}

/**
 * The URL of a currency's flag (`"UYU"` → `…/locale-atlas@<version>/flags/UY.svg`), as `flagUrl` gives it for
 * `currencyRegion(code)`. Null when the currency has no flag of its own.
 */
export function currencyFlagUrl(code: string | null | undefined, options?: FlagUrlOptions): string | null {
  return flagUrl(currencyRegion(code), options);
}
