/**
 * Collections: named sets of countries, so an app can serve some and leave others out. Regions (southern-cone,
 * latin-america, …), blocs and currency areas (mercosur, eu, eurozone, …) and each authority's sanctions (the US, the
 * EU, the UN, by the threshold each definition states), each with its definition, members, the day it was last checked
 * and its sources.
 *
 * ```ts
 * import { supported } from "locale-atlas";
 *
 * supported({ include: ["latin-america"], exclude: ["sanctions-us-comprehensive"] }).map((c) => c.code);
 * ```
 *
 * Sanctions change: `asOf` says when a collection was last checked. Treat them as a starting point that a lawyer
 * confirms, not as advice.
 */
import { countries, country, type Country, type CountryCode } from "./countries.ts";
import { DETAILS } from "./data/collection-details.ts";
import { COLLECTIONS_AS_OF, MEMBERS, type CollectionId } from "./data/collections.ts";
import type { CollectionKind } from "./types.ts";

export type { CollectionId, CollectionKind };

/** The day the collections were last checked against their sources ("2026-12-03"). */
export { COLLECTIONS_AS_OF };

/** A collection. Frozen, and the same object every time it is asked for. */
export interface Collection {
  /** Its id, lower case and hyphenated: "latin-america", "sanctions-us-comprehensive". */
  readonly id: CollectionId;
  readonly kind: CollectionKind;
  /** What puts a country in it, in English (its name in a language is `Names.collection(id)`). */
  readonly definition: string;
  /** Its members' codes, sorted. */
  readonly members: readonly CountryCode[];
  /** Its members, as `country()` gives them. */
  readonly countries: readonly Country[];
  readonly notes: readonly string[];
  /** The day its members were last checked against its sources: "2026-12-03". */
  readonly asOf: string;
  readonly sources: readonly string[];
  /** How often its members change: "stable" for a continent, more for a bloc or a sanctions list. */
  readonly volatility: string;
}

let all: readonly Collection[] | undefined;

/** Every collection, in data/collections.json's order. */
export function collections(): readonly Collection[] {
  return (all ??= Object.freeze(
    DETAILS.map((c) => {
      const members = MEMBERS[c.id as CollectionId];
      return Object.freeze({
        id: c.id as CollectionId,
        kind: c.kind,
        definition: c.definition,
        members: Object.freeze([...members]),
        countries: Object.freeze(members.map((m) => country(m))),
        notes: Object.freeze([...c.notes]),
        asOf: c.asOf,
        sources: Object.freeze([...c.sources]),
        volatility: c.volatility,
      });
    }),
  ));
}

/** A collection's members by its id, in any case; null for an id the package does not have. */
function membersOf(id: unknown): readonly CountryCode[] | null {
  if (typeof id !== "string") return null;
  const lower = id.toLowerCase();
  return Object.hasOwn(MEMBERS, lower) ? MEMBERS[lower as CollectionId] : null;
}

/** A collection by its id ("mercosur", in any case); null for one the package does not have. */
export function collection(id: CollectionId): Collection;
export function collection(id: string | null | undefined): Collection | null;
export function collection(id: string | null | undefined): Collection | null {
  if (typeof id !== "string") return null;
  const lower = id.toLowerCase();
  return collections().find((c) => c.id === lower) ?? null;
}

/** What `supported` keeps. */
export interface SupportedOptions {
  /**
   * The collections whose members it starts from. Left out, it starts from every ISO 3166-1 country and Kosovo: all but
   * the exceptionally reserved codes (EU, UN, AC, CP, DG, EA, IC, TA). An empty list starts from none, so a list built
   * from settings that comes out empty serves nobody rather than everybody.
   */
  readonly include?: readonly (CollectionId | (string & {}))[] | null;
  /** The collections whose members it leaves out, whichever collection brought them in. */
  readonly exclude?: readonly (CollectionId | (string & {}))[] | null;
}

/**
 * The countries an app serves: the members of the collections it includes (or, with `include` left out, every
 * country), less the members of those it excludes, sorted by code. An id the package does not have throws a RangeError:
 * it never silently keeps or drops a country.
 *
 * ```ts
 * supported({ include: ["mercosur"] });                          // Argentina, Bolivia, Brazil, Paraguay, Uruguay
 * supported({ exclude: ["sanctions-us-comprehensive"] });        // every country but those
 * supported({ include: [] });                                    // none
 * ```
 */
export function supported(options: SupportedOptions = {}): readonly Country[] {
  // Only the members: a bundle that filters countries brings no collection's definition, notes or sources.
  const pick = (ids: readonly string[]) =>
    ids.flatMap((id) => {
      const members = membersOf(id);
      if (members === null) throw new RangeError(`locale-atlas: no collection "${id}" (collections() lists them)`);
      return members;
    });
  const exclude = new Set<string>(pick(options.exclude ?? []));
  const base =
    options.include === undefined || options.include === null
      ? countries().filter((c) => c.status !== "exceptionally-reserved")
      : [...new Set(pick(options.include))].sort().map((code) => country(code));
  return Object.freeze(base.filter((c) => !exclude.has(c.code)));
}
