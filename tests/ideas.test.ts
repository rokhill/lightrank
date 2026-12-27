import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

test("card ideas are checked, tidied and saved once", async () => {
  process.env.DB_PATH = join(mkdtempSync(join(tmpdir(), "lr-")), "t.db");
  const { saveIdea, ideas } = await import("../lib/ideas");
  assert.match(saveIdea({ name: "", rule: "Send a transaction at night" })!, /name/);
  assert.match(saveIdea({ name: "Night Owl", rule: "x" })!, /earns/);
  assert.equal(saveIdea({ name: " Night\n Owl ", rule: "Send a transaction at night", rarity: "Mythic" }), null);
  assert.equal(saveIdea({ name: "night owl", rule: "send a transaction at night" }), null);
  assert.deepEqual(ideas().map((i) => [i.name, i.rarity]), [["Night Owl", "Not sure"]]);
});
