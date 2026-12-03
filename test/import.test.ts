import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { existing, importData, write } from "../scripts/import.ts";
import { load, validate } from "../scripts/data.ts";

// scripts/import.ts on test/fixtures/atlas-data: a small set in the shapes the research writes.
const FIXTURE = fileURLToPath(new URL("fixtures/atlas-data/", import.meta.url));
const CODE_LIST = fileURLToPath(new URL("fixtures/code-list/", import.meta.url));
const ROOT = fileURLToPath(new URL("../", import.meta.url));

test("import: countries keyed by code, continents as ids, statuses filled in, names moved to their files", () => {
  const d = importData([FIXTURE]);
  assert.deepEqual(Object.keys(d.countries), ["AR", "BR", "CN", "DE", "EU", "KP", "PY", "TW", "UN", "US", "UY", "XK"]);
  assert.deepEqual(d.countries.UY, {
    alpha3: "URY", numeric: "858", status: "official", continent: "south-america", languages: ["es"], currencies: ["UYU"],
    callingCodes: ["+598"], tld: ".uy", nativeNames: [{ lang: "es", name: "Uruguay" }], wikidata: "Q77",
  });
  assert.equal(d.countries.XK!.status, "user-assigned");
  assert.equal(d.countries.EU!.status, "exceptionally-reserved");
  assert.equal(d.countries.UN!.continent, null);
  assert.equal(d.names.es!.countries.DE, "Alemania");
  // names/en.json wins over the names inside the records ("US dollar" over "United States dollar").
  assert.equal(d.names.en!.currencies.USD, "US dollar");
  assert.equal(d.names["pt-BR"]!.countries.UY, "Uruguai");
  assert.deepEqual(Object.keys(d.names), ["en", "es", "pt-BR", "zh-Hant"]);
  assert.equal(d.timezones.version, "2026f");
  assert.deepEqual(d.warnings, []);
});

test("import: currencies, ISO or not, with three symbols, flags from data/ or a single country's", () => {
  const d = importData([FIXTURE], { currencies: { UYU: "UY", EUR: "EU", HRK: { kind: "historic", flag: "HR", numeric: "191", iso: true } } });
  const uyu = d.currencies.UYU!;
  assert.deepEqual(uyu.symbols, { international: "$U", local: "$" });
  assert.equal(uyu.iso, true);
  assert.equal(uyu.flag, "UY");
  assert.deepEqual(uyu.notes, ["fixture", "A fixture's note."]);
  assert.equal(d.currencies.EUR!.flag, "EU");
  assert.equal(d.currencies.CNH!.iso, false);
  assert.equal(d.currencies.CNH!.isoEquivalent, "CNY");
  assert.equal(d.currencies.CNH!.flag, "CN");
  assert.equal(d.currencies.XAU!.flag, null);
  // A new fund code or unit of account of one country is no legal tender: no flag, as data/README.md says.
  assert.equal(d.currencies.UYI!.flag, null);
  assert.equal(d.currencies.UI!.flag, null);
  // Kept from data/: the historic codes the research does not cover.
  assert.equal(d.currencies.HRK!.kind, "historic");
  assert.deepEqual(Object.keys(d.currencies), [...Object.keys(d.currencies)].sort());
});

test("import: a list of codes beside other research is left out, said, and can't replace a real record", () => {
  // test/fixtures/code-list: countries.json is only codes (EU, UY), first in line; a currency beside it names its issuer.
  const d = importData([CODE_LIST, FIXTURE]);
  const real = importData([FIXTURE]);
  assert.deepEqual(d.countries.EU, real.countries.EU);
  assert.deepEqual(d.countries.UY, real.countries.UY);
  assert.deepEqual(Object.keys(d.countries), Object.keys(real.countries));
  const file = join(CODE_LIST, "countries.json");
  assert.deepEqual(d.warnings, [`${file}: EU has none of a country's fields, left out`, `${file}: UY has none of a country's fields, left out`]);
  // The issuer is among the notes, once, with one full stop.
  assert.deepEqual(d.currencies.UR!.notes, ["fixture", "Issuer: Banco Hipotecario del Uruguay.", "A fixture's note."]);
});

test("import: a country's currencies and a currency's countries are made to agree", () => {
  const d = importData([FIXTURE]);
  // The research lists EUR for EU and XK, and only DE among EUR's countries.
  assert.deepEqual(d.currencies.EUR!.countries, ["DE", "EU", "XK"]);
  // A fund code lists its country without the country listing it.
  assert.deepEqual(d.currencies.UYI!.countries, ["UY"]);
  assert.deepEqual(d.countries.UY!.currencies, ["UYU"]);
});

test("import: the first dir that has a record wins; collections keep their fixture mark, their names go to names/", () => {
  const d = importData([FIXTURE, FIXTURE]);
  assert.equal(d.collections?.fixture, true);
  assert.deepEqual(d.collections?.collections.map((c) => c.id), ["southern-cone", "mercosur", "eurozone", "sanctions-us-comprehensive"]);
  assert.deepEqual(d.collections?.collections[2]!.notes, ["Kosovo uses the euro without being a member."]);
  assert.deepEqual(d.collections?.collections[1]!.members, ["AR", "BR", "PY", "UY"]);
  assert.ok(d.collections?.collections.every((c) => !("name" in c)));
  assert.equal(d.names.en!.collections?.["southern-cone"], "Southern Cone");
  assert.equal(d.names.es!.collections?.["sanctions-us-comprehensive"], "Sanciones integrales de EE. UU.");
  assert.equal(d.names["pt-BR"]!.collections, undefined);
});

test("import: data/'s own records stay: the countries the research lacks, with their time zones and names", () => {
  const before = existing(ROOT);
  const d = importData([FIXTURE], before);
  assert.deepEqual(Object.keys(d.countries), Object.keys(before.countries!));
  for (const code of ["AC", "CP", "DG", "EA", "IC", "TA"]) {
    assert.deepEqual(d.countries[code], before.countries![code], code);
    assert.deepEqual(d.timezones.regions[code], before.timezones!.regions[code], code);
    assert.equal(d.names.en!.countries[code], before.names!.en!.countries[code], code);
  }
  // An official country the research lacks is kept too, and said.
  assert.ok(d.warnings.includes("countries: the research has no AD, kept as data/ has it"));
  assert.ok(!d.warnings.some((w) => w.includes("research has no AC")));
  // Every language data/ has stays, and data/'s checks still hold for the countries and the currencies.
  assert.deepEqual(Object.keys(d.names), Object.keys(before.names!));
});

test("import: only the parts the dirs hold change; the rest of data/ stays as it is", () => {
  const dir = mkdtempSync(join(tmpdir(), "locale-atlas-import-"));
  const root = mkdtempSync(join(tmpdir(), "locale-atlas-root-"));
  try {
    cpSync(join(FIXTURE, "collections.json"), join(dir, "collections.json"));
    mkdirSync(join(root, "data"));
    cpSync(join(ROOT, "data"), join(root, "data"), { recursive: true });
    const before = existing(root);
    const d = importData([dir], before);
    assert.deepEqual(d.files, ["data/collections.json", "data/names/en.json", "data/names/es.json"]);
    assert.deepEqual(d.countries, before.countries);
    assert.deepEqual(d.currencies, before.currencies);
    assert.deepEqual(d.timezones, before.timezones);
    assert.deepEqual(d.names.fr, before.names!.fr);
    assert.deepEqual(d.names.en!.countries, before.names!.en!.countries);
    assert.deepEqual(Object.keys(d.names.en!.collections!), ["eurozone", "mercosur", "sanctions-us-comprehensive", "southern-cone"]);
    write(d, root);
    for (const file of ["countries.json", "currencies.json", "timezones.json", "names/fr.json"]) {
      assert.equal(readFileSync(join(root, "data", file), "utf8"), readFileSync(join(ROOT, "data", file), "utf8"), file);
    }
    assert.deepEqual(readdirSync(join(root, "data/names")), readdirSync(join(ROOT, "data/names")));
    // What it wrote keeps data/'s rules.
    assert.deepEqual(validate(load(root)), []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(root, { recursive: true, force: true });
  }
});
