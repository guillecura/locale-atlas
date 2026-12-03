import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { currencyFlagUrl, currencyRegion, flagPath, flagUrl, hasFlag, regions, VERSION } from "../src/index.ts";

const ROOT = new URL("../", import.meta.url);
const read = (file: string): string => readFileSync(new URL(file, ROOT), "utf8");
const flagged = Object.keys(JSON.parse(read("data/flags.json")) as Record<string, unknown>).sort();
// Each currency's flag, as data/currencies.json says it, where the region has one.
const currencies = Object.fromEntries(
  Object.entries(JSON.parse(read("data/currencies.json")) as Record<string, { flag: string | null }>).map(([code, c]) => [
    code,
    c.flag !== null && flagged.includes(c.flag) ? c.flag : null,
  ]),
);

test("regions: every region with a flag, sorted, frozen; each one's file is in flags/", () => {
  assert.deepEqual([...regions], flagged);
  assert.ok(regions.length >= 159);
  assert.ok(Object.isFrozen(regions));
  assert.throws(() => (regions as string[]).push("XX"));
  for (const r of regions) assert.ok(existsSync(new URL(`flags/${r}.svg`, ROOT)), r);
});

test("currencyRegion: data/currencies.json, in any case; null for the flagless and for codes it does not know", () => {
  for (const [code, region] of Object.entries(currencies)) {
    assert.equal(currencyRegion(code), region, code);
    assert.equal(currencyRegion(code.toLowerCase()), region, code.toLowerCase());
  }
  assert.equal(currencyRegion("UYU"), "UY");
  assert.equal(currencyRegion("uyu"), "UY");
  assert.equal(currencyRegion("Eur"), "EU");
  assert.equal(currencyRegion("usd"), "US");
  assert.equal(currencyRegion("CNH"), "CN");
  for (const code of ["XAF", "XOF", "XCD", "XPF", "XCG", "ANG", "XDR", "XAU", "UI", "ui", "UP", "UR"]) assert.equal(currencyRegion(code), null, code);
  // Withdrawn codes the market still quotes keep their flag.
  for (const [code, region] of Object.entries({ HRK: "HR", BGN: "BG", CUC: "CU", SLL: "SL" })) assert.equal(currencyRegion(code), region, code);
  // Unknown, empty, not a string, and the keys every object has: none is a currency.
  for (const code of ["ZZZ", "", " UYU", "UY", "__proto__", "constructor", "toString", "hasOwnProperty", null, undefined]) {
    assert.equal(currencyRegion(code), null, String(code));
  }
  assert.equal(currencyRegion(42 as unknown as string), null);
});

test("hasFlag and flagPath: every region, in any case; nothing for a code without a flag", () => {
  for (const r of regions) {
    assert.equal(hasFlag(r), true, r);
    assert.equal(hasFlag(r.toLowerCase()), true, r);
    assert.equal(flagPath(r), `flags/${r}.svg`);
    assert.equal(flagPath(r.toLowerCase()), `flags/${r}.svg`);
  }
  assert.equal(flagPath("UY"), "flags/UY.svg");
  assert.equal(flagPath("eu"), "flags/EU.svg");
  for (const code of ["ZZ", "QO", "", "UYU", "uy ", "__proto__", "constructor", null, undefined]) {
    assert.equal(hasFlag(code), false, String(code));
    assert.equal(flagPath(code), null, String(code));
  }
});

test("flagUrl: jsDelivr, pinned to this version unless told another, or another npm CDN", () => {
  assert.equal(flagUrl("UY"), `https://cdn.jsdelivr.net/npm/locale-atlas@${VERSION}/flags/UY.svg`);
  assert.equal(flagUrl("uy"), `https://cdn.jsdelivr.net/npm/locale-atlas@${VERSION}/flags/UY.svg`);
  assert.equal(flagUrl("UY", { version: "0.1.0" }), "https://cdn.jsdelivr.net/npm/locale-atlas@0.1.0/flags/UY.svg");
  assert.equal(flagUrl("UY", { cdn: "https://unpkg.com/" }), `https://unpkg.com/locale-atlas@${VERSION}/flags/UY.svg`);
  assert.equal(flagUrl("UY", { cdn: "https://unpkg.com", version: "0" }), "https://unpkg.com/locale-atlas@0/flags/UY.svg");
  for (const code of ["ZZ", "", null, undefined]) assert.equal(flagUrl(code), null, String(code));
  // The URL's path is the file's in the package: what jsDelivr serves is flags/ as npm packs it.
  for (const r of regions) assert.ok(flagUrl(r).endsWith(`/locale-atlas@${VERSION}/${flagPath(r)}`), r);
});

test("currencyFlagUrl: the currency's region's flag, null where the currency has none", () => {
  assert.equal(currencyFlagUrl("UYU"), `https://cdn.jsdelivr.net/npm/locale-atlas@${VERSION}/flags/UY.svg`);
  assert.equal(currencyFlagUrl("eur"), `https://cdn.jsdelivr.net/npm/locale-atlas@${VERSION}/flags/EU.svg`);
  assert.equal(currencyFlagUrl("GGP", { version: "0.1.0" }), "https://cdn.jsdelivr.net/npm/locale-atlas@0.1.0/flags/GG.svg");
  for (const code of ["XAF", "UI", "ZZZ", "", null, undefined]) assert.equal(currencyFlagUrl(code), null, String(code));
  for (const [code, region] of Object.entries(currencies)) {
    assert.equal(currencyFlagUrl(code), region === null ? null : flagUrl(region), code);
  }
});

test("the package's exports: each flag is importable as locale-atlas/flags/<CC>.svg, the data as locale-atlas/data/*.json", () => {
  for (const r of regions) {
    assert.equal(fileURLToPath(import.meta.resolve(`locale-atlas/${flagPath(r)}`)), fileURLToPath(new URL(`flags/${r}.svg`, ROOT)));
  }
  for (const file of ["countries", "currencies", "collections", "timezones", "flags", "names/es"]) {
    assert.equal(fileURLToPath(import.meta.resolve(`locale-atlas/data/${file}.json`)), fileURLToPath(new URL(`data/${file}.json`, ROOT)));
  }
  const pkg = JSON.parse(read("package.json")) as { files: string[]; sideEffects: boolean; dependencies?: unknown };
  assert.ok(pkg.files.includes("flags") && pkg.files.includes("data/*.json") && pkg.files.includes("data/names"));
  assert.equal(pkg.sideEffects, false);
  assert.equal(pkg.dependencies, undefined);
});

test("the flag module stays small: codes only, no flag drawn in it, no country or currency data", () => {
  // src/flags.ts and everything it imports.
  const files = ["src/flags.ts", "src/data/flags.ts", "src/version.ts"];
  const imported = (file: string) => [...read(file).matchAll(/from "\.{1,2}\/([^"]+)"/g)].map((m) => m[1]!);
  assert.deepEqual(imported("src/flags.ts").sort(), ["data/flags.ts", "version.ts"]);
  assert.deepEqual(imported("src/data/flags.ts"), []);
  for (const file of files) assert.ok(!/<svg|<path|data:image/.test(read(file)), `${file} holds a drawing`);
  const size = files.reduce((n, f) => n + read(f).length, 0);
  assert.ok(size < 16_000, `the flag module's sources are ${size} bytes`);
});
