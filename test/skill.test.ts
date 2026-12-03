import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { installSkill, SKILL_SOURCE, skillState } from "../src/skill.ts";
import { VERSION } from "../src/version.ts";

const SOURCE = readFileSync(join(SKILL_SOURCE, "SKILL.md"), "utf8");
const CLI = fileURLToPath(new URL("../src/cli.ts", import.meta.url));
const ROOT = fileURLToPath(new URL("../", import.meta.url));

function project() {
  return mkdtempSync(join(tmpdir(), "locale-atlas-skill-"));
}

function io(answer: boolean) {
  const said: string[] = [];
  const asked: string[] = [];
  return { said, asked, ask: async (q: string) => (asked.push(q), answer), say: (l: string) => void said.push(l) };
}

test("the skill: frontmatter with a name and a description, for npx skills add as for Claude Code", () => {
  const front = /^---\n([\s\S]*?)\n---\n/.exec(SOURCE)?.[1] ?? "";
  assert.match(front, /^name: locale-atlas$/m);
  // The Agent Skills format: a description of at most 1024 characters, which is what an agent reads to pick it.
  const description = /^description: (.+)$/m.exec(front)?.[1] ?? "";
  assert.ok(description.length >= 40 && description.length <= 1024, `description: ${description.length} characters`);
  // The package is MIT: the skill says so, and nowhere that the package is public domain.
  assert.match(SOURCE, /\bMIT\b/);
  assert.doesNotMatch(SOURCE, /CC0[ -]1\.0|public[- ]domain locale|no credit needed/i);
});

test("the skill teaches the three platforms and the rules", () => {
  for (const call of ["import LocaleAtlas", "import io.localeatlas.LocaleAtlas", 'from "locale-atlas"', "supported(", "names(", "flagUrl("])
    assert.ok(SOURCE.includes(call), call);
  for (const rule of [/\bdated\b/, /not legal advice/, /per authority/, /fall back to English/]) assert.match(SOURCE, rule);
});

test("the repository is a plugin source as the whitebear marketplace reads it, and npm ships the skill", () => {
  // Claude Code loads skills/<name>/SKILL.md from a repository without a manifest, as it does exchange-rates-uy's;
  // npx skills add guillecura/locale-atlas finds the same file.
  assert.deepEqual(readdirSync(join(ROOT, "skills")).filter((f) => !f.startsWith(".")), ["locale-atlas"]);
  const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as { files: string[]; bin: Record<string, string> };
  assert.ok(pkg.files.includes("skills"));
  assert.equal(pkg.bin["locale-atlas"], "dist/cli.js");
});

test("skill: copied into .claude/skills/locale-atlas; a second run finds it the same and writes nothing", async () => {
  const cwd = project();
  try {
    const first = io(true);
    assert.equal(await installSkill(first, { cwd }), 0);
    assert.equal(readFileSync(join(cwd, ".claude/skills/locale-atlas/SKILL.md"), "utf8"), SOURCE);
    assert.equal(first.asked.length, 0);
    assert.match(first.said[0] ?? "", /\.claude\/skills\/locale-atlas\/SKILL\.md/);
    const second = io(true);
    await installSkill(second, { cwd });
    assert.equal(second.asked.length, 0);
    assert.match(second.said[0] ?? "", /already/);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test("skill: a copy that differs is replaced only after a yes", async () => {
  const cwd = project();
  const file = join(cwd, ".claude/skills/locale-atlas/SKILL.md");
  try {
    mkdirSync(join(cwd, ".claude/skills/locale-atlas"), { recursive: true });
    writeFileSync(file, "edited");
    assert.equal(skillState(SKILL_SOURCE, join(cwd, ".claude/skills/locale-atlas")), "different");
    const no = io(false);
    await installSkill(no, { cwd });
    assert.equal(no.asked.length, 1);
    assert.equal(readFileSync(file, "utf8"), "edited");
    const yes = io(true);
    await installSkill(yes, { cwd });
    assert.equal(yes.asked.length, 1);
    assert.equal(readFileSync(file, "utf8"), SOURCE);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test("skill --dir: another agent's folder, relative to the project or absolute", async () => {
  const cwd = project();
  const elsewhere = project();
  try {
    await installSkill(io(true), { cwd, dir: ".agents/skills" });
    assert.equal(readFileSync(join(cwd, ".agents/skills/locale-atlas/SKILL.md"), "utf8"), SOURCE);
    await installSkill(io(true), { cwd, dir: elsewhere });
    assert.equal(readFileSync(join(elsewhere, "locale-atlas/SKILL.md"), "utf8"), SOURCE);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
    rmSync(elsewhere, { recursive: true, force: true });
  }
});

test("npx locale-atlas skill: the CLI copies it; with no terminal, a copy that differs is left as it is", () => {
  const cwd = project();
  const run = (...args: string[]) => execFileSync(process.execPath, [CLI, ...args], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  try {
    assert.equal(run("--version").trim(), VERSION);
    assert.match(run("skill"), /\.claude\/skills\/locale-atlas\/SKILL\.md/);
    assert.equal(readFileSync(join(cwd, ".claude/skills/locale-atlas/SKILL.md"), "utf8"), SOURCE);
    writeFileSync(join(cwd, ".claude/skills/locale-atlas/SKILL.md"), "edited");
    assert.match(run("skill"), /No terminal to answer in: no\.\nLeft as it is\./);
    assert.equal(readFileSync(join(cwd, ".claude/skills/locale-atlas/SKILL.md"), "utf8"), "edited");
    assert.throws(() => run("nonsense"));
    // A bad option, or --dir without a folder, says why and how, with no stack trace.
    for (const args of [["skill", "--dir"], ["--nonsense"]]) {
      const failed = (() => {
        try {
          run(...args);
        } catch (e) {
          return e as { status: number; stderr: string };
        }
      })();
      assert.equal(failed?.status, 1, args.join(" "));
      assert.match(failed?.stderr ?? "", /locale-atlas skill \[--dir DIR\]/);
      assert.doesNotMatch(failed?.stderr ?? "", /\n\s+at /);
    }
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
