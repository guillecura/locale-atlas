import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as atlas from "../src/index.ts";
import {
  collection,
  collections,
  countries,
  country,
  currencies,
  currency,
  language,
  languages,
  names,
  supported,
  TZDB_VERSION,
} from "../src/index.ts";
import type { CurrencyKind } from "../src/index.ts";
import es from "../src/names/es.ts";
import en from "../src/names/en.ts";
import { negotiate } from "../src/make-names.ts";

const ROOT = new URL("../", import.meta.url);
const read = (file: string): string => readFileSync(new URL(file, ROOT), "utf8");
const data = {
  countries: JSON.parse(read("data/countries.json")) as Record<string, { alpha3: string | null; numeric: string | null; status: string }>,
  currencies: JSON.parse(read("data/currencies.json")) as Record<string, { flag: string | null }>,
};

test("the module's API: countries, currencies, collections, names, flags and the version, nothing else", () => {
  assert.deepEqual(Object.keys(atlas).sort(), [
    "COLLECTIONS_AS_OF", "TZDB_VERSION", "VERSION", "collection", "collections", "countries", "country", "countryNamed",
    "currencies", "currency", "currencyFlagUrl", "currencyRegion", "flagPath", "flagUrl", "hasFlag", "language", "languages", "names",
    "regions", "supported",
  ]);
});

test("each entry point's API: what package.json exports, and nothing internal", async () => {
  const pkg = JSON.parse(read("package.json")) as { exports: Record<string, { default: string } | string> };
  const exported: Record<string, string[]> = {
    ".": Object.keys(atlas).sort(),
    "./countries": ["TZDB_VERSION", "countries", "country"],
    "./named": ["countryNamed"],
    "./currencies": ["currencies", "currency"],
    "./collections": ["COLLECTIONS_AS_OF", "collection", "collections", "supported"],
    "./flags": ["currencyFlagUrl", "currencyRegion", "flagPath", "flagUrl", "hasFlag", "regions"],
    "./names": ["language", "languages", "names"],
  };
  for (const [entry, keys] of Object.entries(exported)) {
    const target = pkg.exports[entry] as { default: string };
    const source = target.default.replace("./dist/", "../src/").replace(/\.js$/, ".ts");
    assert.deepEqual(Object.keys(await import(source)).sort(), keys, entry);
  }
  for (const tag of languages) assert.deepEqual(Object.keys(await import(`../src/names/${tag}.ts`)), ["default"], tag);
});

test("country: by alpha-2, alpha-3 or numeric code, in any case; frozen, the same object each time", () => {
  const uy = country("UY");
  assert.equal(country("uy"), uy);
  assert.equal(country("URY"), uy);
  assert.equal(country("ury"), uy);
  assert.equal(country("858"), uy);
  assert.equal(country("076")?.code, "BR");
  assert.equal(uy.emoji, "🇺🇾");
  assert.deepEqual(uy.currencies, ["UYU"]);
  assert.deepEqual(uy.timezones, ["America/Montevideo"]);
  assert.ok(Object.isFrozen(uy) && Object.isFrozen(uy.currencies) && Object.isFrozen(uy.nativeNames[0]));
  assert.throws(() => (uy.currencies as string[]).push("USD"));
  assert.equal(country("XK")?.status, "user-assigned");
  assert.equal(country("XK")?.alpha3, null);
  assert.equal(country("EU")?.status, "exceptionally-reserved");
  for (const q of ["ZZ", "XXX", "999", "", " UY", "UY ", "UYU", "8580", "__proto__", "constructor", "toString", "ÜY", null, undefined]) {
    assert.equal(country(q), null, String(q));
  }
  assert.equal(country(42 as unknown as string), null);
});

test("countries: every code of data/countries.json, sorted, each as country() gives it", () => {
  const all = countries();
  assert.deepEqual(all.map((c) => c.code), Object.keys(data.countries));
  assert.ok(Object.isFrozen(all));
  for (const c of all) {
    assert.equal(country(c.code), c);
    if (c.alpha3) assert.equal(country(c.alpha3), c);
    if (c.numeric) assert.equal(country(c.numeric), c);
    assert.equal([...c.emoji].length, 2);
  }
  assert.match(TZDB_VERSION, /^\d{4}[a-z]$/);
});

test("currency: by alphabetic code in any case; three symbols; its kind; the region of its flag", () => {
  const uyu = currency("uyu");
  assert.equal(currency("UYU"), uyu);
  assert.deepEqual(uyu?.symbols, { code: "UYU", international: "$U", local: "$" });
  assert.equal(uyu?.minorUnits, 2);
  assert.equal(uyu?.iso, true);
  assert.equal(uyu?.flagRegion, "UY");
  const kind: CurrencyKind = uyu.kind;
  assert.equal(kind, "national");
  assert.equal(currency("UI")?.iso, false);
  assert.equal(currency("UI")?.isoEquivalent, "UYI");
  assert.equal(currency("UI")?.kind, "unit-of-account");
  assert.equal(currency("EUR")?.flagRegion, "EU");
  assert.equal(currency("XAF")?.flagRegion, null);
  // The alphabetic code only: a numeric one is found among currencies().
  assert.equal(currency("858"), null);
  assert.equal(currencies().find((c) => c.numeric === "858"), uyu);
  for (const q of ["ZZZ", "", "U", "UYUU", "UY ", "__proto__", "constructor", null, undefined]) assert.equal(currency(q), null, String(q));
  assert.deepEqual(currencies().map((c) => c.code), Object.keys(data.currencies));
  for (const c of currencies()) assert.equal(c.flagRegion, data.currencies[c.code]!.flag, c.code);
});

test("names: one module per language, every code named; negotiation picks the best of a user's languages", async () => {
  assert.equal(es.language, "es");
  assert.equal(es.country("UY"), "Uruguay");
  assert.equal(es.country("de"), "Alemania");
  assert.equal(es.currency("uyu"), "peso uruguayo");
  assert.equal(es.country("ZZ"), null);
  assert.equal(es.currency(null), null);
  // Countries by their alpha-2 code: an alpha-3 or numeric one goes through country() first.
  assert.equal(es.country("URY"), null);
  assert.equal(es.country("858"), null);
  assert.equal(es.country(country("URY")?.code), "Uruguay");
  for (const c of collections()) assert.ok(es.collection(c.id) && en.collection(c.id.toUpperCase()), c.id);
  assert.equal(es.collection("no-such"), null);
  for (const n of [es, en]) {
    for (const c of countries()) assert.ok(n.country(c.code), `${n.language} ${c.code}`);
    for (const c of currencies()) assert.ok(n.currency(c.code), `${n.language} ${c.code}`);
  }
  assert.ok(languages.includes("en") && languages.includes("es"));
  assert.equal((await names("es-UY")).language, "es");
  assert.equal(await names("es"), es);
  assert.equal((await names(["ja", "fr-CA"])).language, languages.includes("fr") ? "fr" : "en");
  assert.equal(language("de-AT"), languages.includes("de") ? "de" : "en");
  assert.equal(typeof language(), "string");
  const all = ["en", "es", "pt-BR", "zh-Hans", "zh-Hant"];
  for (const [preferred, expected] of [
    [["es-UY"], "es"], [["es_419"], "es"], [["pt-PT"], "pt-BR"], [["pt"], "pt-BR"], [["zh"], "zh-Hans"], [["zh-TW"], "zh-Hant"],
    [["zh-HK"], "zh-Hant"], [["zh-Hant-CN"], "zh-Hant"], [["zh-Hans-TW"], "zh-Hans"], [["ja", "es"], "es"], [["ja"], "en"],
    [["*"], "en"], [[], "en"], [["EN-gb"], "en"], [["yue"], "zh-Hant"], [["yue-CN"], "zh-Hans"], [["cmn-TW"], "zh-Hant"],
  ] as [string[], string][]) {
    assert.equal(negotiate(preferred, all), expected, preferred.join(","));
  }
  assert.equal(negotiate(["ja"], ["es", "fr"]), "es");
});

test("collections and supported: include and exclude collections; an unknown id throws", () => {
  const all = collections();
  assert.ok(all.length > 0);
  for (const c of all) {
    assert.equal(collection(c.id), c);
    assert.equal(collection(c.id.toUpperCase()), c);
    assert.deepEqual(supported({ include: [c.id] }).map((x) => x.code), c.members);
    assert.deepEqual(c.countries, c.members.map((m) => country(m)));
    assert.ok(Object.isFrozen(c) && Object.isFrozen(c.countries));
  }
  assert.equal(collection("no-such"), null);
  // Include left out serves every country; an empty include, none.
  assert.deepEqual(supported({ include: [] }), []);
  assert.deepEqual(supported({ include: [], exclude: [all[0]!.id] }), []);
  assert.deepEqual(supported({ include: null }), supported());
  const everyone = supported();
  assert.deepEqual(everyone.map((c) => c.code), Object.keys(data.countries).filter((c) => data.countries[c]!.status !== "exceptionally-reserved"));
  assert.ok(!everyone.some((c) => c.code === "EU" || c.code === "UN"));
  const sanctions = all.filter((c) => c.kind === "sanctions");
  const kept = supported({ exclude: sanctions.map((c) => c.id) });
  for (const c of sanctions) for (const m of c.members) assert.ok(!kept.some((k) => k.code === m), m);
  const [first, second] = all;
  if (first && second) {
    const both = supported({ include: [first.id, second.id], exclude: [second.id] }).map((c) => c.code);
    assert.deepEqual(both, first.members.filter((m) => !second.members.includes(m)));
  }
  assert.throws(() => supported({ include: ["no-such"] }), RangeError);
  assert.throws(() => supported({ exclude: ["no-such"] }), /no collection "no-such"/);
});

test("the package's entry points: each part and each language, importable alone", async () => {
  const pkg = JSON.parse(read("package.json")) as { exports: Record<string, unknown> };
  for (const entry of ["./countries", "./named", "./currencies", "./collections", "./flags", "./names", "./names/*"]) assert.ok(pkg.exports[entry], entry);
  const loaded = await import("../src/names/es.ts");
  assert.equal(loaded.default.country("UY"), "Uruguay");
  // A language's module holds only its names: no other language's, no country data.
  const text = read("src/names/es.ts");
  assert.deepEqual([...text.matchAll(/from "([^"]+)"/g)].map((m) => m[1]), ["../make-names.ts"]);
});

/**
 * The modules `file` brings with it at run time, by path from src/: its static imports, not its type-only ones (which
 * TypeScript erases) nor a dynamic import() (a chunk of its own).
 */
function graph(file: string, seen = new Set<string>()): Set<string> {
  if (seen.has(file)) return seen;
  seen.add(file);
  const dir = file.includes("/") ? file.slice(0, file.lastIndexOf("/") + 1) : "";
  for (const [, spec] of read(`src/${file}`).matchAll(/^(?:import|export)\s(?!type\s)[^;]*?from "(\.{1,2}\/[^"]+)"/gm)) {
    const target = new URL(spec!, new URL(dir, "file:///src/")).pathname.slice("/src/".length);
    graph(target, seen);
  }
  return seen;
}

test("what each entry point brings: the flags no table, a language only its names, the main module no language", () => {
  const names = (g: Set<string>) => [...g].filter((f) => f.startsWith("names/")).sort();
  assert.deepEqual([...graph("flags.ts")].sort(), ["data/flags.ts", "flags.ts", "version.ts"]);
  assert.deepEqual([...graph("names/es.ts")].sort(), ["make-names.ts", "names/es.ts"]);
  assert.deepEqual(names(graph("index.ts")), []);
  assert.deepEqual(names(graph("names.ts")), []);
  assert.ok(!graph("names.ts").has("data/countries.ts") && !graph("names.ts").has("data/currencies.ts"));
  assert.ok(!graph("currencies.ts").has("data/countries.ts"));
  // The names' index comes with countryNamed alone: country() leaves it out.
  assert.deepEqual([...graph("named.ts")].sort(), ["countries.ts", "data/countries.ts", "data/named.ts", "name-key.ts", "named.ts"]);
  assert.ok(!graph("countries.ts").has("data/named.ts") && !graph("collections.ts").has("data/named.ts"));
});

test("every collection id README.md and the skill quote in code is one the package has", () => {
  const ids = new Set<string>(collections().map((c) => c.id));
  for (const file of ["README.md", "skills/locale-atlas/SKILL.md"]) {
    const text = read(file);
    const quoted = [
      ...[...text.matchAll(/(?:include|exclude)\s*[:=]\s*(?:\[|listOf\()([^\])]*)/g)].flatMap((m) => [...m[1]!.matchAll(/"([^"]+)"/g)].map((q) => q[1]!)),
      ...[...text.matchAll(/[Cc]ollection\("([^"]+)"\)/g)].map((m) => m[1]!),
    ];
    assert.ok(quoted.length > 0, file);
    for (const id of quoted) assert.ok(ids.has(id), `${file} quotes "${id}", which collections() does not have`);
  }
});
