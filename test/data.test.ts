import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { emoji, load, validate, type Data } from "../scripts/data.ts";

const ROOT = new URL("../", import.meta.url);
const read = (file: string): string => readFileSync(new URL(file, ROOT), "utf8");
const json = <T>(file: string): T => JSON.parse(read(file)) as T;

const data = load();
const flags = json<Record<string, { code: string; source: string; crop: string; notes: string[] }>>("data/flags.json");
const svgs = readdirSync(new URL("data/flags/", ROOT))
  .filter((f) => f.endsWith(".svg"))
  .map((f) => f.slice(0, -4))
  .sort();

/** data/ with one thing changed, to see the rules catch it. */
const broken = (change: (d: Data) => void): string[] => {
  const d = structuredClone(data);
  change(d);
  return validate(d);
};

test("data/ keeps every rule scripts/data.ts checks", () => {
  assert.deepEqual(validate(data), []);
});

test("data/: every region code of ISO 3166-1, Kosovo, and the exceptionally reserved codes", () => {
  const codes = Object.keys(data.countries);
  assert.equal(codes.length, 258);
  const reserved = codes.filter((c) => data.countries[c]!.status === "exceptionally-reserved");
  assert.deepEqual(reserved, ["AC", "CP", "DG", "EA", "EU", "IC", "TA", "UN"]);
  assert.deepEqual(codes.filter((c) => data.countries[c]!.status === "user-assigned"), ["XK"]);
  assert.equal(codes.filter((c) => data.countries[c]!.status === "official").length, 249);
  const uy = data.countries.UY!;
  assert.equal(uy.alpha3, "URY");
  assert.equal(uy.numeric, "858");
  assert.equal(uy.continent, "south-america");
  assert.deepEqual(uy.currencies, ["UYU"]);
  assert.deepEqual(uy.callingCodes, ["+598"]);
  assert.equal(uy.tld, ".uy");
  assert.deepEqual(data.timezones.regions.UY, ["America/Montevideo"]);
  assert.match(data.timezones.version, /^\d{4}[a-z]$/);
});

test("data/currencies.json: every code the first scaffold had keeps its flag (the market's currencies, withdrawn ones included)", () => {
  // The first scaffold's currency → region map, but the guilders and the CFP franc, which several places share (null).
  const scaffold: Record<string, string | null> = {
    AED: "AE", AFN: "AF", ALL: "AL", AMD: "AM", ANG: null, AOA: "AO", ARS: "AR", AUD: "AU", AWG: "AW", AZN: "AZ",
    BAM: "BA", BBD: "BB", BDT: "BD", BGN: "BG", BHD: "BH", BIF: "BI", BMD: "BM", BND: "BN", BOB: "BO", BRL: "BR",
    BSD: "BS", BTN: "BT", BWP: "BW", BYN: "BY", BZD: "BZ", CAD: "CA", CDF: "CD", CHF: "CH", CLP: "CL", CNH: "CN",
    CNY: "CN", COP: "CO", CRC: "CR", CUC: "CU", CUP: "CU", CVE: "CV", CZK: "CZ", DJF: "DJ", DKK: "DK", DOP: "DO",
    DZD: "DZ", EGP: "EG", ERN: "ER", ETB: "ET", EUR: "EU", FJD: "FJ", FKP: "FK", FOK: "FO", GBP: "GB", GEL: "GE",
    GGP: "GG", GHS: "GH", GIP: "GI", GMD: "GM", GNF: "GN", GTQ: "GT", GYD: "GY", HKD: "HK", HNL: "HN", HRK: "HR",
    HTG: "HT", HUF: "HU", IDR: "ID", ILS: "IL", IMP: "IM", INR: "IN", IQD: "IQ", IRR: "IR", ISK: "IS", JEP: "JE",
    JMD: "JM", JOD: "JO", JPY: "JP", KES: "KE", KGS: "KG", KHR: "KH", KID: "KI", KMF: "KM", KPW: "KP", KRW: "KR",
    KWD: "KW", KYD: "KY", KZT: "KZ", LAK: "LA", LBP: "LB", LKR: "LK", LRD: "LR", LSL: "LS", LYD: "LY", MAD: "MA",
    MDL: "MD", MGA: "MG", MKD: "MK", MMK: "MM", MNT: "MN", MOP: "MO", MRU: "MR", MUR: "MU", MVR: "MV", MWK: "MW",
    MXN: "MX", MYR: "MY", MZN: "MZ", NAD: "NA", NGN: "NG", NIO: "NI", NOK: "NO", NPR: "NP", NZD: "NZ", OMR: "OM",
    PAB: "PA", PEN: "PE", PGK: "PG", PHP: "PH", PKR: "PK", PLN: "PL", PYG: "PY", QAR: "QA", RON: "RO", RSD: "RS",
    RUB: "RU", RWF: "RW", SAR: "SA", SBD: "SB", SCR: "SC", SDG: "SD", SEK: "SE", SGD: "SG", SHP: "SH", SLE: "SL",
    SLL: "SL", SOS: "SO", SRD: "SR", SSP: "SS", STN: "ST", SVC: "SV", SYP: "SY", SZL: "SZ", THB: "TH", TJS: "TJ",
    TMT: "TM", TND: "TN", TOP: "TO", TRY: "TR", TTD: "TT", TVD: "TV", TWD: "TW", TZS: "TZ", UAH: "UA", UGX: "UG",
    UI: null, UP: null, UR: null, USD: "US", UYU: "UY", UZS: "UZ", VES: "VE", VND: "VN", VUV: "VU", WST: "WS", XAF: null,
    XAU: null, XCD: null, XCG: null, XDR: null, XOF: null, XPF: null, YER: "YE", ZAR: "ZA", ZMW: "ZM", ZWG: "ZW",
  };
  for (const [code, region] of Object.entries(scaffold)) assert.equal(data.currencies[code]?.flag, region, code);
  // Every region the first scaffold drew is still a currency's.
  const regions = new Set(Object.values(data.currencies).map((c) => c.flag));
  for (const r of svgs) if (Object.values(scaffold).includes(r)) assert.ok(regions.has(r), r);
});

test("data/currencies.json: a flag only for legal tender issued for one place", () => {
  const c = data.currencies;
  // Units of account and fund codes are no legal tender; PRB and SLS are national, but issued for places without a code of their own.
  for (const code of ["UI", "UP", "UR", "UFV", "UTM", "UVA", "CLF", "COU", "MXV", "BOV", "UYI", "UYW", "CHE", "CHW", "USN", "PRB", "SLS"]) {
    assert.equal(c[code]!.flag, null, code);
  }
  for (const [code, r] of Object.entries(c)) if (["fund", "unit-of-account", "metal"].includes(r.kind)) assert.equal(r.flag, null, code);
  assert.deepEqual([c.PRB!.kind, c.PRB!.iso, c.SLS!.kind, c.SLS!.iso], ["national", false, "national", false]);
  // Several places' or nobody's: none either, the euro aside (the European Union's).
  for (const code of ["XAF", "XOF", "XCD", "XDR", "XPF", "XCG", "ANG"]) assert.equal(c[code]!.flag, null, code);
  for (const [code, r] of Object.entries(c)) if (r.kind === "supranational" && code !== "EUR") assert.equal(r.flag, null, code);
  assert.equal(c.EUR!.flag, "EU");
  // A territory's own issue has the territory's flag.
  for (const [code, region] of Object.entries({ GGP: "GG", JEP: "JE", IMP: "IM", FOK: "FO", KID: "KI", TVD: "TV", CNH: "CN" })) assert.equal(c[code]!.flag, region, code);
});

test("data/currencies.json: symbols, minor units, ISO or not, and each non-ISO code's ISO equivalent", () => {
  const c = data.currencies;
  assert.deepEqual(c.UYU!.symbols, { international: "$U", local: "$" });
  assert.deepEqual(c.USD!.symbols, { international: "US$", local: "$" });
  assert.equal(c.JPY!.minorUnits, 0);
  assert.equal(c.KWD!.minorUnits, 3);
  assert.equal(c.XAU!.minorUnits, null);
  for (const [code, iso] of Object.entries({ CNH: "CNY", GGP: "GBP", IMP: "GBP", JEP: "GBP", FOK: "DKK", KID: "AUD", TVD: "AUD", UI: "UYI", UP: "UYW" })) {
    assert.equal(c[code]!.iso, false, code);
    assert.equal(c[code]!.isoEquivalent, iso, code);
  }
  assert.equal(c.UR!.iso, false);
  for (const code of ["HRK", "BGN", "ANG", "CUC", "SLL", "ZWL"]) assert.equal(c[code]!.kind, "historic", code);
});

test("data/names/: English names every code; each language's codes are data/'s", () => {
  const en = data.names.en!;
  assert.equal(Object.keys(en.countries).length, Object.keys(data.countries).length);
  assert.equal(Object.keys(en.currencies).length, Object.keys(data.currencies).length);
  assert.equal(en.countries.UY, "Uruguay");
  assert.equal(data.names.es!.countries.DE, "Alemania");
  for (const tag of Object.keys(data.names)) assert.match(tag, /^[a-z]{2,3}(-[A-Z][a-z]{3})?(-[A-Z]{2})?$/);
});

test("the rules catch what breaks them", () => {
  const has = (errors: string[], text: string) => assert.ok(errors.some((e) => e.includes(text)), `${text} not in ${errors.join("; ")}`);
  has(broken((d) => void (d.countries.UY!.currencies = ["ZZZ"])), "UY: currency ZZZ");
  has(broken((d) => void (d.currencies.UYU!.countries = ["ZZ"])), "UYU: country ZZ");
  has(broken((d) => void (d.currencies.UYU!.flag = "ZZ")), "UYU: flag ZZ");
  has(broken((d) => void d.collections.collections[0]!.members.push("ZZ")), "member ZZ");
  has(broken((d) => void (d.names.es!.countries.ZZ = "Zeta")), "names/es.json: countries: ZZ");
  has(broken((d) => void delete d.names.en!.countries.UY), "no name for the country UY");
  has(broken((d) => void delete d.timezones.regions.UY), "timezones.json: no UY");
  has(broken((d) => void (d.countries.AR!.alpha3 = "URY")), "alpha3 URY is AR's too");
  has(broken((d) => void (d.countries.UY!.status = "user-assigned")), "UY: status");
  has(broken((d) => void (d.currencies.CNH!.isoEquivalent = "UI")), "CNH: isoEquivalent UI");
  has(broken((d) => void (d.countries.UY!.callingCodes = ["598"])), "calling code 598");
  // A flag only for legal tender: none for a fund code, a unit of account or a metal, nor a national code without ISO's.
  has(broken((d) => void (d.currencies.UYI!.flag = "UY")), "UYI: flag UY, but a fund code shows none");
  has(broken((d) => void (d.currencies.UI!.flag = "UY")), "UI: flag UY, but a unit-of-account code shows none");
  has(broken((d) => void (d.currencies.PRB!.flag = "MD")), "PRB: flag MD, but a national currency without an ISO code shows none");
  // None for a currency several places share, the euro aside; and the flag of a place that uses it.
  has(broken((d) => void (d.currencies.XPF!.flag = "PF")), "XPF: flag PF, but a currency several places share shows none of theirs");
  has(broken((d) => void (d.currencies.XCD!.flag = "AG")), "XCD: flag AG, but a currency several places share");
  has(broken((d) => void (d.currencies.UYU!.flag = "AR")), "UYU: flag AR, a place that uses neither UYU");
  assert.deepEqual(broken((d) => void (d.currencies.GGP!.flag = "GG")), []);
  // One international symbol per currency, but a market code and the ISO code it stands for.
  has(broken((d) => void (d.currencies.BSD!.symbols.international = "BN$")), "international symbol BN$ is BND's too");
  // English: a country as it asked to be named, and no name starting with "The".
  has(broken((d) => void (d.names.en!.countries.BS = "The Bahamas")), "BS: \"The Bahamas\" starts with \"The\"");
  has(broken((d) => void (d.names.en!.countries.TR = "Turkey")), "TR: not \"Türkiye\"");
  // A release refuses an open doubt.
  const doubt = structuredClone(data);
  doubt.currencies.UYU!.notes.push("DOUBT: which symbol?");
  assert.ok(validate(doubt, { release: true }).some((e) => e.includes("UYU: a note with an open DOUBT")));
  assert.ok(!validate(doubt).some((e) => e.includes("DOUBT")));
  // No file in data/ names what FORBIDDEN lists, as data or as text (the name in pieces, so this file doesn't spell it).
  const name = ["C", "L", "D", "R"].join("");
  has(broken((d) => void d.collections.collections[0]!.notes.push(`Compared with ${name}.`)), `data/collections.json: names "${name}"`);
  has(broken((d) => void (d.names.es!.countries.UY = "Uruguay (unicode-org)")), "data/names/es.json: names \"unicode-org\"");
  has(broken((d) => void (d.others["README.md"] += `\nSee ${name.toLowerCase()}.unicode.org.\n`)), `data/README.md: names "${name.toLowerCase()}"`);
  has(broken((d) => void (d.others["flags/UY.svg"] += `<!-- ${name} -->`)), `data/flags/UY.svg: names "${name}"`);
  // Nor the flag drawings' repository, which only the README's Credits and Develop name.
  has(broken((d) => void (d.others["flags.json"] += "\nregion-flags\n")), 'flags.json: names "region-flags"');
  has(broken((d) => void d.collections.collections[0]!.sources.push("https://github.com/google/region-flags")), 'collections.json: names "region-flags"');
  assert.deepEqual(Object.keys(data.others).filter((f) => !f.startsWith("flags/")), ["README.md", "flags.json"]);
  assert.equal(Object.keys(data.others).filter((f) => f.startsWith("flags/")).length, svgs.length);
  // Currencies: a kind of the documented eight, nothing else.
  for (const kind of ["bogus", "nationl", "other", ""]) has(broken((d) => void ((d.currencies.UYU as { kind: string }).kind = kind)), `UYU: kind ${JSON.stringify(kind)}`);
  // A country's currencies and a currency's countries agree.
  has(broken((d) => void (d.currencies.USD!.countries = d.currencies.USD!.countries.filter((c) => c !== "HT"))), "USD: countries lacks HT");
  has(broken((d) => void (d.countries.HT!.currencies = ["HTG"])), "HT: currencies lacks USD");
  has(broken((d) => void d.countries.HR!.currencies.push("HRK")), "HR: HRK, which is historic");
  has(broken((d) => void (d.currencies.HRK!.countries = ["HR"])), "HRK: historic (in use nowhere), but countries HR");
  // A fund code or a unit of account lists its country without the country listing it (UI: UY, which lists UYU).
  assert.ok(data.currencies.UI!.countries.includes("UY") && !data.countries.UY!.currencies.includes("UI"));
  // Collections: every field of its type; a release wants sources for every collection.
  const first = (d: Data) => d.collections.collections[0] as unknown as Record<string, unknown>;
  has(broken((d) => void (first(d).sources = "x")), "sources is not a list of sources");
  has(broken((d) => void delete first(d).notes), "notes is not a list of notes");
  has(broken((d) => void delete first(d).volatility), "no volatility");
  has(broken((d) => void (first(d).name = { en: "x", es: "x" })), "collections' names are in data/names/<tag>.json");
  has(broken((d) => void (d.names.es!.collections = { "no-such": "x" })), "names/es.json: collections: no-such");
  has(broken((d) => void delete d.names.en!.collections), "no name for the collection");
  // A field that is missing is a line naming it, never an exception.
  has(broken((d) => void delete (d.currencies.UYU as Partial<Data["currencies"][string]>).countries), "UYU: countries is not a list of strings");
  has(broken((d) => void delete (d.countries.UY as Partial<Data["countries"][string]>).languages), "UY: languages is not a list of strings");
  has(broken((d) => void delete first(d).definition), "no definition");
  has(broken((d) => void delete first(d).members), "members is not a list of strings");
  has(broken((d) => void delete (d.names.es as Partial<Data["names"][string]>).countries), "names/es.json: no countries");
  has(broken((d) => void ((d as { timezones: unknown }).timezones = {})), "timezones.json: not { version, regions }");
  // Time zones: each once in its region.
  has(broken((d) => void d.timezones.regions.UY!.push("America/Montevideo")), "UY: America/Montevideo twice");
  // A release has the research's collections, never the fixture, each with its sources, and a flag for every region.
  const sourceless = data.collections.collections.map((c, i) => (i === 0 ? { ...c, sources: [] } : c));
  const release = validate(
    { ...data, collections: { ...data.collections, fixture: true, collections: sourceless }, flags: data.flags.slice(1) },
    { release: true },
  );
  has(release, "a fixture");
  has(release, `${data.collections.collections[0]!.id}: no sources`);
  has(release, `no flag for ${data.flags[0]}`);
});

test("data/timezones.json: every zone one the tz database has (the runtime's, as Intl knows it)", () => {
  const unknown: string[] = [];
  for (const [code, zones] of Object.entries(data.timezones.regions)) {
    for (const zone of zones) {
      try {
        new Intl.DateTimeFormat("en", { timeZone: zone });
      } catch {
        unknown.push(`${code}: ${zone}`);
      }
    }
  }
  assert.deepEqual(unknown, [], "a zone this runtime's tz database lacks: a typo, or a zone newer than its release");
});

test("emoji: a code's regional indicator symbols", () => {
  assert.equal(emoji("UY"), "🇺🇾");
  assert.equal(emoji("eu"), "🇪🇺");
  assert.equal([...emoji("XK")].length, 2);
});

test("data/flags.json: one entry per flag, sorted, saying its source, crop and notes", () => {
  assert.deepEqual(Object.keys(flags), svgs);
  for (const [code, f] of Object.entries(flags)) {
    assert.equal(f.code, code);
    // region-flags' file (its own, or the one it flies: FLOWN), or the drawing scripts/flags.py makes (DRAWN).
    assert.match(f.source, /^svg\/[A-Z]{2}\.svg$|^scripts\/flags\.py [a-z_]+\(\)$/, code);
    assert.ok(["center", "hoist", "fly"].includes(f.crop), `${code}: crop ${f.crop}`);
    assert.ok(Array.isArray(f.notes) && f.notes.every((n) => typeof n === "string" && n.length > 0), code);
  }
  assert.equal(flags.UY?.crop, "hoist");
  assert.match(flags.NP?.notes.join(" ") ?? "", /Background added/);
  assert.match(flags.MX?.notes.join(" ") ?? "", /Exempt from copyright/);
  assert.equal(flags.MQ?.source, "svg/FR.svg");
});

test("data/flags: square 512 SVGs of plain paths, clip paths and gradients, their ids their own, in one line", () => {
  for (const code of svgs) {
    const text = read(`data/flags/${code}.svg`);
    assert.ok(text.startsWith('<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><'), code);
    // Written small (scripts/flags.py): no comment, no whitespace between elements; where each flag comes from is data/flags.json's.
    assert.ok(text.endsWith("</svg>\n") && !text.includes("<!--") && !/>\s+</.test(text), code);
    const tags = new Set([...text.matchAll(/<([a-zA-Z]+)/g)].map((m) => m[1]));
    for (const tag of tags) assert.ok(["svg", "defs", "clipPath", "linearGradient", "radialGradient", "stop", "g", "path"].includes(tag!), `${code}: <${tag}>`);
    for (const [, id] of text.matchAll(/id="([^"]+)"/g)) assert.ok(id!.startsWith(`flag-${code.toLowerCase()}-`), `${code}: id ${id}`);
  }
});
/** The asset catalog's copy of a data/flags SVG, as scripts/platforms.py's catalog() writes it: 48 points, the same defs
 * and path data, each path with its groups' style and its own on itself, only clip groups left. */
const catalogCopy = (svg: string): string => {
  const ORDER = ["fill", "fill-opacity", "fill-rule", "stroke", "stroke-width", "stroke-opacity", "stroke-linejoin", "stroke-linecap", "stroke-miterlimit"];
  const open = svg.indexOf(">") + 1;
  const head = svg.slice(0, open).replace('width="512" height="512"', 'width="48" height="48"');
  let rest = svg.slice(open);
  const defs = rest.startsWith("<defs>") ? rest.slice(0, rest.indexOf("</defs>") + "</defs>".length) : "";
  rest = rest.slice(defs.length);
  const styles: Record<string, string>[] = [{}];
  const clips: boolean[] = [];
  let out = "";
  for (const [tag] of rest.matchAll(/<[^>]+>/g)) {
    const attrs: Record<string, string> = Object.fromEntries([...tag.matchAll(/([a-z-]+)="([^"]*)"/g)].map((m) => [m[1]!, m[2]!]));
    if (tag.startsWith("<g")) {
      const { "clip-path": clip, ...style } = attrs;
      styles.push({ ...styles.at(-1), ...style });
      clips.push(clip !== undefined);
      if (clip !== undefined) out += `<g clip-path="${clip}">`;
    } else if (tag === "</g>") {
      styles.pop();
      if (clips.pop()) out += "</g>";
    } else if (tag.startsWith("<path")) {
      const { d, ...own } = attrs;
      const style: Record<string, string> = { ...styles.at(-1), ...own };
      out += `<path d="${d}"` + ORDER.filter((k) => k in style).map((k) => ` ${k}="${style[k]}"`).join("") + "/>";
    }
  }
  return `${head}${defs}${out}</svg>\n`;
};

test("every platform's copy is there and current (scripts/platforms.py --check says the same, byte for byte)", () => {
  const xcassets = "clients/swift/Sources/LocaleAtlas/Resources/Flags.xcassets";
  const drawables = "clients/android/src/main/res/drawable";
  assert.deepEqual(readdirSync(new URL("flags/", ROOT)).filter((f) => f.endsWith(".svg")).sort(), svgs.map((c) => `${c}.svg`));
  assert.deepEqual(
    readdirSync(new URL(`${xcassets}/`, ROOT)).filter((f) => f.endsWith(".imageset")).sort(),
    svgs.map((c) => `flag-${c.toLowerCase()}.imageset`),
  );
  assert.deepEqual(
    readdirSync(new URL(`${drawables}/`, ROOT)).filter((f) => f.startsWith("locale_atlas_flag_")).sort(),
    svgs.map((c) => `locale_atlas_flag_${c.toLowerCase()}.xml`),
  );
  for (const code of svgs) {
    const cc = code.toLowerCase();
    const svg = read(`data/flags/${code}.svg`);
    assert.equal(read(`flags/${code}.svg`), svg, `flags/${code}.svg`);
    const copy = read(`${xcassets}/flag-${cc}.imageset/${cc}.svg`);
    assert.equal(copy, catalogCopy(svg), cc);
    // CoreSVG is asked to inherit nothing (scripts/platforms.py): a group in the catalog's copy only clips.
    assert.ok([...copy.matchAll(/<g [^>]*>/g)].every(([g]) => /^<g clip-path="[^"]+">$/.test(g)), cc);
    const contents = json<{ images: { filename: string }[]; properties: Record<string, unknown> }>(`${xcassets}/flag-${cc}.imageset/Contents.json`);
    assert.equal(contents.images[0]?.filename, `${cc}.svg`);
    assert.equal(contents.properties["preserves-vector-representation"], true);
    const xml = read(`${drawables}/locale_atlas_flag_${cc}.xml`);
    assert.ok(xml.includes('android:viewportWidth="512"') && !xml.includes("@color/"), cc);
    assert.equal(xml.match(/<path /g)?.length, svg.match(/<path /g)!.length - (svg.match(/<clipPath /g)?.length ?? 0), cc);
  }
  assert.ok(existsSync(new URL(`${xcassets}/Contents.json`, ROOT)));
});

test("the drawables put whitespace before each <aapt:attr> and <gradient>, which the Android tools' renderer needs", () => {
  // It reads a gradient as its path's second node and the <gradient> as the <aapt:attr>'s, after a text node; with
  // none, it draws the path unfilled (scripts/platforms.py drawable()).
  const drawables = "clients/android/src/main/res/drawable";
  let gradients = 0;
  for (const file of readdirSync(new URL(`${drawables}/`, ROOT)).filter((f) => f.startsWith("locale_atlas_flag_"))) {
    const xml = read(`${drawables}/${file}`);
    gradients += xml.match(/<aapt:attr\b/g)?.length ?? 0;
    assert.equal(xml.match(/<aapt:attr\b/g)?.length ?? 0, xml.match(/<gradient\b/g)?.length ?? 0, file);
    assert.ok(!/\S<(?:aapt:attr|gradient)\b/.test(xml), file);
  }
  assert.ok(gradients > 0);
});
