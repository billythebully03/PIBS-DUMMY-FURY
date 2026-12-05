import assert from "node:assert/strict";
import { build } from "esbuild";
import { test } from "node:test";

const bundled = await build({
  entryPoints: ["src/game/blood.ts"],
  bundle: true,
  write: false,
  platform: "node",
  format: "esm",
  target: "es2022",
});
const source = Buffer.from(bundled.outputFiles[0].contents).toString("base64");
const { BloodField } = await import(`data:text/javascript;base64,${source}`);

test("blood deposits join into a shallow floor puddle and clear cleanly", () => {
  const field = new BloodField(640, 454, 1234);
  for (let index = 0; index < 10; index += 1) {
    field.add(180 + index % 3, 454, "hit", 2, false);
  }

  assert.equal(field.groups.size, 1);
  assert.ok(field.hasPuddles(454));
  assert.ok(field.cells.size > 0);

  field.clear();
  assert.equal(field.groups.size, 0);
  assert.equal(field.cells.size, 0);
  assert.equal(field.hasPuddles(), false);
});

test("a single pixel fleck is not treated as a reflective puddle", () => {
  const field = new BloodField(320, 454, 22);
  field.add(72, 454, "drip", 1, false);
  assert.equal(field.hasPuddles(), false);
});
