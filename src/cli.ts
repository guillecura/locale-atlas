#!/usr/bin/env node
/**
 *   locale-atlas skill [--dir .claude/skills]   the coding agents' skill, into this project
 *   locale-atlas --version                      this package's version
 */
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";
import { installSkill } from "./skill.ts";
import { VERSION } from "./version.ts";

const USAGE = `locale-atlas ${VERSION}: countries, currencies, their names and their flags (https://github.com/guillecura/locale-atlas)

locale-atlas skill [--dir DIR]   the coding agents' skill copied into .claude/skills/locale-atlas
                                 (--dir for another agent's folder); a copy that differs is replaced after a yes
locale-atlas --version`;

let parsed;
try {
  parsed = parseArgs({
    allowPositionals: true,
    options: { dir: { type: "string" }, help: { type: "boolean", short: "h" }, version: { type: "boolean", short: "v" } },
  });
} catch (e) {
  // An unknown option, or --dir with no folder: the reason and the usage, not a stack trace.
  console.error(`${(e as Error).message}\n\n${USAGE}`);
  process.exit(1);
}
const { positionals, values } = parsed;
const command = positionals[0];

if (values.version) {
  console.log(VERSION);
  process.exit(0);
}

if (values.help || command !== "skill") {
  console.log(USAGE);
  process.exit(values.help || command === undefined ? 0 : 1);
}

const ask = async (question: string) => {
  if (!process.stdin.isTTY) return console.log(`${question} No terminal to answer in: no.`), false;
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question(`${question} [y/N] `);
  rl.close();
  return /^(y|yes|s|si|sí)$/i.test(answer.trim());
};
process.exit(await installSkill({ ask, say: (line) => console.log(line) }, { cwd: process.cwd(), dir: values.dir }));
