/**
 * data/ checked, and every platform's copy of it made: the JavaScript modules in src/data/ and src/names/, and the JSON
 * the Swift module and the Android library read (clients/swift/Sources/LocaleAtlas/Resources/Data/,
 * clients/android/src/main/resources/io/localeatlas/data/). The flags' copies are scripts/platforms.py's.
 *
 *   node scripts/data.ts              # after changing data/: checks it, then writes what changed
 *   node scripts/data.ts --check      # changes nothing; fails, naming the files, if data/ breaks a rule or a copy is stale
 *   node scripts/data.ts --release    # --check, and what a release needs besides: no fixture, sources for every
 *                                     # collection, a flag for every region, no currency note with an open DOUBT, no
 *                                     # alias whose source is pending
 *
 * The rules (data/README.md says each file's shape): every field has its type, every code is well formed and sorted;
 * every reference resolves (a country's currencies, a currency's countries and flag, a collection's members, every name
 * and time zone a known code's); a country's currencies and a currency's countries agree; a flag only for legal tender
 * issued for one place (no fund code, unit of account or metal, no national currency without an ISO code, no currency
 * several places share but the euro, and the flag of a place that uses it); no two currencies with one international
 * symbol unless one is the other's market code; English names every country, currency and collection, each country as
 * it asked (ENGLISH_REQUESTED) and none starting with "The"; each language's copy is whole, English where it has no
 * name; every alias well formed and sorted (an own one's note saying so, and an own ISO form's that ISO's list did not
 * check it), none the name of another country, nor one its own country already has, nor another country's code, and
 * every country reachable by a name (`namedIndex`); and no file in data/ names what FORBIDDEN lists, nor the flag
 * drawings' repository (CREDITS_ONLY).
 */
import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { nameKey } from "../src/name-key.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

export const CONTINENTS = ["africa", "antarctica", "asia", "europe", "north-america", "oceania", "south-america"] as const;
export const STATUSES = ["official", "user-assigned", "exceptionally-reserved"] as const;
export const COLLECTION_KINDS = ["geographic", "bloc", "currency", "sanctions", "other"] as const;
/** What a currency is: data/README.md says each. */
export const CURRENCY_KINDS = [
  "national", "supranational", "fund", "metal", "offshore", "local-issue", "unit-of-account", "historic",
] as const;
/**
 * The kinds whose ISO codes are in use exactly where data/countries.json says: each lists every country that lists it,
 * and every country it lists lists it. A fund code, a unit of account, a local issue or an offshore code lists the
 * country it belongs to without that country listing it; a historic code is in use nowhere.
 */
export const RECIPROCAL_KINDS: readonly string[] = ["national", "supranational"];

export interface NativeName {
  lang: string;
  name: string;
}

/** What an alias is: data/README.md says each. */
export const ALIAS_KINDS = ["former", "official", "iso", "short"] as const;
/** How the note of an alias whose source is "own" starts, and what that of an `iso` one says besides. */
export const OWN_NOTE = "the package's own choice";
export const NOT_ISO_CHECKED = "not checked against ISO's own list";

/** One of a country's aliases in data/aliases.json: a name of it that no names file and no native name has. */
export interface AliasRecord {
  name: string;
  lang: string;
  kind: (typeof ALIAS_KINDS)[number];
  /** Where it was checked, in the notes' abbreviations (WD en alias, UN M49…); "own" with a note, or "pending" before a release. */
  source: string;
  note?: string;
}

/** The fields an alias has, and nothing else. */
const ALIAS_FIELDS = ["name", "lang", "kind", "source", "note"];

/** data/countries.json: code → this. */
export interface CountryRecord {
  alpha3: string | null;
  numeric: string | null;
  status: (typeof STATUSES)[number];
  continent: (typeof CONTINENTS)[number] | null;
  languages: string[];
  currencies: string[];
  callingCodes: string[];
  tld: string | null;
  nativeNames: NativeName[];
  wikidata?: string;
}

/** data/currencies.json: code → this. */
export interface CurrencyRecord {
  numeric: string | null;
  minorUnits: number | null;
  iso: boolean;
  kind: (typeof CURRENCY_KINDS)[number];
  isoEquivalent: string | null;
  symbols: { international: string; local: string };
  nativeNames: NativeName[];
  countries: string[];
  flag: string | null;
  wikidata?: string;
  notes: string[];
}

/** data/names/<tag>.json: a part may leave codes out (English names them), and `collections` may be left out whole. */
export interface NamesFile {
  countries: Record<string, string>;
  currencies: Record<string, string>;
  collections?: Record<string, string>;
}

/** The parts of a names file. */
export const NAME_PARTS = ["countries", "currencies", "collections"] as const;

/** data/timezones.json. */
export interface TimezonesFile {
  version: string;
  regions: Record<string, string[]>;
}

/** A collection; its name is in data/names/<tag>.json's `collections`. */
export interface CollectionRecord {
  id: string;
  kind: (typeof COLLECTION_KINDS)[number];
  definition: string;
  members: string[];
  notes: string[];
  asOf: string;
  sources: string[];
  volatility: string;
}

/** data/collections.json. */
export interface CollectionsFile {
  fixture?: true;
  asOf: string;
  collections: CollectionRecord[];
}

export interface Data {
  countries: Record<string, CountryRecord>;
  currencies: Record<string, CurrencyRecord>;
  names: Record<string, NamesFile>;
  timezones: TimezonesFile;
  collections: CollectionsFile;
  /** data/aliases.json: code → its aliases. */
  aliases: Record<string, AliasRecord[]>;
  /** The regions data/flags.json has a flag of. */
  flags: string[];
  /** Every other file in data/ (README.md, flags.json, flags/<CC>.svg) but the list this writes, by path from data/, as text. */
  others: Record<string, string>;
}

/**
 * What no file in data/ may name, by its name or its organisation's address: a locale repository the package takes
 * nothing from, not as data, source, citation or comparison. Written in pieces, so no file here spells the name.
 */
export const FORBIDDEN = /c[l]dr|unicode-org/i;

/** What only the README names (its Credits, and Develop for the checkout): the repository the flag drawings come from. */
export const CREDITS_ONLY = /region-flags/i;

/**
 * The English names countries have asked for, as ISO 3166-1's English short names have them, and Naoero, as the UN
 * has named Nauru since its 2026 change: names/en.json follows them where Wikidata's label does not.
 */
export const ENGLISH_REQUESTED: Readonly<Record<string, string>> = {
  CI: "Côte d'Ivoire", CV: "Cabo Verde", CZ: "Czechia", MK: "North Macedonia", NR: "Naoero", SZ: "Eswatini", TL: "Timor-Leste",
  TR: "Türkiye",
};

/** The kinds that are no legal tender, so never show a flag: an index or fund code, a unit of account, a metal. */
export const FLAGLESS_KINDS: readonly string[] = ["fund", "unit-of-account", "metal"];

/** A region's emoji flag: its two letters as regional indicator symbols ("UY" → 🇺🇾). */
export function emoji(code: string): string {
  return String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

/**
 * JSON as data/ keeps it: objects one key per line, except small ones of plain values (`{ "lang": "es", "name": … }`);
 * arrays of plain values on one line, wrapped at 120 columns; arrays of objects one per line.
 */
export function format(value: unknown): string {
  const plain = (v: unknown) => v === null || typeof v !== "object";
  const inline = (v: unknown): string =>
    Array.isArray(v)
      ? `[${v.map(inline).join(", ")}]`
      : v !== null && typeof v === "object"
        ? Object.keys(v).length
          ? `{ ${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${inline(x)}`).join(", ")} }`
          : "{}"
        : JSON.stringify(v);
  const go = (v: unknown, pad: string, depth: number): string => {
    if (plain(v)) return JSON.stringify(v);
    const deeper = pad + "  ";
    if (Array.isArray(v)) {
      if (!v.length) return "[]";
      if (v.every(plain)) {
        const one = inline(v);
        if (pad.length + one.length <= 100) return one;
        const out: string[] = [];
        let line = "";
        for (const item of v.map((x) => JSON.stringify(x))) {
          if (line && deeper.length + line.length + item.length + 2 > 120) (out.push(line), (line = ""));
          line = line ? `${line}, ${item}` : item;
        }
        out.push(line);
        return `[\n${out.map((l) => deeper + l).join(",\n")}\n${pad}]`;
      }
      return `[\n${v.map((x) => deeper + go(x, deeper, depth + 1)).join(",\n")}\n${pad}]`;
    }
    const entries = Object.entries(v as object);
    if (!entries.length) return "{}";
    if (depth >= 2 && entries.every(([, x]) => plain(x))) {
      const one = inline(v);
      if (pad.length + one.length <= 110) return one;
    }
    return `{\n${entries.map(([k, x]) => `${deeper}${JSON.stringify(k)}: ${go(x, deeper, depth + 1)}`).join(",\n")}\n${pad}}`;
  };
  return go(value, "", 0) + "\n";
}

const readJson = <T>(file: string, root: string): T => JSON.parse(readFileSync(join(root, file), "utf8")) as T;

/** data/ as it is on disk. */
export function load(root = ROOT): Data {
  const names: Record<string, NamesFile> = {};
  for (const f of readdirSync(join(root, "data/names")).filter((f) => f.endsWith(".json")).sort()) {
    names[f.slice(0, -5)] = readJson<NamesFile>(`data/names/${f}`, root);
  }
  const parsed = new Set([
    "countries.json", "currencies.json", "timezones.json", "collections.json", "aliases.json", AMBIGUOUS.slice("data/".length),
    ...Object.keys(names).map((t) => `names/${t}.json`),
  ]);
  const others: Record<string, string> = {};
  for (const f of readdirSync(join(root, "data"), { recursive: true, withFileTypes: true })) {
    if (!f.isFile() || f.name === ".DS_Store") continue;
    const path = join(f.parentPath, f.name).slice(join(root, "data").length + 1).split("\\").join("/");
    if (!parsed.has(path)) others[path] = readFileSync(join(root, "data", path), "utf8");
  }
  return {
    countries: readJson("data/countries.json", root),
    currencies: readJson("data/currencies.json", root),
    names,
    timezones: readJson("data/timezones.json", root),
    collections: readJson("data/collections.json", root),
    aliases: readJson("data/aliases.json", root),
    flags: Object.keys(readJson<Record<string, unknown>>("data/flags.json", root)).sort(),
    others: Object.fromEntries(Object.entries(others).sort(([a], [b]) => (a < b ? -1 : 1))),
  };
}

const sorted = (keys: string[]) => keys.every((k, i) => i === 0 || keys[i - 1]! < k);
const LANG = /^[a-z]{2,3}(-[A-Z][a-z]{3})?(-[A-Z]{2})?$/;
const SPOKEN = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;
const ZONE = /^[A-Z][A-Za-z_]+(\/[A-Za-z0-9_+-]+)+$|^UTC$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isStrings = (v: unknown): v is string[] => Array.isArray(v) && v.every((s) => typeof s === "string");
const isText = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";
const isTextOrNull = (v: unknown): v is string | null => v === null || typeof v === "string";

/** Every rule data/ breaks, as lines naming the file and the code; none when it keeps them all. */
export function validate(d: Data, { release = false } = {}): string[] {
  const errors: string[] = [];
  const err = (file: string, msg: string) => errors.push(`data/${file}: ${msg}`);
  if (!isObject(d.countries) || !isObject(d.currencies) || !isObject(d.names)) {
    return ["data/: countries.json, currencies.json and names/ are objects"];
  }
  const codes = Object.keys(d.countries);
  const money = Object.keys(d.currencies);
  const isCountry = (c: string) => Object.hasOwn(d.countries, c);
  const isCurrency = (c: string) => Object.hasOwn(d.currencies, c);
  const list = (file: string, code: string, field: string, v: unknown): string[] => {
    if (isStrings(v)) return v;
    err(file, `${code}: ${field} is not a list of strings`);
    return [];
  };
  const natives = (file: string, code: string, v: unknown) => {
    if (!Array.isArray(v)) return err(file, `${code}: nativeNames is not a list`);
    for (const n of v) if (!isObject(n) || typeof n.lang !== "string" || !SPOKEN.test(n.lang) || !isText(n.name)) err(file, `${code}: native name ${JSON.stringify(n)}`);
  };

  if (!sorted(codes)) err("countries.json", "not sorted by code");
  const alpha3 = new Map<string, string>();
  const numeric = new Map<string, string>();
  const usedIn = new Map<string, string[]>();
  for (const [code, c] of Object.entries(d.countries) as [string, unknown][]) {
    const f = "countries.json";
    if (!/^[A-Z]{2}$/.test(code)) err(f, `${code}: not a two-letter code`);
    if (!isObject(c)) {
      err(f, `${code}: not an object`);
      continue;
    }
    if (!(STATUSES as readonly unknown[]).includes(c.status)) err(f, `${code}: status ${c.status}`);
    else if ((code === "XK") !== (c.status === "user-assigned")) err(f, `${code}: status ${c.status}`);
    if (!isTextOrNull(c.alpha3) || !isTextOrNull(c.numeric)) err(f, `${code}: alpha3 and numeric are strings or null`);
    else {
      if (c.status === "official" && (c.alpha3 === null || c.numeric === null)) err(f, `${code}: official, but no alpha-3 or numeric code`);
      if (c.alpha3 !== null && !/^[A-Z]{3}$/.test(c.alpha3)) err(f, `${code}: alpha3 ${c.alpha3}`);
      if (c.numeric !== null && !/^\d{3}$/.test(c.numeric)) err(f, `${code}: numeric ${c.numeric}`);
      if (c.alpha3 !== null) alpha3.has(c.alpha3) ? err(f, `${code}: alpha3 ${c.alpha3} is ${alpha3.get(c.alpha3)}'s too`) : alpha3.set(c.alpha3, code);
      if (c.numeric !== null) numeric.has(c.numeric) ? err(f, `${code}: numeric ${c.numeric} is ${numeric.get(c.numeric)}'s too`) : numeric.set(c.numeric, code);
    }
    if (c.continent !== null && !(CONTINENTS as readonly unknown[]).includes(c.continent)) err(f, `${code}: continent ${c.continent}`);
    for (const l of list(f, code, "languages", c.languages)) if (!SPOKEN.test(l)) err(f, `${code}: language ${l}`);
    for (const m of list(f, code, "currencies", c.currencies)) {
      if (!isCurrency(m)) err(f, `${code}: currency ${m}, which data/currencies.json does not have`);
      else usedIn.set(m, [...(usedIn.get(m) ?? []), code]);
    }
    for (const p of list(f, code, "callingCodes", c.callingCodes)) if (!/^\+\d{1,7}$/.test(p)) err(f, `${code}: calling code ${p}`);
    if (c.tld !== null && !(typeof c.tld === "string" && /^\.[a-z]{2,}$/.test(c.tld))) err(f, `${code}: tld ${c.tld}`);
    if (c.wikidata !== undefined && !(typeof c.wikidata === "string" && /^Q\d+$/.test(c.wikidata))) err(f, `${code}: wikidata ${c.wikidata}`);
    natives(f, code, c.nativeNames);
  }

  if (!sorted(money)) err("currencies.json", "not sorted by code");
  for (const [code, c] of Object.entries(d.currencies) as [string, unknown][]) {
    const f = "currencies.json";
    if (!/^[A-Z]{2,3}$/.test(code)) err(f, `${code}: not a currency code`);
    if (!isObject(c)) {
      err(f, `${code}: not an object`);
      continue;
    }
    if (typeof c.iso !== "boolean") err(f, `${code}: iso ${c.iso}, not true or false`);
    if (!isTextOrNull(c.numeric)) err(f, `${code}: numeric ${c.numeric}`);
    else {
      if (typeof c.iso === "boolean" && c.iso !== (c.numeric !== null)) err(f, `${code}: iso ${c.iso} but numeric ${c.numeric}`);
      if (c.numeric !== null && !/^\d{3}$/.test(c.numeric)) err(f, `${code}: numeric ${c.numeric}`);
    }
    if (c.minorUnits !== null && !(Number.isInteger(c.minorUnits) && (c.minorUnits as number) >= 0 && (c.minorUnits as number) <= 4)) err(f, `${code}: minorUnits ${c.minorUnits}`);
    const kind = c.kind as string;
    if (!(CURRENCY_KINDS as readonly unknown[]).includes(kind)) err(f, `${code}: kind ${JSON.stringify(kind)}, not one of ${CURRENCY_KINDS.join(", ")}`);
    if (!isTextOrNull(c.isoEquivalent)) err(f, `${code}: isoEquivalent ${c.isoEquivalent}`);
    else {
      if (c.iso === true && c.isoEquivalent !== null) err(f, `${code}: an ISO code with an isoEquivalent`);
      if (c.isoEquivalent !== null && !(isCurrency(c.isoEquivalent) && (d.currencies[c.isoEquivalent] as unknown as Record<string, unknown>).iso === true)) err(f, `${code}: isoEquivalent ${c.isoEquivalent}, not an ISO code here`);
    }
    if (!isObject(c.symbols) || !isText(c.symbols.international) || !isText(c.symbols.local)) err(f, `${code}: symbols ${JSON.stringify(c.symbols)}`);
    const used = list(f, code, "countries", c.countries);
    for (const m of used) if (!isCountry(m)) err(f, `${code}: country ${m}, which data/countries.json does not have`);
    if (!sorted(used)) err(f, `${code}: countries not sorted`);
    // A country's currencies and a currency's countries agree (data/README.md, "countries and currencies").
    const listing = usedIn.get(code) ?? [];
    if (kind === "historic") {
      if (listing.length) err("countries.json", `${listing.join(" ")}: ${code}, which is historic (in use nowhere)`);
      if (used.length) err(f, `${code}: historic (in use nowhere), but countries ${used.join(" ")}`);
    } else {
      for (const m of listing) if (!used.includes(m)) err(f, `${code}: countries lacks ${m}, which data/countries.json says uses it`);
      if (c.iso === true && RECIPROCAL_KINDS.includes(kind)) {
        for (const m of used) if (isCountry(m) && !listing.includes(m)) err("countries.json", `${m}: currencies lacks ${code}, a ${kind} ISO currency data/currencies.json says ${m} uses`);
      }
    }
    if (!isTextOrNull(c.flag)) err(f, `${code}: flag ${c.flag}`);
    else {
      if (c.flag !== null && !isCountry(c.flag)) err(f, `${code}: flag ${c.flag}, which data/countries.json does not have`);
      if (release && c.flag !== null && !d.flags.includes(c.flag)) err(f, `${code}: flag ${c.flag}, which data/flags/ does not have`);
      // A flag only for legal tender (data/README.md): never a fund code's, a unit of account's or a metal's, nor a
      // national currency's without an ISO code (an unrecognised issuer's: PRB, SLS).
      if (c.flag !== null && FLAGLESS_KINDS.includes(kind)) err(f, `${code}: flag ${c.flag}, but a ${kind} code shows none`);
      if (c.flag !== null && kind === "national" && c.iso === false) err(f, `${code}: flag ${c.flag}, but a national currency without an ISO code shows none`);
      // A currency several places share shows none of theirs: only a union's own flag stands for it (EUR → EU).
      if (c.flag !== null && kind === "supranational" && isCountry(c.flag) && d.countries[c.flag]!.status !== "exceptionally-reserved") {
        err(f, `${code}: flag ${c.flag}, but a currency several places share shows none of theirs`);
      }
      // The flag is that of the place it is issued for, which uses it (or, for a local issue or an offshore code, the
      // ISO currency it stands for); a withdrawn code keeps the flag it had.
      if (c.flag !== null && kind !== "historic" && isCountry(c.flag) && isObject(d.countries[c.flag])) {
        const theirs = (d.countries[c.flag] as unknown as Record<string, unknown>).currencies;
        const uses = (m: unknown) => Array.isArray(theirs) && typeof m === "string" && theirs.includes(m);
        if (!uses(code) && !uses(c.isoEquivalent)) err(f, `${code}: flag ${c.flag}, a place that uses neither ${code} nor the ISO code it stands for`);
      }
    }
    if (release && Array.isArray(c.notes) && c.notes.some((n) => typeof n === "string" && /\bDOUBT\b/.test(n))) {
      err(f, `${code}: a note with an open DOUBT: settle it before a release`);
    }
    if (!Array.isArray(c.notes) || c.notes.some((n) => !isText(n))) err(f, `${code}: notes is not a list of notes`);
    natives(f, code, c.nativeNames);
  }

  // The international symbol tells a currency apart from others written alike: two share one only when one is the
  // other's market code (UI and UYI, UP and UYW).
  const symbolOf = new Map<string, string>();
  for (const [code, c] of Object.entries(d.currencies) as [string, unknown][]) {
    if (!isObject(c) || !isObject(c.symbols) || !isText(c.symbols.international)) continue;
    const s = c.symbols.international;
    const other = symbolOf.get(s);
    if (other === undefined) symbolOf.set(s, code);
    else if (c.isoEquivalent !== other && (d.currencies[other] as unknown as Record<string, unknown>).isoEquivalent !== code) {
      err("currencies.json", `${code}: international symbol ${s} is ${other}'s too`);
    }
  }

  const k = d.collections as unknown;
  const ids: string[] = [];
  if (!isObject(k) || !Array.isArray(k.collections)) err("collections.json", "not { asOf, collections: [...] }");
  else {
    const f = "collections.json";
    if (typeof k.asOf !== "string" || !DAY.test(k.asOf)) err(f, `asOf ${k.asOf}`);
    for (const [i, c] of (k.collections as unknown[]).entries()) {
      if (!isObject(c) || typeof c.id !== "string") {
        err(f, `collection ${i}: no id`);
        continue;
      }
      const id = c.id;
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) err(f, `id ${id}`);
      if (ids.includes(id)) err(f, `${id} twice`);
      ids.push(id);
      if (c.name !== undefined) err(f, `${id}: a name here; collections' names are in data/names/<tag>.json`);
      if (!(COLLECTION_KINDS as readonly unknown[]).includes(c.kind)) err(f, `${id}: kind ${c.kind}`);
      if (!isText(c.definition)) err(f, `${id}: no definition`);
      const members = list(f, id, "members", c.members);
      if (!members.length) err(f, `${id}: no members`);
      if (!sorted(members)) err(f, `${id}: members not sorted`);
      for (const m of members) if (!isCountry(m)) err(f, `${id}: member ${m}, which data/countries.json does not have`);
      if (!Array.isArray(c.notes) || c.notes.some((n) => !isText(n))) err(f, `${id}: notes is not a list of notes`);
      if (!Array.isArray(c.sources) || c.sources.some((s) => !isText(s))) err(f, `${id}: sources is not a list of sources`);
      else if (release && !c.sources.length) err(f, `${id}: no sources`);
      if (!isText(c.volatility)) err(f, `${id}: no volatility`);
      if (typeof c.asOf !== "string" || !DAY.test(c.asOf)) err(f, `${id}: asOf ${c.asOf}`);
    }
  }

  const en = d.names.en;
  if (!en) err("names/", "no en.json: English names every country, currency and collection");
  for (const [tag, file] of Object.entries(d.names) as [string, unknown][]) {
    const f = `names/${tag}.json`;
    if (!LANG.test(tag)) err(f, `${tag} is not a language tag (es, pt-BR, zh-Hant)`);
    if (!isObject(file)) {
      err(f, "not an object");
      continue;
    }
    for (const part of Object.keys(file)) if (!(NAME_PARTS as readonly string[]).includes(part)) err(f, `${part}: not a part of a names file (${NAME_PARTS.join(", ")})`);
    for (const [part, known] of [["countries", isCountry], ["currencies", isCurrency], ["collections", (id: string) => ids.includes(id)]] as const) {
      const table = file[part];
      if (table === undefined && part === "collections") continue;
      if (!isObject(table)) {
        err(f, `no ${part}`);
        continue;
      }
      const keys = Object.keys(table);
      if (!sorted(keys)) err(f, `${part} not sorted`);
      for (const key of keys) {
        if (!known(key)) err(f, `${part}: ${key}, ${part === "collections" ? "an id" : "a code"} data/ does not have`);
        else if (!isText(table[key])) err(f, `${part}: ${key} has no name`);
      }
    }
  }
  if (isObject(en)) {
    const named = (part: "countries" | "currencies" | "collections", key: string) => isObject(en[part]) && isText((en[part] as Record<string, unknown>)[key]);
    for (const c of codes) if (!named("countries", c)) err("names/en.json", `no name for the country ${c}`);
    // English names a country as it has asked to be named, as ISO 3166 does, and no name starts with "The", so a list
    // sorted by name has the Bahamas under B.
    const countryNames = isObject(en.countries) ? en.countries : {};
    for (const [c, name] of Object.entries(countryNames)) if (typeof name === "string" && /^The /.test(name)) err("names/en.json", `${c}: "${name}" starts with "The"`);
    for (const [c, name] of Object.entries(ENGLISH_REQUESTED)) if (isCountry(c) && countryNames[c] !== name) err("names/en.json", `${c}: not "${name}", the name it asked for`);
    for (const c of money) if (!named("currencies", c)) err("names/en.json", `no name for the currency ${c}`);
    for (const id of ids) if (!named("collections", id)) err("names/en.json", `no name for the collection ${id}`);
  }

  const tz = d.timezones as unknown;
  if (!isObject(tz) || !isObject(tz.regions)) err("timezones.json", "not { version, regions }");
  else {
    if (typeof tz.version !== "string" || !/^\d{4}[a-z]$/.test(tz.version)) err("timezones.json", `version ${tz.version}, not a tzdb release (2026f)`);
    if (!sorted(Object.keys(tz.regions))) err("timezones.json", "regions not sorted");
    for (const c of codes) if (!Object.hasOwn(tz.regions, c)) err("timezones.json", `no ${c} (an empty list if it has none)`);
    for (const [c, zones] of Object.entries(tz.regions)) {
      if (!isCountry(c)) err("timezones.json", `${c}, which data/countries.json does not have`);
      const listed = list("timezones.json", c, "its zones", zones);
      for (const z of listed) if (!ZONE.test(z)) err("timezones.json", `${c}: ${z}`);
      for (const z of new Set(listed.filter((z, i) => listed.indexOf(z) !== i))) err("timezones.json", `${c}: ${z} twice`);
    }
  }

  for (const r of d.flags) if (!isCountry(r)) err("flags.json", `${r}, which data/countries.json does not have`);

  // The aliases: well formed and sorted here; what they and the names may name, in namedIndex.
  const al = d.aliases as unknown;
  if (!isObject(al)) err("aliases.json", "not an object of codes");
  else {
    const f = "aliases.json";
    if (!sorted(Object.keys(al))) err(f, "not sorted by code");
    for (const [code, list] of Object.entries(al)) {
      if (!isCountry(code)) err(f, `${code}, which data/countries.json does not have`);
      if (!Array.isArray(list) || !list.length) {
        err(f, `${code}: not a list of aliases`);
        continue;
      }
      let previous: [string, string] | null = null;
      for (const a of list as unknown[]) {
        if (!isObject(a)) {
          err(f, `${code}: alias ${JSON.stringify(a)} is not an object`);
          continue;
        }
        const label = `${code}: ${JSON.stringify(a.name)}`;
        for (const field of Object.keys(a)) if (!ALIAS_FIELDS.includes(field)) err(f, `${label}: ${field}, not a field of an alias (${ALIAS_FIELDS.join(", ")})`);
        if (!isText(a.name)) err(f, `${label}: no name`);
        if (typeof a.lang !== "string" || !SPOKEN.test(a.lang)) err(f, `${label}: lang ${JSON.stringify(a.lang)}`);
        if (!(ALIAS_KINDS as readonly unknown[]).includes(a.kind)) err(f, `${label}: kind ${JSON.stringify(a.kind)}, not one of ${ALIAS_KINDS.join(", ")}`);
        if (!isText(a.source)) err(f, `${label}: no source`);
        if (a.note !== undefined && !isText(a.note)) err(f, `${label}: note ${JSON.stringify(a.note)}`);
        if (a.source === "own" && a.note === undefined) err(f, `${label}: the package's own (source "own"), with no note saying why`);
        else if (a.source === "own" && isText(a.note)) {
          if (!a.note.startsWith(OWN_NOTE)) err(f, `${label}: the package's own (source "own"), its note not starting "${OWN_NOTE}: "`);
          if (a.kind === "iso" && !a.note.includes(NOT_ISO_CHECKED)) err(f, `${label}: ISO's form with no source, its note not saying it was ${NOT_ISO_CHECKED}`);
        }
        if (release && a.source === "pending") err(f, `${label}: source pending: settle it before a release`);
        if (typeof a.lang === "string" && typeof a.name === "string") {
          const here: [string, string] = [a.lang, a.name];
          if (previous && !(previous[0] < here[0] || (previous[0] === here[0] && previous[1] < here[1]))) {
            err(f, `${label}: not sorted by lang, then name (after ${JSON.stringify(previous[1])})`);
          }
          previous = here;
        }
      }
    }
  }
  if (!errors.length) errors.push(...namedIndex(d).errors);

  // Nothing in data/ names what FORBIDDEN or CREDITS_ONLY lists: each file, as parsed or as text.
  const texts: [string, unknown][] = [
    ["countries.json", d.countries], ["currencies.json", d.currencies], ["timezones.json", d.timezones], ["collections.json", d.collections],
    ["aliases.json", d.aliases],
    ...Object.entries(d.names).map(([tag, n]) => [`names/${tag}.json`, n] as [string, unknown]),
    ...Object.entries(isObject(d.others) ? d.others : {}),
  ];
  for (const [file, value] of texts) {
    const text = typeof value === "string" ? value : JSON.stringify(value) ?? "";
    const found = text.match(FORBIDDEN);
    if (found) err(file, `names "${found[0]}": the package takes nothing from that repository, not even to compare`);
    const credited = text.match(CREDITS_ONLY);
    if (credited) err(file, `names "${credited[0]}": only the README's Credits and Develop name it`);
  }

  if (release) {
    if (isObject(k) && k.fixture) err("collections.json", "a fixture (test/fixtures): import the research's (scripts/import.ts)");
    const missing = codes.filter((c) => !d.flags.includes(c));
    if (missing.length) err("flags/", `no flag for ${missing.join(" ")}`);
  }
  return errors;
}

// ---- Countries by name ----------------------------------------------------------------------------------------

/** The list of the names that name two countries or more, which the index leaves out: this script writes it. */
export const AMBIGUOUS = "data/ambiguous-names.json";

/** What `countryNamed` looks names up in, and what it leaves out. */
export interface NamedIndex {
  /** Each name's key (`nameKey`) → the country it names, sorted by key. */
  index: Record<string, string>;
  /** Each key the names give to two countries or more → each of those countries → the names that give it, sorted. */
  ambiguous: Record<string, Record<string, string[]>>;
  /** Every rule the aliases and names break, as lines naming the file and the code. */
  errors: string[];
}

/**
 * The index `countryNamed` reads on every platform, from two tiers of names. The first: every country's name in every
 * language (data/names/<tag>.json) and its native names (data/countries.json); a key it gives to two countries or more
 * names neither, and is left out (AMBIGUOUS lists them). The second: data/aliases.json, each alias a key of its own
 * country's, so an alias fails whose key is one the first tier or another alias gives another country, or one its own
 * country already has, and one that is, case aside, another country's alpha-2 or alpha-3 code (as written, or as its
 * key). Every country is reached by a name.
 */
export function namedIndex(d: Data): NamedIndex {
  const errors: string[] = [];
  const err = (file: string, msg: string) => errors.push(`data/${file}: ${msg}`);
  // key → code → the names that give it.
  const tier1 = new Map<string, Map<string, Set<string>>>();
  const give = (file: string, code: string, name: unknown) => {
    if (typeof name !== "string") return;
    const key = nameKey(name);
    if (key === "") return err(file, `${code}: ${JSON.stringify(name)} has no letter or number to be found by`);
    let codes = tier1.get(key);
    if (!codes) tier1.set(key, (codes = new Map()));
    codes.set(code, (codes.get(code) ?? new Set()).add(name));
  };
  for (const [tag, file] of Object.entries(d.names)) {
    if (isObject(file) && isObject(file.countries)) for (const [code, name] of Object.entries(file.countries)) give(`names/${tag}.json`, code, name);
  }
  for (const [code, c] of Object.entries(d.countries)) {
    if (isObject(c) && Array.isArray(c.nativeNames)) for (const n of c.nativeNames as unknown[]) if (isObject(n)) give("countries.json", code, n.name);
  }

  const index = new Map<string, string>();
  const ambiguous: Record<string, Record<string, string[]>> = {};
  for (const [key, codes] of tier1) {
    if (codes.size === 1) index.set(key, [...codes.keys()][0]!);
    else ambiguous[key] = Object.fromEntries([...codes].sort(([a], [b]) => (a < b ? -1 : 1)).map(([c, names]) => [c, [...names].sort()]));
  }

  const codeOf = new Map<string, string>();
  for (const [code, c] of Object.entries(d.countries)) {
    codeOf.set(code, code);
    if (isObject(c) && typeof c.alpha3 === "string") codeOf.set(c.alpha3, code);
  }
  const aliasOf = new Map<string, string>();
  for (const [code, list] of Object.entries(isObject(d.aliases) ? d.aliases : {})) {
    if (!Array.isArray(list)) continue;
    for (const a of list as unknown[]) {
      if (!isObject(a) || typeof a.name !== "string") continue;
      const label = `${code}: ${JSON.stringify(a.name)}`;
      const key = nameKey(a.name);
      if (key === "") {
        err("aliases.json", `${label} has no letter or number to be found by`);
        continue;
      }
      const theirs = tier1.get(key);
      const others = theirs ? [...theirs.keys()].filter((c) => c !== code) : [];
      const named = (c: string) => [...theirs!.get(c)!].map((n) => JSON.stringify(n)).join(", ");
      if (others.length) err("aliases.json", `${label}: its key "${key}" is ${others.map((c) => `${c}'s (${named(c)})`).join(" and ")}`);
      else if (theirs) err("aliases.json", `${label}: ${code} has its key "${key}" already (${named(code)})`);
      const alias = aliasOf.get(key);
      if (alias !== undefined) err("aliases.json", `${label}: its key "${key}" is ${alias === code ? `another alias of ${code}'s` : `${alias}'s alias's`}`);
      else aliasOf.set(key, code);
      for (const form of new Set([a.name.toUpperCase(), key.toUpperCase()])) {
        const other = codeOf.get(form);
        if (other !== undefined && other !== code) err("aliases.json", `${label}: ${form} is ${other}'s code, not a name of ${code}`);
      }
      if (!others.length && !theirs && alias === undefined) index.set(key, code);
    }
  }

  const reached = new Set(index.values());
  for (const code of Object.keys(d.countries)) {
    if (!reached.has(code)) err("names/", `${code}: no name finds it, every one naming another country too (${AMBIGUOUS})`);
  }
  const keys = [...index.keys()].sort();
  return {
    index: Object.fromEntries(keys.map((k) => [k, index.get(k)!])),
    ambiguous: Object.fromEntries(Object.keys(ambiguous).sort().map((k) => [k, ambiguous[k]!])),
    errors,
  };
}

// ---- Every platform's copy -------------------------------------------------------------------------------------

export const SWIFT = "clients/swift/Sources/LocaleAtlas/Resources/Data";
export const ANDROID = "clients/android/src/main/resources/io/localeatlas/data";

/** The countries as the platforms read them: data/countries.json with each one's time zones, without the Wikidata id. */
function countriesCopy(d: Data) {
  return Object.fromEntries(
    Object.entries(d.countries).map(([code, c]) => [
      code,
      {
        alpha3: c.alpha3,
        numeric: c.numeric,
        status: c.status,
        continent: c.continent,
        languages: c.languages,
        currencies: c.currencies,
        callingCodes: c.callingCodes,
        tld: c.tld,
        timezones: d.timezones.regions[code] ?? [],
        nativeNames: c.nativeNames,
      },
    ]),
  );
}

/** The currencies as the platforms read them: without the Wikidata id and the notes. */
function currenciesCopy(d: Data) {
  return Object.fromEntries(
    Object.entries(d.currencies).map(([code, c]) => [
      code,
      {
        numeric: c.numeric,
        minorUnits: c.minorUnits,
        iso: c.iso,
        kind: c.kind,
        isoEquivalent: c.isoEquivalent,
        symbols: { international: c.symbols.international, local: c.symbols.local },
        nativeNames: c.nativeNames,
        countries: c.countries,
        flag: c.flag,
      },
    ]),
  );
}

/** The collections as the platforms read them: their names are in each language's names. */
function collectionsCopy(d: Data) {
  return d.collections.collections.map((c) => ({
    id: c.id,
    kind: c.kind,
    definition: c.definition,
    members: c.members,
    notes: c.notes,
    asOf: c.asOf,
    sources: c.sources,
    volatility: c.volatility,
  }));
}

/** A language's names, whole: English where it has none. */
export function namesCopy(d: Data, tag: string): Required<NamesFile> {
  const own = d.names[tag]!;
  const en = d.names.en!;
  const whole = (part: (typeof NAME_PARTS)[number], keys: string[]) =>
    Object.fromEntries(keys.map((k) => [k, own[part]?.[k] ?? en[part]![k]!]));
  return {
    countries: whole("countries", Object.keys(d.countries)),
    currencies: whole("currencies", Object.keys(d.currencies)),
    collections: whole("collections", d.collections.collections.map((c) => c.id).sort()),
  };
}

/** Each currency's flag where its region has one drawn: what `currencyRegion` answers, on every platform. */
export function currencyFlags(d: Data): Record<string, string> {
  return Object.fromEntries(
    Object.entries(d.currencies).flatMap(([code, c]) => (c.flag !== null && d.flags.includes(c.flag) ? [[code, c.flag]] : [])),
  );
}

/** JSON with one entry per line: what the clients read, and readable in a diff. */
function lines(value: Record<string, unknown> | unknown[]): string {
  const entries = Array.isArray(value)
    ? value.map((v) => JSON.stringify(v))
    : Object.entries(value).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`);
  const [open, close] = Array.isArray(value) ? ["[", "]"] : ["{", "}"];
  return `${open}\n${entries.join(",\n")}\n${close}\n`;
}

/** Items joined into lines of at most 120 characters, each indented by `indent`. */
function wrap(items: string[], indent = "  ", sep = " "): string {
  const out: string[] = [];
  let line = "";
  for (const item of items) {
    if (line && indent.length + line.length + sep.length + item.length > 120) (out.push(line), (line = ""));
    line = line ? `${line}${sep}${item}` : item;
  }
  if (line) out.push(line);
  return out.map((l) => indent + l).join("\n");
}

const HEAD = (from: string) => `// Made by scripts/data.ts from ${from}: never edit it by hand.\n`;
const LANGUAGE_NAMES: Record<string, string> = {
  ar: "Arabic", de: "German", en: "English", es: "Spanish", fr: "French", it: "Italian", ja: "Japanese", ko: "Korean",
  pt: "Portuguese", "pt-BR": "Brazilian Portuguese", ru: "Russian", "zh-Hans": "Simplified Chinese", "zh-Hant": "Traditional Chinese",
};

/** Every file this makes, by path from the root, with its text. */
export function outputs(d: Data = load()): Map<string, string> {
  const files = new Map<string, string>();
  const tags = Object.keys(d.names);
  const countries = countriesCopy(d);
  const currencies = currenciesCopy(d);
  const collections = collectionsCopy(d);
  // What every lookup but a record's needs, small enough to read first: the flags and each currency's, without
  // decoding the countries' or currencies' tables.
  const index = { tzdb: d.timezones.version, collectionsAsOf: d.collections.asOf, languages: tags, flags: d.flags, currencyFlags: currencyFlags(d) };
  const named = namedIndex(d);
  files.set(AMBIGUOUS, format(named.ambiguous));

  for (const base of [SWIFT, ANDROID]) {
    files.set(`${base}/countries.json`, lines(countries));
    files.set(`${base}/currencies.json`, lines(currencies));
    files.set(`${base}/collections.json`, lines(collections));
    files.set(`${base}/index.json`, `${JSON.stringify(index)}\n`);
    files.set(`${base}/named.json`, lines(named.index));
    for (const tag of tags) {
      const n = namesCopy(d, tag);
      files.set(
        `${base}/names/${tag}.json`,
        `{\n${NAME_PARTS.map((part) => `${JSON.stringify(part)}:${JSON.stringify(n[part])}`).join(",\n")}\n}\n`,
      );
    }
  }

  const record = (v: Record<string, unknown>) => Object.entries(v).map(([k, x]) => `  ${k}: ${JSON.stringify(x)},`).join("\n");
  files.set(
    "src/data/countries.ts",
    `${HEAD("data/countries.json and data/timezones.json")}import type { CountryRecord } from "../types.ts";

/** Every region code the package knows: ISO 3166-1 alpha-2, Kosovo's XK, and the exceptionally reserved (EU, UN, …). */
export type CountryCode =
${wrap(Object.keys(countries).map((c) => `| ${JSON.stringify(c)}`))};

/** The IANA time zone database release the time zones are from. */
export const TZDB_VERSION = ${JSON.stringify(d.timezones.version)};

export const COUNTRIES: Readonly<Record<CountryCode, CountryRecord>> = {
${record(countries)}
};
`,
  );
  files.set(
    "src/data/currencies.ts",
    `${HEAD("data/currencies.json")}import type { CurrencyRecord } from "../types.ts";

/**
 * What a currency is: a country's own ("national"), several countries' ("supranational": EUR, XAF), an index or fund
 * code beside a national one ("fund": UYI, CLF), a precious metal ("metal": XAU), the offshore market's ("offshore":
 * CNH), a territory's notes at par with another's money ("local-issue": GGP, FOK), a unit of account ("unit-of-account":
 * UI, UP, UR), or withdrawn and kept because the market still quotes it ("historic").
 */
export type CurrencyKind =
${wrap(CURRENCY_KINDS.map((k) => `| ${JSON.stringify(k)}`))};

/**
 * Every currency code the package knows: ISO 4217's in use, the market's own (CNH, GGP, …), Uruguay's units of account
 * (UI, UP, UR), and the withdrawn ones the market still quotes.
 */
export type CurrencyCode =
${wrap(Object.keys(currencies).map((c) => `| ${JSON.stringify(c)}`))};

export const CURRENCIES: Readonly<Record<CurrencyCode, CurrencyRecord>> = {
${record(currencies)}
};
`,
  );
  // The collections in two modules: their members, all `supported` needs, and the rest (definitions, notes, sources),
  // which only `collection` and `collections` bring, so a bundle that filters countries leaves the long texts out.
  files.set(
    "src/data/named.ts",
    `${HEAD("data/names/, data/countries.json and data/aliases.json")}import type { CountryCode } from "./countries.ts";

/**
 * Each country's keys (../name-key.ts), joined by "|": the keys of its names in every language, of its native names and
 * of its aliases, but those that name two countries or more (data/ambiguous-names.json). Swift and Android read the
 * same index as key → code (named.json).
 */
export const NAMED: Readonly<Record<CountryCode, string>> = {
${Object.keys(d.countries).map((c) => `  ${c}: ${JSON.stringify(Object.keys(named.index).filter((k) => named.index[k] === c).join("|"))},`).join("\n")}
};
`,
  );
  files.set(
    "src/data/collections.ts",
    `${HEAD("data/collections.json")}import type { CountryCode } from "./countries.ts";

/** Every collection's id. */
export type CollectionId =
${wrap(collections.map((c) => `| ${JSON.stringify(c.id)}`))};

/** The day the collections were last checked against their sources. */
export const COLLECTIONS_AS_OF = ${JSON.stringify(d.collections.asOf)};

/** Each collection's members, sorted, by id, in data/collections.json's order. */
export const MEMBERS: Readonly<Record<CollectionId, readonly CountryCode[]>> = {
${collections.map((c) => `  ${/^[a-z_$][\w$]*$/.test(c.id) ? c.id : JSON.stringify(c.id)}: ${JSON.stringify(c.members)},`).join("\n")}
};
`,
  );
  files.set(
    "src/data/collection-details.ts",
    `${HEAD("data/collections.json")}import type { CollectionDetails } from "../types.ts";

/** Each collection but its members (./collections.ts has them), in data/collections.json's order. */
export const DETAILS: readonly CollectionDetails[] = [
${collections.map(({ members: _, ...c }) => `  ${JSON.stringify(c)},`).join("\n")}
];
`,
  );
  files.set(
    "src/data/flags.ts",
    `${HEAD("data/flags.json and data/currencies.json")}
/** Every region that has a flag, sorted: \`flags/<Region>.svg\`. */
export const REGIONS = /* @__PURE__ */ Object.freeze([
${wrap(d.flags.map((r) => `${JSON.stringify(r)},`))}
] as const);

/** A region that has a flag: \`flags/<Region>.svg\`. */
export type Region = (typeof REGIONS)[number];

/**
 * Each currency's flag: the region whose flag it shows, or null for a currency of several countries or of none, and for
 * one whose region has no flag in this version.
 */
export const CURRENCY_FLAGS: Readonly<Record<string, Region | null>> = {
${wrap(Object.keys(d.currencies).map((code) => `${code}: ${JSON.stringify(currencyFlags(d)[code] ?? null)},`))}
};
`,
  );
  files.set(
    "src/data/languages.ts",
    `${HEAD("data/names/")}import type { Names } from "../make-names.ts";

/** The languages the package names countries, currencies and collections in: BCP 47 tags, sorted. */
export const LANGUAGES = ${JSON.stringify(tags)} as const;

/** A language the package names countries, currencies and collections in. */
export type Language = (typeof LANGUAGES)[number];

/** Each language's module, loaded only when asked for (a bundler that splits code makes each its own chunk). */
export const LOAD: { readonly [L in Language]: () => Promise<{ default: Names }> } = {
${tags.map((t) => `  ${JSON.stringify(t)}: () => import(${JSON.stringify(`../names/${t}.ts`)}),`).join("\n")}
};
`,
  );
  for (const tag of tags) {
    const n = namesCopy(d, tag);
    const own = d.names[tag]!;
    const gaps = NAME_PARTS.reduce((sum, part) => sum + Object.keys(n[part]).filter((k) => !own[part]?.[k]).length, 0);
    const key = (k: string) => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k));
    const map = (m: Record<string, string>) => Object.entries(m).map(([k, v]) => `    ${key(k)}: ${JSON.stringify(v)},`).join("\n");
    const language = LANGUAGE_NAMES[tag] ?? tag;
    files.set(
      `src/names/${tag}.ts`,
      `${HEAD(`data/names/${tag}.json${tag === "en" ? "" : " (English where it has no name)"}`)}import { makeNames, type Names } from "../make-names.ts";

/**
 * Countries', currencies' and collections' names in ${language} (${tag}): \`names.country("UY")\`,
 * \`names.currency("UYU")\`, \`names.collection("mercosur")\`.${
   gaps ? `\n * ${gaps} of them are in English, ${language} having none of its own for them here.` : ""
 }
 */
const names: Names = /* @__PURE__ */ makeNames(${JSON.stringify(tag)}, {
${NAME_PARTS.map((part) => `  ${part}: {\n${map(n[part])}\n  },`).join("\n")}
});
export default names;
`,
    );
  }
  return files;
}

/** The files this owns on disk: a language's that is no longer in data/names/ is stale. */
function owned(root: string): string[] {
  const found: string[] = [];
  for (const dir of [SWIFT, ANDROID, "src/data", "src/names", `${SWIFT}/names`, `${ANDROID}/names`]) {
    if (!existsSync(join(root, dir))) continue;
    for (const f of readdirSync(join(root, dir), { withFileTypes: true })) if (f.isFile() && f.name !== ".DS_Store") found.push(`${dir}/${f.name}`);
  }
  return found;
}

/** Checks data/, then writes (or, with check, compares) every copy. Answers the files changed and the stale. */
export function run({ check = false, release = false, root = ROOT } = {}): { changed: string[]; stale: string[]; errors: string[] } {
  const d = load(root);
  const errors = validate(d, { release });
  if (errors.length) return { changed: [], stale: [], errors };
  const files = outputs(d);
  const changed = [...files].filter(([p, t]) => !existsSync(join(root, p)) || readFileSync(join(root, p), "utf8") !== t).map(([p]) => p);
  const stale = owned(root).filter((p) => !files.has(p));
  if (!check) {
    for (const p of changed) {
      mkdirSync(dirname(join(root, p)), { recursive: true });
      writeFileSync(join(root, p), files.get(p)!);
    }
    for (const p of stale) rmSync(join(root, p));
  }
  return { changed, stale, errors };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const release = args.includes("--release");
  const check = release || args.includes("--check");
  const { changed, stale, errors } = run({ check, release });
  for (const e of errors) console.error(e);
  if (errors.length) process.exit(1);
  if (check && (changed.length || stale.length)) {
    for (const p of changed) console.error(`not what data/ makes: ${p}`);
    for (const p of stale) console.error(`stale: ${p}`);
    console.error("run node scripts/data.ts");
    process.exit(1);
  }
  const d = load();
  console.log(
    JSON.stringify({
      countries: Object.keys(d.countries).length,
      currencies: Object.keys(d.currencies).length,
      languages: Object.keys(d.names),
      collections: d.collections.collections.length,
      flags: d.flags.length,
      [check ? "current" : "written"]: check ? true : [...changed, ...stale],
    }),
  );
}
