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
  assert.match(saveIdea({ set: { name: "Deep Sea", about: "Sea monsters for big movers", cards: [{ name: "", rule: "" }] } })!, /at least one/);
  assert.match(saveIdea({ set: { name: "Deep Sea", about: "Sea monsters for big movers", cards: [{ name: "Kraken", rule: "" }] } })!, /way to earn/);
  assert.equal(saveIdea({ set: { name: "Deep Sea", about: "Sea monsters for big movers", cards: [{ name: "Kraken", rule: "Move 1 million LCAI" }, {}] } }), null);
  assert.deepEqual([ideas().find((i) => i.rarity === "Card set")?.rule], ["Sea monsters for big movers\n- Kraken: Move 1 million LCAI"]);
  assert.deepEqual(ideas().filter((i) => i.rarity !== "Card set").map((i) => [i.name, i.rarity]), [["Night Owl", "Not sure"]]);
});
