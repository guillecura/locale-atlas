/**
 * data/ from the research: the files the agents that gather countries, currencies, names, time zones and collections
 * write, turned into the shapes data/README.md documents. Every fact is checked against the sources cited for it, and
 * only facts are taken from them: no text or table is copied (the README's Credits name the sources). Run by whoever brings new research in, then `npm run data`, which checks
 * it and makes every platform's copy.
 *
 *   node scripts/import.ts <dir> [<dir> …]
 *
 * Each dir may hold any of: countries.json (or countries.raw.json), currencies.json (or currencies.raw.json),
 * currencies.non-iso.json, names/<tag>.json, timezones.json, emoji.json, collections.json. A record (a country, a
 * currency, a name, a region's time zones, a collection) comes from the first dir that has it; later dirs only fill
 * gaps. A country with none of a country's facts (a list of codes beside other research) is left out, with a warning,
 * so it can't stand in for a real record. A currency's issuer, where the research gives one, is among its notes. Only
 * the parts the dirs hold change: a dir with only collections.json changes data/collections.json and the collections'
 * names, and leaves every other file of data/ as it is.
 *
 * What the research does not decide stays as data/ has it: each currency's flag (`flag`); the withdrawn codes kept for
 * the market's sake (`kind: "historic"`); the countries it does not cover (the exceptionally reserved codes, AC CP DG
 * EA EU IC TA UN, with their time zones); and every name the research's names files leave out. Names the research
 * gives inside a record (`name: { en, es }`) fill data/names/ where neither has one; a collection's are its names.
 * A country's currencies and a currency's countries are made to agree as data/README.md says (a country that lists a
 * currency is among its countries; a national or supranational ISO currency is listed by each of its countries).
 */
import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CONTINENTS,
  emoji,
  format,
  RECIPROCAL_KINDS,
  type CollectionsFile,
  type CountryRecord,
  type CurrencyRecord,
  type NamesFile,
  type TimezonesFile,
} from "./data.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);

function readJson(file: string): unknown {
  return JSON.parse(readFileSync(file, "utf8"));
}

/** The first of `names` that exists in `dir`. */
function first(dir: string, ...names: string[]): string | null {
  for (const n of names) if (existsSync(join(dir, n))) return join(dir, n);
  return null;
}

/** Records keyed by code, from a list of `{ code, … }` or an object already keyed. */
function byCode(value: unknown, file: string): Map<string, Json> {
  const out = new Map<string, Json>();
  const entries: [string, unknown][] = Array.isArray(value)
    ? value.map((r) => [isObject(r) && typeof r.code === "string" ? r.code : "", r])
    : isObject(value)
      ? Object.entries(value)
      : [];
  for (const [code, r] of entries) {
    if (!code || !isObject(r)) throw new Error(`${file}: a record without a code`);
    out.set(code.toUpperCase(), r);
  }
  return out;
}

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((s): s is string => typeof s === "string") : []);
const text = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);
const nativeNames = (v: unknown) =>
  (Array.isArray(v) ? v : [])
    .filter(isObject)
    .map((n) => ({ lang: String(n.lang ?? ""), name: String(n.name ?? "").trim() }))
    .filter((n) => n.lang && n.name);
const notes = (...values: unknown[]): string[] =>
  values.flatMap((v) => (Array.isArray(v) ? v : [v])).map(text).filter((n): n is string => n !== null);

/** "South America" or "south-america" → "south-america"; null stays null. */
function continent(v: unknown, code: string): CountryRecord["continent"] {
  if (v === null || v === undefined) return null;
  const id = String(v).trim().toLowerCase().replace(/\s+/g, "-");
  if (!(CONTINENTS as readonly string[]).includes(id)) throw new Error(`${code}: continent ${String(v)}`);
  return id as CountryRecord["continent"];
}

/** ISO 3166-1's status of a code this package carries. */
function status(code: string, given: unknown): CountryRecord["status"] {
  if (given === "official" || given === "user-assigned" || given === "exceptionally-reserved") return given;
  if (code === "XK") return "user-assigned";
  if (["AC", "CP", "DG", "EA", "EU", "FX", "IC", "SU", "TA", "UK", "UN"].includes(code)) return "exceptionally-reserved";
  return "official";
}

/** data/ as it is now: what the research does not decide is kept from it. */
export interface Existing {
  countries?: Record<string, CountryRecord>;
  /** data/currencies.json: this version's records, or the first scaffold's flat currency → region map. */
  currencies?: Record<string, unknown>;
  names?: Record<string, NamesFile>;
  timezones?: TimezonesFile;
  collections?: CollectionsFile;
}

export interface Imported {
  countries: Record<string, CountryRecord>;
  currencies: Record<string, CurrencyRecord>;
  names: Record<string, NamesFile>;
  timezones: TimezonesFile;
  collections: CollectionsFile | null;
  /** The files the research changes, by path from the root: the only ones `write` writes. */
  files: string[];
  /** Problems the research's files have that data/'s checks would not see (an emoji that is not the code's). */
  warnings: string[];
}

type Part = "countries" | "currencies" | "collections";
const byKey = <T>(m: Map<string, T> | Record<string, T>): Record<string, T> =>
  Object.fromEntries([...(m instanceof Map ? m : Object.entries(m))].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** What data/ becomes from `dirs`, given data/ as it is now (`existing`). */
export function importData(dirs: string[], existing: Existing = {}): Imported {
  const countries = new Map<string, CountryRecord>();
  const currencies = new Map<string, CurrencyRecord>();
  const researched = new Map<string, Partial<Record<Part, Record<string, string>>>>();
  const zones: Record<string, string[]> = {};
  let tzdb: string | null = null;
  let collections: CollectionsFile | null = null;
  const found = { countries: false, currencies: false, timezones: false };
  const emojis = new Map<string, string>();
  const inline: Record<"en" | "es", Record<Part, Record<string, string>>> = {
    en: { countries: {}, currencies: {}, collections: {} },
    es: { countries: {}, currencies: {}, collections: {} },
  };
  const warnings: string[] = [];

  for (const dir of dirs) {
    const cf = first(dir, "countries.json", "countries.raw.json");
    if (cf) {
      found.countries = true;
      for (const [code, r] of byCode(readJson(cf), cf)) {
        if (countries.has(code)) continue;
        // A list of codes is not research: a record with none of a country's facts would stand in for a real one.
        if (!["continent", "languages", "officialLanguages", "currencies", "callingCodes", "nativeNames"].some((k) => k in r)) {
          warnings.push(`${cf}: ${code} has none of a country's fields, left out`);
          continue;
        }
        countries.set(code, {
          alpha3: text(r.alpha3),
          numeric: text(r.numeric),
          status: status(code, r.status),
          continent: continent(r.continent, code),
          languages: strings(r.languages ?? r.officialLanguages),
          currencies: strings(r.currencies).map((c) => c.toUpperCase()),
          callingCodes: strings(r.callingCodes).map((c) => (c.startsWith("+") ? c : `+${c}`).replace(/\s+/g, "")),
          tld: text(r.tld),
          nativeNames: nativeNames(r.nativeNames),
          ...(text(r.wikidata) ? { wikidata: text(r.wikidata)! } : {}),
        });
        if (isObject(r.name)) for (const tag of ["en", "es"] as const) if (text(r.name[tag])) inline[tag].countries[code] ??= text(r.name[tag])!;
      }
    }
    for (const file of ["currencies.json", "currencies.raw.json", "currencies.non-iso.json"]) {
      const path = first(dir, file);
      if (!path) continue;
      found.currencies = true;
      for (const [code, r] of byCode(readJson(path), path)) {
        if (currencies.has(code)) continue;
        const symbols = isObject(r.symbols) ? r.symbols : {};
        const numeric = text(r.numeric);
        // A kind the research does not give is national for an ISO code; for another, data/'s checks ask for one.
        const kind = text(r.kind) ?? (numeric === null ? "" : "national");
        if (!kind) warnings.push(`${file}: ${code} has no kind`);
        currencies.set(code, {
          numeric,
          minorUnits: typeof r.minorUnits === "number" ? r.minorUnits : null,
          iso: typeof r.iso === "boolean" ? r.iso : numeric !== null,
          kind: kind as CurrencyRecord["kind"],
          isoEquivalent: text(r.isoEquivalent),
          symbols: {
            international: text(symbols.international ?? r.symbol) ?? code,
            local: text(symbols.local ?? r.narrowSymbol ?? r.symbol) ?? code,
          },
          nativeNames: nativeNames(r.nativeNames),
          countries: strings(r.countries).map((c) => c.toUpperCase()).sort(),
          flag: null,
          ...(text(r.wikidata) ? { wikidata: text(r.wikidata)! } : {}),
          notes: notes(r.symbolSource, text(r.issuer) && `Issuer: ${text(r.issuer)!.replace(/\.$/, "")}.`, r.notes),
        });
        if (isObject(r.name)) for (const tag of ["en", "es"] as const) if (text(r.name[tag])) inline[tag].currencies[code] ??= text(r.name[tag])!;
      }
    }
    if (existsSync(join(dir, "names"))) {
      // names/<tag>.json, or a draft's names/raw.<tag>.json where there is no <tag>.json.
      const files = readdirSync(join(dir, "names")).filter((f) => /^(raw\.)?[a-z]{2,3}(-[A-Z][a-z]{3})?(-[A-Z]{2})?\.json$/.test(f));
      const chosen = files.filter((f) => !f.startsWith("raw.") || !files.includes(f.slice(4))).sort();
      for (const f of chosen) {
        const tag = f.replace(/^raw\./, "").slice(0, -".json".length);
        const file = readJson(join(dir, "names", f));
        if (!isObject(file)) throw new Error(`names/${f}: not an object`);
        const into = researched.get(tag) ?? {};
        for (const part of ["countries", "currencies", "collections"] as const) {
          if (!isObject(file[part])) continue;
          const table = (into[part] ??= {});
          const key = (k: string) => (part === "collections" ? k.toLowerCase() : k.toUpperCase());
          for (const [code, name] of Object.entries(file[part])) if (text(name)) table[key(code)] ??= text(name)!;
        }
        researched.set(tag, into);
      }
    }
    const tf = first(dir, "timezones.json");
    if (tf) {
      const t = readJson(tf);
      if (!isObject(t) || !isObject(t.regions)) throw new Error(`${tf}: not { version, regions }`);
      found.timezones = true;
      tzdb ??= text(t.version);
      for (const [code, list] of Object.entries(t.regions)) zones[code.toUpperCase()] ??= strings(list);
    }
    const ef = first(dir, "emoji.json");
    if (ef) {
      const e = readJson(ef);
      if (isObject(e)) for (const [code, v] of Object.entries(e)) if (isObject(v) && typeof v.emoji === "string" && !emojis.has(code)) emojis.set(code, v.emoji);
    }
    const kf = first(dir, "collections.json");
    if (kf && collections === null) {
      const k = readJson(kf);
      if (!isObject(k) || !Array.isArray(k.collections)) throw new Error(`${kf}: not { asOf, collections }`);
      const records = k.collections.filter(isObject);
      collections = {
        ...(k.fixture === true ? { fixture: true } : {}),
        asOf: String(k.asOf ?? ""),
        collections: records.map((c) => ({
          id: String(c.id),
          kind: String(c.kind) as CollectionsFile["collections"][number]["kind"],
          definition: String(c.definition ?? ""),
          members: [...new Set(strings(c.members).map((m) => m.toUpperCase()))].sort(),
          notes: notes(c.notes),
          asOf: String(c.asOf ?? k.asOf ?? ""),
          sources: (Array.isArray(c.sources) ? c.sources : []).map((s) =>
            typeof s === "string" ? s : isObject(s) ? [s.title ?? s.name, s.url].filter(Boolean).join(": ") : String(s),
          ),
          volatility: String(c.volatility ?? ""),
        })),
      };
      for (const c of records) {
        if (isObject(c.name)) for (const tag of ["en", "es"] as const) if (text(c.name[tag])) inline[tag].collections[String(c.id)] ??= text(c.name[tag])!;
      }
    }
  }

  // Countries: the research's, and data/'s own where the research has none (the exceptionally reserved codes).
  const before = existing.countries ?? {};
  if (found.countries) {
    for (const [code, r] of Object.entries(before)) {
      if (countries.has(code)) continue;
      countries.set(code, structuredClone(r));
      if (r.status === "official") warnings.push(`countries: the research has no ${code}, kept as data/ has it`);
    }
  } else for (const [code, r] of Object.entries(before)) countries.set(code, structuredClone(r));

  // Currencies: each one's flag and the historic codes are data/'s own, kept from data/currencies.json as it is.
  const kept = isObject(existing.currencies) ? existing.currencies : {};
  if (found.currencies) {
    for (const [code, r] of Object.entries(kept)) {
      const flag = typeof r === "string" || r === null ? r : isObject(r) ? (r.flag as string | null) : undefined;
      const current = currencies.get(code);
      if (current && flag !== undefined) current.flag = flag;
      if (!current && isObject(r) && r.kind === "historic") currencies.set(code, structuredClone(r) as unknown as CurrencyRecord);
    }
    // A new currency shows its one country's flag where it is that country's legal tender from its own issuer (an ISO
    // national code, or a local issue or offshore code, which stands for one); of several countries, or none, a fund
    // code, a unit of account, a metal or a national currency without an ISO code (an unrecognised issuer's), no flag.
    const flagged = (c: CurrencyRecord) => (c.kind === "national" && c.iso) || c.kind === "local-issue" || c.kind === "offshore";
    for (const [code, c] of currencies) if (!Object.hasOwn(kept, code) && c.countries.length === 1 && flagged(c)) c.flag = c.countries[0]!;
  } else for (const [code, r] of Object.entries(kept)) if (isObject(r)) currencies.set(code, structuredClone(r) as unknown as CurrencyRecord);

  // A country's currencies and a currency's countries agree (data/README.md): made so, where the research left a side out.
  const repaired = { countries: false, currencies: false };
  if (found.countries || found.currencies) {
    for (const [code, c] of currencies) {
      if (!c.iso || !RECIPROCAL_KINDS.includes(c.kind)) continue;
      for (const m of c.countries) {
        const country = countries.get(m);
        if (country && !country.currencies.includes(code)) (country.currencies.push(code), (repaired.countries = true));
      }
    }
    for (const [code, country] of countries) {
      for (const m of country.currencies) {
        const c = currencies.get(m);
        if (c && c.kind !== "historic" && !c.countries.includes(code)) ((c.countries = [...c.countries, code].sort()), (repaired.currencies = true));
      }
    }
  }

  // Time zones: the research's, and data/'s for a region it has none for.
  const tzBefore = existing.timezones ?? { version: "", regions: {} };
  for (const [code, list] of Object.entries(tzBefore.regions)) zones[code] ??= [...list];
  const timezones = { version: (found.timezones ? tzdb : null) ?? tzBefore.version, regions: byKey(zones) };

  for (const [code, e] of emojis) if (countries.has(code) && e !== emoji(code)) warnings.push(`emoji.json: ${code} is ${e}, not ${emoji(code)}`);
  for (const code of countries.keys()) if (emojis.size && !emojis.has(code)) warnings.push(`emoji.json: no ${code}`);

  // Names: a research file's, name by name, over data/'s; then the names inside the research's records where none is
  // left. A collection's names are its record's (a names file's win), as the collections are the research's.
  const finalCollections = collections ?? existing.collections ?? null;
  const ids = finalCollections ? finalCollections.collections.map((c) => c.id) : [];
  const names = new Map<string, NamesFile>();
  for (const [tag, n] of Object.entries(existing.names ?? {})) names.set(tag, structuredClone(n));
  for (const [tag, parts] of researched) {
    const into = names.get(tag) ?? { countries: {}, currencies: {} };
    for (const part of ["countries", "currencies"] as const) if (parts[part]) into[part] = { ...into[part], ...parts[part] };
    names.set(tag, into);
  }
  for (const tag of ["en", "es"] as const) {
    if (!names.has(tag) && Object.values(inline[tag]).some((t) => Object.keys(t).length)) names.set(tag, { countries: {}, currencies: {} });
    const into = names.get(tag);
    if (into) for (const part of ["countries", "currencies"] as const) for (const [code, n] of Object.entries(inline[tag][part])) into[part][code] ??= n;
  }
  for (const [tag, into] of names) {
    if (collections === null && !researched.get(tag)?.collections) continue;
    const table: Record<string, string> = {};
    for (const id of ids) {
      const name =
        researched.get(tag)?.collections?.[id] ??
        (tag === "en" || tag === "es" ? inline[tag].collections[id] : undefined) ??
        into.collections?.[id];
      if (name !== undefined) table[id] = name;
    }
    if (Object.keys(table).length) into.collections = table;
    else delete into.collections;
  }
  // A name of a code data/ no longer has is dropped (where data/ or the research says which codes it has).
  const known: Record<Part, ((k: string) => boolean) | null> = {
    countries: countries.size ? (k) => countries.has(k) : null,
    currencies: currencies.size ? (k) => currencies.has(k) : null,
    collections: finalCollections ? (k) => ids.includes(k) : null,
  };
  for (const [tag, n] of names) {
    for (const part of ["countries", "currencies", "collections"] as const) {
      const table = n[part];
      const has = known[part] ?? (() => true);
      if (!table) continue;
      const gone = Object.keys(table).filter((k) => !has(k));
      if (gone.length) warnings.push(`names/${tag}.json: ${part} ${gone.join(" ")} dropped, codes data/ does not have`);
      n[part] = byKey(Object.fromEntries(Object.entries(table).filter(([k]) => has(k))));
    }
    names.set(tag, { countries: n.countries, currencies: n.currencies, ...(n.collections ? { collections: n.collections } : {}) });
  }

  const result = {
    countries: byKey(countries),
    currencies: byKey(currencies),
    names: Object.fromEntries([...names].sort(([a], [b]) => (a < b ? -1 : 1))),
    timezones,
    collections: finalCollections,
  };
  const files: string[] = [];
  if (found.countries || repaired.countries) files.push("data/countries.json");
  if (found.currencies || repaired.currencies) files.push("data/currencies.json");
  if (found.timezones) files.push("data/timezones.json");
  if (collections) files.push("data/collections.json");
  for (const [tag, n] of Object.entries(result.names)) if (!same(n, existing.names?.[tag])) files.push(`data/names/${tag}.json`);
  return { ...result, files, warnings };
}

/** Writes the files the research changed (`imported.files`) into data/; never removes one. Answers the files written. */
export function write(imported: Imported, root = ROOT): string[] {
  const value = (file: string): unknown => {
    if (file === "data/countries.json") return imported.countries;
    if (file === "data/currencies.json") return imported.currencies;
    if (file === "data/timezones.json") return imported.timezones;
    if (file === "data/collections.json") return imported.collections;
    return imported.names[file.slice("data/names/".length, -".json".length)];
  };
  mkdirSync(join(root, "data/names"), { recursive: true });
  for (const file of imported.files) writeFileSync(join(root, file), format(value(file)));
  return imported.files;
}

/** data/ as it is on disk, for `importData`: each file there is, none of them required. */
export function existing(root = ROOT): Existing {
  const at = (file: string) => (existsSync(join(root, file)) ? readJson(join(root, file)) : undefined);
  const names: Record<string, NamesFile> = {};
  if (existsSync(join(root, "data/names"))) {
    for (const f of readdirSync(join(root, "data/names")).filter((f) => f.endsWith(".json")).sort()) names[f.slice(0, -5)] = readJson(join(root, "data/names", f)) as NamesFile;
  }
  return {
    countries: at("data/countries.json") as Existing["countries"],
    currencies: at("data/currencies.json") as Existing["currencies"],
    names,
    timezones: at("data/timezones.json") as Existing["timezones"],
    collections: at("data/collections.json") as Existing["collections"],
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dirs = process.argv.slice(2).map((d) => resolve(d));
  if (!dirs.length || dirs.some((d) => !existsSync(d))) {
    console.error("node scripts/import.ts <dir> [<dir> …]   (see the comment at the top of scripts/import.ts)");
    process.exit(1);
  }
  const imported = importData(dirs, existing());
  for (const w of imported.warnings) console.error(`warning: ${w}`);
  const files = write(imported);
  console.log(
    JSON.stringify({
      countries: Object.keys(imported.countries).length,
      currencies: Object.keys(imported.currencies).length,
      languages: Object.keys(imported.names),
      tzdb: imported.timezones.version,
      collections: imported.collections?.collections.length ?? null,
      files,
    }),
  );
}
