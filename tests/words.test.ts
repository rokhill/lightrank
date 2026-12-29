import assert from "node:assert/strict";
import { test } from "node:test";
import { misused, tell } from "../lib/words";
import type { WalletDetail } from "../lib/types";

const w = { balances: { lcaiNative: 0, lcaiOnEth: 11_284_858.4, lcaiTotal: 11_284_858.4, ethNative: 0.31234, usd: 10_304.2 }, rank: { rank: 46, of: 30_720, tier: "Violet", reason: null }, stats: { txns: 14, streak: 2, partial: false, volumeUsd: 1 }, cards: [], unlocked: 9, totalCards: 132 } as unknown as WalletDetail;
const f = { ageDays: 500, quietDays: 90, tier: "Violet", activeOn: "Ethereum", nightShare: 0, counts: { swaps: 0, bridges: 0, launchpad: 0, aiJobs: 0, liquidity: 0, sends: 8, receives: 1, deploys: 0 }, dapps: { Backers: { presale: 1, claimed: 1, slow: 1, staked: 1 } } };
const t = tell(w, f, []);

test("a wallet's data is told in plain words, with no field names to misread", () => {
  assert.match(t.text, /number 46 out of 30,720 ranked wallets/); assert.match(t.text, /sent coins to another address 8 times, received coins once/);
  assert.match(t.text, /chose to receive its presale bonus slowly, through vesting/); assert.match(t.text, /In the last 7 days it did nothing/);
  assert.doesNotMatch(t.text, /Backers|undefined|NaN|_|\{/);
});
test("a real figure used as the wrong thing is caught", () => {
  assert.deepEqual(misused("It is ranked 46th and sits at 30,720th in the overall wallet ranking.", [t]), ["30,720th"]);
  assert.deepEqual(misused("Over its history the wallet has sent 8 LCAI.", [t]), ["8 LCAI"]);
  assert.deepEqual(misused("It is ranked 46 out of 30,720 wallets, holds 11,284,858 LCAI and 0.3123 ETH, worth about $10,304, and sent coins 8 times.", [t]), []);
  assert.deepEqual(misused("It has 46 ETH, about $30,720.", [t]), ["46 ETH", "$30,720"]);
});
