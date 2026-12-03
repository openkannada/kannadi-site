// Tests that every browser test fails on an uncaught error: npm test
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { test } from "node:test";

const dir = new URL("../e2e/", import.meta.url);

test("every browser test takes test from e2e/editor.ts, which fails it on an uncaught error or a console error", async () => {
  const specs = (await readdir(dir)).filter((f) => f.endsWith(".spec.ts"));
  assert.ok(specs.length > 0);
  for (const spec of specs) {
    const source = await readFile(new URL(spec, dir), "utf8");
    const imports = [...source.matchAll(/import\s*\{([^}]*)\}\s*from\s*"([^"]+)"/g)].map(([, names, from]) => ({
      names: names!.split(",").map((n) => n.trim()),
      from,
    }));
    const from = imports.filter(({ names }) => names.includes("test")).map(({ from }) => from);
    assert.deepEqual(from, ["./editor.ts"], `${spec} must import test from ./editor.ts`);
  }
});
