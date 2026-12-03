/**
 * The records src/data/ holds, as scripts/data.ts writes them from data/: the shapes the Swift module and the Android
 * library read too (their JSON is the same).
 */
import type { CurrencyKind } from "./data/currencies.ts";

/** A name in one of a place's own languages: `{ lang: "es", name: "Uruguay" }`. */
export interface NativeName {
  /** A BCP 47 language tag: "es", "pt", "zh", "pap". */
  readonly lang: string;
  readonly name: string;
}

/** Where ISO 3166-1 stands on a code. */
export type Status =
  /** Assigned to a country or territory: UY, AQ, PR. */
  | "official"
  /** Not ISO's, but the one everybody uses: XK, Kosovo. */
  | "user-assigned"
  /** Reserved by ISO at someone's request, for a place or body that is not a country: EU, UN, AC, CP, DG, EA, IC, TA. */
  | "exceptionally-reserved";

/** A continent, by the convention of seven. */
export type Continent = "africa" | "antarctica" | "asia" | "europe" | "north-america" | "oceania" | "south-america";

/** What kind of collection a collection is. */
export type CollectionKind = "geographic" | "bloc" | "currency" | "sanctions" | "other";

export type { CurrencyKind };

export interface CountryRecord {
  readonly alpha3: string | null;
  readonly numeric: string | null;
  readonly status: Status;
  readonly continent: Continent | null;
  readonly languages: readonly string[];
  readonly currencies: readonly string[];
  readonly callingCodes: readonly string[];
  readonly tld: string | null;
  readonly timezones: readonly string[];
  readonly nativeNames: readonly NativeName[];
}

export interface CurrencyRecord {
  readonly numeric: string | null;
  readonly minorUnits: number | null;
  readonly iso: boolean;
  readonly kind: CurrencyKind;
  readonly isoEquivalent: string | null;
  readonly symbols: { readonly international: string; readonly local: string };
  readonly nativeNames: readonly NativeName[];
  readonly countries: readonly string[];
  readonly flag: string | null;
}

/**
 * A collection but its members, which src/data/collections.ts keeps apart (MEMBERS) so that `supported` brings none of
 * these texts; its names are each language's (`Names.collection`).
 */
export interface CollectionDetails {
  readonly id: string;
  readonly kind: CollectionKind;
  readonly definition: string;
  readonly notes: readonly string[];
  readonly asOf: string;
  readonly sources: readonly string[];
  readonly volatility: string;
}
