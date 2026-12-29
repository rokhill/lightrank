import assert from "node:assert/strict";
import { test } from "node:test";
import { binderLevel, LEVELS, SET_BONUS } from "../lib/level";
import type { Rarity } from "../lib/types";

const card = (id: string, rarity: Rarity, set: string, unlocked: boolean, have = 0) => ({ id, title: id, rarity, set, unlocked, unlock: "Do it", progress: { have, need: 10 } });
test("a binder's level comes from its cards, with a bonus for whole sets", () => {
  const deck = (own: number) => [card("a", "common", "One", own > 0), card("b", "rare", "One", own > 1, 9), card("c", "epic", "Two", own > 2, 2), card("d", "legendary", "Two", own > 3)];
  const none = binderLevel(deck(0)), two = binderLevel(deck(2)), all = binderLevel(deck(4));
  assert.equal(none.name, "Rookie"); assert.equal(none.points, 0); assert.deepEqual(none.closest.map((c) => c.id), ["b", "c"]);
  assert.equal(two.points, 4 + SET_BONUS); assert.deepEqual(two.sets, ["One"]); assert.ok(two.next!.at > two.points);
  assert.equal(all.level, LEVELS.length); assert.equal(all.next, null); assert.deepEqual(all.closest, []);
});
