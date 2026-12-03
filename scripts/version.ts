/**
 * The package's version is package.json's, and this writes it everywhere else it is kept, so a release bumps one
 * number. `npm version` runs it (the `version` script) right after it bumps package.json:
 *
 *   npm version minor                          # x.y.z → x.(y+1).0 everywhere, committed and tagged v<version>
 *   npm version patch --no-git-tag-version     # … left uncommitted
 *   node scripts/version.ts                    # writes package.json's version again, if one was edited by hand
 *
 * The copies matter: the web reads the flags at its own version (`locale-atlas@<version>` on jsDelivr), JitPack builds
 * the tag `v<version>` and SwiftPM resolves it, so each must say the version it ships in. `test/version.test.ts`
 * fails when any of them disagrees with package.json.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const ROOT = new URL("../", import.meta.url);

/**
 * Each file that keeps a copy of the version, and where in it: the version is the pattern's first group. A pattern
 * can match more than once in its file (the README's install lines and jsDelivr URLs); every match is a copy.
 */
export const COPIES: readonly { file: string; pattern: RegExp }[] = [
  { file: "src/version.ts", pattern: /export const VERSION = "([^"]+)"/g },
  { file: "clients/swift/Sources/LocaleAtlas/Version.swift", pattern: /static let version = "([^"]+)"/g },
  { file: "clients/android/gradle.properties", pattern: /^version=(\S+)$/gm },
  { file: "Package.swift", pattern: /locale-atlas", from: "([^"]+)"/g },
  { file: "README.md", pattern: /com\.github\.guillecura:locale-atlas:v([0-9][0-9A-Za-z.-]*)/g },
  { file: "README.md", pattern: /github\.com\/guillecura\/locale-atlas", from: "([^"]+)"/g },
  { file: "README.md", pattern: /locale-atlas@(\d+\.\d+\.\d+[0-9A-Za-z.-]*)\//g },
  { file: "examples/compose/build.gradle.kts", pattern: /com\.github\.guillecura:locale-atlas:v([0-9][0-9A-Za-z.-]*)/g },
];

/** package.json's version. */
export const packageVersion = (): string => (JSON.parse(readFileSync(new URL("package.json", ROOT), "utf8")) as { version: string }).version;

const read = (file: string): string => readFileSync(new URL(file, ROOT), "utf8");

/** Each copy and the versions it says (none where the pattern is not found). */
export function copies(): { file: string; pattern: RegExp; says: string[] }[] {
  return COPIES.map(({ file, pattern }) => ({ file, pattern, says: [...read(file).matchAll(pattern)].map((m) => m[1] ?? "") }));
}

/** Writes `version` into every copy; answers the files it changed. Throws when a copy's pattern is not found. */
export function write(version: string): string[] {
  if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(version)) throw new Error(`not a version: ${version}`);
  const changed = new Set<string>();
  for (const { file, pattern } of COPIES) {
    const text = read(file);
    if (![...text.matchAll(pattern)].length) throw new Error(`${file}: no version where scripts/version.ts looks for it (${pattern})`);
    // The version is the match's last occurrence of it (each pattern ends at, or just after, the version).
    const next = text.replace(pattern, (whole, old: string) => {
      const at = whole.lastIndexOf(old);
      return whole.slice(0, at) + version + whole.slice(at + old.length);
    });
    if (next === text) continue;
    writeFileSync(new URL(file, ROOT), next);
    changed.add(file);
  }
  return [...changed];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const version = packageVersion();
  const changed = write(version);
  // Under `npm version`, what this wrote goes into the same commit as package.json.
  if (process.env.npm_lifecycle_event === "version") execFileSync("git", ["add", "--", ...new Set(COPIES.map((c) => c.file))], { cwd: fileURLToPath(ROOT) });
  console.log(JSON.stringify({ version, changed }));
}
