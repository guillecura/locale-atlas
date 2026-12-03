import { test } from "node:test";
import assert from "node:assert/strict";
import { VERSION } from "../src/index.ts";
import { COPIES, copies, packageVersion } from "../scripts/version.ts";

test("one version: package.json's, and every copy of it says the same (scripts/version.ts writes them)", () => {
  const version = packageVersion();
  assert.equal(VERSION, version);
  assert.equal(COPIES.length, 8);
  for (const { file, pattern, says } of copies()) {
    assert.ok(says.length > 0, `${file}: no version where ${pattern} looks`);
    for (const v of says) assert.equal(v, version, `${file} says ${v}, package.json ${version}`);
  }
});
