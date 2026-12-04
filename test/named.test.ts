import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { country, countryNamed as fromIndex } from "../src/index.ts";
import { countryNamed } from "../src/named.ts";
import { nameKey } from "../src/name-key.ts";
import { AMBIGUOUS, load, namedIndex, validate, type AliasRecord, type Data } from "../scripts/data.ts";

const ROOT = new URL("../", import.meta.url);
const read = (file: string): string => readFileSync(new URL(file, ROOT), "utf8");
const data = load();
const named = namedIndex(data);
const golden = JSON.parse(read("test/golden.json")) as { named: { name: string; key: string; code: string | null }[] };

/** data/ with one thing changed, to see the rules catch it. */
const broken = (change: (d: Data) => void): string[] => {
  const d = structuredClone(data);
  change(d);
  return validate(d);
};
const has = (errors: string[], text: string) => assert.ok(errors.some((e) => e.includes(text)), `${text} not in ${errors.join("; ")}`);
// After the entries there (en), so that the list stays sorted.
const alias = (name: string, lang = "fr"): AliasRecord => ({ name, lang, kind: "short", source: "pending" });

test("countryNamed: the names the README promises, in every language, and its aliases", () => {
  const expected: Record<string, string | null> = {
    Turkey: "TR", "Czech Republic": "CZ", "Russian Federation": "RU", "United States of America": "US", UAE: "AE",
    "Great Britain": "GB", "Netherlands (Kingdom of the)": "NL", "Ivory Coast": "CI", "Cape Verde": "CV",
    "Republic of The Gambia": "GM", "Republic of Korea": "KR", "Korea, Republic of": "KR", "Brunei Darussalam": "BN",
    "Syrian Arab Republic": "SY", "Islamic Republic of Iran": "IR", "Lao People's Democratic Republic": "LA",
    "State of Palestine": "PS", "United Republic of Tanzania": "TZ", "People's Republic of China": "CN",
    "Holy See (Vatican City State)": "VA", "Moldova, Republic of": "MD", "Micronesia, Federated States of": "FM",
    "The Republic of North Macedonia": "MK", "Congo (Kinshasa)": "CD", "Congo (Brazzaville)": "CG", "St. Lucia": "LC",
    "St Kitts and Nevis": "KN", "St. Vincent and the Grenadines": "VC", "Arabia Saudita": "SA", "Congo (RD)": "CD",
    Micronesia: "FM", "República Checa": "CZ", Vaticano: "VA",
    // The README's and data/README.md's other examples, and short names in the forms of ISO 3166-1's list, with commas too.
    Swaziland: "SZ", Burma: "MM", "Iran (Islamic Republic of)": "IR", "Iran, Islamic Republic of": "IR",
    "Congo (the Democratic Republic of the)": "CD", "Venezuela (Bolivarian Republic of)": "VE", "Palestine, State of": "PS",
    "Virgin Islands (British)": "VG", "Virgin Islands, U.S.": "VI", "Falkland Islands (Malvinas)": "FK",
    "Bonaire, Sint Eustatius and Saba": "BQ", "Korea (the Democratic People's Republic of)": "KP", "Korea (the Republic of)": "KR",
    "Tanzania, the United Republic of": "TZ", "Bolivia (Plurinational State of)": "BO", "Holy See (the)": "VA",
    "República Oriental del Uruguay": "UY",
    // The Falklands by the names of both sides; the names the UN's M49 list writes in English and Spanish.
    Falklands: "FK", "Malvinas Islands": "FK", Malvinas: "FK", "Islas Malvinas (Falkland)": "FK",
    "China, Hong Kong Special Administrative Region": "HK", "China, Macao Special Administrative Region": "MO",
    "Svalbard and Jan Mayen Islands": "SJ", "Wallis and Futuna Islands": "WF", "Irán (República Islámica del)": "IR",
    "Venezuela (República Bolivariana de)": "VE", "Bolivia (Estado Plurinacional de)": "BO",
    "Países Bajos (Reino de los)": "NL", "Micronesia (Estados Federados de)": "FM", "Islas Åland": "AX",
    "China, región administrativa especial de Hong Kong": "HK", Kazajstán: "KZ", "Trinidad y Tabago": "TT",
    // Nepal by its official name.
    "Federal Democratic Republic of Nepal": "NP", "República Federal Democrática de Nepal": "NP",
    // Afghanistan by the Islamic Republic's name, whose flag the package draws, in English and Spanish, and by the
    // Emirate's; Ireland by its description, a short form.
    "Islamic Republic of Afghanistan": "AF", "República Islámica de Afganistán": "AF", "Islamic Emirate of Afghanistan": "AF",
    "Republic of Ireland": "IE", "República de Irlanda": "IE",
    // Official names in English and Spanish, Denmark's as the Netherlands', and Clipperton as the README writes it.
    "Eastern Republic of Uruguay": "UY", "Oriental Republic of Uruguay": "UY", "Republic of San Marino": "SM",
    "República de San Marino": "SM", "Most Serene Republic of San Marino": "SM", "Kingdom of Denmark": "DK",
    "Reino de Dinamarca": "DK", "Kingdom of the Netherlands": "NL", "Reino de los Países Bajos": "NL",
    "Republic of Ghana": "GH", "República de Ghana": "GH", "República Portuguesa": "PT", "Portuguese Republic": "PT",
    "República de Guatemala": "GT", "Republic of Guatemala": "GT", Clipperton: "CP", "Clipperton Island": "CP",
    // Native names written with any apostrophe, and with or without a joiner.
    "Oʻzbekiston": "UZ", "O'zbekiston": "UZ", "O‘zbekiston": "UZ", Ozbekiston: "UZ",
    "ශ්\u{200D}රී ලංකාව": "LK", "ශ්රී ලංකාව": "LK",
    // Left out by the package's own choice, as a name that takes a side.
    "Taiwan (Province of China)": null, "Taiwan, Province of China": null,
    // The names leave "Congo" to nobody else: ISO's short name for the Republic of the Congo is its alias.
    Congo: named.ambiguous.congo ? null : "CG",
    Türkiye: "TR", "United States": "US", "United Kingdom": "GB", Czechia: "CZ", "Côte d'Ivoire": "CI", "Cote d'Ivoire": "CI",
    "South Korea": "KR", Russia: "RU", "The Gambia": "GM", "The Netherlands": "NL", "U.S.": "US", "U.S.A.": "US",
    Uruguay: "UY", uruguay: "UY", URUGUAY: "UY", Alemania: "DE", Deutschland: "DE", Allemagne: "DE", Германия: "DE",
    德国: "DE", 德國: "DE", ألمانيا: "DE",
    Korea: null, "": null, "   ": null, UY: null, XX: null, America: null,
  };
  for (const [name, code] of Object.entries(expected)) assert.equal(countryNamed(name)?.code ?? null, code, name);
  assert.equal(named.ambiguous.congo, undefined, "congo: no two countries' names in the languages");
});

test("countryNamed: any case, accents, spaces, punctuation, the, St, &; the same object country() gives", () => {
  const uy = country("UY");
  for (const name of ["uRuGuAy", "  Uruguay ", "(Uruguay)", "...Uruguay...", "Uruguay\n", "ＵＲＵＧＵＡＹ", "Urugüay"]) assert.equal(countryNamed(name), uy, name);
  for (const name of ["Côte d’Ivoire", "Cote d‘Ivoire", "Côte dʼIvoire", "Cote d`Ivoire", "Côte d´Ivoire", "Côte d'Ivoire", "COTE D'IVOIRE", "Côte-d'Ivoire"]) {
    assert.equal(countryNamed(name)?.code, "CI", name);
  }
  assert.equal(countryNamed("Cote d Ivoire"), null);
  for (const [name, code] of [
    ["the Bahamas", "BS"], ["THE GAMBIA", "GM"], ["Democratic Republic of Congo", "CD"], ["Republic of the Congo", "CG"],
    ["St Lucia", "LC"], ["Ste-Lucie", "LC"], ["St. Pierre & Miquelon", "PM"], ["Trinidad&Tobago", "TT"], ["Bosnia & Herzegovina", "BA"],
    ["İTALİA", "IT"], ["ΚΥΠΡΟΣ", "CY"], ["κυπροσ", "CY"], ["Kıbrıs", "CY"], ["ﬁji", "FJ"], ["Méxicó", "MX"],
  ]) assert.equal(countryNamed(name)?.code, code, name);
  for (const name of [null, undefined, 42 as unknown as string, "UY", "URY", "858", "Uruguay Uruguay", "the", "St", "&", "´", "__proto__", "constructor"]) {
    assert.equal(countryNamed(name), null, String(name));
  }
  assert.equal(fromIndex, countryNamed);
});

test("nameKey: the steps, one by one", () => {
  assert.equal(nameKey("Côte d´Ivoire"), "cote divoire");
  assert.equal(nameKey("ＵＲＵＧＵＡＹ"), "uruguay");
  assert.equal(nameKey("İTALİA"), "italia");
  assert.equal(nameKey("ΚΥΠΡΟΣ"), "κυπροσ");
  assert.equal(nameKey("Κύπρος"), "κυπροσ");
  assert.equal(nameKey("U.S.A."), "usa");
  assert.equal(nameKey("Trinidad&Tobago"), "trinidad and tobago");
  assert.equal(nameKey("  The Republic of the Congo!! "), "republic of congo");
  assert.equal(nameKey("St. Kitts & Nevis"), "saint kitts and nevis");
  assert.equal(nameKey("Ste-Lucie"), "sainte lucie");
  assert.equal(nameKey("Theodore Street"), "theodore street");
  assert.equal(nameKey("The"), "");
  assert.equal(nameKey("—"), "");
  // ʻ goes as the other apostrophes; the joiners go, inside a word, and do not split it.
  assert.equal(nameKey("Oʻzbekiston"), "ozbekiston");
  assert.equal(nameKey("ශ්\u{200D}රී ලංකාව"), "ශර ලකව");
  assert.equal(nameKey("ශ්\u{200C}රී ලංකාව"), "ශර ලකව");
  // Code points, not UTF-16 units: a letter past U+FFFF that NFKD keeps stays, an enclosing mark goes.
  assert.equal(nameKey("Uruguay\u{20000}"), "uruguay\u{20000}");
  assert.equal(nameKey("\u{10400}Uruguay"), "\u{10428}uruguay");
  assert.equal(nameKey("Uru\u{20DD}guay"), "uruguay");
  assert.equal(countryNamed("Uruguay\u{20000}"), null);
  assert.equal(countryNamed("Uru\u{20DD}guay")?.code, "UY");
});

test("countryNamed: every name the index is made of finds its country, but the names of two", () => {
  const ambiguous = new Set(Object.keys(named.ambiguous));
  const check = (name: string, code: string) => assert.equal(countryNamed(name)?.code ?? null, ambiguous.has(nameKey(name)) ? null : code, `${code} ${name}`);
  for (const file of Object.values(data.names)) for (const [code, name] of Object.entries(file.countries)) check(name, code);
  for (const [code, c] of Object.entries(data.countries)) for (const n of c.nativeNames) check(n.name, code);
  for (const [code, list] of Object.entries(data.aliases)) for (const a of list) assert.equal(countryNamed(a.name)?.code, code, `${code} ${a.name}`);
  // Every country is reached, EU, UN and the reserved codes too.
  assert.deepEqual(new Set(Object.values(named.index)), new Set(Object.keys(data.countries)));
  // The list of ambiguous names is what the index leaves out.
  assert.deepEqual(JSON.parse(read(AMBIGUOUS)), named.ambiguous);
  for (const key of ambiguous) assert.equal(Object.hasOwn(named.index, key), false, key);
});

test("test/golden.json asks every name of the index, with its key", () => {
  const asked = new Map(golden.named.map((row) => [row.name, row]));
  for (const file of Object.values(data.names)) for (const name of Object.values(file.countries)) assert.ok(asked.has(name), name);
  for (const c of Object.values(data.countries)) for (const n of c.nativeNames) assert.ok(asked.has(n.name), n.name);
  for (const list of Object.values(data.aliases)) for (const a of list) assert.ok(asked.has(a.name), a.name);
  for (const row of golden.named) assert.equal(row.key, nameKey(row.name), row.name);
});

test("data/aliases.json: the rules catch what breaks them", () => {
  assert.deepEqual(named.errors, []);
  // An alias of another country's name, or of one its own country has already.
  has(broken((d) => void d.aliases.TR!.push(alias("Germany"))), `TR: "Germany": its key "germany" is DE's`);
  has(broken((d) => void d.aliases.TR!.push(alias("Türkiye"))), `TR: "Türkiye": TR has its key "turkiye" already`);
  has(broken((d) => void d.aliases.TR!.push(alias("TURKIYE"))), `TR: "TURKIYE": TR has its key "turkiye" already`);
  // An alias with another alias's key, of another country or its own.
  has(broken((d) => void d.aliases.TR!.push(alias("U.A.E."))), `TR: "U.A.E.": its key "uae" is AE's alias's`);
  has(broken((d) => void d.aliases.CG!.push(alias("Congo-Brazzaville"))), `CG: "Congo-Brazzaville": its key "congo brazzaville" is another alias of CG's`);
  // Another country's code, as written or as its key.
  has(broken((d) => void d.aliases.TR!.push(alias("uy"))), `TR: "uy": UY is UY's code`);
  has(broken((d) => void d.aliases.TR!.push(alias("U.R.Y."))), `TR: "U.R.Y.": URY is UY's code`);
  // A name of two countries is no alias of either, and leaves the index; a country no name finds fails.
  const congo = broken((d) => void (d.names.fr!.countries.CD = "Congo"));
  has(congo, `CG: "Congo": its key "congo" is CD's ("Congo")`);
  const twice = structuredClone(data);
  twice.names.fr!.countries.CD = "Congo";
  twice.names.es!.countries.CG = "Congo";
  twice.aliases.CG = twice.aliases.CG!.filter((a) => a.name !== "Congo");
  assert.deepEqual(validate(twice), []);
  assert.deepEqual(namedIndex(twice).ambiguous.congo, { CD: ["Congo"], CG: ["Congo"] });
  assert.equal(namedIndex(twice).index.congo, undefined);
  has(broken((d) => {
    for (const n of Object.values(d.names)) n.countries.TA = "Uruguay";
    d.countries.TA!.nativeNames = [];
  }), "TA: no name finds it");
  // The shape: codes, fields, kinds, sorting; "own" says why; a release refuses "pending".
  has(broken((d) => void (d.aliases.ZZ = [alias("Zedland")])), "aliases.json: ZZ, which data/countries.json does not have");
  has(broken((d) => void (d.aliases.TR = [])), "TR: not a list of aliases");
  has(broken((d) => void ((d.aliases.TR![0] as unknown as Record<string, unknown>).kind = "nickname")), `kind "nickname"`);
  has(broken((d) => void ((d.aliases.TR![0] as unknown as Record<string, unknown>).wikidata = "Q43")), "wikidata, not a field of an alias");
  has(broken((d) => void (d.aliases.TR![0]!.lang = "Turkish")), `lang "Turkish"`);
  has(broken((d) => void d.aliases.TR!.unshift(alias("Turkiye Cumhuriyeti", "tr"))), "not sorted by lang, then name");
  has(broken((d) => void (d.aliases = { TR: d.aliases.TR!, AE: d.aliases.AE! })), "aliases.json: not sorted by code");
  has(broken((d) => void (d.aliases.TR![0]!.source = "own", delete d.aliases.TR![0]!.note)), "with no note saying why");
  has(broken((d) => void (d.aliases.TR![0]!.source = "own", d.aliases.TR![0]!.note = "a name still met")), `its note not starting "the package's own choice: "`);
  has(broken((d) => {
    const korea = d.aliases.KR!.find((a) => a.name === "Korea, Republic of")!;
    korea.note = "the package's own choice: ISO 3166-1's short name";
  }), `KR: "Korea, Republic of": ISO's form with no source, its note not saying it was not checked against ISO's own list`);
  assert.ok(validate(data, { release: true }).some((e) => e.includes("source pending: settle it before a release")) === Object.values(data.aliases).flat().some((a) => a.source === "pending"));
  // Nothing in it names what FORBIDDEN lists.
  const name = ["C", "L", "D", "R"].join("");
  has(broken((d) => void (d.aliases.TR![0]!.source = `${name} en`)), `data/aliases.json: names "${name}"`);
});
