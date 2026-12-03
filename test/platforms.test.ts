import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { ANDROID, SWIFT, load, outputs, run } from "../scripts/data.ts";
import { FILE, render } from "../scripts/golden.ts";

// The three platforms answer alike. The web's modules (src/data/, src/names/) and the JSON Swift and Android read are
// all made from data/ by scripts/data.ts, and must be what it makes now; the Kotlin flag map is scripts/platforms.py's.
// test/golden.json is what the web answers to a sample of questions, and the Swift and Kotlin tests ask their own API
// the same: so a platform that answers otherwise fails its own tests, and a golden file left behind fails here.

const ROOT = new URL("../", import.meta.url);
const read = (file: string): string => readFileSync(new URL(file, ROOT), "utf8");
const flagged = Object.keys(JSON.parse(read("data/flags.json")) as Record<string, unknown>).sort();

test("every copy of data/ is what scripts/data.ts makes of it now (run node scripts/data.ts after changing data/)", () => {
  const { changed, stale, errors } = run({ check: true });
  assert.deepEqual(errors, []);
  assert.deepEqual(changed, [], "not what data/ makes");
  assert.deepEqual(stale, [], "stale");
});

test("Swift and Android read the same bytes, one file per language", () => {
  const files = outputs(load());
  const swift = [...files.keys()].filter((p) => p.startsWith(`${SWIFT}/`)).map((p) => p.slice(SWIFT.length));
  const android = [...files.keys()].filter((p) => p.startsWith(`${ANDROID}/`)).map((p) => p.slice(ANDROID.length));
  assert.deepEqual(swift, android);
  for (const p of swift) assert.equal(read(`${SWIFT}${p}`), read(`${ANDROID}${p}`), p);
  const languages = readdirSync(new URL("data/names/", ROOT)).map((f) => f.replace(".json", "")).sort();
  assert.deepEqual(readdirSync(new URL(`${SWIFT}/names/`, ROOT)).map((f) => f.replace(".json", "")).sort(), languages);
  assert.deepEqual(readdirSync(new URL("src/names/", ROOT)).map((f) => f.replace(".ts", "")).sort(), languages);
});

test("test/golden.json is what the web answers now (npm run data writes it): Swift's and Kotlin's tests answer alike", async () => {
  assert.equal(read(FILE), await render(), `${FILE} is stale: run node scripts/golden.ts`);
});

test("Android's flag map is data/flags.json's, each region to its own drawable (scripts/platforms.py)", () => {
  const kotlin = read("clients/android/src/main/kotlin/io/localeatlas/Flags.kt");
  const block = (start: string) => kotlin.slice(kotlin.indexOf(start), kotlin.indexOf("\n)", kotlin.indexOf(start)));
  assert.deepEqual([...block("REGIONS: List<String> = listOf(").matchAll(/"([A-Z]+)"/g)].map((m) => m[1]), flagged);
  const drawables = [...block("FLAGS: Map<String, Int> = mapOf(").matchAll(/"([A-Z]+)" to R\.drawable\.locale_atlas_flag_([a-z]+)/g)];
  assert.deepEqual(drawables.map((m) => m[1]), flagged);
  for (const m of drawables) assert.equal(m[2], m[1]!.toLowerCase());
  // Swift's flags are the bundle index's, its images the asset catalog's.
  const index = JSON.parse(read(`${SWIFT}/index.json`)) as { flags: string[] };
  assert.deepEqual(index.flags, flagged);
  const catalog = readdirSync(new URL("clients/swift/Sources/LocaleAtlas/Resources/Flags.xcassets/", ROOT))
    .filter((f) => f.endsWith(".imageset"))
    .map((f) => f.slice("flag-".length, -".imageset".length).toUpperCase())
    .sort();
  assert.deepEqual(catalog, flagged);
});
